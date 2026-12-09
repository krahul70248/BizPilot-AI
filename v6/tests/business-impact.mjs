import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
// All records are disposable synthetic fixtures, not production data.
const {default:worker}=await import('data:text/javascript;base64,'+readFileSync('dist/server/index.js').toString('base64'));
const DB=localDatabase(),store=new Map(),BUCKET={get:async k=>store.has(k)?{json:async()=>JSON.parse(store.get(k))}:null,put:async(k,v)=>store.set(k,v)};
const origin='https://impact-check.invalid',today=new Date().toISOString().slice(0,10),yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10);
async function call(path,method='GET',data,owner='impact-audit',business='default',expected=200){
 const headers={'Content-Type':'application/json',Origin:origin,'x-business-id':business};if(owner)headers['oai-authenticated-user-id']=owner;
 const res=await worker.fetch(new Request(origin+'/api/'+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),{DB,BUCKET});
 const body=await res.json();assert.equal(res.status,expected,path+': '+JSON.stringify(body));return body;
}
try{
 const empty=await call('impact');assert.equal(empty.metrics.find(m=>m.id==='recordedRevenue').value,null);
 const ideas=await call('impact/plan','POST',{local:true});assert.ok(ideas.actions.length);assert.equal(ideas.provider,'Local rules');
 await call('adaptive/daily','POST',{industry:'Retail',date:yesterday,values:{visitors:100,transactions:25,returns:2,stockouts:4}});
 const baseline=await call('impact');assert.equal(baseline.metrics.find(m=>m.id==='conversion').value,25);
 const {task}=await call('impact/tasks','POST',{industry:'Retail',title:'Improve recorded conversion',owner:'Test owner',due:today,metricId:'conversion',target:35,direction:'increase',detail:'Review checkout process'});
 assert.equal(task.baseline,25);assert.equal(task.status,'Planned');
 await call('impact/tasks','PUT',{id:task.id,status:'In progress'});
 await call('adaptive/daily','POST',{industry:'Retail',date:today,values:{visitors:100,transactions:50,returns:1,stockouts:0}});
 const {task:done}=await call('impact/tasks','PUT',{id:task.id,status:'Done',evidence:'Synthetic fixture: recorded second-day transactions'});
 assert.equal(done.outcome,37.5);assert.equal(done.targetMet,true);assert.equal(done.status,'Done');
 assert.equal(done.outcome-done.baseline,12.5);assert.equal((done.outcome-done.baseline)/done.baseline*100,50);
 await call('impact/tasks','PUT',{id:task.id,status:'In progress'},'impact-audit','default',400);
 await call('impact/tasks','PUT',{id:task.id,status:'Done',evidence:'foreign'},'other-owner','default',404);
 assert.equal((await call('impact','GET',undefined,'other-owner')).tasks.length,0);
 await call('impact','GET',undefined,null,'default',401);
 const fixtures=[
 ['Restaurant',{orders:40,covers:70,foodCost:5000,waste:3},'waste',3],
 ['E-commerce',{sessions:200,orders:20,returns:2,adSpend:500},'conversion',10],
 ['Manufacturing',{produced:200,defects:10,scheduled:100,runtime:80},'defectRate',5],
 ['Services',{activeProjects:8,billableHours:60,delivered:4,capacityHours:80},'utilization',75],
 ['Wholesale',{orders:30,fulfilled:27,deliveries:9,purchaseCost:1500},'fulfilled',27],
 ['Freelance',{activeClients:5,billableHours:24,projects:3,availableHours:40},'utilization',60],
 ['Startup',{customers:50,newCustomers:10,recurringRevenue:25000,acquisitionSpend:2000},'cac',200],
 ['Other',{workItems:15,completed:10,customers:8,hours:20},'completed',10]];
 for(const [industry,values,metric,expected] of fixtures){
  const {business}=await call('businesses','POST',{name:'Test '+industry,industry,size:'Small'});
  const id=business.id;await call('adaptive/daily','POST',{industry,date:today,values},'impact-audit',id);
  const r=await call('impact','GET',undefined,'impact-audit',id);assert.equal(r.industry,industry);assert.equal(r.metrics.find(m=>m.id===metric).value,expected);assert.equal(r.tasks.length,0);
  const p=await call('impact/plan','POST',{local:true},'impact-audit',id);assert.ok(p.actions.length);
 }
 const payment=await call('payments');assert.equal(payment.configured,false);assert.equal(payment.links.length,0);
 await call('payments','POST',{amount:100,description:'Synthetic payment'},'impact-audit','default',503);
 for(const provider of ['zoho','quickbooks']){
  const oauth=await call('oauth/status');assert.equal(oauth.providers[provider].configured,false);assert.equal(oauth.providers[provider].connected,false);
  await call('oauth/start','POST',{provider,confirm:true},'impact-audit','default',503);
 }
 for(const provider of ['Stripe','Cashfree','PhonePe','PayPal'])await call('gateways/verify','POST',{provider,mode:'live',invoiceId:'nonexistent',confirm:true},'impact-audit','default',404);
 console.log('PASS: unconfigured payment/OAuth gates, nonexistent invoice verification rejected');
 console.log('PASS: 9 industries; evidence completion; 25% to 37.5% recorded conversion; 12.5 percentage points; 50% relative change; tenant isolation, auth and terminal state');
}finally{DB.sqlite.close()}
