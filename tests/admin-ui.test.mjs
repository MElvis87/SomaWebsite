import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
const code=await readFile('admin/admin.js','utf8');
const settle=async()=>{await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));};
async function dashboard({login=false,authenticated=true,confirmAnswer=true,originalHTML}={}){
  const dom=makeDOM(await readFile('admin/'+(login?'login':'index')+'.html','utf8')),calls=[],storage=new Map();let redirected;
  if(!login)storage.set('somaAdminSession',JSON.stringify({token:'a'.repeat(64),expiresAt:Date.now()+60000}));
  if(originalHTML){const create=dom.document.createElement;dom.document.createElement=function(tag){const n=create(tag);if(tag==='template')Object.defineProperty(n,'innerHTML',{set(){n.content=makeDOM(originalHTML).document.body;function tags(el){el.tagName=el.tag.toUpperCase();el.children.forEach(tags);}tags(n.content);}});return n;};}
  const state={settings:{signupEnabled:true,assistantEnabled:true,miniGameEnabled:true,analyticsEnabled:true,announcement:''},lessons:[{key:'3dgeo.html#collapseOne',id:'collapseOne',page:'3dgeo.html',subject:'Geography',title:'Mountains',notes:['Original note'],published:true}],users:[{id:'learner',name:'<img onerror=bad>',email:'learner@example.test',role:'premium',status:'active',createdAt:'2026-01-01T00:00:00Z'}]};
  state.ads=[{id:'legacy-1',title:'Original ad',type:'image/jpeg',src:'assets/ads/ad-1.jpg',alt:'Advertisement',href:'',pages:['3dbio.html'],active:true,archived:false}];state.adSettings={enabled:true,interval:20,duration:5};
  const timers=new Map(),windowEvents={};let timerId=0;
  const local={getItem:()=> 'dark',setItem(){}};
  const context={AbortSignal,document:dom.document,Node:dom.Element,localStorage:local,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{replace:url=>redirected=url},crypto,URL,Blob,setTimeout:(fn,ms)=>{var id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),window:{requestAnimationFrame:()=>1,cancelAnimationFrame(){},innerHeight:800,scrollBy(){},addEventListener:(name,fn)=>windowEvents[name]=fn},confirm:()=>confirmAnswer,
    fetch:async(url,options)=>{if(originalHTML&&String(url).startsWith('../'))return new Response(originalHTML);const path=new URL(url,'https://soma.test').pathname.replace('/api/admin/',''),input=typeof options.body==='string'?JSON.parse(options.body):null;calls.push({path,options,input});let response={};if(state.pending)await state.pending;if(state.failPath===path||(state.failReadPath===path&&options.method==='GET'))return new Response(JSON.stringify({error:'Save rejected. Please try again.'}),{status:503});
      if(!authenticated)return new Response(JSON.stringify({error:'Administrator access is required.'}),{status:401});
      if(path==='login')response={token:'b'.repeat(64),expiresAt:Date.now()+3600000};
      if(path==='me')response={user:{name:'Owner',email:'owner@example.test'}};
      if(path==='overview')response={totals:{accounts:2,active:2,suspended:0},traffic:[],registrations:[],ai:[]};
      if(path==='users'){if(input)state.users[0].status=input.status;response={users:state.users,total:1,page:1,pageSize:25};}
      if(path==='content'){if(input){state.lessons=[{...state.lessons[0],...input}];}response={lessons:state.lessons};}
      if(path==='settings'){if(input)Object.assign(state.settings,input);response={settings:state.settings};}
      if(path==='announcements')response={announcements:[]};
      if(path==='ads'){if(input){if(options.method==='DELETE')state.ads[0].archived=true;else Object.assign(state.ads[0],input);}response={ads:state.ads,settings:state.adSettings,stats:[{id:'legacy-1',day:'2026-12-08',page:'3dbio.html',event:'view',count:10},{id:'legacy-1',day:'2026-12-08',page:'3dbio.html',event:'click',count:2}]};}
      if(path==='ads/settings'){Object.assign(state.adSettings,input);response={settings:state.adSettings};}
      if(path==='ads/upload'){state.ads.push({...state.ads[0],id:'new-upload',active:false,title:'New creative'});response={ad:state.ads.at(-1)};}
      if(path==='users/plan'){state.users[0].role=input.role;response={ok:true};}
      if(path==='audit')response={entries:[]};
      return new Response(JSON.stringify(response));}};
  vm.runInNewContext(code,context);await settle();const $=id=>dom.document.getElementById(id);
  return {...dom,$,calls,state,storage,timers,windowEvents,redirected:()=>redirected,settle};
}
test('dashboard verifies its dedicated session, renders real empty-state counts, and redirects invalid sessions',async()=>{
  const page=await dashboard();assert.equal(page.$('dashboard').hidden,false);assert.equal(page.$('stats').children.length,4);assert.equal(page.$('chart').children.length,30);
  assert.match(page.$('usageRows').textContent,/No usage events/);assert.equal(page.calls[0].options.headers.Authorization,'Bearer '+'a'.repeat(64));
  const denied=await dashboard({authenticated:false});assert.equal(denied.redirected(),'login.html');assert.equal(denied.$('dashboard').hidden,true);
});
test('account controls send access changes and render names as text rather than HTML',async()=>{
  const page=await dashboard(),tab=page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab==='users');page.emit(tab,'click');await page.settle();
  assert.match(page.$('userRows').textContent,/<img onerror=bad>/);assert.equal(page.$('userRows').querySelector('img'),null);
  page.emit(page.$('userRows').querySelector('button'),'click');await page.settle();assert.equal(page.state.users[0].status,'suspended');
});
test('lesson editing and feature controls save intended payloads',async()=>{
  const page=await dashboard();const tab=name=>page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab===name);
  page.state.lessons[0].modelSrc='assets/3dmodels/Original.glb';
  page.state.lessons[0].poster='assets/images/original.webp';
  page.emit(tab('content'),'click');await page.settle();assert.equal(page.$('lessonPage').disabled,true);
  assert.equal(page.$('lessonNotes'),null);assert.equal(page.$('modelSrc'),null);
  const [notes,viewer]=page.$('moduleBlocks').children;
  notes.querySelector('textarea').value='Changed notes\n\nA second paragraph';
  viewer.querySelectorAll('input').find(input=>input.value==='assets/3dmodels/Original.glb').value='assets/3dmodels/Example.glb';
  page.$('lessonTitle').value='Changed title';page.emit(page.$('lessonForm'),'submit');await page.settle();
  const saved=page.calls.find(call=>call.path==='content'&&call.options.method==='PUT');
  assert.deepEqual(saved.input.notes,[]);assert.equal(saved.input.title,'Changed title');
  assert.equal(saved.input.blocks[0].title,'Detailed notes');
  assert.equal(saved.input.blocks[0].text,'Changed notes\n\nA second paragraph');
  assert.equal(saved.input.blocks[1].models[0].src,'assets/3dmodels/Example.glb');
  assert.equal(saved.input.blocks[1].models[0].poster,'assets/images/original.webp');
  assert.ok(saved.input.blocks.every(block=>block.replaceOriginal));
  page.emit(tab('settings'),'click');await page.settle();page.$('signupEnabled').checked=false;page.$('announcement').value='New message';page.emit(page.$('settingsForm'),'submit');await page.settle();assert.equal(page.state.settings.signupEnabled,false);assert.equal(page.state.settings.announcement,'New message');
});
test('administrator login does not overwrite a learner session and stores only the returned admin session',async()=>{
  const page=await dashboard({login:true});page.$('email').value='owner@example.test';page.$('password').value='Test-only-password';page.emit(page.$('adminLogin'),'submit');await page.settle();
  assert.equal(page.redirected(),'index.html');assert.equal(page.$('password').value,'');assert.ok(page.storage.has('somaAdminSession'));assert.equal(page.storage.has('somaAuthToken'),false);
});

 test('announcement composer searches accounts, publishes selected recipients and supports broadcasts',async()=>{
 const page=await dashboard();page.emit(page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab==='announcements'),'click');await page.settle();
 page.$('announcementAudience').value='selected';page.emit(page.$('findRecipients'),'click');await page.settle();page.emit(page.$('recipientResults').querySelector('button'),'click');
 assert.match(page.$('selectedRecipients').textContent,/learner@example.test/);
 page.$('announcementTitle').value='New lesson';page.$('announcementBody').value='Explore mountains';page.emit(page.$('announcementForm'),'submit');await page.settle();
 const posts=()=>page.calls.filter(call=>call.path==='announcements'&&call.options.method==='POST');assert.equal(posts().length,1);assert.deepEqual(posts()[0].input.recipientIds,['learner']);
 page.$('announcementAudience').value='all';page.emit(page.$('announcementAudience'),'change');assert.equal(page.$('recipientPicker').hidden,true);
 page.$('announcementTitle').value='Welcome';page.$('announcementBody').value='Hello everyone';page.emit(page.$('announcementForm'),'submit');await page.settle();assert.equal(posts()[1].input.audience,'all');
 });

