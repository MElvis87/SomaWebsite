import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
const source=await readFile('assets/js/soma-announcements.js','utf8');
const settle=async()=>{await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));};
async function inbox(){
  const dom=makeDOM('<nav class="navbar"></nav>'),storage=new Map(),events={},calls=[];let mutation,interval,pending;
  dom.document.createElementNS=(_,tag)=>dom.document.createElement(tag);
  const state={signedIn:false,announcements:[{id:'one',title:'<img src=x>',body:'Hello\nlearners',createdAt:'2026-12-08T08:00:00Z',read:false}]};
  const context={document:dom.document,location:{protocol:'https:'},localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},AbortController,setTimeout,clearTimeout,setInterval:fn=>interval=fn,
    CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},MutationObserver:class{constructor(fn){mutation=fn;}observe(){}},
    window:{addEventListener:(name,fn)=>events[name]=fn,dispatchEvent:event=>events[event.type]?.(event)},
    fetch:async(url,options)=>{calls.push({url,options});if(pending){const result=await pending;return new Response(JSON.stringify(result));}return new Response(JSON.stringify(url.endsWith('/read')?{ok:true}:state));}};
  vm.runInNewContext(source,context);await settle();
  return {...dom,docEvents:dom.events,storage,events,calls,state,mutation,interval,settle,setPending(value){pending=value;}};
}
test('announcement inbox renders safe text, toggles accessibly and remembers guest reads',async()=>{
  const page=await inbox(),bell=page.document.querySelector('.soma-notice-bell'),panel=page.document.querySelector('.soma-notice-panel');
  assert.equal(panel.hidden,true);assert.match(bell.getAttribute('aria-label'),/1 unread/);
  page.emit(bell,'click');await page.settle();assert.equal(panel.hidden,false);assert.equal(bell.getAttribute('aria-expanded'),'true');
  assert.match(panel.textContent,/<img src=x>/);assert.equal(panel.querySelector('img'),null);
  page.emit(panel.querySelector('.soma-notice-item button'),'click');await page.settle();assert.match(page.storage.get('somaAnnouncementReads'),/one/);assert.equal(bell.getAttribute('aria-label'),'Announcements');
  page.docEvents.keydown({key:'Escape'});assert.equal(panel.hidden,true);assert.equal(page.focused(),bell);
});
test('account changes clear private messages immediately and reads use the learner token',async()=>{
  const page=await inbox();page.storage.set('somaAuthToken','learner-token');page.state.signedIn=true;page.events['soma:settings-changed']();await page.settle();
  page.emit(page.document.querySelector('.soma-notice-item button'),'click');await page.settle();const read=page.calls.find(call=>call.url.endsWith('/read'));
  assert.equal(read.options.headers.Authorization,'Bearer learner-token');assert.equal(JSON.parse(read.options.body).id,'one');
  let resolve;page.setPending(new Promise(done=>resolve=done));page.storage.delete('somaAuthToken');page.events['soma:settings-changed']();
  assert.equal(page.document.querySelector('.soma-notice-list').children.length,0);assert.equal(page.document.querySelector('.soma-notice-count').hidden,true);
  resolve({signedIn:false,announcements:[]});await page.settle();assert.equal(page.document.querySelector('.soma-notice-list').children.length,0);
});
test('hidden pages skip polling and all public pages include the inbox assets',async()=>{
  const page=await inbox(),before=page.calls.length;page.document.hidden=true;page.interval();await page.settle();assert.equal(page.calls.length,before);
  for(const file of ['index','signinup','payment','3dbio','3dbio1','3dchem','3dphysics','3dgeo','3dcomp','3dculture']){
    const html=await readFile(file+'.html','utf8');assert.equal(html.split('src="assets/js/soma-announcements.js"').length,2);assert.ok(html.includes('assets/css/soma-announcements.css'));
  }
});
