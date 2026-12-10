const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map();
const document={createElement:()=>({}),querySelector:s=>{if(!elements.has(s))elements.set(s,{insertAdjacentHTML(){},prepend(){}});return elements.get(s)},querySelectorAll:()=>[],addEventListener:()=>{}};
const c=vm.createContext({document,Intl,console});
vm.runInContext(fs.readFileSync('frontend/app.js','utf8'),c);
vm.runInContext(`
if(rows.length!==0||source!=='empty'||A.items.length!==0)throw Error('Default workspace must not contain demo data');
rows=demo();source='demo';A=analyze();
if(A.items.length!==8||A.hist.length!==56||A.future.length!==14||!Number.isFinite(A.mae))throw Error('Demo analytics failed');
if(forecast([1,2,3,4],2).join(',')!=='5,6')throw Error('Forecast failed');
let parsed=parseCSV('date,product,units,price,cost,stock,order_id\\n2026-12-01,"Rice, 5 kg",2,100,60,9,A');
if(parsed[0].product!=='Rice, 5 kg')throw Error('CSV quoting failed');
rows=parsed;source="imported";A=analyze();if(A.rev!==200||A.profit!==80||A.items[0].stock!==9)throw Error('Analytics totals failed');
for(let v of ['inventory','basket','assistant','data','overview','simulator','invoice','alerts','businesses','cash','payments','marketing','sales','customers','command','crm','billing','twin','team','about','integrations','operations','analytics','impact','global','commerce']){view=v;render();if(!document.querySelector('#page').innerHTML)throw Error('Render failed '+v)}
if(!answer('profit').includes('₹80'))throw Error('Assistant failed');
document.querySelector('#scenarioProduct').value='Rice, 5 kg';
for(let [id,value] of Object.entries({scenarioDays:7,priceChange:10,volumeChange:0,extraStock:10}))document.querySelector('#'+id).value=value;
const sc=scenario();if(!Number.isFinite(sc.profit)||sc.extraCash!==600)throw Error('Scenario calculation failed');
if(!Array.isArray(alerts()))throw Error('Alert calculation failed');
`,c);
console.log('PASS: demo metrics, trend forecast, quoted CSV, gross profit, all views, assistant');

vm.runInContext(`
const cohorts=customerMetrics([{...parsed[0],customer_id:'C1'},{...parsed[0],customer_id:'C1',order_id:'B'}]);
if(cohorts[0].visits!==2||cohorts[0].revenue!==400)throw Error('Customer metrics failed');
const projection=cashProjection([{date:'2026-12-01',kind:'out',amount:300}],100,'2026-12-08');
if(projection.days[29].balance!==-200)throw Error('Cash projection failed');
`,c);
console.log('Customer cohort and cash projection passed.');

vm.runInContext(`const twin=twinProjection(100000,30000,40,20,100000,12);if(twin.profit!==18000||twin.net!==116000||twin.breakEven!==75000)throw Error('Digital twin calculation failed');`,c);
console.log('5.0 enterprise views and digital twin passed.');

vm.runInContext(`for(const industry of ['Restaurant','E-commerce','Manufacturing','Services','Wholesale','Freelance','Startup','Other']){const sample=demo(industry);if(sample.some(x=>/milk|rice|biscuits/i.test(x.product)))throw Error('Grocery leakage '+industry);if(!scenarioInputs62(industry))throw Error('Missing scenario '+industry)}if(!greetingQuestion('helloo')||greeting62(19,'en')!=='Good evening')throw Error('Greeting');if(scenario62(100,10,4,100,20,10).next!==740)throw Error('Scenario math');`,c);
console.log('6.2 adaptive examples, local greeting and scenario math passed.');
vm.runInContext(`view='launch';launchFor=businessId;launchData={profile:{name:'<script>test</script>',industry:'Services',size:'Small'},metrics:{revenue30:120,grossProfit30:40,signals:{'Open actions':2}},rules:[{id:'example',signal:'Open actions',threshold:1,action:'Review',active:true,triggered:true}],preference:{plan:'Starter'}};render();const launchMarkup=document.querySelector('#page').innerHTML;if(!launchMarkup.includes('Action needed')||!launchMarkup.includes('Confirm append')||launchMarkup.includes('<script>test</script>'))throw Error('Growth workspace rendering failed');`,c);
console.log('9.0 growth workspace render and escaping passed.');
vm.runInContext(`const savedNow=Date.now;Date.now=()=>60000;const noteA=noteText18();Date.now=()=>120000;const noteB=noteText18();Date.now=savedNow;if(noteA===noteB||!dailyNote17().includes('every minute'))throw Error('Quote rotation failed');`,c);
console.log('Founder note rotates by one-minute clock interval.');

