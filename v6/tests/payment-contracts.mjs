import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
// Offline provider fixtures only. No merchant credentials, real funds or external calls.
const {default:worker}=await import('data:text/javascript;base64,'+readFileSync('dist/server/index.js').toString('base64'));
const DB=localDatabase(),data=new Map(),BUCKET={get:async k=>data.has(k)?{json:async()=>JSON.parse(data.get(k))}:null,put:async(k,v)=>data.set(k,v)};
const origin='https://payment-test.invalid',owner='payment-contract',due=new Date().toISOString().slice(0,10),originalFetch=globalThis.fetch;
let response,expectedHost,requests=0;
globalThis.fetch=async(url,options)=>{requests++;assert.equal(new URL(url).hostname,expectedHost);assert.equal(options.redirect,'manual');return Response.json(response)};
async function api(path,method='GET',body,expected=200,who=owner){
 const r=await worker.fetch(new Request(origin+'/api/'+path,{method,headers:{'oai-authenticated-user-id':who,Origin:origin,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}),{DB,BUCKET});
 const result=await r.json();assert.equal(r.status,expected,path+': '+JSON.stringify(result));return result;
}
async function invoice(){return (await api('enterprise/billing','POST',{customer:'Offline fixture',description:'Contract check',quantity:2,unitPrice:125,due})).invoice}
async function stored(id){for(const {key,value} of DB.sqlite.prepare('SELECT key,value FROM business_records').all())if(key.endsWith('/billing.json')){const found=JSON.parse(value).find(x=>x.id===id);if(found)return found}throw Error('Missing invoice')}
try{
 for(const provider of ['Stripe','Cashfree','PhonePe','PayPal']){
  const inv=await invoice(),ref='bp_'+inv.id.replaceAll('-',''),amount=25000;
  for(const mode of ['test','live']){
   const live=mode==='live',id=provider==='Stripe'?'cs_'+mode+'_Synthetic123':'SYNTHETIC123',token=provider==='Stripe'?'sk_'+mode+'_SyntheticToken123':'SyntheticToken12345';
   const b={provider,mode,invoiceId:inv.id,externalId:id,token,clientId:'fixture-client',confirm:true};
   if(provider==='Stripe'){expectedHost='api.stripe.com';response={id,client_reference_id:ref,amount_total:amount,currency:'inr',livemode:live,mode:'payment',payment_status:'paid',status:'complete'}}
   if(provider==='Cashfree'){expectedHost=live?'api.cashfree.com':'sandbox.cashfree.com';response={link_id:ref,link_currency:'INR',link_amount:250,link_amount_paid:250,link_status:'PAID',cf_link_id:'fixture-'+mode}}
   if(provider==='PhonePe'){expectedHost=live?'api.phonepe.com':'api-preprod.phonepe.com';response={amount,currency:'INR',state:'COMPLETED',orderId:'fixture-'+mode,paymentDetails:[{state:'COMPLETED',amount,currency:'INR'}]}}
   if(provider==='PayPal'){expectedHost=live?'api-m.paypal.com':'api-m.sandbox.paypal.com';response={id,status:'COMPLETED',purchase_units:[{custom_id:ref,amount:{currency_code:'INR',value:'250.00'},payments:{captures:[{id:'fixture-'+mode,status:'COMPLETED',final_capture:true,amount:{currency_code:'INR',value:'250.00'}}]}}]}}
   const good=structuredClone(response);if(provider==='Stripe')response.amount_total=1;else if(provider==='Cashfree')response.link_amount=1;else if(provider==='PhonePe')response.amount=1;else response.purchase_units[0].amount.value='1.00';
   await api('gateways/verify','POST',b,409);assert.equal((await stored(inv.id)).status,'Unpaid');
   response=good;await api('gateways/verify','POST',b,404,'other-owner');
   const result=await api('gateways/verify','POST',b);assert.equal(result.verified,true);
   assert.equal((await stored(inv.id)).status,live?'Paid ('+provider+' verified)':'Unpaid');
  }
 }
 const inv=await invoice(),ref='bp_'+inv.id.replaceAll('-','').slice(0,26),link='https://rzp.io/i/fixture',b={invoiceId:inv.id,keyId:'rzp_test_Fixture123',secret:'SyntheticSecret123',confirm:true};
 expectedHost='api.razorpay.com';response={id:'plink_Fixture123',amount:25000,currency:'INR',reference_id:ref,short_url:link};
 const created=await api('providers/razorpay','POST',{...b,action:'create'});assert.equal(created.link.mode,'test');
 await api('providers/razorpay','POST',{...b,action:'create'},409);
 response={...response,status:'paid',amount_paid:25000};
 const verified=await api('providers/razorpay','POST',{...b,action:'verify'});assert.equal(verified.invoiceStatus,'Unpaid');assert.match(verified.link.status,/not real funds/);
 assert.equal((await stored(inv.id)).status,'Unpaid');
 console.log('PASS: five provider contract fixtures, amount mismatch, tenant isolation, duplicate link rejection, test/live separation; no real provider calls. Mock requests:',requests);
}finally{globalThis.fetch=originalFetch;DB.sqlite.close()}
