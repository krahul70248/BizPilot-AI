// 100 deterministic business scenario checks against the real Worker and isolated SQLite.
// No production records, third-party calls, real money, or customer information.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';

const DB=localDatabase(),origin='https://scenario.invalid',date=new Date().toISOString().slice(0,10);
const profiles=[
 ['Retail','Corner grocery','Rice (kg)',0.3,0.1,100,60,false],
 ['Restaurant','Cafe','Coffee beans (kg)',2.5,0.5,300,180,false],
 ['E-commerce','Online shop','Shipping box',25,3,80,45,false],
 ['Manufacturing','Components maker','Steel wire (m)',12.5,2.25,90,55,false],
 ['Services','Consultancy','Advisory hours',0,4,1750,900,true],
 ['Wholesale','Wholesale distributor','Bulk cartons',120,12,800,550,false],
 ['Freelance','Design studio','Design hours',0,2.5,800,300,true],
 ['Startup','Software studio','Support sessions',0,3,1200,400,true],
 ['Other','Equipment rental','Rental hours',0,6,500,200,true],
 ['Retail','Independent bookshop','Books',18,4,350,180,false]
];
let scenarios=0;
globalThis.fetch=async()=>{throw Error('External calls forbidden in this fixture')};
async function call(owner,business,path,method='GET',data,expected=200){
 const res=await worker.fetch(new Request(origin+'/api/'+path,{method,headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':owner,'x-business-id':business},body:data===undefined?undefined:JSON.stringify(data)}),{DB,BUCKET:{get:async()=>null}});
 const result=await res.json();assert.equal(res.status,expected,path+': '+JSON.stringify(result));return result;
}
async function scenario(name,run){await run();scenarios++;console.log('PASS '+name)}
try{
 for(const [i,[industry,name,product,stock,units,price,cost,service]] of profiles.entries()){
  const owner='scenario-owner-'+i;
  const business=(await call(owner,'default','businesses','POST',{name:'DEMO '+name,industry,size:i%3===0?'Medium':'Small'})).business.id;
  const api=(path,method='GET',data,status=200)=>call(owner,business,path,method,data,status);
  const snapshot=()=>api('real/snapshot');
  const sale={date,requestId:randomUUID(),confirm:true,lines:[{product,units,price,cost,service}]};
  const imported={date,product:'External record',order_id:'external-'+i,units:2,price:17,cost:9,stock:0,service:true};
  let recorded;
  await scenario(name+' / honest empty state',async()=>{const s=await snapshot();assert.equal(s.revenue,null);assert.equal(s.lines,0)});
  await scenario(name+' / inventory or service order',async()=>{
   if(!service)await api('real/stock','POST',{product,quantity:stock,threshold:0,type:'count',confirm:true,note:'Synthetic opening count',requestId:randomUUID()});
   const saved=await api('real/order','POST',sale);recorded=saved.rows[0];assert.equal(saved.snapshot.revenue,units*price);assert.equal(saved.snapshot.grossProfit,units*(price-cost));
   if(!service)assert.ok(Math.abs(saved.snapshot.inventory.find(x=>x.product===product).quantity-(stock-units))<1e-9);
  });
  await scenario(name+' / duplicate order request',async()=>{await api('real/order','POST',sale,409);assert.equal((await snapshot()).lines,1)});
  await scenario(name+' / invalid order cannot change records',async()=>{const invalid={...sale,requestId:randomUUID(),lines:[{...sale.lines[0],units:service?0:stock+1}]};await api('real/order','POST',invalid,service?400:409);assert.equal((await snapshot()).lines,1)});
  await scenario(name+' / exact imported replay',async()=>{const r=await api('launch/import','POST',{rows:[recorded],confirm:true});assert.equal(r.added,0);assert.equal(r.duplicates,1);assert.equal((await snapshot()).lines,1)});
  await scenario(name+' / altered saved order preview rejected',async()=>{await api('launch/import','POST',{rows:[{...recorded,price:recorded.price+1}],confirm:false},409);assert.equal((await snapshot()).revenue,units*price)});
  await scenario(name+' / altered saved order batch rejected atomically',async()=>{await api('launch/import','POST',{rows:[imported,{...recorded,units:recorded.units+1}],confirm:true},409);assert.equal((await snapshot()).lines,1)});
  await scenario(name+' / forged reserved order identifier rejected',async()=>{await api('launch/import','POST',{rows:[{...imported,order_id:'order-'+randomUUID()}],confirm:true},409);assert.equal((await snapshot()).lines,1)});
  await scenario(name+' / ordinary import preview, commit and replay',async()=>{
    assert.equal((await api('launch/import','POST',{rows:[imported],confirm:false})).added,1);assert.equal((await snapshot()).lines,1);
    assert.equal((await api('launch/import','POST',{rows:[imported],confirm:true})).added,1);
    assert.equal((await api('launch/import','POST',{rows:[imported],confirm:true})).duplicates,1);
    assert.equal((await snapshot()).revenue,units*price+34);
  });
  await scenario(name+' / money validation and tenant isolation',async()=>{
   await api('cash','POST',{title:'DEMO receipt',kind:'in',category:'Sales',amount:125.75,date});
   await api('cash','POST',{title:'Malformed amount',kind:'out',amount:true,date},400);
   assert.equal((await api('cash')).entries[0].amount,125.75);assert.equal((await api('cash')).entries.length,1);
   await call('unrelated-owner',business,'dataset','GET',undefined,404);
   assert.equal((await call('unrelated-owner','default','real/snapshot')).revenue,null);
  });
 }
 assert.equal(scenarios,100);
 console.log('PASS: 100 business scenario checks across 10 synthetic profiles and 9 industries; isolated SQLite, no production or provider calls.');
}finally{DB.sqlite.close()}
