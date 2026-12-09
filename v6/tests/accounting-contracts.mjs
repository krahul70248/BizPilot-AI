import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
// Isolated fixtures only; no live accounting account or external network access.
const {default:w}=await import('data:text/javascript;base64,'+readFileSync('dist/server/index.js').toString('base64'));
const DB=localDatabase(),BUCKET={get:async()=>null},origin='https://accounting-test.invalid',date=new Date().toISOString().slice(0,10);
const originalFetch=globalThis.fetch;let fixture,host,calls=0,status=200;
globalThis.fetch=async(url,opts)=>{calls++;assert.equal(new URL(url).hostname,host);assert.equal(opts.method,'GET');assert.equal(opts.redirect,'manual');return Response.json(fixture,{status})};
async function api(path,method='GET',body,expected=200,who='owner-a',extra={}){
 const headers={'Content-Type':'application/json',Origin:origin,...extra};if(who)headers['oai-authenticated-user-id']=who;
 const r=await w.fetch(new Request(origin+'/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),{DB,BUCKET});
 const result=await r.json();assert.equal(r.status,expected,path+': '+JSON.stringify(result));return result;
}
try{
 const base={accountId:'12345678',token:'OfflineFixtureToken1234',confirm:true};
 const zoho={...base,provider:'Zoho Books',region:'IN'},qb={...base,provider:'QuickBooks Online',mode:'sandbox'};
 host='www.zohoapis.in';fixture={code:0,invoices:[{invoice_id:'Z-1',date,due_date:date,total:500,balance:200,currency_code:'INR'}],page_context:{has_more_page:true}};
 const z=await api('providers/accounting','POST',zoho);assert.equal(z.snapshot.records[0].balance,200);assert.equal(z.snapshot.more,true);
 const previous=structuredClone(fixture);fixture.invoices[0].balance=600;
 await api('providers/accounting','POST',zoho,502);fixture=previous;
 status=302;await api('providers/accounting','POST',zoho,502);status=200;
 assert.equal((await api('providers/accounting')).snapshots['Zoho Books'].records[0].balance,200);
 host='sandbox-quickbooks.api.intuit.com';fixture={QueryResponse:{Invoice:[{Id:'Q-1',TxnDate:date,DueDate:date,TotalAmt:250,Balance:50,CurrencyRef:{value:'USD'}}]}};
 const q=await api('providers/accounting','POST',qb);assert.equal(q.snapshot.records[0].currency,'USD');assert.equal(q.snapshot.mode,'sandbox');
 fixture.QueryResponse.Invoice.push(fixture.QueryResponse.Invoice[0]);await api('providers/accounting','POST',qb,502);
 const snapshots=(await api('providers/accounting')).snapshots;assert.equal(snapshots['QuickBooks Online'].records.length,1);
 assert.deepEqual((await api('providers/accounting','GET',undefined,200,'owner-b')).snapshots,{});
 await api('providers/accounting','GET',undefined,401,null);
 const before=calls;await api('providers/accounting','POST',{...zoho,confirm:false},400);assert.equal(calls,before);
 await api('providers/accounting','POST',zoho,403,'owner-a',{Origin:'https://foreign.invalid'});
 const bridge=(await api('providers/tally','POST',{action:'rotate',confirm:true})).token;
 const voucher={confirm:true,currency:'INR',from:date,to:date,records:[{id:'V-1',date,type:'Sales',amount:125}]};
 const source={Authorization:'Bearer '+bridge};
 assert.equal((await api('tally/ingest','POST',voucher,200,null,source)).received,1);
 await api('tally/ingest','POST',{...voucher,records:[voucher.records[0],voucher.records[0]]},400,null,source);
 assert.equal((await api('providers/accounting')).snapshots.Tally.records.length,1);
 await api('providers/tally','POST',{action:'revoke',confirm:true});
 await api('tally/ingest','POST',voucher,401,null,source);
 assert.equal((await api('providers/tally')).connected,false);
 assert.equal((await api('real/snapshot')).revenue,null,'Accounting imports must not fabricate sales');
 const saved=JSON.stringify(DB.sqlite.prepare('SELECT value FROM business_records').all());assert.ok(!saved.includes(base.token)&&!saved.includes(bridge),'Raw tokens must not persist');
 console.log('PASS: Zoho + QuickBooks read-only contract fixtures, validation, redirects, snapshot preservation, Tally ingest and revoke, consent, origin, isolation, token privacy; no live provider calls.');
}finally{globalThis.fetch=originalFetch;DB.sqlite.close()}
