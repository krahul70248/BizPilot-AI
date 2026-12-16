import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const origin='https://money-test.invalid',owner='synthetic-money',date=new Date().toISOString().slice(0,10);
function fixture(t,extra={}){
 const DB=localDatabase();t.after(()=>DB.sqlite.close());
 const env={DB,BUCKET:{get:async()=>null},...extra};
 return async(path,method='GET',data)=>{
  const r=await worker.fetch(new Request(origin+'/api/'+path,{method,headers:{'oai-authenticated-user-id':owner,Origin:origin,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)}),env);
  const b=await r.json();assert.equal(r.status,200,JSON.stringify(b));return b;
 };
}
const cash=(api,kind,amount)=>api('cash','POST',{kind,amount,title:'Synthetic cash',category:'Other',date});
const invoice=(api,unitPrice,quantity=1)=>api('enterprise/billing','POST',{customer:'Fixture',description:'Synthetic invoice',unitPrice,quantity,due:date});
test('cash receipts round decimal ties to paise; summaries preserve the recorded amount',async t=>{
 const api=fixture(t);
 const result=await cash(api,'in',1.005);
 assert.equal(result.entry.amount,1.01);
 assert.equal(result.pressure.month.net,1.01);
});
test('invoice and tax draft calculate exact decimal products and half-up minor-unit ties',async t=>{
 const api=fixture(t);
 assert.equal((await invoice(api,1.005)).invoice.amount,101);
 assert.equal((await invoice(api,0.335,3)).invoice.amount,101);
 const {calculation}=await api('commerce/tax-draft','POST',{quantity:1,unitPrice:1.005,rate:50,mode:'intra'});
 assert.deepEqual(calculation,{base:101,tax:51,total:152,cgst:25,sgst:26,igst:0});
 assert.equal((await invoice(api,1e-7,100000)).invoice.amount,1);
});
test('balanced cash does not produce phantom negative warnings or residuals across finance views',async t=>{
 const api=fixture(t);
 await cash(api,'out',0.1);await cash(api,'out',0.2);await cash(api,'in',0.3);
 assert.equal((await api('cash')).pressure.month.net,0);
 assert.equal((await api('adaptive')).finance.cash,0);
 assert.equal((await api('enterprise/branches')).branches[0].netCash,0);
 assert.equal((await api('impact')).metrics.find(m=>m.id==='recordedCash').value,0);
 assert.equal((await api('launch')).metrics.signals['Negative cash movement'],0);
 assert.equal((await api('intelligence')).snapshot.metrics.find(m=>m.id==='cash').value,0);
 assert.ok(!(await api('commerce')).flags.some(s=>s.includes('cash movement is negative')));
 assert.ok(!(await api('global')).signals.some(s=>s.title==='Review cash movement'));
});
test('test-mode and live-mode payment requests use identical exact paise, with provider fully mocked',async t=>{
 const seen=[];
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(url,'https://api.razorpay.com/v1/payment_links');
  const b=JSON.parse(opts.body);seen.push(b.amount);
  return Response.json({id:'plink_Fixture',amount:b.amount,currency:'INR',reference_id:b.reference_id,short_url:'https://rzp.io/i/fixture',status:'created'});
 });
 const api=fixture(t,{INTEGRATION_OWNER_HASH:createHash('sha256').update(owner).digest('hex'),INTEGRATION_BUSINESS_ID:'default',RAZORPAY_KEY_ID:'rzp_test_Fixture',RAZORPAY_KEY_SECRET:'synthetic',RAZORPAY_LIVE_ENABLED:'true',RAZORPAY_LIVE_KEY_ID:'rzp_live_Fixture',RAZORPAY_LIVE_KEY_SECRET:'synthetic'});
 assert.equal((await api('payments','POST',{amount:1.005,description:'Synthetic test'})).link.amount,101);
 assert.equal((await api('integrations/live-payment','POST',{amount:1.005,description:'Synthetic live fixture',requestId:randomUUID(),confirm:true})).payment.amount,101);
 assert.deepEqual(seen,[101,101]);
});
