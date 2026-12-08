// Industry-specific daily operational logs. Each workspace retains its own industry history.
const ADAPTIVE={
 Retail:{title:'Retail command center',subtitle:'Stock, sell-through and store performance',fields:[['visitors','Store visitors','count'],['transactions','Completed transactions','count'],['returns','Returned transactions','count'],['stockouts','Stockout incidents','count']],metrics:[['visitors','Store visits','sum'],['conversion','Purchase conversion','ratio','transactions','visitors'],['returns','Returns','sum'],['stockouts','Stockout incidents','sum']],actions:[['sales','Record a sale'],['inventory','Plan replenishment'],['simulator','Test pricing'],['customers','Customer patterns']]},
 Restaurant:{title:'Restaurant operations',subtitle:'Covers, order volume, food costs and waste',fields:[['orders','Orders served','count'],['covers','Guests served','count'],['foodCost','Ingredient cost','inr'],['waste','Food waste (kg)','decimal']],metrics:[['orders','Orders served','sum'],['covers','Guests served','sum'],['foodCost','Ingredient cost','sum'],['waste','Food waste (kg)','sum']],actions:[['sales','Record restaurant sales'],['cash','Track ingredient expenses'],['simulator','Test menu pricing'],['invoice','Scan supplier bill']]},
 'E-commerce':{title:'E-commerce growth center',subtitle:'Traffic, orders, conversion and returns',fields:[['sessions','Website sessions','count'],['orders','Orders placed','count'],['returns','Orders returned','count'],['adSpend','Advertising spend','inr']],metrics:[['sessions','Website sessions','sum'],['conversion','Order conversion','ratio','orders','sessions'],['returnRate','Returns / orders','ratio','returns','orders'],['adSpend','Advertising spend','sum']],actions:[['sales','Record online orders'],['customers','Repeat purchases'],['marketing','Campaign studio'],['crm','Manage leads']]},
 Manufacturing:{title:'Manufacturing control center',subtitle:'Production, quality and machine utilization',fields:[['produced','Units produced','count'],['defects','Defective units','count'],['scheduled','Scheduled machine hours','decimal'],['runtime','Actual machine runtime (hours)','decimal']],metrics:[['produced','Production output','sum'],['defectRate','Defect rate','ratio','defects','produced'],['utilization','Machine utilization','ratio','runtime','scheduled'],['downtime','Unused scheduled hours','difference','scheduled','runtime']],actions:[['inventory','Raw material planning'],['sales','Record shipments'],['cash','Production expenses'],['twin','Expansion scenario']]},
 Services:{title:'Service business center',subtitle:'Work delivery, billable hours and client commitments',fields:[['activeProjects','Active projects','count'],['billableHours','Billable hours','decimal'],['delivered','Projects or tasks delivered','count'],['capacityHours','Available team hours','decimal']],metrics:[['activeProjects','Active projects','latest'],['billableHours','Billable hours','sum'],['delivered','Deliveries completed','sum'],['utilization','Billable utilization','ratio','billableHours','capacityHours']],actions:[['sales','Record service revenue'],['crm','Client pipeline'],['billing','Manage invoices'],['twin','Model capacity']]},
 Wholesale:{title:'Wholesale operations',subtitle:'Order fulfillment, supplier deliveries and purchasing',fields:[['orders','Bulk orders received','count'],['fulfilled','Orders fulfilled','count'],['deliveries','Supplier deliveries received','count'],['purchaseCost','Purchasing cost','inr']],metrics:[['orders','Bulk orders received','sum'],['fulfilled','Orders fulfilled','sum'],['deliveries','Supplier deliveries','sum'],['purchaseCost','Purchasing cost','sum']],actions:[['sales','Record bulk sale'],['inventory','Wholesale stock'],['cash','Supplier payments'],['billing','Invoices']]},
 Freelance:{title:'Freelancer studio',subtitle:'Clients, billable time and completed work',fields:[['activeClients','Active clients','count'],['billableHours','Billable hours','decimal'],['projects','Projects delivered','count'],['availableHours','Available working hours','decimal']],metrics:[['activeClients','Active clients','latest'],['billableHours','Billable hours','sum'],['projects','Projects delivered','sum'],['utilization','Billable utilization','ratio','billableHours','availableHours']],actions:[['sales','Record freelance income'],['billing','Create invoices'],['crm','Client follow-ups'],['cash','Track expenses']]},
 Startup:{title:'Startup growth center',subtitle:'Acquisition, recurring revenue and product engagement',fields:[['customers','Active paying customers','count'],['newCustomers','New paying customers','count'],['recurringRevenue','Monthly recurring revenue (snapshot)','inr'],['acquisitionSpend','Customer acquisition spend','inr']],metrics:[['customers','Active paying customers','latest'],['newCustomers','New paying customers','sum'],['recurringRevenue','Monthly recurring revenue','latest'],['cac','Cost per new customer','ratioMoney','acquisitionSpend','newCustomers']],actions:[['crm','Growth pipeline'],['cash','Cash forecast'],['twin','Model growth'],['command','Investor overview']]},
 Other:{title:'Business operations center',subtitle:'Track your own daily operational activity',fields:[['workItems','Work items started','count'],['completed','Work items completed','count'],['customers','Customers served','count'],['hours','Operating hours','decimal']],metrics:[['workItems','Work items started','sum'],['completed','Work items completed','sum'],['customers','Customers served','sum'],['hours','Operating hours','sum']],actions:[['sales','Record revenue'],['cash','Track expenses'],['crm','Manage customers'],['billing','Manage billing']]}
};
const ADAPTIVE_MODULES=['sales','inventory','basket','assistant','simulator','invoice','alerts','businesses','cash','payments','customers','marketing','crm','billing','twin','team','command','integrations','data','about'];
function adaptiveMetrics(config,entries,asOf){
 const recent=entries.filter(e=>e.date>=day(asOf,-29)&&e.date<=asOf).sort((a,b)=>a.date.localeCompare(b.date)),latest=recent.at(-1),sum=k=>recent.reduce((s,e)=>s+e.values[k],0);
 return config.metrics.map(([id,label,kind,a,b])=>{
  let value=null,unit=config.fields.find(f=>f[0]===id)?.[2]||'decimal';
  if(recent.length){if(kind==='sum')value=sum(id);else if(kind==='latest')value=latest.values[id];else if(kind==='difference')value=sum(a)-sum(b);else if(kind==='ratio'||kind==='ratioMoney'){const den=sum(b);value=den?sum(a)/den*(kind==='ratio'?100:1):null;unit=kind==='ratio'?'percent':'inr'}}
  else if(kind==='ratio')unit='percent';else if(kind==='ratioMoney')unit='inr';
  return {id,label,value,unit,basis:kind==='latest'?'Latest daily snapshot':'30-day recorded activity'};
 });
}
function cleanAdaptiveValues(industry,values){
 if(!values||typeof values!=='object'||Array.isArray(values))throw Error('Invalid operational values');
 const config=ADAPTIVE[industry],out={};
 for(const [key,label,unit] of config.fields){const v=values[key];if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e9||(unit==='count'&&!Number.isInteger(v)))throw Error('Invalid '+label);out[key]=v}
 const bounds={Retail:['transactions','visitors'],Manufacturing:['defects','produced'],Services:['billableHours','capacityHours'],Freelance:['billableHours','availableHours']};
 const pair=bounds[industry];if(pair&&out[pair[0]]>out[pair[1]])throw Error('Numerator cannot exceed its daily total');
 if(industry==='Manufacturing'&&out.runtime>out.scheduled)throw Error('Runtime cannot exceed scheduled hours');
 return out;
}
async function adaptiveApi(path,method,request,env,prefix,scope,key,profile){
 const industry=ADAPTIVE[profile.industry]?profile.industry:'Other',config=ADAPTIVE[industry],logKey=scope+'operational_daily.json',prefKey=scope+'adaptive_preferences.json';
 if(path==='/api/adaptive'&&method==='GET'){
  const now=iso(new Date()),url=new URL(request.url),asOf=url.searchParams.get('asOf')||now;
  if(!validDate(asOf)||asOf>now)return fail('Invalid dashboard date');
  const [entries,preferences,rows,cash,leads,invoices]=await Promise.all([readJSON(env,logKey,[]),readJSON(env,prefKey,{}),readRows(env,key),readJSON(env,scope+'cash.json',[]),readJSON(env,scope+'leads.json',[]),readJSON(env,scope+'billing.json',[])]);
  const history=entries.filter(e=>e.industry===industry).sort((a,b)=>b.date.localeCompare(a.date)),recentRows=rows.filter(r=>r.date>=day(asOf,-29)&&r.date<=asOf),recentCash=cash.filter(r=>r.date>=day(asOf,-29)&&r.date<=asOf);
  const tracked=Object.values((await readJSON(env,scope+'actual_stock.json',{items:{}})).items);const stockRisks=tracked.length?tracked.filter(p=>p.quantity<=p.threshold).length:null;
  const finance={revenue:recentRows.length?recentRows.reduce((s,r)=>s+r.units*r.price,0):null,grossProfit:recentRows.length?recentRows.reduce((s,r)=>s+r.units*(r.price-r.cost),0):null,cash:recentCash.length?recentCash.reduce((s,r)=>s+(r.kind==='in'?r.amount:-r.amount),0):null,unpaid:invoices.length?invoices.filter(x=>outstandingInvoice(x)).reduce((s,x)=>s+x.amount/100,0):null,leadCount:leads.length?leads.filter(x=>!['Won','Lost'].includes(x.stage)).length:null,stockRisks};
  return json({industry,profile,config,asOf,metrics:adaptiveMetrics(config,history,asOf),history:history.slice(0,90),preferences:preferences[industry]||[],finance,recordedDays:history.filter(e=>e.date>=day(asOf,-29)&&e.date<=asOf).length});
 }
 if(path==='/api/adaptive/daily'&&method==='POST'){
  const b=await body(request);if(b.industry!==industry)return fail('Workspace industry changed. Reload first.',409);if(!validDate(b.date)||b.date>iso(new Date()))return fail('Invalid or future operational date');
  const values=cleanAdaptiveValues(industry,b.values),all=await readJSON(env,logKey,[]),index=all.findIndex(e=>e.industry===industry&&e.date===b.date);
  if(index>=0&&b.replace!==true)return fail('A record already exists for this day; explicitly confirm replacement.',409);
  if(index<0&&all.length>=3000)return fail('Operational record limit reached');
  const entry={date:b.date,industry,values};if(index>=0)all[index]=entry;else all.push(entry);await env.BUCKET.put(logKey,JSON.stringify(all));return json({entry});
 }
 if(path==='/api/adaptive/preferences'&&method==='PUT'){
  const b=await body(request);if(b.industry!==industry||!Array.isArray(b.modules)||b.modules.length>8||b.modules.some(x=>!ADAPTIVE_MODULES.includes(x)))return fail('Invalid workspace modules');
  const pref=await readJSON(env,prefKey,{});pref[industry]=[...new Set(b.modules)];await env.BUCKET.put(prefKey,JSON.stringify(pref));return json({modules:pref[industry]});
 }
 if(path==='/api/adaptive/doctor'&&method==='POST'){
  const b=await body(request);if(b.consent!==true&&b.local!==true)return fail('Consent required');
  const entries=await readJSON(env,logKey,[]),asOf=iso(new Date()),metrics=adaptiveMetrics(config,entries.filter(e=>e.industry===industry),asOf);
  const known=metrics.filter(m=>m.value!==null),hi=b.language==='hi';
  const local=(reason='')=>json({provider:'Local insights',answer:[reason,hi?'नमस्ते! आपके व्यवसाय की समीक्षा: '+industry:'Hello! Your '+industry+' business review:',...known.map(m=>m.label+': '+Number(m.value.toFixed(2))+(m.unit==='percent'?'%':m.unit==='inr'?' INR':'')+' ('+m.basis+')'),!known.length?(hi?'पहले दैनिक परिचालन डेटा दर्ज करें।':'No daily operational metrics yet. Record actual activity before assessing performance.'):hi?'इन मापों की समीक्षा करें और लक्ष्य तय करें।':'Review these recorded measures against your own targets; no external benchmark is assumed.',...config.actions.slice(0,3).map((a,i)=>(i+1)+'. '+a[1])].filter(Boolean).join('\n')});
  if(b.local===true)return local();
  if(!env.GEMINI_API_KEY)return local('Gemini not configured; showing local insights.');
  if(!known.length)return local('No recorded operational data for Gemini analysis.');
  try{return json({answer:await generate(env,{systemInstruction:{parts:[{text:'You are an industry-aware business advisor. Start with a friendly greeting. Respond in '+(hi?'Hindi':'English')+'. Give up to three practical operational observations and actions grounded only in supplied metrics. Identify missing data, avoid invented benchmarks or guarantees, and distinguish totals and ratios. No automatic actions. Do not assume grocery or retail.'}]},contents:[{role:'user',parts:[{text:JSON.stringify({industry,size:profile.size,metrics,asOf,briefing:b.briefing===true})}]}],generationConfig:{temperature:0.2,maxOutputTokens:650}}),provider:'Gemini'})}catch{return local('Gemini unavailable; showing local insights.')}

 }
 return null;
}
