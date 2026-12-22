'use strict';
(() => {
 const SUPABASE_URL = 'https://vxpufrahrnwmtgltjstd.supabase.co', SUPABASE_PUBLIC_KEY = 'sb_publishable_tRjMtsoo9aT-6n7dzj9p-w_HsUqJ520';
 const el = id=>document.getElementById(id);
 const report = s=>{el('status').textContent=s;};
 const client = window.supabase?.createClient(SUPABASE_URL,SUPABASE_PUBLIC_KEY);
 let session,deviceId,busy=false;
 const storageKey=uid=>'finance-web-push-trial-v1:'+uid;
 const lock=on=>{busy=on;for(const id of ['enable','test','check','disable'])el(id).disabled=on;};
 async function request(action,extra={}){
  if(!client)throw Error('The sign-in library could not load.');
  const {data,error}=await client.auth.getSession();
  if(error||!data.session||data.session.user.id!==session?.user.id)throw Error('Please sign in to Finance again.');
  const r=await fetch(SUPABASE_URL+'/functions/v1/finance-background-push',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,apikey:SUPABASE_PUBLIC_KEY,'Content-Type':'application/json'},body:JSON.stringify({action,deviceId,...extra})});
  const result=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(result.error||'Background push is not connected yet.');
  return result;
 }
 function keyBytes(key){return Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(key.length/4)*4,'=')),c=>c.charCodeAt(0));}
 const ios=()=>/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 async function worker(){
  if(!window.isSecureContext||!navigator.serviceWorker||!('PushManager' in window)||!('Notification' in window)) throw Error('This browser does not support Web Push.');
  if(ios()&&!standalone())throw Error('Open Finance from its Home Screen icon first.');
  await navigator.serviceWorker.register('./service-worker.js');
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('The service worker is not ready. Reload and try again.')),8000))]);
  return reg;
 }
 async function refresh(){
  const status=await request('status');
  let sub=null;
  try{const reg=await navigator.serviceWorker?.getRegistration('./');sub=await reg?.pushManager?.getSubscription()}catch{}
  const enabled=status.enabled&&!!sub&&Notification.permission==='granted';
  el('test').disabled=!enabled;
  const state={queued:'Test queued. Close the app now. Delivery can take a few minutes.',sending:'The server is sending your test.',sent:'The push service accepted the test. Check your phone’s notification center.',failed:'The test could not be delivered. Try enabling Web Push again.',expired:'The test window expired. You can request another test.',canceled:'The test was canceled.'};
  report(status.testStatus&&state[status.testStatus]|| (enabled?'Web Push enabled on this browser.':'Web Push is not enabled here.'));
 }
 async function run(fn){if(busy)return;lock(true);try{await fn()}catch(err){report(err.message||'Could not complete the request.')}finally{lock(false);try{const s=await request('status');const reg=await navigator.serviceWorker?.getRegistration('./');el('test').disabled=!(s.enabled&&await reg?.pushManager?.getSubscription()&&Notification.permission==='granted')}catch{el('test').disabled=true}}}
 el('enable').onclick=()=>run(async()=>{
   if(!window.isSecureContext||!navigator.serviceWorker||!('PushManager' in window)||!('Notification' in window))throw Error('Web Push is not supported by this browser. Try the installed web app.');
   if(ios()&&!standalone())throw Error('Install Finance to the Home Screen, then open the installed app.');
   // Permission comes directly from the user's button press, before network work.
   const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
   if(permission!=='granted')throw Error('Notification permission was not granted.');
   const config=await request('config');
   const reg=await worker(),existing=await reg.pushManager.getSubscription();
   const sub=existing||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(config.publicKey)});
   try{await request('register',{subscription:sub.toJSON()})}catch(e){if(!existing)await sub.unsubscribe().catch(()=>{});throw e}
   report('Web Push is enabled. Schedule the test and close the app.');
 });
 el('test').onclick=()=>run(async()=>{await request('test');report('Test queued for 90 seconds from now. Close the app and lock your phone.');});
 el('check').onclick=()=>run(refresh);
 el('disable').onclick=()=>run(async()=>{
   // Disable the browser endpoint even if the backend cannot be reached.
   const reg=await navigator.serviceWorker?.getRegistration('./');const sub=await reg?.pushManager?.getSubscription();
   if(sub&&!await sub.unsubscribe())throw Error('Could not unsubscribe this browser.');
   await request('disable');report('Web Push disabled on this device.');
 });
 (async()=>{
  lock(true);
  try{
   if(!client)throw Error('Unable to load the sign-in library.');
   const {data,error}=await client.auth.getSession();if(error||!data.session)throw Error('Sign in to Household Finance first, then return here.');
   session=data.session;const k=storageKey(session.user.id);
   deviceId=localStorage.getItem(k)||crypto.randomUUID();localStorage.setItem(k,deviceId);
   lock(false);await refresh();
  }catch(e){report(e.message);if(session)lock(false);else lock(true)}
 })();
})();