test('ad dashboard edits targeting, previews media, reports CTR, uploads paused drafts and archives ads',async()=>{
 const page=await dashboard();page.emit(page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab==='ads'),'click');await page.settle();
 assert.match(page.$('adStatsRows').textContent,/20.00%/);assert.equal(page.$('adPreview').querySelector('img').src,'/assets/ads/ad-1.jpg');
 page.$('adTitle').value='Science update';page.$('adActive').checked=false;page.emit(page.$('adForm'),'submit');await page.settle();assert.equal(page.state.ads[0].title,'Science update');assert.equal(page.state.ads[0].active,false);
 page.$('adInterval').value='90';page.$('adDuration').value='6';page.emit(page.$('adSettingsForm'),'submit');await page.settle();assert.equal(page.state.adSettings.interval,90);
 page.$('adFile').files=[{name:'new.png',type:'image/png',size:123}];page.emit(page.$('adUploadForm'),'submit');await page.settle();const upload=page.calls.find(call=>call.path==='ads/upload');assert.equal(upload.options.headers['Content-Type'],'image/png');assert.equal(page.$('adChoice').value,'new-upload');assert.equal(page.$('adActive').checked,false);
 page.$('adChoice').value='legacy-1';page.emit(page.$('adChoice'),'change');page.emit(page.$('archiveAd'),'click');await page.settle();assert.equal(page.state.ads[0].archived,true);
});
test('registered accounts display Premium without a Free plan selector',async()=>{
 const page=await dashboard();page.emit(page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab==='users'),'click');await page.settle();assert.equal(page.$('userRows').querySelector('select'),null);assert.match(page.$('userRows').textContent,/Premium/);
});

