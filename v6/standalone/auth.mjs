// Portable Worker entry point. Never expose the managed worker directly to public traffic.
import app from '../dist/server/index.js';
const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const hash=async s=>b64(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const cookie=(name,value,age)=>`__Host-bp_${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const read=(r,n)=>{const m=(r.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-bp_'+n+'='));const v=m.length===1?m[0].split('=')[1]:'';return /^[A-Za-z0-9_-]{43}$/.test(v)?v:null};
const headers={'X-Robots-Tag':'noindex, nofollow','Strict-Transport-Security':'max-age=31536000','X-Frame-Options':'DENY','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const respond=(body,status=200,extra={})=>new Response(body,{status,headers:{...headers,...extra}});
const redirect=(location,cookies=[])=>{const h=new Headers({...headers,Location:location});for(const c of cookies)h.append('Set-Cookie',c);return new Response(null,{status:303,headers:h})};
function config(e,u){
 if(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.auth0\.com$/.test(e.AUTH0_DOMAIN||'')||!e.AUTH0_CLIENT_ID||!e.AUTH0_CLIENT_SECRET||!e.PUBLIC_ORIGIN||!e.DB)return null;
 if(e.PUBLIC_ORIGIN!==u.origin||u.protocol!=='https:')return null;
 return {base:'https://'+e.AUTH0_DOMAIN,callback:e.PUBLIC_ORIGIN+'/auth/callback'};
}
function page(ready,notice='',providerBase=''){
 const message=notice||'Choose a sign-in method to access your business workspace.';
 return respond(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in · BizPilot AI</title><link rel="icon" href="/icon.svg?v=2"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/welcome.css"></head>
<body class="welcome-page bp-auth"><main class="bp-auth-shell">
<header class="bp-auth-header"><a class="bp-auth-brand" href="/"><img class="welcome-mark" src="/icon.svg?v=2" alt="" width="40" height="40"><span>BizPilot <b>AI</b></span></a><a href="/help">Help &amp; support</a></header>
<div class="bp-auth-grid">
<section class="bp-auth-story" aria-labelledby="auth-intro"><span class="bp-auth-kicker">THE INTELLIGENT BUSINESS WORKSPACE</span><h1 id="auth-intro">Run your business with confidence.</h1><p>Bring financial performance, inventory and daily operations into one connected workspace.</p>
<ul class="bp-auth-features"><li><span class="bp-auth-feature-icon" aria-hidden="true">01</span><div><strong>Know where you stand</strong><span>Track sales, expenses and cash flow.</span></div></li><li><span class="bp-auth-feature-icon" aria-hidden="true">02</span><div><strong>Plan with better information</strong><span>Review inventory and demand insights.</span></div></li><li><span class="bp-auth-feature-icon" aria-hidden="true">03</span><div><strong>Turn insights into action</strong><span>Follow up on priorities and measure progress.</span></div></li></ul></section>
<section class="bp-auth-card" aria-labelledby="auth-title"><span class="bp-auth-card-label">YOUR PRIVATE WORKSPACE</span><h2 id="auth-title">Sign in to BizPilot AI</h2><p ${notice?'role="alert"':''}>${message}</p>
${ready?'<form method="post" action="/auth/start" class="bp-auth-form"><button type="submit" class="bp-auth-primary" name="mode" value="login"><span aria-hidden="true">✉</span> Continue with email</button><button type="submit" class="bp-auth-secondary" name="mode" value="google"><span class="bp-auth-google" aria-hidden="true">G</span> Continue with Google</button><div class="bp-auth-divider"><span>New to BizPilot?</span></div><button type="submit" class="bp-auth-create" name="mode" value="signup">Create an account <span aria-hidden="true">→</span></button></form><p class="bp-auth-recovery">Forgot your password? Select email sign-in and use the reset option on the next screen.</p>':'<p role="status">Sign-in is temporarily unavailable on this deployment.</p>'}
<div class="bp-auth-card-footer"><span>Secure sign-in via Auth0</span><a href="/">Explore as a guest</a></div></section>
</div><footer class="bp-auth-footer"><span>BizPilot AI · Built by Rahul Kumar</span><a href="/help">Account help</a></footer></main></body></html>`,ready?200:503,{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'same-origin','Content-Security-Policy':headers['Content-Security-Policy'].replace("form-action 'self'","form-action 'self'"+(providerBase?' '+providerBase:''))})
}
async function session(r,e){
 const v=read(r,'session');if(!v||!e.DB)return null;
 return e.DB.prepare('SELECT subject FROM bp_auth_sessions WHERE token_hash=? AND expires>?').bind(await hash(v),Date.now()).first();
}
class AuthFailure extends Error{constructor(stage,status=0){super('Authentication stage failed');this.stage=stage;this.status=status;}}
async function provider(c,path,options){
 const stage=path==='/oauth/token'?'token_exchange':path==='/userinfo'?'userinfo':'signing_keys';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{const r=await fetch(c.base+path,{...options,redirect:'manual',signal:controller.signal});if(!r.ok)throw new AuthFailure(stage,r.status);return await r.json()}
 catch(error){if(error instanceof AuthFailure)throw error;throw new AuthFailure(stage)}
 finally{clearTimeout(timer)}
}
// Restrict JWT algorithms and validate all authentication claims before accepting identity.
const unpack=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function validateIdentity(c,e,token,nonce){
 if(typeof token!=='string'||token.length>16000)throw Error('Invalid identity token');
 const parts=token.split('.');if(parts.length!==3||parts.some(x=>! /^[A-Za-z0-9_-]+$/.test(x)))throw Error('Invalid identity token');
 const [h,p,s]=parts,header=JSON.parse(new TextDecoder().decode(unpack(h))),claims=JSON.parse(new TextDecoder().decode(unpack(p)));
 if(header.alg!=='RS256'||typeof header.kid!=='string'||header.kid.length>128)throw Error('Invalid signing key');
 const jwks=await provider(c,'/.well-known/jwks.json',{}),matches=(jwks.keys||[]).filter(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.use||k.use==='sig')&&(!k.alg||k.alg==='RS256'));
 if(matches.length!==1)throw Error('Unknown signing key');
 const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unpack(s),enc.encode(h+'.'+p)))throw Error('Invalid signature');
 const now=Math.floor(Date.now()/1000),aud=Array.isArray(claims.aud)?claims.aud:[claims.aud];
 if(claims.iss!==c.base+'/'||!aud.includes(e.AUTH0_CLIENT_ID)||(aud.length>1&&claims.azp!==e.AUTH0_CLIENT_ID)||(claims.azp&&claims.azp!==e.AUTH0_CLIENT_ID)||!Number.isInteger(claims.exp)||claims.exp<=now||!Number.isInteger(claims.iat)||claims.iat>now+60||claims.iat<now-600||claims.nonce!==nonce||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>255)throw Error('Invalid identity claims');
 return claims;
}
async function authStartAllowed(r,e){
 const now=Date.now(),window=Math.floor(now/60000);
 // On the documented Cloudflare Worker deployment this header is edge supplied.
 // Missing addresses share a conservative bucket; no raw IP is stored.
 const address=(r.headers.get('cf-connecting-ip')||'unknown').slice(0,128);
 const key=await hash('auth-start:'+address+':'+window);
 await e.DB.prepare('DELETE FROM bp_auth_rate WHERE window<?').bind(window-2).run();
 const result=await e.DB.prepare('INSERT INTO bp_auth_rate(bucket,window,attempts) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 WHERE attempts<12').bind(key,window).run();
 return result.meta.changes===1;
}
async function boundedForm(r){
 const reader=r.body?.getReader();if(!reader)return null;
 let total=0,raw='';const decoder=new TextDecoder();
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2048){await reader.cancel();return null}raw+=decoder.decode(value,{stream:true})}return raw+decoder.decode()}finally{reader.releaseLock()}
}
async function handler(r,e){
 const u=new URL(r.url),p=u.pathname,c=config(e,u),method=r.method;
 // Index the public landing page and standalone user guide, never authentication or tenant content.
 if((p==='/robots.txt'||p==='/sitemap.xml')&&method==='GET'){
  if(u.protocol!=='https:'||u.origin!==e.PUBLIC_ORIGIN)return respond('Not found',404);
  const robots=p==='/robots.txt';
  const content=robots?'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /auth/\nDisallow: /login\nSitemap: '+u.origin+'/sitemap.xml\n':'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+u.origin+'/</loc></url><url><loc>'+u.origin+'/help</loc></url></urlset>';
  const out=new Headers(headers);out.delete('X-Robots-Tag');out.set('Content-Type',robots?'text/plain; charset=utf-8':'application/xml; charset=utf-8');out.set('Cache-Control','public, max-age=3600');return new Response(content,{headers:out});
 }

 // Help is public and must not depend on a session or an identity provider.
 if(p==='/welcome.html'&&u.protocol==='https:'&&u.origin===e.PUBLIC_ORIGIN&&['GET','HEAD'].includes(method))return Response.redirect(u.origin+'/',301);
 if(['/help','/help/','/help.html'].includes(p)){
  if(!['GET','HEAD'].includes(method))return respond('Method not allowed',405,{'Allow':'GET, HEAD'});
  if(p!=='/help'&&u.protocol==='https:'&&u.origin===e.PUBLIC_ORIGIN)return Response.redirect(u.origin+'/help',301);
  const response=await app.fetch(new Request(u.origin+'/help',{method}),e);
  if(!response.ok||u.origin!==e.PUBLIC_ORIGIN||u.protocol!=='https:')return response;
  const out=new Headers(response.headers);out.delete('X-Robots-Tag');out.set('Cache-Control','no-cache');
  const canonical='<link rel="canonical" href="'+u.origin+'/help"><meta name="robots" content="index, follow"><meta property="og:url" content="'+u.origin+'/help"><meta property="og:title" content="How to use BizPilot AI | Business workspace user guide"><meta property="og:type" content="article">';
  return new Response(method==='HEAD'?null:(await response.text()).replace('</head>',canonical+'</head>'),{status:response.status,headers:out});
 }
 if(p==='/login'||p==='/auth')return method==='GET'?page(!!c,'',c?.base):respond('Method not allowed',405);
 if(p==='/auth/start'){
  if(method!=='POST'||r.headers.get('Origin')!==u.origin)return respond('Forbidden',403);
  if(!c)return page(false);
  if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(r.headers.get('content-type')||'')||Number(r.headers.get('content-length'))>2048)return respond('Invalid request',400);
  const raw=await boundedForm(r);if(raw===null)return respond('Invalid request',400);const mode=new URLSearchParams(raw).get('mode');if(!['login','google','signup'].includes(mode))return respond('Invalid mode',400);
  if(!await authStartAllowed(r,e))return respond('Too many sign-in attempts. Try again in a minute.',429,{'Retry-After':'60'});
  const state=random(),verifier=random();await e.DB.prepare('DELETE FROM bp_auth_states WHERE expires<=?').bind(Date.now()).run();
  const created=await e.DB.prepare('INSERT INTO bp_auth_states(state_hash,verifier,expires) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM bp_auth_states)<10000').bind(await hash(state),verifier,Date.now()+600000).run();if(created.meta.changes!==1)return respond('Try again later',429);
  const a=new URL(c.base+'/authorize');a.search=new URLSearchParams({response_type:'code',client_id:e.AUTH0_CLIENT_ID,redirect_uri:c.callback,scope:'openid email profile',state,code_challenge:await hash(verifier),nonce:await hash('nonce:'+verifier),code_challenge_method:'S256',prompt:'login'});
  if(mode==='google')a.searchParams.set('connection','google-oauth2');if(mode==='signup')a.searchParams.set('screen_hint','signup');
  // Browser form navigation gets a same-origin handoff document, avoiding
  // form-action restrictions on cross-origin redirect chains. The provider
  // URL is assembled exclusively from validated configuration and parameters.
  if((r.headers.get('Accept')||'').includes('text/html')){
   const target=a.href.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
   return respond('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url='+target+'"><title>Connecting to secure sign-in</title><link rel="stylesheet" href="/welcome.css"><body class="welcome-page"><main class="welcome-main"><h1>Connecting to secure sign-in…</h1><p>If you are not redirected, <a href="'+target+'">continue to sign in</a>.</p></main></body></html>',200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':cookie('state',state,600)});
  }
  return redirect(a.href,[cookie('state',state,600)]);
 }
 if(p==='/auth/callback'){
  if(method!=='GET'||!c)return respond('Unavailable',503);
  const state=read(r,'state'),code=u.searchParams.get('code');if(!state||state!==u.searchParams.get('state')||!code||code.length>4096)return respond('Invalid login response. Start again.',400);
  const k=await hash(state),row=await e.DB.prepare('SELECT verifier FROM bp_auth_states WHERE state_hash=? AND expires>?').bind(k,Date.now()).first();
  if(!row)return respond('Login expired. Start again.',400);
  const consumed=await e.DB.prepare('DELETE FROM bp_auth_states WHERE state_hash=?').bind(k).run();if(consumed.meta.changes!==1)return respond('Login already used.',400);
  const tokens=await provider(c,'/oauth/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grant_type:'authorization_code',client_id:e.AUTH0_CLIENT_ID,client_secret:e.AUTH0_CLIENT_SECRET,redirect_uri:c.callback,code,code_verifier:row.verifier})});
  if(typeof tokens.access_token!=='string')throw new AuthFailure('token_response');
  let claims;try{claims=await validateIdentity(c,e,tokens.id_token,await hash('nonce:'+row.verifier))}catch(error){if(error instanceof AuthFailure)throw error;throw new AuthFailure('identity_validation')}
  const user=await provider(c,'/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token}});if(user.sub!==claims.sub)throw new AuthFailure('subject_mismatch');
  if(user.email_verified!==true||typeof user.sub!=='string'||!user.sub||user.sub.length>255)return page(true,'Verify your email with the identity provider, then sign in again.',c.base);
  const token=random(),previous=read(r,'session');if(previous)await e.DB.prepare('DELETE FROM bp_auth_sessions WHERE token_hash=?').bind(await hash(previous)).run();
  await e.DB.prepare('DELETE FROM bp_auth_sessions WHERE expires<=?').bind(Date.now()).run();
  await e.DB.prepare('INSERT INTO bp_auth_sessions(token_hash,subject,expires) VALUES(?,?,?)').bind(await hash(token),'auth0:'+e.AUTH0_DOMAIN+':'+user.sub,Date.now()+28800000).run();
  return redirect('/',[cookie('state','',0),cookie('session',token,28800)]);
 }
 if(p==='/auth/logout'){
  if(method!=='POST'||r.headers.get('Origin')!==u.origin)return respond('Forbidden',403);
  const v=read(r,'session');if(v&&e.DB)await e.DB.prepare('DELETE FROM bp_auth_sessions WHERE token_hash=?').bind(await hash(v)).run();
  return redirect('/login',[cookie('session','',0)]);
 }
 // Public onboarding can run without provider credentials, but private APIs fail closed.
 const guestPage=async()=>{const response=await app.fetch(new Request(u.origin+'/',{headers:new Headers()}),e);const html=await response.text();const out=new Headers(response.headers);out.set('Cache-Control','no-store');out.delete('X-Robots-Tag');const schema=JSON.stringify({"@context":"https://schema.org","@type":"WebSite",name:"BizPilot AI",alternateName:"BizPilot AI by Rahul Kumar",url:u.origin+"/",description:"BizPilot AI by Rahul Kumar helps business owners track sales, inventory, invoices and cash flow, review AI-assisted insights, and measure improvements using actual records.",creator:{"@type":"Person","name":"Rahul Kumar","url":"https://krahul70248.github.io/"}}).replace(/</g,"\\u003c");const seo='<meta name="description" content="BizPilot AI by Rahul Kumar helps business owners track sales, inventory, invoices and cash flow, review AI-assisted insights, and measure improvements using actual records."><link rel="canonical" href="'+u.origin+'/"><meta property="og:title" content="BizPilot AI | Business Management, Cash Flow &amp; Inventory"><meta property="og:description" content="BizPilot AI by Rahul Kumar helps business owners track sales, inventory, invoices and cash flow, review AI-assisted insights, and measure improvements using actual records."><meta property="og:type" content="website"><meta property="og:site_name" content="BizPilot AI"><meta property="og:url" content="'+u.origin+'/"><meta name="robots" content="index, follow, max-image-preview:large"><meta name="twitter:card" content="summary"><script type="application/ld+json">'+schema+'</script>';return new Response(html.replace(/<meta\b[^>]*name=["\']description["\'][^>]*>/gi,"").replace(/<title>[\s\S]*?<\/title>/i,'<title>BizPilot AI | Business Management, Cash Flow &amp; Inventory</title>').replaceAll('/signin-with-chatgpt?return_to=/','/login').replaceAll(' (ChatGPT sign-in)','').replace('</head>',seo+(u.origin==='https://bizpilot-ai.krahul70248.workers.dev'?'<meta name="google-site-verification" content="zmYGb-EVMWuq_SEMyDnDdlS8pCMMLn_ManvoIFDfUzw">':'')+'</head>'),{status:response.status,headers:out})};
 if(!c){if(e.DB&&e.PUBLIC_ORIGIN===u.origin&&method==='GET'&&['/','/index.html'].includes(p))return guestPage();return p.startsWith('/api/')?respond('Independent authentication is not configured',503):p==='/'?page(false):(['/style.css','/welcome.css','/icon.svg','/guest.js'].includes(p)&&method==='GET'?app.fetch(new Request(r,{headers:new Headers()}),e):respond('Unavailable',503));}
 const identity=await session(r,e),h=new Headers(r.headers);for(const name of [...h.keys()])if(name.startsWith('oai-authenticated-'))h.delete(name);
 if(identity)h.set('oai-authenticated-user-id',identity.subject);
 if(!identity&&(p==='/'||p==='/index.html'))return guestPage();
 const response=await app.fetch(new Request(r,{headers:h}),e);
 if(identity&&(p==='/'||p==='/index.html')&&response.ok){const html=await response.text();const out=new Headers(response.headers);out.set('Cache-Control','no-store');out.set('Referrer-Policy','same-origin');out.set('X-Robots-Tag','noindex, nofollow');return new Response(html.replace('</footer>','<form method="post" action="/auth/logout" style="display:inline-flex;align-items:center;margin:8px 32px 8px 0"><button type="submit" class="outline" style="display:inline-flex;align-items:center;gap:6px"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17l5-5-5-5M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/></svg>Sign out</button></form></footer>'),{status:response.status,headers:out})}
 return response;
}
export default {async fetch(r,e){try{
 const response=await handler(r,e),out=new Headers(response.headers),url=new URL(r.url);
 if(url.protocol==='https:')out.set('Strict-Transport-Security','max-age=31536000');
 out.set('X-Content-Type-Options','nosniff');out.set('X-Frame-Options','DENY');
 const csp=out.get('Content-Security-Policy');
 if(csp&&!/(?:^|;)\s*frame-ancestors\s/i.test(csp))out.set('Content-Security-Policy',csp+"; frame-ancestors 'none'");
 if(url.pathname.startsWith('/api/')){out.set('X-Robots-Tag','noindex, nofollow');out.set('Cache-Control','no-store');}
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
 }catch(error){const stage=error instanceof AuthFailure?error.stage:'internal';const status=error instanceof AuthFailure?error.status:0;console.warn('BizPilot authentication failure',stage,status);return respond('Authentication service unavailable. Please try again. Reference: '+stage+(status?'-'+status:''),503)}},scheduled:app.scheduled};
