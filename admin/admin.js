(function(){
  'use strict';
  var isLogin=document.body.dataset.adminPage==='login',activeTab='overview',userPage=1,lessons=[],selectedKey='',report;
  var $=function(id){return document.getElementById(id);};
  function session(){try{return JSON.parse(sessionStorage.getItem('somaAdminSession')||'null');}catch{return null;}}
  function message(text,error){$('status').textContent=text||'';$('status').dataset.state=error?'error':'success';if(error&&$('loading')&&!$('loading').hidden)$('loading').textContent=text;}
  async function api(path,method,data){
    var saved=session(),headers={'Content-Type':'application/json'};
    if(saved?.token)headers.Authorization='Bearer '+saved.token;
    var response=await fetch('/api/admin/'+path,{method:method||'GET',headers,credentials:'omit',cache:'no-store',...(data?{body:JSON.stringify(data)}:{})});
    var result=await response.json().catch(function(){return {};});
    if(!response.ok){if(response.status===401&&!isLogin){sessionStorage.removeItem('somaAdminSession');location.replace('login.html');}throw Error(result.error||'The request could not be completed.');}
    return result;
  }
  function node(tag,text,className){var element=document.createElement(tag);if(text!==undefined)element.textContent=String(text);if(className)element.className=className;return element;}
  async function perform(action,button){if(button)button.disabled=true;message('');try{await action();}catch(error){message(error.message,true);}finally{if(button)button.disabled=false;}}
  function tableRow(values){var row=node('tr');values.forEach(function(value){var cell=node('td');if(value instanceof Node)cell.appendChild(value);else cell.textContent=String(value??'—');row.appendChild(cell);});return row;}
  function emptyRow(body,columns,text){var row=node('tr'),cell=node('td',text);cell.colSpan=columns;row.appendChild(cell);body.appendChild(row);}
  function utc(value){return value?new Date(value).toISOString().replace('T',' ').slice(0,16):'—';}
  function theme(){var value='light';try{value=localStorage.getItem('theme')||'light';}catch{}document.body.dataset.theme=value==='dark'?'dark':'light';}
  theme();
  if(isLogin){
    $('adminLogin').addEventListener('submit',function(event){event.preventDefault();var button=this.querySelector('button');perform(async function(){
      var result=await api('login','POST',{email:$('email').value,password:$('password').value});
      $('password').value='';sessionStorage.setItem('somaAdminSession',JSON.stringify({token:result.token,expiresAt:result.expiresAt}));location.replace('index.html');
    },button);});return;
  }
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
  async function loadUsers(){
    var data=await api('users?search='+encodeURIComponent($('searchUsers').value)+'&page='+userPage);$('userRows').replaceChildren();
    data.users.forEach(function(user){var identity=node('div',user.name);identity.appendChild(node('small',user.email));var access=node('span','Protected');
      if(user.role!=='admin'){access=node('button',user.status==='active'?'Suspend':'Restore');access.type='button';access.addEventListener('click',function(){if(!confirm((user.status==='active'?'Suspend access for ':'Restore access for ')+user.email+'?'))return;perform(async function(){await api('users','PATCH',{id:user.id,status:user.status==='active'?'suspended':'active'});await loadUsers();message('Account access updated.');},access);});}
      $('userRows').appendChild(tableRow([identity,user.role,user.status,utc(user.createdAt),access]));});
    if(!data.users.length)emptyRow($('userRows'),5,'No matching accounts.');
    $('userCount').textContent=data.total+' accounts · page '+data.page;$('previousUsers').disabled=data.page<=1;$('nextUsers').disabled=data.page*data.pageSize>=data.total;
  }
  function populateLesson(lesson){
    selectedKey=lesson.key;$('lessonPage').value=lesson.page;$('lessonPage').disabled=lessons.some(function(item){return item.key===lesson.key;});
    $('lessonTitle').value=lesson.title||'';$('lessonNotes').value=(lesson.notes||[]).join('\n\n');$('modelSrc').value=lesson.modelSrc||'';$('modelPoster').value=lesson.poster||'';$('lessonPublished').checked=lesson.published!==false;
    $('previewLesson').href='../'+lesson.key;$('resetLesson').disabled=false;
  }
  async function loadContent(key){var data=await api('content');lessons=data.lessons;$('lessonChoice').replaceChildren();lessons.sort(function(a,b){return a.page.localeCompare(b.page)||a.title.localeCompare(b.title);}).forEach(function(lesson){var option=node('option',(lesson.subject||lesson.page)+' · '+lesson.title+(lesson.published?'':' (hidden)'));option.value=lesson.key;$('lessonChoice').appendChild(option);});var chosen=lessons.find(function(lesson){return lesson.key===(key||selectedKey);})||lessons[0];if(chosen){$('lessonChoice').value=chosen.key;populateLesson(chosen);}}
  async function loadSettings(){var result=await api('settings');for(var key of ['signupEnabled','assistantEnabled','miniGameEnabled','analyticsEnabled'])$(key).checked=result.settings[key];$('announcement').value=result.settings.announcement;}
  async function loadAudit(){var result=await api('audit');$('auditRows').replaceChildren();result.entries.forEach(function(entry){$('auditRows').appendChild(tableRow([utc(entry.createdAt),entry.actor_name||entry.actor_id,entry.action.replace(/_/g,' '),entry.target,JSON.stringify(entry.details)]));});if(!result.entries.length)emptyRow($('auditRows'),5,'No administrative activity yet.');}
  async function showTab(tab){activeTab=tab;document.querySelectorAll('.admin-section').forEach(function(section){section.hidden=section.id!==tab;});document.querySelectorAll('[data-tab]').forEach(function(button){if(button.dataset.tab===tab)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});$('pageTitle').textContent={overview:'Overview',users:'Accounts',content:'Lessons & models',settings:'Site controls',audit:'Activity log'}[tab];
    if(tab==='overview')renderOverview(await api('overview'));if(tab==='users')await loadUsers();if(tab==='content')await loadContent();if(tab==='settings')await loadSettings();if(tab==='audit')await loadAudit();}
  document.querySelectorAll('[data-tab]').forEach(function(button){button.addEventListener('click',function(){perform(function(){return showTab(button.dataset.tab);});});});
  $('refresh').addEventListener('click',function(){perform(function(){return showTab(activeTab);},this);});
  $('themeToggle').addEventListener('click',function(){document.body.dataset.theme=document.body.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('theme',document.body.dataset.theme);}catch{}});
  $('logout').addEventListener('click',function(){perform(async function(){try{await api('logout','POST',{});}finally{sessionStorage.removeItem('somaAdminSession');location.replace('login.html');}},this);});
  $('userSearch').addEventListener('submit',function(event){event.preventDefault();userPage=1;perform(loadUsers);});
  $('previousUsers').addEventListener('click',function(){userPage=Math.max(1,userPage-1);perform(loadUsers);});$('nextUsers').addEventListener('click',function(){userPage++;perform(loadUsers);});
  $('lessonChoice').addEventListener('change',function(){populateLesson(lessons.find(function(lesson){return lesson.key===$('lessonChoice').value;}));});
  $('newLesson').addEventListener('click',function(){var id='custom-'+crypto.randomUUID();populateLesson({key:$('lessonPage').value+'#'+id,id,page:$('lessonPage').value,notes:[],published:true});$('lessonTitle').focus();});
  $('lessonForm').addEventListener('submit',function(event){event.preventDefault();perform(async function(){var id=selectedKey.split('#')[1],key=$('lessonPage').value+'#'+id;await api('content','PUT',{key,title:$('lessonTitle').value,notes:$('lessonNotes').value.split(/\n\s*\n/).filter(function(note){return note.trim();}),modelSrc:$('modelSrc').value,poster:$('modelPoster').value,published:$('lessonPublished').checked});await loadContent(key);message('Lesson saved. Open Preview lesson to review the public page.');},this.querySelector('[type=submit]'));});
  $('resetLesson').addEventListener('click',function(){if(!confirm('Restore the project version? Dashboard edits will be removed. A dashboard-created lesson will be removed.'))return;perform(async function(){await api('content','DELETE',{key:selectedKey});selectedKey='';await loadContent();message('Project version restored.');},this);});
  $('settingsForm').addEventListener('submit',function(event){event.preventDefault();var input={announcement:$('announcement').value};for(var key of ['signupEnabled','assistantEnabled','miniGameEnabled','analyticsEnabled'])input[key]=$(key).checked;perform(async function(){await api('settings','PATCH',input);message('Site controls saved. Public pages pick them up on their next load.');},this.querySelector('[type=submit]'));});
  $('exportReport').addEventListener('click',function(){if(!report)return;var url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),link=node('a');link.href=url;link.download='soma-usage-'+new Date().toISOString().slice(0,10)+'.json';link.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);});
  perform(async function(){var saved=session();if(!saved||saved.expiresAt<Date.now()){location.replace('login.html');return;}var data=await api('me');if(/^#[a-f\d]{6}$/i.test(data.user.themeColor||'')){var accent=data.user.themeColor;document.body.style.setProperty('--brand-primary',accent);var channels=[1,3,5].map(function(i){var v=parseInt(accent.slice(i,i+2),16)/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);});document.body.style.setProperty('--brand-ink',channels[0]*.2126+channels[1]*.7152+channels[2]*.0722>.179?'#0f172a':'#fff');}$('adminName').textContent='SIGNED IN AS '+data.user.name;$('loading').hidden=true;$('dashboard').hidden=false;await showTab('overview');}).catch(function(){});
}());
