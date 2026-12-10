// 9.0 launch workspace: tenant-scoped, review-only automation and safe sales imports.
const launchSignals=['Overdue invoices','Negative cash movement','Below-cost sales','Open actions'];
function launchMetrics(rows,cash,invoices,tasks,today){
 const recent=rows.filter(r=>r.date>=day(today,-29)&&r.date<=today);
 return {salesRows:rows.length,revenue30:recent.length?recent.reduce((s,r)=>s+r.units*r.price,0):null,grossProfit30:recent.length?recent.reduce((s,r)=>s+r.units*(r.price-r.cost),0):null,signals:{
 'Overdue invoices':invoices.filter(i=>outstandingInvoice(i)&&i.due<today).length,
 'Negative cash movement':Math.max(0,-cash.filter(e=>e.date>=day(today,-29)&&e.date<=today).reduce((s,e)=>s+(e.kind==='in'?e.amount:-e.amount),0)),
 'Below-cost sales':recent.filter(r=>r.price<r.cost).length,
 'Open actions':tasks.filter(t=>!['Done','Cancelled'].includes(t.status)).length}};
}
function importLaunchRows(current,incoming,tracked){
 const clean=validate(incoming),signature=r=>JSON.stringify([r.date,r.order_id,r.product,r.units,r.price,r.cost,r.stock,r.customer_id||'',!!r.service]);
 const seen=new Set(current.map(signature)),accepted=[];let duplicates=0;
 for(const r of clean){const k=signature(r);if(seen.has(k)){duplicates++;continue}if(tracked.has(r.order_id)||r.order_id.startsWith('order-'))return {conflict:true};seen.add(k);accepted.push(r)}
 const merged=validate([...current,...accepted]);return {merged,added:accepted.length,duplicates};
}
async function launchApi(path,method,request,env,prefix,scope,key,profile){
 const ruleKey=scope+'launch_rules.json',today=iso(new Date());
 const [rows,cash,invoices,tasks,rules]=await Promise.all([readRows(env,key),readJSON(env,scope+'cash.json',[]),readJSON(env,scope+'billing.json',[]),readJSON(env,scope+'impact_tasks.json',[]),readJSON(env,ruleKey,[])]);
 const metrics=launchMetrics(rows,cash,invoices,tasks,today);
 if(path==='/api/launch'&&method==='GET'){
  const preference=await readJSON(env,prefix+'plan_preference.json',{plan:'Starter'});
  return json({metrics,rules:rules.map(r=>({...r,value:metrics.signals[r.signal],triggered:r.active&&metrics.signals[r.signal]>=r.threshold})),profile,preference,today});
 }
 if(path==='/api/launch/rules'&&method==='POST'){
  const b=await body(request);if(!launchSignals.includes(b.signal)||!Number.isFinite(b.threshold)||b.threshold<=0||b.threshold>1e9||rules.length>=30)return fail('Invalid rule or rule limit reached');
  const rule={id:crypto.randomUUID(),signal:b.signal,threshold:b.threshold,action:shortText(b.action,140),active:true};
  rules.push(rule);await env.BUCKET.put(ruleKey,JSON.stringify(rules));return json({rule});
 }
 if(path==='/api/launch/rules'&&method==='PUT'){
  const b=await body(request),rule=rules.find(r=>r.id===b.id);if(!rule)return fail('Rule not found',404);if(typeof b.active!=='boolean')return fail('Invalid rule status');
  rule.active=b.active;await env.BUCKET.put(ruleKey,JSON.stringify(rules));return json({rule});
 }
 if(path==='/api/launch/import'&&method==='POST'){
  const b=await body(request),stock=await readJSON(env,scope+'actual_stock.json',{items:{},movements:[]});
  const tracked=new Set(stock.movements.filter(m=>m.orderId).map(m=>m.orderId));
  const r=importLaunchRows(rows,b.rows,tracked);
  // A normal import must not bypass the stock journal or change an internally recorded order.
  // Exact replays remain harmless; reject the entire mixed batch before writing any record.
  if(r.conflict)return fail('Import cannot add or modify recorded order rows. Keep the original orders unchanged; use an external order ID for new imported records.',409);
  if(b.confirm===true&&r.added)await env.BUCKET.put(key,JSON.stringify(r.merged));
  return json({added:r.added,duplicates:r.duplicates,total:r.merged.length,saved:b.confirm===true});
 }
 if(path==='/api/launch/plan'&&method==='PUT'){
  const b=await body(request);if(!['Starter','Professional','Business','Enterprise'].includes(b.plan))return fail('Invalid plan');
  const preference={plan:b.plan,updatedAt:new Date().toISOString(),billing:'Not activated'};await env.BUCKET.put(prefix+'plan_preference.json',JSON.stringify(preference));return json({preference});
 }
 if(path==='/api/launch/advice'&&method==='POST'){
  const b=await body(request);if(b.consent!==true)return fail('Consent required');if(!env.GEMINI_API_KEY)return fail('Gemini not configured',503);
  if(!rows.length&&!cash.length&&!invoices.length&&!tasks.length)return fail('Add real business records first');
  try{return json({provider:'Gemini',answer:await generate(env,{systemInstruction:{parts:[{text:'Give 3 practical, prioritized growth actions using only the provided recorded metrics. Explain limits and do not promise results or invent data. No transactions. INR. Respond in the requested language.'}]},contents:[{role:'user',parts:[{text:JSON.stringify({industry:profile.industry,size:profile.size,metrics,language:b.language==='hi'?'Hindi':'English'})}]}],generationConfig:{temperature:0.2,maxOutputTokens:700}})})}catch{return fail('Gemini unavailable; use the rule-based review instead',502)}
 }
}

