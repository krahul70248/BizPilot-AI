// Opt-in INR accrual books. Separate from legacy operational estimates; no migration or double counting.
// Integer paise, perpetual moving-average inventory, chronological immutable posting, atomic D1 record.
const bookAccounts=['cash','reserve','inventory','equipment','receivable','payable','equity','revenue','cogs','expense','stockLoss','purchaseVariance'];
function bookInt(v,min=0,max=1e11){if(!Number.isSafeInteger(v)||v<min||v>max)throw Error('Enter a valid whole number in the stated units');return v}
function bookCode(v){if(typeof v!=='string'||! /^[A-Z0-9_-]{1,40}$/.test(v))throw Error('Invalid record code');return v}
function bookDate(v){if(!validDate(v)||v>iso(new Date()))throw Error('Invalid or future accounting date');return v}
function bookText(v){return shortText(v,100)}
function bookParty(p){return {id:bookCode(p.id),name:bookText(p.name),terms:bookInt(p.terms,0,30),limit:bookInt(p.limit??0),balance:0}}
function bookProduct(p){return {sku:bookCode(p.sku),name:bookText(p.name),category:bookText(p.category),unit:bookText(p.unit),supplier:bookCode(p.supplier),purchase:bookInt(p.purchase,1),retail:bookInt(p.retail,1),wholesale:bookInt(p.wholesale,1),threshold:bookInt(p.threshold,0,1e6),reorder:bookInt(p.reorder,0,1e6),qty:bookInt(p.qty,0,1e6),value:0}}
function bookPost(s,id,date,type,entries,detail={}){
 const debit=entries.filter(e=>e[1]>0).reduce((n,e)=>n+e[1],0),credit=-entries.filter(e=>e[1]<0).reduce((n,e)=>n+e[1],0);
 if(debit!==credit||!Number.isSafeInteger(debit)||entries.some(e=>!bookAccounts.includes(e[0])||!Number.isSafeInteger(e[1])))throw Error('Unbalanced journal');
 for(const [a,n] of entries){s.accounts[a]+=n;if(!Number.isSafeInteger(s.accounts[a]))throw Error('Account exceeds safe numeric range')}
 s.journal.push({id,date,type,entries,detail});s.last=date;
}
function bookFind(a,id){const p=a.find(x=>x.id===id||x.sku===id);if(!p)throw Error('Record not found');return p}
function bookRatio(amount,qty,total){return Number((BigInt(amount)*BigInt(qty)+BigInt(Math.floor(total/2)))/BigInt(total))}
function bookStockOut(p,qty){if(qty>p.qty)throw Error('Insufficient stock');const value=qty===p.qty?p.value:bookRatio(p.value,qty,p.qty);p.qty-=qty;p.value-=value;return value}
function bookCheck(s){
 const a=s.accounts;const inv=s.products.reduce((n,p)=>n+p.value,0),ar=s.customers.reduce((n,p)=>n+p.balance,0),ap=s.suppliers.reduce((n,p)=>n+p.balance,0);
 if(inv!==a.inventory||ar!==a.receivable||ap!==-a.payable||Object.values(a).reduce((n,x)=>n+x,0)!==0||[a.cash,a.reserve,a.inventory,a.receivable,-a.payable].some(x=>x<0))throw Error('Accounting control reconciliation failed');
}
function bookReport(s,from,to){
 const a=Object.fromEntries(bookAccounts.map(k=>[k,0])),period={...a},months={},products={},channels={},customers={},cashFlow={operating:0,investing:0,financing:0};
 let openingInventory=0,openingCash=0,orders=0,returns=0,soldUnits=0,returnUnits=0;
 const add=(o,k,n)=>o[k]=(o[k]||0)+n;
 for(const j of s.journal){
 if(j.date>to)continue;
 for(const [k,n] of j.entries){a[k]+=n;if(j.date<from||j.type==='opening'){if(k==='inventory')openingInventory+=n;if(k==='cash'||k==='reserve')openingCash+=n}else period[k]+=n}
 if(j.date<from||j.type==='opening')continue;
 const m=months[j.date.slice(0,7)]??={revenue:0,cogs:0,expense:0,loss:0};
 for(const [k,n] of j.entries){if(k==='revenue')m.revenue-=n;if(k==='cogs')m.cogs+=n;if(k==='expense')m.expense+=n;if(k==='stockLoss'||k==='purchaseVariance')m.loss+=n}
 const movement=j.entries.filter(e=>['cash','reserve'].includes(e[0])).reduce((n,e)=>n+e[1],0);
 cashFlow.operating+=movement;
 if(j.type==='sale'||j.type==='customerReturn'){const sign=j.type==='sale'?1:-1,d=j.detail,p=products[d.sku]??={revenue:0,cogs:0,units:0};p.revenue+=sign*d.amount;p.cogs+=sign*d.cost;p.units+=sign*d.qty;add(channels,d.channel,sign*d.amount);add(customers,d.party,sign*d.amount);if(sign===1){orders++;soldUnits+=d.qty}else{returns++;returnUnits+=d.qty}}
 }
 const revenue=-period.revenue,cogs=period.cogs,grossProfit=revenue-cogs,expenses=period.expense,loss=period.stockLoss+period.purchaseVariance,profit=grossProfit-expenses-loss;
 const cumulativeProfit=-a.revenue-a.cogs-a.expense-a.stockLoss-a.purchaseVariance;
 const assets=a.cash+a.reserve+a.inventory+a.equipment+a.receivable,liabilities=-a.payable,equity=-a.equity+cumulativeProfit;
 return {from,to,revenue,cogs,grossProfit,expenses,loss,operatingProfit:profit,profitBeforeTax:profit,netProfit:null,grossMargin:revenue?grossProfit/revenue:null,profitBeforeTaxMargin:revenue?profit/revenue:null,cash:a.cash,reserve:a.reserve,inventory:a.inventory,equipment:a.equipment,receivable:a.receivable,payable:liabilities,equity,assets,liabilities,balanced:assets===liabilities+equity,workingCapital:a.cash+a.reserve+a.inventory+a.receivable-liabilities,openingCash,openingInventory,cashFlow:{...cashFlow,net:cashFlow.operating+cashFlow.investing+cashFlow.financing,closing:a.cash+a.reserve},inventoryTurnover:(openingInventory+a.inventory)>0?2*cogs/(openingInventory+a.inventory):null,months,products,channels,customers,orders,returns,soldUnits,returnUnits,returnRate:soldUnits?returnUnits/soldUnits:null,averageTransaction:orders?revenue/orders:null};
}
// Deterministic, provenance-labelled advisory facts; no model-generated financial numbers.
function bookAdvisor(s,r,q){
 const rows=Object.entries(r.products).map(([sku,p])=>({sku,name:s.products.find(x=>x.sku===sku)?.name,...p,gross:p.revenue-p.cogs,margin:p.revenue?(p.revenue-p.cogs)/p.revenue:null}));
 const rank=(key,reverse=false)=>rows.filter(x=>x[key]!==null).sort((a,b)=>reverse?a[key]-b[key]:b[key]-a[key]).slice(0,5);
 const months=Object.entries(r.months),last=months.at(-1),prev=months.at(-2),stock=s.products.map(p=>({sku:p.sku,name:p.name,qty:p.qty,value:p.value,threshold:p.threshold,reorder:p.reorder,units:r.products[p.sku]?.units||0}));
 const categories=Object.create(null);for(const p of rows){const k=s.products.find(x=>x.sku===p.sku).category;categories[k]=(Object.hasOwn(categories,k)?categories[k]:0)+p.gross}
 const expenses=Object.create(null);for(const j of s.journal)if(j.type==='expense'&&j.date>=r.from&&j.date<=r.to)expenses[j.detail.category]=(expenses[j.detail.category]||0)+j.detail.amount;
 const low=stock.filter(p=>p.qty<=p.threshold),slow=stock.filter(p=>p.qty>0&&p.units/p.qty<1),negative=rows.filter(p=>p.gross<0);
 const missing=reason=>({status:'insufficient_data',reason}),fact=(value,description)=>({status:'recorded',value,description}),estimate=(value,description)=>({status:'estimate',value,description});
 const answers=[
 missing('Tax and depreciation are not recorded; monthly profit before tax is available.'),fact(rank('gross'),'Top five gross profit products'),fact(rank('margin',true),'Lowest recorded gross margins'),fact(stock.filter(x=>x.units===0),'No net units sold in reporting period'),fact(r.inventory,'Closing inventory value, not necessarily obsolete stock'),fact(r.receivable,'Customer outstanding'),fact(r.payable,'Supplier outstanding'),fact(r.cashFlow,'Recorded cash movements; individual causes require journal detail'),fact(expenses,'Expense totals by category; trend requires comparative periods'),fact(low,'At or below configured minimum quantity'),fact(slow,'Review products with net units sold below closing stock during the selected period; proxy, not stock age or automatic purchase stop'),fact(categories,'Gross profit by category'),estimate(negative,'Review loss-making products; savings are not guaranteed'),estimate(Math.round(r.cogs*.1),'Illustrative 10% increase on recorded COGS, sales unchanged; not a forecast'),missing('No dated future commitments or forecast assumptions'),missing('Invoice allocations and due-date history not recorded'),fact(r.months,'Monthly posted results'),fact(r.inventoryTurnover,'COGS divided by average opening and closing inventory'),estimate(r.grossMargin>0?Math.round(r.expenses/r.grossMargin):null,'Period expense divided by historical gross margin, assuming all expenses fixed'),missing('Future working capital requirements need payment and demand assumptions'),fact(r.channels.wholesale||0,'Wholesale net revenue'),fact(r.channels.retail||0,'Retail net revenue'),fact(Object.entries(r.customers).sort((a,b)=>b[1]-a[1]).slice(0,5),'Top net revenue customer codes'),fact(r.averageTransaction,'Net revenue divided by original sales count'),fact(r.returnRate,'Returned units divided by sold units'),missing('Inventory age and lot history not recorded'),estimate(expenses,'Review categories; no guaranteed savings'),fact({last,prev},'Latest two recorded months'),fact({low,negative,receivable:r.receivable,cash:r.cash},'Risk indicators; not a credit or liquidity rating'),estimate({review:negative,restock:low,collect:r.receivable,reviewSlow:slow},'Proposed review actions; owner must approve, no actions executed')];
 return {question:q,period:{from:r.from,to:r.to},moneyUnit:'paise',source:'posted accrual ledger',...answers[q-1]};
}
async function booksApi(path,method,request,env,scope){
 const key=scope+'accrual-books.json',s=await readJSON(env,key,null);
 if(path==='/api/books/status'&&method==='GET')return json({initialized:!!s,notice:'Separate accrual books; do not enter the same transaction in legacy tools.'});
 if(path==='/api/books/open'&&method==='POST'){
  if(s)return fail('Books already initialized',409);const b=await body(request);
  if(b.confirm!==true||!Array.isArray(b.products)||!b.products.length||b.products.length>300||!Array.isArray(b.customers)||!Array.isArray(b.suppliers)||b.customers.length>500||b.suppliers.length>500)return fail('Confirm opening position and valid catalogue and parties');
  const date=bookDate(b.date),products=b.products.map(bookProduct),customers=b.customers.map(bookParty),suppliers=b.suppliers.map(bookParty);
  for(const arr of [products,customers,suppliers])if(new Set(arr.map(p=>p.sku||p.id)).size!==arr.length)return fail('Duplicate codes');
  for(const p of products){bookFind(suppliers,p.supplier);p.value=bookInt(p.qty*p.purchase)}
  const cash=bookInt(b.cash),reserve=bookInt(b.reserve),equipment=bookInt(b.equipment),equity=bookInt(b.equity),inventory=products.reduce((n,p)=>n+p.value,0);
  if(cash+reserve+equipment+inventory!==equity)return fail('Opening balance does not balance');
  const next={opening:date,last:date,products,customers,suppliers,accounts:Object.fromEntries(bookAccounts.map(k=>[k,0])),journal:[]};
  bookPost(next,'opening',date,'opening',[['cash',cash],['reserve',reserve],['equipment',equipment],['inventory',inventory],['equity',-equity]]);bookCheck(next);
  await env.BUCKET.put(key,JSON.stringify(next));return json({report:bookReport(next,date,date)},201);
 }
 if(!s)return fail('Initialize accrual books first',404);
 if(path==='/api/books/intelligence'&&method==='GET')return json(bookIntelligence(s));
 if(path==='/api/books/records'&&method==='GET')return json({products:s.products,customers:s.customers,suppliers:s.suppliers,journal:s.journal,opening:s.opening,last:s.last});
 if((path==='/api/books/report'||path==='/api/books/advisor')&&method==='GET'){
  const u=new URL(request.url),from=u.searchParams.get('from')||s.opening,to=u.searchParams.get('to')||s.last;if(!validDate(from)||!validDate(to)||from>to||from<s.opening)return fail('Invalid reporting period');const r=bookReport(s,from,to);if(path.endsWith('/advisor')){const q=Number(u.searchParams.get('question'));if(!Number.isInteger(q)||q<1||q>30||to!==s.last)return fail('Choose question 1–30 and latest closing date');return json(bookAdvisor(s,r,q))}return json(r);
 }
 if(path!=='/api/books/post'||method!=='POST')return fail('Method not allowed',405);
 const b=await body(request),date=bookDate(b.date),id=b.requestId,type=b.type;
 if(!validRequestId(id)||b.confirm!==true||date<s.last||s.journal.length>=15000)return fail('Invalid request, chronological date or journal limit');
 if(s.journal.some(j=>j.id===id))return fail('Duplicate transaction',409);
 let entries=[],detail={};
 const cash=(amount)=>{if(amount>s.accounts.cash)throw Error('Insufficient cash')};
 const payment=()=>{if(!['cash','upi','credit'].includes(b.payment))throw Error('Invalid payment mode');return b.payment==='credit'?'credit':'cash'};
 if(type==='addProduct'){const p=bookProduct(b.product);if(p.qty!==0||s.products.some(x=>x.sku===p.sku)||s.products.length>=300)throw Error('New product must have zero opening stock and unique SKU');bookFind(s.suppliers,p.supplier);s.products.push(p);detail={sku:p.sku}}
 else if(type==='price'){const p=bookFind(s.products,b.sku);p.retail=bookInt(b.retail,1);p.wholesale=bookInt(b.wholesale,1);detail={sku:p.sku,retail:p.retail,wholesale:p.wholesale}}
 else if(type==='purchase'||type==='sale'){
  const p=bookFind(s.products,b.sku),qty=bookInt(b.qty,1,1e6),unitPrice=bookInt(b.unitPrice,1),amount=bookInt(qty*unitPrice,1),mode=payment();
  if(type==='purchase'){const party=bookFind(s.suppliers,b.party);if(mode==='cash')cash(amount);else party.balance+=amount;p.qty+=qty;p.value+=amount;p.purchase=unitPrice;entries=[['inventory',amount],[mode==='cash'?'cash':'payable',-amount]];detail={sku:p.sku,qty,amount,unitPrice,party:party.id,payment:b.payment}}
  else{const party=bookFind(s.customers,b.party);if(!['retail','wholesale'].includes(b.channel))throw Error('Invalid sales channel');if(mode==='credit'){if(party.balance+amount>party.limit)throw Error('Customer credit limit exceeded');party.balance+=amount}const cost=bookStockOut(p,qty);entries=[[mode==='credit'?'receivable':'cash',amount],['revenue',-amount],['cogs',cost],['inventory',-cost]];detail={sku:p.sku,qty,amount,cost,party:party.id,channel:b.channel,payment:b.payment}}
 }else if(type==='collection'||type==='supplierPayment'){
  if(!['cash','upi'].includes(b.payment))throw Error('Invalid settlement mode');const amount=bookInt(b.amount,1),party=bookFind(type==='collection'?s.customers:s.suppliers,b.party);
  if(amount>party.balance)throw Error('Payment exceeds outstanding balance');party.balance-=amount;
  if(type==='collection')entries=[['cash',amount],['receivable',-amount]];else{cash(amount);entries=[['payable',amount],['cash',-amount]]}detail={party:party.id,amount,payment:b.payment}
 }else if(type==='expense'){const amount=bookInt(b.amount,1);if(!['cash','upi'].includes(b.payment))throw Error('Invalid payment mode');cash(amount);entries=[['expense',amount],['cash',-amount]];detail={amount,category:bookText(b.category),payment:b.payment}}
 else if(type==='damage'){const p=bookFind(s.products,b.sku),qty=bookInt(b.qty,1,1e6),cost=bookStockOut(p,qty);entries=[['stockLoss',cost],['inventory',-cost]];detail={sku:p.sku,qty,cost}}
 else if(type==='customerReturn'||type==='supplierReturn'){
  const original=s.journal.find(j=>j.id===b.original&&j.type===(type==='customerReturn'?'sale':'purchase'));if(!original)throw Error('Original transaction required');
  const d=original.detail,p=bookFind(s.products,d.sku),qty=bookInt(b.qty,1,1e6),prior=s.journal.filter(j=>j.type===type&&j.detail.original===original.id),returned=prior.reduce((n,j)=>n+j.detail.qty,0);
  if(returned+qty>d.qty)throw Error('Return exceeds original quantity');
  const amount=bookRatio(d.amount,returned+qty,d.qty)-prior.reduce((n,j)=>n+j.detail.amount,0);
  if(type==='customerReturn'){const party=bookFind(s.customers,d.party),cost=bookRatio(d.cost,returned+qty,d.qty)-prior.reduce((n,j)=>n+j.detail.cost,0),credit=d.payment==='credit'?Math.min(party.balance,amount):0,refund=amount-credit;cash(refund);party.balance-=credit;p.qty+=qty;p.value+=cost;entries=[['revenue',amount],['receivable',-credit],['cash',-refund],['inventory',cost],['cogs',-cost]];detail={...d,qty,amount,cost,original:original.id}}
  else{const party=bookFind(s.suppliers,d.party),cost=bookStockOut(p,qty),credit=d.payment==='credit'?Math.min(party.balance,amount):0;party.balance-=credit;entries=[['payable',credit],['cash',amount-credit],['inventory',-cost],['purchaseVariance',cost-amount]];detail={...d,qty,amount,cost,original:original.id}}
 }else return fail('Unsupported accounting operation');
 bookPost(s,id,date,type,entries,detail);bookCheck(s);await env.BUCKET.put(key,JSON.stringify(s));return json({id,report:bookReport(s,s.opening,date)},201);
}
