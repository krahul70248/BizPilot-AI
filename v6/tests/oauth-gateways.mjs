import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
const {default:w}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/server/index.js')).toString('base64'));
const DB=localDatabase(),env={PUBLIC_ORIGIN:'https://test.invalid',DB,BUCKET:{get:async()=>null},OAUTH_VAULT_KEY:'ab'.repeat(32),ZOHO_CLIENT_ID:'synthetic-client',ZOHO_CLIENT_SECRET:'synthetic-secret',QBO_CLIENT_ID:'qbo-client',QBO_CLIENT_SECRET:'qbo-secret',QBO_MODE:'sandbox',OAUTH_CRON_ENABLED:'true'},date=new Date().toISOString().slice(0,10);
const call=(path,method='GET',data,owner='oauth-qa',e=env)=>w.fetch(new Request('https://test.invalid/api/'+path,{method,headers:{'oai-authenticated-user-id':owner,'Content-Type':'application/json',Origin:'https://test.invalid'},body:data===undefined?undefined:JSON.stringify(data)}),e);
const j=async(...a)=>{const r=await call(...a);assert.equal(r.status,200,await r.clone().text());return r.json()};
let exchange=0,refresh=0,ref='',amount=10000,wrong=false;
globalThis.fetch=async(url,opts)=>{assert.equal(opts.redirect,'manual');
 if(url==='https://connect.stripe.com/oauth/token'){const f=new URLSearchParams(opts.body);assert.equal(f.get('grant_type'),'authorization_code');return Response.json({scope:'read_write',livemode:false,stripe_user_id:'acct_synthetic123',access_token:'never-store-synthetic-token'})}
 if(url==='https://connect.stripe.com/oauth/deauthorize'){assert.equal(new URLSearchParams(opts.body).get('stripe_user_id'),'acct_synthetic123');return Response.json({stripe_user_id:'acct_synthetic123'})}

 if(url.includes('/oauth/v2/token')||url.includes('/tokens/bearer')){const p=new URLSearchParams(opts.body);if(p.get('grant_type')==='authorization_code'){assert.equal(p.get('redirect_uri'),'https://test.invalid/api/oauth/callback');exchange++;}else{refresh++;assert.ok(p.get('refresh_token').startsWith('synthetic-refresh'))}return Response.json({access_token:'synthetic-access-token',refresh_token:'synthetic-refresh-token-'+(exchange+refresh)})}
 if(url.includes('zohoapis.in'))return Response.json({code:0,invoices:[{invoice_id:'z',date,due_date:date,total:100,balance:10,currency_code:'INR'}]});
 if(url.includes('sandbox-quickbooks'))return Response.json({QueryResponse:{Invoice:[{Id:'q',TxnDate:date,DueDate:date,TotalAmt:100,Balance:10,CurrencyRef:{value:'USD'}}]}});
 if(url.includes('stripe.com'))return Response.json({id:url.split('/').at(-1),client_reference_id:wrong?'bad':ref,amount_total:amount,currency:'inr',livemode:opts.headers.Authorization.includes('live'),mode:'payment',payment_status:'paid',status:'complete'});
 if(url.includes('cashfree.com'))return Response.json({link_id:ref,link_currency:'INR',link_amount:amount/100,link_amount_paid:amount/100,link_status:'PAID',cf_link_id:12345});
 if(url.includes('phonepe.com'))return Response.json({orderId:'phonepe-qa',amount,state:'COMPLETED',paymentDetails:[{state:'COMPLETED',amount}]});
 if(url.includes('paypal.com'))return Response.json({id:url.split('/').at(-1),status:'COMPLETED',purchase_units:[{custom_id:ref,amount:{currency_code:'INR',value:String(amount/100)},payments:{captures:[{id:'capture-qa',status:'COMPLETED',final_capture:true,amount:{currency_code:'INR',value:String(amount/100)}}]}}]});
 throw Error('Unexpected external host');
};
const missing=await j('oauth/status','GET',undefined,'oauth-qa',{DB,BUCKET:env.BUCKET});assert.equal(missing.providers.zoho.configured,false);
assert.equal((await call('oauth/start','POST',{provider:'zoho',accountId:'123',confirm:true},'oauth-qa',{DB,BUCKET:env.BUCKET})).status,503);
const start=await j('oauth/start','POST',{provider:'zoho',accountId:'123',confirm:true});const u=new URL(start.url);assert.equal(u.hostname,'accounts.zoho.in');assert.equal(u.searchParams.get('redirect_uri'),'https://test.invalid/api/oauth/callback');assert.equal(u.searchParams.get('access_type'),'offline');const state=u.searchParams.get('state');const cb='oauth/callback?code=synthetic-code&state='+state;
assert.equal((await w.fetch(new Request('https://wrong.invalid/api/'+cb,{headers:{'oai-authenticated-user-id':'oauth-qa'}}),env)).status,400);assert.equal((await call(cb,'GET',undefined,'other')).status,400);assert.equal(exchange,0);
assert.equal((await call(cb)).status,200);assert.equal((await call(cb)).status,400);assert.equal(exchange,1);
const status=await j('oauth/status');assert.equal(status.providers.zoho.connected,true);assert.equal(status.providers.zoho.lastSync,null);
let sync=await j('oauth/sync','POST',{provider:'zoho',confirm:true});assert.equal(sync.count,1);assert.equal(refresh,1);assert.equal((await j('oauth/sync','POST',{provider:'zoho',confirm:true})).skipped,true);
assert.ok((await j('providers/accounting')).snapshots['Zoho Books']);assert.equal((await j('oauth/status','GET',undefined,'other')).providers.zoho.connected,false);
const qb=await j('oauth/start','POST',{provider:'quickbooks',confirm:true});const qstate=new URL(qb.url).searchParams.get('state');assert.equal((await call('oauth/callback?code=synthetic-code&realmId=999&state='+qstate)).status,200);
let scheduled;w.scheduled({},env,{waitUntil:p=>{scheduled=p}});await scheduled;assert.ok((await j('providers/accounting')).snapshots['QuickBooks Online']);assert.equal((await j('oauth/status')).providers.quickbooks.mode,'sandbox');
const raw=JSON.stringify(DB.sqlite.prepare('SELECT value FROM business_records').all());assert.ok(!raw.includes('synthetic-refresh-token'));assert.ok(!raw.includes('synthetic-access-token'));assert.ok(!raw.includes(state));
await j('oauth/disconnect','POST',{provider:'zoho',confirm:true});assert.equal((await j('oauth/status')).providers.zoho.connected,false);assert.equal((await call('oauth/sync','POST',{provider:'zoho',confirm:true})).status,404);
const invoice=(await j('enterprise/billing','POST',{customer:'QA',description:'Mock',quantity:1,unitPrice:100,due:date})).invoice;ref='bp_'+invoice.id.replaceAll('-','');
for(const [provider,token,externalId,clientId] of [['Stripe','sk_test_QA1234567890123','cs_test_QA123',''],['Cashfree','synthetic-secret-12345','','cashfreeqa'],['PhonePe','synthetic-token-12345','',''],['PayPal','synthetic-token-12345','PAYPALQA123','']]){
 const r=await j('gateways/verify','POST',{provider,token,externalId,clientId,mode:'test',invoiceId:invoice.id,confirm:true});assert.equal(r.verified,true);assert.equal(r.mode,'test');
}
assert.equal((await j('commerce')).outstanding,10000);
amount=10000.4;for(const [provider,token,externalId,clientId] of [['Cashfree','synthetic-secret-12345','','cashfreeqa'],['PayPal','synthetic-token-12345','PAYPALQA123','']])assert.equal((await call('gateways/verify','POST',{provider,token,externalId,clientId,mode:'test',invoiceId:invoice.id,confirm:true})).status,409);
amount=10000;wrong=true;assert.equal((await call('gateways/verify','POST',{provider:'Stripe',token:'sk_live_QA1234567890123',externalId:'cs_live_QA123',mode:'live',invoiceId:invoice.id,confirm:true})).status,409);wrong=false;
assert.equal((await j('gateways/verify','POST',{provider:'Stripe',token:'sk_live_QA1234567890123',externalId:'cs_live_QA123',mode:'live',invoiceId:invoice.id,confirm:true})).verified,true);assert.equal((await j('commerce')).outstanding,0);

