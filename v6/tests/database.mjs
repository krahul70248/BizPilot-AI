import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/server/index.js')).toString('base64'));
const DB=localDatabase(),hash=createHash('sha256').update('owner').digest('hex'),prefix='users/'+hash+'/';
const old=[{date:'2026-12-01',product:'Legacy',units:2,price:100,cost:40,stock:6,order_id:'legacy'}];
const BUCKET={get:async k=>k===prefix+'businesses/default/dataset.json'?{json:async()=>old}:null};
const env={DB,BUCKET,INTEGRATION_OWNER_HASH:hash,INTEGRATION_BUSINESS_ID:'default',RAZORPAY_LIVE_ENABLED:'true',RAZORPAY_LIVE_KEY_ID:'rzp_live_mock',RAZORPAY_LIVE_KEY_SECRET:'mock-secret',WHATSAPP_ENABLED:'true',WHATSAPP_PHONE_NUMBER_ID:'123456789',WHATSAPP_API_VERSION:'v27.0',WHATSAPP_TEMPLATE_NAME:'test_template',WHATSAPP_TEMPLATE_LANGUAGE:'en_US',WHATSAPP_ACCESS_TOKEN:'mock-token'};
const call=(path,method='GET',data,user='owner')=>worker.fetch(new Request('https://test.invalid'+path,{method,headers:{Origin:'https://test.invalid','Content-Type':'application/json',...(user?{'oai-authenticated-user-id':user}:{}),'x-business-id':'default'},body:data===undefined?undefined:JSON.stringify(data)}),env);
const j=async(...a)=>(await call(...a)).json();
assert.equal((await j('/api/health')).database_configured,true);
assert.deepEqual((await j('/api/dataset')).rows,old);
const row={date:'2026-12-08',product:'New',units:1,price:50,cost:20,stock:1};
assert.equal((await j('/api/sales','POST',row)).rows.length,2);
assert.equal(DB.sqlite.prepare('SELECT COUNT(*) AS n FROM business_records').get().n,1);
const results=await Promise.all([call('/api/sales','POST',row),call('/api/sales','POST',row)]);
assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);assert.equal((await j('/api/dataset')).rows.length,3);
assert.equal((await j('/api/integrations/status')).livePayments,true);
assert.equal((await j('/api/integrations/status','GET',undefined,'other')).livePayments,false);
assert.equal((await call('/api/integrations/operations','GET',undefined,'other')).status,403);
let payCalls=0,waCalls=0,providerRef;
globalThis.fetch=async(url,opt)=>{const data=opt.body?JSON.parse(opt.body):null;if(url.includes('graph.facebook.com')){waCalls++;assert.equal(data.template.name,'test_template');return Response.json({messages:[{id:'wamid.mock'}]})}
 if(opt.method==='POST'){payCalls++;providerRef=data.reference_id;return Response.json({id:'plink_mock',amount:data.amount,currency:'INR',reference_id:providerRef,short_url:'https://rzp.io/i/mock'})}
 return Response.json({id:'plink_mock',amount:10000,amount_paid:10000,currency:'INR',reference_id:providerRef,status:'paid'});
};
const pay={requestId:randomUUID(),amount:100,description:'Test',confirm:true};
assert.equal((await call('/api/integrations/live-payment','POST',{...pay,confirm:false})).status,400);
assert.equal((await j('/api/integrations/live-payment','POST',pay)).payment.status,'created');
assert.equal((await j('/api/integrations/live-payment','POST',pay)).payment.status,'created');assert.equal(payCalls,1);
assert.equal((await j('/api/integrations/live-payment/verify','POST',{requestId:pay.requestId})).payment.status,'paid');
const wa={requestId:randomUUID(),phone:'919999999999',optIn:true,confirm:true};
assert.equal((await call('/api/integrations/whatsapp','POST',{...wa,optIn:false})).status,400);
assert.equal((await j('/api/integrations/whatsapp','POST',wa)).message.status,'accepted');
assert.equal((await j('/api/integrations/whatsapp','POST',wa)).message.recipient,'••••9999');assert.equal(waCalls,1);
const invite=await j('/api/enterprise/team','POST',{name:'Test analyst',role:'Analyst'});
const race=await Promise.all([call('/api/team/redeem','POST',{token:invite.token},'member-a'),call('/api/team/redeem','POST',{token:invite.token},'member-b')]);assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
assert.equal((await j('/api/integrations/audit')).events.length>0,true);
console.log('D1-compatible SQLite: legacy migration, atomic revision conflicts, single redemption, provider idempotency, scope gates, audit and mock live API passed.');

