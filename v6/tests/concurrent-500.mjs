// 500 independent synthetic workspaces. In-process Worker on SQLite, not production throughput.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const DB=localDatabase(),origin='https://concurrent.invalid',today=new Date().toISOString().slice(0,10);
const date=n=>new Date(Date.parse(today+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const industries=['Retail','Restaurant','E-commerce','Manufacturing','Services','Wholesale','Freelance','Startup','Other'];
const sizes=['Small','Medium','Enterprise'],users=Array.from({length:500},(_,i)=>({owner:'synthetic-'+i,i,industry:industries[i%9],size:sizes[i%3]}));
const env={DB,BUCKET:{get:async()=>null}};
globalThis.fetch=async()=>{throw Error('No external calls permitted')};
async function call(u,path,method='GET',body,business=u.business||'default',status=200){
 const response=await worker.fetch(new Request(origin+'/api/'+path,{method,headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':u.owner,'x-business-id':business},body:body===undefined?undefined:JSON.stringify(body)}),env);
 const data=await response.json();assert.equal(response.status,status,path+' '+u.owner+': '+JSON.stringify(data));return data;
}
const timings=[];
async function wave(name,fn){
 const start=performance.now();let active=0,peak=0;
 await Promise.all(users.map(async u=>{active++;peak=Math.max(peak,active);try{await fn(u)}finally{active--}}));
 timings.push({name,users:users.length,peakPending:peak,elapsedMs:Math.round(performance.now()-start)});
}
try{
 await wave('create profiles',async u=>{u.business=(await call(u,'businesses','POST',{name:'Synthetic '+u.i,industry:u.industry,size:u.size})).business.id});
 await wave('mixed order and cash writes',async u=>{
  const product='Synthetic SKU '+u.i,price=100+u.i,cost=60,service=u.i%2===0;
  if(!service)await call(u,'real/stock','POST',{product,quantity:3,threshold:1,type:'count',note:'Synthetic opening',confirm:true,requestId:randomUUID()});
  await call(u,'real/order','POST',{date:today,requestId:randomUUID(),confirm:true,customer_id:'repeat',lines:[{product,units:1,price,cost,service}]});
  await call(u,'cash','POST',{title:'Synthetic receipt',kind:'in',category:'Sales',amount:price,date:today});
 });
 await wave('import prior period',async u=>{
  const rows=[{date:date(-30),product:'Prior service',order_id:'prior-a',units:1,price:80,cost:50,stock:0,service:true,customer_id:'repeat'},{date:date(-31),product:'Prior service',order_id:'prior-b',units:1,price:70,cost:50,stock:0,service:true,customer_id:'prior-only'},{date:today,product:'Anonymous service',order_id:'anonymous',units:1,price:10,cost:20,stock:0,service:true}];
  assert.equal((await call(u,'launch/import','POST',{rows,confirm:true})).added,3);
 });
 await wave('mixed read, privacy and invalid writes',async u=>{
  const s=await call(u,'real/snapshot');
  assert.equal(s.revenue,110+u.i);assert.equal(s.lines,2);assert.equal(s.grossProfit,30+u.i);
  const c=s.customerCohorts;assert.equal(c.prior.customers,2);assert.equal(c.current.customers,1);assert.equal(c.returning,1);assert.equal(c.notObservedAgain,1);assert.equal(c.observedReturnRate,50);assert.equal(c.current.codedLines,1);assert.equal(c.current.lines,2);
  const cash=await call(u,'cash');assert.equal(cash.entries.length,1);assert.equal(cash.entries[0].amount,100+u.i);
  const intel=await call(u,'intelligence');assert.equal(intel.snapshot.metrics.find(m=>m.id==='margin').value,10);
  const percent=u.i%101,expected=percent/10;const simulation=await call(u,'intelligence/scenario','POST',{metricId:'margin',reduction:percent});assert.equal(simulation.baseline,10);assert.equal(simulation.reduction,expected);assert.ok(Math.abs(simulation.remaining-(10-expected))<1e-9);
  await call(u,'cash','POST',{title:'Invalid',kind:'out',amount:true,date:today},u.business,400);
  await call(u,'dataset','GET',undefined,users[(u.i+1)%500].business,404);
 });
 await wave('post-failure verification',async u=>{assert.equal((await call(u,'cash')).entries.length,1);assert.equal((await call(u,'real/snapshot')).lines,2)});
 // Edge cases: unknown current codes, prior-only customers, zero return, future exclusion.
 const edge={owner:'cohort-edge'},row=(offset,id,customer_id)=>({date:date(offset),product:'Service',order_id:id,units:1,price:10,cost:5,stock:0,service:true,customer_id});
 const initial=[row(-30,'prior','prior'),row(0,'anon',''),row(1,'future','prior')];
 await call(edge,'dataset','PUT',{rows:initial});
 let cohort=(await call(edge,'real/snapshot')).customerCohorts;
 assert.equal(cohort.returning,null);assert.equal(cohort.current.lines,1);assert.equal(cohort.prior.customers,1);
 await call(edge,'dataset','PUT',{rows:[...initial,row(0,'current','new')]});
 cohort=(await call(edge,'real/snapshot')).customerCohorts;assert.equal(cohort.returning,0);assert.equal(cohort.notObservedAgain,1);assert.equal(cohort.observedReturnRate,0);
 await call(edge,'dataset','PUT',{rows:[row(0,'current','new')]});
 assert.equal((await call(edge,'real/snapshot')).customerCohorts.observedReturnRate,null);
 assert.equal(DB.sqlite.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 console.log(JSON.stringify({scope:'in-process local SQLite, synthetic users, no production/provider calls',users:users.length,industryCategories:industries.length,profiles:new Set(users.map(u=>u.business)).size,waves:timings,checks:{tenantIsolation:500,cohortAccuracy:500,belowCostLoss:500,scenarioAccuracy:500,invalidWritePreservation:500},integrity:'ok'}));
}finally{DB.sqlite.close()}