test('login and dashboard share the payment theme and expose a working theme switch',async()=>{
 for(const login of [true,false]){const page=await dashboard({login});assert.equal(page.document.body.classList.contains('soma-admin'),true);assert.equal(page.$('themeToggle').getAttribute('aria-checked'),'true');page.emit(page.$('themeToggle'),'click');assert.equal(page.document.body.dataset.theme,'light');assert.equal(page.$('themeToggle').getAttribute('aria-checked'),'false');}
 for(const file of ['admin/login.html','admin/index.html','payment.html'])assert.match(await readFile(file,'utf8'),/assets\/css\/soma-theme\.css/);
});

test('ad previews resolve original image/video paths from the site root and retain uploaded API paths',async()=>{
 const page=await dashboard();page.emit(page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab==='ads'),'click');await page.settle();
 assert.equal(new URL(page.$('adPreview').querySelector('img').src,'https://soma.test/admin/index.html').pathname,'/assets/ads/ad-1.jpg');
 page.state.ads.push({...page.state.ads[0],id:'video',src:'assets/ads/ad-3.mp4',type:'video/mp4'});page.emit(page.$('refresh'),'click');await page.settle();page.$('adChoice').value='video';page.emit(page.$('adChoice'),'change');
 const video=page.$('adPreview').querySelector('video');assert.equal(video.src,'/assets/ads/ad-3.mp4');assert.equal(video.controls,true);assert.equal(video.playsInline,true);
 page.state.ads.push({...page.state.ads[0],id:'uploaded',src:'/api/site/ad-media/test.jpg'});page.emit(page.$('refresh'),'click');await page.settle();page.$('adChoice').value='uploaded';page.emit(page.$('adChoice'),'change');const image=page.$('adPreview').querySelector('img');assert.equal(image.src,'/api/site/ad-media/test.jpg');page.emit(image,'error');assert.match(page.$('adPreview').textContent,/could not be loaded/);
});

