// Scoped operations; all owner routes are behind the existing trusted identity check.
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&iso(new Date(v))===v;
function shortText(v,max=120){if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw Error('Invalid text field');return v.trim()}
function positive(v,max=1e9){if(typeof v!=='number'||!Number.isFinite(v)||v<=0||v>max)throw Error('Invalid positive amount');return v}
async function digestText(s){const a=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('')}
const roles=['Analyst','Finance','Operations'];
function lossSignals(rows,cash){
 const findings=[], seen=new Set(), repeats=new Set(), expenseSeen=new Set();
 let below=0,negative=0;
 for(const r of rows){if(r.price<r.cost){below++;negative+=(r.cost-r.price)*r.units}const k=JSON.stringify([r.date,r.order_id,r.product,r.units,r.price,r.cost]);if(seen.has(k))repeats.add(k);seen.add(k)}
 if(below)findings.push({title:'Below-cost sales',detail:below+' line items sold below direct cost',amount:negative,severity:'High'});
 if(repeats.size)findings.push({title:'Possible duplicate sales',detail:repeats.size+' matching transaction signatures; review before correcting',severity:'Review'});
 let dup=0;for(const e of cash){const k=JSON.stringify([e.date,e.title,e.kind,e.amount]);if(expenseSeen.has(k)&&e.kind==='out')dup++;expenseSeen.add(k)}
 if(dup)findings.push({title:'Possible duplicate expenses',detail:dup+' matching expense records; not confirmed fraud',severity:'Review'});
 const dates=rows.map(r=>r.date).sort(),last=dates.at(-1);
 if(last&&Date.parse(last)-Date.parse(dates[0])>=13*864e5){const recent=day(last,-6),prior=day(last,-13),calc=a=>{const rev=a.reduce((s,r)=>s+r.units*r.price,0),cost=a.reduce((s,r)=>s+r.units*r.cost,0);return rev?100*(rev-cost)/rev:null};const now=calc(rows.filter(r=>r.date>=recent)),old=calc(rows.filter(r=>r.date>=prior&&r.date<recent));if(now!==null&&old!==null&&old-now>=5)findings.push({title:'Gross margin decline',detail:(old-now).toFixed(1)+' percentage-point decline vs previous week',severity:'High'})}
 return findings;
}
async function appendAudit(env,scope,event){const entries=await readJSON(env,scope+'audit.json',[]);entries.push({id:crypto.randomUUID(),at:new Date().toISOString(),event});await env.BUCKET.put(scope+'audit.json',JSON.stringify(entries.slice(-500)))}
async function enterpriseApi(path,method,request,env,prefix,scope,key){
 if(path==='/api/enterprise/summary'&&method==='GET'){
  const [rows,cash,leads,invoices,team,audit]=await Promise.all([readRows(env,key),readJSON(env,scope+'cash.json',[]),readJSON(env,scope+'leads.json',[]),readJSON(env,scope+'billing.json',[]),readJSON(env,scope+'team.json',[]),readJSON(env,scope+'audit.json',[])]);
  return json({findings:lossSignals(rows,cash),leads,invoices,team:team.map(({tokenHash,member,...m})=>({...m,redeemed:!!member})),audit:audit.slice(-30).reverse(),actualRows:rows.length});
 }
 if(path==='/api/enterprise/autopilot'&&method==='POST'){
  const b=await body(request);if(b.consent!==true)return fail('Consent required');if(!env.GEMINI_API_KEY)return fail('Gemini not configured',503);
  const rows=await readRows(env,key),cash=await readJSON(env,scope+'cash.json',[]),findings=lossSignals(rows,cash),a=rows.length?analyze(rows):null;
  const aggregate={rows:rows.length,revenue30:a?.rev||0,grossProfit30:a?.profit||0,stockRisks:a?.items.filter(x=>x.status==='Urgent').length||0,netCash:cash.reduce((s,e)=>s+(e.kind==='in'?e.amount:-e.amount),0),findings};
  const payload={systemInstruction:{parts:[{text:'Give three prioritized actionable recommendations grounded only in supplied aggregates. No automatic actions, no guarantees, no accusations of fraud. Clarify possible duplicates require review. INR currency.'}]},contents:[{role:'user',parts:[{text:JSON.stringify(aggregate)}]}],generationConfig:{temperature:0.2,maxOutputTokens:700}};
  try{return json({answer:await generate(env,payload),provider:'Gemini'})}catch{return fail('Gemini unavailable',502)}
 }
 if(path==='/api/enterprise/branches'&&method==='GET'){
  const list=await businessList(env,prefix);const branches=await Promise.all(list.map(async b=>{const p=prefix+'businesses/'+b.id+'/',r=await readRows(env,p+'dataset.json'),cash=await readJSON(env,p+'cash.json',[]);const a=r.length?analyze(r):null;return {id:b.id,name:b.name,industry:b.industry,size:b.size,asOf:a?.last||null,revenue30:a?.rev||0,grossProfit30:a?.profit||0,netCash:cash.reduce((s,e)=>s+(e.kind==='in'?e.amount:-e.amount),0),rows:r.length}}));return json({branches});
 }
 if(path==='/api/enterprise/crm-ai'&&method==='POST'){
  const b=await body(request);if(b.consent!==true)return fail('Consent required');if(!env.GEMINI_API_KEY)return fail('Gemini not configured',503);
  const leads=await readJSON(env,scope+'leads.json',[]),stages=['New','Contacted','Proposal','Won','Lost'],now=iso(new Date());
  const metrics={stages:stages.map(stage=>({stage,count:leads.filter(x=>x.stage===stage).length,total:leads.filter(x=>x.stage===stage).reduce((s,x)=>s+x.value,0)})),due:leads.filter(x=>!['Won','Lost'].includes(x.stage)&&x.followUp<=now).length};
  try{return json({answer:await generate(env,{systemInstruction:{parts:[{text:'Suggest practical CRM pipeline priorities based only on these aggregate metrics. No invented customer info, promised revenue or unsolicited contact. INR.'}]},contents:[{role:'user',parts:[{text:JSON.stringify(metrics)}]}],generationConfig:{temperature:0.2,maxOutputTokens:500}}),provider:'Gemini'})}catch{return fail('Gemini unavailable',502)}
 }
 if(path==='/api/enterprise/leads'&&method==='POST'){
  const b=await body(request),lead={id:crypto.randomUUID(),name:shortText(b.name),stage:'New',value:positive(b.value),followUp:b.followUp,notes:typeof b.notes==='string'?b.notes.trim().slice(0,500):''};
  if(!validDate(lead.followUp))return fail('Invalid follow-up date');const leads=await readJSON(env,scope+'leads.json',[]);if(leads.length>=500)return fail('Lead limit reached');leads.push(lead);await env.BUCKET.put(scope+'leads.json',JSON.stringify(leads));await appendAudit(env,scope,'Lead created');return json({lead});
 }
 if(path==='/api/enterprise/leads'&&method==='PUT'){
  const b=await body(request),leads=await readJSON(env,scope+'leads.json',[]),lead=leads.find(x=>x.id===b.id);if(!lead)return fail('Lead not found',404);if(!['New','Contacted','Proposal','Won','Lost'].includes(b.stage))return fail('Invalid stage');lead.stage=b.stage;await env.BUCKET.put(scope+'leads.json',JSON.stringify(leads));await appendAudit(env,scope,'Lead stage changed');return json({lead});
 }
 if(path==='/api/enterprise/billing'&&method==='POST'){
  const b=await body(request),customer=shortText(b.customer),description=shortText(b.description),quantity=positive(b.quantity,1e6),unitPrice=positive(b.unitPrice,1e7),amount=Math.round(quantity*unitPrice*100);
  if(!Number.isSafeInteger(amount)||amount<1||amount>1e11||!validDate(b.due))return fail('Invalid invoice amount or date');const invoices=await readJSON(env,scope+'billing.json',[]);if(invoices.length>=500)return fail('Invoice limit reached');const invoice={id:crypto.randomUUID(),number:'BP-'+crypto.randomUUID().slice(0,8).toUpperCase(),customer,description,quantity,unitPrice,amount,due:b.due,created:new Date().toISOString().slice(0,10),status:'Unpaid'};invoices.push(invoice);await env.BUCKET.put(scope+'billing.json',JSON.stringify(invoices));await appendAudit(env,scope,'Invoice created');return json({invoice});
 }
 if(path==='/api/enterprise/billing'&&method==='PUT'){
  const b=await body(request),invoices=await readJSON(env,scope+'billing.json',[]),invoice=invoices.find(x=>x.id===b.id);if(!invoice)return fail('Invoice not found',404);
  if(b.action==='record-manual'){if(!outstandingInvoice(invoice))return fail('Invoice already recorded');invoice.status='Manually recorded';}
  else if(b.action==='verify-test'){const links=await readJSON(env,scope+'payments.json',[]),link=links.find(x=>x.id===b.linkId);if(!link||link.amount!==invoice.amount||link.status!=='paid'||link.mode!=='test')return fail('Matching verified test payment required');if(invoices.some(x=>(x.testPaymentId===link.id||x.paymentId===link.id)&&x.id!==invoice.id))return fail('Payment already linked');if(invoice.status==='Test payment verified'){if((invoice.testPaymentId||invoice.paymentId)===link.id)return json({invoice});return fail('Another test link already recorded',409)}if(!outstandingInvoice(invoice))return fail('Invoice already recorded');invoice.status='Test payment verified';invoice.testPaymentId=link.id;}
  else return fail('Invalid action');await env.BUCKET.put(scope+'billing.json',JSON.stringify(invoices));await appendAudit(env,scope,'Invoice status updated: '+invoice.status);return json({invoice});
 }
 if(path==='/api/enterprise/team'&&method==='POST'){
  const b=await body(request);if(!roles.includes(b.role))return fail('Invalid role');const name=shortText(b.name),team=await readJSON(env,scope+'team.json',[]);if(team.length>=30)return fail('Team grant limit reached');const token=crypto.randomUUID()+crypto.randomUUID(),tokenHash=await digestText(token),grant={id:crypto.randomUUID(),name,role:b.role,tokenHash,expires:Date.now()+24*3600e3,active:true};team.push(grant);await env.BUCKET.put(scope+'team.json',JSON.stringify(team));await env.BUCKET.put('invites/'+tokenHash+'.json',JSON.stringify({scope,grantId:grant.id}));await appendAudit(env,scope,'Team invitation created: '+b.role);return json({token,expires:grant.expires});
 }
 if(path==='/api/enterprise/team'&&method==='PUT'){
  const b=await body(request),team=await readJSON(env,scope+'team.json',[]),g=team.find(t=>t.id===b.id);if(!g)return fail('Grant not found',404);g.active=false;await env.BUCKET.put(scope+'team.json',JSON.stringify(team));await appendAudit(env,scope,'Team grant revoked');return json({revoked:true});
 }
 return null;
}
// Member endpoints use their own platform identity and a one-time invitation. No owner routes are delegated.
async function memberApi(path,method,request,env,prefix){
 if(path==='/api/team/redeem'&&method==='POST'){
  const b=await body(request);if(typeof b.token!=='string'||b.token.length!==72)return fail('Invalid invitation',400);const hash=await digestText(b.token),invite=await readJSON(env,'invites/'+hash+'.json',null);if(!invite)return fail('Invalid invitation',404);
  const team=await readJSON(env,invite.scope+'team.json',[]),g=team.find(x=>x.id===invite.grantId&&x.tokenHash===hash);if(!g||!g.active||g.expires<Date.now()||g.member)return fail('Invitation expired or used',403);g.member=prefix;await env.BUCKET.put(invite.scope+'team.json',JSON.stringify(team));await env.BUCKET.put(prefix+'team-access.json',JSON.stringify(invite));await appendAudit(env,invite.scope,'Team invitation redeemed');return json({role:g.role});
 }
 if(path==='/api/team/report'&&method==='GET'){
  const invite=await readJSON(env,prefix+'team-access.json',null);if(!invite)return fail('No team access',404);const team=await readJSON(env,invite.scope+'team.json',[]),g=team.find(x=>x.id===invite.grantId&&x.member===prefix&&x.active);if(!g)return fail('Access revoked',403);
  const rows=await readRows(env,invite.scope+'dataset.json'),a=rows.length?analyze(rows):null,report={role:g.role,asOf:a?.last||null};
  if(g.role==='Analyst')Object.assign(report,{revenue30:a?.rev||0,grossProfit30:a?.profit||0});
  if(g.role==='Operations'){
   const stock=await readJSON(env,invite.scope+'actual_stock.json',{items:{}}),items=Object.values(stock.items);
   Object.assign(report,{stockRisks:items.filter(x=>x.quantity<=x.threshold).length,restockUnits:items.reduce((s,x)=>s+Math.max(0,x.threshold-x.quantity),0),stockBasis:'Measured stock; restock units are the shortfall to recorded thresholds',trackedProducts:items.length});
  }
  if(g.role==='Finance'){const cash=await readJSON(env,invite.scope+'cash.json',[]);Object.assign(report,{netCash:cash.reduce((s,x)=>s+(x.kind==='in'?x.amount:-x.amount),0),grossProfit30:a?.profit||0})}
  return json({report});
 }
 return null;
}