// Adaptive industry history and calculations use persisted, owner-scoped operations.
const today=new Date().toISOString().slice(0,10);
const profile=async industry=>j('/api/profile','PUT',{name:'Actual business',industry,size:'Medium'});
await profile('Manufacturing');
const manufacturing={industry:'Manufacturing',date:today,values:{produced:100,defects:5,scheduled:10,runtime:8}};
assert.equal((await j('/api/adaptive/daily','POST',manufacturing)).entry.values.produced,100);
assert.equal((await call('/api/adaptive/daily','POST',manufacturing)).status,409);
assert.equal((await call('/api/adaptive/daily','POST',{...manufacturing,replace:true,values:{...manufacturing.values,defects:101}})).status,400);
let dash=await j('/api/adaptive');
assert.equal(dash.config.title,'Manufacturing control center');
assert.equal(dash.metrics.find(m=>m.id==='defectRate').value,5);
assert.equal(dash.metrics.find(m=>m.id==='utilization').value,80);
assert.equal((await j('/api/adaptive/preferences','PUT',{industry:'Manufacturing',modules:['inventory','cash']})).modules.length,2);
await profile('Services');
dash=await j('/api/adaptive');assert.equal(dash.history.length,0);assert.ok(dash.metrics.every(m=>m.value===null));
assert.equal((await call('/api/adaptive/daily','POST',manufacturing)).status,409);
const service={industry:'Services',date:today,values:{activeProjects:3,billableHours:6,delivered:2,capacityHours:8}};
assert.equal((await j('/api/adaptive/daily','POST',service)).entry.values.billableHours,6);
dash=await j('/api/adaptive');assert.equal(dash.metrics.find(m=>m.id==='utilization').value,75);assert.ok(!dash.config.actions.some(a=>a[0]==='inventory'));
await profile('Manufacturing');dash=await j('/api/adaptive');assert.equal(dash.history.length,1);assert.deepEqual(dash.preferences,['inventory','cash']);
const other=await j('/api/adaptive','GET',undefined,'other');assert.equal(other.history.length,0);assert.ok(other.metrics.every(m=>m.value===null));
for(const industry of ['Retail','Restaurant','E-commerce','Wholesale','Freelance','Startup','Other']){await profile(industry);const r=await j('/api/adaptive');assert.equal(r.industry,industry);assert.equal(r.metrics.length,4);assert.equal(r.config.fields.length,4);}
assert.equal((await call('/api/adaptive/doctor','POST',{})).status,400);
console.log('6.0 adaptive tests passed: nine profiles, real daily KPIs, validation, industry retention, custom modules, owner isolation.');

await profile('Manufacturing');
env.GEMINI_API_KEY='mock-only';
globalThis.fetch=async(url,opt)=>{const payload=JSON.parse(opt.body),content=JSON.parse(payload.contents[0].parts[0].text);assert.equal(content.industry,'Manufacturing');assert.equal(content.metrics.find(m=>m.id==='defectRate').value,5);return Response.json({candidates:[{content:{parts:[{text:'Review the five defective units.'}]}}]})};
assert.equal((await j('/api/adaptive/doctor','POST',{consent:true})).provider,'Gemini');
