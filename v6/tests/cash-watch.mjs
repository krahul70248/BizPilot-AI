// Cash pressure: isolated Worker/SQLite with no network and no real financial records.
import assert from 'node:assert/strict';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const DB=localDatabase(),origin='https://cash-watch.invalid',owner='cash-watch-fixture';
const date=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
globalThis.fetch=async()=>{throw Error('External calls forbidden')};
async function call(path,method='GET',data,who=owner,business='default',expected=200){
 const headers={'Content-Type':'application/json',Origin:origin,'x-business-id':business};if(who)headers['oai-authenticated-user-id']=who;
 const r=await worker.fetch(new Request(origin+'/api/'+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),{DB,BUCKET:{get:async()=>null}});
 const b=await r.json();assert.equal(r.status,expected,JSON.stringify(b));return b;
}
const movement=(kind,amount,offset)=>call('cash','POST',{title:'Synthetic movement',kind,amount,date:date(offset),category:'Other'});
const invoice=(amount,offset)=>call('enterprise/billing','POST',{customer:'Synthetic customer',description:'Synthetic invoice',quantity:1,unitPrice:amount,due:date(offset)});
try{
 let p=(await call('cash')).pressure;
 assert.equal(p.status,'insufficient-data');assert.equal(p.month.net,null);assert.equal(p.recent.net,null);assert.equal(p.receivables.invoiceRecords,0);
 await movement('in',0.1,0);await movement('in',0.2,-6);
 p=(await movement('out',0.5,0)).pressure;
 assert.equal(p.recent.net,-0.2);assert.equal(p.recent.recordedDays,2);assert.equal(p.status,'review');
 await movement('in',20,-7);await movement('out',5,-13);await movement('in',50,-29);
 await movement('out',9999,-30);await movement('in',9999,1);
 p=(await call('cash')).pressure;
 assert.deepEqual([p.recent.net,p.previous.net,p.month.net],[ -0.2,15,64.8 ]);
 assert.equal(p.month.entries,6);assert.equal(p.month.recordedDays,5);
 const overdue=(await invoice(125.75,-1)).invoice;
 await invoice(50,0);await invoice(100,6);await invoice(300,7);
 const paid=(await invoice(500,-2)).invoice;
 await call('enterprise/billing','PUT',{id:paid.id,action:'record-manual'});
 p=(await call('cash')).pressure;
 assert.equal(p.receivables.overdueAmount,125.75);assert.equal(p.receivables.overdueCount,1);
 assert.equal(p.receivables.dueSoonAmount,150);assert.equal(p.receivables.dueSoonCount,2);
 assert.equal(p.month.net,64.8,'Invoices are not cash receipts');
 assert.ok(p.reasons.some(r=>r.includes('past their recorded due dates')));
 await call('enterprise/billing','PUT',{id:overdue.id,action:'record-manual'});
 assert.equal((await call('cash')).pressure.receivables.overdueCount,0);
 const other=(await call('cash','GET',undefined,'unrelated')).pressure;
 assert.equal(other.month.net,null);assert.equal(other.receivables.invoiceRecords,0);
 await call('cash','GET',undefined,null,'default',401);
 const profile=(await call('businesses','POST',{name:'Synthetic second business',industry:'Services',size:'Small'})).business;
 assert.equal((await call('cash','GET',undefined,owner,profile.id)).pressure.month.net,null);
 // Sufficient positive evidence is not a financial health guarantee.
 await movement('in',100,0);p=(await call('cash')).pressure;
 assert.equal(p.status,'no-signal');assert.match(p.notice,/not a bank balance or runway forecast/);
 console.log('PASS: Cash pressure evidence, exact minor units, period boundaries, future exclusion, invoice aging and manual settlement, no double counting, empty evidence, tenant isolation.');
}finally{DB.sqlite.close()}
