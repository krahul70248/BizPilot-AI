// Opt-in local synthetic benchmark and backup validation. Never targets production.
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {backup} from 'node:sqlite';
import {performance} from 'node:perf_hooks';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
const {default:w}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('dist/server/index.js')).toString('base64'));
const dir=mkdtempSync(join(tmpdir(),'bizpilot-scale-'));
const DB=localDatabase(join(dir,'source.sqlite')),origin='https://scale.invalid',date=new Date().toISOString().slice(0,10);
const invoke=async(db,owner,path,method='GET',data)=>w.fetch(new Request(origin+'/api/'+path,{method,headers:{'oai-authenticated-user-id':owner,'Content-Type':'application/json',Origin:origin},body:data===undefined?undefined:JSON.stringify(data)}),{DB:db,BUCKET:{get:async()=>null}});
const tenants=100,perTenant=10000,latencies=[],started=performance.now();
try{
 for(let i=0;i<tenants;i++){
  const owner='scale-'+i,rows=Array.from({length:perTenant},(_,j)=>({date,product:'SKU-'+(j%50),order_id:owner+'-'+j,units:1,price:100+i,cost:60,stock:10,service:true}));
  const res=await invoke(DB,owner,'dataset','PUT',{rows});assert.equal(res.status,200);assert.equal((await res.json()).rows_saved,perTenant);
 }
 const writeMs=Math.round(performance.now()-started);
 for(let i=0;i<tenants;i++){const t=performance.now(),r=await invoke(DB,'scale-'+i,'real/snapshot');assert.equal(r.status,200);assert.equal((await r.json()).revenue,perTenant*(100+i));latencies.push(performance.now()-t)}
 const file=join(dir,'backup.sqlite'),t=performance.now();await backup(DB.sqlite,file);const backupMs=Math.round(performance.now()-t);
 const recovered=localDatabase(file);
 try{
  assert.equal(recovered.sqlite.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  for(let i=0;i<tenants;i++){const r=await invoke(recovered,'scale-'+i,'real/snapshot');assert.equal(r.status,200);assert.equal((await r.json()).revenue,perTenant*(100+i));}
  assert.equal((await (await invoke(recovered,'unrelated','real/snapshot')).json()).revenue,null);
  const rows=(await (await invoke(recovered,'scale-99','dataset')).json()).rows;assert.equal(rows.length,perTenant);assert.equal(rows.at(-1).order_id,'scale-99-9999');
  latencies.sort((a,b)=>a-b);
  console.log(JSON.stringify({scope:'local SQLite only; distributed tenants, not one enterprise or production',tenants,transactions:tenants*perTenant,writeMs,p95ReadMs:Math.round(latencies[Math.ceil(latencies.length*.95)-1]),backupMs,backupBytes:statSync(file).size,restoredTenants:tenants,integrityCheck:'ok',isolationVerified:true}));
 }finally{recovered.sqlite.close()}
}finally{DB.sqlite.close();rmSync(dir,{recursive:true,force:true})}
