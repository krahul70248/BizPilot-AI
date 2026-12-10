// Actual transaction reporting and stock movement journal. No synthetic records.
// Observed customer cohorts across two equal adjacent windows. No identity data emitted.
function recordedCustomerCohorts(rows,asOf,period){
 const currentFrom=day(asOf,1-period),priorFrom=day(currentFrom,-period);
 const windows={current:{lines:0,coded:0,customers:new Set(),days:new Set()},prior:{lines:0,coded:0,customers:new Set(),days:new Set()}};
 for(const r of rows){
  if(r.date<priorFrom||r.date>asOf)continue;
  const w=r.date>=currentFrom?windows.current:windows.prior;
  w.lines++;w.days.add(r.date);if(r.customer_id){w.coded++;w.customers.add(r.customer_id)}
 }
 const {current,prior}=windows;
 const returning=[...prior.customers].filter(id=>current.customers.has(id)).length;
 const summarize=w=>({lines:w.lines,codedLines:w.coded,customers:w.customers.size,recordedDays:w.days.size});
 const comparable=prior.customers.size>0&&current.coded>0;
 return {currentFrom,priorFrom,priorTo:day(currentFrom,-1),asOf,current:summarize(current),prior:summarize(prior),
  returning:comparable?returning:null,notObservedAgain:comparable?prior.customers.size-returning:null,
  observedReturnRate:comparable?100*returning/prior.customers.size:null};
}

