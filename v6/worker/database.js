// D1 is the authoritative write store. Existing R2 data is read lazily without deletion.
// All staged record writes commit in one D1 batch, with optimistic revisions.
// Chunk prefix is reserved for internal records, never derived from a raw user-supplied key.
const chunkPrefix=key=>'!bp-chunk!'+encodeURIComponent(key)+':';
const chunkMarker='!bp-chunks-v1:';
const maxRecordBytes=4500000;
function splitRecord(value){
 const parts=[];for(let i=0;i<value.length;){let end=Math.min(i+400000,value.length);if(end<value.length&&/[\uD800-\uDBFF]/.test(value[end-1]))end--;parts.push(value.slice(i,end));i=end}return parts;
}
class TransactionalRecords {
 constructor(db,legacy){this.db=db;this.legacy=legacy;this.reads=new Map();this.writes=new Map()}
 async get(key){
  if(this.writes.has(key))return {json:async()=>JSON.parse(this.writes.get(key))};
  if(!this.reads.has(key)){
   const prefix=chunkPrefix(key);
   // One SQL statement reads the parent and chunks from the same database snapshot.
   const {results}=await this.db.prepare('SELECT key,value,revision FROM business_records WHERE key = ? OR (key >= ? AND key < ?) ORDER BY key').bind(key,prefix,prefix+'~').all();
   const row=results.find(r=>r.key===key);
   if(row){let value=row.value;if(value.startsWith(chunkMarker)){const count=Number(value.slice(chunkMarker.length)),parts=results.filter(r=>r.key!==key);if(!Number.isInteger(count)||count<2||count>20||parts.length!==count||parts.some((r,i)=>r.key!==prefix+String(i).padStart(3,'0')))throw Error('Incomplete storage record');value=parts.map(r=>r.value).join('')}this.reads.set(key,{value,revision:row.revision,chunked:row.value.startsWith(chunkMarker)})}
   else{const old=await this.legacy?.get(key);this.reads.set(key,{value:old?JSON.stringify(await old.json()):null,revision:0})}
  }
  const item=this.reads.get(key);return item.value===null?null:{json:async()=>JSON.parse(item.value)};
 }
 async put(key,value){const serialized=String(value);if(new TextEncoder().encode(serialized).byteLength>maxRecordBytes)throw Error('Business record exceeds storage capacity (4.5 MB). No changes saved; export records and contact support for a larger workspace.');if(!this.reads.has(key))await this.get(key);this.writes.set(key,serialized)}
 async commit(audit){
  if(!this.writes.size)return;
  const stmts=[];
  for(const [k,v] of this.writes){
   const prior=this.reads.get(k),prefix=chunkPrefix(k),parts=new TextEncoder().encode(v).byteLength>1800000?splitRecord(v):[];
   stmts.push(this.db.prepare('INSERT INTO business_records(key,value,revision) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,revision=excluded.revision,updated_at=CURRENT_TIMESTAMP').bind(k,parts.length?chunkMarker+parts.length:v,prior.revision+1));
   if(prior.chunked)stmts.push(this.db.prepare('DELETE FROM business_records WHERE key >= ? AND key < ?').bind(prefix,prefix+'~'));
   for(let i=0;i<parts.length;i++)stmts.push(this.db.prepare('INSERT INTO business_records(key,value,revision) VALUES(?,?,1)').bind(prefix+String(i).padStart(3,'0'),parts[i]));
  }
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
