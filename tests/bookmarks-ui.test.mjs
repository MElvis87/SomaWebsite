import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
test('bookmark controls are hidden for guests and signed-in changes save through the authenticated API',async()=>{
 const dom=makeDOM('<main><div id="topicsAccordion"><div class="accordion-item"><h2 class="accordion-header"><button class="accordion-button">Cell Biology</button></h2><div id="collapseCell" class="accordion-collapse"><div class="accordion-body"></div></div></div></div></main>');
 let user=null,items=[];const events={},calls=[];
 const auth={currentUser:()=>user,async request(path,options={}){
   calls.push({path,...options});
   const input=options.body?JSON.parse(options.body):{};
   if(options.method==='PUT')items=[input];
   if(options.method==='DELETE')items=[];
   return {bookmarks:items};
 }};
 vm.runInNewContext(await readFile('assets/js/soma-bookmarks.js','utf8'),{
   document:dom.document,window:{SomaAuth:auth,addEventListener:(name,fn)=>events[name]=fn},
   SomaAuth:auth,location:{pathname:'/3dbio'},MutationObserver:class{observe(){}}
 });
 const list=dom.document.querySelector('.soma-bookmarks'),button=dom.document.querySelector('[data-bookmark-key]');
 assert.equal(list.hidden,true);assert.equal(button.hidden,true);assert.equal(calls.length,0);
 user={id:'learner-1'};await events['soma:settings-changed']();
 assert.equal(list.hidden,false);assert.equal(button.hidden,false);
 button.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(button.getAttribute('aria-pressed'),'true');
 assert.equal(list.querySelector('a').href,'3dbio.html#collapseCell');
 button.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(button.getAttribute('aria-pressed'),'false');
 user=null;await events['soma:settings-changed']();
 assert.equal(list.hidden,true);assert.equal(button.hidden,true);assert.equal(list.querySelector('a'),null);
});
