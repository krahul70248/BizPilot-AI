import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const root=process.argv[2];if(!root)throw Error('Specify isolated simulation evidence directory');
const data=JSON.parse(readFileSync(root+'/evidence.json','utf8')),origin='http://127.0.0.1:8877';
const child=spawn(process.execPath,['scripts/local.mjs','--port','8877'],{env:{...process.env,BIZPILOT_LOCAL_DATA_DIR:root,GEMINI_API_KEY:'',RAZORPAY_KEY_ID:'',RAZORPAY_KEY_SECRET:''},stdio:'inherit'});
let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch(origin)).ok)break}catch{}if(i===49)throw Error('staging unavailable');await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 for(const width of [390,768,1366]){
 const p=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});const errors=[];p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/');await p.locator('#heading').waitFor();if(await p.locator('#skipSetup').isVisible())await p.locator('#skipSetup').click();
 await p.locator('nav button[data-view=businesses]').click();await p.getByText('DEMO BizPilot Retail & Wholesale — Bihar', {exact:false}).first().waitFor();
 console.log('BUSINESS PAGE', (await p.locator('#page').innerText()).slice(0,1000));
 const row=p.locator('[data-switch-business="'+data.business+'"],[data-business="'+data.business+'"],[data-business-id="'+data.business+'"]');
 if(await row.count())await row.first().click();else {const b=p.locator('#page button').filter({hasText:/switch|open|select/i});console.log('SWITCH OPTIONS',await b.evaluateAll(es=>es.map(e=>e.outerHTML)));throw Error('select workspace control not matched')}
 await p.locator('nav button[data-view=books]').click();await p.getByRole('heading',{name:'Monthly performance'}).waitFor({timeout:15000});
 const text=await p.locator('#page').innerText(),money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
 assert.ok(text.includes(money(data.report.revenue)));assert.ok(text.includes(money(data.report.profitBeforeTax)));assert.ok(text.includes(money(data.report.inventory)));
 await p.locator('#booksSearch').fill('SKU01');assert.equal(await p.locator('#booksProducts tbody tr').count(),1);
 const downloadPromise=p.waitForEvent('download');await p.locator('#booksExport').click();const dl=await downloadPromise;assert.equal(dl.suggestedFilename(),'bizpilot-journal.csv');
 await p.locator('#booksReload').click();await p.getByRole('heading',{name:'Monthly performance'}).waitFor();
 assert.deepEqual(errors,[]);const dimensions=await p.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));assert.ok(dimensions.s<=dimensions.w+1,JSON.stringify(dimensions));
 console.log('PASS',width,'actual report, search, journal export, refresh, no JS error');await p.close();
 }
}finally{await browser?.close();child.kill()}
