(function(){
  'use strict';
  var isLogin=document.body.dataset.adminPage==='login',activeTab='overview',userPage=1,lessons=[],selectedKey='',report;
  var $=function(id){return document.getElementById(id);};
  var toastTimer=0,dirtyForms=new Set(),busyForms=new Set(),formVersions=new WeakMap();
  var writeForms={content:'lessonForm',settings:'settingsForm',ads:'adForm','ads/settings':'adSettingsForm',announcements:'announcementForm'};
  function toast(text,error){
    var box=$('adminSaveToast');
    if(!box){box=node('div',undefined,'admin-save-toast');box.id='adminSaveToast';box.hidden=true;box.setAttribute('role','status');box.setAttribute('aria-live','polite');box.setAttribute('aria-atomic','true');var copy=node('span');copy.id='adminSaveToastText';var dismiss=node('button','×');dismiss.type='button';dismiss.setAttribute('aria-label','Dismiss notification');dismiss.addEventListener('click',function(){box.hidden=true;clearTimeout(toastTimer);});box.append(copy,dismiss);document.body.appendChild(box);}
    clearTimeout(toastTimer);box.dataset.state=error?'error':'success';$('adminSaveToastText').textContent=(error?'! ':'✓ ')+text;box.hidden=false;
    toastTimer=setTimeout(function(){box.hidden=true;},error?8000:4500);
  }
  function formState(form,text,dirty){
    if(!form)return;if(dirty)dirtyForms.add(form);else dirtyForms.delete(form);
    form.dataset.saveState=dirty?'unsaved':text?'saved':'';
    var badge=form.querySelector('.admin-form-state');if(!badge){badge=node('p',undefined,'admin-form-state');form.appendChild(badge);}badge.textContent=text;
  }
  function discardChanges(form){
    var affected=form?[form]:Array.from(dirtyForms).filter(function(item){return $(activeTab)?.contains(item);});
    if(busyForms.size){toast('Please wait for the current action to finish.',false);return false;}
    if(affected.some(function(item){return dirtyForms.has(item);})&&!confirm('You have unsaved changes. Discard them and continue?'))return false;
    affected.forEach(function(item){if(item.id==='announcementForm'&&dirtyForms.has(item)){$('announcementTitle').value='';$('announcementBody').value='';$('announcementExpiry').value='';recipients.clear();renderRecipients();}formState(item,'',false);});return true;
  }
  function session(){try{return JSON.parse(sessionStorage.getItem('somaAdminSession')||'null');}catch{return null;}}
  function message(text,error){$('status').textContent=text||'';$('status').dataset.state=error?'error':'success';if(error){toast(text,true);if($('loading')&&!$('loading').hidden)$('loading').textContent=text;}}
  async function api(path,method,data){
    var form=$(path==='announcements'&&method!=='POST'?null:writeForms[path]),version=form&&formVersions.get(form);
    var saved=session(),headers={'Content-Type':'application/json'};
    if(saved?.token)headers.Authorization='Bearer '+saved.token;
    var response=await fetch('/api/admin/'+path,{method:method||'GET',headers,credentials:'omit',cache:'no-store',...(data?{body:JSON.stringify(data)}:{})});
    var result=await response.json().catch(function(){return {};});
    if(!response.ok){if(response.status===401&&!isLogin){sessionStorage.removeItem('somaAdminSession');location.replace('login.html');}throw Error((result.error||'The request could not be completed.')+(response.status>=500&&response.headers.get('X-Request-ID')?' Reference: '+response.headers.get('X-Request-ID'):''));}
    if(path==='me'&&result.user&&saved)sessionStorage.setItem('somaAdminSession',JSON.stringify({...saved,user:result.user}));
    if(method&&method!=='GET'&&!['login','logout'].includes(path)){
      var label={content:method==='DELETE'?'Lesson restored.':'Lesson saved.',settings:'Site controls saved.',ads:method==='DELETE'?'Ad archived.':'Ad saved.','ads/settings':'Ad delivery settings saved.',announcements:method==='PATCH'?'Announcement archived.':'Announcement published.',users:method==='DELETE'?'Account deleted.':'Account access saved.','users/plan':'Account plan saved.'}[path]||'Changes saved.';
      if(form&&version===formVersions.get(form)){formState(form,'Saved just now',false);if(path==='content'&&typeof draftKey==='function')sessionStorage.removeItem(draftKey());}toast(label,false);
    }
    return result;
  }
  function node(tag,text,className){var element=document.createElement(tag);if(text!==undefined)element.textContent=String(text);if(className)element.className=className;return element;}
  async function perform(action,button){
    if(button?.disabled)return;
    var form=button?.closest('form'),controls=form?Array.from(form.querySelectorAll('input,select,textarea,button')):button?[button]:[],previous=controls.map(function(item){return item.disabled;}),label=button?.textContent;
    controls.forEach(function(item){item.disabled=true;});if(button?.matches('button')){button.setAttribute('aria-busy','true');button.textContent=/^Save\b/.test(label)?'Saving…':/^Upload\b/.test(label)?'Uploading…':label;}
    if(form){form.setAttribute('aria-busy','true');busyForms.add(form);if(Object.values(writeForms).includes(form.id))form.dataset.saveState='saving';}message('');
    try{await action();}catch(error){if(form?.dataset.saveState==='saved')message('Saved, but this section could not refresh. Use Refresh to reload it.',true);else{if(form?.dataset.saveState==='saving')form.dataset.saveState=dirtyForms.has(form)?'unsaved':'error';message(error.message,true);}}finally{controls.forEach(function(item,index){item.disabled=previous[index];});if(button?.matches('button')){button.textContent=label;button.removeAttribute('aria-busy');}if(form){form.removeAttribute('aria-busy');busyForms.delete(form);}}
  }
  function tableRow(values){var row=node('tr');values.forEach(function(value){var cell=node('td');if(value instanceof Node)cell.appendChild(value);else cell.textContent=String(value??'—');row.appendChild(cell);});return row;}
  function emptyRow(body,columns,text){var row=node('tr'),cell=node('td',text);cell.colSpan=columns;row.appendChild(cell);body.appendChild(row);}
  function utc(value){return value?new Date(value).toISOString().replace('T',' ').slice(0,16):'—';}
  function theme(){var value='light';try{value=localStorage.getItem('theme')||'light';}catch{}document.body.dataset.theme=value==='dark'?'dark':'light';}
  theme();
  $('themeToggle').setAttribute('aria-checked',String(document.body.dataset.theme==='dark'));
  $('themeToggle').addEventListener('click',function(){document.body.dataset.theme=document.body.dataset.theme==='dark'?'light':'dark';this.setAttribute('aria-checked',String(document.body.dataset.theme==='dark'));try{localStorage.setItem('theme',document.body.dataset.theme);}catch{}});
  if(isLogin){
    $('adminLogin').addEventListener('submit',function(event){event.preventDefault();var button=this.querySelector('button');perform(async function(){
      var result=await api('login','POST',{email:$('email').value,password:$('password').value,code:$('adminOtp').value});
      $('password').value='';sessionStorage.setItem('somaAdminSession',JSON.stringify({token:result.token,expiresAt:result.expiresAt}));location.replace('index.html');
    },button);});return;
  }
  function edited(event){var form=event.target.closest?.('form');if(!form||!Object.values(writeForms).includes(form.id))return;formVersions.set(form,(formVersions.get(form)||0)+1);formState(form,'Unsaved changes',true);if(form.id==='lessonForm'){clearTimeout(draftTimer);draftTimer=setTimeout(storeDraft,600);}}
  document.addEventListener('input',edited);document.addEventListener('change',edited);
  document.addEventListener('invalid',function(event){if(Object.values(writeForms).includes(event.target.closest?.('form')?.id))toast('Please check the highlighted fields before saving.',true);},true);
  window.addEventListener('beforeunload',function(event){if(dirtyForms.size||busyForms.size){event.preventDefault();event.returnValue='';}});
  var ads=[],selectedAd='';
  function localDate(value){if(!value)return '';var date=new Date(value);return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);}
  function stopAdPreview(){var video=$('adPreview').querySelector('video');if(video&&typeof video.pause==='function')video.pause();}
  function populateAd(){stopAdPreview();var ad=ads.find(function(item){return item.id===$('adChoice').value;});$('adForm').hidden=!ad;$('adPreview').replaceChildren();if(!ad){if($('adMediaLink'))$('adMediaLink').hidden=true;if($('adPreviewStatus'))$('adPreviewStatus').textContent='No creatives available. Upload an image or video to begin.';return;}if($('adMediaLink'))$('adMediaLink').hidden=false;selectedAd=ad.id;var media=node(ad.type.startsWith('video/')?'video':'img');media.src=ad.src.startsWith('assets/')?'/'+ad.src:ad.src;media.alt=ad.alt;if($('adMediaLink'))$('adMediaLink').href=media.src;if($('adPreviewStatus'))$('adPreviewStatus').textContent='Loading preview…';if(ad.type.startsWith('video/')){media.controls=true;media.preload='metadata';media.muted=true;media.playsInline=true;}media.setAttribute('aria-label',ad.alt);media.addEventListener(ad.type.startsWith('video/')?'loadedmetadata':'load',function(){if(media.parentElement===$('adPreview')&&$('adPreviewStatus'))$('adPreviewStatus').textContent=ad.type.startsWith('video/')?'Video metadata loaded. Press play to preview; sound starts muted.':'Image preview ready.';});media.addEventListener('error',function(){if($('adPreviewStatus'))$('adPreviewStatus').textContent='Preview failed. Open the media link to check for a missing file, an unsupported video codec or browser blocking.';if(media.parentElement===$('adPreview')){var notice=node('p','This creative could not be loaded. Check its file or upload it again.','fine');notice.setAttribute('role','status');$('adPreview').appendChild(notice);}});$('adPreview').appendChild(media);$('adTitle').value=ad.title;$('adAlt').value=ad.alt;$('adHref').value=ad.href;$('adActive').checked=ad.active;$('adStart').value=localDate(ad.startsAt);$('adEnd').value=localDate(ad.endsAt);document.querySelectorAll('[name=adPage]').forEach(function(box){box.checked=ad.pages.includes(box.value);});}
  async function loadAds(id){var controls=Array.from($('ads').querySelectorAll('input,select,textarea,button'));controls.forEach(function(control){control.disabled=true;});if($('adHealth')){$('adHealth').textContent='Loading creative library and delivery settings…';$('adHealth').dataset.state='pending';}var data;try{data=await api('ads');}catch(error){if($('adHealth')){$('adHealth').textContent=error.message+' No changes have been saved. Use Refresh after resolving the issue.';$('adHealth').dataset.state='warning';}throw error;}controls.forEach(function(control){control.disabled=false;});ads=data.ads;if($('adHealth')){var activeCount=ads.filter(function(ad){return ad.active&&!ad.archived;}).length;$('adHealth').textContent=(data.settings.enabled?'Delivery enabled':'Delivery paused')+' · '+activeCount+' active creative(s). '+(data.storageReady===false?'Uploads unavailable: configure the AVATARS R2 binding. ':'')+(data.statsWarning||'Statistics available. ')+'Preview here regardless of your Premium status. For live delivery, use a signed-out/private window on a selected page.';$('adHealth').dataset.state=data.statsWarning||data.storageReady===false?'warning':'ok';}if($('adFile'))$('adFile').disabled=data.storageReady===false;$('adsEnabled').checked=data.settings.enabled;$('adInterval').value=data.settings.interval;$('adDuration').value=data.settings.duration;$('adChoice').replaceChildren();var available=ads.filter(function(ad){return !ad.archived;});available.forEach(function(ad){var option=node('option',ad.title+(ad.active?'':' (paused)'));option.value=ad.id;$('adChoice').appendChild(option);});$('adChoice').value=available.some(function(ad){return ad.id===(id||selectedAd);})?(id||selectedAd):(available[0]?.id||'');populateAd();$('adStatsRows').replaceChildren();$('adDailyRows').replaceChildren();ads.forEach(function(ad){var counts={view:0,click:0,complete:0};data.stats.filter(function(row){return row.id===ad.id;}).forEach(function(row){counts[row.event]+=row.count;});var status=ad.archived?'Archived':!ad.active?'Paused':!data.settings.enabled?'Delivery off':ad.endsAt&&Date.parse(ad.endsAt)<=Date.now()?'Ended':ad.startsAt&&Date.parse(ad.startsAt)>Date.now()?'Scheduled':'Active';$('adStatsRows').appendChild(tableRow([ad.title,status,data.statsWarning?'—':counts.view,data.statsWarning?'—':counts.click,data.statsWarning?'—':counts.view?(counts.click/counts.view*100).toFixed(2)+'%':'—',data.statsWarning?'—':counts.complete]));});data.stats.forEach(function(row){var ad=ads.find(function(item){return item.id===row.id;});$('adDailyRows').appendChild(tableRow([row.day,ad?.title||row.id,row.page,row.event,row.count]));});if(!data.stats.length)emptyRow($('adDailyRows'),5,data.statsWarning?'Reporting temporarily unavailable.':'No ad events recorded yet.');}
  $('adChoice').addEventListener('change',function(){if(!discardChanges($('adForm'))){this.value=selectedAd;return;}populateAd();});
  $('adUploadForm').addEventListener('submit',function(event){event.preventDefault();var file=$('adFile').files[0];if(!file)return;if(file.size>10*1024*1024){message('Choose a file no larger than 10 MiB.',true);return;}if(!discardChanges($('adForm')))return;perform(async function(){$('adUploadStatus').textContent='Uploading…';try{var response=await fetch('/api/admin/ads/upload',{method:'POST',headers:{Authorization:'Bearer '+session().token,'Content-Type':file.type||'application/octet-stream'},credentials:'omit',body:file,signal:AbortSignal.timeout(60000)});var data=await response.json().catch(function(){return {};});if(!response.ok)throw Error((data.error||'Upload failed. Please check the file type, size and storage binding.')+(response.headers.get('X-Request-ID')?' Reference: '+response.headers.get('X-Request-ID'):''));toast('Creative uploaded as a paused draft.',false);await loadAds(data.ad.id);$('adTitle').value=file.name.slice(0,120);edited({target:$('adTitle')});$('adFile').value='';message('Creative uploaded as a paused draft. Set its details and save to activate it.');}finally{$('adUploadStatus').textContent='';}},this.querySelector('button'));});
  $('adSettingsForm').addEventListener('submit',function(event){event.preventDefault();perform(async function(){await api('ads/settings','PATCH',{enabled:$('adsEnabled').checked,interval:Number($('adInterval').value),duration:Number($('adDuration').value)});message('Delivery settings saved. Open pages update within a minute.');},this.querySelector('button'));});
  $('adForm').addEventListener('submit',function(event){event.preventDefault();perform(async function(){await api('ads','PUT',{id:selectedAd,title:$('adTitle').value,alt:$('adAlt').value,href:$('adHref').value,active:$('adActive').checked,pages:Array.from(document.querySelectorAll('[name=adPage]')).filter(function(box){return box.checked;}).map(function(box){return box.value;}),startsAt:$('adStart').value?new Date($('adStart').value).toISOString():null,endsAt:$('adEnd').value?new Date($('adEnd').value).toISOString():null});await loadAds();message('Ad saved. Open pages update within a minute.');},this.querySelector('[type=submit]'));});
  $('archiveAd').addEventListener('click',function(){if(!confirm('Archive this ad? Delivery will stop and statistics will be kept.'))return;perform(async function(){await api('ads','DELETE',{id:selectedAd});await loadAds();message('Ad archived.');},this);});
  var recipients=new Map();
  function renderRecipients(){ $('selectedRecipients').replaceChildren();recipients.forEach(function(user,id){var remove=node('button',user.email+' ×');remove.type='button';remove.setAttribute('aria-label','Remove '+user.email);remove.addEventListener('click',function(){recipients.delete(id);renderRecipients();edited({target:$('announcementAudience')});});$('selectedRecipients').appendChild(remove);}); }
  async function loadAnnouncements(){var data=await api('announcements');$('announcementHistory').replaceChildren();data.announcements.forEach(function(item){var article=node('article',undefined,'announcement-entry');article.append(node('h3',item.title),node('p',item.body,'announcement-copy'),node('p',(item.audience==='all'?'Everyone':item.recipientIds.length+' selected accounts')+' · '+utc(item.createdAt)+' UTC · '+(item.archived?'Archived':item.expiresAt&&Date.parse(item.expiresAt)<=Date.now()?'Expired':'Published')+(item.expiresAt?' · Expires '+utc(item.expiresAt)+' UTC':''),'fine'));if(!item.archived){var button=node('button','Archive');button.type='button';button.addEventListener('click',function(){if(!confirm('Remove this announcement from user inboxes?'))return;perform(async function(){await api('announcements','PATCH',{id:item.id});await loadAnnouncements();message('Announcement archived.');},button);});article.appendChild(button);}$('announcementHistory').appendChild(article);});if(!data.announcements.length)$('announcementHistory').appendChild(node('p','No announcements published yet.','muted'));}
  $('announcementAudience').addEventListener('change',function(){$('recipientPicker').hidden=this.value==='all';});
  $('findRecipients').addEventListener('click',function(){perform(async function(){var data=await api('users?search='+encodeURIComponent($('recipientSearch').value)+'&page=1');$('recipientResults').replaceChildren();data.users.filter(function(user){return user.status==='active';}).forEach(function(user){var button=node('button',user.name+' · '+user.email);button.type='button';button.addEventListener('click',function(){if(recipients.size>=100&&!recipients.has(user.id)){message('Select at most 100 recipients.',true);return;}recipients.set(user.id,user);renderRecipients();edited({target:$('announcementAudience')});});$('recipientResults').appendChild(button);});if(!$('recipientResults').children.length)$('recipientResults').textContent='No active matching accounts.';},this);});
  $('recipientSearch').addEventListener('keydown',function(event){if(event.key==='Enter'){event.preventDefault();$('findRecipients').click();}});
  $('announcementForm').addEventListener('submit',function(event){event.preventDefault();var audience=$('announcementAudience').value;if(audience==='selected'&&!recipients.size){message('Choose at least one recipient.',true);return;}if(!confirm('Publish this announcement to '+(audience==='all'?'everyone, including visitors':recipients.size+' selected accounts')+'?'))return;perform(async function(){await api('announcements','POST',{title:$('announcementTitle').value,body:$('announcementBody').value,audience:audience,recipientIds:Array.from(recipients.keys()),expiresAt:$('announcementExpiry').value?new Date($('announcementExpiry').value).toISOString():null});$('announcementTitle').value='';$('announcementBody').value='';$('announcementExpiry').value='';recipients.clear();renderRecipients();await loadAnnouncements();message('Announcement published. Users receive it on their next visit or within a minute on an open page.');},this.querySelector('[type=submit]'));});
  async function checkServices(){
    $('serviceStatus').replaceChildren();
    await Promise.all([['Database','/api/health'],['Site configuration','/api/site/config?page=index.html'],['Account email','/api/security/status']].map(async function(pair){var row=node('p',pair[0]+': checking…','service-health-item');$('serviceStatus').appendChild(row);try{var response=await fetch(pair[1],{credentials:'same-origin',cache:'no-store'}),data=await response.json();if(!response.ok)throw Error('Unavailable'+(response.headers.get('X-Request-ID')?' · reference '+response.headers.get('X-Request-ID'):''));if(pair[0]==='Database'&&data.ok!==true)throw Error('Unexpected health response');if(pair[0]==='Site configuration'&&!data.settings)throw Error('Unexpected settings response');row.textContent=pair[0]+': '+(pair[0]==='Account email'?(data.emailReady?'Configured':'Awaiting configuration'):'Available');row.dataset.state=pair[0]==='Account email'&&!data.emailReady?'pending':'ok';}catch(error){row.textContent=pair[0]+': '+error.message;row.dataset.state='error';}}));
  }
  $('checkServices').addEventListener('click',function(){perform(checkServices,this);});
  function renderOverview(data){
    report=data;$('stats').replaceChildren();
    [['Accounts',data.totals.accounts],['Active accounts',data.totals.active],['Suspended accounts',data.totals.suspended],['Page views · 30 days',data.traffic.filter(function(row){return row.event==='page_view';}).reduce(function(sum,row){return sum+row.count;},0)]].forEach(function(pair){var card=node('article',undefined,'stat');card.append(node('strong',Number(pair[1]||0).toLocaleString()),node('span',pair[0]));$('stats').appendChild(card);});
    var pages=new Map(),days=new Map();
    data.traffic.forEach(function(row){if(!pages.has(row.page))pages.set(row.page,{});var item=pages.get(row.page);item[row.event]=(item[row.event]||0)+row.count;if(row.event==='page_view')days.set(row.day,(days.get(row.day)||0)+row.count);});
    $('usageRows').replaceChildren();for(var [page,events] of pages)$('usageRows').appendChild(tableRow([page,events.page_view||0,events.model_open||0,events.game_open||0,events.guide_open||0,events.guide_question||0]));
    if(!pages.size)emptyRow($('usageRows'),6,'No usage events yet. Counts begin with visits after tracking is enabled.');
    $('chart').replaceChildren();var max=Math.max(1,...days.values());
    for(var i=29;i>=0;i--){var day=new Date(Date.now()-i*86400000).toISOString().slice(0,10),count=days.get(day)||0,bar=node('div',undefined,'usage-bar');bar.style.height=Math.max(3,count/max*100)+'%';bar.tabIndex=0;bar.title=day+': '+count+' page views';bar.setAttribute('aria-label',bar.title);$('chart').appendChild(bar);}
    $('registrationSummary').textContent=data.registrations.reduce(function(sum,row){return sum+row.count;},0)+' account registrations during this period.';
    $('aiSummary').textContent=data.ai.length?data.ai.reduce(function(sum,row){return sum+row.requests;},0)+' Cloudflare AI requests recorded during this period.':'No persistent AI usage records for this period. Local server AI quotas are held in memory.';
  }
  function showDeleteAccount(user){
    var dialog=node('dialog',undefined,'admin-delete-dialog'),heading=node('h2','Delete account?'),copy=node('p','Permanently delete '+user.email+' and remove their access. This cannot be undone. Administrative audit history is retained.'),form=node('form'),label=node('label','Type the account email to confirm'),input=node('input'),buttons=node('div',undefined,'actions'),cancel=node('button','Cancel'),submit=node('button','Delete permanently','admin-delete-account');
    heading.id='deleteAccountTitle';dialog.setAttribute('aria-labelledby',heading.id);input.id='deleteAccountEmail';input.type='email';input.required=true;input.autocomplete='off';label.htmlFor=input.id;cancel.type='button';submit.type='submit';buttons.append(cancel,submit);form.append(label,input,buttons);dialog.append(heading,copy,form);document.body.appendChild(dialog);
    function close(){dialog.close();dialog.remove();$('searchUsers').focus();}cancel.addEventListener('click',close);dialog.addEventListener('cancel',function(event){event.preventDefault();if(form.getAttribute('aria-busy')==='true')return;close();});
    form.addEventListener('submit',function(event){event.preventDefault();if(input.value.trim().toLowerCase()!==user.email.toLowerCase()){input.setCustomValidity('Enter the account email exactly.');input.reportValidity();return;}perform(async function(){await api('users','DELETE',{id:user.id,confirmation:input.value});close();await loadUsers();message('Account permanently deleted.');},submit);});input.addEventListener('input',function(){input.setCustomValidity('');});dialog.showModal();input.focus();
  }
  async function loadUsers(){
    var data=await api('users?search='+encodeURIComponent($('searchUsers').value)+'&page='+userPage);$('userRows').replaceChildren();
    data.users.forEach(function(user){var identity=node('div',user.name);identity.appendChild(node('small',user.email));var access=node('span','Protected');
      if(user.role!=='admin'){access=node('button',user.status==='active'?'Suspend':'Restore');access.type='button';access.addEventListener('click',function(){if(!confirm((user.status==='active'?'Suspend access for ':'Restore access for ')+user.email+'?'))return;perform(async function(){await api('users','PATCH',{id:user.id,status:user.status==='active'?'suspended':'active'});await loadUsers();message('Account access updated.');},access);});}
      if(user.role!=='admin'){var actions=node('div',undefined,'actions'),remove=node('button','Delete account','admin-delete-account');remove.type='button';remove.setAttribute('aria-label','Delete account for '+user.email);remove.addEventListener('click',function(){showDeleteAccount(user);});actions.append(access,remove);access=actions;}
      var plan=node('span',user.role==='admin'?'Administrator':'Premium');
      $('userRows').appendChild(tableRow([identity,plan,user.status,utc(user.createdAt),access]));});
    if(!data.users.length)emptyRow($('userRows'),5,'No matching accounts.');
    $('userCount').textContent=data.total+' accounts · page '+data.page;$('previousUsers').disabled=data.page<=1;$('nextUsers').disabled=data.page*data.pageSize>=data.total;
  }
  function editableBlocks(lesson){
    var blocks=lesson.blocks||[];
    // Existing project notes are edited in their original topic blocks.
    if(lesson.originalEdits)return blocks;
    var replacements=[];
    if(lesson.notes?.length)replacements.push({type:'notes',title:'Detailed notes',text:lesson.notes.join('\n\n'),replaceOriginal:true});
    if(lesson.modelSrc)replacements.push({type:'model',title:'3D viewer',replaceOriginal:true,
      models:[{title:lesson.title,src:lesson.modelSrc,poster:lesson.poster}]});
    return replacements.concat(blocks);
  }
  function moduleControls() {
    var list=$('moduleBlocks');
    if(!list)return null;
    var originalTools=$('originalContentTools'),originalFields=$('originalContentFields');
    var originalLesson, originalEdits, originalOrder, originalVersion=0;
    var originals=new Map(),fieldLabels={text:'Text',link:'Link address',image:'Image address',model:'GLB or GLTF address',poster:'Thumbnail address',sketchfab:'Sketchfab embed URL',annotation:'Annotation text',answer:'Correct choice index (0 is the first option)', 'legacy-answer':'Correct answer for this choice (1 = correct, 0 = incorrect)',explanation:'Answer explanation',title:'Display title',alt:'Alternative text',position:'Position',surface:'Surface coordinates',normal:'Surface direction',at:'Relative coordinates'};
    function originalEditor(lesson){
      originalLesson=lesson;originalEdits=lesson.originalEdits;originalOrder=lesson.originalOrder;
      originalVersion++;
      if(!originalTools)return;
      originalTools.hidden=!lesson.id||lesson.id.startsWith('custom-');
      originalFields.replaceChildren();
      originalControls.clear();
      originalReady=originalTools.hidden?null:loadOriginalBlocks();
    }
    if(originalTools)$('editOriginalContent').addEventListener('click',function(){originalReady=loadOriginalBlocks();});
    var originalGroupSelector=[
      '.lb-sec','.soma-note-card','.soma-source-card','.soma-source-study',
      '.model-container','.comparison-item','.sketchfab-embed-wrapper',
      '.soma-source-notes','.soma-model-labels','.soma-lesson-quiz','.quiz',
      '.soma-quiz-question','.qz-q','.soma-source-reference','soma-note'
    ].join(',');
    function originalBlockName(section,fallback){
      var heading=section.matches('h2,h3,h4,h5,summary')?section:
        section.querySelector('h2,h3,h4,h5,summary,.comparison-title');
      var headingText=heading?.textContent.trim();
      if(section.matches('soma-note'))return section.getAttribute('title')||'Annotation';
      if(section.matches('.soma-source-reference'))return 'Research links';
      if(section.matches('.learn-block'))return 'Detailed notes';
      if(section.matches('.soma-source-card'))return headingText||'Model and study notes';
      if(section.matches('.soma-lesson-quiz,.quiz'))return 'Quiz';
      if(section.matches('.soma-quiz-question,.qz-q'))return section.querySelector('legend,.qz-t')?.textContent.trim()||'Question';
      var viewer=section.matches('soma-viewer,[data-author-field="sketchfab"]')?section:
        section.querySelector('soma-viewer,[data-author-field="sketchfab"]');
      if(viewer&&section.matches('.model-container,.comparison-item,.sketchfab-embed-wrapper,soma-viewer,[data-author-field="sketchfab"]')){
        var modelName=viewer.getAttribute('title');
        var source=viewer.tagName.toLowerCase()==='iframe'?'Sketchfab viewer':'Local 3D viewer';
        return modelName?source+' · '+modelName:source;
      }
      return headingText||fallback;
    }
    function originalFieldLabel(item,type){
      if(type==='annotation')return 'Annotation text';
      if(type!=='text')return fieldLabels[type];
      if(item.closest('.soma-quiz-option,.qz-o'))return 'Answer choice';
      if(item.closest('legend,.qz-t'))return 'Question text';
      if(item.closest('h2,h3,h4,h5,summary'))return 'Heading';
      if(item.closest('a'))return 'Link text';
      if(item.closest('li'))return 'List item';
      return 'Text';
    }
    var originalReady,originalControls=new Map(),savedBlockRows=[];
    var originalAttribute={link:'href',image:'src',model:'src',sketchfab:'src',answer:'data-answer','legacy-answer':'data-c',explanation:'data-ex'};
    var originalExtras={model:['poster','title','alt'],sketchfab:['title'],image:['alt'],annotation:['title','position','surface','normal','at']};
    function originalPage(page){
      if(!originals.has(page)){
        var pending=fetch('../'+page,{credentials:'same-origin'}).then(async function(response){
          if(!response.ok)throw Error('The original subject page could not load.');
          var template=document.createElement('template');template.innerHTML=await response.text();
          var byTopic=new Map();
          template.content.querySelectorAll('[data-author-key]').forEach(function(item){
            var id=item.dataset.authorTopic;
            if(!byTopic.has(id))byTopic.set(id,[]);
            byTopic.get(id).push(item);
          });
          return {document:template.content,byTopic:byTopic};
        }).catch(function(error){originals.delete(page);throw error;});
        originals.set(page,pending);
      }
      return originals.get(page);
    }
    async function searchOriginalPage(page,topics){
      var source=await originalPage(page);
      return topics.flatMap(function(lesson){
        var edits=new Map((lesson.originalEdits||[]).map(function(edit){return [edit.key,edit.value];}));
        return (source.byTopic.get(lesson.id)||[]).flatMap(function(item){
          var type=item.dataset.authorField,key=item.dataset.authorKey;
          var attribute=originalAttribute[type];
          var section=item.closest(originalGroupSelector)||item.closest('[data-author-section]');
          var label=section?originalBlockName(section,originalFieldLabel(item,type)):originalFieldLabel(item,type);
          var main={key:key,value:edits.get(key)??(attribute?item.getAttribute(attribute):item.textContent)};
          var extras=(originalExtras[type]||[]).map(function(name){
            return {key:key+'-'+name,value:edits.get(key+'-'+name)??item.getAttribute(name)};
          });
          return [main,...extras].filter(function(entry){
            return entry.value?.trim().length>1;
          }).map(function(entry){return {lesson:lesson,title:label,text:entry.value,field:entry.key};});
        });
      });
    }
    async function revealSearchResult(result){
      var target;
      if(result.field){
        await originalReady;
        if(selectedKey!==result.lesson.key)return;
        target=originalControls.get(result.field);
      }else if(result.block!==undefined){
        var row=savedBlockRows[result.block];
        if(row&&list.contains(row))target=row.querySelector('input, textarea');
      }else{
        target=$(result.control||'lessonTitle');
      }
      if(!target)target=$('lessonTitle');
      for(var container=target.parentElement;container&&container!==$('lessonForm');container=container.parentElement){
        if(container.classList.contains('module-stack-panel')&&container.hidden){
          container.hidden=false;
          container.parentElement.querySelector('.module-stack-toggle').setAttribute('aria-expanded','true');
        }
      }
      target.focus();target.scrollIntoView?.({block:'center'});
    }
    async function loadOriginalBlocks(){
      var trigger=$('editOriginalContent'),version=originalVersion,lesson=originalLesson;
      var status=$('originalContentStatus');
      trigger.hidden=true;status.textContent='Loading topic blocks…';
      try{
        var sourcePage=await originalPage(lesson.page);
        if(version!==originalVersion)return;
        var fields=sourcePage.byTopic.get(lesson.id)||[];
        if(!fields.length)throw Error('No original fields were found for this topic.');
        originalFields.replaceChildren();
        var values=new Map((originalEdits||[]).map(function(edit){return [edit.key,edit];}));
        function addField(parent,key,type,initial,label){
          var multiline=['text','annotation','explanation'].includes(type)&&!['Heading','Link text','Answer choice'].includes(label);
          var control=field(parent,label||fieldLabels[type],values.get(key)?.value??initial,multiline);
          if(type==='answer'||type==='legacy-answer'){control.type='number';control.min='0';control.max=type==='answer'?'4':'1';}
          originalControls.set(key,control);
          control.addEventListener('input',function(){
            if(control.value===initial)values.delete(key);
            else values.set(key,{key:key,field:type,value:control.value});
            originalEdits=Array.from(values.values());dirty();
          });
        }
        var groups=new Map(),sectionList=node('div',undefined,'module-original-stack'),sectionNodes=Array.from(sourcePage.document.querySelectorAll('[data-author-section]')).filter(function(section){return section.dataset.authorSectionTopic===lesson.id&&fields.some(function(item){return item.closest('[data-author-section]')===section;});});
        originalFields.appendChild(sectionList);
        function recordOrder(){
          originalOrder=Array.from(sectionList.children,function(group){return group.dataset.sectionKey;});
          originalEdits=Array.from(values.values());dirty();
        }
        function addGroup(section){
          var key=section.dataset.authorSection,group=node('article',undefined,'module-block-editor');
          group.dataset.sectionKey=key;
          var name=originalBlockName(section,'Supporting content');
          var stack=makeStackRow(group,sectionList,name,false,recordOrder);
          groups.set(key,stack.panel);sectionList.appendChild(group);
        }
        var byKey=new Map(sectionNodes.map(function(section){return [section.dataset.authorSection,section];}));
        (originalOrder||[]).forEach(function(key){if(byKey.has(key)){addGroup(byKey.get(key));byKey.delete(key);}});
        byKey.forEach(addGroup);
        function panelFor(source,parent){
          if(groups.has(source))return groups.get(source);
          var subgroup=node('article',undefined,'module-original-group');
          var panel=makeStackRow(subgroup,null,source?originalBlockName(source,'Content'):'Other topic content',false).panel;
          groups.set(source,panel);
          parent.appendChild(subgroup);
          return panel;
        }
        function fieldPanel(item){
          var section=item.closest('[data-author-section]');
          var holder=groups.get(section?.dataset.authorSection);
          if(!holder)holder=panelFor(null,originalFields);
          var ancestors=[];
          for(var source=item;source&&source!==section&&!source.matches('.accordion-body');source=source.parentElement){
            if(source.matches(originalGroupSelector)){
              // The model container already provides a title for its Sketchfab wrapper.
              if(!source.matches('.sketchfab-embed-wrapper')||!source.closest('.model-container'))ancestors.unshift(source);
            }
          }
          return ancestors.reduce(function(parent,source){return panelFor(source,parent);},holder);
        }
        fields.forEach(function(item){
          var type=item.dataset.authorField,key=item.dataset.authorKey;
          var attribute=originalAttribute[type];
          var holder=fieldPanel(item);
          addField(holder,key,type,attribute?item.getAttribute(attribute)||'':item.textContent,originalFieldLabel(item,type));
          var attributes=originalExtras[type]||[];
          attributes.forEach(function(name){addField(holder,key+'-'+name,name,item.getAttribute(name)||'');});
        });
        status.textContent='Expand a block to edit its content.';
      }catch(error){
        if(version===originalVersion){status.textContent=error.message;trigger.hidden=false;}
      }
    }
    var target=$('moduleTarget'),position=$('modulePosition'),placement=$('modulePlacement');
    function button(label,action) {
      var control=node('button',label);control.type='button';control.addEventListener('click',action);return control;
    }
    function field(parent,label,value,multiline) {
      var wrapper=node('label',label),control=node(multiline?'textarea':'input');
      control.value=value??'';if(multiline)control.rows=3;wrapper.appendChild(control);parent.appendChild(wrapper);
      var help={
        'Heading':'This is the heading visitors see above the block. Click the block header to collapse it while arranging content.',
        'Question':'Enter one question here. Add another Quiz question block for each extra question.',
        'Correct choice number':'Count choices from 1 at the top. Enter the number of the correct answer.',
        'Choices, one per line':'Put each answer on a separate line, with 2 to 5 choices.',
        'Answer explanation':'Explain why the correct answer is right. This appears after the learner checks the question.',
        'One item per line':'Each line becomes a separate fact or key concept.',
        'Model title':'Use a short, descriptive name for this model.',
        'Model path or Sketchfab embed URL':'Use a GLB/GLTF file path for local models or the URL from the src attribute in Sketchfab embed code. The viewer source must match.',
        'Thumbnail URL or project path':'This image appears before a local model loads. You can upload a replacement below.',
        'Creator credit (optional)':'Credit the model creator and follow the model licence.',
        'HTTPS address':'Paste a research page address beginning with https://.',
        'Model notes':'Notes added here stay with this viewer. Use a Detailed notes block to place longer notes independently.',
        'Fun fact':'Add a short, relevant fact to accompany the model.',
        'Correct option (1 yes, 0 no)':'Set the correct choice to 1 and every other choice to 0.',
        'Correct choice index (0 is the first option)':'For this existing quiz, count choices from 0. The first choice is 0, the second is 1.',
        'Position':'Keep the coordinates from your annotation export so the marker stays attached to the model.'
      }[label];
      if(help)guide(parent,help,label);
      return control;
    }
    function guide(parent,text,label){
      var tip=node('details',undefined,'module-field-guide');
      var summary=node('summary','i');
      summary.title=text;
      summary.setAttribute('aria-label',label?'Help with '+label:'Content setup help');
      tip.append(summary,node('p',text,'fine'));
      parent.appendChild(tip);return tip;
    }
    [
      ['moduleBlockType','Choose the content to add, then click Add block. Drag its handle to set its order. Overview introduces the topic, Detailed notes holds longer explanations, and Quiz question adds one question.'],
      ['moduleTarget','Choose the topic this lesson belongs to, or End of subject for a separate top-level topic.'],
      ['modulePosition','Inside topic places this lesson within the selected topic. Before topic and After topic place it alongside the selected topic.'],
      ['topicBadgeLabel','Use a short label such as Lab. It appears in the small badge beside your topic title.'],
      ['topicBadgeIcon','Choose the symbol shown beside the short badge label.'],
      ['lessonTitle','This is the topic or lesson name shown to learners and in the administrator topic picker.']
    ].forEach(function(pair){
      var control=$(pair[0]);
      if(control){
        var tip=guide(control.parentElement,pair[1],control.previousElementSibling?.textContent||pair[0]);
        if(control.after)control.after(tip);
      }
    });
    function dirty(){edited({target:list});}
    function targetOptions(value) {
      target.replaceChildren();
      var trailing=node('option','End of subject');trailing.value='';target.appendChild(trailing);
      lessons.filter(function(lesson){return lesson.page===$('lessonPage').value&&lesson.key!==selectedKey;}).forEach(function(lesson){
        var option=node('option',lesson.title);option.value=lesson.id;target.appendChild(option);
      });
      target.value=value||'';
    }
    function modelField(parent,entry,removable) {
      var row=node('fieldset',undefined,'module-model-editor'),notes=entry.annotations||[];
      row.appendChild(node('legend','Viewer'));
      var title=field(row,'Model title',entry.title),sourceType=node('select');
      sourceType.setAttribute('aria-label','Viewer source');
      [['file','GLB or GLTF model'],['sketchfab','Sketchfab embed']].forEach(function(pair){var option=node('option',pair[1]);option.value=pair[0];sourceType.appendChild(option);});
      sourceType.value=/^https:\/\/sketchfab\.com\//i.test(entry.src||'')?'sketchfab':'file';
      var sourceLabel=node('label','Viewer source');sourceLabel.appendChild(sourceType);row.appendChild(sourceLabel);
      var src=field(row,'Model path or Sketchfab embed URL',entry.src),poster=field(row,'Thumbnail URL or project path',entry.poster);
      var credit=field(row,'Creator credit (optional)',entry.credit);
      function upload(label,accept,destination) {
        var wrapper=node('label',label),picker=node('input'),progress=node('small','', 'fine');
        picker.type='file';picker.accept=accept;wrapper.append(picker,progress);row.appendChild(wrapper);
        picker.addEventListener('change',async function(){
          var file=picker.files[0];if(!file)return;
          if(file.size>10*1024*1024){progress.textContent='Choose a file up to 10 MiB.';picker.value='';return;}
          var submit=$('lessonForm').querySelector('[type=submit]');
          var pending=Number($('moduleBlocks').dataset.uploads||0)+1;
          $('moduleBlocks').dataset.uploads=pending;submit.disabled=true;picker.disabled=true;progress.textContent='Uploading…';
          try{
            var response=await fetch('/api/admin/content/upload',{method:'POST',headers:{Authorization:'Bearer '+session().token,'Content-Type':'application/octet-stream'},credentials:'omit',body:file,signal:AbortSignal.timeout(60000)});
            var data=await response.json();
            if(!response.ok)throw Error(data.error||'Upload failed.');
            destination.value=data.url;if(destination===src)sourceType.value='file';progress.textContent='Uploaded';dirty();
          }catch(error){progress.textContent='Upload failed. Your previous asset is unchanged. Choose the file again to retry.';window.SomaDiagnostics?.report('upload_failure');}
          finally{
            var remaining=Number($('moduleBlocks').dataset.uploads)-1;
            $('moduleBlocks').dataset.uploads=remaining;submit.disabled=remaining>0;picker.disabled=false;picker.value='';
          }
        });
      }
      guide(row,'Choose a replacement file or edit its URL. A successful upload fills in the new path. Save the lesson to apply it. If a replacement model has a different shape or scale, import its matching annotations.');
      upload(entry.src?'Replace GLB model (up to 10 MiB)':'Upload GLB model (up to 10 MiB)','.glb',src);
      upload(entry.poster?'Replace thumbnail (up to 10 MiB)':'Upload thumbnail (up to 10 MiB)','.png,.jpg,.jpeg,.webp',poster);
      row.appendChild(button('Remove thumbnail',function(){poster.value='';dirty();}));
      var status=node('p',notes.length+' annotations','fine'),input=node('input');input.type='file';input.accept='.json,.html,.txt';input.setAttribute('aria-label','Import model annotations');
      input.addEventListener('change',async function(){
        var file=input.files[0];if(!file)return;
        try{
          if(file.size>256*1024)throw Error('Annotation file exceeds 256 KiB.');
          var text=await file.text(),next;
          if(/^[\s]*[\[{]/.test(text)){
            var parsed=JSON.parse(text);next=Array.isArray(parsed)?parsed:parsed.annotations;
          }else{
            var template=document.createElement('template');template.innerHTML=text;
            next=Array.from(template.content.querySelectorAll('[slot^="hotspot"], soma-note')).map(function(hotspot){
              var note={title:hotspot.getAttribute('title')||hotspot.querySelector('.HotspotAnnotation')?.textContent.trim()||hotspot.textContent.trim()||'Model annotation',text:hotspot.textContent.trim()};
              ['position','normal','surface','at'].forEach(function(key){var value=hotspot.getAttribute('data-'+key)||hotspot.getAttribute(key);if(value)note[key]=value;});return note;
            });
          }
          if(!Array.isArray(next)||!next.length||next.length>30)throw Error('Expected 1 to 30 hotspots in model-viewer HTML or annotation JSON.');
          notes=next;status.textContent=notes.length+' annotations imported';dirty();
        }catch(error){status.textContent=error.message;}
        input.value='';
      });
      var annotationLabel=node('label','Import or replace annotations');
      annotationLabel.appendChild(input);
      guide(row,'Choose the model-viewer hotspot export (.html), annotation JSON, or a .txt file containing either format. A successful import replaces the current markers.');
      row.append(annotationLabel,status,button('Clear annotations',function(){notes=[];status.textContent='0 annotations';dirty();}));
      var teaching=node('details'),summary=node('summary','Notes and fun fact for this model');
      teaching.appendChild(summary);
      var notesText=field(teaching,'Model notes',entry.notes,true),fact=field(teaching,'Fun fact',entry.fact,true);
      var legacyQuiz=entry.quiz||null;
      if(legacyQuiz){
        summary.textContent='Notes, fun fact and existing quiz for this model';
        teaching.appendChild(node('p',legacyQuiz.title));
        var moveQuiz=button('Move quiz to its own block',function(){
          if(list.children.length>=24){message('Remove a block before moving this quiz. The module supports up to 24 blocks.',true);return;}
          var viewerBlock=row.closest('.module-block-editor');
          list.insertBefore(add({...legacyQuiz,type:'quiz'},true),viewerBlock.nextElementSibling);
          legacyQuiz=null;
          summary.textContent='Notes and fun fact for this model';
          moveQuiz.previousElementSibling.remove();moveQuiz.remove();dirty();
        });
        teaching.appendChild(moveQuiz);
      }
      row.appendChild(teaching);
      if(removable)row.appendChild(button('Remove viewer',function(){if(parent.children.length>2){row.remove();dirty();}}));
      row.readModuleModel=function(){return {title:title.value,sourceType:sourceType.value,src:src.value,poster:poster.value,credit:credit.value,annotations:sourceType.value==='sketchfab'?[]:notes,notes:notesText.value,fact:fact.value,quiz:legacyQuiz};};
      parent.appendChild(row);
    }
    function makeStackRow(card,stack,name,expanded,onReorder){
      var header=node('div',undefined,'module-stack-header'),panel=node('div',undefined,'module-stack-panel');
      var toggle=button(name,function(){
        panel.hidden=!panel.hidden;
        toggle.setAttribute('aria-expanded',String(!panel.hidden));
      });
      panel.hidden=!expanded;
      toggle.setAttribute('aria-expanded',String(!!expanded));
      toggle.classList.add('module-stack-toggle');
      if(stack){
        var grip=node('button','⋮⋮','module-stack-grip');
        grip.type='button';
        grip.title='Drag to reorder or use the Up and Down arrow keys';
        grip.setAttribute('aria-label','Reorder '+name);
        grip.setAttribute('aria-describedby','moduleReorderHelp');
        var pointer=null,dragY=0,lastY=0,movingDown=true,grabOffset=0,wasOpen=false,frame=0;
        var animations=new Map();
        function moveBefore(sibling){
          if(sibling===card||sibling===card.nextElementSibling)return;
          var rows=Array.from(stack.children);
          var before=new Map(rows.map(function(row){return [row,row.getBoundingClientRect().top];}));
          animations.forEach(function(animation){animation.cancel();});animations.clear();
          stack.insertBefore(card,sibling);
          if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
            rows.forEach(function(row){
              if(row===card||!row.animate)return;
              var delta=before.get(row)-row.getBoundingClientRect().top;
              if(delta)animations.set(row,row.animate([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],{duration:180,easing:'ease-out'}));
            });
          }
          onReorder();
        }
        function updateDrag(){
          if(pointer===null)return;
          if(dragY!==lastY)movingDown=dragY>lastY;
          var sibling=movingDown?card.nextElementSibling:card.previousElementSibling;
          if(sibling){
            var rect=sibling.getBoundingClientRect();
            if((movingDown&&dragY>rect.top+rect.height/2)||(!movingDown&&dragY<rect.top+rect.height/2)){
              moveBefore(movingDown?sibling.nextElementSibling:sibling);
            }
          }
          lastY=dragY;
          card.style.transform='';
          var top=card.getBoundingClientRect().top;
          card.style.transform='translateY('+(dragY-grabOffset-top)+'px)';
        }
        function scrollDrag(){
          if(pointer===null)return;
          var edge=72,height=window.innerHeight;
          var amount=dragY<edge?-Math.ceil((edge-dragY)/5):dragY>height-edge?Math.ceil((dragY-height+edge)/5):0;
          if(amount){window.scrollBy(0,Math.max(-18,Math.min(18,amount)));updateDrag();}
          frame=window.requestAnimationFrame(scrollDrag);
        }
        function finishDrag(event){
          if(event.pointerId!==pointer)return;
          var captured=pointer;pointer=null;
          window.cancelAnimationFrame(frame);
          card.style.transform='';card.classList.remove('module-stack-dragging');
          panel.hidden=!wasOpen;toggle.setAttribute('aria-expanded',String(wasOpen));
          if(stack.hasPointerCapture(captured))stack.releasePointerCapture(captured);
          grip.focus();
        }
        grip.addEventListener('pointerdown',function(event){
          if(event.button!==0||pointer!==null)return;
          event.preventDefault();
          pointer=event.pointerId;dragY=lastY=event.clientY;
          grabOffset=event.clientY-card.getBoundingClientRect().top;
          wasOpen=!panel.hidden;panel.hidden=true;toggle.setAttribute('aria-expanded','false');
          // Capture on the stack so reparenting the dragged row cannot interrupt the drag.
          stack.setPointerCapture(pointer);
          card.classList.add('module-stack-dragging');
          frame=window.requestAnimationFrame(scrollDrag);
        });
        stack.addEventListener('pointermove',function(event){
          if(event.pointerId!==pointer)return;
          dragY=event.clientY;updateDrag();
        });
        stack.addEventListener('pointerup',finishDrag);
        stack.addEventListener('pointercancel',finishDrag);
        stack.addEventListener('lostpointercapture',finishDrag);
        grip.addEventListener('keydown',function(event){
          if(event.key==='ArrowUp'&&card.previousElementSibling){
            event.preventDefault();moveBefore(card.previousElementSibling);
          }else if(event.key==='ArrowDown'&&card.nextElementSibling){
            event.preventDefault();moveBefore(card.nextElementSibling.nextElementSibling);
          }else return;
          grip.focus();
        });
        header.appendChild(grip);
      }
      header.appendChild(toggle);
      guide(header,'Expand this block to edit. Drag its handle past another block to reorder it, or focus the handle and press the Up or Down arrow key. Save the lesson to apply changes.',name);
      card.append(header,panel);
      return {header,panel,toggle};
    }
    function add(block, expanded){
      block.id=block.id||'block-'+crypto.randomUUID();
      var labels={overview:'Overview','quick-facts':'Quick facts',concepts:'Key concepts',notes:'Detailed notes',research:'Research links',fact:'Fun fact',model:'Single viewer',comparison:'Side by side',grid:'Model grid',atom:'Atomic element explorer',quiz:'Quiz question'};
      var card=node('article',undefined,'module-block-editor');
      var name=labels[block.type],row=makeStackRow(card,list,name,expanded,dirty);
      var panel=row.panel,toggle=row.toggle;
      row.header.appendChild(button('Remove block',function(){card.remove();dirty();}));
      var title=field(panel,block.type==='quiz'?'Question':'Heading',block.title??(block.type==='quiz'?'':labels[block.type]));
      function updateTitle(){toggle.textContent=title.value.trim()&&title.value.trim()!==name?name+' · '+title.value.trim():name;}
      updateTitle();title.addEventListener('input',updateTitle);
      if(block.replaceOriginal)panel.appendChild(node('p',block.type==='notes'?'This block replaces the project study notes.':'This block replaces the project viewer.', 'fine'));
      if(['overview','notes','fact'].includes(block.type)){
        var text=field(panel,'Text',block.text,true);
        card.readModuleBlock=function(){return {type:block.type,title:title.value,text:text.value,replaceOriginal:block.replaceOriginal};};
      }else if(block.type==='quick-facts'||block.type==='concepts'){
        var items=field(panel,'One item per line',(block.items||[]).join('\n'),true);
        card.readModuleBlock=function(){return {type:block.type,title:title.value,items:items.value.split(/\r?\n/).map(function(value){return value.trim();}).filter(Boolean)};};
      }else if(block.type==='research'){
        var links=node('div');panel.appendChild(links);
        function addLink(entry){
          var row=node('fieldset');row.appendChild(node('legend','Research link'));
          var label=field(row,'Link label',entry.label),url=field(row,'HTTPS address',entry.url);
          url.type='url';
          row.readModuleLink=function(){return {label:label.value,url:url.value};};
          row.appendChild(button('Remove link',function(){row.remove();dirty();}));links.appendChild(row);
        }
        (block.links||[{}]).forEach(addLink);
        panel.appendChild(button('Add research link',function(){if(links.children.length<12){addLink({});dirty();}}));
        card.readModuleBlock=function(){return {type:'research',title:title.value,links:Array.from(links.children,function(row){return row.readModuleLink();})};};
      }else if(block.type==='atom'){
        var atomic=field(panel,'Starting atomic number (1–118)',block.element||1),atomNotes=field(panel,'Teaching notes',block.notes||'',true),switchLabel=node('label',undefined,'check'),switcher=node('input');atomic.type='number';atomic.min='1';atomic.max='118';switcher.type='checkbox';switcher.checked=block.allowSelection!==false;switchLabel.append(switcher,node('span','Allow learners to switch elements'));panel.appendChild(switchLabel);guide(panel,'Reusable simplified shell model. No uploaded file needed. Built-in element facts and isotope counts are reference data; your heading and teaching notes are editable here.');card.readModuleBlock=function(){return {type:'atom',title:title.value,element:Number(atomic.value),allowSelection:switcher.checked,notes:atomNotes.value};};
      }else if(block.type==='quiz'){
        var choices=field(panel,'Choices, one per line',(block.choices||[]).join('\n'),true),answer=field(panel,'Correct choice number',(block.answer??0)+1),explanation=field(panel,'Answer explanation',block.explanation,true);
        answer.type='number';answer.min='1';answer.max='5';
        card.readModuleBlock=function(){return {type:'quiz',title:title.value,choices:choices.value.split(/\r?\n/).map(function(value){return value.trim();}).filter(Boolean),answer:Number(answer.value)-1,explanation:explanation.value};};
      }else{
        var viewerPlacement;
        if(block.type==='model'){
          var placementLabel=node('label','Viewer placement');
          viewerPlacement=node('select');
          [['below','Below notes · full width'],['centered','Below notes · centered, medium width'],['beside','Beside notes · viewer on the right'],['beside-left','Beside notes · viewer on the left']].forEach(function(pair){
            var option=node('option',pair[1]);option.value=pair[0];viewerPlacement.appendChild(option);
          });
          viewerPlacement.value=block.viewerPlacement||'below';
          placementLabel.appendChild(viewerPlacement);panel.appendChild(placementLabel);
          guide(panel,'For either Beside notes option, place this viewer block immediately after a Detailed notes or Overview block. On smaller screens the viewer stacks below the notes. With no preceding notes block, it uses the full width. Centered gives the viewer a medium width below the content.');
        }
        var models=node('div');panel.appendChild(models);
        (block.models||Array.from({length:block.type==='model'?1:2},function(){return {};})).forEach(function(entry){modelField(models,entry,block.type==='grid');});
        if(block.type==='grid')panel.appendChild(button('Add viewer',function(){if(models.children.length<6){modelField(models,{},true);dirty();}}));
        card.readModuleBlock=function(){return {type:block.type,title:title.value,models:Array.from(models.children,function(row){return row.readModuleModel();}),...(viewerPlacement?{viewerPlacement:viewerPlacement.value}:{}),replaceOriginal:block.replaceOriginal};};
      }
      var bookmarkLabel=node('label',undefined,'check'),bookmark=node('input');
      bookmark.type='checkbox';bookmark.checked=block.bookmarkable!==false;
      bookmarkLabel.append(bookmark,node('span','Allow bookmarking this block'));panel.appendChild(bookmarkLabel);
      guide(panel,'Signed-in learners can save a direct link to this block when enabled. Its link remains attached when you reorder it.','Block bookmarks');
      var read=card.readModuleBlock;
      card.readModuleBlock=function(){return {...read(),id:block.id,bookmarkable:bookmark.checked};};
      list.appendChild(card);return card;
    }
    $('addModuleBlock').addEventListener('click',function(){if(list.children.length<24){var card=add({type:$('moduleBlockType').value},true);card.querySelector('input').focus();dirty();}});
    $('lessonPage').addEventListener('change',function(){targetOptions('');});
    var preview=$('modulePreview');
    $('previewModule').addEventListener('click',function(){
      var lesson=lessons.find(function(item){return item.key===selectedKey;});
      if(!lesson){message('Save the module before opening its preview.',true);return;}
      var frame=node('iframe');
      frame.title='Saved module preview';
      frame.src='../'+lesson.page+'?modulePreview='+encodeURIComponent(lesson.id)+'&saved='+Date.now()+'#'+encodeURIComponent(lesson.id);
      var narrow=button('Phone width',function(){frame.classList.add('module-preview-narrow');});
      var wide=button('Full width',function(){frame.classList.remove('module-preview-narrow');});
      var close=button('Close preview',function(){preview.hidden=true;preview.replaceChildren();});
      preview.replaceChildren(narrow,wide,close,frame);preview.hidden=false;
    });
    return {
      populate:function(lesson){originalEditor(lesson);preview.hidden=true;preview.replaceChildren();list.replaceChildren();savedBlockRows=editableBlocks(lesson).map(function(block,index){return add({...block,id:block.id||lesson.id+'-section-'+index},false);});placement.hidden=!lesson.id?.startsWith('custom-');targetOptions(lesson.placement?.target);position.value=lesson.placement?.mode||'after';},
      searchOriginalPage:searchOriginalPage,revealSearchResult:revealSearchResult,
      read:function(){return {originalEdits:originalEdits,originalOrder:originalOrder,blocks:Array.from(list.children,function(card){return card.readModuleBlock();}),placement:!placement.hidden&&target.value?{target:target.value,mode:position.value}:undefined};}
    };
  }
  var moduleEditor=moduleControls();
  var selectedLessonKind;
  function populateLesson(lesson){
    $('topicBadge').hidden=!lesson.id?.startsWith('custom-');
    $('topicBadgeLabel').value=lesson.badge?.label||'';
    $('topicBadgeIcon').value=lesson.badge?.icon||'flask';
    $('lessonRevisions')?.replaceChildren();
    selectedLessonKind=lesson.kind;
    selectedKey=lesson.key;$('lessonPage').value=lesson.page;$('lessonPage').disabled=lessons.some(function(item){return item.key===lesson.key;});
    if($('lessonDestination'))$('lessonDestination').hidden=$('lessonPage').disabled;
    $('lessonTitle').value=lesson.title||'';$('lessonPublished').checked=lesson.published!==false;
    if(moduleEditor)moduleEditor.populate(lesson);
    $('previewLesson').href='../'+lesson.key;$('resetLesson').disabled=false;
  }

  function draftKey(){var who=session()?.user?.id||session()?.user?.email||'admin';return 'somaLessonDraft:'+who+':'+selectedKey;}
  function lessonSnapshot(){return {key:selectedKey,id:selectedKey.split('#')[1],page:$('lessonPage').value,title:$('lessonTitle').value,kind:selectedLessonKind,published:$('lessonPublished').checked,badge:{label:$('topicBadgeLabel').value,icon:$('topicBadgeIcon').value},...moduleEditor?.read()};}
  var draftTimer;
  function storeDraft(){if(!selectedKey||!dirtyForms.has($('lessonForm')))return;try{sessionStorage.setItem(draftKey(),JSON.stringify({time:Date.now(),lesson:lessonSnapshot()}));}catch{}}
  $('lessonForm').addEventListener('input',function(){clearTimeout(draftTimer);draftTimer=setTimeout(storeDraft,600);});
  $('lessonForm').addEventListener('change',function(){clearTimeout(draftTimer);draftTimer=setTimeout(storeDraft,600);});
  window.addEventListener('pagehide',storeDraft);
  var draftTools=node('div',undefined,'admin-draft-tools'),restoreDraft=node('button','Recover browser draft'),clearDraft=node('button','Delete browser draft'),checkContent=node('button','Check content'),validation=node('div');
  [restoreDraft,clearDraft,checkContent].forEach(function(b){b.type='button';});validation.setAttribute('role','status');draftTools.append(restoreDraft,clearDraft,checkContent,validation);$('lessonForm').prepend(draftTools);
  restoreDraft.addEventListener('click',function(){try{var saved=JSON.parse(sessionStorage.getItem(draftKey())||'null');if(!saved||Date.now()-saved.time>7*86400000){validation.textContent='No recent browser draft for this lesson.';return;}if(confirm('Recover this browser draft? It will not publish until you save.')){populateLesson(saved.lesson);formState($('lessonForm'),'Recovered draft — review before saving',true);}}catch{validation.textContent='Draft could not be recovered.';}});
  clearDraft.addEventListener('click',function(){sessionStorage.removeItem(draftKey());validation.textContent='Browser draft deleted.';});
  function validateContent(lesson){var issues=[];if(!lesson.title.trim())issues.push('Add a topic title.');
   (lesson.blocks||[]).forEach(function(b,i){var prefix='Block '+(i+1)+': ';if(['notes','overview','fact'].includes(b.type)&&!b.text?.trim())issues.push(prefix+'add text.');if(['quick-facts','concepts'].includes(b.type)&&(!b.items?.length||b.items.some(x=>!x.trim())))issues.push(prefix+'add non-empty list items.');if(b.type==='research'&&!b.links?.length)issues.push(prefix+'add research links.');
    if(b.type==='quiz'&&(!b.title?.trim()||!b.choices||b.choices.length<2||b.choices.some(x=>!x.trim())||!Number.isInteger(b.answer)||b.answer<0||b.answer>=b.choices.length))issues.push(prefix+'complete the question, choices and correct answer.');
    if(['model','comparison','grid'].includes(b.type)){if(!b.models?.length)issues.push(prefix+'add a model.');(b.models||[]).forEach(function(m){if(!m.src?.trim())issues.push(prefix+'model source is empty.');});}
    (b.links||[]).forEach(function(l){try{if(new URL(l.url).protocol!=='https:')throw Error();}catch{issues.push(prefix+'research link must use HTTPS.');}});
   });return issues;}
  async function checkLesson(){var lesson=lessonSnapshot(),issues=validateContent(lesson);var paths=new Set();(lesson.blocks||[]).forEach(function(b){(b.models||[]).forEach(function(m){[m.src,m.poster].filter(Boolean).forEach(function(src){try{var u=new URL(src,location.origin+'/');if(u.origin===location.origin)paths.add(u.pathname);}catch{}});});});
   for(var path of Array.from(paths).slice(0,24)){try{var response=await fetch(path,{method:'HEAD',signal:AbortSignal.timeout(5000)});if(!response.ok||/text\/html/.test(response.headers.get('content-type')||''))issues.push('A local model or thumbnail is unavailable.');}catch{issues.push('A local asset could not be checked.');}}
   validation.textContent=issues.length?issues.join(' '):'Checks passed. External research/Sketchfab availability needs manual review.';return issues;}
  checkContent.addEventListener('click',function(){perform(checkLesson,checkContent);});
  $('lessonForm').addEventListener('submit',function(event){var issues;try{issues=validateContent(lessonSnapshot());}catch{issues=['Complete the content fields.'];}if($('lessonPublished').checked&&issues.length){event.preventDefault();event.stopImmediatePropagation();validation.textContent=issues.join(' ');validation.setAttribute('tabindex','-1');validation.focus();}},true);
  var monitor=node('article',undefined,'panel'),monitorTitle=node('h2','Errors and alerts'),monitorRefresh=node('button','Refresh error summary'),monitorBody=node('div');monitorRefresh.type='button';monitorBody.setAttribute('role','status');monitor.append(monitorTitle,monitorRefresh,monitorBody);$('overview').appendChild(monitor);
  monitorRefresh.addEventListener('click',function(){perform(async function(){var report=await api('monitoring');monitorBody.replaceChildren(node('p',report.scope),node('p',report.alertsConfigured?'Webhook alerts configured.':'Alerts need MONITOR_ALERT_URL and optional MONITOR_ALERT_TOKEN server secrets.'));Object.entries(report.totals).forEach(function(pair){monitorBody.appendChild(node('p',pair[0]+': '+pair[1]));});if(!report.recent.length)monitorBody.appendChild(node('p','No recorded events on this instance.'));report.recent.slice(0,20).forEach(function(r){monitorBody.appendChild(node('p',r.time+' · '+r.event+' · '+(r.status||'—')));});},monitorRefresh);});
  var lessonSubject=$('lessonSubject');
  if(lessonSubject){
    Array.from($('lessonPage').children).forEach(function(subject){
      var option=node('option',subject.textContent);option.value=subject.value;lessonSubject.appendChild(option);
    });
  }
  function listLessons(page,key){
    var picker=$('lessonChoice');picker.replaceChildren();
    var items=lessons.filter(function(lesson){return lesson.page===page;});
    items.forEach(function(lesson){
      var option=node('option',lesson.title+(lesson.published?'':' (hidden)'));
      option.value=lesson.key;picker.appendChild(option);
    });
    var chosen=items.find(function(lesson){return lesson.key===key;})||items[0];
    picker.disabled=!chosen;
    if(!chosen){
      var empty=node('option','No topics in this subject');empty.value='';picker.appendChild(empty);
    }
    if(chosen)picker.value=chosen.key;
    return chosen;
  }
  function showSubject(page,key){
    if(lessonSubject)lessonSubject.value=page;
    var chosen=listLessons(page,key);
    if(!chosen)$('lessonPage').value=page;
    $('lessonForm').hidden=!chosen;
    if(chosen)populateLesson(chosen);
    else selectedKey='';
  }
  var contentSearch=$('adminContentSearch'),searchTimer,searchVersion=0,searchIndex;
  function resetContentSearch(){
    searchVersion++;clearTimeout(searchTimer);searchIndex=null;
    if(contentSearch.value.trim())scheduleContentSearch();
  }
  function buildContentSearch(){
    var entries=[],topicsByPage=new Map();
    function textValues(value){
      if(typeof value==='string')return [value];
      if(!value||typeof value!=='object')return [];
      return Object.entries(value).flatMap(function(pair){return ['type','sourceType'].includes(pair[0])?[]:textValues(pair[1]);});
    }
    lessons.forEach(function(lesson){
      entries.push({lesson:lesson,title:'Topic title',text:lesson.title});
      editableBlocks(lesson).forEach(function(block,index){
        entries.push({lesson:lesson,title:block.title||block.type,text:textValues(block).join(' '),block:index});
      });
      if(!lesson.id?.startsWith('custom-')){
        if(!topicsByPage.has(lesson.page))topicsByPage.set(lesson.page,[]);
        topicsByPage.get(lesson.page).push(lesson);
      }
    });
    return Promise.allSettled(Array.from(topicsByPage,function(pair){return moduleEditor.searchOriginalPage(pair[0],pair[1]);})).then(function(pages){
      var incomplete=false;
      pages.forEach(function(page){
        if(page.status==='fulfilled')entries=entries.concat(page.value);
        else incomplete=true;
      });
      return {entries:entries,incomplete:incomplete};
    });
  }
  function scheduleContentSearch(){
    clearTimeout(searchTimer);
    var version=++searchVersion,query=contentSearch.value.trim().toLowerCase();
    var status=$('adminContentSearchStatus'),results=$('adminContentSearchResults');
    results.replaceChildren();results.hidden=true;
    status.textContent=query.length===1?'Type at least two characters.':'';
    if(query.length<2)return;
    searchTimer=setTimeout(async function(){
      status.textContent='Searching subjects…';
      var index=searchIndex||(searchIndex=buildContentSearch());
      var data=await index;
      if(version!==searchVersion)return;
      if(data.incomplete)searchIndex=null;
      var terms=query.split(/\s+/);
      var matches=data.entries.map(function(entry){
        var text=entry.text.toLowerCase(),label=entry.title.toLowerCase();
        var searchable=text+' '+label;
        var score=terms.every(function(term){return searchable.includes(term);})?
          1+Number(text.includes(query))*2+Number(label.includes(query))+Number(entry.title==='Topic title')*4:0;
        return {entry:entry,score:score};
      }).filter(function(match){return match.score;}).sort(function(a,b){return b.score-a.score;});
      status.textContent=(matches.length?('Showing '+Math.min(matches.length,15)+' of '+matches.length+' matches.'):'No matching content.')+
        (data.incomplete?' Some original pages could not be searched. Try again shortly.':'');
      results.hidden=!matches.length;
      matches.slice(0,15).forEach(function(match){
        var entry=match.entry,lesson=entry.lesson;
        var subject=Array.from(lessonSubject.children).find(function(option){return option.value===lesson.page;});
        var item=node('li'),open=node('button',undefined,'admin-content-result');
        open.type='button';
        var start=entry.text.toLowerCase().indexOf(terms[0]);
        var excerptStart=Math.max(0,start-30);
        var excerpt=entry.text.slice(excerptStart,excerptStart+140).trim();
        open.append(node('strong',(subject?.textContent||lesson.subject||lesson.page)+' / '+lesson.title),
          node('span',entry.title+' · '+(excerptStart?'…':'')+excerpt+(entry.text.length>excerptStart+140?'…':'')));
        open.addEventListener('click',function(){
          if(selectedKey!==lesson.key){
            if(!discardChanges($('lessonForm')))return;
            showSubject(lesson.page,lesson.key);
          }
          results.hidden=true;
          moduleEditor.revealSearchResult(entry);
        });
        item.appendChild(open);results.appendChild(item);
      });
    },180);
  }
  if(contentSearch){
    contentSearch.addEventListener('input',scheduleContentSearch);
    contentSearch.addEventListener('focus',function(){
      var results=$('adminContentSearchResults');
      if(results.children.length)results.hidden=false;
    });
    contentSearch.addEventListener('keydown',function(event){
      var results=$('adminContentSearchResults');
      if(event.key==='Escape'){results.hidden=true;return;}
      if(event.key==='ArrowDown'&&!results.hidden){event.preventDefault();results.querySelector('button')?.focus();}
    });
  }
  async function loadContent(key){
    var data=await api('content');
    lessons=data.lessons.sort(function(a,b){return a.title.localeCompare(b.title);});
    if(contentSearch)resetContentSearch();
    var chosen=lessons.find(function(lesson){return lesson.key===(key||selectedKey);});
    showSubject(chosen?.page||lessonSubject?.value||lessons[0]?.page||$('lessonPage').value,chosen?.key);
  }
  async function loadSettings(){var result=await api('settings');for(var key of ['signupEnabled','assistantEnabled','miniGameEnabled','analyticsEnabled'])$(key).checked=result.settings[key];$('announcement').value=result.settings.announcement;}
  async function loadFeedback(){var data=await api('feedback'),list=$('feedbackItems');list.replaceChildren();data.feedback.forEach(function(item){var card=node('article',undefined,'announcement-entry'),select=node('select');card.append(node('h3',item.category+' · '+item.page),node('p',item.message,'announcement-copy'),node('p',utc(item.createdAt)+' UTC'+(item.email?' · Contact: '+item.email:''),'fine'));select.setAttribute('aria-label','Status for feedback '+item.id);['new','reviewed','resolved'].forEach(function(status){var option=node('option',status);option.value=status;select.appendChild(option);});select.value=item.status;select.addEventListener('change',function(){perform(async function(){await api('feedback','PATCH',{id:item.id,status:select.value});item.status=select.value;},select).finally(function(){select.value=item.status;});});card.appendChild(select);list.appendChild(card);});if(!data.feedback.length)list.appendChild(node('p','No feedback received yet.','muted'));}
  async function loadAudit(){var result=await api('audit');$('auditRows').replaceChildren();result.entries.forEach(function(entry){$('auditRows').appendChild(tableRow([utc(entry.createdAt),entry.actor_name||entry.actor_id,entry.action.replace(/_/g,' '),entry.target,JSON.stringify(entry.details)]));});if(!result.entries.length)emptyRow($('auditRows'),5,'No administrative activity yet.');}
  async function showTab(tab){if(tab!=='ads')stopAdPreview();activeTab=tab;document.querySelectorAll('.admin-section').forEach(function(section){section.hidden=section.id!==tab;});document.querySelectorAll('[data-tab]').forEach(function(button){if(button.dataset.tab===tab)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});$('pageTitle').textContent={feedback:'Feedback',overview:'Overview',users:'Accounts',content:'Lessons & models',settings:'Site controls',announcements:'Announcements',ads:'Ads & performance',audit:'Activity log'}[tab];
    if(tab==='overview'){renderOverview(await api('overview'));await checkServices();}if(tab==='feedback')await loadFeedback();if(tab==='users')await loadUsers();if(tab==='content')await loadContent();if(tab==='settings')await loadSettings();if(tab==='audit')await loadAudit();if(tab==='announcements')await loadAnnouncements();if(tab==='ads')await loadAds();}
  document.querySelectorAll('[data-tab]').forEach(function(button){button.addEventListener('click',function(){if(button.dataset.tab===activeTab)return;if(discardChanges())perform(function(){return showTab(button.dataset.tab);});});});
  $('refresh').addEventListener('click',function(){if(discardChanges())perform(function(){return showTab(activeTab);},this);});

  $('logout').addEventListener('click',function(){if(!discardChanges())return;perform(async function(){try{await api('logout','POST',{});}finally{sessionStorage.removeItem('somaAdminSession');location.replace('login.html');}},this);});
  $('userSearch').addEventListener('submit',function(event){event.preventDefault();userPage=1;perform(loadUsers);});
  $('previousUsers').addEventListener('click',function(){userPage=Math.max(1,userPage-1);perform(loadUsers);});$('nextUsers').addEventListener('click',function(){userPage++;perform(loadUsers);});
  lessonSubject?.addEventListener('change',function(){
    if(!discardChanges($('lessonForm'))){this.value=$('lessonPage').value;return;}
    showSubject(this.value);
  });
  $('lessonChoice').addEventListener('change',function(){if(!discardChanges($('lessonForm'))){this.value=selectedKey;return;}populateLesson(lessons.find(function(lesson){return lesson.key===$('lessonChoice').value;}));});
  $('newLesson').addEventListener('click',function(){if(!discardChanges($('lessonForm')))return;var id='custom-'+crypto.randomUUID(),page=lessonSubject?.value||$('lessonPage').value;$('lessonForm').hidden=false;populateLesson({key:page+'#'+id,id,page,notes:[],published:false,kind:'topic'});$('lessonTitle').focus();formState($('lessonForm'),'Unsaved changes',true);});
  $('lessonForm').addEventListener('submit',function(event){event.preventDefault();perform(async function(){var id=selectedKey.split('#')[1],key=$('lessonPage').value+'#'+id;await api('content','PUT',{key,title:$('lessonTitle').value,notes:[],kind:selectedLessonKind,badge:!$('topicBadge').hidden&&$('topicBadgeLabel').value.trim()?{label:$('topicBadgeLabel').value.trim(),icon:$('topicBadgeIcon').value}:undefined,published:$('lessonPublished').checked,...moduleEditor?.read()});await loadContent(key);message('Lesson saved. Open Preview lesson to review the public page.');},this.querySelector('[type=submit]'));});
  $('loadRevisions').addEventListener('click',function(){
    var button=this,key=selectedKey,holder=$('lessonRevisions');
    perform(async function(){
      var data=await api('content/revisions','POST',{key:key});
      if(selectedKey!==key)return;
      holder.replaceChildren();
      data.revisions.forEach(function(revision){
        var row=node('details'),summary=node('summary',new Date(revision.createdAt).toLocaleString()+' · '+revision.lesson.title);
        var preview=node('div',undefined,'revision-preview');
        preview.append(node('p',revision.lesson.published?'Published version':'Hidden version'));
        function describe(value,label){
          if(value===null||value===undefined||value==='')return;
          if(typeof value==='string'||typeof value==='number'||typeof value==='boolean'){
            preview.append(node('strong',label),node('p',String(value)));return;
          }
          Object.entries(value).forEach(function(pair){describe(pair[1],Array.isArray(value)?label+' '+(Number(pair[0])+1):pair[0]);});
        }
        describe(revision.lesson.notes,'Study notes');
        describe(revision.lesson.blocks,'Block');
        describe(revision.lesson.originalEdits,'Original field');
        if(revision.lesson.modelSrc)describe(revision.lesson.modelSrc,'Model');
        var restore=node('button','Restore this version');restore.type='button';
        restore.addEventListener('click',function(){
          if(!discardChanges($('lessonForm'))||!confirm('Restore this saved version? Its saved publication state will also be restored.'))return;
          perform(async function(){
            await api('content/restore','POST',{key:key,revision:revision.id});
            await loadContent(key);holder.replaceChildren();message('Saved version restored as a new revision.');
          },restore);
        });
        row.append(summary,preview,restore);holder.appendChild(row);
      });
      if(!data.revisions.length)holder.appendChild(node('p','No saved revisions yet.'));
    },button);
  });
  $('resetLesson').addEventListener('click',function(){if(!confirm('Restore the project version? Dashboard edits will be removed. A dashboard-created lesson will be removed.'))return;perform(async function(){await api('content','DELETE',{key:selectedKey});selectedKey='';await loadContent();message('Project version restored.');},this);});
  $('settingsForm').addEventListener('submit',function(event){event.preventDefault();var input={announcement:$('announcement').value};for(var key of ['signupEnabled','assistantEnabled','miniGameEnabled','analyticsEnabled'])input[key]=$(key).checked;perform(async function(){await api('settings','PATCH',input);message('Site controls saved. Public pages pick them up on their next load.');},this.querySelector('[type=submit]'));});
  $('exportReport').addEventListener('click',function(){if(!report)return;var url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),link=node('a');link.href=url;link.download='soma-usage-'+new Date().toISOString().slice(0,10)+'.json';link.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);});
  perform(async function(){var saved=session();if(!saved||saved.expiresAt<Date.now()){location.replace('login.html');return;}var data=await api('me');if(/^#[a-f\d]{6}$/i.test(data.user.themeColor||'')){var accent=data.user.themeColor;document.body.style.setProperty('--brand-primary',accent);var channels=[1,3,5].map(function(i){var v=parseInt(accent.slice(i,i+2),16)/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);});document.body.style.setProperty('--brand-ink',channels[0]*.2126+channels[1]*.7152+channels[2]*.0722>.179?'#0f172a':'#fff');}$('adminName').textContent='SIGNED IN AS '+data.user.name;$('loading').hidden=true;$('dashboard').hidden=false;await showTab('overview');}).catch(function(){});
}());
