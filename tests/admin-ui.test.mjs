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
  const local={getItem:()=> 'dark',setItem(){}};
  const context={document:dom.document,Node:dom.Element,localStorage:local,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{replace:url=>redirected=url},crypto,URL,Blob,setTimeout,confirm:()=>true,
    fetch:async(url,options)=>{const path=new URL(url,'https://soma.test').pathname.replace('/api/admin/',''),input=options.body?JSON.parse(options.body):null;calls.push({path,options,input});let response={};
      if(!authenticated)return new Response(JSON.stringify({error:'Administrator access is required.'}),{status:401});
      if(path==='login')response={token:'b'.repeat(64),expiresAt:Date.now()+3600000};
      if(path==='me')response={user:{name:'Owner',email:'owner@example.test'}};
      if(path==='overview')response={totals:{accounts:2,active:2,suspended:0},traffic:[],registrations:[],ai:[]};
      if(path==='users'){if(input)state.users[0].status=input.status;response={users:state.users,total:1,page:1,pageSize:25};}
      if(path==='content'){if(input){state.lessons=[{...state.lessons[0],...input}];}response={lessons:state.lessons};}
      if(path==='settings'){if(input)Object.assign(state.settings,input);response={settings:state.settings};}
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
