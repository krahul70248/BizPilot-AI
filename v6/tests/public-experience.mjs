import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import worker from '../standalone/auth.mjs';
import { localDatabase } from '../scripts/sqlite-adapter.mjs';
const origin='https://business.example';
const DB=localDatabase();
DB.sqlite.exec(readFileSync(new URL('../standalone/schema.sql',import.meta.url),'utf8'));
const env={DB,PUBLIC_ORIGIN:origin};
const browser=await chromium.launch({headless:true,executablePath:process.env.BIZPILOT_CHROMIUM||undefined,args:['--no-sandbox']});
try {
 for(const width of [320,390,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(origin+'/**',async route=>{
   const req=route.request();
   const response=await worker.fetch(new Request(req.url(),{method:req.method(),headers:req.headers(),...(req.postData()?{body:req.postData()}:{})}),env);
   await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
  });
  await page.goto(origin+'/');
  await page.locator('#guestProfile').waitFor();
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),origin+'/');
  assert.equal(JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@type'],'WebSite');
  assert.equal(await page.locator('.workflow-card').count(),3);
  assert.equal(await page.locator('#how-it-works h2').innerText(),'How BizPilot works');
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow at '+width+' on '+page.url());
  await fits();
  if(process.env.BIZPILOT_QA_SCREENSHOTS&&(width===1440||width===390))await page.screenshot({path:'/tmp/bizpilot-landing-'+width+'.png',fullPage:true});
  await page.locator('#guestLanguage').selectOption('es');
  assert.equal(await page.locator('#how-it-works h2').innerText(),'Cómo funciona BizPilot');
  await page.locator('#guestLanguage').selectOption('hi');
  assert.equal(await page.locator('#how-it-works h2').innerText(),'BizPilot कैसे काम करता है');
  await fits();
  await page.locator('#guestLanguage').selectOption('en');
  await page.locator('#guestName').fill('Synthetic QA Shop');
  await page.locator('#guestIndustry').selectOption('Retail');
  await page.locator('#guestSize').selectOption('Small');
  await page.locator('#guestModel').selectOption('Product sales');
  await page.locator('#guestCurrency').selectOption('USD');
  await page.locator('#guestProfileSubmit').click();
  await page.locator('#guestDashboard').waitFor();
  await page.locator('#guestRevenue').fill('10000');
  await page.locator('#guestCost').fill('6000');
  await page.locator('#guestExpenses').fill('1500');
  await page.locator('#guestForm button[type=submit]').click();
  assert.match(await page.locator('.guest-summary').innerText(),/2,500\.00/);
  await fits();
  if(process.env.BIZPILOT_QA_SCREENSHOTS&&width===390) await page.screenshot({path:'/tmp/bizpilot-guest-390.png',fullPage:true});
  const download=page.waitForEvent('download');await page.locator('#guestExport').click();assert.ok((await download).suggestedFilename().length);
  await page.locator('.public-nav a[href="/help#getting-started"]').click();
  await page.locator('#getting-started').waitFor();
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),origin+'/help');
  assert.match(await page.locator('#example').innerText(),/illustrative only/);
  await fits();
  assert.deepEqual(errors,[]);
  console.log('Public experience passed at '+width+' px');
  await page.close();
 }
 const sitemap=await worker.fetch(new Request(origin+'/sitemap.xml'),env);
 assert.match(await sitemap.text(),/<loc>https:\/\/business\.example\/help<\/loc>/);
 for(const path of ['/help/','/help.html','/welcome.html']){const r=await worker.fetch(new Request(origin+path),env);assert.equal(r.status,301);}
 const login=await worker.fetch(new Request(origin+'/login'),env);
 assert.match(login.headers.get('x-robots-tag'),/noindex/);
 const guide=await worker.fetch(new Request(origin+'/help',{method:'HEAD'}),env);assert.equal(guide.status,200);assert.equal(await guide.text(),'');
 console.log('Public guide sitemap, canonical, legal privacy boundary and HEAD checks passed.');
}finally{await browser.close();DB.sqlite.close()}
