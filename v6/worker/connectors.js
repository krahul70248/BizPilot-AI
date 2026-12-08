// Scoped partner API; plaintext token is returned once and never persisted.
async function posConnector(path,method,request,env,scope){
 const configKey=scope+'pos_connector.json',config=await readJSON(env,configKey,null);
 if(path==='/api/connectors/pos'&&method==='GET')return json({connected:!!config,issuedAt:config?.issuedAt||null,lastReceived:config?.lastReceived||null});
 if(path==='/api/connectors/pos'&&method==='POST'){
  const b=await body(request);if(b.confirm!==true||!['rotate','revoke'].includes(b.action))return fail('Explicit confirmation required');
  if(config)await env.BUCKET.put('pos_tokens/'+config.hash,JSON.stringify({revoked:true}));
  if(b.action==='revoke'){await env.BUCKET.put(configKey,'null');return json({connected:false})}
  const token='bp_pos_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join(''),hash=await digestText(token),issuedAt=new Date().toISOString();
  await env.BUCKET.put('pos_tokens/'+hash,JSON.stringify({scope}));await env.BUCKET.put(configKey,JSON.stringify({hash,issuedAt,lastReceived:null}));return json({connected:true,token,issuedAt});
 }
 if(path==='/api/connectors/accounting'&&method==='GET'){
  const [sales,cash,invoices]=await Promise.all([readRows(env,scope+'dataset.json'),readJSON(env,scope+'cash.json',[]),readJSON(env,scope+'billing.json',[])]);
  return json({sales:sales.map(({date,order_id,product,units,price,cost})=>({date,order_id,product,units,price,cost})),cash:cash.map(({date,title,kind,category,amount})=>({date,title,kind,category,amount})),invoices:invoices.map(({id,date,due,amount,status})=>({id,date,due,amount:amount/100,status})),currency:'INR'});
 }
 return null;
}
async function ingestPos(request,env){
 const auth=request.headers.get('Authorization')||'',match=/^Bearer (bp_pos_[a-f0-9]{64})$/.exec(auth);if(!match)return fail('Valid POS bearer token required',401);
 const hash=await digestText(match[1]),record=await readJSON(env,'pos_tokens/'+hash,null);
 if(!record||record.revoked||typeof record.scope!=='string'||!/^users\/[a-f0-9]{64}\/businesses\/[a-zA-Z0-9_-]{1,64}\/$/.test(record.scope))return fail('Invalid or revoked connector',401);
 const scope=record.scope,configKey=scope+'pos_connector.json',config=await readJSON(env,configKey,null);if(!config||config.hash!==hash)return fail('Invalid or revoked connector',401);
 // Same validated, atomic order workflow as the UI; no trusted tenant fields from caller.
 const result=await realApi('/api/real/order','POST',request,env,scope,scope+'dataset.json');
 if(result.ok){await env.BUCKET.put(configKey,JSON.stringify({...config,lastReceived:new Date().toISOString()}));const data=await result.json();return json({orderId:data.orderId,status:'recorded'})}
 return result;
}