function realSnapshot(rows,stock,asOf,period=30){
 const from=day(asOf,1-period),recent=rows.filter(r=>r.date>=from&&r.date<=asOf),days=new Map(),products=new Map(),orders=new Map();
 for(const r of recent){const d=days.get(r.date)||{date:r.date,revenue:0,grossProfit:0,lines:0};d.revenue+=r.units*r.price;d.grossProfit+=r.units*(r.price-r.cost);d.lines++;days.set(r.date,d);
 const p=products.get(r.product)||{product:r.product,revenue:0,grossProfit:0,units:0};p.revenue+=r.units*r.price;p.grossProfit+=r.units*(r.price-r.cost);p.units+=r.units;products.set(r.product,p);
 const id=JSON.stringify([r.date,r.order_id]),set=orders.get(id)||new Set();set.add(r.product);orders.set(id,set)}
 const counts=new Map(),pairs=new Map();for(const set of orders.values()){const a=[...set].sort();for(const x of a)counts.set(x,(counts.get(x)||0)+1);for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const k=JSON.stringify([a[i],a[j]]);pairs.set(k,(pairs.get(k)||0)+1)}}
 const baskets=[...pairs].map(([k,count])=>{const [a,b]=JSON.parse(k);return {a,b,count,support:count/orders.size,lift:count*orders.size/(counts.get(a)*counts.get(b))}}).sort((a,b)=>b.count-a.count||b.lift-a.lift).slice(0,30);
 const inventory=Object.values(stock.items),alerts=inventory.filter(x=>x.quantity<=x.threshold).map(x=>({id:'stock:'+x.product,title:x.product+' · stock at or below threshold',detail:x.quantity+' units recorded; threshold '+x.threshold,quantity:x.quantity,threshold:x.threshold}));
 return {asOf,from,period,customerCohorts:recordedCustomerCohorts(rows,asOf,period),recordedDays:days.size,lines:recent.length,orders:orders.size,revenue:recent.length?recent.reduce((a,r)=>a+r.units*r.price,0):null,grossProfit:recent.length?recent.reduce((a,r)=>a+r.units*(r.price-r.cost),0):null,days:Array.from({length:period},(_,i)=>days.get(day(from,i))||{date:day(from,i),revenue:null,grossProfit:null,lines:0}),products:[...products.values()].sort((a,b)=>b.grossProfit-a.grossProfit),baskets,transactions:recent.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,100).map(r=>({date:r.date,orderId:r.order_id,product:r.product,units:r.units,price:r.price,cost:r.cost,revenue:r.units*r.price,grossProfit:r.units*(r.price-r.cost)})),inventory,alerts,movements:stock.movements.slice(-50).reverse(),trackedCount:inventory.length};
}
// Compare observed records only; missing days are not treated as zero.
function smartRiskAlerts(rows,cash,asOf){
 const alerts=[],start=day(asOf,-6),previous=day(asOf,-13);
 const current=rows.filter(r=>r.date>=start&&r.date<=asOf),prior=rows.filter(r=>r.date>=previous&&r.date<start);
 const gross=r=>r.reduce((n,x)=>n+x.units*(x.price-x.cost),0);
 const cDays=new Set(current.map(r=>r.date)).size,pDays=new Set(prior.map(r=>r.date)).size;
 if(cDays>=3&&pDays>=3){const c=gross(current)/cDays,p=gross(prior)/pDays;
 if(p>0&&c<=p*.8){const decline=Math.round((p-c)/p*100);alerts.push({id:'profit-decline',title:'Recorded gross profit per active day declined',detail:decline+'% below the prior 7-day window ('+cDays+' vs '+pDays+' recorded days). Review sales mix and unit costs; incomplete records may affect comparison.',quantity:decline})}}
 const expenses=cash.filter(x=>x.kind==='out'&&x.date<=asOf);
 for(const e of expenses.filter(x=>x.date>=start)){
 const baseline=expenses.filter(x=>x.category===e.category&&x.date<e.date&&x.date>=day(e.date,-90)).map(x=>x.amount).sort((a,b)=>a-b);
 if(baseline.length<3)continue;const mid=Math.floor(baseline.length/2),median=baseline.length%2?baseline[mid]:(baseline[mid-1]+baseline[mid])/2;
 if(median>0&&e.amount>=median*3)alerts.push({id:'expense:'+e.id,title:'Unusual '+e.category+' expense',detail:'Recorded ₹'+e.amount.toFixed(2)+' vs prior category median ₹'+median.toFixed(2)+' ('+baseline.length+' entries). Review, not proof of error.',quantity:e.amount});
 }
 return alerts;
}
function realStockQuantity(v){if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e7)throw Error('Enter a valid measured stock quantity');return v}
// Work in decimal digits for stock movements (kg, litres, metres, etc.).
// Native binary subtraction can leave 0.19999999999999998 after 0.3 - 0.1.
function stockArithmetic(a,b,subtract=false){
 const parts=n=>{const [m,e='0']=String(n).split('e'),[whole,fraction='']=m.split('.');return {digits:BigInt(whole+fraction),scale:fraction.length-Number(e)}};
 const x=parts(a),y=parts(b),scale=Math.max(x.scale,y.scale,0);
 const left=x.digits*10n**BigInt(scale-x.scale),right=y.digits*10n**BigInt(scale-y.scale);
 return Number(String(subtract?left-right:left+right)+'e-'+scale);
}
async function realApi(path,method,request,env,scope,key){
 const stockKey=scope+'actual_stock.json',asOf=iso(new Date()),stock=await readJSON(env,stockKey,{items:{},movements:[]}),rows=await readRows(env,key);
 if(path==='/api/real/snapshot'&&method==='GET'){const period=Number(new URL(request.url).searchParams.get("days")||30);if(![7,30,90].includes(period))return fail("Choose 7, 30 or 90 days");const snapshot=realSnapshot(rows,stock,asOf,period);const invoices=await readJSON(env,scope+'billing.json',[]);snapshot.alerts.push(...smartRiskAlerts(rows,await readJSON(env,scope+'cash.json',[]),asOf));const due=invoices.filter(i=>outstandingInvoice(i)&&i.due<asOf);if(due.length)snapshot.alerts.push({id:'overdue',title:due.length+' overdue invoices',detail:'Review actual unpaid invoices',quantity:due.length});return json(snapshot)}
 if(path==='/api/real/stock'&&method==='POST'){
  const b=await body(request),product=shortText(b.product,120),id=JSON.stringify(product),quantity=realStockQuantity(b.quantity),threshold=realStockQuantity(b.threshold),type=b.type;
  if(!['count','receipt','adjustment'].includes(type)||b.confirm!==true)return fail('Confirm measured stock movement');
  if(b.requestId!==undefined&&!validRequestId(b.requestId))return fail('Invalid movement request ID');if(b.requestId&&stock.movements.some(m=>m.requestId===b.requestId))return fail('Movement already saved; refresh rather than resubmit',409);
  const old=stock.items[id];if(type!=='count'&&!old)return fail('Record an opening physical count first');if(type==='receipt'&&quantity<=0)return fail('Receipt must be positive');
  if(!old&&Object.keys(stock.items).length>=300||stock.movements.length>=10000)return fail('Stock journal limit reached');
  const next=type==='receipt'?realStockQuantity(stockArithmetic(old.quantity,quantity)):quantity;
  const item={product,quantity:next,threshold,updatedAt:new Date().toISOString()};stock.items[id]=item;stock.movements.push({id:crypto.randomUUID(),product,type,change:stockArithmetic(next,old?.quantity||0,true),balance:next,at:item.updatedAt,note:shortText(b.note,160),...(b.requestId?{requestId:b.requestId}:{})});
  await env.BUCKET.put(stockKey,JSON.stringify(stock));return json({item})
 }
 if(path==='/api/real/order'&&method==='POST'){
  const b=await body(request);if(!validDate(b.date)||b.date>asOf||!validRequestId(b.requestId)||!Array.isArray(b.lines)||!b.lines.length||b.lines.length>50||b.confirm!==true)return fail('Enter a valid order date, lines and confirmation');
  const orderId='order-'+b.requestId;if(rows.some(r=>r.order_id===orderId))return fail('Order already saved; refresh rather than resubmit',409);
  const added=[],seen=new Set();
  for(const line of b.lines){const product=shortText(line.product,120),id=JSON.stringify(product),units=realStockQuantity(line.units),service=line.service===true;if(!units||seen.has(id))return fail('Use positive quantity and one line per product');seen.add(id);
   let balance=0;if(!service){const p=stock.items[id];if(!p)return fail('Record physical stock for '+product+' before selling');if(p.quantity<units)return fail('Insufficient recorded stock for '+product,409);balance=stockArithmetic(p.quantity,units,true);p.quantity=balance;p.updatedAt=new Date().toISOString();stock.movements.push({id:crypto.randomUUID(),product,type:'sale',change:-units,balance,at:p.updatedAt,orderId,note:'Recorded order'})}
   added.push({date:b.date,product,units,price:line.price,cost:line.cost,stock:balance,order_id:orderId,service,customer_id:b.customer_id||''});
  }
  if(stock.movements.length>10000)return fail('Stock journal limit reached');
  const next=validate([...rows,...added]);await env.BUCKET.put(key,JSON.stringify(next));await env.BUCKET.put(stockKey,JSON.stringify(stock));return json({orderId,rows:next,snapshot:realSnapshot(next,stock,asOf)})
 }
 return null
}
