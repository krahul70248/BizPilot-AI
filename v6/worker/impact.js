// Decision-to-impact: evidence-backed action tracking, not automated execution.
function impactQuality(entries,rows,cash,industry,asOf){
 const start=day(asOf,-29),recent=entries.filter(e=>e.industry===industry&&e.date>=start&&e.date<=asOf),sales=rows.filter(e=>e.date>=start&&e.date<=asOf),ledger=cash.filter(e=>e.date>=start&&e.date<=asOf);
 return {asOf,recordedDays:new Set(recent.map(e=>e.date)).size,windowDays:30,latestOperational:recent.map(e=>e.date).sort().at(-1)||null,salesRows:sales.length,cashEntries:ledger.length,notes:'Coverage measures calendar days recorded, not actual opening days or business quality.'};
}
const taskStages=['Planned','In progress','Done','Cancelled'];
async function impactApi(path,method,request,env,scope,key,profile){
 const industry=ADAPTIVE[profile.industry]?profile.industry:'Other',config=ADAPTIVE[industry],taskKey=scope+'impact_tasks.json',asOf=iso(new Date());
 const loadMetrics=async()=>{const [entries,rows,cash,invoices]=await Promise.all([readJSON(env,scope+'operational_daily.json',[]),readRows(env,key),readJSON(env,scope+'cash.json',[]),readJSON(env,scope+'billing.json',[])]);const r=realSnapshot(rows,{items:{},movements:[]},asOf),recentCash=cash.filter(x=>x.date>=day(asOf,-29)&&x.date<=asOf);return {entries,metrics:[...adaptiveMetrics(config,entries.filter(e=>e.industry===industry),asOf),{id:'recordedRevenue',label:'Recorded sales revenue',value:r.revenue,unit:'inr',basis:'Last 30 calendar days'},{id:'recordedGrossProfit',label:'Recorded gross profit',value:r.grossProfit,unit:'inr',basis:'Last 30 calendar days'},{id:'recordedCash',label:'Recorded net cash movement',value:recentCash.length?recentCash.reduce((n,x)=>n+(x.kind==='in'?x.amount:-x.amount),0):null,unit:'inr',basis:'Last 30 calendar days'},{id:'outstanding',label:'Outstanding invoices',value:invoices.length?invoices.filter(outstandingInvoice).reduce((n,x)=>n+x.amount/100,0):null,unit:'inr',basis:'Recorded invoices'}]}};
 if(path==='/api/impact'&&method==='GET'){
  const [{entries,metrics},tasks,rows,cash]=await Promise.all([loadMetrics(),readJSON(env,taskKey,[]),readRows(env,key),readJSON(env,scope+'cash.json',[])]);
  const visible=tasks.filter(t=>t.industry===industry),open=visible.filter(t=>!['Done','Cancelled'].includes(t.status));
  return json({industry,metrics,quality:impactQuality(entries,rows,cash,industry,asOf),tasks:visible.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),summary:{open:open.length,overdue:open.filter(t=>t.due<asOf).length,completed:visible.filter(t=>t.status==='Done').length}});
 }
 if(path==='/api/impact/tasks'&&method==='POST'){
  const b=await body(request);if(b.industry!==industry)return fail('Industry changed; reload',409);const title=shortText(b.title,140),owner=shortText(b.owner,80),due=b.due;
  if(!validDate(due))return fail('Invalid due date');
  const {metrics}=await loadMetrics();
  const metric=b.metricId?metrics.find(x=>x.id===b.metricId):null;if(b.metricId&&!metric)return fail('Unknown metric');
  const target=b.target===null||b.target===undefined?null:b.target;
  if(target!==null&&(!metric||typeof target!=='number'||!Number.isFinite(target)||target<0||target>1e12))return fail('Invalid target');
  if(target!==null&&!['increase','decrease'].includes(b.direction))return fail('Select target direction');
  const tasks=await readJSON(env,taskKey,[]);if(tasks.length>=1000)return fail('Action limit reached');
  const task={id:crypto.randomUUID(),industry,title,owner,due,status:'Planned',createdAt:new Date().toISOString(),source:b.source==='AI-reviewed'?'AI-reviewed':'Manual',metricId:metric?.id||null,metricLabel:metric?.label||null,unit:metric?.unit||null,baseline:metric?.value??null,baselineAsOf:metric?asOf:null,target,direction:target===null?null:b.direction,detail:typeof b.detail==='string'?b.detail.trim().slice(0,1000):''};
  tasks.push(task);await env.BUCKET.put(taskKey,JSON.stringify(tasks));return json({task});
 }
 if(path==='/api/impact/tasks'&&method==='PUT'){
  const b=await body(request),tasks=await readJSON(env,taskKey,[]),t=tasks.find(x=>x.id===b.id&&x.industry===industry);if(!t)return fail('Action not found',404);
  if(!taskStages.includes(b.status)||['Done','Cancelled'].includes(t.status))return fail('Invalid action transition');
  if(b.status==='Done'){
   const evidence=shortText(b.evidence,1000),{metrics}=await loadMetrics(),m=metrics.find(x=>x.id===t.metricId);t.evidence=evidence;t.completedAt=new Date().toISOString();t.outcome=m?.value??null;t.outcomeAsOf=m?asOf:null;
   t.targetMet=t.target!==null&&t.outcome!==null?(t.direction==='decrease'?t.outcome<=t.target:t.outcome>=t.target):null;
  }
  t.status=b.status;await env.BUCKET.put(taskKey,JSON.stringify(tasks));return json({task:t});
 }
 if(path==='/api/impact/plan'&&method==='POST'){
  const b=await body(request);if(b.consent!==true)return fail('Consent required');if(!env.GEMINI_API_KEY)return fail('Gemini not configured',503);
  const {metrics}=await loadMetrics();if(!metrics.some(m=>m.value!==null))return fail('Record sales, cash, invoices or daily operations first');
  const payload={systemInstruction:{parts:[{text:'Return JSON only: {"actions":[{"title":"short action","detail":"why and how"}]}. Up to three practical actions based only on supplied aggregate operational metrics. Do not invent benchmarks or claim savings. Do not execute actions.'}]},contents:[{role:'user',parts:[{text:JSON.stringify({industry,metrics,asOf})}]}],generationConfig:{temperature:0.2,maxOutputTokens:700,responseMimeType:'application/json'}};
  try{const raw=await generate(env,payload),r=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g,''));if(!Array.isArray(r.actions))throw Error('Invalid result');const actions=r.actions.slice(0,3).filter(a=>typeof a?.title==='string'&&typeof a?.detail==='string').map(a=>({title:a.title.trim().slice(0,140),detail:a.detail.trim().slice(0,1000)})).filter(a=>a.title&&a.detail);if(!actions.length)throw Error('No actions');return json({actions,provider:'Gemini'})}catch{return fail('Gemini action plan unavailable',502)}
 }
 return null;
}
