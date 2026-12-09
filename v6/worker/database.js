// D1 is the authoritative write store. Existing R2 data is read lazily without deletion.
// All staged record writes commit in one D1 batch, with optimistic revisions.
class TransactionalRecords {
 constructor(db,legacy){this.db=db;this.legacy=legacy;this.reads=new Map();this.writes=new Map()}
 async get(key){
  if(this.writes.has(key))return {json:async()=>JSON.parse(this.writes.get(key))};
  if(!this.reads.has(key)){
   const row=await this.db.prepare('SELECT value, revision FROM business_records WHERE key = ?').bind(key).first();
   if(row)this.reads.set(key,{value:row.value,revision:row.revision});
   else{const old=await this.legacy?.get(key);this.reads.set(key,{value:old?JSON.stringify(await old.json()):null,revision:0})}
  }
  const item=this.reads.get(key);return item.value===null?null:{json:async()=>JSON.parse(item.value)};
 }
 async put(key,value){const serialized=String(value);if(new TextEncoder().encode(serialized).byteLength>1800000)throw Error('Business record exceeds storage capacity (1.8 MB). No changes saved; export records and contact support for a larger workspace.');if(!this.reads.has(key))await this.get(key);this.writes.set(key,serialized)}
 async commit(audit){
  if(!this.writes.size)return;
  const stmts=[...this.writes].map(([k,v])=>this.db.prepare('INSERT INTO business_records(key,value,revision) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,revision=excluded.revision,updated_at=CURRENT_TIMESTAMP').bind(k,v,this.reads.get(k).revision+1));
  if(audit)stmts.push(this.db.prepare('INSERT INTO security_events(id,owner,business,action) VALUES(?,?,?,?)').bind(crypto.randomUUID(),audit.owner,audit.business,audit.action));
  await this.db.batch(stmts);
 }
}
async function logSecurity(db,owner,business,action){await db.prepare('INSERT INTO security_events(id,owner,business,action) VALUES(?,?,?,?)').bind(crypto.randomUUID(),owner,business,action).run()}
async function runWithDatabase(request,env,handler){
 if(!env.DB){const path=new URL(request.url).pathname;if(env.ALLOW_LEGACY_TEST==='true'||!path.startsWith('/api/')||path==='/api/health')return handler(request,env);return fail('Database unavailable; business operations disabled',503)}
 const records=new TransactionalRecords(env.DB,env.BUCKET);let response;try{response=await handler(request,{...env,BUCKET:records})}catch{return fail('Database or service unavailable. Reload before retrying.',503)}
 if(response.ok){try{await records.commit({owner:await ownerPrefix(request)||'anonymous',business:request.headers.get('x-business-id')||'default',action:request.method+' '+new URL(request.url).pathname})}catch(e){if(String(e.message).includes('write_conflict'))return fail('Concurrent update detected. Reload before retrying.',409);return fail('Database commit failed. Reload before retrying.',503)}}
 return response;
}
