// Real browser checks against the isolated local development server, never production.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import authWorker from '../standalone/auth.mjs';
const origin='http://127.0.0.1:8787';
const child=spawn(process.execPath,['scripts/local.mjs','--port','8787'],{stdio:'inherit',env:{...process.env,GEMINI_API_KEY:'',RAZORPAY_KEY_ID:'',RAZORPAY_KEY_SECRET:''}});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let browser;
try{
 for(let attempt=0;attempt<50;attempt++){try{if((await fetch(origin)).ok)break}catch{}if(attempt===49)throw Error('Local server unavailable');await pause(200)}
 browser=await chromium.launch({headless:true,...(process.env.BIZPILOT_CHROMIUM?{executablePath:process.env.BIZPILOT_CHROMIUM}: {})});
 const widths=[320,360,390,768,1024,1366], failures=[], report=[];
 const openWorkspace=async(page)=>{
   await page.goto(origin+'/');
   await page.locator('#heading').waitFor();
   await page.locator('#skipSetup').waitFor({state:'visible',timeout:10000});
   await page.locator('#skipSetup').click();
   await page.locator('#onboarding').waitFor({state:'hidden'});
 };
 const go=async(page,view)=>{const b=page.locator('nav button[data-view="'+view+'"],aside button[data-view="'+view+'"]').first();if(!await b.isVisible()){const toggle=page.locator('#navMode');if(await toggle.isVisible())await toggle.click()}await b.click({timeout:4000});await page.locator('#page').waitFor({state:'visible'});};
 for(const width of widths){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await openWorkspace(page);
  // Navigation search does not expose hidden compact-menu destinations or change business data.
  const search=page.locator('#workspaceToolSearch');
  await search.fill('a-100%-nonexistent-tool');
  await page.locator('#workspaceToolStatus').waitFor({state:'visible'});
  assert.match(await page.locator('#workspaceToolStatus').innerText(),/No matching visible tools/);
  assert.equal(await page.locator('#workspaceNavigation button:visible').count(),0);
  await search.press('Escape');
  await page.locator('#workspaceToolStatus').waitFor({state:'hidden'});
  await search.fill('scenario');
  const scenario=page.locator('#workspaceNavigation button[data-view="simulator"]');
  assert.ok(await scenario.isVisible());
  assert.equal(await page.locator('#workspaceNavigation button:visible').count(),1);
  await search.press('Enter');
  await page.waitForFunction(()=>document.activeElement?.dataset.view==='simulator');
  await scenario.click();
  await page.locator('#sc62_0').waitFor();
  await page.waitForFunction(()=>document.querySelector('nav button[data-view="simulator"]')?.getAttribute('aria-current')==='page');
  assert.equal(await search.inputValue(),'');
  await go(page,'overview');
  // Verify the actual vector logo is loaded, sized and unclipped at every supported viewport.
  const logo=page.locator('img.logo');
  await logo.waitFor({state:'visible'});
  const checkLogo=async(dark)=>{
    await logo.evaluate(e=>e.decode());
    const a=await logo.evaluate(e=>{const r=e.getBoundingClientRect();return {loaded:e.complete&&e.naturalWidth>0,w:r.width,h:r.height,x:r.x,right:r.right,viewport:innerWidth,dark:document.documentElement.classList.contains('dark')}});
    assert.equal(a.dark,dark);assert.ok(a.loaded&&a.w>=32&&a.h>=32&&a.x>=0&&a.right<=a.viewport+1,JSON.stringify(a));
    assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),'/icon.svg?v=2');
  };
  await checkLogo(false);await page.locator('#themeToggle').click();await checkLogo(true);await page.locator('#themeToggle').click();
  await page.locator('.premium-overview').waitFor();
  assert.equal(await page.locator('.premium-kpi').count(),4);
  await page.emulateMedia({colorScheme:'dark'});
  await checkLogo(false); // explicit user choice takes precedence
  await page.locator('#themeSystem').click();await checkLogo(true);
  await page.emulateMedia({colorScheme:'light'});await page.waitForFunction(()=>!document.documentElement.classList.contains('dark'));
  await checkLogo(false);
  await page.locator('.premium-period button[data-period15="7"]').click();
  await page.waitForFunction(()=>document.querySelector('.premium-period button[data-period15="7"]')?.getAttribute('aria-pressed')==='true');
  await page.locator('.premium-period button[data-period15="30"]').click();
  await page.waitForFunction(()=>document.querySelector('.premium-period button[data-period15="30"]')?.getAttribute('aria-pressed')==='true');
  await page.locator('.premium-overview button[data-view="simulator"]').click();
  await page.locator('#sc62_0').waitFor();
  await go(page,'overview');
  console.log('Logo passed in light and dark mode:',width);
  const views=await page.locator('nav button[data-view],aside button[data-view]').evaluateAll(es=>es.map(e=>e.dataset.view));
  if(views.length!==27)failures.push({width,issue:'Expected 27 navigation destinations',actual:views.length});
  let count=0;
  for(const view of views){
   try{
    await go(page,view);
    const metrics=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('#page button')].filter(e=>e.getClientRects().length).length,content:document.querySelector('#page')?.textContent?.trim().length||0,offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+3&&!e.closest('.tablewrap')&&getComputedStyle(e).position!=='fixed'}).slice(0,6).map(e=>e.tagName+'.'+(typeof e.className==='string'?e.className:''))}));
    count+=metrics.buttons;if(!metrics.content||metrics.scroll>metrics.viewport+1)failures.push({width,view,...metrics});
   }catch(e){failures.push({width,view,error:e.message.slice(0,250)})}
  }
  await go(page,'analytics');
  await page.locator('#customerCohorts').waitFor({state:'visible',timeout:10000});
  assert.match(await page.locator('#customerCohorts').innerText(),/Not seen again does not mean lost or churned/);
  const cohortWidth=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));
  if(cohortWidth.scroll>cohortWidth.width+1)failures.push({width,view:'customer cohorts',...cohortWidth});
  // Test mobile interaction with a non-persisting calculation and the assistant panel.
  await go(page,'simulator');for(const [i,v] of ['100','200','120','3000','10','0'].entries())await page.locator('#sc62_'+i).fill(v);
  await page.getByRole('button',{name:'Run scenario'}).click();
  assert.match(await page.locator('#page').innerText(),/5,800/);
  await go(page,'overview');await page.locator('#copilotToggle').click();assert.equal(await page.locator('#copilotPanel').isVisible(),true);await page.locator('#copilotQuestion').fill('What should I do first?');await page.locator('#copilotPanel').getByRole('button',{name:'Ask',exact:true}).click();await page.locator('#copilotClose').click();
  const guest=await page.goto(origin+'/welcome.html');if(guest?.ok()){const mark=page.locator('img.welcome-mark');await mark.waitFor({state:'visible'});await mark.evaluate(e=>e.decode());assert.ok(await mark.evaluate(e=>e.naturalWidth>0&&e.getBoundingClientRect().width>=32));const g=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));if(g.scroll>g.width+1)failures.push({width,view:'public welcome',...g});}else failures.push({width,view:'public welcome',status:guest?.status()});
  await page.locator('#pilotTopic').selectOption('Accessibility');
  await page.locator('#pilotNote').fill('Synthetic feedback & keyboard navigation');
  await page.getByRole('button',{name:'Prepare feedback draft'}).click();
  assert.match(await page.locator('#pilotDraftText').innerText(),/Synthetic feedback & keyboard navigation/);
  assert.match(await page.locator('#pilotSend').getAttribute('href'),/Synthetic%20feedback%20%26%20keyboard/);
  await page.locator('#pilotNote').fill('');assert.equal(await page.locator('#pilotDraft').isVisible(),false);
  // Compare two equal periods without persisting a guest record.
  await page.locator('#guestName').fill('Comparison test');
  await page.locator('#guestIndustry').selectOption('Retail');
  await page.locator('#guestSize').selectOption('Small');
  await page.locator('#guestModel').selectOption('Product sales');
  await page.locator('#guestCurrency').selectOption('USD');
  await page.locator('#guestLanguage').selectOption('es');
  assert.equal(await page.locator('html').getAttribute('lang'),'es');
  assert.equal(await page.locator('#guestIndustry').inputValue(),'Retail');
  await page.getByRole('button',{name:'Crear mi espacio'}).waitFor();
  await page.locator('#guestLanguage').selectOption('en');
  await page.getByRole('button',{name:'Create my workspace'}).click();
  for(const [id,value] of Object.entries({guestRevenue:'1200',guestCost:'400',guestExpenses:'250',guestPreviousRevenue:'1000',guestPreviousCost:'300',guestPreviousExpenses:'200'}))await page.locator('#'+id).fill(value);
  await page.getByRole('button',{name:'Analyze my business'}).click();
  const result=page.locator('#guestOutput');
  assert.match(await result.innerText(),/Operating result change\s*\+\$50\.00/);
  assert.match(await result.innerText(),/Direct cost change · effect on result\s*-\$100\.00/);
  assert.equal(await page.locator('#guestExport').isEnabled(),true);
  assert.equal(await page.locator('.guest-summary').getAttribute('data-tone'),'profit');
  assert.match(await page.locator('.guest-advice').innerText(),/Direct cost change/);
  const comparisonWidth=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));
  if(comparisonWidth.scroll>comparisonWidth.width+1)failures.push({width,view:'guest comparison',...comparisonWidth});
  for(const [lang,label] of [['es','Cambio en resultado operativo'],['hi','परिचालन परिणाम में बदलाव']]){
   await page.locator('#guestLanguage').selectOption(lang);assert.equal(await page.locator('html').getAttribute('lang'),lang);assert.ok((await result.innerText()).includes(label));assert.equal(await page.locator('#guestRevenue').inputValue(),'1200');assert.equal(await page.locator('#guestExport').isEnabled(),true);
   const metrics=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));if(metrics.scroll>metrics.width+1)failures.push({width,view:'guest '+lang,...metrics});
  }
  await page.locator('#guestLanguage').selectOption('en');
  await page.getByRole('button',{name:'Edit business profile'}).click();
  await page.locator('#guestName').fill('Renamed comparison');
  await page.getByRole('button',{name:'Save profile changes'}).click();
  assert.equal(await page.locator('#guestRevenue').inputValue(),'1200');
  assert.equal(await page.locator('#guestExport').isEnabled(),true);
  await page.getByRole('button',{name:'Edit business profile'}).click();
  await page.locator('#guestCurrency').selectOption('EUR');
  assert.equal(await page.locator('#guestBasisWarning').isVisible(),true);
  assert.equal(await page.locator('#guestResetConsent').getAttribute('required'),'');
  await page.getByRole('button',{name:'Cancel editing'}).click();
  assert.equal(await page.locator('#guestRevenue').inputValue(),'1200');
  assert.match(await page.locator('#guestProfileSummary').innerText(),/USD/);
  await page.locator('#guestPreviousCost').fill('');
  assert.equal(await page.locator('#guestExport').isEnabled(),false);
  await page.getByRole('button',{name:'Analyze my business'}).click();
  assert.match(await result.innerText(),/Enter all three previous-period amounts/);
  await page.getByRole('button',{name:'Edit business profile'}).click();
  await page.locator('#guestCurrency').selectOption('EUR');
  await page.locator('#guestResetConsent').check();
  await page.getByRole('button',{name:'Save profile changes'}).click();
  assert.equal(await page.locator('#guestRevenue').inputValue(),'');
  assert.equal(await page.locator('#guestExport').isEnabled(),false);
  assert.match(await page.locator('#guestProfileSummary').innerText(),/EUR/);
  for(const [id,value] of Object.entries({guestRevenue:'0.3',guestCost:'0.1',guestExpenses:'0.2'}))await page.locator('#'+id).fill(value);
  await page.getByRole('button',{name:'Analyze my business'}).click();
  assert.equal(await page.locator('.guest-summary').getAttribute('data-tone'),'neutral');
  assert.match(await page.locator('.guest-summary').innerText(),/Operating break-even/);
  await page.locator('#guestRevenue').fill('0.301');
  await page.getByRole('button',{name:'Analyze my business'}).click();
  assert.match(await page.locator('#guestOutput').innerText(),/decimal precision/);
  assert.equal(await page.locator('#guestExport').isEnabled(),false);
  // Follow the footer help link instead of assuming the route exists.
  await page.getByRole('link',{name:'Help & support'}).click();
  await page.getByRole('heading',{name:'Help & support',exact:true}).waitFor();
  const helpMetrics=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));
  if(helpMetrics.scroll>helpMetrics.width+1)failures.push({width,view:'help',...helpMetrics});
  assert.equal(await page.getByRole('link',{name:'Open sign-in'}).getAttribute('href'),'/login');
  // Render the actual authentication wrapper with fake configuration; no identity provider calls.
  const authOrigin='https://example.invalid';
  const login=await authWorker.fetch(new Request(authOrigin+'/login'),{PUBLIC_ORIGIN:authOrigin,AUTH0_DOMAIN:'example.auth0.com',AUTH0_CLIENT_ID:'test',AUTH0_CLIENT_SECRET:'test',DB:{}});
  assert.equal(login.status,200);
  await page.route(origin+'/login',async route=>route.fulfill({status:login.status,body:await login.text(),contentType:'text/html; charset=utf-8'}));
  await page.goto(origin+'/login');
  await page.getByRole('heading',{name:'Sign in to BizPilot AI'}).waitFor();
  const loginMetrics=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  if(loginMetrics.scroll>loginMetrics.viewport+1)failures.push({width,view:'sign-in',...loginMetrics});
  for(const method of ['login','google','signup']){
    const action=page.locator('form[action="/auth/start"] button[value="'+method+'"]');
    assert.ok(await action.isVisible()&&await action.isEnabled());
    assert.ok((await action.boundingBox()).height>=44);
  }
  if(errors.length)failures.push({width,pageErrors:errors.slice(0,10)});
  report.push({width,views:views.length,visibleButtons:count});console.log('Viewport result:',JSON.stringify(report.at(-1)), 'failures so far:',JSON.stringify(failures));await page.close();
 }
 // Exercise the actual sales-to-stock workflow on a disposable local database.
 const p=await browser.newPage({viewport:{width:390,height:850}});
 await openWorkspace(p);await go(p,'inventory');
 await p.locator('#stockProduct15').fill('Browser audit product');
 await p.locator('#stockQty15').fill('5');await p.locator('#stockThreshold15').fill('1');
 await p.locator('#stockNote15').fill('Isolated CI opening count');
 const stockResponse=p.waitForResponse(r=>r.url().includes('/api/real/stock')&&r.request().method()==='POST');
 await p.getByRole('button',{name:'Save movement',exact:true}).click();
 assert.ok((await stockResponse).ok(),'Save physical stock');
 await p.getByRole('row').filter({hasText:'Browser audit product'}).first().waitFor();
 await go(p,'sales');await p.locator('#actualOrder15 [name=product]').fill('Browser audit product');
 await p.locator('#actualOrder15 [name=units]').fill('2');await p.locator('#actualOrder15 [name=price]').fill('100');
 await p.locator('#actualOrder15 [name=cost]').fill('60');
 const saleResponse=p.waitForResponse(r=>r.url().includes('/api/real/order')&&r.request().method()==='POST');
 await p.getByRole('button',{name:'Save actual order',exact:true}).click();
 assert.ok((await saleResponse).ok(),'Save actual order');
 await p.getByText('Saved. Actual records updated.',{exact:true}).waitFor();
 await go(p,'inventory');const stockRow=p.getByRole('row').filter({hasText:'Browser audit product'}).first();
 await stockRow.waitFor();assert.equal(await stockRow.locator('td').nth(1).innerText(),'3');
 console.log('Isolated business workflow passed: stock 5, sale 2, remaining 3.');
 // Complete a user-approved action through the very same controls used by owners.
 await go(p,'impact');
 await p.locator('#impactLocal').waitFor({state:'visible'});
 await p.locator('#impactLocal').click();
 await p.locator('[data-impact-draft]').first().waitFor();
 await p.locator('[data-impact-draft]').first().click();
 await p.locator('#impactTitle').fill('CI recorded revenue review');
 await p.locator('#impactOwner').fill('CI owner');
 await p.locator('#impactMetric').selectOption('recordedRevenue');
 await p.locator('#impactTarget').fill('300');
 await p.locator('#impactDirection').selectOption('increase');
 await p.locator('#impactDetail').fill('Synthetic review of a recorded order');
 const created=p.waitForResponse(r=>r.url().includes('/api/impact/tasks')&&r.request().method()==='POST');
 await p.getByRole('button',{name:'Save action',exact:true}).click();
 const createResponse=await created;assert.ok(createResponse.ok());const task=(await createResponse.json()).task;assert.equal(task.baseline,200);
 const action=p.locator('.impact-task').filter({hasText:'CI recorded revenue review'});
 await action.waitFor();
 const started=p.waitForResponse(r=>r.url().includes('/api/impact/tasks')&&r.request().method()==='PUT');
 await action.getByRole('button',{name:'Start',exact:true}).click();assert.ok((await started).ok());
 await action.getByText('In progress',{exact:true}).waitFor();
 await go(p,'sales');await p.locator('#actualOrder15 [name=product]').fill('Browser audit product');
 await p.locator('#actualOrder15 [name=units]').fill('1');await p.locator('#actualOrder15 [name=price]').fill('100');await p.locator('#actualOrder15 [name=cost]').fill('60');
 const secondSale=p.waitForResponse(r=>r.url().includes('/api/real/order')&&r.request().method()==='POST');
 await p.getByRole('button',{name:'Save actual order',exact:true}).click();
 assert.ok((await secondSale).ok(),'Second actual order was recorded');
 await p.getByText('Saved. Actual records updated.',{exact:true}).waitFor();
 // An explicit summary refresh must retain the same scoped success feedback.
 const summaryRefresh=p.waitForResponse(r=>r.url().includes('/api/real/snapshot?')&&r.request().method()==='GET');
 await p.locator('#refreshActual15').click();
 await summaryRefresh;
 await p.getByText('Saved. Actual records updated.',{exact:true}).waitFor();
 await go(p,'impact');await action.getByRole('button',{name:'Complete with evidence',exact:true}).waitFor();
 p.once('dialog',dialog=>dialog.accept('Synthetic fixture: another recorded sale.'));
 const completed=p.waitForResponse(r=>r.url().includes('/api/impact/tasks')&&r.request().method()==='PUT');
 await action.getByRole('button',{name:'Complete with evidence',exact:true}).click();
 const doneResponse=await completed;assert.ok(doneResponse.ok());const done=(await doneResponse.json()).task;
 assert.equal(done.outcome,300);assert.equal(done.targetMet,true);
 await action.getByText('Recorded metric met target',{exact:false}).waitFor();
 console.log('Browser impact workflow passed: 200 baseline, 300 observed revenue, owner evidence and target met.');
 // Continue with actual business-owner form workflows (no external communication).
 await go(p,'businesses');
 await p.locator('#profileName').fill('DEMO Pragati Office & Print');
 const profileSaved=p.waitForResponse(r=>r.url().endsWith('/api/profile')&&r.request().method()==='PUT');
 await p.locator('#profileForm button[type=submit]').click();assert.ok((await profileSaved).ok());
 await p.getByText('Workspace updated.',{exact:true}).waitFor();
 await go(p,'cash');
 await p.locator('#cashTitle').fill('DEMO supplier receipt');
 await p.locator('#cashKind').selectOption('out');
 await p.locator('#cashCategory').selectOption('Supplier');
 await p.locator('#cashAmount').fill('-1');
 assert.equal(await p.locator('#cashAmount').evaluate(e=>e.validity.valid),false);
 await p.locator('#cashAmount').fill('1100');
 const cashSaved=p.waitForResponse(r=>r.url().endsWith('/api/cash')&&r.request().method()==='POST');
 await p.locator('#cashForm button[type=submit]').click();assert.ok((await cashSaved).ok());
 await p.getByRole('row').filter({hasText:'DEMO supplier receipt'}).waitFor();
 await p.getByRole('heading',{name:'Cash pressure watch'}).waitFor();
 assert.match(await p.locator('.cash-watch').innerText(),/Review cash pressure/);
 assert.match(await p.locator('.cash-watch').innerText(),/not a bank balance or runway forecast/);
 const ledgerDownload=p.waitForEvent('download');
 await p.locator('#cashExport').click();assert.match((await ledgerDownload).suggestedFilename(),/\.csv$/);
 // Intentionally delay a read so it completes while the owner is typing.
 const delayedSummary=async route=>{await new Promise(resolve=>setTimeout(resolve,400));await route.continue()};
 await p.route('**/api/enterprise/summary',delayedSummary);
 await go(p,'crm');
 await p.locator('#leadName').fill('DEMO customer Office A');await p.locator('#leadValue').fill('2500');
 await p.locator('#deferredRefresh31').waitFor();
 assert.equal(await p.locator('#leadName').inputValue(),'DEMO customer Office A');
 assert.equal(await p.locator('#leadValue').inputValue(),'2500');
 await p.unroute('**/api/enterprise/summary',delayedSummary);
 const leadSaved=p.waitForResponse(r=>r.url().endsWith('/api/enterprise/leads')&&r.request().method()==='POST');
 await p.locator('#leadForm button[type=submit]').click();assert.ok((await leadSaved).ok());
 const leadRow=p.getByRole('row').filter({hasText:'DEMO customer Office A'});
 await leadRow.waitFor();
 const changed=p.waitForResponse(r=>r.url().endsWith('/api/enterprise/leads')&&r.request().method()==='PUT');
 await leadRow.locator('select').selectOption('Won');assert.ok((await changed).ok());
 await go(p,'billing');
 await p.locator('#billCustomer').fill('DEMO customer Office A');await p.locator('#billDescription').fill('DEMO stationery');
 await p.locator('#billQuantity').fill('5');await p.locator('#billPrice').fill('300');
 const billSaved=p.waitForResponse(r=>r.url().endsWith('/api/enterprise/billing')&&r.request().method()==='POST');
 await p.locator('#billingForm button[type=submit]').click();assert.equal((await (await billSaved).json()).invoice.amount,150000);
 await p.getByRole('row').filter({hasText:'DEMO customer Office A'}).waitFor();
 await p.reload();await p.locator('#heading').waitFor();await go(p,'cash');
 await p.getByRole('row').filter({hasText:'DEMO supplier receipt'}).waitFor();
 await go(p,'crm');await leadRow.waitFor();assert.equal(await leadRow.locator('select').inputValue(),'Won');
 console.log('Browser owner workflow: profile, invalid expense, cash record + CSV, CRM stage, invoice, refresh persistence.');
 // Close the loop: simulate the recorded cash risk, explicitly approve the modeled target, and see it persisted.
 await go(p,'launch');await p.locator('#engineMetric13').waitFor();
 await p.locator('#engineMetric13').selectOption('cash');await p.locator('#enginePercent13').fill('50');
 await p.locator('#engineScenarioForm13 button').click();
 const approve=p.getByRole('button',{name:'Approve modeled target',exact:true});await approve.waitFor();
 p.once('dialog',dialog=>dialog.accept());
 const approvedTarget=p.waitForResponse(r=>r.url().endsWith('/api/intelligence/approve')&&r.request().method()==='POST');
 await approve.click();const targetResponse=await approvedTarget;assert.ok(targetResponse.ok());
 const targetDecision=(await targetResponse.json()).decision;assert.equal(targetDecision.scenario.percent,50);
 await p.locator('#engineMeasure').getByText('Modeled target:',{exact:false}).waitFor();
 console.log('Browser modeled decision target approved and shown in journal.');
 // Synthetic saved orders are local only. Check recorded series, gaps and below-cost action.
 await go(p,'overview');
 const result=await p.evaluate(async()=>{
   const today=new Date().toISOString().slice(0,10);
   const response=await fetch('/api/real/order',{method:'POST',headers:{'Content-Type':'application/json','x-business-id':'default'},body:JSON.stringify({date:today,requestId:crypto.randomUUID(),confirm:true,lines:[{product:'UI audit service',units:1,price:60,cost:80,service:true}]})});
   return {status:response.status,body:await response.json()};
 });
 assert.equal(result.status,200,JSON.stringify(result.body));
 await p.reload();await p.locator('.premium-chart').waitFor({timeout:15000});
 assert.equal(await p.locator('.premium-chart .revenue-series circle').count(),1);
 assert.match(await p.locator('.premium-priorities').innerText(),/Review below-cost sales/);
 assert.match(await p.locator('.premium-chart-card').innerText(),/Gaps are missing data, not zero/);
 await p.locator('#themeToggle').click();await p.reload();await p.locator('.premium-chart').waitFor();
 assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('dark')),true);
 await p.locator('#themeSystem').click();
 console.log('Premium dashboard: recorded points, gap evidence, below-cost alert and persistent theme passed.');
 await p.close();
 console.log('Responsive browser audit:',JSON.stringify({report,failures},null,2));
 assert.equal(failures.length,0,'Responsive/browser failures must be corrected');
}finally{if(browser)await browser.close();child.kill()}

// Exercise the standalone public gateway and user guide at five viewport widths.
await import("./public-experience.mjs");