// Stripe existing-account OAuth, server-side account reference, no merchant key exposed.
const stripeEnv={...env,STRIPE_CONNECT_MODE:'test',STRIPE_CONNECT_CLIENT_ID:'ca_synthetic123',STRIPE_CONNECT_SECRET:'sk_test_synthetic123'};
assert.equal((await j('gateways/stripe/status')).configured,false);
assert.equal((await call('gateways/stripe/start','POST',{confirm:true})).status,503);
const stripeStart=await j('gateways/stripe/start','POST',{confirm:true},'stripe-owner',stripeEnv),stripeUrl=new URL(stripeStart.url);
assert.equal(stripeUrl.hostname,'connect.stripe.com');assert.equal(stripeUrl.searchParams.get('redirect_uri'),'https://test.invalid/api/gateways/stripe/callback');assert.equal(stripeUrl.searchParams.get('scope'),'read_write');
const stripeCb='gateways/stripe/callback?code=synthetic-code&state='+stripeUrl.searchParams.get('state');
assert.equal((await call(stripeCb,'GET',undefined,'other',stripeEnv)).status,400);
assert.equal((await call(stripeCb,'GET',undefined,'stripe-owner',stripeEnv)).status,200);
assert.equal((await call(stripeCb,'GET',undefined,'stripe-owner',stripeEnv)).status,400);
assert.equal((await j('gateways/stripe/status','GET',undefined,'stripe-owner',stripeEnv)).authorized,true);
assert.equal((await j('gateways/stripe/status','GET',undefined,'other',stripeEnv)).authorized,false);
const duplicateStripe=await j('gateways/stripe/start','POST',{confirm:true},'other',stripeEnv);
const duplicateCb='gateways/stripe/callback?code=synthetic-code&state='+new URL(duplicateStripe.url).searchParams.get('state');
assert.equal((await call(duplicateCb,'GET',undefined,'other',stripeEnv)).status,409);
assert.equal((await j('gateways/stripe/status','GET',undefined,'other',stripeEnv)).authorized,false);

