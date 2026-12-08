// Owner-scoped international ledger and approval-only intelligence.
const globalCurrencies={INR:2,USD:2,EUR:2,GBP:2,CAD:2,AUD:2,SGD:2,AED:2,JPY:0};
function globalAmount(amount,currency){const d=Object.hasOwn(globalCurrencies,currency)?globalCurrencies[currency]:undefined;if(d===undefined||typeof amount!=='number'||!Number.isFinite(amount)||amount<=0||amount>1e8)throw Error('Invalid amount or currency');const scale=10**d,n=Math.round(amount*scale);if(!Number.isSafeInteger(n)||n<=0||Math.abs(amount*scale-n)>1e-5)throw Error('Invalid currency precision');return n}
function globalTotals(entries){const totals={};for(const e of entries){const t=totals[e.currency]??={in:0,out:0};t[e.kind]+=e.minor}return totals}
function globalSignals(metrics,quality,finance){const out=[];if(!quality.recordedDays)out.push({title:'Record daily operations',detail:'No actual daily records in the current 30-day window.'});if(finance.unpaid>0)out.push({title:'Review unpaid invoices',detail:'Review recorded outstanding invoices before following up.'});if(finance.cash<0)out.push({title:'Review cash movement',detail:'Recorded net cash movement is negative; reconcile receipts and expenses.'});if(quality.recordedDays&&metrics.some(m=>m.value!==null))out.push({title:'Set a measurable target',detail:'Review '+metrics.filter(m=>m.value!==null).map(m=>m.label).join(', ')+' against your own target.'});return out}
async function globalApi(path,method,request,env,prefix,business,scope,key,profile){
 const ledgerKey=scope+'global_ledger.json',checkoutKey=scope+'stripe_checkout.json',pilotKey=scope+'pilot_metrics.json',asOf=iso(new Date());
 const stripeReady=integrationAllowed(env,prefix,business)&&/^sk_test_/.test(env.STRIPE_TEST_SECRET||'');
 if(path==='/api/global'&&method==='GET'){
  const [entries,checkouts,pilots,ops,rows,cash,invoices,tasks]=await Promise.all([readJSON(env,ledgerKey,[]),readJSON(env,checkoutKey,[]),readJSON(env,pilotKey,[]),readJSON(env,scope+'operational_daily.json',[]),readRows(env,key),readJSON(env,scope+'cash.json',[]),readJSON(env,scope+'billing.json',[]),readJSON(env,scope+'impact_tasks.json',[])]);
  const quality=impactQuality(ops,rows,cash,profile.industry,asOf),metrics=adaptiveMetrics(ADAPTIVE[profile.industry]||ADAPTIVE.Other,ops.filter(e=>e.industry===profile.industry),asOf);
  const recentCash=cash.filter(e=>e.date>=day(asOf,-29)&&e.date<=asOf),finance={cash:recentCash.length?recentCash.reduce((n,e)=>n+(e.kind==='in'?e.amount:-e.amount),0):null,unpaid:invoices.filter(e=>outstandingInvoice(e)).reduce((n,e)=>n+e.amount/100,0)};
  const audit=env.DB?await env.DB.prepare('SELECT action,created_at FROM security_events WHERE owner=? AND business=? ORDER BY created_at DESC LIMIT 30').bind(prefix,business).all():{results:[]};
  return json({currencies:globalCurrencies,entries,totals:globalTotals(entries),checkouts,pilots,signals:globalSignals(metrics,quality,finance),quality,metrics,impact:{done:tasks.filter(t=>t.status==='Done').length,total:tasks.length},audit:audit.results,stripeReady,geminiConfigured:!!env.GEMINI_API_KEY});
 }
 if(path==='/api/global/ledger'&&method==='POST'){
  const b=await body(request),entries=await readJSON(env,ledgerKey,[]),batch=Array.isArray(b.entries)?b.entries:[b];if(!batch.length||batch.length>500||entries.length+batch.length>5000)return fail('Ledger limit');
  const ids=new Set(entries.map(e=>e.externalId).filter(Boolean)),added=[];
  for(const e of batch){if(!['in','out'].includes(e.kind)||!validDate(e.date)||e.date>asOf)return fail('Invalid ledger date/type');const externalId=e.externalId?shortText(e.externalId,120):null;if(externalId&&ids.has(externalId))return fail('Duplicate external ID',409);if(externalId)ids.add(externalId);added.push({id:crypto.randomUUID(),date:e.date,kind:e.kind,currency:e.currency,minor:globalAmount(e.amount,e.currency),description:shortText(e.description,140),externalId})}
  await env.BUCKET.put(ledgerKey,JSON.stringify([...entries,...added]));return json({added:added.length});
 }
 if(path==='/api/global/pilot'&&method==='POST'){
  const b=await body(request),pilots=await readJSON(env,pilotKey,[]);if(!validDate(b.date)||b.date>asOf||pilots.some(p=>p.date===b.date)||pilots.length>=1000)return fail('Invalid or duplicate pilot date');
  for(const k of ['activeCustomers','payingCustomers','retainedCustomers','priorCustomers'])if(!Number.isSafeInteger(b[k])||b[k]<0||b[k]>1e7)return fail('Invalid customer count');
  if(b.payingCustomers>b.activeCustomers||b.retainedCustomers>b.priorCustomers)return fail('Invalid customer relationship');
  const record={date:b.date,activeCustomers:b.activeCustomers,payingCustomers:b.payingCustomers,retainedCustomers:b.retainedCustomers,priorCustomers:b.priorCustomers,retention:b.priorCustomers?100*b.retainedCustomers/b.priorCustomers:null};
  await env.BUCKET.put(pilotKey,JSON.stringify([...pilots,record]));return json({record});
 }
 if(path==='/api/global/gemini-test'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true)return fail('Explicit test consent required');if(!env.GEMINI_API_KEY)return json({ok:false,detail:'Gemini secret is not configured.'});
  try{await generate(env,{contents:[{role:'user',parts:[{text:'Reply with HELLO only. This is a synthetic connectivity test.'}]}],generationConfig:{maxOutputTokens:64}});return json({ok:true,detail:'Real Gemini response received.'})}catch(e){return json({ok:false,detail:'Gemini request unsuccessful: '+(String(e.message).match(/Provider request failed \(\d+\)/)?.[0]||'network/model response error')})}
 }
 if(path==='/api/global/checkout'&&method==='POST'){
  if(!stripeReady)return fail('Stripe sandbox merchant not configured',503);const b=await body(request);if(b.confirm!==true)return fail('Confirm sandbox checkout creation');
  const minor=globalAmount(b.amount,b.currency),description=shortText(b.description,100),id=b.requestId,fp=await privateFingerprint(env.STRIPE_TEST_SECRET,JSON.stringify({minor,currency:b.currency,description}));
  const prior=await reserveOperation(env,prefix,business,id,'stripe-test',fp);if(prior)return prior.status==='succeeded'?json(JSON.parse(prior.result)):fail('Request already pending or failed',409);
  try{const origin=new URL(request.url).origin,params=new URLSearchParams({mode:'payment',success_url:origin+'/?checkout=returned',cancel_url:origin+'/?checkout=cancelled','line_items[0][quantity]':'1','line_items[0][price_data][currency]':b.currency.toLowerCase(),'line_items[0][price_data][unit_amount]':String(minor),'line_items[0][price_data][product_data][name]':description});
   const v=await providerJson('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+env.STRIPE_TEST_SECRET,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':id},body:params.toString()});
   if(v.livemode!==false||v.amount_total!==minor||v.currency!==b.currency.toLowerCase()||new URL(v.url).origin!=='https://checkout.stripe.com')throw Error('Checkout mismatch');
   const link={id:v.id,url:v.url,currency:b.currency,minor,description,status:'unpaid'},links=await readJSON(env,checkoutKey,[]);links.push(link);await env.BUCKET.put(checkoutKey,JSON.stringify(links));await finishOperation(env,prefix,business,id,'succeeded',{link});return json({link});
  }catch(e){await finishOperation(env,prefix,business,id,'failed',{error:'Provider unavailable'});return fail('Stripe sandbox request failed',502)}
 }
 if(path==='/api/global/checkout/status'&&method==='POST'){
  if(!stripeReady)return fail('Stripe sandbox merchant not configured',503);const b=await body(request),links=await readJSON(env,checkoutKey,[]),link=links.find(x=>x.id===b.id);if(!link)return fail('Checkout not found',404);
  const v=await providerJson('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(link.id),{headers:{Authorization:'Bearer '+env.STRIPE_TEST_SECRET}});
  if(v.id!==link.id||v.livemode!==false||v.amount_total!==link.minor||v.currency!==link.currency.toLowerCase())return fail('Verification mismatch',502);link.status=v.payment_status==='paid'?'test paid':'unpaid';await env.BUCKET.put(checkoutKey,JSON.stringify(links));return json({link});
 }
 return null;
}
