// Keep outbound requests limited to public retailer storefronts, including each redirect.
const stores = {
  'amazon.com':'Amazon','a.co':'Amazon','amzn.to':'Amazon','amzn.com':'Amazon',
  'walmart.com':'Walmart','target.com':'Target','bestbuy.com':'Best Buy',
  'apple.com':'Apple','samsung.com':'Samsung','ebay.com':'eBay','ebay.us':'eBay',
  'homedepot.com':'Home Depot','lowes.com':"Lowe’s",'costco.com':'Costco',
  'samsclub.com':"Sam’s Club",'ikea.com':'IKEA','etsy.com':'Etsy','nike.com':'Nike',
  'adidas.com':'Adidas','macys.com':"Macy’s",'newegg.com':'Newegg','bhphotovideo.com':'B&H',
  'wayfair.com':'Wayfair','dell.com':'Dell','lenovo.com':'Lenovo','hp.com':'HP',
  'microcenter.com':'Micro Center','autozone.com':'AutoZone','oreillyauto.com':"O’Reilly",
  'advanceautoparts.com':'Advance Auto Parts','ifixit.com':'iFixit','shopdisney.com':'Disney',
  'nordstrom.com':'Nordstrom','sephora.com':'Sephora','ulta.com':'Ulta','staples.com':'Staples',
  'store.google.com':'Google Store','microsoft.com':'Microsoft','gamestop.com':'GameStop',
  'chewy.com':'Chewy','bjs.com':'BJ’s','kohls.com':'Kohl’s','zara.com':'Zara','jcpenney.com':'JCPenney'
};
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const array=v=>Array.isArray(v)?v:[v];
function extract(objects,meta,url,store,title){
  const nodes=objects.flatMap(x=>array(x?.['@graph']??x));
  const products=nodes.filter(x=>array(x?.['@type']).includes('Product'));
  const product=products.length===1?products[0]:null;
  const offers=array(product?.offers).filter(Boolean);
  const offer=offers.length===1?offers[0]:null;
  const raw=offer?.price??offer?.priceSpecification?.price??meta['product:price:amount']??meta['og:price:amount']??meta.price;
  const currency=offer?.priceCurrency||offer?.priceSpecification?.priceCurrency||meta['product:price:currency']||meta.pricecurrency||meta['og:price:currency'];
  const money=String(raw).trim().replace(/^\$|,(?=\d{3}\b)/g,'');
  const price=(!currency||currency==='USD')&&/^\d{1,8}(\.\d{1,2})?$/.test(money)&&Number(money)>0?Number(money):null;
  const name=String(product?.name||meta['og:title']||meta['twitter:title']||title).trim().slice(0,250);
  if(products.length>1||/robot check|captcha|access denied|just a moment|are you a (human|robot)|verify you are human/i.test(name)
    ||(!product&&!price&&!meta['og:type']?.includes('product')))return {store};
  const pic=array(product?.image)[0];
  const src=pic?.url||pic?.contentUrl||(typeof pic==='string'&&pic)||meta['og:image']||meta['twitter:image'];
  let photo='';
  try{
    const u=src&&new URL(src,url);
    if(u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/\.[a-z]{2,}$/.test(u.hostname)&&u.href.length<=2048)photo=u.href;
  }catch{}
  return {name,store,photo,price};
}
async function parse(response,url,store){
  const meta=Object.create(null),objects=[];
  let title='',json='',size=0;
  const stream=new HTMLRewriter().on('meta',{element(e){
    const key=e.getAttribute('property')||e.getAttribute('name')||e.getAttribute('itemprop');
    if(key)meta[key.toLowerCase()] ||= e.getAttribute('content');
  }}).on('title',{text(t){title+=t.text}})
    .on('script[type="application/ld+json"]',{element(){json=''},text(t){
      json+=t.text;
      if(t.lastInTextNode){try{objects.push(...array(JSON.parse(json)))}catch{}}
    }}).transform(response).body;
  for await(const chunk of stream){size+=chunk.length;if(size>3000000)break}
  return extract(objects,meta,url,store,title);
}
export default {async fetch(req){
  const origin=new URL(req.url);
  if(origin.pathname!=='/api/purchase'||req.method!=='POST'||req.headers.get('origin')!==origin.origin||
    req.headers.get('content-type')!=='application/json'||!req.body)return reply({},400);
  let store='';
  try{
    let body='',length=0;const decoder=new TextDecoder();
    for await(const chunk of req.body){length+=chunk.length;if(length>8192)return reply({},413);body+=decoder.decode(chunk,{stream:true})}
    let url=new URL(JSON.parse(body+decoder.decode()).url);
    const signal=AbortSignal.timeout(9500);
    for(let i=0;i<5;i++){
      const host=url.hostname.replace(/^(www|m)\./,'');
      if(!Object.hasOwn(stores,host)||url.protocol!=='https:'||url.port||url.username||url.password)return reply({},422);
      store=stores[host];
      const res=await fetch(url.href,{redirect:'manual',signal,headers:{Accept:'text/html','Accept-Language':'en-US'}});
      if(res.status>=300&&res.status<400&&res.headers.has('location')){
        await res.body?.cancel();
        url=new URL(res.headers.get('location'),url);continue;
      }
      if(!res.ok||!res.headers.get('content-type')?.includes('text/html'))break;
      return reply(await parse(res,url,store));
    }
  }catch{}
  return reply({store});
}};
