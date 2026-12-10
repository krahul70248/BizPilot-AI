import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const dir=mkdtempSync(join(tmpdir(),'bp-workspace-')),DB=localDatabase(join(dir,'test.sqlite'));
const origin='https://demo.invalid',owner='fictional-owner',secret='fictional-app-secret',sender='919999999999',phone='123456789';
const date=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const env={DB,BUCKET:{get:async()=>null},WHATSAPP_ASSISTANT_ENABLED:'true',WHATSAPP_ASSISTANT_OWNER_HASH:createHash('sha256').update(owner).digest('hex'),WHATSAPP_ASSISTANT_SENDER:sender,WHATSAPP_PHONE_NUMBER_ID:phone,WHATSAPP_API_VERSION:'v23.0',WHATSAPP_ACCESS_TOKEN:'fake-token',WHATSAPP_APP_SECRET:secret,WHATSAPP_VERIFY_TOKEN:'fictional-verify'};
let sent=[];
globalThis.fetch=async(url,options)=>{assert.equal(url,'https://graph.facebook.com/v23.0/'+phone+'/messages');sent.push(JSON.parse(options.body));return Response.json({messages:[{id:'mock-ack'}]})};
async function call(path,method='GET',data,id='default',who=owner,expected=200){
 const r=await worker.fetch(new Request(origin+'/api/'+path,{method,headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':who,'x-business-id':id},body:data===undefined?undefined:JSON.stringify(data)}),env);
 const body=await r.json();assert.equal(r.status,expected,JSON.stringify(body));return body;
}
async function webhook(id,body,from=sender,signature=true,number=phone){
 const payload=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:number},messages:[{id,from,type:'text',timestamp:String(Math.floor(Date.now()/1000)),text:{body}}]}}]}]});
 return worker.fetch(new Request(origin+'/api/whatsapp/webhook',{method:'POST',headers:{'x-hub-signature-256':'sha256='+(signature?createHmac('sha256',secret).update(payload).digest('hex'):'0'.repeat(64))},body:payload}),env);
}
try{
 const a=(await call('businesses','POST',{name:'DEMO Patna Paper',industry:'Retail'})).business.id,b=(await call('businesses','POST',{name:'DEMO Gaya Cafe',industry:'Restaurant'})).business.id;
 env.WHATSAPP_ASSISTANT_BUSINESS_ID=a;
 const rows=[-13,-12,-11,-5,-4,-3].map((d,i)=>({date:date(d),product:'Paper',units:1,price:i<3?1000:400,cost:100,stock:2,order_id:'demo-'+i}));
 await call('dataset','PUT',{rows},a);
 await call('real/stock','POST',{product:'Paper',quantity:2,threshold:5,type:'count',note:'DEMO physical count',confirm:true,requestId:randomUUID()},a);
 for(const d of [-20,-19,-18,-2])await call('cash','POST',{title:'DEMO utility',category:'Utilities',kind:'out',amount:d===-2?400:100,date:date(d)},a);
 await call('enterprise/billing','POST',{customer:'DEMO Customer',description:'Demo invoice',quantity:1,unitPrice:250,due:date(-1)},a);
 const risk=(await call('real/snapshot','GET',undefined,a)).alerts;
 for(const id of ['stock:Paper','overdue','profit-decline'])assert.ok(risk.some(x=>x.id===id),id);
 assert.equal(risk.find(x=>x.id==='profit-decline').quantity,67);
 assert.ok(risk.some(x=>x.id.startsWith('expense:')));
 assert.equal((await call('real/snapshot','GET',undefined,b)).alerts.length,0);
 assert.equal((await call('real/snapshot','GET',undefined,b)).revenue,null);
 await call('real/snapshot','GET',undefined,a,'another-fictional-owner',404);
 const challenge=await worker.fetch(new Request(origin+'/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=fictional-verify&hub.challenge=123'),env);assert.equal(await challenge.text(),'123');
 assert.equal((await webhook('bad','sales',sender,false)).status,403);
 assert.equal((await webhook('wrong','sales','919999999998')).status,200);
 assert.equal((await webhook('wrong-number','sales',sender,true,'99999')).status,200);assert.equal(sent.length,0);
 assert.equal((await webhook('sales-demo','sales')).status,200);assert.match(sent[0].text.body,/4,200\.00/);
 await webhook('sales-demo','sales');assert.equal(sent.length,1);
 await webhook('stock-demo','stock');assert.match(sent[1].text.body,/Paper: 2 \(low\)/);
 await webhook('due-demo','due');assert.match(sent[2].text.body,/250\.00/);assert.equal(sent.length,3);
 console.log('Workspace assistant: two isolated businesses, four risk types, signed webhook, sender and phone allowlist, replay protection, exact sales/stock/due and no live network passed.');
}finally{DB.close?.();rmSync(dir,{recursive:true,force:true})}
