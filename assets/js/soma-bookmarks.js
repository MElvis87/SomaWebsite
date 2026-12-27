(function(){
 'use strict';
 var items=[],version=0,userId='',busy=new Set();
 var panel=document.createElement('dialog');panel.className='soma-bookmarks';
 var title=document.createElement('h2');title.textContent='My bookmarks';title.id='bookmarkDialogTitle';panel.setAttribute('aria-labelledby',title.id);
 var close=document.createElement('button');close.type='button';close.textContent='×';close.className='soma-bookmarks-close';close.setAttribute('aria-label','Close bookmarks');close.addEventListener('click',function(){panel.close();});
 var status=document.createElement('p');status.setAttribute('role','status');
 var list=document.createElement('ul');panel.append(title,close,status,list);document.body.appendChild(panel);
 var launcher=document.createElement('button');launcher.type='button';launcher.className='soma-bookmarks-launch';launcher.hidden=true;launcher.title='My bookmarks';launcher.setAttribute('aria-label','Open my bookmarks');launcher.setAttribute('aria-haspopup','dialog');launcher.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
 var nav=document.querySelector('.navbar .theme-toggle');if(nav)nav.insertAdjacentElement('afterend',launcher);
 launcher.addEventListener('click',function(){if(userId&&!panel.open){if(typeof CustomEvent!=='undefined')window.dispatchEvent(new CustomEvent('soma:floating-open',{detail:{panel:'bookmarks'}}));panel.showModal();}});
 panel.addEventListener('click',function(e){if(e.target===panel){var r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();}});
 panel.addEventListener('close',function(){if(!launcher.hidden)launcher.focus();});
 function render(){
  list.replaceChildren();
  items.forEach(function(item){
   var row=document.createElement('li'),link=document.createElement('a'),remove=document.createElement('button');
   link.href=item.key;link.textContent=item.title;remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove bookmark: '+item.title);remove.title='Remove bookmark';
   remove.addEventListener('click',function(){change(item.key,item.title,true);});
   row.append(link,remove);list.appendChild(row);
  });
  status.textContent=items.length?'':'Save a topic using its Bookmark button.';
  document.querySelectorAll('[data-bookmark-key]').forEach(function(button){
   var saved=items.some(function(item){return item.key===button.dataset.bookmarkKey;});
   button.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="'+(saved?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
   var label=(saved?'Remove bookmark for ':'Bookmark ')+(button.dataset.bookmarkTitle||'this topic');
   button.setAttribute('aria-label',label);button.title=label;
   button.setAttribute('aria-pressed',String(saved));
   button.hidden=!userId;button.disabled=busy.has(button.dataset.bookmarkKey);
  });
 }
 async function change(key,title,remove){
  if(!window.SomaAuth?.currentUser()||busy.has(key))return;
  busy.add(key);render();var token=version,failure='';
  try{
   var result=await SomaAuth.request('/api/account/bookmarks',{method:remove?'DELETE':'PUT',body:JSON.stringify({key:key,title:title})});
   if(token===version){items=result.bookmarks;render();}
  }catch(error){failure=error.message||'Could not update bookmarks.';}
  finally{if(token===version){busy.delete(key);render();if(failure)status.textContent=failure;}}
 }
 var opening=false;
 async function reveal(){
  if(opening||!location.hash)return;
  var id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  var target=document.getElementById(id);
  if(!target||!target.closest('#topicsAccordion')||!window.bootstrap?.Collapse)return;
  opening=true;
  try{
   var chain=[],node=target;
   while(node){if(node.classList.contains('accordion-collapse'))chain.unshift(node);node=node.parentElement;}
   for(var collapse of chain){
    if(collapse.classList.contains('show'))continue;
    await new Promise(function(resolve){
     var timer=setTimeout(resolve,1500);
     collapse.addEventListener('shown.bs.collapse',function(){clearTimeout(timer);resolve();},{once:true});
     bootstrap.Collapse.getOrCreateInstance(collapse,{toggle:false}).show();
    });
   }
   target.style.scrollMarginTop='180px';target.scrollIntoView({block:'start',behavior:'instant'});
   target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
  }finally{opening=false;}
 }
 function addBookmark(target,key,name){
  if(Array.from(target.children).some(function(node){return node.dataset.bookmarkKey===key;}))return;
  var button=document.createElement('button');button.type='button';button.className='soma-bookmark-button';
  button.setAttribute('data-bookmark-key',key);button.dataset.bookmarkTitle=name;button.hidden=!userId;
  button.addEventListener('click',function(){change(key,name,items.some(function(item){return item.key===key;}));});
  target.prepend(button);
 }
 function buttons(){
  var page=location.pathname.split('/').pop().replace(/\.html$/,'');
  if(!/^3d(bio|chem|physics|geo|comp|culture)$/.test(page))return;
  document.querySelectorAll('#topicsAccordion .accordion-collapse').forEach(function(topic){
   var body=Array.from(topic.children).find(function(node){return node.classList.contains('accordion-body');});
   var label=topic.closest('.accordion-item')?.querySelector('.accordion-header .accordion-button');
   if(!body||!label||Array.from(body.children).some(function(node){return node.dataset.bookmarkKey;}))return;
   var key=page+'.html#'+topic.id,name=label.textContent.trim().replace(/\s+/g,' ');
   addBookmark(body,key,name);
  });
  document.querySelectorAll('#topicsAccordion [data-author-section],#topicsAccordion .soma-module-block,#topicsAccordion .lb-sec,#topicsAccordion .soma-source-card,#topicsAccordion .soma-source-study,#topicsAccordion .soma-source-reference').forEach(function(section){
   if(section.dataset.bookmarkable==='false')return;
   var heading=section.querySelector('h2,h3,h4,h5,summary,.comparison-title');
   var viewer=section.querySelector('soma-viewer,iframe');
   if(!heading&&!viewer&&!section.matches('.quiz,.soma-lesson-quiz'))return;
   if(section.dataset.authorSection&&!section.id)section.id='bookmark-'+section.dataset.authorSection;
   if(!section.id){var field=section.querySelector('[data-author-key]');if(field)section.id='bookmark-'+field.dataset.authorKey;}
   if(!section.id)return;
   // Keep the wrapper anchor for previously saved links, but never insert a
   // button as a grid/flex layout cell when its cards have their own controls.
   if(section.matches('.learn-block')||section.querySelector('.lb-sec,.soma-module-block,.soma-source-card,.soma-source-study,.soma-source-reference'))return;
   var topic=section.closest('.accordion-item'),label=topic?.querySelector('.accordion-header .accordion-button');
   var name=(label?.textContent.trim()||'Topic')+' / '+(heading?.textContent.trim()||viewer?.getAttribute('title')||'Quiz');
   addBookmark(section,page+'.html#'+section.id,name.replace(/\s+/g,' '));
  });
  reveal();
  render();
 }
 async function sync(){
  var user=window.SomaAuth?.currentUser(),id=user?.id||user?._id||user?.email||'';
  if(id===userId){buttons();return;}
  userId=id;version++;items=[];busy.clear();launcher.hidden=!id;if(panel.open)panel.close();buttons();
  if(!id)return;
  var token=version;status.textContent='Loading bookmarks…';
  try{var result=await SomaAuth.request('/api/account/bookmarks');if(token===version){items=result.bookmarks;render();}}
  catch(error){if(token===version)status.textContent=error.message||'Bookmarks are unavailable.';}
 }
 window.addEventListener('soma:settings-changed',sync);
 var accordion=document.getElementById('topicsAccordion');
 if(accordion){
  var observer=new MutationObserver(function(){observer.disconnect();buttons();observer.observe(accordion,{childList:true,subtree:true});});
  observer.observe(accordion,{childList:true,subtree:true});
 }
 window.addEventListener('hashchange',reveal);
 document.addEventListener('click',function(event){var link=event.target.closest?.('.soma-bookmarks a');if(link)panel.close();if(link&&new URL(link.href,location.href).hash===location.hash)reveal();});
 sync();
}());
