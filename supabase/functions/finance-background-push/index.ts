import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import webpush from 'npm:web-push@3.6.7';
import { validDeviceId, validSubscription, eligibleTest } from './validation.mjs';

const trustedOrigins = new Set(['https://finance.ajdapp.org','https://finances.jhamal16.workers.dev']);
const table = 'finance_web_push_devices';
const subject = Deno.env.get('FINANCE_WEB_PUSH_SUBJECT') || 'https://finance.ajdapp.org';
const project = Deno.env.get('SUPABASE_URL') || '';
const anon = Deno.env.get('SUPABASE_ANON_KEY') || '';
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const configured = !!(project && anon && service);
const headers = (origin:string) => ({
  'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',
  ...(trustedOrigins.has(origin)?{'Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type, x-supabase-api-version',
    'Access-Control-Allow-Methods':'POST, OPTIONS'}:{})
});
const reply = (origin:string,status:number,body:object) => new Response(JSON.stringify(body),{status,headers:headers(origin)});
async function sameSecret(a:string,b:string) {
  if(!a||!b||a.length>512)return false;
  const hash=async(s:string)=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  const [x,y]=await Promise.all([hash(a),hash(b)]);let d=0;
  for(let i=0;i<x.length;i++) d|=x[i]^y[i];
  return d===0;
}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 if(req.method==='OPTIONS')return trustedOrigins.has(origin)?new Response(null,{status:204,headers:headers(origin)}):reply(origin,403,{error:'Origin not allowed.'});
 if(req.method!=='POST')return reply(origin,405,{error:'POST required.'});
 let body;
 try{const raw=await req.text();if(raw.length>8192)return reply(origin,413,{error:'Request too large.'});body=JSON.parse(raw)}catch{return reply(origin,400,{error:'Invalid request.'})}
 if(!configured)return reply(origin,503,{error:'Background push is not configured yet.'});
 const admin=createClient(project,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const now=new Date(),nowIso=now.toISOString();
 if(body.action==='dispatch'){
  const supplied=req.headers.get('x-finance-push-cron')||'';
  if(origin||supplied.length<32)return reply(origin,403,{error:'Not authorized.'});
  const {data:config,error:configError}=await admin.rpc('finance_push_runtime_config');
  if(configError||!config?.cronSecret||!await sameSecret(supplied,config.cronSecret))return reply(origin,403,{error:'Not authorized.'});
  if(!config.publicKey||!config.privateKey)return reply(origin,200,{ok:true,sent:0});
  const {publicKey,privateKey}=config;
  // Trial dispatch only: an explicitly requested test expires after a short window.
  // Never read financial data or send billing reminders until canonical membership
  // revalidation is implemented and reviewed for the production household.
  await admin.from(table).update({test_due_at:null,test_status:'expired'}).eq('test_status','queued').lt('test_due_at',new Date(now.getTime()-300_000).toISOString());
  const {data,error}=await admin.from(table).select('user_id,device_id,endpoint,p256dh,auth_key,enabled,test_status,test_requested_at,test_due_at').eq('enabled',true).eq('test_status','queued').lte('test_due_at',nowIso).limit(5);
  if(error)return reply(origin,500,{error:'Could not read the test queue.'});
  let sent=0;
  for(const row of data||[]){
   if(!eligibleTest(row,now.getTime()))continue;
   const {data:active,error:memberError}=await admin.rpc('finance_push_member_active',{p_user:row.user_id});
   if(memberError)continue;
   if(active!==true){
    await admin.from(table).update({enabled:false,test_due_at:null,test_status:'canceled'}).eq('user_id',row.user_id).eq('device_id',row.device_id).eq('test_status','queued').eq('test_due_at',row.test_due_at);
    continue;
   }
   // Claim exactly once, including the opt-out condition. Never return subscription secrets.
   const {data:claimed,error:claimError}=await admin.from(table).update({test_status:'sending',test_due_at:null}).eq('user_id',row.user_id).eq('device_id',row.device_id).eq('enabled',true).eq('test_status','queued').eq('test_due_at',row.test_due_at).select('device_id').maybeSingle();
   if(claimError||!claimed)continue;
   let status='failed';
   if(validSubscription({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth_key}})){
    try{
     await webpush.sendNotification({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth_key}},JSON.stringify({title:'Household Finance test',body:'Background notification delivered. Open Finance to see its status.',tag:'finance-background-test',url:'./push-test.html'}),{vapidDetails:{subject,publicKey,privateKey},TTL:180,timeout:8000});
     status='sent';sent++;
    }catch(e){
     const code=(e as {statusCode?:number}).statusCode;
     if(code===404||code===410)await admin.from(table).update({enabled:false}).eq('user_id',row.user_id).eq('device_id',row.device_id).eq('endpoint',row.endpoint);
    }
   }
   await admin.from(table).update({test_status:status}).eq('user_id',row.user_id).eq('device_id',row.device_id).eq('test_status','sending').eq('test_requested_at',row.test_requested_at);
  }
  return reply(origin,200,{ok:true,sent});
 }
 if(!trustedOrigins.has(origin))return reply(origin,403,{error:'Origin not allowed.'});
 const auth=req.headers.get('authorization')||'';
 if(!auth.startsWith('Bearer '))return reply(origin,401,{error:'Sign in to Finance first.'});
 const userClient=createClient(project,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await userClient.auth.getUser(auth.slice(7));
 if(authError||!user)return reply(origin,401,{error:'Sign in to Finance again.'});
 const {data:member,error:memberError}=await userClient.rpc('finance_push_authorized');
 if(memberError||member!==true)return reply(origin,403,{error:'Registered Finance account required.'});
 if(!validDeviceId(body.deviceId))return reply(origin,400,{error:'Invalid device identifier.'});
 const deviceId=body.deviceId;
 if(body.action==='config'){
  const first=await admin.rpc('finance_push_runtime_config');
  if(first.error||!first.data?.cronSecret)return reply(origin,503,{error:'Secure push setup is not available.'});
  if(first.data.publicKey&&first.data.privateKey)return reply(origin,200,{publicKey:first.data.publicKey});
  // Generate only server-side on explicit request. Vault serializes first-write;
  // never overwrite an existing pair or return any private material.
  const keys=webpush.generateVAPIDKeys();
  const {data:config,error}=await admin.rpc('finance_push_initialize_vapid',{p_public:keys.publicKey,p_private:keys.privateKey});
  if(error||!config?.publicKey)return reply(origin,503,{error:'Could not initialize Web Push.'});
  return reply(origin,200,{publicKey:config.publicKey});
 }
 if(body.action==='register'){
  const sub=body.subscription;
  if(!validSubscription(sub))return reply(origin,400,{error:'This browser push service is unsupported.'});
  // The endpoint is globally unique: never transfer a registered endpoint to another account.
  const {error}=await admin.from(table).upsert({user_id:user.id,device_id:deviceId,endpoint:sub.endpoint,p256dh:sub.keys.p256dh,auth_key:sub.keys.auth,enabled:true,updated_at:nowIso,test_due_at:null,test_status:null},{onConflict:'user_id,device_id'});
  if(error)return reply(origin,409,{error:'Unable to register this browser. Disable its previous subscription and try again.'});
  return reply(origin,200,{enabled:true});
 }
 if(body.action==='disable'){
  const {error}=await admin.from(table).delete().eq('user_id',user.id).eq('device_id',deviceId);
  return error?reply(origin,500,{error:'Could not disable the device.'}):reply(origin,200,{enabled:false});
 }
 if(body.action==='status'){
  const {data,error}=await admin.from(table).select('enabled,test_status,test_due_at').eq('user_id',user.id).eq('device_id',deviceId).maybeSingle();
  return error?reply(origin,500,{error:'Could not read test status.'}):reply(origin,200,{enabled:data?.enabled===true,testStatus:data?.test_status??null,testDueAt:data?.test_due_at??null});
 }
 if(body.action==='test'){
  const due=new Date(now.getTime()+90_000).toISOString();
  const cooldown=new Date(now.getTime()-5*60_000).toISOString();
  const {data,error}=await admin.from(table).update({test_status:'queued',test_requested_at:nowIso,test_due_at:due}).eq('user_id',user.id).eq('device_id',deviceId).eq('enabled',true).or('test_requested_at.is.null,test_requested_at.lt.'+cooldown).select('device_id').maybeSingle();
  return error?reply(origin,500,{error:'Could not schedule test.'}):!data?reply(origin,409,{error:'Enable push first, or wait five minutes before another test.'}):reply(origin,200,{queued:true,dueAt:due});
 }
 return reply(origin,400,{error:'Unknown action.'});
});
