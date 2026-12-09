// Autopilot workflow: system executes an internal task only after approval.
const renderBeforeAutopilot28=render;
render=function(){
 renderBeforeAutopilot28();
 // Keep legacy section captions consistent with the current interface release.
 for(const label of document.querySelectorAll('#page .eyebrow'))if(label.textContent.includes('27.1'))label.textContent=label.textContent.replaceAll('27.1','28.0');
 if(view==='launch'&&intelFor12===businessId&&intel12?.snapshot){
  const metric=document.querySelector('.engine-score .card:nth-child(2) .metric');
  if(metric){const indicators=intel12.snapshot.metrics;metric.textContent=indicators.filter(m=>m.coverage>0).length+' / '+indicators.length}
 }

 if(view!=='launch'||intelFor12!==businessId||!intel12?.decisions)return;
 const anchor=$('#engineDetect');if(!anchor)return;
 const decisions=intel12.decisions.filter(d=>d.taskId&&d.status==='Approved');
 const section=document.createElement('section');section.className='card';section.id='autopilot28';
 section.innerHTML='<div class="eyebrow">AUTOPILOT · HUMAN APPROVAL</div><h2>Turn insight into action</h2><p>Approve a recorded risk below to create a private action automatically. Complete the work, then record evidence and the observed outcome. No external payment, purchase or message is sent.</p><p><b>'+decisions.length+'</b> open linked actions</p>'+decisions.map(d=>'<div class="alert"><b>'+esc(d.title)+'</b><p>'+esc(d.action)+'</p><p class="muted">Action status: '+esc(d.taskStatus||'Unavailable')+'</p><button class="outline" data-cancel28="'+esc(d.id)+'">Cancel decision</button></div>').join('')+'<button class="primary" data-view="impact">Open daily action center</button><p id="autopilotStatus28" role="status"></p>';
 anchor.before(section);
};
document.addEventListener('click',async e=>{
 const button=e.target.closest('[data-cancel28]');if(!button)return;
 if(!confirm('Cancel this decision and its linked open action?'))return;
 const selected=businessId;button.disabled=true;
 try{await api('intelligence/cancel',{method:'POST',body:JSON.stringify({id:button.dataset.cancel28,confirm:true})});if(selected===businessId)await loadIntel12()}
 catch(err){if(selected===businessId&&$('#autopilotStatus28'))$('#autopilotStatus28').textContent=err.message}
 finally{button.disabled=false}
});
