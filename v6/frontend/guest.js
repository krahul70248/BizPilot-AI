const guestCalculation=({revenue,cost,expenses,cash})=>{
 if(![revenue,cost,expenses,...(cash===null?[]:[cash])].every(x=>Number.isFinite(x)&&x>=0&&x<=1e12))throw Error('Enter valid non-negative amounts.');
 return {gross:revenue-cost,operating:revenue-cost-expenses,margin:revenue>0?(revenue-cost)/revenue*100:null,cash};
};
if(typeof document!=='undefined'){
 const g=id=>document.getElementById(id);let report='';
 g('guestForm').addEventListener('submit',event=>{
  event.preventDefault();const out=g('guestOutput');out.replaceChildren();report='';g('guestExport').disabled=true;
  try{
   const value=id=>g(id).value===''?null:Number(g(id).value),revenue=value('guestRevenue'),cost=value('guestCost'),expenses=value('guestExpenses'),cash=value('guestCash'),currency=g('guestCurrency').value;
   if([revenue,cost,expenses].includes(null))throw Error('Enter revenue, direct costs and operating expenses.');
   const result=guestCalculation({revenue,cost,expenses,cash}),money=x=>new Intl.NumberFormat(undefined,{style:'currency',currency}).format(x);
   const metrics=[['Revenue',money(revenue)],['Gross profit',money(result.gross)],['Operating result',money(result.operating)],['Gross margin',result.margin===null?'Not available':result.margin.toFixed(2)+'%'],['Available cash',cash===null?'Not entered':money(cash)]];
   for(const [label,value] of metrics){const row=document.createElement('div');row.className='guest-metric';const name=document.createElement('span');name.textContent=label;const number=document.createElement('strong');number.textContent=value;row.append(name,number);out.append(row);}
   const note=result.operating<0?'Operating costs exceed revenue. Review direct costs and overhead before committing to additional spending.':revenue===0?'Record revenue for a meaningful margin analysis.':'Compare this result with the next reporting period to measure progress.';
   const p=document.createElement('p');p.textContent=note;out.append(p);report=['BizPilot AI | Business analysis','Industry: '+g('guestIndustry').value,'Currency: '+currency,...metrics.map(([k,v])=>k+': '+v),note,'Indicative result based on entered figures; not audited.'].join('\n');g('guestExport').disabled=false;
  }catch(error){out.textContent=error.message;}
 });
 g('guestForm').addEventListener('input',()=>{report='';g('guestExport').disabled=true;g('guestOutput').textContent='Figures changed. Analyze again to refresh results.';});
 g('guestExport').addEventListener('click',()=>{if(!report)return;const url=URL.createObjectURL(new Blob([report],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='bizpilot-analysis.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}
if(typeof module!=='undefined')module.exports={guestCalculation};
