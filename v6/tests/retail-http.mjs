import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2];if(!dir)throw Error('Isolated evidence directory required');
const ev=JSON.parse(readFileSync(dir+'/evidence.json','utf8')),port=8878,origin='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['scripts/local.mjs','--port',String(port)],{env:{...process.env,BIZPILOT_LOCAL_DATA_DIR:dir,GEMINI_API_KEY:'',RAZORPAY_KEY_ID:'',RAZORPAY_KEY_SECRET:''},stdio:'inherit'});
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{}if(i===59)throw Error('Local staging failed');await new Promise(r=>setTimeout(r,100))}
 const req=async(path,status=200)=>{const r=await fetch(origin+'/api/'+path,{headers:{'x-business-id':ev.business}});assert.equal(r.status,status);return r.json()};
 const html=await (await fetch(origin)).text();assert.ok(html.includes('data-view="books"'));
 const code=await(await fetch(origin+'/books-ui.js')).text();assert.ok(code.includes('drawBooksUI'));
 assert.equal((await req('books/status')).initialized,true);
 assert.deepEqual(await req('books/report'),ev.report);assert.deepEqual(await req('books/records'),ev.records);
 const advisor=[];for(let q=1;q<=30;q++){const a=await req('books/advisor?question='+q);assert.equal(a.question,q);assert.equal(a.status,ev.advisor[q-1]);advisor.push(a)}
 assert.equal(advisor[4].value,ev.report.inventory);assert.equal(advisor[5].value,ev.report.receivable);assert.equal(advisor[6].value,ev.report.payable);assert.deepEqual(advisor[16].value,ev.report.months);
 const result=await fetch(origin+'/api/books/advisor?question=31',{headers:{'x-business-id':ev.business}});assert.equal(result.status,400);
 writeFileSync(dir+'/advisor.json',JSON.stringify(advisor,null,2));console.log('PASS actual HTTP report, persisted journal equality, 30 deterministic advisor queries, invalid question');
}finally{child.kill()}