test('save confirmation waits for server success, prevents duplicate submissions and restores controls',async()=>{
 const page=await dashboard();page.emit(page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab==='ads'),'click');await page.settle();
 let resolve;page.state.pending=new Promise(done=>resolve=done);const form=page.$('adForm'),button=form.querySelector('[type=submit]');button.textContent='Save ad';
 page.emit(form,'submit');assert.equal(button.textContent,'Saving…');assert.equal(button.getAttribute('aria-busy'),'true');assert.equal(page.$('adTitle').disabled,true);assert.equal(page.$('adminSaveToast'),null);
 page.emit(form,'submit');assert.equal(page.calls.filter(call=>call.path==='ads'&&call.options.method==='PUT').length,1);
 resolve();await page.settle();assert.equal(page.$('adminSaveToast').hidden,false);assert.match(page.$('adminSaveToastText').textContent,/Ad saved/);assert.equal(button.textContent,'Save ad');assert.equal(button.disabled,false);assert.equal(page.$('adTitle').disabled,false);assert.equal(form.dataset.saveState,'saved');
 for(const timer of page.timers.values())if(timer.ms===4500)timer.fn();assert.equal(page.$('adminSaveToast').hidden,true);
 page.state.pending=null;page.emit(form,'submit');await page.settle();assert.equal(page.$('adminSaveToast').hidden,false);
 page.state.failPath='ads';page.events.input({target:page.$('adTitle')});page.emit(form,'submit');await page.settle();assert.equal(page.$('adminSaveToast').dataset.state,'error');assert.match(page.$('adminSaveToastText').textContent,/Save rejected/);assert.equal(form.dataset.saveState,'unsaved');assert.equal(button.disabled,false);
 page.emit(page.$('adminSaveToast').querySelector('button'),'click');assert.equal(page.$('adminSaveToast').hidden,true);
});
test('every Save form displays a confirmation and preserves unsaved edits when navigation is cancelled',async()=>{
 const page=await dashboard();const tab=name=>page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab===name);
 for(const [section,id,copy] of [['content','lessonForm','Lesson saved'],['settings','settingsForm','Site controls saved'],['ads','adSettingsForm','Ad delivery settings saved'],['ads','adForm','Ad saved']]){
 page.emit(tab(section),'click');await page.settle();page.emit(page.$(id),'submit');await page.settle();assert.match(page.$('adminSaveToastText').textContent,new RegExp(copy));assert.equal(page.$('adminSaveToast').hidden,false);
 }
 const dirty=await dashboard({confirmAnswer:false}),section=name=>dirty.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab===name);dirty.emit(section('content'),'click');await dirty.settle();dirty.$('lessonTitle').value='Unsaved title';dirty.events.input({target:dirty.$('lessonTitle')});
 assert.equal(dirty.$('lessonForm').dataset.saveState,'unsaved');dirty.emit(section('settings'),'click');await dirty.settle();assert.equal(dirty.$('content').hidden,false);assert.equal(dirty.$('lessonTitle').value,'Unsaved title');
 let prevented=false;dirty.windowEvents.beforeunload({preventDefault(){prevented=true;}});assert.equal(prevented,true);
 dirty.emit(dirty.$('lessonForm'),'submit');await dirty.settle();prevented=false;dirty.windowEvents.beforeunload({preventDefault(){prevented=true;}});assert.equal(prevented,false);assert.equal(dirty.$('lessonForm').dataset.saveState,'saved');
});

test('a saved change stays confirmed when the following dashboard refresh fails',async()=>{
 const page=await dashboard();page.emit(page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab==='ads'),'click');await page.settle();page.state.failReadPath='ads';page.$('adTitle').value='Persisted campaign';page.events.input({target:page.$('adTitle')});page.emit(page.$('adForm'),'submit');await page.settle();
 assert.equal(page.state.ads[0].title,'Persisted campaign');assert.match(page.$('adminSaveToastText').textContent,/Saved, but this section could not refresh/);assert.equal(page.$('adForm').dataset.saveState,'saved');
});

