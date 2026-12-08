// Commercial pilot: private self-assessment, test-only recurring billing.
// No entitlement changes or live-mode calls are permitted.
const pilotPlans={Professional:49900,Business:149900};
function pilotReady(env,prefix,business){return integrationAllowed(env,prefix,business)&&/^sk_test_/.test(env.BIZPILOT_STRIPE_TEST_SECRET||'')}
async function pilotStripe(env,path,method='GET',params,id){return providerJson('https://api.stripe.com/v1/'+path,{method,headers:{Authorization:'Bearer '+env.BIZPILOT_STRIPE_TEST_SECRET,'Content-Type':'application/x-www-form-urlencoded',...(id?{'Idempotency-Key':id}:{})},...(params?{body:params.toString()}:{})})}
async function pilotApi(path,method,request,env,prefix,business,scope){
 const key=prefix+'pilot_subscription.json',feedbackKey=scope+'pilot_feedback.json',ready=pilotReady(env,prefix,business);
 if(path==='/api/pilot'&&method==='GET')return json({ready,subscription:await readJSON(env,key,null),feedback:await readJSON(env,feedbackKey,[])});
 if(path==='/api/pilot/feedback'&&method==='POST'){
  const b=await body(request);if(!Number.isInteger(b.rating)||b.rating<1||b.rating>5||!['Setup','Daily operations','Payments','AI advisor','Other'].includes(b.area))return fail('Invalid feedback');
  const items=await readJSON(env,feedbackKey,[]);if(items.length>=100)return fail('Feedback limit reached');
  const item={id:crypto.randomUUID(),area:b.area,rating:b.rating,comment:shortText(b.comment,500),createdAt:new Date().toISOString()};items.push(item);await env.BUCKET.put(feedbackKey,JSON.stringify(items));return json({item});
 }
 if(path==='/api/pilot/subscription'&&method==='POST'){
  if(!ready)return fail('Platform sandbox merchant not configured',503);
  const b=await body(request);if(b.confirm!==true||!Object.hasOwn(pilotPlans,b.plan))return fail('Explicit sandbox confirmation and valid plan required');
  const existing=await readJSON(env,key,null);if(existing)return fail('A sandbox checkout already exists; verify it before proceeding',409);
  if(!validRequestId(b.requestId))return fail('Invalid request ID');
  // One sandbox subscription creation per owner, even under concurrent requests.
  const h=await digestText(prefix+'pilot-subscription-v1'),id=h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20,32),amount=pilotPlans[b.plan],fp=await privateFingerprint(env.BIZPILOT_STRIPE_TEST_SECRET,b.plan);
  const prior=await reserveOperation(env,prefix,business,id,'saas-subscription-test',fp);if(prior)return fail('Previous operation exists; review provider dashboard',409);
  try{const origin=new URL(request.url).origin,params=new URLSearchParams({mode:'subscription',success_url:origin+'/?subscription=returned',cancel_url:origin+'/?subscription=cancelled','client_reference_id':id,'line_items[0][quantity]':'1','line_items[0][price_data][currency]':'inr','line_items[0][price_data][unit_amount]':String(amount),'line_items[0][price_data][recurring][interval]':'month','line_items[0][price_data][product_data][name]':'BizPilot '+b.plan+' sandbox'});
   const v=await pilotStripe(env,'checkout/sessions','POST',params,id);
   if(v.livemode!==false||v.mode!=='subscription'||v.amount_total!==amount||v.currency!=='inr'||v.client_reference_id!==id||!/^cs_test_[A-Za-z0-9]+$/.test(v.id)||new URL(v.url).origin!=='https://checkout.stripe.com')throw Error('Unexpected checkout');
   const subscription={sessionId:v.id,requestId:id,plan:b.plan,amount,url:v.url,status:'Sandbox checkout created',verified:false};await finishOperation(env,prefix,business,id,'succeeded',subscription);await env.BUCKET.put(key,JSON.stringify(subscription));return json({subscription});
  }catch{await finishOperation(env,prefix,business,id,'uncertain',{});return fail('Sandbox provider result uncertain; check provider dashboard',502)}
 }
 if(path==='/api/pilot/subscription/verify'&&method==='POST'){
  if(!ready)return fail('Platform sandbox merchant not configured',503);const b=await body(request),s=await readJSON(env,key,null);if(!s||s.sessionId!==b.sessionId)return fail('Checkout not found',404);
  const v=await pilotStripe(env,'checkout/sessions/'+s.sessionId);
  if(v.livemode!==false||v.id!==s.sessionId||v.mode!=='subscription'||v.amount_total!==s.amount||v.currency!=='inr'||v.client_reference_id!==s.requestId)return fail('Checkout verification mismatch',502);
  if(v.status!=='complete'||v.payment_status!=='paid'||!/^sub_[A-Za-z0-9]+$/.test(v.subscription||''))return json({subscription:{...s,status:'Sandbox payment not verified'}});
  const sub=await pilotStripe(env,'subscriptions/'+v.subscription);
  const item=sub.items?.data?.[0]?.price;
  if(sub.livemode!==false||sub.id!==v.subscription||sub.items?.data?.length!==1||item?.unit_amount!==s.amount||item?.currency!=='inr'||item?.recurring?.interval!=='month')return fail('Subscription verification mismatch',502);
  s.status='Sandbox subscription: '+sub.status;s.verified=sub.status==='active';s.subscriptionId=sub.id;await env.BUCKET.put(key,JSON.stringify(s));return json({subscription:s});
 }
}