// Concurrent snapshot refreshes must discard obsolete periods and settle together.
(async()=>{
 const pending=[];
 c.fakeSnapshot=path=>new Promise(resolve=>pending.push({path,resolve}));
 vm.runInContext("serverReady=true;view='data';api=fakeSnapshot;period15=30;globalThis.firstRefresh=loadReal15();period15=7;globalThis.secondRefresh=loadReal15(true)",c);
 assert.equal(c.firstRefresh,c.secondRefresh);
 assert.equal(pending.length,1);
 pending[0].resolve({period:30,alerts:[]});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(pending.length,2);
 assert.equal(pending[1].path,'real/snapshot?days=7');
 assert.equal(vm.runInContext('actual15()',c),null);
 pending[1].resolve({period:7,alerts:[]});
 await c.secondRefresh;
 assert.equal(vm.runInContext('actual15().period',c),7);
 console.log('PASS: coalesced refresh, obsolete period rejection, latest snapshot');
})().catch(error=>{console.error(error);process.exitCode=1});
vm.runInContext(`
const sameInstant=new Date('2026-12-09T15:30:00Z');
if(briefingClock62(sameInstant,'en','Asia/Kolkata').greeting!=='Good evening')throw Error('India clock');
if(briefingClock62(sameInstant,'en','America/New_York').greeting!=='Good morning')throw Error('US clock');
if(briefingClock62(sameInstant,'hi','Asia/Kolkata').greeting!=='शुभ संध्या')throw Error('Hindi greeting');
if(new Set(Array.from({length:18},(_,i)=>noteText18(i*60000))).size!==18)throw Error('Founder rotation');
`,c);
console.log('PASS: global local clock, Hindi greeting, founder rotation');
vm.runInContext(`
const retailRoadmap=digitalRoadmap29('Retail'),serviceRoadmap=digitalRoadmap29('Services');
if(retailRoadmap.length!==6||retailRoadmap[1].view!=='inventory'||serviceRoadmap[1].view!=='sales')throw Error('Industry roadmap');
if(!digitalRoadmapCard29({industry:'<script>x</script>'}).includes('&lt;script&gt;'))throw Error('Roadmap escaping');
if(!digitalRoadmapCard29({industry:'Retail'}).includes('does not publish a store'))throw Error('Roadmap disclosure');
`,c);
console.log('PASS: industry-specific offline-to-online roadmap');
vm.runInContext(`
const catalogExample={inventory:[{product:'=Formula',quantity:4,cost:9},{product:'Unknown',quantity:0}],transactions:[{product:'=Formula',price:15,date:'2026-12-01',cost:9,customer_id:'private'},{product:'=Formula',price:20,date:'2026-12-02'}]};
const catalogRows=digitalCatalog30(catalogExample),catalogCsv=digitalCatalogCSV30(catalogExample);
if(catalogRows[0].lastObservedPrice!==20||catalogRows[1].lastObservedPrice!==''||catalogRows[1].stock!==0)throw Error('Catalog evidence');
if(catalogCsv.includes('private')||catalogCsv.includes('customer_id')||!catalogCsv.includes("'=Formula"))throw Error('Catalog privacy or formula injection');
if(digitalCatalog30(null).length)throw Error('Catalog empty');
if(digitalCatalogCSV30(null)!=='product_name,recorded_stock,last_observed_sale_price_inr,price_observed_date')throw Error('Catalog template must contain headers only');
if(digitalCatalogCSV30({inventory:[]})!==digitalCatalogCSV30(null))throw Error('Empty inventory template mismatch');
`,c);
console.log('PASS: privacy-minimal digital catalog export');
vm.runInContext(`
view='data';const form31={};const originalPage31=document.querySelector('#page');
originalPage31.querySelectorAll=()=>[form31];originalPage31.querySelector=()=>null;
dirtyForms31.add(form31);
if(renderRead31('data',businessId)!==false)throw Error('Unsaved draft replaced');
if(renderRead31('data','other-business')!==false)throw Error('Cross-business render');
originalPage31.querySelectorAll=()=>[];
if(renderRead31('data',businessId)!==true)throw Error('Clean view failed to refresh');
`,c);
console.log('PASS: asynchronous refresh preserves unsaved form drafts');

