import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
const code=await readFile('assets/js/soma-global-search.js','utf8');
test('advanced search starts collapsed, only fetches when expanded, and closes accessibly',async()=>{
 const dom=makeDOM('<div id="searchNavigation"><form><input id="somaFindInput"><div class="soma-find-actions"><button id="clearSearch"></button></div></form></div>');
 Object.defineProperty(dom.Element.prototype,'innerHTML',{set(value){const parsed=makeDOM(value);this.replaceChildren(...parsed.document.body.children);}});
 const listeners={},calls=[];
 vm.runInNewContext(code,{document:dom.document,window:{addEventListener(type,handler){listeners[type]=handler;}},location:{hash:'',pathname:'/3dphysics'},setTimeout(fn){fn();return 1;},clearTimeout(){},AbortController,URLSearchParams,fetch:async url=>{calls.push(url);return {ok:true,json:async()=>({total:0,results:[]})};}});
 const section=dom.document.getElementById('somaExpandedSearch'),button=dom.document.querySelector('.soma-search-expand'),input=dom.document.getElementById('somaFindInput');
 assert.equal(section.hidden,true);assert.equal(button.getAttribute('aria-expanded'),'false');
 input.value='heart';dom.emit(input,'input');assert.equal(calls.length,0);
 button.click();await new Promise(resolve=>setImmediate(resolve));assert.equal(section.hidden,false);assert.equal(button.getAttribute('aria-expanded'),'true');assert.equal(calls.length,1);assert.match(calls[0],/q=heart/);
 let prevented=false;listeners.keydown({key:'Escape',preventDefault(){prevented=true;},stopImmediatePropagation(){}});
 assert.equal(prevented,true);assert.equal(section.hidden,true);assert.equal(dom.focused(),button);assert.equal(input.value,'heart');
 button.click();await new Promise(resolve=>setImmediate(resolve));dom.document.getElementById('clearSearch').click();assert.equal(section.hidden,true);assert.equal(button.getAttribute('aria-expanded'),'false');
});
