// Run with node tests/strategy.test.cjs from the repository root
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('public/index.html','utf8');
const js=html.split('<dialog id="msPanel"')[1].split('<script>')[1].split('</script>')[0];
const nodes={},db=new Map(),events={};
let signed=true,observe;
function element(){return {style:{},value:'',validity:{valid:true},children:[],add(){},append(...args){this.children.push(...args)},replaceChildren(){this.children=[];this.textContent=''},showModal(){this.open=true},close(){this.open=false;this.onclose()}}}
for(const [,id] of html.matchAll(/id="ms(\w+)"/g))nodes[id]=element();
const ctx={financeAuthUser:{id:'sample'},closeDrawer(){},FINANCE_STORAGE_KEY:'sample',financeProfileKey:()=> 'key',financeShowProfile:d=>{const active=ctx.financeActiveProfile(d);if(d.financeProfiles[active].payFourPlans)d.payFourPlans=d.financeProfiles[active].payFourPlans;return d},financeActiveProfile:d=>Object.hasOwn(d.financeProfiles,db.get('key')||'default')?(db.get('key')||'default'):'default',
 financeCalendarLocalDate:d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),
 localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},
 document:{body:{classList:{contains:()=>signed}},getElementById:id=>nodes[id.slice(2)],createElement:element,addEventListener(){}},
 window:{addEventListener:(k,v)=>events[k]=v},Option:class{},MutationObserver:class{constructor(fn){observe=fn}observe(){}}};
vm.runInNewContext(html.slice(html.indexOf('    function p4OwnedRows('),html.indexOf('    function p4Rows(')),ctx);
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
// Synthetic cross-profile scenario. Each opted-in installment is counted once.
const installment=(amountCents,paid=false)=>({dueDate:day(6),amountCents,paid});
const p=(id,owner,includeCombined,installments)=>({id,owner,includeCombined,installments,store:id});
const other={months:{},esso:[],monthlyExpenses:[],financeProfiles:{
 default:{name:'Default',payFourPlans:[]},
 hers:{name:'Hers',payFourPlans:[p('hers','her',true,[installment(5000),installment(2000,true)])]},
 his:{name:'His',payFourPlans:[p('his','his',false,[installment(6000)])]}
}};
const scope=nodes.PayFourScope;
const openFixture=()=>{db.set('sample',JSON.stringify(other));Home.onclick();Cash.value='200';Buy.value='175';Panel.oninput();};
openFixture();assert.equal(scope.value,'selected');assert.match(After.textContent,/25.00 left/);
scope.value='combined';Panel.onchange({target:scope});assert.match(After.textContent,/25.00 short/);
assert.match(nodes.Scope.textContent,/Combined.*opted-in/);assert.equal(List.children.length,1);assert.equal(Cash.value,'200');assert.equal(Buy.value,'175');
scope.value='selected';Panel.oninput();assert.match(After.textContent,/25.00 left/);
scope.value='combined';Panel.oninput();assert.equal(List.children.length,1);
const combinedBox=List.children[0].children[0];combinedBox.checked=false;combinedBox.oninput();Panel.oninput();assert.match(After.textContent,/25.00 left/);
scope.value='selected';Panel.oninput();scope.value='combined';Panel.oninput();assert.equal(List.children[0].children[0].checked,false);
Panel.close();db.set('key','hers');openFixture();assert.match(nodes.Scope.textContent,/Selected Profile — Hers/);assert.match(After.textContent,/25.00 short/);
scope.value='combined';Panel.oninput();assert.equal(List.children.length,1);assert.match(After.textContent,/25.00 short/);Panel.close();
other.financeProfiles.his.payFourPlans.push(p('hers','combined',false,[installment(1000)]));openFixture();scope.value='combined';Panel.oninput();assert.equal(List.children.length,2);assert.match(After.textContent,/35.00 short/);Panel.close();
other.financeProfiles.hers.payFourPlans[0].includeCombined=false;openFixture();scope.value='combined';Panel.oninput();assert.equal(List.children.length,1);assert.match(After.textContent,/15.00 left/);Panel.close();
other.financeProfiles.hers.payFourPlans[0].includeCombined=true;other.financeProfiles.hers.payFourPlans[0].installments[0].paid=true;openFixture();scope.value='combined';Panel.oninput();assert.equal(List.children.length,1);assert.match(After.textContent,/15.00 left/);Panel.close();
db.set('key','shared|other|one');openFixture();assert.equal(scope.disabled,true);assert.match(nodes.Scope.textContent,/shared tracker is selected/);scope.value='combined';Panel.oninput();assert.equal(List.children.length,0);assert.match(After.textContent,/25.00 left/);Panel.close();
assert.equal(db.get('sample'),JSON.stringify(other));assert.equal(candidatesForOwn(),1);
function candidatesForOwn(){return ctx.p4OwnedRows(ctx.financeShowProfile(JSON.parse(db.get('sample'))),true).filter(x=>x.p.owner==='combined').length}
console.log('Strategy checks passed: selected/combined amounts, opt-in, paid exclusion, no double counting, scope reset, shared boundary and no financial data changes');
