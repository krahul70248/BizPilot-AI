import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
const {default:w}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/server/index.js')).toString('base64'));
const DB=localDatabase(),env={DB,BUCKET:{get:async()=>null}},date=new Date().toISOString().slice(0,10);
const call=(path,method='GET',data,owner='provider-qa',headers={})=>w.fetch(new Request('https://test.invalid/api/'+path,{method,headers:{'oai-authenticated-user-id':owner,'Content-Type':'application/json',Origin:'https://test.invalid',...headers},body:data===undefined?undefined:JSON.stringify(data)}),env);
const j=async(...a)=>{const r=await call(...a);assert.equal(r.status,200,JSON.stringify(await r.clone().json()));return r.json()};
let calls=0,payment,paid=false,mismatch=false;
globalThis.fetch=async(url,opts)=>{calls++;assert.equal(opts.redirect,'manual');
 if(url.startsWith('https://www.zohoapis.in/')){assert.equal(opts.headers.Authorization,'Zoho-oauthtoken synthetic-token-12345');return Response.json({code:0,invoices:[{invoice_id:'qa-z',date,due_date:date,total:100,balance:70,currency_code:'INR',customer_name:'do not keep'}],page_context:{has_more_page:true}})}
 if(url.startsWith('https://sandbox-quickbooks.api.intuit.com/')){assert.equal(opts.headers.Authorization,'Bearer synthetic-token-12345');return Response.json({QueryResponse:{Invoice:[{Id:'qa-q',TxnDate:date,DueDate:date,TotalAmt:200,Balance:50,CurrencyRef:{value:'USD'},CustomerRef:{name:'do not keep'}}]}})}
 if(url==='https://api.razorpay.com/v1/payment_links'&&opts.method==='POST'){const b=JSON.parse(opts.body);payment={id:'plink_QA123',amount:b.amount,currency:'INR',reference_id:b.reference_id,short_url:'https://rzp.io/i/qa123',status:'created',amount_paid:0};return Response.json(payment)}
 if(url==='https://api.razorpay.com/v1/payment_links/plink_QA123')return Response.json({...payment,amount:mismatch?1:payment.amount,status:paid?'paid':'created',amount_paid:paid?payment.amount:0});
 throw Error('Unexpected external destination');
};
const base={accountId:'1234',token:'synthetic-token-12345',confirm:true};
assert.equal((await call('providers/accounting','POST',{...base,provider:'Zoho Books',region:'bad'})).status,400);assert.equal(calls,0);
const z=await j('providers/accounting','POST',{...base,provider:'Zoho Books',region:'IN'});assert.equal(z.snapshot.records[0].balance,70);assert.equal(z.snapshot.more,true);
const q=await j('providers/accounting','POST',{...base,provider:'QuickBooks Online',mode:'sandbox'});assert.equal(q.snapshot.records[0].currency,'USD');assert.equal(q.snapshot.mode,'sandbox');
const snapshots=await j('providers/accounting');assert.equal(Object.keys(snapshots.snapshots).length,2);assert.ok(!JSON.stringify(snapshots).includes('synthetic-token'));assert.ok(!JSON.stringify(snapshots).includes('do not keep'));assert.deepEqual((await j('providers/accounting','GET',undefined,'other')).snapshots,{});
const tally=await j('providers/tally','POST',{action:'rotate',confirm:true});assert.match(tally.token,/^bp_tally_/);
const voucher={confirm:true,from:date,to:date,currency:'INR',records:[{id:'qa-v',date,type:'Sales',amount:100}]};
assert.equal((await call('tally/ingest','POST',voucher,'other',{Authorization:'Bearer '+tally.token})).status,200);assert.equal((await j('providers/accounting')).snapshots.Tally.records[0].amount,100);assert.deepEqual((await j('providers/accounting','GET',undefined,'other')).snapshots,{});
await j('providers/tally','POST',{action:'revoke',confirm:true});assert.equal((await call('tally/ingest','POST',voucher,'other',{Authorization:'Bearer '+tally.token})).status,401);
const invoice=(await j('enterprise/billing','POST',{customer:'QA',description:'Synthetic',quantity:1,unitPrice:100,due:date})).invoice;
const pay={invoiceId:invoice.id,keyId:'rzp_test_QA123',secret:'synthetic_secret',confirm:true};
const link=await j('providers/razorpay','POST',{...pay,action:'create'});assert.equal(link.link.mode,'test');assert.equal((await call('providers/razorpay','POST',{...pay,action:'create'})).status,409);
paid=true;mismatch=true;assert.equal((await call('providers/razorpay','POST',{...pay,action:'verify'})).status,502);mismatch=false;
assert.equal((await j('providers/razorpay','POST',{...pay,action:'verify'})).invoiceStatus,'Unpaid');
assert.equal((await call('providers/razorpay','POST',{...pay,action:'verify'},'other')).status,404);
const raw=JSON.stringify(DB.sqlite.prepare('SELECT value FROM business_records').all());assert.ok(!raw.includes('synthetic_secret'));assert.ok(!raw.includes('synthetic-token'));assert.ok(!raw.includes(tally.token));
console.log('18.0: mocked Zoho/QBO read-only retrieval, sanitized snapshots, Tally bearer scope/revocation, merchant payment creation and verification mismatch, test-payment isolation and secret redaction passed.');
const liveInvoice=(await j('enterprise/billing','POST',{customer:'QA',description:'Mock live mode',quantity:1,unitPrice:100,due:date},'qa-live')).invoice;
const live={invoiceId:liveInvoice.id,keyId:'rzp_live_QA123',secret:'synthetic_secret',confirm:true};
paid=false;await j('providers/razorpay','POST',{...live,action:'create'},'qa-live');paid=true;
assert.equal((await j('providers/razorpay','POST',{...live,action:'verify'},'qa-live')).invoiceStatus,'Paid (Razorpay verified)');
assert.equal((await j('providers/razorpay','POST',{...live,action:'verify'},'qa-live')).invoiceStatus,'Paid (Razorpay verified)');
assert.equal((await j('commerce','GET',undefined,'qa-live')).outstanding,0);
console.log('Mock live-provider full payment reconciliation is idempotent and removes the paid invoice from outstanding totals.');
