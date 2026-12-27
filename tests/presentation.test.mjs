import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync('assets/js/soma-presentation.js','utf8');
test('presentation preserves lesson nodes, restores inert state and scroll position on exit',()=>{
 class E{
 constructor(tag='div',cls=''){this.tagName=tag.toUpperCase();this.className=cls;this.children=[];this.events={};this.style={setProperty(){},removeProperty(){}};this.classList={contains:c=>this.className.split(' ').includes(c),add:c=>{if(!this.classList.contains(c))this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ');},toggle:c=>{const on=!this.classList.contains(c);this.classList[on?'add':'remove'](c);return on;}};}
 appendChild(n){this.children.push(n);n.parentElement=this;return n;}append(...nodes){nodes.forEach(n=>this.appendChild(n));}getAttribute(){return null;}setAttribute(){}addEventListener(k,f){this.events[k]=f;}focus(){}scrollIntoView(){}querySelector(s){if(s==='.accordion-header')return this.children.find(n=>n.classList.contains('accordion-header'));if(s==='.accordion-body')return this.children.find(n=>n.classList.contains('accordion-body'));if(s==='.soma-present-launch')return this.children.find(n=>n.classList.contains('soma-present-launch'));return null;}querySelectorAll(s){if(s==='.accordion-item')return this.children;return [];}}
 const body=new E('body'),nav=body.appendChild(new E('nav')),root=body.appendChild(new E()),item=root.appendChild(new E('div','accordion-item')),head=item.appendChild(new E('h2','accordion-header')),collapse=item.appendChild(new E('div','accordion-collapse')),content=collapse.appendChild(new E('div','accordion-body')),model=content.appendChild(new E('soma-viewer'));
 head.textContent='Heart';nav.inert=false;let scroll;
 let closedSearch=0,clearedSearch=0,floatingClosed=0;const events={};const document={body,getElementById:id=>id==='topicsAccordion'?root:id==='clearSearch'?{click(){closedSearch++;}}:null,querySelectorAll:()=>[],createElement:t=>new E(t),addEventListener:(k,f)=>events[k]=f};
 const window={SomaAuth:{currentUser:()=>({id:'teacher'})},SomaSearch:{clear(){clearedSearch++;}},dispatchEvent(){floatingClosed++;},addEventListener(){},scrollY:321,scrollTo:o=>scroll=o.top};vm.runInNewContext(source,{document,window,CustomEvent:class{},MutationObserver:class{observe(){}},matchMedia:()=>({matches:true})});
 const launch=head.children[0];launch.events.click();assert.equal(closedSearch,1);assert.equal(clearedSearch,1);assert.equal(floatingClosed,1);assert.ok(body.classList.contains('soma-presenting'));assert.equal(nav.inert,true);assert.equal(model.parentElement,content);assert.equal(content.children[0],model);
 events.keydown({key:'Escape',preventDefault(){}});assert.equal(body.classList.contains('soma-presenting'),false);assert.equal(nav.inert,false);assert.equal(scroll,321);assert.equal(content.children[0],model);assert.equal(body.children.at(-1).hidden,true);
});
