// Decision-to-impact: evidence-backed action tracking, not automated execution.
function impactQuality(entries,rows,cash,industry,asOf){
 const start=day(asOf,-29),recent=entries.filter(e=>e.industry===industry&&e.date>=start&&e.date<=asOf),sales=rows.filter(e=>e.date>=start&&e.date<=asOf),ledger=cash.filter(e=>e.date>=start&&e.date<=asOf);
 return {asOf,recordedDays:new Set(recent.map(e=>e.date)).size,windowDays:30,latestOperational:recent.map(e=>e.date).sort().at(-1)||null,salesRows:sales.length,cashEntries:ledger.length,notes:'Coverage measures calendar days recorded, not actual opening days or business quality.'};
}
// Deterministic, private fallback. No external request or invented performance.
function localImpactIdeas(industry,metrics){
 const known=metrics.filter(m=>Number.isFinite(m.value)),ideas=[];
 const add=(title,detail,metricId=null)=>ideas.push({title,detail,metricId});
 if(!known.length){
  const field=ADAPTIVE[industry].fields[0][1];
  add('Record your first operating day','Enter actual '+field.toLowerCase()+' and the other daily operational fields. Do not estimate missing records.');
  add('Record first financial activity','Enter an actual sale or expense, or create an invoice from a real transaction. Review the saved amounts.');
  return ideas;
 }
 const find=id=>known.find(m=>m.id===id);
 for(const [id,title,detail,test] of [
 ['outstanding','Review outstanding invoices','Check due dates and confirm collections with customers before marking invoices paid.',v=>v>0],
 ['recordedGrossProfit','Review recorded unit economics','Compare recorded selling prices and costs. Gross profit excludes other operating expenses.',v=>v<=0],
 ['recordedCash','Review cash outflows','Check recorded expenses and expected collections; this is not the bank balance.',v=>v<0],
 ['defectRate','Investigate production defects','Review quality inspection logs and identify recurring defects before changing the process.',v=>v>0],
 ['stockouts','Review stockout incidents','Check actual inventory counts and reorder thresholds.',v=>v>0],
 ['waste','Review recorded food waste','Check preparation and purchasing records for avoidable waste.',v=>v>0],
 ['returnRate','Review returned orders','Check reasons for returns before adjusting listings or fulfillment.',v=>v>0]
 ]){const m=find(id);if(m&&test(m.value))add(title,detail+' Recorded '+m.label.toLowerCase()+': '+Number(m.value.toFixed(2))+' '+m.unit+'.',id);}
 for(const m of known){if(ideas.length>=3)break;if(!ideas.some(a=>a.metricId===m.id))add('Review '+m.label.toLowerCase(),'Verify the supporting records for this metric, identify one practical improvement and compare a later observation. Recorded value: '+Number(m.value.toFixed(2))+' '+m.unit+'.',m.id);}
 return ideas.slice(0,3);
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
  const task={id:crypto.randomUUID(),industry,title,owner,due,status:'Planned',createdAt:new Date().toISOString(),source:['AI-reviewed','Local-reviewed'].includes(b.source)?b.source:'Manual',metricId:metric?.id||null,metricLabel:metric?.label||null,unit:metric?.unit||null,baseline:metric?.value??null,baselineAsOf:metric?asOf:null,target,direction:target===null?null:b.direction,detail:typeof b.detail==='string'?b.detail.trim().slice(0,1000):''};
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
  const b=await body(request);if(b.consent!==true&&b.local!==true)return fail('Consent required');
  const {metrics}=await loadMetrics(),fallback=localImpactIdeas(industry,metrics);
  if(b.local===true||!metrics.some(m=>Number.isFinite(m.value))||!env.GEMINI_API_KEY)return json({actions:fallback,provider:'Local rules',notice:!metrics.some(m=>Number.isFinite(m.value))?'No recorded metrics yet; these are setup actions.':b.local===true?'Private suggestions based on recorded metrics.':'Gemini is not configured; private recorded-data suggestions shown.'});
  const payload={systemInstruction:{parts:[{text:'Return JSON only: {"actions":[{"title":"short action","detail":"why and how"}]}. Up to three practical actions based only on supplied aggregate operational metrics. Do not invent benchmarks or claim savings. Do not execute actions.'}]},contents:[{role:'user',parts:[{text:JSON.stringify({industry,metrics,asOf})}]}],generationConfig:{temperature:0.2,maxOutputTokens:1800,responseMimeType:'application/json'}};
  try{const raw=await generate(env,payload),r=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g,''));if(!Array.isArray(r.actions))throw Error('Invalid result');const actions=r.actions.slice(0,3).filter(a=>typeof a?.title==='string'&&typeof a?.detail==='string').map(a=>({title:a.title.trim().slice(0,140),detail:a.detail.trim().slice(0,1000)})).filter(a=>a.title&&a.detail);if(!actions.length)throw Error('No actions');return json({actions,provider:'Gemini'})}catch{return json({actions:fallback,provider:'Local rules',notice:'Gemini did not return a usable plan. Private recorded-data suggestions are shown instead.'})}
 }
 return null;
}