test('confirmed navigation discards announcement draft text and recipients',async()=>{
 const page=await dashboard(),tab=name=>page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab===name);page.emit(tab('announcements'),'click');await page.settle();page.$('announcementTitle').value='Unpublished';page.$('announcementBody').value='A local draft';page.events.input({target:page.$('announcementTitle')});page.emit(tab('overview'),'click');await page.settle();assert.equal(page.$('announcementTitle').value,'');assert.equal(page.$('announcementBody').value,'');let prevented=false;page.windowEvents.beforeunload({preventDefault(){prevented=true;}});assert.equal(prevented,false);
});

test('content search finds saved blocks across subjects and respects unsaved edits',async()=>{
  const page=await dashboard({confirmAnswer:false});
  page.state.lessons=[
    {key:'3dgeo.html#custom-mountains',id:'custom-mountains',page:'3dgeo.html',title:'Mountains',notes:[],published:true},
    {key:'3dphysics.html#custom-pulleys',id:'custom-pulleys',page:'3dphysics.html',subject:'Physics',title:'Simple machines',notes:[],published:false,
      blocks:[{type:'notes',title:'Detailed notes',text:'Pulley systems trade force for distance.'}]}
  ];
  page.emit(page.document.querySelector('[data-tab="content"]'),'click');await page.settle();
  const search=page.$('adminContentSearch');
  search.value='pulley systems';page.emit(search,'input');
  await [...page.timers.values()].find(timer=>timer.ms===180).fn();
  const result=page.$('adminContentSearchResults').querySelector('button');
  assert.match(result.textContent,/Physics \/ Simple machines/);
  assert.match(result.textContent,/Detailed notes/);
  page.$('lessonTitle').value='Unsaved mountains';page.events.input({target:page.$('lessonTitle')});
  page.emit(result,'click');await page.settle();
  assert.equal(page.$('lessonTitle').value,'Unsaved mountains');
  assert.equal(page.$('lessonSubject').value,'3dgeo.html');
  const clean=await dashboard();
  clean.state.lessons=page.state.lessons;
  clean.emit(clean.document.querySelector('[data-tab="content"]'),'click');await clean.settle();
  clean.$('adminContentSearch').value='pulley systems';clean.emit(clean.$('adminContentSearch'),'input');
  await [...clean.timers.values()].find(timer=>timer.ms===180).fn();
  clean.emit(clean.$('adminContentSearchResults').querySelector('button'),'click');await clean.settle();
  assert.equal(clean.$('lessonSubject').value,'3dphysics.html');
  assert.equal(clean.$('lessonTitle').value,'Simple machines');
  assert.equal(clean.$('moduleBlocks').querySelector('.module-stack-panel').hidden,false);
  assert.equal(clean.$('moduleBlocks').querySelector('textarea').value,'Pulley systems trade force for distance.');
});

test('dragging a block reorders it before release and saves the visible order',async()=>{
 const page=await dashboard();
 page.state.lessons=[{key:'3dbio.html#custom-drag',id:'custom-drag',page:'3dbio.html',title:'Drag lesson',notes:[],published:true,
   blocks:['First','Second','Third'].map(title=>({type:'notes',title,text:title+' notes'}))}];
 // Supply pointer capture, stable row bounds, and animation frame scheduling.
 const stack=page.$('moduleBlocks');
 let captured=null;
 stack.setPointerCapture=id=>{captured=id;};
 stack.hasPointerCapture=id=>captured===id;
 stack.releasePointerCapture=()=>{captured=null;};
 stack.insertBefore=(card,sibling)=>{
   card.remove();
   const index=sibling?stack.children.indexOf(sibling):stack.children.length;
   stack.children.splice(index,0,card);card.parentElement=stack;
 };
 page.emit(page.document.querySelector('[data-tab="content"]'),'click');await page.settle();
 const rows=[...stack.children];
 rows.forEach(row=>{
   Object.defineProperty(row,'previousElementSibling',{get:()=>stack.children[stack.children.indexOf(row)-1]||null});
   Object.defineProperty(row,'nextElementSibling',{get:()=>stack.children[stack.children.indexOf(row)+1]||null});
   row.getBoundingClientRect=()=>({top:stack.children.indexOf(row)*100,height:80});
   row.querySelector('.module-stack-header').getBoundingClientRect=row.getBoundingClientRect;
 });
 const grip=rows[2].querySelector('.module-stack-grip');
 page.emit(grip,'pointerdown',{button:0,pointerId:7,clientY:210});
 page.emit(stack,'pointermove',{pointerId:7,clientY:110});
 assert.equal(stack.children[1],rows[2]);
 page.emit(stack,'pointermove',{pointerId:7,clientY:10});
 assert.equal(stack.children[0],rows[2]);
 page.emit(stack,'pointerup',{pointerId:7});
 assert.equal(captured,null);
 assert.equal(rows[2].classList.contains('module-stack-dragging'),false);
 page.emit(page.$('lessonForm'),'submit');await page.settle();
 const saved=page.calls.find(call=>call.path==='content'&&call.options.method==='PUT');
 assert.deepEqual(saved.input.blocks.map(block=>block.title),['Third','First','Second']);
 assert.ok(page.$('moduleBuilder').querySelector('.module-field-guide summary').getAttribute('aria-label'));
});

