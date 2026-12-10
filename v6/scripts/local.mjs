// Local development adapter. Never expose this on a public interface.
import {createServer} from 'node:http';
import {localDatabase} from './sqlite-adapter.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
const worker=(await import('../dist/server/index.js')).default;
const root=resolve(process.env.BIZPILOT_LOCAL_DATA_DIR||'.local-data');await mkdir(root,{recursive:true});const DB=localDatabase(resolve(root,'business.sqlite'));
const BUCKET={async get(k){try{const v=await readFile(resolve(root,k),'utf8');return {json:async()=>JSON.parse(v)}}catch(e){if(e.code==='ENOENT')return null;throw e}},async put(k,v){const path=resolve(root,k);await mkdir(dirname(path),{recursive:true});await writeFile(path,v)}};
const argPort=process.argv.indexOf('--port');const port=Number(argPort>=0?process.argv[argPort+1]:process.env.PORT||8787);
const server=createServer(async(req,res)=>{try{
  const url='http://'+(req.headers.host||'localhost:'+port)+req.url;
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>8e6){res.writeHead(413);res.end();return}chunks.push(chunk)}
  const headers=new Headers(req.headers);headers.set('oai-authenticated-user-id','local-development-user');
  const options={method:req.method,headers};if(!['GET','HEAD'].includes(req.method))options.body=Buffer.concat(chunks);
  const result=await worker.fetch(new Request(url,options),{BUCKET,DB,GEMINI_API_KEY:process.env.GEMINI_API_KEY,GEMINI_MODEL:process.env.GEMINI_MODEL,RAZORPAY_KEY_ID:process.env.RAZORPAY_KEY_ID,RAZORPAY_KEY_SECRET:process.env.RAZORPAY_KEY_SECRET});
  res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
}catch(e){res.writeHead(500);res.end('Local development error')}});
server.listen(port,'127.0.0.1',()=>console.log('BizPilot local: http://127.0.0.1:'+port));
