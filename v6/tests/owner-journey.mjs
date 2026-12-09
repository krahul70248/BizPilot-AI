// Disposable, synthetic Indian business; no provider network or production data.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const dir=mkdtempSync(join(tmpdir(),'bizpilot-owner-'));
let DB=localDatabase(join(dir,'demo.sqlite'));
const origin='https://owner-audit.invalid',today=new Date().toISOString().slice(0,10);
const owner='demo-owner',member='demo-operations',customer='DEMO-CUST-001';
let business='default',checks=0;
globalThis.fetch=async()=>{throw Error('No external network allowed during owner fixture')};
async function call(path,method='GET',data,expected=200,who=owner,id=business){
 const headers={Origin:origin,'Content-Type':'application/json','x-business-id':id};
 if(who)headers['oai-authenticated-user-id']=who;
 const response=await worker.fetch(new Request(origin+'/api/'+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),{DB,BUCKET:{get:async()=>null}});
 const body=await response.json();assert.equal(response.status,expected,path+': '+JSON.stringify(body));checks++;return body;
}
const movement=(product,quantity,threshold,type='count')=>({product,quantity,threshold,type,confirm:true,note:'DEMO supplier receipt / physical count',requestId:randomUUID()});
const order=(product,units,price,cost,service=false)=>({date:today,customer_id:customer,requestId:randomUUID(),confirm:true,lines:[{product,units,price,cost,service}]});
try{
 const p=await call('businesses','POST',{name:'DEMO • Pragati Office Supplies, Patna',industry:'Retail',size:'Small'});business=p.business.id;
 await call('profile','PUT',{name:'DEMO • Pragati Office & Print, Patna',industry:'Retail',size:'Small'});
 await call('profile','PUT',{name:'',industry:'Retail'},400);
 assert.equal((await call('real/snapshot')).revenue,null);
 await call('real/stock','POST',movement('A4 paper ream',20,5));
 await call('real/stock','POST',movement('A4 paper ream',10,5,'receipt'));
 await call('real/stock','POST',movement('Blue pen',50,10));
 const sale={date:today,requestId:randomUUID(),confirm:true,customer_id:customer,lines:[{product:'A4 paper ream',units:5,price:300,cost:220},{product:'Blue pen',units:10,price:15,cost:8}]};
 await call('real/order','POST',sale);await call('real/order','POST',sale,409);
 await call('real/order','POST',order('Document printing',20,5,2,true));
 await call('real/order','POST',order('A4 paper ream',26,300,220),409);
 await call('real/order','POST',order('Unknown',1,100,50),400);
 // Stock-only product must be visible in Operations staff report, even without a sale.
 await call('real/stock','POST',movement('Printer toner',1,3));
 const {token}=await call('enterprise/team','POST',{name:'DEMO Operations employee',role:'Operations'});
 await call('team/redeem','POST',{token},200,member);
 await call('team/redeem','POST',{token},403,'second-employee');
 const report=(await call('team/report','GET',undefined,200,member)).report;
 assert.equal(report.stockRisks,1,'Operations report must use measured stock even for unsold products');
 assert.equal(report.revenue30,undefined);assert.equal(report.netCash,undefined);
 await call('real/snapshot','GET',undefined,404,member);
 const summary=await call('enterprise/summary');await call('enterprise/team','PUT',{id:summary.team[0].id});
 await call('team/report','GET',undefined,403,member);
 // Fractional stock (kg or metres): exact amount should be sellable, with no phantom residue.
 await call('real/stock','POST',movement('Binding material (kg)',0.3,0));
 await call('real/order','POST',order('Binding material (kg)',0.1,100,60));
 await call('real/order','POST',order('Binding material (kg)',0.2,100,60));
 const snapshot=await call('real/snapshot');
 assert.equal(snapshot.inventory.find(x=>x.product==='Binding material (kg)').quantity,0);
 assert.equal(snapshot.inventory.find(x=>x.product==='A4 paper ream').quantity,25);
 assert.equal(snapshot.revenue,1780);assert.equal(snapshot.grossProfit,542);
 assert.equal(snapshot.baskets[0].count,1);
 const lead=(await call('enterprise/leads','POST',{name:'DEMO customer • Office A',value:2500,followUp:today,notes:'Synthetic quote'})).lead;
 await call('enterprise/leads','PUT',{id:lead.id,stage:'Proposal'});
 await call('enterprise/leads','PUT',{id:lead.id,stage:'Won'});
 await call('enterprise/leads','PUT',{id:lead.id,stage:'Invalid'},400);
 const invoice=(await call('enterprise/billing','POST',{customer:'DEMO customer • Office A',description:'Stationery supply (not a tax invoice)',quantity:5,unitPrice:300,due:today})).invoice;
 assert.equal(invoice.amount,150000);assert.equal(invoice.status,'Unpaid');
 await call('enterprise/billing','PUT',{id:invoice.id,action:'record-manual'});
 await call('enterprise/billing','PUT',{id:invoice.id,action:'record-manual'},400);
 await call('cash','POST',{title:'DEMO cash receipt',kind:'in',category:'Sales',amount:1500,date:today});
 await call('cash','POST',{title:'DEMO supplier cost',kind:'out',category:'Supplier',amount:1100,date:today});
 await call('cash','POST',{title:'Invalid expense',kind:'out',amount:-1,date:today},400);
 await call('cash','POST',{title:'Invalid amount',kind:'in',amount:true,date:today},400);
 assert.equal((await call('cash')).entries.reduce((n,x)=>n+(x.kind==='in'?x.amount:-x.amount),0),400);
 assert.equal((await call('enterprise/summary')).leads[0].stage,'Won');
 assert.equal((await call('enterprise/summary')).invoices[0].status,'Manually recorded');
 await call('payments','POST',{amount:1500,description:'DEMO'},503);
 await call('real/snapshot','GET',undefined,401,null);
 await call('real/snapshot','GET',undefined,404,'stranger');
 DB.sqlite.close();DB=localDatabase(join(dir,'demo.sqlite'));
 assert.equal((await call('real/snapshot')).revenue,1780);
 assert.equal((await call('cash')).entries.length,2);
 console.log('PASS: '+checks+' isolated owner API operations, persisted reopen, ₹1,780 sales, ₹542 gross profit, ₹400 net cash; no real payment or external call.');
}finally{DB.sqlite.close();rmSync(dir,{recursive:true,force:true})}