// An empty real workspace must never send an invalid empty sales payload to Gemini.
(async()=>{
 const emptyElements=new Map();
 const doc={createElement:()=>({}),querySelector:s=>{if(!emptyElements.has(s))emptyElements.set(s,{insertAdjacentHTML(){},prepend(){}});return emptyElements.get(s)},querySelectorAll:()=>[],addEventListener:()=>{}};
 const ctx=vm.createContext({document:doc,Intl,console});
 const app=fs.readFileSync('frontend/app.js','utf8');
 vm.runInContext(app,ctx);
 await vm.runInContext("serverReady=true;cloudMode=true;source='empty';rows=[];view='assistant';api=()=>{throw Error('Unexpected empty-data API call')};ask('What should I do first with no sales or stock records?')",ctx);
 const answer=vm.runInContext('chat[chat.length-1].text',ctx);
 assert.match(answer,/record/i);assert.doesNotMatch(answer,/Gemini unavailable|Unexpected empty-data API call/);
 assert.match(app,/copilotConsent.*rows\.length.*greetingQuestion/);
 console.log('PASS: empty workspace uses local assistant without Gemini error');
})().catch(error=>{console.error(error);process.exitCode=1});

// Planning and checkout inputs must not assume financial amounts; drafts need actual line breaks.
{
 const app=fs.readFileSync('frontend/app.js','utf8');
 for(const id of ['twinRevenue','twinCost','twinMargin','twinGrowth','twinInvestment','twinMonths','paymentAmount']){
  const input=app.match(new RegExp('<input[^>]*id="'+id+'"[^>]*>'))?.[0];
  assert.ok(input,'Missing input: '+id);assert.match(input,/placeholder=/);assert.match(input,/required/);assert.doesNotMatch(input,/\\bvalue=/);
 }
 const marketingLine=app.split('\\n').find(line=>line.includes('Review offer terms before publishing.'));
 assert.ok(marketingLine);assert.ok(!marketingLine.includes("\\\\n\\\\n"),'Draft must not contain escaped literal newlines');
 console.log('PASS: explicit planning/payment inputs and marketing draft newline formatting');
}


// Deterministic varied inputs: verify the calculations are not tied to fixed demo values.
vm.runInContext(`
let seed=20261209;
const nextRandom=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
for(let run=0;run<200;run++){
 const q=1+Math.floor(nextRandom()*1000),p=1+Math.floor(nextRandom()*500),c=Math.floor(nextRandom()*500),f=Math.floor(nextRandom()*10000),v=Math.floor(nextRandom()*201)-100,change=Math.floor(nextRandom()*151)-75;
 const result=scenario62(q,p,c,f,v,change);
 const units=q*(1+v/100),salePrice=p*(1+change/100);
 const expected=units*salePrice-units*c-f;
 if(Math.abs(result.next-expected)>1e-6||Math.abs(result.revenue-units*salePrice)>1e-6||Math.abs(result.delta-(expected-(q*p-q*c-f)))>1e-6)throw Error('Varied scenario calculation failed: '+run);
 const sales=Array.from({length:1+run%12},(_,i)=>({date:'2026-12-01',product:'Item '+i%3,units:i+1,price:p+i,cost:c,stock:100-i,order_id:String(i)}));
 rows=sales;const totals=analyze();
 const revenue=sales.reduce((sum,row)=>sum+row.units*row.price,0),profit=sales.reduce((sum,row)=>sum+row.units*(row.price-row.cost),0);
 if(Math.abs(totals.rev-revenue)>1e-6||Math.abs(totals.profit-profit)>1e-6)throw Error('Varied record calculation failed: '+run);
}
`,c);
console.log('PASS: 200 varied scenario and recorded-sales calculation cases');

// CSV inputs must not silently shift columns or normalize invalid calendar dates.
vm.runInContext(`
const csvHeader='date,product,units,price,cost,stock,order_id';
for (const invalid of [
 '2026-02-30,Pen,1,10,5,9,A',
 '2026-12-01,Pen,1,10,5,9,A,unexpected',
 '2026-12-01,Pen,1,10,5,9',
 '2026-12-01,Pe"n",1,10,5,9,A',
 '2026-12-01,"Pen"extra,1,10,5,9,A',
 '2026-12-01,Pen,10000001,10,5,9,A',
]) { let rejected=false;try{parseCSV(csvHeader+'\\n'+invalid)}catch{rejected=true}if(!rejected)throw Error('CSV accepted invalid input: '+invalid) }
let duplicateRejected=false;try{parseCSV(csvHeader+',price'+'\\n2026-12-01,Pen,1,10,5,9,A,99')}catch{duplicateRejected=true}if(!duplicateRejected)throw Error('Duplicate header accepted');
if(parseCSV(csvHeader+'\\r\\n2024-02-29,"Pen, red",1,10,5,9,A')[0].product!=='Pen, red')throw Error('Valid leap day CSV rejected');
`,c);
console.log('PASS: CSV dates, column counts, duplicate headers, quoting and numeric bounds');

// A money display must retain recorded paise, not round a payment to a whole rupee.
vm.runInContext(`if(money(0.01)!=='₹0.01'||money(1234.56)!=='₹1,234.56'||money(80)!=='₹80')throw Error('Currency display lost paise')`,c);
console.log('PASS: INR currency display preserves paise');
