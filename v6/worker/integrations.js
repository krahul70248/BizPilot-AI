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
 if(path==='/api/integrations/status'&&method==='GET')return json({database:env.DB?'D1':'legacy/local',ownerHash:prefix.split('/')[1],businessId:business,authorized:allowed,whatsappSelfService:assistantSharedReady(env),whatsappAssistant:assistantLegacyReady(env)&&!assistantSharedReady(env)&&env.WHATSAPP_ASSISTANT_OWNER_HASH===prefix.split('/')[1]&&env.WHATSAPP_ASSISTANT_BUSINESS_ID===business,livePayments:allowed&&liveReady(env),whatsapp:allowed&&whatsappReady(env),template:allowed&&whatsappReady(env)?env.WHATSAPP_TEMPLATE_NAME:null,language:allowed&&whatsappReady(env)?env.WHATSAPP_TEMPLATE_LANGUAGE:null});
 if(!allowed)return fail('Integration requires explicitly authorized owner and business configuration',403);
 if(path==='/api/integrations/operations'&&method==='GET'){const r=await env.DB.prepare('SELECT request_id,kind,status,result,created_at FROM integration_operations WHERE owner=? AND business=? ORDER BY created_at DESC LIMIT 100').bind(prefix,business).all();return json({operations:r.results.map(x=>({...x,result:x.result?JSON.parse(x.result):null}))})}
 if(path==='/api/integrations/audit'&&method==='GET'){const r=await env.DB.prepare('SELECT action,created_at FROM security_events WHERE owner=? AND business=? ORDER BY created_at DESC LIMIT 100').bind(prefix,business).all();return json({events:r.results})}
 if(path==='/api/integrations/live-payment'&&method==='POST'){
  if(!liveReady(env))return fail('Live merchant not configured',503);
  const b=await body(request);if(b.confirm!==true)return fail('Explicit payment link approval required');const amount=positive(b.amount,100000),description=shortText(b.description,100),paise=roundMoneyProduct(2,amount);if(paise<100)return fail('Minimum INR 1');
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

// Read-only WhatsApp owner assistant. Explicit single-workspace binding; never sends unsolicited messages.
function assistantLegacyReady(env){
 return !!env.DB&&env.WHATSAPP_ASSISTANT_ENABLED==='true'&&/^[a-f0-9]{64}$/.test(env.WHATSAPP_ASSISTANT_OWNER_HASH||'')&&/^[\w-]{1,64}$/.test(env.WHATSAPP_ASSISTANT_BUSINESS_ID||'')&&/^[1-9]\d{7,14}$/.test(env.WHATSAPP_ASSISTANT_SENDER||'')&&/^\d{5,30}$/.test(env.WHATSAPP_PHONE_NUMBER_ID||'')&&/^v\d{1,2}\.\d$/.test(env.WHATSAPP_API_VERSION||'')&&!!env.WHATSAPP_ACCESS_TOKEN&&!!env.WHATSAPP_APP_SECRET&&!!env.WHATSAPP_VERIFY_TOKEN;
}
// Shared platform assistant: no business data is disclosed until the owner proves
// control of the requested WhatsApp number using a signed inbound pairing command.
function assistantSharedReady(env){return !!env.DB&&env.WHATSAPP_ASSISTANT_ENABLED==='true'&&env.WHATSAPP_SELF_SERVICE==='true'&&/^[1-9]\d{7,14}$/.test(env.WHATSAPP_ASSISTANT_PUBLIC_NUMBER||'')&&/^\d{5,30}$/.test(env.WHATSAPP_PHONE_NUMBER_ID||'')&&/^v\d{1,2}\.\d$/.test(env.WHATSAPP_API_VERSION||'')&&!!env.WHATSAPP_ACCESS_TOKEN&&!!env.WHATSAPP_APP_SECRET&&!!env.WHATSAPP_VERIFY_TOKEN}
function assistantWhatsAppReady(env){return assistantSharedReady(env)||assistantLegacyReady(env)}
async function waLinkKey(env,phone){return 'wa-link:'+await privateFingerprint(env.WHATSAPP_APP_SECRET,'phone:'+phone)}
async function waPairKey(env,code){return 'wa-pair:'+await privateFingerprint(env.WHATSAPP_APP_SECRET,'pair:'+code)}
async function waRecord(env,key){const r=await env.DB.prepare('SELECT value FROM business_records WHERE key=?').bind(key).first();return r?JSON.parse(r.value):null}
async function waWorkspaceLink(env,prefix,business){return await env.DB.prepare("SELECT key FROM business_records WHERE key LIKE 'wa-link:%' AND json_extract(value,'$.owner')=? AND json_extract(value,'$.business')=? LIMIT 1").bind(prefix,business).first()}
async function whatsappPairApi(path,method,request,env,prefix,business){
 if(path==='/api/whatsapp/pair'&&method==='GET')return json({configured:assistantSharedReady(env),connected:assistantSharedReady(env)&&!!await waWorkspaceLink(env,prefix,business),publicNumber:assistantSharedReady(env)?env.WHATSAPP_ASSISTANT_PUBLIC_NUMBER:null});
 if(!assistantSharedReady(env))return fail('Shared WhatsApp assistant not configured',503);
 if(path==='/api/whatsapp/pair'&&method==='POST'){
  const b=await body(request);if(b.consent!==true||typeof b.phone!=='string'||! /^[1-9]\d{7,14}$/.test(b.phone))return fail('Enter your WhatsApp number with country code and confirm consent');
  const phoneKey=await waLinkKey(env,b.phone),existing=await waRecord(env,phoneKey);
  if(existing&&existing.owner!==prefix)return fail('This number is already connected to another account',409);
  const code=crypto.randomUUID().replaceAll('-',''),key=await waPairKey(env,code),expires=Date.now()+600000;
  await env.DB.prepare("DELETE FROM business_records WHERE key LIKE 'wa-pair:%' AND (CAST(json_extract(value,'$.expires') AS INTEGER)<=? OR (json_extract(value,'$.owner')=? AND json_extract(value,'$.business')=?))").bind(Date.now(),prefix,business).run();
  const created=await env.DB.prepare("INSERT INTO business_records(key,value,revision) SELECT ?,?,1 WHERE (SELECT COUNT(*) FROM business_records WHERE key LIKE 'wa-pair:%' AND json_extract(value,'$.owner')=?)<20").bind(key,JSON.stringify({owner:prefix,business,phoneKey,expires}),prefix).run();
  if(created.meta.changes!==1)return fail('Too many pending pairing requests',429);
  return json({command:'LINK '+code,publicNumber:env.WHATSAPP_ASSISTANT_PUBLIC_NUMBER,expiresInSeconds:600});
 }
 if(path==='/api/whatsapp/pair'&&method==='DELETE'){
  await env.DB.prepare("DELETE FROM business_records WHERE (key LIKE 'wa-link:%' OR key LIKE 'wa-pair:%') AND json_extract(value,'$.owner')=? AND json_extract(value,'$.business')=?").bind(prefix,business).run();
  return json({connected:false});
 }
 return fail('Method not allowed',405);
}
async function waConsumePair(env,phone,code){
 const key=await waPairKey(env,code),phoneKey=await waLinkKey(env,phone),pending=await waRecord(env,key);
 if(!pending||pending.phoneKey!==phoneKey||pending.expires<=Date.now())return null;
 if(!(await businessList(env,pending.owner)).some(b=>b.id===pending.business))return null;
 // Atomic claim conditional on the still-valid challenge; a number cannot be reassigned to a different owner.
 const result=await env.DB.prepare("INSERT INTO business_records(key,value,revision) SELECT ?,?,1 WHERE EXISTS(SELECT 1 FROM business_records WHERE key=? AND CAST(json_extract(value,'$.expires') AS INTEGER)>?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,revision=business_records.revision+1 WHERE json_extract(business_records.value,'$.owner')=json_extract(excluded.value,'$.owner')").bind(phoneKey,JSON.stringify({owner:pending.owner,business:pending.business}),key,Date.now()).run();
 await env.DB.prepare('DELETE FROM business_records WHERE key=?').bind(key).run();
 return result.meta.changes===1?pending:null;
}
async function whatsappAnswer(env,scope,question,asOf){
 const q=question.trim().toLowerCase(),fmt=n=>'₹'+n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 if(/^(sales|sale|बिक्री|sales today|sales 7 days|sales 30 days)$/.test(q)){
  const period=q==='sales today'?1:q==='sales 7 days'?7:30,rows=await readRows(env,scope+'dataset.json'),d=realSnapshot(rows,{items:{},movements:[]},asOf,period);
  return d.lines?'Recorded sales ('+period+' days): '+fmt(d.revenue)+'; gross profit '+fmt(d.grossProfit)+'; '+d.orders+' orders across '+d.recordedDays+' recorded days. Not net profit.':'No sales recorded in the selected period.';
 }
 if(/^(stock|inventory|स्टॉक)$/.test(q)){
  const s=await readJSON(env,scope+'actual_stock.json',{items:{}}),items=Object.values(s.items);
  return items.length?'Measured inventory ('+items.length+' products):\n'+items.slice(0,20).map(x=>x.product+': '+x.quantity+(x.quantity<=x.threshold?' (low)':'')).join('\n')+(items.length>20?'\nSee dashboard for remaining products.':''):'No measured stock recorded.';
 }
 if(/^(due|outstanding|payments|outstanding payments|बकाया)$/.test(q)){
  const invoices=(await readJSON(env,scope+'billing.json',[])).filter(outstandingInvoice),late=invoices.filter(x=>x.due<asOf);
  return 'Recorded unpaid invoices: '+invoices.length+' · '+fmt(invoices.reduce((n,x)=>n+x.amount,0)/100)+'; overdue: '+late.length+' · '+fmt(late.reduce((n,x)=>n+x.amount,0)/100)+'. Test payments are not settlements.';
 }
 return 'Try: sales, sales today, sales 7 days, stock, due. हिंदी: बिक्री, स्टॉक, बकाया. Read-only summaries from your recorded workspace.';
}
async function whatsappWebhook(request,env){
 if(!assistantWhatsAppReady(env))return fail('WhatsApp assistant not configured',503);
 const u=new URL(request.url);
 if(request.method==='GET')return u.searchParams.get('hub.mode')==='subscribe'&&u.searchParams.get('hub.verify_token')===env.WHATSAPP_VERIFY_TOKEN&&/^\d{1,100}$/.test(u.searchParams.get('hub.challenge')||'')?new Response(u.searchParams.get('hub.challenge'),{headers:{'Cache-Control':'no-store'}}):fail('Forbidden',403);
 if(request.method!=='POST')return fail('Method not allowed',405);
 const sig=request.headers.get('x-hub-signature-256')||'';
 if(!/^sha256=[a-f0-9]{64}$/.test(sig))return fail('Forbidden',403);
 const reader=request.body?.getReader();if(!reader)return fail('Invalid payload');
 const chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return fail('Payload too large',413)}chunks.push(value)}}finally{reader.releaseLock()}
 const raw=new Uint8Array(size);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.length}
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.WHATSAPP_APP_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const signature=Uint8Array.from(sig.slice(7).match(/../g),x=>parseInt(x,16));
 if(!await crypto.subtle.verify('HMAC',key,signature,raw))return fail('Forbidden',403);
 let payload;try{payload=JSON.parse(new TextDecoder().decode(raw))}catch{return fail('Invalid payload')}
 if(payload?.object!=='whatsapp_business_account')return json({received:true});

 for(const entry of Array.isArray(payload.entry)?payload.entry:[])for(const change of Array.isArray(entry?.changes)?entry.changes:[]){
  const v=change?.value;if(change?.field!=='messages'||v?.metadata?.phone_number_id!==env.WHATSAPP_PHONE_NUMBER_ID)continue;
  for(const m of Array.isArray(v.messages)?v.messages:[]){
   if(!/^[1-9]\d{7,14}$/.test(m?.from||'')||m.type!=='text'||typeof m.text?.body!=='string'||m.text.body.length>500||typeof m.id!=='string'||m.id.length>256||!/^\d{10}$/.test(m.timestamp||'')||Math.abs(Date.now()/1000-Number(m.timestamp))>3600)continue;
   const pair=/^LINK ([a-f0-9]{32})$/i.exec(m.text.body.trim());
   if(pair&&assistantSharedReady(env)){await waConsumePair(env,m.from,pair[1].toLowerCase());continue}
   let link=assistantSharedReady(env)?await waRecord(env,await waLinkKey(env,m.from)):null;
   if(!link&&!assistantSharedReady(env)&&assistantLegacyReady(env)&&m.from===env.WHATSAPP_ASSISTANT_SENDER)link={owner:'users/'+env.WHATSAPP_ASSISTANT_OWNER_HASH+'/',business:env.WHATSAPP_ASSISTANT_BUSINESS_ID};
   if(!link)continue;
   const prefix=link.owner,business=link.business,scope=prefix+'businesses/'+business+'/';
   if(!(await businessList(env,prefix)).some(b=>b.id===business))continue;
   const fingerprint=await privateFingerprint(env.WHATSAPP_APP_SECRET,m.id),id=fingerprint.slice(0,8)+'-'+fingerprint.slice(8,12)+'-'+fingerprint.slice(12,16)+'-'+fingerprint.slice(16,20)+'-'+fingerprint.slice(20,32);
   const old=await reserveOperation(env,prefix,business,id,'whatsapp-assistant',fingerprint);if(old)continue;
   try{const reply=await whatsappAnswer(env,scope,m.text.body,iso(new Date()));
    const result=await providerJson('https://graph.facebook.com/'+env.WHATSAPP_API_VERSION+'/'+env.WHATSAPP_PHONE_NUMBER_ID+'/messages',{method:'POST',headers:{Authorization:'Bearer '+env.WHATSAPP_ACCESS_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:m.from,type:'text',text:{body:reply},context:{message_id:m.id}})});
    if(!result.messages?.[0]?.id)throw Error('Provider acknowledgement missing');
    await finishOperation(env,prefix,business,id,'succeeded',{accepted:true});
   }catch{await finishOperation(env,prefix,business,id,'failed',{accepted:false})}
  }
 }
 return json({received:true});
}
