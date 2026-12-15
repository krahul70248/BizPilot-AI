import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localDatabase} from '../scripts/sqlite-adapter.mjs';
import worker from '../standalone/auth.mjs';
const DB=localDatabase();DB.sqlite.exec(readFileSync(new URL('../standalone/schema.sql',import.meta.url),'utf8'));
const origin='https://business.example',env={DB,AUTH0_DOMAIN:'example.auth0.com',AUTH0_CLIENT_ID:'test',AUTH0_CLIENT_SECRET:'test-secret',PUBLIC_ORIGIN:origin};
const call=(path,options={},e=env)=>worker.fetch(new Request(origin+path,options),e);
assert.equal((await call('/',{},{})).status,503);
const guest=await call('/',{},{DB,PUBLIC_ORIGIN:origin});assert.equal(guest.status,200);const guestHtml=await guest.text();assert.match(guestHtml,/guestProfile/);assert.doesNotMatch(guestHtml,/ChatGPT|signin-with-chatgpt/);assert.match(guestHtml,/href="\/login"/);assert.equal((await call('/api/businesses',{},{DB,PUBLIC_ORIGIN:origin})).status,503);
assert.match(guestHtml,/rel="canonical" href="https:\/\/business.example\/"/);assert.equal(guest.headers.get('x-robots-tag'),null);
assert.match(guestHtml,/href="\/help"/);
assert.match(guestHtml,/<script type="application\/ld\+json">.*"@type":"WebSite"/);
assert.match(guestHtml,/How BizPilot works/);assert.equal((guestHtml.match(/<meta\b[^>]*name="description"/gi)||[]).length,1);assert.match(guestHtml,/<title>BizPilot AI \| Business Management/);assert.match(guestHtml,/"creator":\{"@type":"Person","name":"Rahul Kumar"/);
const publicGuide=await call('/help');assert.equal(publicGuide.headers.get('x-robots-tag'),null);
const guideHtml=await publicGuide.text();assert.match(guideHtml,/rel="canonical" href="https:\/\/business.example\/help"/);
assert.match(guideHtml,/Worked example \(illustrative only\)/);
for(const [path,target] of [['/help/','/help'],['/help.html','/help'],['/welcome.html','/']]){const r=await call(path);assert.equal(r.status,301);assert.equal(r.headers.get('location'),origin+target);}
const publicSitemap=await call('/sitemap.xml');assert.match(await publicSitemap.text(),/<loc>https:\/\/business.example\/help<\/loc>/);

assert.equal(guest.headers.get("x-frame-options"),"DENY");assert.equal(guest.headers.get("x-content-type-options"),"nosniff");assert.equal(guest.headers.get("strict-transport-security"),"max-age=31536000");assert.match(guest.headers.get("content-security-policy"),/frame-ancestors 'none'/);
const privateApi=await call("/api/businesses");assert.equal(privateApi.headers.get("cache-control"),"no-store");assert.equal(privateApi.headers.get("x-robots-tag"),"noindex, nofollow");
for(const settings of [env,{DB,PUBLIC_ORIGIN:origin}]){
 const help=await call('/help',{},settings);
 assert.equal(help.status,200);assert.match(help.headers.get('content-type'),/text\/html/);
 assert.equal(help.headers.get('set-cookie'),null);
 const html=await help.text();assert.match(html,/Help &amp; support/);assert.match(html,/href="\/login"/);
 const head=await call('/help',{method:'HEAD'},settings);assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.equal((await call('/help',{method:'POST'},settings)).status,405);
}
const robots=await call('/robots.txt');assert.equal(robots.status,200);assert.match(await robots.text(),/Disallow: \/api\//);assert.equal(robots.headers.get('x-robots-tag'),null);
const sitemap=await call('/sitemap.xml');assert.match(await sitemap.text(),/<loc>https:\/\/business.example\/<\/loc>/);assert.equal((await call('/login')).headers.get('x-robots-tag'),'noindex, nofollow');
assert.equal((await call('/api/businesses',{headers:{'oai-authenticated-user-id':'forged'}})).status,401);
assert.equal((await call('/auth/start',{method:'POST',body:new URLSearchParams({mode:'google'})})).status,403);
const loginPage=await call('/login');const loginHtml=await loginPage.text();assert.match(loginHtml,/Sign in to BizPilot AI/);assert.match(loginHtml,/Secure sign-in via Auth0/);assert.match(loginHtml,/action="\/auth\/start"/);assert.doesNotMatch(loginHtml,/No ChatGPT account required|Less guessing/);assert.match(loginHtml,/<img class="welcome-mark" src="\/icon\.svg\?v=2"/);assert.match(loginHtml,/rel="icon" href="\/icon\.svg\?v=2"/);assert.doesNotMatch(loginHtml,/<span class="welcome-mark">B<\/span>/);for(const mode of ['login','google','signup'])assert.ok(loginHtml.includes('value="'+mode+'"'));assert.match(loginPage.headers.get('content-security-policy'),/img-src 'self'/);assert.equal(loginPage.headers.get('cache-control'),'no-store');assert.equal(loginPage.headers.get('referrer-policy'),'same-origin');assert.match(loginPage.headers.get('content-security-policy'),/form-action 'self' https:\/\/example\.auth0\.com/);assert.equal((await call('/auth/start',{method:'POST',headers:{Origin:'null'},body:new URLSearchParams({mode:'google'})})).status,403);assert.equal((await call('/auth/start',{method:'POST',headers:{Origin:'https://attacker.example'},body:new URLSearchParams({mode:'google'})})).status,403);
const browserStart=await call('/auth/start',{method:'POST',headers:{Origin:origin,Accept:'text/html','cf-connecting-ip':'192.0.2.55'},body:new URLSearchParams({mode:'google'})});assert.equal(browserStart.status,200);assert.match(browserStart.headers.get('set-cookie'),/HttpOnly/);const handoff=await browserStart.text();assert.match(handoff,/meta http-equiv="refresh"/);assert.match(handoff,/https:\/\/example\.auth0\.com\/authorize\?/);assert.match(handoff,/connection=google-oauth2/);
let verified=true,subject='google-oauth2|alpha',verifier,tokenFault='';
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'test-key',alg:'RS256',use:'sig'};
const digest=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('base64url');
async function signedToken(){
 const now=Math.floor(Date.now()/1000),claims={iss:'https://example.auth0.com/',aud:'test',iat:now,exp:now+300,nonce:await digest('nonce:'+verifier),sub:subject};
 if(tokenFault==='audience')claims.aud='other';if(tokenFault==='nonce')claims.nonce='wrong';if(tokenFault==='expiry')claims.exp=now-1;if(tokenFault==='issuer')claims.iss='https://wrong.example/';
 const h=Buffer.from(JSON.stringify({alg:'RS256',kid:'test-key'})).toString('base64url'),p=Buffer.from(JSON.stringify(claims)).toString('base64url'),data=h+'.'+p;
 const sig=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(data))).toString('base64url');
 return data+'.'+(tokenFault==='signature'? 'AAAA':sig);
}
globalThis.fetch=async(url,opt)=>{
 assert.equal(opt.redirect,"manual");
 if(url.endsWith('/oauth/token')){if(tokenFault==='redirect')return new Response(null,{status:302,headers:{Location:'https://attacker.example/'}});verifier=JSON.parse(opt.body).code_verifier;assert.equal(JSON.parse(opt.body).client_secret,'test-secret');return Response.json({access_token:'mock',id_token:await signedToken()});}
 if(url.endsWith('/.well-known/jwks.json'))return Response.json({keys:[jwk]});
 assert.ok(url.endsWith('/userinfo'));return Response.json({sub:subject,email_verified:verified});
};
async function start(mode='google'){
 const r=await call('/auth/start',{method:'POST',headers:{Origin:origin},body:new URLSearchParams({mode})});
 assert.equal(r.status,303);const url=new URL(r.headers.get('location'));assert.equal(url.searchParams.get('code_challenge_method'),'S256');if(mode==='google')assert.equal(url.searchParams.get('connection'),'google-oauth2');if(mode==='signup')assert.equal(url.searchParams.get('screen_hint'),'signup');
 const state=url.searchParams.get('state');return {state,challenge:url.searchParams.get('code_challenge'),cookie:r.headers.get('set-cookie').split(';')[0]};
}
async function finish(v){return call('/auth/callback?code=mock&state='+v.state,{headers:{cookie:v.cookie}})}
let s=await start();assert.equal((await call('/auth/callback?code=mock&state='+s.state)).status,400);
const login=await finish(s);assert.equal(login.status,303);assert.equal(Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))).toString('base64url'),s.challenge);
assert.equal((await finish(s)).status,400);
const session=login.headers.getSetCookie().find(x=>x.startsWith('__Host-bp_session=')).split(';')[0];
const request=(path,method='GET',data,token=session)=>call(path,{method,headers:{cookie:token,Origin:origin,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
assert.equal((await request('/')).headers.get('x-robots-tag'),'noindex, nofollow');
const signedDashboard=await (await request('/')).text();
const workspaceHeader=signedDashboard.match(/<header>[\s\S]*?<\/header>/)?.[0];
assert.ok(workspaceHeader);assert.doesNotMatch(workspaceHeader,/data-view="commerce"|auth\/logout/);
assert.match(signedDashboard,/data-view="commerce"/);assert.match(signedDashboard,/id="workspaceToolSearch"/);assert.match(signedDashboard,/src="\/workspace-ui.js"/);
const ui=await call('/workspace-ui.js');assert.equal(ui.status,200);assert.match(ui.headers.get('content-type'),/text\/javascript/);assert.match(await ui.text(),/Presentation-only navigation search/);
assert.match(signedDashboard,/href="\/help"/);
assert.match(signedDashboard,/<footer>[\s\S]*?<form method="post" action="\/auth\/logout"[\s\S]*?<\/form><\/footer>/);
assert.doesNotMatch(signedDashboard,/action="\/auth\/logout" style="position:fixed/);
console.log('PASS: payment navigation stays available; sign-out stays in footer, separate from floating assistant');
assert.equal((await request('/api/businesses')).status,200);
assert.equal((await request('/api/businesses','POST',{name:'Alpha business',industry:'Services',size:'Small'})).status,200);
subject='auth0|beta';s=await start('signup');const beta=(await finish(s)).headers.getSetCookie().find(x=>x.startsWith('__Host-bp_session=')).split(';')[0];
assert.equal((await (await request('/api/businesses','GET',undefined,beta)).json()).businesses.length,1);
for(const fault of ['audience','nonce','expiry','issuer','signature']){tokenFault=fault;s=await start();const bad=await finish(s);assert.equal(bad.status,503);assert.equal(bad.headers.getSetCookie().length,0)}tokenFault='';
verified=false;s=await start();assert.equal((await finish(s)).headers.getSetCookie().length,0);
assert.equal((await call('/auth/logout',{method:'POST',headers:{cookie:session,Origin:origin}})).status,303);
assert.equal((await request('/api/businesses')).status,401);
DB.sqlite.prepare('UPDATE bp_auth_sessions SET expires=0').run();
assert.equal((await request('/api/businesses','GET',undefined,beta)).status,401);
console.log('Standalone auth: mocked provider exchange, PKCE, CSRF, replay, email verification, owner isolation, logout, expiry and forged platform header, signed ID token, invalid audience/nonce/expiry/issuer/signature passed.');

// Ensure streaming forms are byte bounded and independent sign-in attempts are throttled.
const huge=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('mode=google&padding='+'a'.repeat(3000)));c.close()}});
assert.equal((await call('/auth/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:huge,duplex:'half'})).status,400);
for(let i=0;i<12;i++)assert.equal((await call('/auth/start',{method:'POST',headers:{Origin:origin,'cf-connecting-ip':'192.0.2.42'},body:new URLSearchParams({mode:'google'})})).status,303);
tokenFault='redirect';const rejectedRedirect=await finish(await start());assert.equal(rejectedRedirect.status,503);assert.match(await rejectedRedirect.text(),/token_exchange-302/);tokenFault='';
const limited=await call('/auth/start',{method:'POST',headers:{Origin:origin,'cf-connecting-ip':'192.0.2.42'},body:new URLSearchParams({mode:'google'})});assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'60');
console.log('Standalone auth: streaming request body limits and persistent sign-in throttling passed.');
