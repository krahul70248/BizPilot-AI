// 9.0 launch workspace: tenant-scoped, review-only automation and safe sales imports.
const launchSignals=['Overdue invoices','Negative cash movement','Below-cost sales','Open actions'];
function launchMetrics(rows,cash,invoices,tasks,today){
 const recent=rows.filter(r=>r.date>=day(today,-29)&&r.date<=today);
 return {salesRows:rows.length,revenue30:recent.reduce((s,r)=>s+r.units*r.price,0),grossProfit30:recent.reduce((s,r)=>s+r.units*(r.price-r.cost),0),signals:{
 'Overdue invoices':invoices.filter(i=>i.status==='Unpaid'&&i.due<today).length,
 'Negative cash movement':Math.max(0,-cash.filter(e=>e.date>=day(today,-29)&&e.date<=today).reduce((s,e)=>s+(e.kind==='in'?e.amount:-e.amount),0)),
 'Below-cost sales':recent.filter(r=>r.price<r.cost).length,
 'Open actions':tasks.filter(t=>!['Done','Cancelled'].includes(t.status)).length}};
}
function importLaunchRows(current,incoming){
 const clean=validate(incoming),signature=r=>JSON.stringify([r.date,r.order_id,r.product,r.units,r.price,r.cost,r.stock,r.customer_id||'',!!r.service]);
 const seen=new Set(current.map(signature)),accepted=[];let duplicates=0;
 for(const r of clean){const k=signature(r);if(seen.has(k)){duplicates++;continue}seen.add(k);accepted.push(r)}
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
  const b=await body(request),r=importLaunchRows(rows,b.rows);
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