// 10.0: evidence-linked review, safe internal approvals and operational data portability.
function readinessFindings(rows,cash,invoices,leads,today){
 const findings=[],add=(id,title,detail,count)=>{if(count>0)findings.push({id,title,detail,count})};
 const recent=rows.filter(r=>r.date>=day(today,-29)&&r.date<=today);
 const dup=new Map();for(const i of invoices.filter(i=>outstandingInvoice(i))){const k=JSON.stringify([i.customer,i.amount,i.due]);dup.set(k,(dup.get(k)||0)+1)}
 add('duplicates','Review possible duplicate invoices','Same customer, amount and due date; not proof of fraud.',[...dup.values()].reduce((n,v)=>n+Math.max(0,v-1),0));
 add('loss','Review below-cost sales','Recorded selling price is lower than unit cost.',recent.filter(r=>r.price<r.cost).length);
 add('overdue','Follow up overdue invoices','Review unpaid invoices past their due date.',invoices.filter(i=>outstandingInvoice(i)&&i.due<today).length);
 add('leads','Follow up open leads','Follow-up date reached; check customer interest before contacting.',leads.filter(l=>!['Won','Lost'].includes(l.stage)&&l.followUp&&l.followUp<=today).length);
 const expenses=cash.filter(e=>e.kind==='out'&&e.date>=day(today,-29)&&e.date<=today).map(e=>e.amount).sort((a,b)=>a-b);
 if(expenses.length>=5){const median=expenses[Math.floor(expenses.length/2)];add('expenses','Review unusual expenses','Expense exceeds three times the median recorded expense; investigate, never assume fraud.',expenses.filter(n=>median>0&&n>3*median).length)}
 return findings;
}
async function readinessApi(path,method,request,env,scope,key,profile){
 const today=iso(new Date()),list=['dataset.json','cash.json','billing.json','leads.json','operational_daily.json','impact_tasks.json','global_ledger.json','renewals.json','launch_rules.json','appointments.json'];
 const [rows,cash,invoices,leads]=await Promise.all([readRows(env,key),readJSON(env,scope+'cash.json',[]),readJSON(env,scope+'billing.json',[]),readJSON(env,scope+'leads.json',[])]);
 const findings=readinessFindings(rows,cash,invoices,leads,today),appointments=await readJSON(env,scope+'appointments.json',[]);
 const recent=rows.filter(r=>r.date>=day(today,-29)&&r.date<=today),revenue=recent.reduce((s,r)=>s+r.units*r.price,0),cost=recent.reduce((s,r)=>s+r.units*r.cost,0);
 if(path==='/api/readiness'&&method==='GET')return json({findings,appointments,today,baseline:{revenue,cost,rows:recent.length},notice:'Review signals, not proof of fraud. No external actions.'});
 if(path==='/api/readiness/checklist'&&method==='GET'){
  const [ops,merchant,feedback]=await Promise.all([readJSON(env,scope+'operational_daily.json',[]),readJSON(env,scope+'merchant_hosted_links.json',[]),readJSON(env,scope+'pilot_feedback.json',[])]);
  return json({steps:[{id:'profile',label:'Customize business profile',done:profile.name!=='My business'},{id:'sales',label:'Record actual sales',done:rows.length>0},{id:'operations',label:'Record daily operations',done:ops.length>0},{id:'billing',label:'Create an invoice',done:invoices.length>0},{id:'commerce',label:'Attach merchant checkout (unverified)',done:merchant.length>0},{id:'launch',label:'Record pilot feedback',done:feedback.length>0}],external:{payment:'Provider approval and verified live transaction required',security:'Independent audit pending',recovery:'Full database restore drill pending',legal:'Legal review pending'}});
 }
 if(path==='/api/readiness/export-check'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true||b.export?.format!=='bizpilot-operational-export-v1'||!b.export.records||typeof b.export.records!=='object')return fail('Select a BizPilot operational export and confirm local review');
  const records=b.export.records,keys=Object.keys(records);if(keys.length!==list.length||keys.some(k=>!list.includes(k))||list.some(k=>!Array.isArray(records[k])))return fail('Export structure mismatch');
  if(records['dataset.json'].length)validate(records['dataset.json']);
  return json({valid:true,counts:Object.fromEntries(list.map(k=>[k,records[k].length])),notice:'Structure review only; no records restored and no guarantee of completeness or authenticity.'});
 }
 if(path==='/api/readiness/approve'&&method==='POST'){
  const b=await body(request),f=findings.find(f=>f.id===b.id);if(b.confirm!==true||!f)return fail('Confirm a current finding');
  const k=scope+'impact_tasks.json',tasks=await readJSON(env,k,[]);if(tasks.some(t=>t.findingId===f.id&&t.industry===profile.industry&&!['Done','Cancelled'].includes(t.status)))return fail('Finding already has an open task',409);if(tasks.length>=1000)return fail('Action limit reached');
  const task={id:crypto.randomUUID(),industry:profile.industry,title:f.title,owner:'Business owner',due:today,status:'Planned',source:'Rule-reviewed',findingId:f.id,detail:f.detail,createdAt:new Date().toISOString(),metricId:null,target:null};tasks.push(task);await env.BUCKET.put(k,JSON.stringify(tasks));return json({task});
 }
 if(path==='/api/readiness/appointments'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true||!validDate(b.date)||b.date<today||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(b.time)||appointments.length>=500)return fail('Invalid appointment');
  if(appointments.some(x=>x.date===b.date&&x.time===b.time&&x.status==='Requested'))return fail('Slot already requested',409);
  const item={id:crypto.randomUUID(),name:shortText(b.name,80),purpose:shortText(b.purpose,140),date:b.date,time:b.time,status:'Requested'};appointments.push(item);await env.BUCKET.put(scope+'appointments.json',JSON.stringify(appointments));return json({item});
 }
 if(path==='/api/readiness/appointments'&&method==='PUT'){
  const b=await body(request),item=appointments.find(x=>x.id===b.id);if(!item||item.status!=='Requested')return fail('Appointment not found',404);if(b.confirm!==true||!['Completed','Cancelled'].includes(b.status))return fail('Confirm update');
  item.status=b.status;await env.BUCKET.put(scope+'appointments.json',JSON.stringify(appointments));return json({item});
 }
 if(path==='/api/readiness/export'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true)return fail('Confirm private export');const records={};for(const filename of list)records[filename]=await readJSON(env,scope+filename,[]);
  return json({format:'bizpilot-operational-export-v1',exportedAt:new Date().toISOString(),profile,records,notice:'Partial business data export; excludes credentials, merchant links, team grants, audit and platform data. Not a restorable database backup.'});
 }
 return null;
}

