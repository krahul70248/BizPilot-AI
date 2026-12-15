// Presentation-only navigation search. Never changes business data or menu permissions.
(() => {
 const nav=document.getElementById('workspaceNavigation'),input=document.getElementById('workspaceToolSearch'),status=document.getElementById('workspaceToolStatus'),label=document.querySelector('label[for="workspaceToolSearch"]');
 if(!nav||!input||!status||!label)return;
 let queued=false;
 const buttons=()=>Array.from(nav.querySelectorAll('button[data-view]'));
 const language=()=>document.documentElement.lang==='hi'?'hi':'en';
 const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase().trim();
 const refresh=()=>{
  queued=false;
  const hi=language()==='hi',query=normalize(input.value);let count=0;
  label.textContent=hi?'टूल खोजें':'Find a tool';
  input.placeholder=hi?'टूल खोजें…':'Search tools…';
  for(const button of buttons()){
   const text=normalize([button.textContent,button.dataset.english,button.dataset.view].join(' '));
   const match=!query||query.split(/\s+/).every(word=>text.includes(word));
   button.classList.toggle('workspace-tool-filtered',!match);
   if(!button.hidden&&match)count++;
   if(button.classList.contains('active'))button.setAttribute('aria-current','page');
   else button.removeAttribute('aria-current');
  }
  status.hidden=!query;
  const message=count?(hi?count+' टूल मिले':count+(count===1?' tool found':' tools found')):(hi?'कोई टूल नहीं मिला। सभी टूल दिखाएँ या खोज बदलें।':'No matching visible tools. Show all tools or change your search.');
  if(status.textContent!==message)status.textContent=message;
 };
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(refresh)}};
 input.addEventListener('input',refresh);
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'){input.value='';refresh();event.preventDefault()}
  if(event.key==='Enter'&&input.value.trim()){const first=buttons().find(b=>!b.hidden&&!b.classList.contains('workspace-tool-filtered'));if(first){event.preventDefault();first.focus()}}
 });
 nav.addEventListener('click',event=>{if(event.target.closest('button[data-view]')){input.value='';schedule()}});
 // Rendering can change compact navigation, translated labels, and the active destination.
 new MutationObserver(schedule).observe(nav,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
 new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 document.addEventListener('click',event=>{if(event.target.closest('[data-view],#navMode,#languageToggle'))schedule()});
 refresh();
})();