test('lesson browser drafts recover edits without publishing and can be deleted',async()=>{
 const page=await dashboard();page.emit(page.document.querySelector('[data-tab="content"]'),'click');await page.settle();
 page.$('lessonTitle').value='Recovered mountain lesson';page.events.input({target:page.$('lessonTitle')});page.windowEvents.pagehide();
 assert.ok([...page.storage.keys()].some(k=>k.startsWith('somaLessonDraft:')));
 page.$('lessonTitle').value='Changed again';const controls=page.$('lessonForm').querySelector('.admin-draft-tools').querySelectorAll('button');page.emit(controls[0],'click');assert.equal(page.$('lessonTitle').value,'Recovered mountain lesson');
 assert.equal(page.calls.some(c=>c.path==='content'&&c.options.method==='PUT'),false);
 page.emit(controls[1],'click');assert.equal([...page.storage.keys()].some(k=>k.startsWith('somaLessonDraft:')),false);
});

test('content checker flags missing titles without publishing',async()=>{
 const page=await dashboard();page.emit(page.document.querySelector('[data-tab="content"]'),'click');await page.settle();page.$('lessonTitle').value='';const tools=page.$('lessonForm').querySelector('.admin-draft-tools');page.emit(tools.querySelectorAll('button')[2],'click');await page.settle();assert.match(tools.textContent,/Add a topic title/);assert.equal(page.calls.some(c=>c.path==='content'&&c.options.method==='PUT'),false);
});

test('existing lesson fields populate their draggable section instead of an orphan fallback',async()=>{
 const originalHTML='<div id="collapseOne"><div class="accordion-body"><div class="learn-block" data-author-section="notes-section" data-author-section-topic="collapseOne"><div class="lb-sec"><h5><span data-author-field="text" data-author-key="heading-1" data-author-topic="collapseOne"></span></h5><p><span data-author-field="text" data-author-key="text-1" data-author-topic="collapseOne"></span></p></div></div></div></div>';
 const page=await dashboard({originalHTML});page.emit(page.document.querySelector('[data-tab="content"]'),'click');await page.settle();await page.settle();
 const stack=page.$('originalContentFields').querySelector('.module-original-stack');assert.ok(stack);assert.equal(stack.children.length,1);assert.equal(stack.children[0].dataset.sectionKey,'notes-section');assert.equal(stack.children[0].querySelectorAll('input,textarea').length,2);assert.equal(page.$('originalContentFields').children.length,1);
});

for(const subject of ['3dbio','3dchem','3dphysics','3dgeo','3dcomp','3dculture']){
 test(subject+' existing content opens in populated draggable blocks',async()=>{
  const source=await readFile(subject+'.html','utf8');
  const topic=source.match(/data-author-section-topic="([^"]+)"/)[1];
  const originalHTML=source.replaceAll('"'+topic+'"','"collapseOne"');
  const page=await dashboard({originalHTML});page.emit(page.document.querySelector('[data-tab="content"]'),'click');await page.settle();await page.settle();
  const stack=page.$('originalContentFields').querySelector('.module-original-stack');assert.ok(stack,'Original block stack loads');assert.ok(stack.children.length>0);
  for(const row of stack.children)assert.ok(row.querySelectorAll('input,textarea').length>0,'Every draggable row must contain editable controls: '+row.dataset.sectionKey);
  assert.equal(page.$('originalContentFields').children.length,1,'No disconnected Other topic content group');
 });
}
