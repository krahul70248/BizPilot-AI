// Merchant-owned, read-only verification of externally created checkout records.
// Each external checkout must carry BizPilot's unique invoice reference.
const invoiceRef19=id=>'bp_'+id.replaceAll('-','');
// Reject malformed or fractional-paise amounts instead of rounding them into a match.
function amountMinor19(v){if(typeof v==='number'&&Number.isFinite(v))v=String(v);if(typeof v!=='string'||! /^\d{1,13}(?:\.\d{1,2})?$/.test(v))return null;const [whole,part='']=v.split('.'),n=Number(whole)*100+Number(part.padEnd(2,'0'));return Number.isSafeInteger(n)&&n>0?n:null}
// Existing-account Stripe Connect OAuth. Disabled until a registered platform is configured.
const stripeConnectKey=scope=>scope+'stripe_connect.json';
function stripeConnectConfig(env){
 const mode=env.STRIPE_CONNECT_MODE;
 if(!['test','live'].includes(mode)||!/^ca_[A-Za-z0-9]+$/.test(env.STRIPE_CONNECT_CLIENT_ID||'')||!new RegExp('^(sk|rk)_'+mode+'_[A-Za-z0-9]+$').test(env.STRIPE_CONNECT_SECRET||'')||!/^https:\/\/[a-z0-9.-]+$/.test(env.PUBLIC_ORIGIN||''))return null;
 return {mode,id:env.STRIPE_CONNECT_CLIENT_ID,secret:env.STRIPE_CONNECT_SECRET,callback:env.PUBLIC_ORIGIN+'/api/gateways/stripe/callback'};
}
async function stripeConnectExchange(config,code){
 const r=await fetch('https://connect.stripe.com/oauth/token',{method:'POST',headers:{Authorization:'Basic '+btoa(config.secret+':'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code}).toString(),redirect:'manual',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('Stripe authorization rejected');return r.json();
}
async function stripeConnectCallback(request,env,prefix){
 const c=stripeConnectConfig(env),u=new URL(request.url),state=u.searchParams.get('state')||'',code=u.searchParams.get('code')||'';
 if(!c||u.origin+u.pathname!==c.callback||! /^[a-f0-9]{64}$/.test(state)||!code||code.length>2048||u.searchParams.has('error'))return fail('Authorization cancelled or invalid',400);
 const hash=await digestText(state),key=prefix+'stripe_states/'+hash,st=await readJSON(env,key,null);
 if(!st||st.owner!==prefix||st.expires<Date.now()||st.mode!==c.mode||st.callback!==c.callback||st.clientId!==c.id)return fail('Expired or mismatched authorization',400);
 const consumed=await env.DB.prepare('INSERT OR IGNORE INTO security_events(id,owner,business,action) VALUES(?,?,?,?)').bind('stripe-state:'+hash,prefix,st.business,'stripe_oauth_consumed').run();
 if(consumed.meta.changes!==1)return fail('Authorization already consumed',409);
 if(await readJSON(env,stripeConnectKey(st.scope),null))return fail('Business already has an account connection',409);
 try{
  const result=await stripeConnectExchange(c,code);
  if(result.scope!=='read_write'||result.livemode!==(c.mode==='live')||!/^acct_[A-Za-z0-9]+$/.test(result.stripe_user_id||''))throw Error('Stripe account mode or scope mismatch');
  const claim='stripe-account:'+await digestText(c.id+':'+c.mode+':'+result.stripe_user_id);
  const claimed=await env.DB.prepare('INSERT OR IGNORE INTO security_events(id,owner,business,action) VALUES(?,?,?,?)').bind(claim,prefix,st.business,'stripe_account_claim').run();
  if(claimed.meta.changes!==1){const previous=await env.DB.prepare('SELECT owner,business FROM security_events WHERE id=?').bind(claim).first();if(previous?.owner!==prefix||previous?.business!==st.business)return fail('Merchant account is already connected to another business',409)}
  await env.BUCKET.put(stripeConnectKey(st.scope),JSON.stringify({accountId:result.stripe_user_id,mode:c.mode,clientId:c.id,connectedAt:new Date().toISOString()}));
  await env.BUCKET.put(key,'null');
  return new Response('<!doctype html><meta charset="utf-8"><title>Stripe authorized</title><h1>Stripe authorization received</h1><p>Return to BizPilot and verify your merchant payment. Authorization is not a settlement.</p><a href="/">Return to BizPilot</a>',{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'"}});
 }catch{return fail('Stripe connection failed; start again',502)}
}
async function stripeConnectApi(path,method,request,env,scope,prefix,business){
 const c=stripeConnectConfig(env),key=stripeConnectKey(scope),saved=await readJSON(env,key,null);
 if(path==='/api/gateways/stripe/status'&&method==='GET')return json({configured:!!c,authorized:!!saved&&!!c&&saved.mode===c.mode&&saved.clientId===c.id,mode:c?.mode||null,connectedAt:saved?.connectedAt||null});
 if(path==='/api/gateways/stripe/start'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true)return fail('Explicit merchant authorization required');if(!c)return fail('Stripe Connect platform not configured',503);if(saved)return fail('Business already connected',409);
  const limit=await env.DB.prepare("INSERT INTO security_events(id,owner,business,action) SELECT ?,?,?,'stripe_oauth_start' WHERE (SELECT COUNT(*) FROM security_events WHERE owner=? AND action='stripe_oauth_start' AND created_at>=datetime('now','-1 hour'))<10").bind(crypto.randomUUID(),prefix,business,prefix).run();if(limit.meta.changes!==1)return fail('Authorization rate limit reached',429);
  const state=hex19(crypto.getRandomValues(new Uint8Array(32))),hash=await digestText(state);
  await env.BUCKET.put(prefix+'stripe_states/'+hash,JSON.stringify({owner:prefix,business,scope,mode:c.mode,clientId:c.id,callback:c.callback,expires:Date.now()+300000}));
  const params=new URLSearchParams({response_type:'code',client_id:c.id,scope:'read_write',redirect_uri:c.callback,state});
  return json({url:'https://connect.stripe.com/oauth/authorize?'+params});
 }
 if(path==='/api/gateways/stripe/disconnect'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true)return fail('Confirm disconnect');if(!c||!saved||saved.clientId!==c.id||saved.mode!==c.mode)return fail('No matching connection',409);
  try{const r=await fetch('https://connect.stripe.com/oauth/deauthorize',{method:'POST',headers:{Authorization:'Basic '+btoa(c.secret+':'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:c.id,stripe_user_id:saved.accountId}).toString(),redirect:'manual',signal:AbortSignal.timeout(15000)});if(!r.ok||(await r.json()).stripe_user_id!==saved.accountId)throw Error('Revocation failed');await env.BUCKET.put(key,'null');await env.DB.prepare('DELETE FROM security_events WHERE id=? AND owner=? AND business=?').bind('stripe-account:'+await digestText(c.id+':'+c.mode+':'+saved.accountId),prefix,business).run();return json({authorized:false})}catch{return fail('Revocation not confirmed; check Stripe dashboard',502)}
 }
 return null;
}
async function gatewayApi19(path,method,request,env,scope,prefix,business){
 if(path.startsWith('/api/gateways/stripe/'))return stripeConnectApi(path,method,request,env,scope,prefix,business);
 if(path==='/api/gateways/verify'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true||!['Stripe','Cashfree','PhonePe','PayPal'].includes(b.provider)||!['test','live'].includes(b.mode))return fail('Confirm provider and environment');
  const billsKey=scope+'billing.json',bills=await readJSON(env,billsKey,[]),invoice=bills.find(i=>i.id===b.invoiceId);if(!invoice)return fail('Invoice not found',404);
  const limit=await env.DB.prepare("INSERT INTO security_events(id,owner,business,action) SELECT ?,?,?,'gateway_verify' WHERE (SELECT COUNT(*) FROM security_events WHERE owner=? AND action='gateway_verify' AND created_at>=datetime('now','-1 hour'))<30").bind(crypto.randomUUID(),prefix,business,prefix).run();if(limit.meta.changes!==1)return fail('Verification rate limit reached',429);
  const ref=invoiceRef19(invoice.id),mode=b.mode,live=mode==='live',id=b.externalId;let token,accountHeader={};if(b.provider==='Stripe'&&b.connected===true){const c=stripeConnectConfig(env),saved=await readJSON(env,stripeConnectKey(scope),null);if(!c||!saved||saved.mode!==mode||c.mode!==mode||saved.clientId!==c.id||!/^acct_[A-Za-z0-9]+$/.test(saved.accountId||''))return fail('Connect Stripe for this business and environment first',409);token=c.secret;accountHeader={'Stripe-Account':saved.accountId}}else token=accessToken18(b.token);let paid=false,providerId;
  try{
   if(b.provider==='Stripe'){if(!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id||'')||!new RegExp('^(sk|rk)_'+mode+'_[A-Za-z0-9]+$').test(token))return fail('Stripe session ID or key mode mismatch');const p=await providerRead18('https://api.stripe.com/v1/checkout/sessions/'+id,{Authorization:'Bearer '+token,...accountHeader});if(p.id!==id||p.client_reference_id!==ref||p.amount_total!==invoice.amount||p.currency!=='inr'||p.livemode!==live||p.mode!=='payment')return fail('Provider verification mismatch',409);paid=p.payment_status==='paid'&&p.status==='complete';providerId=p.id}
   if(b.provider==='Cashfree'){if(typeof b.clientId!=='string'||!/^[A-Za-z0-9_-]{4,160}$/.test(b.clientId))return fail('Cashfree client ID required');const host=live?'api.cashfree.com':'sandbox.cashfree.com',p=await providerRead18('https://'+host+'/pg/links/'+ref,{'x-client-id':b.clientId,'x-client-secret':token,'x-api-version':'2022-09-01'});if(p.link_id!==ref||p.link_currency!=='INR'||amountMinor19(p.link_amount)!==invoice.amount)return fail('Provider verification mismatch',409);paid=p.link_status==='PAID'&&amountMinor19(p.link_amount_paid)===invoice.amount;providerId=String(p.cf_link_id||'');}
   if(b.provider==='PhonePe'){const host=live?'https://api.phonepe.com/apis/pg':'https://api-preprod.phonepe.com/apis/pg-sandbox',p=await providerRead18(host+'/checkout/v2/order/'+ref+'/status?details=true',{Authorization:'O-Bearer '+token});if(p.amount!==invoice.amount||(p.currency&&p.currency!=='INR'))return fail('Provider verification mismatch',409);const completed=(p.paymentDetails||[]).filter(x=>x.state==='COMPLETED'&&(!x.currency||x.currency==='INR'));paid=p.state==='COMPLETED'&&completed.length===1&&completed[0].amount===invoice.amount;providerId=p.orderId}
   if(b.provider==='PayPal'){if(typeof id!=='string'||!/^[A-Z0-9]{8,40}$/.test(id))return fail('PayPal order ID required');const host=live?'api-m.paypal.com':'api-m.sandbox.paypal.com',p=await providerRead18('https://'+host+'/v2/checkout/orders/'+id,{Authorization:'Bearer '+token});const units=p.purchase_units;if(p.id!==id||!Array.isArray(units)||units.length!==1||units[0].custom_id!==ref||units[0].amount?.currency_code!=='INR'||amountMinor19(units[0].amount.value)!==invoice.amount)return fail('Provider verification mismatch',409);const captures=units[0].payments?.captures||[];paid=p.status==='COMPLETED'&&captures.length===1&&captures[0].status==='COMPLETED'&&captures[0].final_capture===true&&captures[0].amount?.currency_code==='INR'&&amountMinor19(captures[0].amount.value)===invoice.amount;providerId=captures[0]?.id||id}
   if(typeof providerId!=='string'||!providerId||providerId.length>160)return fail('Invalid provider receipt',502);
  }catch{return fail('Provider verification failed. Check credentials, environment and reference.',502)}
  if(!paid)return json({verified:false,mode,detail:'Full payment not confirmed by provider'});
  if(!live)return json({verified:true,mode,detail:'Sandbox verification only; invoice remains unchanged'});
  const receipt=b.provider+':'+providerId;if(!outstandingInvoice(invoice)&&invoice.paymentId!==receipt)return fail('Invoice already reconciled',409);if(bills.some(i=>i.id!==invoice.id&&i.paymentId===receipt))return fail('Payment already recorded',409);invoice.status='Paid ('+b.provider+' verified)';invoice.paymentId=receipt;await env.BUCKET.put(billsKey,JSON.stringify(bills));return json({verified:true,mode,detail:'Provider confirmed full payment; settlement is not verified'});
 }
 return null
}
