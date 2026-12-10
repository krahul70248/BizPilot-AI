import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const root=process.argv[2];if(!root)throw Error('Isolated evidence directory required');
const ev=JSON.parse(readFileSync(root+'/evidence.json','utf8')),DB=localDatabase(root+'/business.sqlite'),origin='https://proof.example';
const call=async(path,status=200,owner='local-development-user',business=ev.business)=>{const r=await worker.fetch(new Request(origin+'/api/books/'+path,{headers:{...(owner?{'oai-authenticated-user-id':owner}:{}),'x-business-id':business}}),{DB,BUCKET:{get:async()=>null}});assert.equal(r.status,status);return r.json()};
try{
 const d=await call('records'),r=await call('report'),i=await call('intelligence');
 assert.deepEqual(d,ev.records);assert.deepEqual(r,ev.report);assert.equal(i.issues.length,20);assert.ok(i.issues.every(x=>!x.executed));
 const accounts={},stock=Object.fromEntries(ev.opening.products.map(p=>[p.sku,p.qty])),products={},customers={},suppliers={},monthly={},categories={},expense={},channels={},customerSales={};let totalUnits=0,returnUnits=0,sales=0,checks=0;
 const inc=(obj,k,v)=>obj[k]=(obj[k]||0)+v;
 for(const j of d.journal){
  assert.equal(j.entries.reduce((n,e)=>n+e[1],0),0);checks++;
  for(const [a,n] of j.entries)inc(accounts,a,n);
  if(j.type==='opening')continue;
  const x=j.detail,legs=Object.fromEntries(j.entries),m=monthly[j.date.slice(0,7)]??={revenue:0,cogs:0,expense:0,loss:0};
  for(const [a,n] of j.entries){if(a==='revenue')m.revenue-=n;if(a==='cogs')m.cogs+=n;if(a==='expense')m.expense+=n;if(a==='stockLoss'||a==='purchaseVariance')m.loss+=n}
  Object.assign(m,{cash:accounts.cash,inventory:accounts.inventory,receivable:accounts.receivable||0,payable:-(accounts.payable||0)||0});
  if(x.sku&&['purchase','sale','customerReturn','supplierReturn','damage'].includes(j.type)){stock[x.sku]+=(['purchase','customerReturn'].includes(j.type)?1:-1)*x.qty;assert.ok(stock[x.sku]>=0);checks++}
  if(['sale','customerReturn'].includes(j.type)){const p=products[x.sku]??={revenue:0,cogs:0,units:0};const sign=j.type==='sale'?1:-1;p.revenue+=sign*x.amount;p.cogs+=sign*x.cost;p.units+=sign*x.qty;inc(channels,x.channel,sign*x.amount);inc(customerSales,x.party,sign*x.amount);if(sign===1){sales++;totalUnits+=x.qty;inc(customers,x.party,legs.receivable||0)}else{returnUnits+=x.qty;inc(customers,x.party,legs.receivable||0)}}
  if(j.type==='collection')inc(customers,x.party,legs.receivable||0);
  if(['purchase','supplierReturn','supplierPayment'].includes(j.type))inc(suppliers,x.party,-(legs.payable||0));
  if(j.type==='expense')inc(expense,x.category,x.amount);
 }
 for(const p of d.products){assert.equal(stock[p.sku],p.qty);const z=products[p.sku]||{revenue:0,cogs:0};inc(categories,p.category,z.revenue-z.cogs);checks++}
 for(const p of d.customers){assert.equal(customers[p.id]||0,p.balance);checks++}
 for(const p of d.suppliers){assert.equal(suppliers[p.id]||0,p.balance);checks++}
 for(const [m,x] of Object.entries(monthly)){for(const k of ['cash','inventory','receivable','payable','revenue','cogs','loss'])assert.equal(i.months[m][k],x[k],m+' '+k);assert.equal(i.months[m].expenses,x.expense);assert.equal(i.months[m].profit,x.revenue-x.cogs-x.expense-x.loss);checks+=9}
 assert.equal(r.revenue,-accounts.revenue);assert.equal(r.cogs,accounts.cogs);assert.equal(r.cash,accounts.cash);assert.equal(r.inventory,accounts.inventory);assert.equal(r.receivable,accounts.receivable);assert.equal(r.payable,-accounts.payable);assert.equal(r.assets,r.liabilities+r.equity);
 const rows=d.products.filter(p=>products[p.sku]).map(p=>({sku:p.sku,name:p.name,...products[p.sku],gross:products[p.sku].revenue-products[p.sku].cogs,margin:products[p.sku].revenue?(products[p.sku].revenue-products[p.sku].cogs)/products[p.sku].revenue:null})),stockRows=d.products.map(p=>({sku:p.sku,name:p.name,qty:p.qty,value:p.value,threshold:p.threshold,reorder:p.reorder,units:products[p.sku]?.units||0}));
 const rank=(key,dir)=>rows.filter(x=>x[key]!==null).slice().sort((a,b)=>dir*(a[key]-b[key])).slice(0,5),low=stockRows.filter(p=>p.qty<=p.threshold),slow=stockRows.filter(p=>p.qty>0&&p.units/p.qty<1),neg=rows.filter(p=>p.gross<0),months=Object.entries(r.months);
 const expected=[null,rank('gross',-1),rank('margin',1),stockRows.filter(p=>p.units===0),accounts.inventory,accounts.receivable,-accounts.payable,{operating:accounts.cash+accounts.reserve-ev.opening.cash-ev.opening.reserve,investing:0,financing:0,net:accounts.cash+accounts.reserve-ev.opening.cash-ev.opening.reserve,closing:accounts.cash+accounts.reserve},expense,low,slow,categories,neg,Math.round(accounts.cogs*.1),null,null,r.months,2*accounts.cogs/(ev.opening.products.reduce((n,p)=>n+p.qty*p.purchase,0)+accounts.inventory),Math.round(accounts.expense/(((-accounts.revenue)-accounts.cogs)/(-accounts.revenue))),null,channels.wholesale,channels.retail,Object.entries(customerSales).sort((a,b)=>b[1]-a[1]).slice(0,5),-accounts.revenue/sales,returnUnits/totalUnits,null,expense,{last:months.at(-1),prev:months.at(-2)},{low,negative:neg,receivable:accounts.receivable,cash:accounts.cash},{review:neg,restock:low,collect:accounts.receivable,reviewSlow:slow}];
 const results=[];for(let q=1;q<=30;q++){const a=await call('advisor?question='+q);const e=expected[q-1];if(e===null){assert.equal(a.status,'insufficient_data');assert.ok(a.reason)}else{assert.notEqual(a.status,'insufficient_data');assert.deepEqual(a.value,e,'advisor '+q)}results.push({question:q,status:a.status,classification:e===null?'Insufficient data handled correctly':'Correct against independent replay',answer:a,expected:e});checks++}
 await call('intelligence',401,null);await call('intelligence',404,'different-owner');await call('intelligence',404,'local-development-user','nonexistent');checks+=3;
 writeFileSync(root+'/proof-intelligence.json',JSON.stringify({scenario:ev.scenario,checks,results,intelligence:i},null,2));console.log('PASS',ev.scenario,checks,'independent reconciliations, 30 advisor answers, 20 issues, 3 authorization denials');
}finally{DB.sqlite.close()}
