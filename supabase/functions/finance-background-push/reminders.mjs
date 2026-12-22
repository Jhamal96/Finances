// Pure, read-only planner for a future canonical-cloud reminder dispatcher.
// It deliberately returns only category counts, never names, amounts or links.
// Do not connect it to the test-only dispatcher until membership is revalidated.
const dayMs=86_400_000;
function dayNumber(s){
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s))return null;
 const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n/dayMs:null;
}
const array=x=>Array.isArray(x)?x:[];
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
function lead(value,fallback=1){const n=value==null?fallback:Number(value);return [0,1,2,3,7].includes(n)?n:fallback;}
export function localDay(instant,timezone){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(instant);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;
}
export function dueDigest(snapshot,today,preferences={}){
 const start=dayNumber(today);if(start===null)throw Error('Invalid local date');
 const selected=new Set(array(preferences.categories)),counts={bills:0,esso:0,payFour:0},seen=new Set();let fallbackId=0;
 const d=obj(snapshot);
 function add(category,item,paid,days,id){
  if(!selected.has(category)||paid===true)return;
  const t=dayNumber(item?.dueDate);if(t===null||t-start!==days)return;
  const key=JSON.stringify([category,id??('missing-'+fallbackId++),item.dueDate]);if(seen.has(key))return;
  seen.add(key);counts[category]++;
 }
 for(const period of Object.values(obj(d.months)))for(const owner of ['his','her'])for(const item of array(period?.[owner])){
  if(!item)continue;
  add('bills',item,item.isPaid,lead(item.reminderDays),item.id==null?null:[owner,item.id]);
 }
 for(const item of array(d.esso))if(item)add('esso',item,item.isPaid,lead(item.reminderDays,lead(d.essoReminderLead)),item.id);
 const profiles=Object.entries(obj(d.financeProfiles));
 // Legacy top-level plan list mirrors Default; never read both.
 const buckets=profiles.length?profiles:[['legacy',{payFourPlans:d.payFourPlans}]];
 for(const [id,profile] of buckets)for(const [planIndex,plan] of array(profile?.payFourPlans).entries()){
  if(!plan)continue;
  for(const [ix,item] of array(plan.installments).entries()){
   if(!item||!Number.isSafeInteger(Number(item.amountCents))||Number(item.amountCents)<=0)continue;
   add('payFour',item,item.paid,lead(d.payFourReminderLead),[id,plan.id??planIndex,ix]);
  }
 }
 return {...counts,total:Object.values(counts).reduce((a,b)=>a+b,0)};
}