// Cash pressure is evidence, not a bank balance, runway forecast, or payment instruction.
function cashPressureSnapshot(cash,invoices,today){
 const minor=n=>Math.round(n*100);
 const period=(from,to)=>{
  const entries=cash.filter(e=>e.date>=from&&e.date<=to&&['in','out'].includes(e.kind)&&Number.isFinite(e.amount));
  const incoming=entries.filter(e=>e.kind==='in').reduce((n,e)=>n+minor(e.amount),0);
  const outgoing=entries.filter(e=>e.kind==='out').reduce((n,e)=>n+minor(e.amount),0);
  return {from,to,entries:entries.length,recordedDays:new Set(entries.map(e=>e.date)).size,incoming:entries.length?incoming/100:null,outgoing:entries.length?outgoing/100:null,net:entries.length?(incoming-outgoing)/100:null};
 };
 const recent=period(day(today,-6),today),previous=period(day(today,-13),day(today,-7)),month=period(day(today,-29),today);
 const unpaid=invoices.filter(outstandingInvoice),due=unpaid.filter(i=>i.due<today),soon=unpaid.filter(i=>i.due>=today&&i.due<=day(today,6));
 const receivables={overdueCount:due.length,overdueAmount:due.reduce((n,i)=>n+i.amount,0)/100,dueSoonCount:soon.length,dueSoonAmount:soon.reduce((n,i)=>n+i.amount,0)/100,dueThrough:day(today,6),invoiceRecords:invoices.length};
 const reasons=[];
 if(recent.net!==null&&recent.net<0)reasons.push('Recorded cash out exceeded receipts over the last 7 days.');
 if(month.net!==null&&month.net<0)reasons.push('Recorded cash out exceeded receipts over the last 30 days.');
 if(due.length)reasons.push('Unpaid invoices are past their recorded due dates.');
 const status=reasons.length?'review':month.entries?'no-signal':'insufficient-data';
 return {asOf:today,currency:'INR',status,recent,previous,month,receivables,reasons,notice:'Recorded ledger activity only. Missing days are not verified zero activity. Invoice amounts are not cash received. This is not a bank balance or runway forecast.'};
}

