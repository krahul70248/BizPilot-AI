import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/server/index.js')).toString('base64'));
const stored=new Map();const env={BUCKET:{get:async k=>stored.has(k)?{json:async()=>JSON.parse(stored.get(k))}:null,put:async(k,v)=>stored.set(k,v)}};
const call=(path,method='GET',data,user='rahul',business='default')=>worker.fetch(new Request('https://example.test'+path,{method,headers:{Origin:'https://example.test','Content-Type':'application/json',...(user?{'oai-authenticated-user-id':user}:{}),'x-business-id':business},body:data===undefined?undefined:JSON.stringify(data)}),env);
const j=async(...args)=>(await call(...args)).json();
assert.equal((await call('/')).status,200);
assert.equal((await j('/api/health')).gemini_configured,false);
assert.equal((await call('/api/dataset','GET',undefined,null)).status,401);
const rows=[{date:'2026-12-01',product:'Tea',units:10,price:20,cost:10,stock:1,order_id:'A'}];
assert.equal((await j('/api/dataset','PUT',{rows})).rows_saved,1);
assert.deepEqual((await j('/api/dataset')).rows,rows);
assert.deepEqual((await j('/api/dataset','GET',undefined,'another')).rows,[]);
const {business}=await j('/api/businesses','POST',{name:'Second shop'});
assert.equal((await j('/api/businesses')).businesses.length,2);
assert.deepEqual((await j('/api/dataset','GET',undefined,'rahul',business.id)).rows,[]);
assert.equal((await call('/api/dataset','GET',undefined,'another',business.id)).status,404);
assert.equal((await j('/api/dataset','PUT',{rows},'rahul',business.id)).rows_saved,1);
assert.deepEqual((await j('/api/dataset','GET',undefined,'rahul',business.id)).rows,rows);
assert.equal((await call('/api/dataset','PUT',{rows:[{...rows[0],date:'2026-02-30'}]})).status,400);
const b=await j('/api/budget?amount=50');assert.ok(b.spent<=50);assert.equal(b.plan[0].affordable,5);
assert.equal((await call('/api/assistant','POST',{question:'Stock?',share_aggregates:true})).status,503);
assert.equal((await call('/api/assistant','POST',{question:'Stock?'})).status,400);
env.GEMINI_API_KEY='mock-test-only';
globalThis.fetch=async(url,opt)=>{assert.equal(opt.headers['x-goog-api-key'],'mock-test-only');assert.ok(!opt.body.includes('order_id'));const payload=JSON.parse(opt.body);const image=payload.contents[0].parts.find(p=>p.inlineData);return Response.json({candidates:[{content:{parts:[{text:image?JSON.stringify({date:'2026-12-01',items:[{product:'Tea',units:2,price:20}]}):'Order tea.'}]}}]})};
assert.equal((await j('/api/assistant','POST',{question:'Stock?',share_aggregates:true})).answer,'Order tea.');
assert.equal((await call('/api/invoice','POST',{image:'AAAA',mimeType:'image/png'})).status,400);
assert.equal((await call('/api/invoice','POST',{image:'AAAA',mimeType:'image/gif',consent:true})).status,400);
const invoice=await j('/api/invoice','POST',{image:'AAAA',mimeType:'image/png',consent:true});assert.deepEqual(invoice.items,[{product:'Tea',units:2,price:20}]);assert.equal(invoice.provider,'Gemini');
assert.deepEqual((await j('/api/dataset')).rows,rows);
console.log('Backend checks passed: identity, tenant isolation, business isolation, storage, budget, invoice consent, mocked Gemini.');
// 4.0 — profile customization, cash isolation and Razorpay sandbox verification.
const prof=await j('/api/profile','PUT',{name:'Test manufacturing',industry:'Manufacturing',size:'Enterprise'});
assert.equal(prof.business.size,'Enterprise');assert.equal(prof.business.industry,'Manufacturing');
assert.equal((await j('/api/cash','POST',{title:'Supplier',amount:250,kind:'out',date:'2026-12-08'})).entry.amount,250);
assert.equal((await j('/api/cash')).entries.length,1);
assert.equal((await j('/api/cash','GET',undefined,'another')).entries.length,0);
assert.equal((await call('/api/cash','POST',{title:'Invalid',amount:-1,kind:'out',date:'2026-12-08'})).status,400);
assert.equal((await call('/api/payments','POST',{amount:100,description:'Test invoice'})).status,503);
env.RAZORPAY_KEY_ID='rzp_live_invalid';env.RAZORPAY_KEY_SECRET='test-only';
assert.equal((await call('/api/payments','POST',{amount:100,description:'Test invoice'})).status,503);
env.RAZORPAY_KEY_ID='rzp_test_mock';let created;
globalThis.fetch=async(url,opt)=>{
 assert.ok(url.startsWith('https://api.razorpay.com/v1/'));
 assert.ok(opt.headers.Authorization.startsWith('Basic '));
 if(opt.method==='POST'){created=JSON.parse(opt.body);return Response.json({id:'plink_test123',short_url:'https://rzp.io/l/test123',amount:created.amount,currency:'INR',status:'created'})}
 return Response.json({id:'plink_test123',amount:created.amount,amount_paid:created.amount,currency:'INR',status:'paid',reference_id:created.reference_id})
};
const link=(await j('/api/payments','POST',{amount:100,description:'Test invoice'})).link;
assert.equal(link.amount,10000);assert.equal(link.status,'created');
assert.equal((await call('/api/payments/status','POST',{id:link.id},'someone-else')).status,404);
assert.equal((await j('/api/payments/status','POST',{id:link.id})).link.status,'paid');
assert.equal((await j('/api/cash')).entries.length,1); // payment status cannot silently create cash
console.log('V4 checks passed: profile customization, cash isolation, sandbox-only payments, verified provider status.');
