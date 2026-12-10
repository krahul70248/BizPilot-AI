// Read-only intelligence from the isolated accrual journal; no invented AI figures.
function bookIntelligence(s){
 const months=Object.create(null),accounts=Object.fromEntries(bookAccounts.map(k=>[k,0])),bySku=Object.create(null),category=Object.create(null),expenses=Object.create(null);
 let first=null;
 for(const j of s.journal){
  const m=j.date.slice(0,7),d=j.detail||{};
  for(const [k,n] of j.entries)accounts[k]+=n;
  if(j.type==='opening'){first={cash:accounts.cash+accounts.reserve,inventory:accounts.inventory};continue}
  const row=months[m]??={revenue:0,cogs:0,expenses:0,loss:0,cashSales:0,creditSales:0,collections:0,supplierPayments:0,purchases:0,refunds:0,damage:0,units:0};
  for(const [k,n] of j.entries){if(k==='revenue')row.revenue-=n;if(k==='cogs')row.cogs+=n;if(k==='expense')row.expenses+=n;if(k==='stockLoss'||k==='purchaseVariance')row.loss+=n}
  if(j.type==='sale'){row[d.payment==='credit'?'creditSales':'cashSales']+=d.amount;row.units+=d.qty}
  if(j.type==='customerReturn'){row.refunds+=d.amount;row.units-=d.qty}
  if(j.type==='collection')row.collections+=d.amount;
  if(j.type==='supplierPayment')row.supplierPayments+=d.amount;
  if(j.type==='purchase')row.purchases+=d.amount;
  if(j.type==='damage')row.damage+=d.cost;
  if(j.type==='expense')expenses[d.category]=(expenses[d.category]||0)+d.amount;
  if(j.type==='sale'||j.type==='customerReturn'){const p=bySku[d.sku]??={revenue:0,cogs:0,units:0};const sign=j.type==='sale'?1:-1;p.revenue+=sign*d.amount;p.cogs+=sign*d.cost;p.units+=sign*d.qty}
  Object.assign(row,{cash:accounts.cash,reserve:accounts.reserve,inventory:accounts.inventory,receivable:accounts.receivable,payable:-accounts.payable,profit:row.revenue-row.cogs-row.expenses-row.loss});
 }
 const products=s.products.map(p=>{const d=bySku[p.sku]||{revenue:0,cogs:0,units:0};const gross=d.revenue-d.cogs,turnover=p.qty>0?d.units/p.qty:null;const c=category[p.category]??={revenue:0,cogs:0,gross:0,inventory:0};c.revenue+=d.revenue;c.cogs+=d.cogs;c.gross+=gross;c.inventory+=p.value;return {sku:p.sku,name:p.name,category:p.category,qty:p.qty,stockValue:p.value,threshold:p.threshold,reorder:p.reorder,...d,gross,margin:d.revenue?gross/d.revenue:null,unitsPerClosingUnit:turnover}});
 const r=bookReport(s,s.opening,s.last),rank=(arr,key,desc=true)=>[...arr].filter(p=>p[key]!==null).sort((a,b)=>desc?b[key]-a[key]:a[key]-b[key]);
 const slow=products.filter(p=>p.qty>0&&p.unitsPerClosingUnit!==null&&p.unitsPerClosingUnit<1),low=products.filter(p=>p.qty<=p.threshold),last=Object.entries(months).at(-1),worst=Object.entries(months).sort((a,b)=>a[1].profit-b[1].profit)[0],best=Object.entries(months).sort((a,b)=>b[1].profit-a[1].profit)[0];
 const topDebt=rank(s.customers,'balance').filter(p=>p.balance>0).slice(0,5).map(({id,name,balance,terms})=>({id,name,balance,terms}));
 const topPay=rank(s.suppliers,'balance').filter(p=>p.balance>0).map(({id,name,balance,terms})=>({id,name,balance,terms}));
 const issue=(id,question,evidence,action,risk,verify,impact=null)=>({id,question,evidence,action,risk,verify,impact,executed:false});
 const issues=[
 issue(1,'Highest gross profit products',rank(products,'gross').slice(0,5),'Protect availability and review channel margin','Past demand may not repeat','Compare next month gross profit and availability'),
 issue(2,'Low gross-margin products',rank(products,'margin',false).slice(0,5),'Review price and negotiated cost before discontinuing','Price change can reduce volume','Compare contribution and units'),
 issue(3,'Capital blocked in low-velocity inventory',{products:slow,amount:slow.reduce((n,p)=>n+p.stockValue,0)},'Pause excess replenishment; test small clearance batches','Closing stock ratio is a proxy, not aging','Track sell-through and stock value'),
 issue(4,'Stock below threshold',low,'Review supplier lead time and safety stock before reordering','Threshold alone does not establish correct order quantity','Track unmet demand and stockouts'),
 issue(5,'Customer collections',topDebt,'Contact highest balances; verify invoice due dates manually','Balance is not proof of overdue status','Compare receipts and credit exposure'),
 issue(6,'Supplier payment priorities',topPay,'Confirm due dates and reserve cash for obligations','Terms do not establish invoice maturity','Reconcile supplier statements'),
 issue(7,'Revenue versus available cash',{revenue:r.revenue,cashFlow:r.cashFlow,receivable:r.receivable,payable:r.payable},'Use cash movement rather than revenue for spending decisions','Future commitments not recorded','Reconcile bank and journal'),
 issue(8,'Worst monthly operating result',worst||null,'Review monthly expense and gross profit drivers','A single month does not prove causality','Compare same season next year'),
 issue(9,'Best monthly operating result',best||null,'Protect seasonal capacity without overstocking','Season may not recur','Compare seasonal margin and inventory'),
 issue(10,'Expense concentration',expenses,'Review discretionary expenses by category','Fixed versus variable classification is missing','Compare normalized costs'),
 issue(11,'Supplier cost rises 12%',{cogs:r.cogs,illustrativeIncrease:Math.round(r.cogs*.12)},'Negotiate costs or test prices','Assumes all COGS rises equally and volume unchanged','Check actual supplier quotes',-Math.round(r.cogs*.12)),
 issue(12,'Sales decline 20%',{revenue:r.revenue,grossProfit:r.grossProfit,expenses:r.expenses,estimatedProfit:Math.round(r.grossProfit*.8)-r.expenses-r.loss},'Prepare downside cash budget','Constant margin, unchanged expenses; not forecast','Compare actual monthly margins'),
 issue(13,'Credit exposure',{receivables:r.receivable,customers:topDebt},'Set limits using verified collection history','Customer creditworthiness cannot be inferred from balance','Track aging when available'),
 issue(14,'Expansion affordability',{cash:r.cash,reserve:r.reserve,payable:r.payable},'Keep reserve; obtain future commitments and capital budget','No forecast or full obligations available','Approve only after cash-flow budget'),
 issue(15,'Gross profit versus net profit',{grossProfit:r.grossProfit,profitBeforeTax:r.profitBeforeTax,netProfit:null},'Record taxes and depreciation before stating after-tax profit','Not statutory accounts','Reconcile tax and fixed asset schedules'),
 issue(16,'Retail versus wholesale',{channels:r.channels},'Compare channel-level contribution before shifting mix','Channel-specific expenses not allocated','Measure contribution by channel'),
 issue(17,'Category performance',category,'Review category gross profit and inventory investment','Gross profit excludes shared expenses','Track category contribution and stock'),
 issue(18,'Inventory efficiency',{turnover:r.inventoryTurnover,inventory:r.inventory},'Reduce excess stock cautiously','Average opening/closing valuation is approximate','Track inventory turnover and fill rate'),
 issue(19,'Returns and damage',{returnUnits:r.returnUnits,soldUnits:r.soldUnits,returnRate:r.returnRate,damage:Object.values(months).reduce((n,m)=>n+m.damage,0)},'Review packaging and product quality','Return reasons not recorded','Track return reasons and losses'),
 issue(20,'Next month review',{last,low,topDebt},'Review stock, collections and cost budget before approving purchases','Demand forecast and commitments missing','Compare next-month journal and balances')
 ];
 return {source:'posted accrual journal',moneyUnit:'paise',period:{from:s.opening,to:s.last},opening:first,months,products,category,issues,limitations:['No actual stockout incidents or lost sales recorded','No invoice aging, loan accounting, tax or depreciation','Recommendations are not executed actions; estimates do not guarantee results']};
}
