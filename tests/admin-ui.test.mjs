import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
const code=await readFile('admin/admin.js','utf8');
const settle=async()=>{await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));};
async function dashboard({login=false,authenticated=true}={}){
  const dom=makeDOM(await readFile('admin/'+(login?'login':'index')+'.html','utf8')),calls=[],storage=new Map();let redirected;
  if(!login)storage.set('somaAdminSession',JSON.stringify({token:'a'.repeat(64),expiresAt:Date.now()+60000}));
  const state={settings:{signupEnabled:true,assistantEnabled:true,miniGameEnabled:true,analyticsEnabled:true,announcement:''},lessons:[{key:'3dgeo.html#collapseOne',id:'collapseOne',page:'3dgeo.html',subject:'Geography',title:'Mountains',notes:['Original note'],published:true}],users:[{id:'learner',name:'<img onerror=bad>',email:'learner@example.test',role:'premium',status:'active',createdAt:'2026-01-01T00:00:00Z'}]};
  state.ads=[{id:'legacy-1',title:'Original ad',type:'image/jpeg',src:'assets/ads/ad-1.jpg',alt:'Advertisement',href:'',pages:['3dbio.html'],active:true,archived:false}];state.adSettings={enabled:true,interval:20,duration:5};
  const local={getItem:()=> 'dark',setItem(){}};
  const context={document:dom.document,Node:dom.Element,localStorage:local,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{replace:url=>redirected=url},crypto,URL,Blob,setTimeout,confirm:()=>true,
    fetch:async(url,options)=>{const path=new URL(url,'https://soma.test').pathname.replace('/api/admin/',''),input=typeof options.body==='string'?JSON.parse(options.body):null;calls.push({path,options,input});let response={};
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
  return {...dom,$,calls,state,storage,redirected:()=>redirected,settle};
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
  page.emit(tab('content'),'click');await page.settle();assert.equal(page.$('lessonPage').disabled,true);
  page.$('lessonNotes').value='Changed notes\n\nA second paragraph';page.$('lessonTitle').value='Changed title';page.$('modelSrc').value='assets/3dmodels/Example.glb';page.emit(page.$('lessonForm'),'submit');await page.settle();
  const saved=page.calls.find(call=>call.path==='content'&&call.options.method==='PUT');assert.equal(saved.input.notes.length,2);assert.equal(saved.input.title,'Changed title');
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
test('account plan changes use the protected plan route',async()=>{
 const page=await dashboard();page.emit(page.document.querySelectorAll('[data-tab]').find(button=>button.dataset.tab==='users'),'click');await page.settle();const plan=page.$('userRows').querySelector('select');plan.value='free';page.emit(plan,'change');await page.settle();assert.equal(page.state.users[0].role,'free');assert.ok(page.calls.some(call=>call.path==='users/plan'&&call.input.role==='free'));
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
