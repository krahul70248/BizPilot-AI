// Single-merchant integration gate. Configure owner hash + business ID explicitly.
function integrationAllowed(env,prefix,business){return !!env.DB&&env.INTEGRATION_OWNER_HASH===prefix.split('/')[1]&&env.INTEGRATION_BUSINESS_ID===business}
function liveReady(env){return env.RAZORPAY_LIVE_ENABLED==='true'&&/^rzp_live_[A-Za-z0-9]+$/.test(env.RAZORPAY_LIVE_KEY_ID||'')&&!!env.RAZORPAY_LIVE_KEY_SECRET}
function whatsappReady(env){return env.WHATSAPP_ENABLED==='true'&&/^\d{5,30}$/.test(env.WHATSAPP_PHONE_NUMBER_ID||'')&&/^v\d{1,2}\.\d$/.test(env.WHATSAPP_API_VERSION||'')&&/^[a-z0-9_]{1,100}$/.test(env.WHATSAPP_TEMPLATE_NAME||'')&&/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(env.WHATSAPP_TEMPLATE_LANGUAGE||'')&&!!env.WHATSAPP_ACCESS_TOKEN}
function validRequestId(id){return typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)}
async function reserveOperation(env,prefix,business,id,kind,fingerprint){
 if(!validRequestId(id))throw Error('Invalid request ID');
 const existing=await env.DB.prepare('SELECT kind,fingerprint,status,result FROM integration_operations WHERE owner=? AND business=? AND request_id=?').bind(prefix,business,id).first();
 if(existing){if(existing.kind!==kind||existing.fingerprint!==fingerprint)throw Error('Request ID already used for different inputs');return existing}
 const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM integration_operations WHERE owner=? AND business=? AND kind=? AND created_at >= datetime('now','-1 hour')").bind(prefix,business,kind).first();if(count.n>=10)throw Error('Hourly provider operation limit reached');
 const result=await env.DB.prepare('INSERT OR IGNORE INTO integration_operations(owner,business,request_id,kind,fingerprint,status) VALUES(?,?,?,?,?,?)').bind(prefix,business,id,kind,fingerprint,'pending').run();
 if(result.meta.changes!==1)return {status:'pending'};
 return null;
}
async function finishOperation(env,prefix,business,id,status,result){
 await env.DB.prepare('UPDATE integration_operations SET status=?,result=? WHERE owner=? AND business=? AND request_id=?').bind(status,JSON.stringify(result),prefix,business,id).run();
}
async function privateFingerprint(secret,data){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const h=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(data));return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('')}
async function providerJson(url,options){const r=await fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Provider rejected request ('+r.status+')');return r.json()}
async function liveRazor(env,path,method='GET',data){return providerJson('https://api.razorpay.com/v1/'+path,{method,headers:{Authorization:'Basic '+btoa(env.RAZORPAY_LIVE_KEY_ID+':'+env.RAZORPAY_LIVE_KEY_SECRET),'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})})}
function safePayUrl(value){const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='rzp.io'||u.hostname.endsWith('.rzp.io')||u.hostname==='razorpay.com'||u.hostname.endsWith('.razorpay.com'))}
async function integrationApi(path,method,request,env,prefix,business,scope){
 const allowed=integrationAllowed(env,prefix,business);
 if(path==='/api/integrations/status'&&method==='GET')return json({database:env.DB?'D1':'legacy/local',ownerHash:prefix.split('/')[1],businessId:business,authorized:allowed,livePayments:allowed&&liveReady(env),whatsapp:allowed&&whatsappReady(env),template:allowed&&whatsappReady(env)?env.WHATSAPP_TEMPLATE_NAME:null,language:allowed&&whatsappReady(env)?env.WHATSAPP_TEMPLATE_LANGUAGE:null});
 if(!allowed)return fail('Integration requires explicitly authorized owner and business configuration',403);
 if(path==='/api/integrations/operations'&&method==='GET'){const r=await env.DB.prepare('SELECT request_id,kind,status,result,created_at FROM integration_operations WHERE owner=? AND business=? ORDER BY created_at DESC LIMIT 100').bind(prefix,business).all();return json({operations:r.results.map(x=>({...x,result:x.result?JSON.parse(x.result):null}))})}
 if(path==='/api/integrations/audit'&&method==='GET'){const r=await env.DB.prepare('SELECT action,created_at FROM security_events WHERE owner=? AND business=? ORDER BY created_at DESC LIMIT 100').bind(prefix,business).all();return json({events:r.results})}
 if(path==='/api/integrations/live-payment'&&method==='POST'){
  if(!liveReady(env))return fail('Live merchant not configured',503);
  const b=await body(request);if(b.confirm!==true)return fail('Explicit payment link approval required');const amount=positive(b.amount,100000),description=shortText(b.description,100),paise=Math.round(amount*100);if(paise<100)return fail('Minimum INR 1');
  const fingerprint=await digestText(JSON.stringify([paise,description])),old=await reserveOperation(env,prefix,business,b.requestId,'live-payment',fingerprint);
  if(old){if(old.status==='succeeded')return json({payment:JSON.parse(old.result)});return fail('Previous operation pending or uncertain. Do not retry; reconcile in provider dashboard.',409)}
  const reference_id='bp_'+b.requestId.replaceAll('-','').slice(0,26);
  try{
   const p=await liveRazor(env,'payment_links','POST',{amount:paise,currency:'INR',description,reference_id,accept_partial:false,notify:{sms:false,email:false},reminder_enable:false});
   if(!/^plink_[A-Za-z0-9]+$/.test(p.id)||p.amount!==paise||p.currency!=='INR'||p.reference_id!==reference_id||!safePayUrl(p.short_url))throw Error('Unexpected provider response');
   const payment={id:p.id,reference_id,amount:paise,description,url:p.short_url,status:'created',mode:'live'};await finishOperation(env,prefix,business,b.requestId,'succeeded',payment);await logSecurity(env.DB,prefix,business,'Live payment link created');return json({payment});
  }catch(e){await finishOperation(env,prefix,business,b.requestId,'uncertain',{reference_id});return fail('Provider result uncertain. Check Razorpay dashboard before creating another link.',502)}
 }
 if(path==='/api/integrations/live-payment/verify'&&method==='POST'){
  if(!liveReady(env))return fail('Live merchant not configured',503);const b=await body(request);if(!validRequestId(b.requestId))return fail('Invalid request ID');
  const record=await env.DB.prepare('SELECT kind,status,result FROM integration_operations WHERE owner=? AND business=? AND request_id=?').bind(prefix,business,b.requestId).first();
  if(!record||record.kind!=='live-payment'||record.status!=='succeeded')return fail('Payment not found',404);
  const payment=JSON.parse(record.result),p=await liveRazor(env,'payment_links/'+payment.id);
  if(p.id!==payment.id||p.reference_id!==payment.reference_id||p.amount!==payment.amount||p.currency!=='INR')return fail('Provider verification mismatch',502);
  payment.status=p.status==='paid'&&p.amount_paid===p.amount?'paid':p.status==='paid'?'unverified':p.status;await finishOperation(env,prefix,business,b.requestId,'succeeded',payment);await logSecurity(env.DB,prefix,business,'Live payment status verified');return json({payment});
 }
 if(path==='/api/integrations/whatsapp'&&method==='POST'){
  if(!whatsappReady(env))return fail('WhatsApp business not configured',503);const b=await body(request);if(b.confirm!==true||b.optIn!==true)return fail('Recipient opt-in and send approval required');if(typeof b.phone!=='string'||!/^\d{8,15}$/.test(b.phone))return fail('Enter international number digits only');
  const fingerprint=await privateFingerprint(env.WHATSAPP_ACCESS_TOKEN,JSON.stringify([b.phone,env.WHATSAPP_TEMPLATE_NAME,env.WHATSAPP_TEMPLATE_LANGUAGE])),old=await reserveOperation(env,prefix,business,b.requestId,'whatsapp',fingerprint);
  if(old){if(old.status==='succeeded')return json({message:JSON.parse(old.result)});return fail('Previous message pending or uncertain; check provider dashboard.',409)}
  try{const p=await providerJson('https://graph.facebook.com/'+env.WHATSAPP_API_VERSION+'/'+env.WHATSAPP_PHONE_NUMBER_ID+'/messages',{method:'POST',headers:{Authorization:'Bearer '+env.WHATSAPP_ACCESS_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:b.phone,type:'template',template:{name:env.WHATSAPP_TEMPLATE_NAME,language:{code:env.WHATSAPP_TEMPLATE_LANGUAGE}}})});const id=p.messages?.[0]?.id;if(typeof id!=='string'||!id)throw Error('Message ID unavailable');const message={id,status:'accepted',recipient:'••••'+b.phone.slice(-4),template:env.WHATSAPP_TEMPLATE_NAME};await finishOperation(env,prefix,business,b.requestId,'succeeded',message);await logSecurity(env.DB,prefix,business,'WhatsApp template accepted');return json({message})}catch(e){await finishOperation(env,prefix,business,b.requestId,'uncertain',{});return fail('Message outcome uncertain; do not retry until reconciled.',502)}
 }
 return null;
}
