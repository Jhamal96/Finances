// Run with node tests/strategy.test.cjs from the repository root
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('public/index.html','utf8');
const js=html.split('<dialog id="msPanel"')[1].split('<script>')[1].split('</script>')[0];
const nodes={},db=new Map(),events={};
let signed=true,observe;
function element(){return {style:{},value:'',validity:{valid:true},children:[],add(){},append(...args){this.children.push(...args)},replaceChildren(){this.children=[];this.textContent=''},showModal(){this.open=true},close(){this.open=false;this.onclose()}}}
for(const [,id] of html.matchAll(/id="ms(\w+)"/g))nodes[id]=element();
const ctx={financeAuthUser:{id:'sample'},closeDrawer(){},FINANCE_STORAGE_KEY:'sample',financeProfileKey:()=> 'key',financeShowProfile:d=>d,financeActiveProfile:()=> 'default',
 financeCalendarLocalDate:d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),
 localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},
 document:{body:{classList:{contains:()=>signed}},getElementById:id=>nodes[id.slice(2)],createElement:element,addEventListener(){}},
 window:{addEventListener:(k,v)=>events[k]=v},Option:class{},MutationObserver:class{constructor(fn){observe=fn}observe(){}}};
vm.runInNewContext(js,ctx);
const today=new Date(),day=n=>{let d=new Date(today);d.setDate(d.getDate()+n);return ctx.financeCalendarLocalDate(d)};
const x={name:'<b>Rent</b>',dueDate:day(0),amount:500,id:1};
const fixture={financeProfiles:{default:{name:'Default'}},months:{m:{his:[x,x,{...x,id:2,isPaid:true},{...x,id:4,dueDate:day(31)}],her:[{...x,amount:70,dueDate:day(-1)}],hisPay:[{date:day(0),amount:1234}]}},esso:[{...x,amount:50}],payFourPlans:[{installments:[{dueDate:day(0),amountCents:5000},{paid:true,dueDate:day(0),amountCents:3000}]}],monthlyExpenses:[{date:day(0),amountCents:789}]};
const raw=JSON.stringify(fixture);db.set('sample',raw);
const {Home,Panel,Menu,Cash,Reserve,Buy,Result,After,List,Chart,Period}=nodes;
Home.onclick();assert.equal(List.children.length,4);assert.equal(nodes.Details.open,true);
assert.match(nodes.Risk.textContent,/1 overdue/);assert.match(nodes.Week.textContent,/7\.89/);assert.match(nodes.Year.textContent,/1,234/);
assert.match(Result.textContent,/Enter/);
Cash.value='900';Reserve.value='10.50';Buy.value='240';Panel.oninput();
assert.equal(Result.textContent,'$219.50');assert.match(After.textContent,/20\.50 short/);
const box=List.children.at(-1).children[0];box.checked=false;box.oninput();Panel.oninput();
assert.equal(Result.textContent,'$269.50');
Period.value='12';Panel.onchange({target:Period});assert.equal(Chart.children.length,24);
Panel.close();Menu.onclick();assert.equal(Cash.value,'');assert.equal(db.get('sample'),raw);
signed=false;observe();assert.equal(Panel.open,false);assert.equal(List.children.length,0);
Home.onclick();assert.equal(Panel.open,false);
signed=true;fixture.esso[0].dueDate='bad';db.set('sample',JSON.stringify(fixture));Home.onclick();assert.match(Result.textContent,/incomplete/);
events.storage({key:'sample'});assert.equal(Panel.open,false);
console.log('Strategy checks passed');