// Intelligence loop: only recorded values, explicit approvals and observed outcomes.
function intelligenceSnapshot(rows,cash,invoices,leads,today){
 const from=day(today,-29),recent=rows.filter(r=>r.date>=from&&r.date<=today),ledger=cash.filter(r=>r.date>=from&&r.date<=today),overdue=invoices.filter(i=>outstandingInvoice(i)&&i.due<today);
 const loss=recent.reduce((n,r)=>n+Math.max(0,(r.cost-r.price)*r.units),0);
 const net=ledger.reduce((n,r)=>n+(r.kind==='in'?r.amount:-r.amount),0);
 const follow=leads.filter(l=>!['Won','Lost'].includes(l.stage)&&l.followUp&&l.followUp<=today).length;
 const metrics=[
 {id:'overdue',role:'CFO',title:'Overdue receivables',value:overdue.reduce((n,i)=>n+i.amount/100,0),unit:'INR',coverage:invoices.length,action:'Review overdue invoices and confirm customer follow-up.',basis:'Unpaid invoices past due; not guaranteed recovery.'},
 {id:'margin',role:'Operations',title:'Below-cost sales loss',value:loss,unit:'INR',coverage:recent.length,action:'Review below-cost pricing and unit costs before changing prices.',basis:'Recorded sale price below recorded cost, last 30 days.'},
 {id:'cash',role:'CFO',title:'Negative recorded cash movement',value:Math.max(0,-net),unit:'INR',coverage:ledger.length,action:'Review outgoing expenses and expected collections.',basis:'Negative net recorded movement, not bank balance or forecast.'},
 {id:'leads',role:'Marketing',title:'Leads requiring follow-up',value:follow,unit:'count',coverage:leads.length,action:'Review open leads and prioritize overdue follow-ups.',basis:'Open lead follow-up date reached.'}];
 return {asOf:today,metrics,coverage:{sales:recent.length,cash:ledger.length,invoices:invoices.length,leads:leads.length},revenue:recent.reduce((n,r)=>n+r.units*r.price,0),grossProfit:recent.reduce((n,r)=>n+r.units*(r.price-r.cost),0)};
}
// Executive evidence: no inferred zero days, bank balances or causal impact.
function executiveReview27(snapshot,rows,stock,decisions,today){
 const items=Object.values(stock.items||{}),low=items.filter(i=>i.quantity<=i.threshold);
 const recent=rows.filter(r=>r.date>=day(today,-29)&&r.date<=today);
 const days=new Set(recent.map(r=>r.date)).size;
 const risk=snapshot.metrics.filter(m=>m.coverage&&m.value>0).map(m=>({id:m.id,title:m.title,role:m.role,value:m.value,unit:m.unit,basis:m.basis,action:m.action,coverage:m.coverage}));
 if(low.length&&!risk.some(r=>r.id==='stock'))risk.push({id:'stock',title:'Stock at or below threshold',role:'Operations',value:low.length,unit:'count',basis:'Latest recorded physical counts and stock movements; verify counts before ordering.',action:'Review inventory and confirm replenishment needs.',coverage:items.length});
 const reviewed=decisions.filter(d=>d.status==='Reviewed');
 return {asOf:today,coverage:{...snapshot.coverage,stock:items.length,salesDays:days},risks:risk,openDecisions:decisions.filter(d=>d.status==='Approved').length,reviewedDecisions:reviewed.map(d=>({id:d.id,title:d.title,unit:d.unit,baseline:d.baseline,outcome:d.outcome,change:d.change,baselineCoverage:d.baselineCoverage,outcomeCoverage:d.outcomeCoverage,baselineAsOf:d.baselineAsOf,outcomeAsOf:d.outcomeAsOf,...(d.scenario?{scenario:d.scenario,targetReview:d.targetReview}:{})})),notice:'Recorded signals only. Missing data is not proof of zero risk; comparisons do not establish causation.'};
}
// Use one arithmetic path for preview and approval; never trust a client-supplied target.
function intelligenceScenario(m,percent,today){
 if(!m?.coverage||m.value<=0||typeof percent!=='number'||!Number.isFinite(percent)||percent<0||percent>100)return null;
 const reduction=Math.min(m.value,m.unit==='count'?Math.floor(m.value*percent/100):Math.round(m.value*percent)/100);
 return {metricId:m.id,unit:m.unit,baseline:m.value,percent,reduction,remaining:Math.max(0,m.value-reduction),coverage:m.coverage,asOf:today,notice:'Assumption only. This is not a forecast, guaranteed recovery or measured impact.'};
}
async function intelligenceApi(path,method,request,env,scope,key,profile){
 const recordKey=scope+'intelligence_decisions.json',today=iso(new Date());
 const [rows,cash,invoices,leads,decisions]=await Promise.all([readRows(env,key),readJSON(env,scope+'cash.json',[]),readJSON(env,scope+'billing.json',[]),readJSON(env,scope+'leads.json',[]),readJSON(env,recordKey,[])]);
 const snapshot=intelligenceSnapshot(rows,cash,invoices,leads,today);
 const stock=await readJSON(env,scope+'actual_stock.json',{items:{}}),items=Object.values(stock.items||{});
 snapshot.metrics.push({id:'stock',role:'Operations',title:'Stock at or below threshold',value:items.filter(i=>i.quantity<=i.threshold).length,unit:'count',coverage:items.length,basis:'Latest recorded physical counts and movements; verify counts before ordering.',action:'Review inventory and confirm replenishment needs.'});
 const taskKey=scope+'impact_tasks.json';
 const tasks=await readJSON(env,taskKey,[]);
 if(path==='/api/intelligence'&&method==='GET'){return json({snapshot,decisions:decisions.map(d=>({...d,taskStatus:tasks.find(t=>t.id===d.taskId)?.status||null})),executive:executiveReview27(snapshot,rows,stock,decisions,today),notice:'Observed changes are not proof that an action caused them. Missing records are not verified zeros.'});}


 if(path==='/api/intelligence/approve'&&method==='POST'){
  const b=await body(request),m=snapshot.metrics.find(x=>x.id===b.metricId);if(b.confirm!==true||!m||!m.coverage||m.value<=0)return fail('Approve an active recorded signal');
  let scenario=null;
  if(b.scenario!==undefined){
   const preview=b.scenario;
   if(!preview||typeof preview!=='object'||Array.isArray(preview)||preview.metricId!==m.id)return fail('Invalid modeled scenario');
   scenario=intelligenceScenario(m,preview.percent,today);
   if(!scenario||scenario.reduction<=0)return fail('Choose a scenario with a positive modeled reduction');
   if(preview.baseline!==m.value||preview.coverage!==m.coverage||preview.asOf!==today||preview.remaining!==scenario.remaining||preview.unit!==m.unit)return fail('Recorded baseline changed or preview is invalid. Run the scenario again before approving.',409);
  }
  if(decisions.some(d=>d.metricId===m.id&&d.status==='Approved'))return fail('An open decision already exists',409);if(decisions.length>=500)return fail('Decision limit reached');
  if(tasks.length>=1000)return fail('Action limit reached');
  const d={id:crypto.randomUUID(),taskId:crypto.randomUUID(),metricId:m.id,title:m.title,action:m.action,unit:m.unit,baseline:m.value,baselineCoverage:m.coverage,baselineAsOf:today,status:'Approved',createdAt:new Date().toISOString(),...(scenario?{scenario:{percent:scenario.percent,modeledReduction:scenario.reduction,target:scenario.remaining}}:{})};const task={id:d.taskId,decisionId:d.id,industry:profile.industry,title:m.title,owner:'Business owner',due:today,status:'Planned',source:'Autopilot-approved',detail:m.action,createdAt:d.createdAt,metricId:null,target:null,direction:null};
  decisions.push(d);tasks.push(task);await env.BUCKET.put(recordKey,JSON.stringify(decisions));await env.BUCKET.put(taskKey,JSON.stringify(tasks));return json({decision:d,task});
 }
 if(path==='/api/intelligence/outcome'&&method==='POST'){
  const b=await body(request),d=decisions.find(x=>x.id===b.id);if(!d||d.status!=='Approved')return fail('Open decision not found',404);if(b.confirm!==true||typeof b.evidence!=='string'||!b.evidence.trim())return fail('Confirm outcome review and provide evidence');
  const linked=tasks.find(t=>t.id===d.taskId);if(d.taskId&&(!linked||linked.status==='Cancelled'))return fail('Linked action cancelled or unavailable; cancel this decision instead',409);
  const m=snapshot.metrics.find(x=>x.id===d.metricId);if(!m?.coverage)return fail('No comparable current records');d.evidence=shortText(b.evidence,500);d.outcome=m.value;d.outcomeCoverage=m.coverage;d.outcomeAsOf=today;d.change=d.baseline-d.outcome;if(d.scenario){d.targetReview={target:d.scenario.target,observed:d.outcome,coverageChanged:d.baselineCoverage!==d.outcomeCoverage,comparison:d.baselineCoverage!==d.outcomeCoverage?'coverage-changed':d.outcome<=d.scenario.target?'at-or-below-target':'above-target'};}d.status='Reviewed';d.reviewedAt=new Date().toISOString();if(linked&&linked.status!=='Done'){linked.status='Done';linked.completedAt=d.reviewedAt;linked.evidence=d.evidence;linked.outcome=null;linked.targetMet=null;await env.BUCKET.put(taskKey,JSON.stringify(tasks))}await env.BUCKET.put(recordKey,JSON.stringify(decisions));return json({decision:d});
 }
 if(path==='/api/intelligence/cancel'&&method==='POST'){
  const b=await body(request),d=decisions.find(x=>x.id===b.id);if(!d||d.status!=='Approved')return fail('Open decision not found',404);if(b.confirm!==true)return fail('Confirm cancellation');
  const linked=tasks.find(t=>t.id===d.taskId);if(linked?.status==='Done')return fail('Action already completed; record an outcome instead',409);
  if(linked){linked.status='Cancelled';await env.BUCKET.put(taskKey,JSON.stringify(tasks))}d.status='Cancelled';d.cancelledAt=new Date().toISOString();await env.BUCKET.put(recordKey,JSON.stringify(decisions));return json({decision:d});
 }
 if(path==='/api/intelligence/boardroom'&&method==='POST'){
  const b=await body(request);if(b.consent!==true)return fail('Explicit consent required');if(!env.GEMINI_API_KEY)return fail('Gemini not configured',503);if(!snapshot.metrics.some(m=>m.coverage))return fail('Record actual business activity first');
  const history=decisions.filter(d=>d.status==='Reviewed').slice(-10).map(d=>({metricId:d.metricId,baseline:d.baseline,outcome:d.outcome,unit:d.unit,baselineCoverage:d.baselineCoverage,outcomeCoverage:d.outcomeCoverage}));
  try{const answer=await generate(env,{systemInstruction:{parts:[{text:'Act as a virtual boardroom with CEO, CFO, Marketing and Operations perspectives. Give each perspective one evidence-linked action and a shared priority. Use only supplied aggregate metrics and observed history. State data gaps. Never invent amounts, claim causality or guarantee financial results. Do not execute actions. Answer in requested language.'}]},contents:[{role:'user',parts:[{text:JSON.stringify({industry:profile.industry,size:profile.size,snapshot,history,language:b.language==='hi'?'Hindi':'English'})}]}],generationConfig:{temperature:0.2,maxOutputTokens:900}});return json({answer,provider:'Gemini'})}catch{return fail('Gemini unavailable; use recorded signals',502)}
 }
 if(path==='/api/intelligence/scenario'&&method==='POST'){
  const b=await body(request),m=snapshot.metrics.find(x=>x.id===b.metricId);
  const scenario=intelligenceScenario(m,b.reduction,today);
  if(!scenario)return fail('Choose an active recorded signal and a reduction from 0 to 100 percent');
  return json(scenario);
 }
 if(path==='/api/intelligence/expansion'&&method==='POST'){
  const b=await body(request),market=shortText(b.market,80),currency=b.currency;if(!Object.hasOwn(globalCurrencies,currency)||![b.units,b.price,b.unitCost,b.fixed,b.fx].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e8)||b.fx<=0||b.price<=0)return fail('Enter valid scenario assumptions');
  const revenue=b.units*b.price,cost=b.units*b.unitCost+b.fixed,profit=revenue-cost;
  return json({market,currency,revenue,cost,profit,profitINR:profit*b.fx,breakEven:b.price>b.unitCost?Math.ceil(b.fixed/(b.price-b.unitCost)):null,notice:'Assumptions only, not a market forecast. Exchange rate is manually entered; taxes, regulation and demand not verified.'});
 }
 return null;
}
