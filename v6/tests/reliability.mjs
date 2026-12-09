import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {backup} from 'node:sqlite';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/server/index.js')).toString('base64'));
const DB=localDatabase(),env={DB,BUCKET:{get:async()=>null}};
const now=new Date().toISOString().slice(0,10), origin='https://qa.invalid';
const invoke=(path,method='GET',data,owner='qa-owner',other={})=>worker.fetch(new Request(origin+path,{method,headers:{'Content-Type':'application/json',Origin:origin,...(owner?{'oai-authenticated-user-id':owner}:{}),...other},body:data===undefined?undefined:JSON.stringify(data)}),env);
const routes=new Map();
for(const f of readdirSync('worker').filter(f=>f.endsWith('.js'))){
 const s=readFileSync('worker/'+f,'utf8');
 for(const m of s.matchAll(/path\s*===\s*'([^']+)'\s*&&\s*method\s*===\s*'([A-Z]+)'/g))if(m[1].startsWith('/api/'))routes.set(m[2]+' '+m[1],[m[1],m[2]]);
}
let gates=0,gets=0,mutations=0;
for(const [path,method] of routes.values()){
 if(path==='/api/health')continue;
 const payload=method==='GET'?undefined:{};
 assert.equal((await invoke(path,method,payload,null)).status,401,'anonymous: '+method+' '+path);gates++;
 if(method==='GET'){const r=await invoke(path);assert.ok([200,400,403,404].includes(r.status),'GET smoke '+path+' '+r.status);assert.equal(r.headers.get('cache-control'),'no-store');const result=await r.json();assert.equal(typeof result,'object');gets++}
 else{assert.equal((await invoke(path,method,payload,'qa-owner',{Origin:'https://foreign.invalid'})).status,403,'CSRF: '+path);mutations++;const r=await invoke(path,method,null);assert.ok((['/api/pos/ingest','/api/tally/ingest'].includes(path)?[401]:[400,403,404,503]).includes(r.status),'null body '+path+' '+r.status)}
}
assert.ok(gates>=65);
for(const value of ['constructor','__proto__','toString','ABC'])assert.equal((await invoke('/api/global/ledger','POST',{date:now,kind:'in',currency:value,amount:10,description:'QA'})).status,400);
assert.equal((await invoke('/api/cash','POST',{date:now,kind:'in',amount:.001,title:'Tiny'})).status,400);
assert.equal((await invoke('/api/enterprise/billing','POST',{customer:'QA',description:'Tiny',quantity:.001,unitPrice:.001,due:now})).status,400);
assert.equal((await invoke('/api/commerce/tax-draft','POST',{quantity:.001,unitPrice:.001,rate:18,mode:'intra'})).status,400);
const cash=await invoke('/api/cash','POST',{date:now,kind:'in',amount:100,title:'Synthetic recovery record'});assert.equal(cash.status,200);
for(const path of ['/','/index.html','/login']){const landing=await invoke(path,'GET',undefined,null);assert.equal(landing.status,200);assert.equal(landing.headers.get('cache-control'),'no-store');const html=await landing.text();assert.match(html,/guestForm/);assert.doesNotMatch(html,/DevShoes|shoe business|Continue with ChatGPT/);assert.match(html,/No sample data or account required/)}
for(const path of ['/','/login','/icon.svg','/favicon.ico']){const head=await invoke(path,'HEAD',undefined,null);assert.equal(head.status,200);assert.equal(await head.text(),'');}assert.match((await invoke('/favicon.ico')).headers.get('content-type'),/image\/svg/);
const asset=await invoke('/');assert.equal(asset.headers.get('cache-control'),'no-store');assert.ok(asset.headers.get('content-security-policy').includes("object-src 'none'"));
const dir=mkdtempSync(join(tmpdir(),'bizpilot-recovery-'));try{
 const file=join(dir,'backup.sqlite');await backup(DB.sqlite,file);
 const restored=localDatabase(file);
 const response=await worker.fetch(new Request(origin+'/api/cash',{headers:{'oai-authenticated-user-id':'qa-owner'}}),{...env,DB:restored});
 assert.equal(response.status,200);assert.equal((await response.json()).entries[0].amount,100);
 const other=await worker.fetch(new Request(origin+'/api/cash',{headers:{'oai-authenticated-user-id':'other'}}),{...env,DB:restored});
 assert.deepEqual((await other.json()).entries,[]);restored.sqlite.close();
}finally{DB.sqlite.close();rmSync(dir,{recursive:true,force:true})}
console.log('Reliability sweep: '+gates+' authentication gates, '+gets+' authenticated GET routes, '+mutations+' cross-origin/malformed mutation checks; currency, rounding, headers and synthetic SQLite backup recovery passed.');

// A configured binding alone must not report healthy when storage is inaccessible.
const publicHealth=new Request(origin+'/api/health');
assert.equal((await worker.fetch(publicHealth,{})).status,503);
const down=await worker.fetch(publicHealth,{DB:{prepare(){throw Error('synthetic database outage')}}});
assert.equal(down.status,503);assert.deepEqual(await down.json(),{status:'unavailable'});
const healthy=localDatabase();try{assert.deepEqual(await (await worker.fetch(publicHealth,{DB:healthy})).json(),{status:'ok'});}finally{healthy.sqlite.close()}
console.log('28.1: redacted readiness checks detect unavailable storage without revealing provider or tenant details.');
