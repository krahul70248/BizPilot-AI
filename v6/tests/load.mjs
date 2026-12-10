// Local synthetic load only: no production data or external network.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
const {default:w}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/server/index.js')).toString('base64'));
const DB=localDatabase(),env={DB,BUCKET:{get:async()=>null}},today=new Date().toISOString().slice(0,10),origin='https://load.invalid';
const call=(owner,path,method='GET',data)=>w.fetch(new Request(origin+'/api/'+path,{method,headers:{'oai-authenticated-user-id':owner,'Content-Type':'application/json',Origin:origin},body:data===undefined?undefined:JSON.stringify(data)}),env);
const makeRows=(count,tag)=>Array.from({length:count},(_,i)=>({date:today,product:tag+'-'+i%50,order_id:tag+'-'+i,units:1,price:100,cost:60,stock:10,service:true}));
const owners=Array.from({length:24},(_,i)=>'load-owner-'+i);
for(const owner of owners){const r=await call(owner,'dataset','PUT',{rows:makeRows(1000,owner)});assert.equal(r.status,200)}
const latency=[];const start=performance.now();
for(let round=0;round<4;round++)await Promise.all(owners.flatMap(owner=>['real/snapshot','impact','intelligence'].map(async path=>{const t=performance.now(),r=await call(owner,path);assert.equal(r.status,200);const data=await r.json();if(path==='real/snapshot')assert.equal(data.revenue,100000);if(path==='intelligence')assert.equal(data.executive.coverage.sales,1000);if(path==='impact')assert.equal(data.metrics.find(m=>m.id==='recordedRevenue').value,100000);latency.push(performance.now()-t)})));
const duration=performance.now()-start;latency.sort((a,b)=>a-b);
const outsider=await (await call('unrelated','real/snapshot')).json();assert.equal(outsider.revenue,null);
const owner=owners[0],race=await Promise.all(Array.from({length:12},(_,i)=>call(owner,'cash','POST',{date:today,title:'Concurrent '+i,kind:'in',amount:100})));
assert.ok(race.some(r=>r.status===200));assert.ok(race.every(r=>[200,409].includes(r.status)));
const cash=await (await call(owner,'cash')).json();assert.equal(cash.entries.length,race.filter(r=>r.status===200).length);
const large=makeRows(14000,'X'.repeat(75));assert.equal((await call(owner,'dataset','PUT',{rows:large})).status,200);
assert.equal((await (await call(owner,'real/snapshot')).json()).revenue,1400000);
assert.equal((await (await call(owner,'dataset')).json()).rows.length,14000);
assert.ok(DB.sqlite.prepare("SELECT COUNT(*) AS n FROM business_records WHERE key LIKE '!bp-chunk!%'").get().n>1);
const updates=await Promise.all([call(owner,'dataset','PUT',{rows:large}),call(owner,'dataset','PUT',{rows:large})]);assert.deepEqual(updates.map(r=>r.status).sort(),[200,409]);
assert.equal((await (await call(owner,'dataset')).json()).rows.length,14000);
const unicode=makeRows(9000,'鞋👟'.repeat(24));assert.equal((await call(owner,'dataset','PUT',{rows:unicode})).status,200);
assert.deepEqual((await (await call(owner,'dataset')).json()).rows.map(r=>r.product),unicode.map(r=>r.product));
assert.equal((await call(owner,'dataset','PUT',{rows:large})).status,200);
const huge=makeRows(23000,'X'.repeat(75));const bad=await call(owner,'dataset','PUT',{rows:huge});assert.equal(bad.status,400);assert.match((await bad.json()).detail,/storage capacity/);
assert.equal((await (await call(owner,'real/snapshot')).json()).revenue,1400000);
assert.equal((await call(owner,'dataset','PUT',{rows:makeRows(1000,owner)})).status,200);
assert.equal(DB.sqlite.prepare("SELECT COUNT(*) AS n FROM business_records WHERE key LIKE '!bp-chunk!%'").get().n,0);
assert.equal((await (await call(owner,'real/snapshot')).json()).revenue,100000);
console.log(JSON.stringify({scope:'local SQLite synthetic, not production throughput',tenants:owners.length,transactions:owners.length*1000,reads:latency.length,elapsedMs:Math.round(duration),p95Ms:Math.round(latency[Math.ceil(latency.length*.95)-1]),concurrentWrites:race.length,accepted:race.filter(r=>r.status===200).length,conflicts:race.filter(r=>r.status===409).length,largeWorkspaceRows:14000,chunkedWriteConflictsVerified:true,unicodeRoundTrip:true,oversizeRejectedWithoutDataLoss:true}));

const dateOwner='date-range-qa',shift=days=>new Date(Date.parse(today)-days*86400000).toISOString().slice(0,10),rangeRows=makeRows(2,'range');rangeRows[0].date=shift(729);assert.equal((await call(dateOwner,'dataset','PUT',{rows:rangeRows})).status,200);const tooWide=rangeRows.map(r=>({...r}));tooWide[0].date=shift(730);const rejected=await call(dateOwner,'dataset','PUT',{rows:tooWide});assert.equal(rejected.status,400);assert.match((await rejected.json()).detail,/730 days/);assert.equal((await (await call(dateOwner,'dataset')).json()).rows[0].date,shift(729));
