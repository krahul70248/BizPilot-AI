const guestCalculation=({revenue,cost,expenses,cash})=>{
 if(![revenue,cost,expenses,...(cash===null?[]:[cash])].every(x=>Number.isFinite(x)&&x>=0&&x<=1e12))throw Error('Enter valid non-negative amounts.');
 return {gross:revenue-cost,operating:revenue-cost-expenses,margin:revenue>0?(revenue-cost)/revenue*100:null,cash};
};
const guestIndustryFocus={
 Retail:['Review product margins, stock turnover and reorder timing.','Track sales and inventory regularly.'],
 Restaurant:['Review ingredient costs, food waste and order profitability.','Track daily orders and ingredient consumption.'],
 'E-commerce':['Review product margins, fulfillment costs and returns.','Track order costs, returns and sales by channel.'],
 Manufacturing:['Review materials, production costs and output efficiency.','Track production batches and direct material costs.'],
 Services:['Review project margins, time and outstanding invoices.','Track billable work and receivables.'],
 Wholesale:['Review order margins, stock and customer credit.','Track bulk orders and outstanding invoices.'],
 Freelance:['Review project income, direct expenses and cash.','Track billable hours and overdue invoices.'],
 Startup:['Review operating costs, revenue and cash runway.','Track actual monthly expenses and cash balance.'],
 Other:['Review revenue, costs and cash for your business model.','Track the records that matter to your operations.']
};
const guestModelLabels={
 'Product sales':['Sales revenue','Cost of goods sold'],
 'Services / projects':['Service / project revenue','Direct delivery costs'],
 Subscription:['Subscription revenue','Direct subscription delivery costs'],
 'Commission / marketplace':['Commission revenue','Direct marketplace costs'],
 'Mixed / other':['Revenue','Direct costs']
};
const guestPersonalize=({industry,model,size})=>{
 const [focus,next]=guestIndustryFocus[industry]||guestIndustryFocus.Other;
 const [revenue,cost]=guestModelLabels[model]||guestModelLabels['Mixed / other'];
 return {focus,next:next+(size==='Enterprise'?' Review results by department and reporting period.':size==='Medium'?' Compare performance across teams or locations.':' Start with one consistent reporting period.'),revenue,cost};
};
if(typeof document!=='undefined'){
 const g=id=>document.getElementById(id);let report='',profile=null;
 const reset=()=>{report='';g('guestExport').disabled=true;g('guestOutput').textContent='Enter your figures to calculate your own results.';};
 g('guestProfile').addEventListener('submit',event=>{event.preventDefault();const name=g('guestName').value.trim();if(!name){g('guestName').focus();return;}profile={name,industry:g('guestIndustry').value,size:g('guestSize').value,model:g('guestModel').value,currency:g('guestCurrency').value,description:g('guestDescription').value.trim()};const tailored=guestPersonalize(profile);g('guestTitle').textContent=profile.name;g('guestProfileSummary').textContent=[profile.industry,profile.size,profile.model,profile.currency,profile.description].filter(Boolean).join(' · ');g('guestFocus').textContent=tailored.focus;g('guestNext').textContent=tailored.next;g('guestRevenueLabel').textContent=tailored.revenue;g('guestCostLabel').textContent=tailored.cost;g('guestForm').reset();reset();g('guestSetup').hidden=true;g('guestDashboard').hidden=false;g('guestTitle').setAttribute('tabindex','-1');g('guestTitle').focus();});
 g('guestEdit').addEventListener('click',()=>{g('guestDashboard').hidden=true;g('guestSetup').hidden=false;g('guestName').focus();});
 g('guestForm').addEventListener('submit',event=>{
  event.preventDefault();const out=g('guestOutput');out.replaceChildren();report='';g('guestExport').disabled=true;
  try{
   const value=id=>g(id).value===''?null:Number(g(id).value),revenue=value('guestRevenue'),cost=value('guestCost'),expenses=value('guestExpenses'),cash=value('guestCash'),currency=profile.currency;
   if([revenue,cost,expenses].includes(null))throw Error('Enter revenue, direct costs and operating expenses.');
   const result=guestCalculation({revenue,cost,expenses,cash}),money=x=>new Intl.NumberFormat(undefined,{style:'currency',currency}).format(x);
   const metrics=[['Revenue',money(revenue)],['Gross profit',money(result.gross)],['Operating result',money(result.operating)],['Gross margin',result.margin===null?'Not available':result.margin.toFixed(2)+'%'],['Available cash',cash===null?'Not entered':money(cash)]];
   for(const [label,value] of metrics){const row=document.createElement('div');row.className='guest-metric';const name=document.createElement('span');name.textContent=label;const number=document.createElement('strong');number.textContent=value;row.append(name,number);out.append(row);}
   const note=result.operating<0?'Operating costs exceed revenue. Review direct costs and overhead before committing to additional spending.':revenue===0?'Record revenue for a meaningful margin analysis.':'Compare this result with the next reporting period to measure progress.';
   const p=document.createElement('p');p.textContent=note;out.append(p);report=['BizPilot AI | Business analysis','Business: '+profile.name,'Industry: '+profile.industry,'Business size: '+profile.size,'Model: '+profile.model,'Currency: '+currency,...metrics.map(([k,v])=>k+': '+v),note,'Indicative result based on entered figures; not audited.'].join('\n');g('guestExport').disabled=false;
  }catch(error){out.textContent=error.message;}
 });
 g('guestForm').addEventListener('input',()=>{report='';g('guestExport').disabled=true;g('guestOutput').textContent='Figures changed. Analyze again to refresh results.';});
 g('guestExport').addEventListener('click',()=>{if(!report)return;const url=URL.createObjectURL(new Blob([report],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='bizpilot-analysis.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}
if(typeof module!=='undefined')module.exports={guestCalculation,guestPersonalize};
