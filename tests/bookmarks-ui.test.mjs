import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
test('bookmark controls are hidden for guests and signed-in changes save through the authenticated API',async()=>{
 const dom=makeDOM('<nav class="navbar"><div class="theme-toggle"></div></nav><main><div id="topicsAccordion"><div class="accordion-item"><h2 class="accordion-header"><button class="accordion-button">Cell Biology</button></h2><div id="collapseCell" class="accordion-collapse"><div class="accordion-body"><div class="learn-block" data-author-section="wrapper"><div class="lb-sec" id="overview"><h5>Overview</h5><p>Topic overview</p></div><div class="lb-sec" id="concepts"><h5>Concepts</h5></div></div></div></div></div></div></main>');
 let user=null,items=[];const events={},calls=[];
 const auth={currentUser:()=>user,async request(path,options={}){
   calls.push({path,...options});
   const input=options.body?JSON.parse(options.body):{};
   if(options.method==='PUT')items=[input];
   if(options.method==='DELETE')items=[];
   return {bookmarks:items};
 }};
 const theme=dom.document.querySelector('.theme-toggle');theme.insertAdjacentElement=function(where,node){this.parentElement.appendChild(node);};
 const create=dom.document.createElement;dom.document.createElement=function(tag){const n=create(tag);if(tag==='dialog'){n.showModal=function(){this.open=true;};n.close=function(){this.open=false;this.events.close?.();};}return n;};
 vm.runInNewContext(await readFile('assets/js/soma-bookmarks.js','utf8'),{
   document:dom.document,window:{SomaAuth:auth,addEventListener:(name,fn)=>events[name]=fn},
   SomaAuth:auth,location:{pathname:'/3dbio'},MutationObserver:class{observe(){}}
 });
 const list=dom.document.querySelector('.soma-bookmarks'),button=dom.document.querySelector('[data-bookmark-key]');
 const wrapper=dom.document.querySelector('.learn-block');assert.equal(wrapper.children.length,2);assert.equal(wrapper.children[0].className,'lb-sec');assert.equal(dom.document.querySelector('#overview').children[0].className,'soma-bookmark-button');
 assert.equal(list.tag,'dialog');assert.notEqual(list.open,true);assert.equal(button.hidden,true);assert.equal(calls.length,0);
 const launcher=dom.document.querySelector('.soma-bookmarks-launch');assert.equal(launcher.hidden,true);
 user={id:'learner-1'};await events['soma:settings-changed']();
 assert.notEqual(list.open,true);assert.equal(button.hidden,false);
 assert.equal(launcher.hidden,false);launcher.click();assert.equal(list.open,true);
 button.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(button.getAttribute('aria-pressed'),'true');
 assert.equal(list.querySelector('li button').textContent,'×');
 assert.equal(list.querySelector('a').href,'3dbio.html#collapseCell');
 button.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(button.getAttribute('aria-pressed'),'false');
 user=null;await events['soma:settings-changed']();
 assert.notEqual(list.open,true);assert.equal(button.hidden,true);assert.equal(list.querySelector('a'),null);
});
