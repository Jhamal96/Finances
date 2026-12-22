const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('public/index.html','utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const db=new Map(),nodes={};
function field(id){return nodes[id]??={value:'',dataset:{},parentElement:{},reset(){},replaceChildren(){},add(){},setAttribute(){}}}
const ctx={financeAuthUser:{id:'fixture'},FINANCE_STORAGE_KEY:'fixture',localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},document:{getElementById:field},Option:class{},financeTrackerVisible:()=>true,financeSelectedShared:()=>null,financeHideEntryDialog(){},financeSelectProfile(id){db.set('finance_selected_profile_v1_fixture',id)},renderPayFour(){},alert:msg=>{throw Error(msg)}};
vm.runInNewContext(part('    const financeProfileFields=', '    function financeSelectProfile(')+part('    function p4Esc(', '    function renderPayFour()'),ctx);
ctx.getStoredData=()=>ctx.financeShowProfile(JSON.parse(db.get('fixture')));
ctx.saveData=data=>db.set('fixture',JSON.stringify(ctx.financeSaveProfile(data)));
db.set('fixture',JSON.stringify({financeProfiles:{default:ctx.financeBlankProfile(),one:ctx.financeBlankProfile('One'),two:ctx.financeBlankProfile('Two')}}));
function add(owner,dest,combined){
 field('p4Owner').value=owner;ctx.p4Begin();
 for(const [k,v] of Object.entries({Destination:dest,Provider:'Sample',Store:'Store',Amount:'120.01',Count:'2',Start:'2026-12-22',End:'2027-01-05',Frequency:'bi-weekly'}))field('p4'+k).value=v;
 field('p4Combined').checked=combined;
 ctx.submitPayFour({preventDefault(){}});
}
add('his','one',true);add('her','two',false);
field('p4Owner').value='his';ctx.p4ChooseProfile();assert.equal(field('p4Destination').value,'one');
let d=ctx.getStoredData();
assert.equal(d.financeProfiles.default.payFourPlans.length,0);
assert.equal(d.financeProfiles.two.payFourPlans.length,1);
let rows=ctx.p4Rows(d,true);assert.equal(rows.length,1);const plan=rows[0].p;
assert.deepEqual(Array.from(plan.installments,i=>i.amountCents),[6001,6000]);
const groups=()=>ctx.p4Groups(ctx.p4Rows(ctx.getStoredData(),true),'2026-12-22');
ctx.p4Toggle(plan.id,0,'one');assert.equal(groups().active.length,1);
ctx.p4Toggle(plan.id,1,'one');assert.equal(groups().history.length,1);assert.equal(groups().active.length,0);
ctx.p4Toggle(plan.id,1,'one');assert.equal(groups().active.length,1);assert.equal(groups().history.length,0);
const samples=['2027-01-02','2026-12-22','2026-12-21','2027-02-12'].map((dueDate,i)=>({p:{id:i,createdAt:'2026-12-0'+(i+1),amountCents:100,installments:[{amountCents:100,dueDate}]}}));
assert.deepEqual(Array.from(ctx.p4Groups(samples,'2026-12-22').active,x=>x.p.id),[2,1,3,0]);
ctx.financeSelectedShared=()=>({key:'shared|other',profile:{name:'Shared'}});
assert.equal(ctx.p4Bucket(d,'one'),null);
console.log('Passed routing, cents, combined view, history, undo, date priority and shared boundary checks');
