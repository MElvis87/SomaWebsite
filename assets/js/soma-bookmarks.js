(function(){
 'use strict';
 var items=[],version=0,userId='',busy=new Set();
 var panel=document.createElement('details');panel.className='soma-bookmarks';panel.hidden=true;
 var title=document.createElement('summary');title.textContent='My bookmarks';
 var status=document.createElement('p');status.setAttribute('role','status');
 var list=document.createElement('ul');panel.append(title,status,list);
 var main=document.querySelector('main')||document.getElementById('topicsAccordion')||document.body;
 main.prepend(panel);
 function render(){
  list.replaceChildren();
  items.forEach(function(item){
   var row=document.createElement('li'),link=document.createElement('a'),remove=document.createElement('button');
   link.href=item.key;link.textContent=item.title;remove.type='button';remove.textContent='Remove';
   remove.addEventListener('click',function(){change(item.key,item.title,true);});
   row.append(link,remove);list.appendChild(row);
  });
  status.textContent=items.length?'':'Save a topic using its Bookmark button.';
  document.querySelectorAll('[data-bookmark-key]').forEach(function(button){
   var saved=items.some(function(item){return item.key===button.dataset.bookmarkKey;});
   button.textContent=saved?'Bookmarked':'Bookmark';button.setAttribute('aria-pressed',String(saved));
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
 function buttons(){
  var page=location.pathname.split('/').pop().replace(/\.html$/,'');
  if(!/^3d(bio|chem|physics|geo|comp|culture)$/.test(page))return;
  document.querySelectorAll('#topicsAccordion .accordion-collapse').forEach(function(topic){
   var body=Array.from(topic.children).find(function(node){return node.classList.contains('accordion-body');});
   var label=topic.closest('.accordion-item')?.querySelector('.accordion-header .accordion-button');
   if(!body||!label||Array.from(body.children).some(function(node){return node.dataset.bookmarkKey;}))return;
   var button=document.createElement('button');button.type='button';button.className='soma-bookmark-button';
   var key=page+'.html#'+topic.id,name=label.textContent.trim().replace(/\s+/g,' ');
   button.setAttribute('data-bookmark-key',key);button.hidden=!userId;
   button.addEventListener('click',function(){change(key,name,items.some(function(item){return item.key===key;}));});
   body.prepend(button);
  });
  render();
 }
 async function sync(){
  var user=window.SomaAuth?.currentUser(),id=user?.id||user?._id||user?.email||'';
  if(id===userId){buttons();return;}
  userId=id;version++;items=[];busy.clear();panel.hidden=!id;buttons();
  if(!id)return;
  var token=version;status.textContent='Loading bookmarks…';
  try{var result=await SomaAuth.request('/api/account/bookmarks');if(token===version){items=result.bookmarks;render();}}
  catch(error){if(token===version)status.textContent=error.message||'Bookmarks are unavailable.';}
 }
 window.addEventListener('soma:settings-changed',sync);
 var accordion=document.getElementById('topicsAccordion');
 if(accordion)new MutationObserver(function(){buttons();}).observe(accordion,{childList:true});
 sync();
}());
