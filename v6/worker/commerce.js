// Commerce: invoice-linked UPI requests, provider verification, tax estimates and renewal tracking.
function commerceTax(quantity,price,rate,mode){if(![quantity,price,rate].every(Number.isFinite)||quantity<=0||quantity>1e6||price<=0||price>1e7||rate<0||rate>100||!['intra','inter'].includes(mode))throw Error('Invalid tax assumptions');const base=Math.round(quantity*price*100),tax=Math.round(base*rate/100);if(base<1||!Number.isSafeInteger(base+tax)||base+tax>1e11)throw Error('Amount exceeds limit');return {base,tax,total:base+tax,cgst:mode==='intra'?Math.floor(tax/2):0,sgst:mode==='intra'?Math.ceil(tax/2):0,igst:mode==='inter'?tax:0}}
async function commerceApi(path,method,request,env,prefix,business,scope,key,profile){
 const billsKey=scope+'billing.json',subKey=scope+'renewals.json',today=iso(new Date()),ready=integrationAllowed(env,prefix,business)&&liveReady(env);
 const getBills=()=>readJSON(env,billsKey,[]);
 const hostedKey=scope+'merchant_hosted_links.json', accountsKey=scope+'merchant_accounts.json';
 const providers=['Razorpay','Cashfree','PhonePe','Stripe','PayPal'];
 if(path==='/api/commerce/merchant-accounts'&&method==='GET')return json({accounts:await readJSON(env,accountsKey,[])});
 if(path==='/api/commerce/merchant-accounts'&&method==='PUT'){
  const b=await body(request);if(!providers.includes(b.provider)||b.confirm!==true||!['save','remove'].includes(b.action))return fail('Invalid provider or confirmation');
  const accounts=(await readJSON(env,accountsKey,[])).filter(a=>a.provider!==b.provider);
  if(b.action==='save'){const label=shortText(b.label,80);accounts.push({provider:b.provider,label,status:'Owner declared — not API connected',updatedAt:new Date().toISOString()})}
  await env.BUCKET.put(accountsKey,JSON.stringify(accounts));return json({accounts});
 }
 if(path==='/api/commerce'&&method==='GET'){
  const [invoices,renewals,cash,rows,leads]=await Promise.all([getBills(),readJSON(env,subKey,[]),readJSON(env,scope+'cash.json',[]),readRows(env,key),readJSON(env,scope+'leads.json',[])]);
  const unpaid=invoices.filter(i=>outstandingInvoice(i)),overdue=unpaid.filter(i=>i.due<today),due=renewals.filter(r=>r.status==='Active'&&r.next<=today),flags=[];
  if(overdue.length)flags.push(overdue.length+' overdue invoices require review.');
  if(due.length)flags.push(due.length+' renewals due.');
  const counts=new Map();for(const i of unpaid){const k=i.customer+'|'+i.amount+'|'+i.due;counts.set(k,(counts.get(k)||0)+1)}if([...counts.values()].some(n=>n>1))flags.push('Possible duplicate unpaid invoices; review before requesting payment.');
  const movement=cash.reduce((n,e)=>n+(e.kind==='in'?e.amount:-e.amount),0);if(movement<0)flags.push('Recorded cash movement is negative. This is not a bank balance.');
  if(!rows.length)flags.push('No saved sales data; record actual transactions.');
  return json({invoices,renewals,leads:leads.map(l=>({name:l.name||l.customer||'',stage:l.stage})),today,ready,overdue:overdue.length,outstanding:unpaid.reduce((n,i)=>n+i.amount,0),flags});
 }
 if(path==='/api/commerce/merchant-links'&&method==='GET')return json({links:await readJSON(env,hostedKey,[])});
 if(path==='/api/commerce/merchant-links'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true)return fail('Confirm merchant ownership and invoice amount');
  const bills=await getBills(),invoice=bills.find(i=>i.id===b.invoiceId);if(!invoice||!outstandingInvoice(invoice))return fail('Unpaid invoice required',404);
  if(typeof b.url!=='string'||b.url.length>2048)return fail('Invalid URL');let u;try{u=new URL(b.url)}catch{return fail('Invalid URL')}
  const hosts={Razorpay:['rzp.io','razorpay.com','pages.razorpay.com'],Cashfree:['payments.cashfree.com'],PhonePe:['mercury.phonepe.com'],Stripe:['buy.stripe.com','checkout.stripe.com'],PayPal:['paypal.me','www.paypal.com']};
  if(u.protocol!=='https:'||u.username||u.password||u.port||!hosts[b.provider]?.includes(u.hostname)||u.pathname==='/'||u.hash)return fail('Use an official hosted checkout URL');
  if(b.provider==='Cashfree'&&!/^\/links\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))return fail('Use an invoice-specific Cashfree payment link');
  if(b.provider==='PhonePe'&&!u.pathname.startsWith('/transact/'))return fail('Use a PhonePe hosted checkout URL');
  if(b.provider==='PayPal'&&u.hostname==='www.paypal.com'&&!u.pathname.startsWith('/paypalme/'))return fail('Use a PayPal.Me payment link');
  if(b.provider==='Razorpay'&&u.hostname==='razorpay.com')return fail('Use an actual hosted payment link, not the Razorpay website');
  const links=await readJSON(env,hostedKey,[]);if(links.some(l=>l.invoiceId===invoice.id))return fail('This invoice already has a merchant link',409);
  if(links.some(l=>l.url===u.href))return fail('Payment link already attached; use an invoice-specific link',409);
  const link={invoiceId:invoice.id,provider:b.provider,url:u.href,createdAt:new Date().toISOString(),status:'Owner supplied — not verified',amount:invoice.amount,currency:'INR'};
  links.push(link);await env.BUCKET.put(hostedKey,JSON.stringify(links));return json({link});
 }
 if(path==='/api/commerce/merchant-links'&&method==='PUT'){
  const b=await body(request);if(b.confirm!==true)return fail('Explicit confirmation required');const links=await readJSON(env,hostedKey,[]),link=links.find(l=>l.invoiceId===b.invoiceId);if(!link)return fail('Link not found',404);
  if(b.action==='detach'){await env.BUCKET.put(hostedKey,JSON.stringify(links.filter(l=>l.invoiceId!==b.invoiceId)));return json({removed:true})}
  if(b.action!=='record-manual')return fail('Invalid action');
  const bills=await getBills(),invoice=bills.find(i=>i.id===b.invoiceId);if(!invoice||!outstandingInvoice(invoice))return fail('Invoice already reconciled',409);
  const reference=shortText(b.reference,120);if(links.some(l=>l.reference===reference))return fail('Reference already recorded',409);
  invoice.status='Manually recorded';invoice.paymentReference=reference;link.status='Owner recorded — not provider verified';link.reference=reference;
  await env.BUCKET.put(billsKey,JSON.stringify(bills));await env.BUCKET.put(hostedKey,JSON.stringify(links));return json({invoice,link});
 }
 if(path==='/api/commerce/tax-draft'&&method==='POST'){
  const b=await body(request),calc=commerceTax(b.quantity,b.unitPrice,b.rate,b.mode);
  return json({calculation:calc,notice:'Estimate only; not a tax invoice. Confirm classification, place of supply, rate and statutory details with a qualified adviser.'});
 }
 if(path==='/api/commerce/renewals'&&method==='POST'){
  const b=await body(request),renewals=await readJSON(env,subKey,[]);if(renewals.length>=500||!validDate(b.next)||!['Monthly','Quarterly','Annual'].includes(b.interval))return fail('Invalid renewal');
  const record={id:crypto.randomUUID(),name:shortText(b.name,100),amount:globalAmount(b.amount,b.currency),currency:b.currency,interval:b.interval,next:b.next,status:'Active'};renewals.push(record);await env.BUCKET.put(subKey,JSON.stringify(renewals));return json({record});
 }
 if(path==='/api/commerce/renewals'&&method==='PUT'){
  const b=await body(request),renewals=await readJSON(env,subKey,[]),r=renewals.find(x=>x.id===b.id);if(!r||r.status!=='Active')return fail('Renewal not found',404);
  if(b.action==='cancel')r.status='Cancelled';else if(b.action==='reschedule'&&validDate(b.next)&&b.next>r.next)r.next=b.next;else return fail('Invalid renewal action');await env.BUCKET.put(subKey,JSON.stringify(renewals));return json({record:r});
 }
 if(path==='/api/commerce/upi'&&method==='POST'){
  if(!ready)return fail('Live UPI merchant activation required',503);const b=await body(request);if(b.confirm!==true)return fail('Explicit link creation approval required');
  const invoices=await getBills(),invoice=invoices.find(i=>i.id===b.invoiceId);if(!invoice||!outstandingInvoice(invoice))return fail('Unpaid invoice required',404);
  if((await readJSON(env,hostedKey,[])).some(l=>l.invoiceId===invoice.id))return fail('Invoice already has a merchant-owned payment link',409);const id=invoice.id;if(b.requestId!==id)return fail('Use invoice ID as request ID');const fp=await digestText(JSON.stringify([invoice.id,invoice.amount])),prior=await reserveOperation(env,prefix,business,id,'invoice-upi',fp);
  if(prior)return prior.status==='succeeded'?json({payment:JSON.parse(prior.result)}):fail('Pending or uncertain request; reconcile provider first',409);
  const ref='bp_'+id.replaceAll('-','').slice(0,26);
  try{const p=await liveRazor(env,'payment_links','POST',{upi_link:true,amount:invoice.amount,currency:'INR',description:'Invoice '+invoice.number,reference_id:ref,accept_partial:false,notify:{sms:false,email:false},reminder_enable:false});
   if(!/^plink_[A-Za-z0-9]+$/.test(p.id)||p.amount!==invoice.amount||p.currency!=='INR'||p.reference_id!==ref||!safePayUrl(p.short_url))throw Error('Provider mismatch');
   const payment={id:p.id,reference_id:ref,invoiceId:invoice.id,amount:invoice.amount,url:p.short_url,status:'created'};await finishOperation(env,prefix,business,id,'succeeded',payment);await logSecurity(env.DB,prefix,business,'Invoice UPI link created');return json({payment});
  }catch{await finishOperation(env,prefix,business,id,'uncertain',{reference_id:ref});return fail('UPI result uncertain; check merchant dashboard',502)}
 }
 if(path==='/api/commerce/upi/verify'&&method==='POST'){
  if(!ready)return fail('Live UPI merchant activation required',503);const b=await body(request);if(!validRequestId(b.requestId))return fail('Invalid request ID');
  const record=await env.DB.prepare('SELECT kind,status,result FROM integration_operations WHERE owner=? AND business=? AND request_id=?').bind(prefix,business,b.requestId).first();
  if(record?.kind!=='invoice-upi'||record.status!=='succeeded')return fail('Payment not found',404);
  const link=JSON.parse(record.result),invoices=await getBills(),invoice=invoices.find(i=>i.id===link.invoiceId);if(!invoice||invoice.amount!==link.amount)return fail('Invoice mismatch',409);
  const p=await liveRazor(env,'payment_links/'+link.id);if(p.id!==link.id||p.reference_id!==link.reference_id||p.amount!==link.amount||p.currency!=='INR')return fail('Provider verification mismatch',502);
  if(p.status==='paid'&&p.amount_paid===link.amount){if(invoice.status==='Paid (UPI verified)'&&invoice.paymentId===link.id)return json({invoice});if(!outstandingInvoice(invoice)||invoices.some(i=>i.paymentId===link.id))return fail('Invoice already reconciled',409);invoice.status='Paid (UPI verified)';invoice.paymentId=link.id;await env.BUCKET.put(billsKey,JSON.stringify(invoices));return json({invoice})}
  return json({invoice,detail:'Full payment not verified'});
 }
 if(path==='/api/commerce/upi/links'&&method==='GET'){
  if(!ready)return json({links:[]});const r=await env.DB.prepare("SELECT request_id,result FROM integration_operations WHERE owner=? AND business=? AND kind='invoice-upi' AND status='succeeded' ORDER BY created_at DESC LIMIT 100").bind(prefix,business).all();return json({links:r.results.map(x=>({...JSON.parse(x.result),requestId:x.request_id}))});
 }
 return null;
}
