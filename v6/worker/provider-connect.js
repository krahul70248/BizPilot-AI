// Provider connections are on-demand, merchant-owned and ephemeral: never store raw credentials.
const zohoHosts18={US:'www.zohoapis.com',IN:'www.zohoapis.in',EU:'www.zohoapis.eu',AU:'www.zohoapis.com.au',JP:'www.zohoapis.jp',CA:'www.zohoapis.ca'};
function accessToken18(token){if(typeof token!=='string'||token.length<16||token.length>4096||!/^[A-Za-z0-9._~+\/=-]+$/.test(token))throw Error('Enter a valid provider access token');return token}
async function providerRead18(url,headers,method='GET',payload){const r=await fetch(url,{method,headers:{Accept:'application/json',...headers},redirect:'manual',signal:AbortSignal.timeout(15000),...(payload?{body:JSON.stringify(payload)}:{})});if(!r.ok)throw Error('Provider request rejected ('+r.status+'). Check account, token and permissions.');const text=await r.text();if(text.length>3e6)throw Error('Provider response too large');return JSON.parse(text)}
function invoice18(id,date,due,total,balance,currency){if(typeof id!=='string'||!id||id.length>120||!validDate(date)||!validDate(due)||!Number.isFinite(total)||total<0||total>1e12||!Number.isFinite(balance)||balance<0||balance>total||typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency))throw Error('Provider invoice missing required valid fields');return {id,date,due,total,balance,currency}}
async function providerConnect18(path,method,request,env,scope,prefix,business){
 const key=scope+'provider_accounting.json';
 if(method==='POST'&&['/api/providers/accounting','/api/providers/razorpay'].includes(path)){const limit=await env.DB.prepare("INSERT INTO security_events(id,owner,business,action) SELECT ?,?,?,'provider_request' WHERE (SELECT COUNT(*) FROM security_events WHERE owner=? AND action='provider_request' AND created_at>=datetime('now','-1 hour'))<30").bind(crypto.randomUUID(),prefix,business,prefix).run();if(limit.meta.changes!==1)return fail('Provider request limit reached',429)}
 if(path==='/api/providers/accounting'&&method==='GET')return json({snapshots:await readJSON(env,key,{})});
 if(path==='/api/providers/accounting'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true||!['Zoho Books','QuickBooks Online'].includes(b.provider)||typeof b.accountId!=='string'||!/^\d{1,32}$/.test(b.accountId))return fail('Choose provider, company ID and confirm read-only retrieval');
  const token=accessToken18(b.token);let records,more=false,mode='live';
  try{if(b.provider==='Zoho Books'){if(!Object.hasOwn(zohoHosts18,b.region))return fail('Choose Zoho data region');const data=await providerRead18('https://'+zohoHosts18[b.region]+'/books/v3/invoices?organization_id='+b.accountId+'&page=1&per_page=100',{Authorization:'Zoho-oauthtoken '+token});if(data.code!==0||!Array.isArray(data.invoices))throw Error('Unexpected Zoho response');records=data.invoices.map(i=>invoice18(i.invoice_id,i.date,i.due_date,i.total,i.balance,i.currency_code));more=data.page_context?.has_more_page===true}
   else{if(!['live','sandbox'].includes(b.mode))return fail('Choose QuickBooks environment');mode=b.mode;const host=mode==='sandbox'?'sandbox-quickbooks.api.intuit.com':'quickbooks.api.intuit.com',data=await providerRead18('https://'+host+'/v3/company/'+b.accountId+'/query?query='+encodeURIComponent('SELECT * FROM Invoice STARTPOSITION 1 MAXRESULTS 100'),{Authorization:'Bearer '+token});if(!data.QueryResponse||typeof data.QueryResponse!=='object')throw Error('Unexpected QuickBooks response');const list=data.QueryResponse.Invoice??[];if(!Array.isArray(list))throw Error('Unexpected invoice response');records=list.map(i=>invoice18(i.Id,i.TxnDate,i.DueDate,i.TotalAmt,i.Balance,i.CurrencyRef?.value));more=list.length>=100}
   if(records.length>100||new Set(records.map(r=>r.id)).size!==records.length)throw Error('Invalid provider invoice page');
  }catch(e){return fail('Accounting retrieval failed. Check provider token, permission, company and response.',502)}
  const all=await readJSON(env,key,{}),snapshot={provider:b.provider,mode,accountHint:'••••'+b.accountId.slice(-4),fetchedAt:new Date().toISOString(),records,more};all[b.provider]=snapshot;await env.BUCKET.put(key,JSON.stringify(all));return json({snapshot});
 }
 if(path==='/api/providers/razorpay'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true||!['create','verify'].includes(b.action)||typeof b.keyId!=='string'||!/^rzp_(test|live)_[A-Za-z0-9]{4,80}$/.test(b.keyId)||typeof b.secret!=='string'||!/^[A-Za-z0-9_+=\/-]{8,160}$/.test(b.secret))return fail('Valid merchant API credentials and confirmation required');
  const mode=b.keyId.startsWith('rzp_live_')?'live':'test',headers={Authorization:'Basic '+btoa(b.keyId+':'+b.secret),'Content-Type':'application/json'},billsKey=scope+'billing.json',linksKey=scope+'merchant_hosted_links.json',bills=await readJSON(env,billsKey,[]),invoice=bills.find(i=>i.id===b.invoiceId),links=await readJSON(env,linksKey,[]);
  if(!invoice)return fail('Invoice not found',404);
  if(b.action==='create'){
   if(!outstandingInvoice(invoice)||links.some(l=>l.invoiceId===invoice.id))return fail('Unpaid invoice without existing checkout link required',409);
   if(!validRequestId(invoice.id))return fail('Valid request ID required');
   const fp=await digestText(JSON.stringify([invoice.id,invoice.amount,b.keyId])),old=await reserveOperation(env,prefix,business,invoice.id,'merchant-razorpay',fp),ref='bp_'+invoice.id.replaceAll('-','').slice(0,26);
   let link;
   if(old){if(old.status!=='succeeded')return fail('Previous operation uncertain; reconcile in merchant dashboard',409);link=JSON.parse(old.result)}
   else{try{const p=await providerRead18('https://api.razorpay.com/v1/payment_links',headers,'POST',{amount:invoice.amount,currency:'INR',reference_id:ref,description:'BizPilot invoice '+invoice.number,accept_partial:false,notify:{sms:false,email:false},reminder_enable:false});if(!/^plink_[A-Za-z0-9]+$/.test(p.id)||p.amount!==invoice.amount||p.currency!=='INR'||p.reference_id!==ref||!safePayUrl(p.short_url))throw Error('Provider response mismatch');link={invoiceId:invoice.id,provider:'Razorpay',url:p.short_url,providerId:p.id,referenceId:ref,mode,status:mode==='test'?'Test link created — unpaid':'Provider link created — unpaid',amount:invoice.amount,currency:'INR',createdAt:new Date().toISOString()};await finishOperation(env,prefix,business,invoice.id,'succeeded',link)}catch{await finishOperation(env,prefix,business,invoice.id,'uncertain',{referenceId:ref});return fail('Provider result uncertain. Check merchant dashboard before retrying.',502)}}
   links.push(link);await env.BUCKET.put(linksKey,JSON.stringify(links));return json({link});
  }
  const link=links.find(l=>l.invoiceId===invoice.id&&l.provider==='Razorpay'&&l.providerId);if(!link||link.mode!==mode)return fail('Matching merchant-created payment link required',404);
  let p;try{p=await providerRead18('https://api.razorpay.com/v1/payment_links/'+link.providerId,headers)}catch{return fail('Provider verification unavailable',502)}
  if(p.id!==link.providerId||p.reference_id!==link.referenceId||p.amount!==invoice.amount||p.currency!=='INR'||p.short_url!==link.url)return fail('Provider verification mismatch',502);
  if(p.status==='paid'&&p.amount_paid===invoice.amount){if(mode==='test'){link.status='Test payment verified — not real funds'}else{if(!outstandingInvoice(invoice)&&invoice.paymentId!==link.providerId)return fail('Invoice already reconciled',409);if(bills.some(i=>i.id!==invoice.id&&i.paymentId===link.providerId))return fail('Payment already used',409);invoice.status='Paid (Razorpay verified)';invoice.paymentId=link.providerId;link.status='Provider verified paid';await env.BUCKET.put(billsKey,JSON.stringify(bills))}await env.BUCKET.put(linksKey,JSON.stringify(links))}
  return json({link,invoiceStatus:invoice.status});
 }
 return null;
}
async function tallyControl18(path,method,request,env,scope){
 const key=scope+'tally_bridge.json',config=await readJSON(env,key,null);
 if(path==='/api/providers/tally'&&method==='GET')return json({connected:!!config,lastReceived:config?.lastReceived||null});
 if(path==='/api/providers/tally'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true||!['rotate','revoke'].includes(b.action))return fail('Confirmation required');
  if(config)await env.BUCKET.put('tally_tokens/'+config.hash,JSON.stringify({revoked:true}));
  if(b.action==='revoke'){await env.BUCKET.put(key,'null');return json({connected:false})}
  const token='bp_tally_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join(''),hash=await digestText(token);await env.BUCKET.put('tally_tokens/'+hash,JSON.stringify({scope}));await env.BUCKET.put(key,JSON.stringify({hash,lastReceived:null}));return json({connected:true,token});
 }
 return null;
}
async function tallyIngest18(request,env){
 const match=/^Bearer (bp_tally_[a-f0-9]{64})$/.exec(request.headers.get('Authorization')||'');if(!match)return fail('Tally bridge token required',401);
 const hash=await digestText(match[1]),record=await readJSON(env,'tally_tokens/'+hash,null);if(!record||record.revoked||!/^users\/[a-f0-9]{64}\/businesses\/[a-zA-Z0-9_-]{1,64}\/$/.test(record.scope||''))return fail('Invalid bridge token',401);
 const scope=record.scope,key=scope+'tally_bridge.json',config=await readJSON(env,key,null);if(!config||config.hash!==hash)return fail('Invalid bridge token',401);
 const b=await body(request);if(b.confirm!==true||!Array.isArray(b.records)||b.records.length>1000||!['INR','USD','EUR','GBP'].includes(b.currency)||!validDate(b.from)||!validDate(b.to)||b.from>b.to)return fail('Invalid voucher snapshot');
 const rows=b.records.map(r=>{if(!r||!validDate(r.date)||r.date<b.from||r.date>b.to||typeof r.amount!=='number'||!Number.isFinite(r.amount)||Math.abs(r.amount)>1e12)throw Error('Invalid voucher');return {id:shortText(r.id,120),date:r.date,type:shortText(r.type,80),amount:r.amount,currency:b.currency}});
 if(new Set(rows.map(r=>r.id)).size!==rows.length)return fail('Duplicate voucher identifiers');
 const storeKey=scope+'provider_accounting.json',all=await readJSON(env,storeKey,{}),now=new Date().toISOString();all.Tally={provider:'Tally',mode:'local bridge — owner supplied',fetchedAt:now,from:b.from,to:b.to,records:rows,more:false};await env.BUCKET.put(storeKey,JSON.stringify(all));await env.BUCKET.put(key,JSON.stringify({...config,lastReceived:now}));return json({received:rows.length});
}