const stripeInvoice=(await j('enterprise/billing','POST',{customer:'QA',description:'Mock Stripe',quantity:1,unitPrice:100,due:date},'stripe-owner',stripeEnv)).invoice;
ref='bp_'+stripeInvoice.id.replaceAll('-','');amount=10000;const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,opts)=>{if(url.includes('/checkout/sessions/'))assert.equal(opts.headers['Stripe-Account'],'acct_synthetic123');return originalFetch(url,opts)};
assert.equal((await j('gateways/verify','POST',{provider:'Stripe',connected:true,externalId:'cs_test_QA123',mode:'test',invoiceId:stripeInvoice.id,confirm:true},'stripe-owner',stripeEnv)).verified,true);
assert.equal((await j('commerce','GET',undefined,'stripe-owner',stripeEnv)).outstanding,10000);
assert.equal((await call('gateways/verify','POST',{provider:'Stripe',connected:true,externalId:'cs_live_QA123',mode:'live',invoiceId:stripeInvoice.id,confirm:true},'stripe-owner',stripeEnv)).status,409);
assert.ok(!JSON.stringify(DB.sqlite.prepare('SELECT value FROM business_records').all()).includes('never-store-synthetic-token'));
assert.equal((await j('gateways/stripe/disconnect','POST',{confirm:true},'stripe-owner',stripeEnv)).authorized,false);
console.log('Stripe Connect: mocked OAuth, owner binding, replay prevention, account-scoped verification, sandbox isolation and provider revocation passed.');
console.log('19.0: mocked OAuth state ownership/replay, encrypted token storage, refresh/sync, scheduled dispatch, disconnection, four merchant verification adapters, sandbox isolation and reference mismatch and fractional-paise rejection passed.');
