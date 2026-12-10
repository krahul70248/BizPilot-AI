import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const optimized=process.argv.includes('--optimized'), evidenceArg=process.argv.find(x=>x.startsWith('--evidence=')), evidenceDir=evidenceArg?resolve(evidenceArg.slice(11)):null;
const dir=mkdtempSync(join(tmpdir(),'bizpilot-retail-')),file=join(dir,'test.sqlite');let DB=localDatabase(file);const evidence=[];
const owner='local-development-user',origin='https://diksha-test.invalid';let business,checks=0,posts=0;
globalThis.fetch=async()=>{throw Error('External network disabled for simulation')};
async function call(path,method='GET',data,expected=200,id=business,who=owner){
 const r=await worker.fetch(new Request(origin+'/api/'+path,{method,headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':who,'x-business-id':id||'default'},body:data===undefined?undefined:JSON.stringify(data)}),{DB,BUCKET:{get:async()=>null}});
 const j=await r.json();assert.equal(r.status,expected,path+': '+JSON.stringify(j));checks++;return j;
}
const labels=['Notebook','Register','Ball pen','Gel pen','Pencil','Eraser','Sharpener','School bag','Drawing book','Office file','A4 paper ream','Geometry box','Marker pen','Whiteboard marker','Stapler','Staple pins','Glue stick','Scale ruler','Exam pad','Graph book','Folder','Envelope pack','Highlighter','Correction pen','Calculator','Decorative lace','Cotton lace','Embroidery thread','Sewing thread','Buttons pack','Zipper','Elastic roll','Fabric border','Designer patch','Hook pack','Needle pack','Safety pins','Ribbon roll','Sequins pack','Beads pack','Interlining','Measuring tape','Tailor chalk','Bias tape','Velcro strip','Snap buttons','Dori cord','Tassel','Piping tape','Bobbin'];
const prices=[25,60,5,12,4,3,5,250,35,20,220,80,18,25,75,12,20,8,35,20,15,25,25,25,120,30,15,12,15,20,12,30,45,25,10,15,10,25,20,25,45,15,8,12,20,15,20,25,15,10];
const suppliers=Array.from({length:5},(_,i)=>({id:'S'+(i+1),name:['DEMO Patna Paper Supply','DEMO Bihar Office Wholesale','DEMO Magadh Stationery','DEMO Patna Textile Accessories','DEMO Eastern Tailoring Supply'][i],terms:[7,15,30,15,30][i]}));
const customers=Array.from({length:25},(_,i)=>({id:'C'+(i+1),name:'DEMO '+(i<15?'Retail':'Wholesale')+' customer '+(i+1),terms:i<10?0:[7,15,30][i%3],limit:i<10?0:5000000}));
const products=labels.map((name,i)=>({sku:'SKU'+String(i+1).padStart(2,'0'),name,category:i<25?'Stationery':'Tailoring',unit:'pack/unit',supplier:'S'+(1+i%5),purchase:prices[i]*100,retail:Math.ceil(prices[i]*1.45)*100,wholesale:Math.ceil(prices[i]*1.22)*100,qty:Math.floor(5000/prices[i]),threshold:8,reorder:40}));
let missing=25000000-products.reduce((n,p)=>n+p.qty*p.purchase,0); // make opening inventory exact using ₹5 and ₹3 items; 1-rupee remainder impossible? combination 3/5.
let adjusted=false;for(let a=0;a<10;a++)if((missing-a*300)>=0&&(missing-a*300)%500===0){products[5].qty+=a;products[2].qty+=(missing-a*300)/500;adjusted=true;break}assert.ok(adjusted);
const oracle={cash:15000000,reserve:5000000,inventory:25000000,equipment:5000000,receivable:0,payable:0,revenue:0,cogs:0,expenses:0,loss:0};
const qty=new Map(products.map(p=>[p.sku,p.qty])),val=new Map(products.map(p=>[p.sku,p.qty*p.purchase])),ar=new Map(customers.map(p=>[p.id,0])),ap=new Map(suppliers.map(p=>[p.id,0]));
const round=(n,d)=>Math.floor(n/d+0.5);const history=new Map();
async function post(date,type,fields={},expected=201){const before={...oracle},stockBefore=qty.get(fields.sku),requestId=randomUUID(),b={date,type,requestId,confirm:true,...fields};const r=await call('books/post','POST',b,expected);if(expected!==201)return r;posts++;const p=fields.sku,amount=fields.qty*fields.unitPrice,party=fields.party,credit=fields.payment==='credit';
 if(type==='purchase'){qty.set(p,qty.get(p)+fields.qty);val.set(p,val.get(p)+amount);oracle.inventory+=amount;if(credit){ap.set(party,ap.get(party)+amount);oracle.payable+=amount}else oracle.cash-=amount;history.set(requestId,{...fields,amount})}
 if(type==='sale'){const c=round(val.get(p)*fields.qty,qty.get(p));qty.set(p,qty.get(p)-fields.qty);val.set(p,val.get(p)-c);oracle.inventory-=c;oracle.cogs+=c;oracle.revenue+=amount;if(credit){ar.set(party,ar.get(party)+amount);oracle.receivable+=amount}else oracle.cash+=amount;history.set(requestId,{...fields,amount,cost:c})}
 if(type==='expense'){oracle.expenses+=fields.amount;oracle.cash-=fields.amount}
 if(type==='collection'){ar.set(party,ar.get(party)-fields.amount);oracle.receivable-=fields.amount;oracle.cash+=fields.amount}
 if(type==='supplierPayment'){ap.set(party,ap.get(party)-fields.amount);oracle.payable-=fields.amount;oracle.cash-=fields.amount}
 if(type==='damage'){const c=round(val.get(p)*fields.qty,qty.get(p));qty.set(p,qty.get(p)-fields.qty);val.set(p,val.get(p)-c);oracle.inventory-=c;oracle.loss+=c}
 if(type==='customerReturn'){const d=history.get(fields.original),a=round(d.amount*fields.qty,d.qty),c=round(d.cost*fields.qty,d.qty),credit=d.payment==='credit'?Math.min(ar.get(d.party),a):0;ar.set(d.party,ar.get(d.party)-credit);oracle.receivable-=credit;oracle.cash-=a-credit;oracle.revenue-=a;oracle.cogs-=c;oracle.inventory+=c;qty.set(d.sku,qty.get(d.sku)+fields.qty);val.set(d.sku,val.get(d.sku)+c)}
 if(type==='supplierReturn'){const d=history.get(fields.original),a=round(d.amount*fields.qty,d.qty),c=round(val.get(d.sku)*fields.qty,qty.get(d.sku)),credit=d.payment==='credit'?Math.min(ap.get(d.party),a):0;ap.set(d.party,ap.get(d.party)-credit);oracle.payable-=credit;oracle.cash+=a-credit;oracle.inventory-=c;oracle.loss+=c-a;qty.set(d.sku,qty.get(d.sku)-fields.qty);val.set(d.sku,val.get(d.sku)-c)}
 for(const [k,v] of Object.entries(oracle))assert.equal(r.report[k],v,type+' '+k);assert.equal(r.report.balanced,true);assert.equal(r.report.openingCash+r.report.cashFlow.net,r.report.cashFlow.closing);evidence.push({id:requestId,input:b,before,after:{...oracle},stockBefore,stockAfter:qty.get(fields.sku),saved:r.id});return {id:requestId,b};
}
try{
 business=(await call('businesses','POST',{name:'DEMO BizPilot Retail & Wholesale — Bihar '+(optimized?'Optimized':'Baseline'),industry:'Retail'})).business.id;
 const open={date:'2025-04-01',confirm:true,cash:15000000,reserve:5000000,equipment:5000000,equity:50000000,products,suppliers,customers};
 await call('books/open','POST',{...open,equity:49999999},400);
 const opening=(await call('books/open','POST',open,201)).report;assert.equal(opening.assets,50000000);assert.equal(opening.equity,50000000);assert.equal(opening.revenue,0);assert.equal(opening.inventory,25000000);assert.equal(opening.balanced,true);
 console.log('OPENING',JSON.stringify({assets:opening.assets,equity:opening.equity,inventory:opening.inventory,cash:opening.cash,reserve:opening.reserve,products:products.length,customers:customers.length,suppliers:suppliers.length}));
 const months=['2025-04','2025-05','2025-06','2025-07','2025-08','2025-09','2025-10','2025-11','2025-12','2026-01','2026-02','2026-03'];
 for(let m=0;m<12;m++){
 const month=months[m];let firstPurchase,firstSale;
 for(let i=0;i<50;i++){
 const p=products[i],season=i<25?([1.5,1.4,1,1,0.9,0.9,0.9,0.8,1,1.1,1.5,1.6][m]):([0.8,0.8,0.9,1,1.4,1.6,1.7,0.8,1,0.9,0.8,0.9][m]);
 const units=Math.max(2,Math.round((i%5===0?3:Math.max(4,Math.floor(p.qty*.18)))*season)); // deliberate slow movers
 const replenish=optimized?Math.max(i===0?1:0,units+Math.max(0,Math.min(p.threshold,units)-qty.get(p.sku)) - Math.max(0,qty.get(p.sku)-p.threshold)):Math.max(1,units+(i%13===0?8:0)),cost=m>=5?Math.round(p.purchase*(optimized?1.04:1.1)):p.purchase;if(!replenish)continue;
 const purchase=await post(month+'-02','purchase',{sku:p.sku,qty:replenish,unitPrice:cost,party:p.supplier,payment:'credit'});if(i===0)firstPurchase=purchase;
 }
 if(m===5)await post(month+'-03','price',{sku:'SKU01',retail:4000,wholesale:3200});
 for(let i=0;i<50;i++){
 const p=products[i],season=i<25?([1.5,1.4,1,1,0.9,0.9,0.9,0.8,1,1.1,1.5,1.6][m]):([0.8,0.8,0.9,1,1.4,1.6,1.7,0.8,1,0.9,0.8,0.9][m]);
 const units=Math.max(2,Math.round((i%5===0?3:Math.max(4,Math.floor(p.qty*.18)))*season)),wholesale=(i+m)%3===0,party=wholesale?'C'+(16+i%10):'C'+(1+i%15);
 const price=i===10&&m>=6?Math.round(p.purchase*(optimized?1.2:.9)):i===0&&m>=5?(wholesale?3200:4000):wholesale?p.wholesale:p.retail;
 const sale=await post(month+'-08','sale',{sku:p.sku,qty:units,unitPrice:price,party,channel:wholesale?'wholesale':'retail',payment:wholesale?'credit':i%2?'upi':'cash'});if(i===0)firstSale=sale;
 }
 await post(month+'-10','customerReturn',{original:firstSale.id,qty:1});
 await post(month+'-11','supplierReturn',{original:firstPurchase.id,qty:1});
 for(const [party,balance] of ar)if(balance){const n=Math.floor(balance*(optimized?.9:m===7?.15:.7));if(n)await post(month+'-18','collection',{party,amount:n,payment:'upi'})}
 for(const [party,balance] of ap)if(balance){const n=Math.floor(balance*.8);if(n)await post(month+'-21','supplierPayment',{party,amount:n,payment:'upi'})}
 await post(month+'-25','expense',{amount:900000,category:'Rent',payment:'upi'});
 await post(month+'-25','expense',{amount:(optimized?270000:300000)+(m===7?(optimized?300000:600000):0),category:'Utilities and delivery',payment:'cash'});
 await post(month+'-26','damage',{sku:'SKU06',qty:1});
 const r=await call('books/report?from='+month+'-01&to='+month+'-28');assert.ok(r.balanced);assert.equal(r.openingCash+r.cashFlow.net,r.cashFlow.closing);
 console.log('MONTH',month,JSON.stringify({revenue:r.revenue,gross:r.grossProfit,expense:r.expenses,profit:r.profitBeforeTax,cash:r.cash,inventory:r.inventory,ar:r.receivable,ap:r.payable}));
 }
 const last='2026-03-28';
 await post(last,'sale',{sku:'SKU01',qty:-1,unitPrice:100,party:'C1',channel:'retail',payment:'cash'},400);
 await post(last,'collection',{party:'C16',amount:999999999,payment:'upi'},400);
 await post(last,'sale',{sku:'SKU01',qty:1,unitPrice:1,party:'C1',channel:'retail',payment:'credit'},400);
 const duplicate=await post(last,'expense',{amount:100,category:'Test stationary',payment:'cash'});await call('books/post','POST',duplicate.b,409);
 await post(last,'sale',{sku:'SKU01',qty:1000000,unitPrice:1,party:'C1',channel:'retail',payment:'cash'},400);
 await post(last,'expense',{amount:99999999999,category:'Overdraft',payment:'cash'},400);
 await post('2026-02-30','expense',{amount:100,category:'Invalid date',payment:'cash'},400);
 const other=(await call('businesses','POST',{name:'DEMO Other',industry:'Other'})).business.id;await call('books/records','GET',undefined,404,other);
 await call('books/open','POST',{...open,products:[{...products[0],qty:1}],cash:100000,reserve:0,equipment:0,equity:100000+products[0].purchase},201,other);
 const race={date:'2025-04-02',type:'sale',confirm:true,qty:1,unitPrice:3000,sku:products[0].sku,party:'C1',payment:'cash',channel:'retail'};
 const attempts=await Promise.all([1,2].map(async()=>{const r=await worker.fetch(new Request(origin+'/api/books/post',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':owner,'x-business-id':other},body:JSON.stringify({...race,requestId:randomUUID()})}),{DB,BUCKET:{get:async()=>null}});return r.status}));assert.equal(attempts.filter(x=>x===201).length,1);assert.ok(attempts.every(x=>[201,400,409].includes(x)));assert.equal((await call('books/records','GET',undefined,200,other)).products[0].qty,0);console.log('RACE',attempts);
 await call('books/records','GET',undefined,404,business,'different-owner');
 const r=await call('books/report');const advisor=[];for(let q=1;q<=30;q++){const a=await call('books/advisor?question='+q);assert.equal(a.question,q);assert.equal(a.source,'posted accrual ledger');assert.ok(['recorded','estimate','insufficient_data'].includes(a.status));advisor.push(a.status);if(q===6)assert.equal(a.value,oracle.receivable);if(q===7)assert.equal(a.value,oracle.payable);if(q===5)assert.equal(a.value,oracle.inventory);if(q===21)assert.equal(a.value,r.channels.wholesale);if(q===22)assert.equal(a.value,r.channels.retail)}console.log('ADVISOR',JSON.stringify(advisor));const records=await call('books/records');assert.equal(records.products.length,50);assert.equal(records.journal.length,posts+1);
 for(const p of records.products){assert.equal(p.qty,qty.get(p.sku));assert.equal(p.value,val.get(p.sku))}
 for(const j of records.journal)assert.equal(j.entries.reduce((n,e)=>n+e[1],0),0);
 DB.sqlite.close();DB=localDatabase(file);assert.deepEqual(await call('books/report'),r);
 if(evidenceDir){mkdirSync(evidenceDir,{recursive:true});writeFileSync(join(evidenceDir,'evidence.json'),JSON.stringify({scenario:optimized?'optimized':'baseline',business,opening:open,report:r,records,evidence,advisor,checks,posts},null,2));}
 console.log('FINAL',JSON.stringify({...r,checks,posts,journal:records.journal.length,productNames:products.map(p=>({sku:p.sku,name:p.name})),inventoryItems:records.products.map(p=>({sku:p.sku,qty:p.qty,value:p.value}))}));
}finally{DB.sqlite.close();if(evidenceDir)copyFileSync(file,join(evidenceDir,'business.sqlite'));rmSync(dir,{recursive:true,force:true})}
