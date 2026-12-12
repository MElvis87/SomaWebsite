import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile('assets/js/soma-mini-game.js','utf8');
function page({enabled=true,signedIn=true}={}){
  let user=signedIn?{settings:{miniGameEnabled:enabled}}:null,focused;
  const events={},timers=new Map();let sequence=0;
  class Element{
    constructor(tag='div'){this.tag=tag;this.children=[];this.attrs={};this.events={};this.dataset={};this.className='';this.hidden=false;this.style={setProperty(){}};
      this.classList={contains:k=>this.className.split(/\s+/).includes(k),add:k=>{if(!this.classList.contains(k))this.className+=' '+k;},remove:k=>{this.className=this.className.split(/\s+/).filter(x=>x!==k).join(' ');},toggle:(k,value)=>value?this.classList.add(k):this.classList.remove(k)};}
    setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=v;if(k==='hidden')this.hidden=true;}
    getAttribute(k){return this.attrs[k];}
    appendChild(child){child.parentElement=this;this.children.push(child);return child;}
    replaceChildren(){this.children=[];}
    set innerHTML(value){this.children=[];const stack=[this];for(const match of value.matchAll(/<(\/)?([\w-]+)([^>]*)>/g)){
      if(match[1]){stack.pop();continue;}const node=new Element(match[2]);
      for(const attr of match[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g))node.setAttribute(attr[1],attr[2]||'');
      stack.at(-1).appendChild(node);if(!match[3].endsWith('/')&&!['input','br','img'].includes(match[2]))stack.push(node);
    }}
    matches(selector){return selector.startsWith('.')?this.classList.contains(selector.slice(1)):this.tag===selector;}
    querySelector(selector){for(const child of this.children){if(child.matches(selector))return child;const match=child.querySelector(selector);if(match)return match;}return null;}
    closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector);}
    contains(node){return node===this||this.children.some(child=>child.contains(node));}
    addEventListener(k,fn){this.events[k]=fn;}
    focus(){focused=this;}blur(){if(focused===this)focused=null;}
  }
  const body=new Element('body'),html=new Element('html');
  const document={getElementById:()=>null,body,documentElement:html,readyState:'complete',createElement:t=>new Element(t),querySelector:s=>body.querySelector(s),addEventListener(k,fn){events['doc:'+k]=fn;}};
  const window={SomaAuth:{currentUser(){return user;}},addEventListener(k,fn){events[k]=fn;},dispatchEvent(event){events[event.type]?.(event);}};
  vm.runInNewContext(source,{document,window,location:{pathname:'/3dcomp.html',protocol:'https:'},
    Math:Object.assign(Object.create(Math),{random:()=>.4}),CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},
    getComputedStyle:()=>({getPropertyValue:()=> '#f59e0b'}),setTimeout(fn){timers.set(++sequence,fn);return sequence;},clearTimeout(id){timers.delete(id);}});
  const root=body.querySelector('.soma-game'),query=s=>root.querySelector(s);
  return {body,root,query,events,timers,focused:()=>focused,
    setUser(value){user=value;events['soma:settings-changed']();},
    setSite(value){window.SomaSiteSettings={miniGameEnabled:value};events['soma:site-settings']();},
    clickTile(i){const tile=query('.soma-game-board').children[i];query('.soma-game-board').events.click({target:tile});}};
}
test('game is available to guests, builds its board only on open, and restores focus on Escape',()=>{
  const p=page({signedIn:false});assert.equal(p.root.hidden,false);
  assert.equal(p.query('.soma-game-board').children.length,0);
  const launch=p.query('.soma-game-launcher');launch.events.click();
  assert.equal(p.query('.soma-game-panel').hidden,false);assert.equal(p.query('.soma-game-board').children.length,16);
  assert.equal(p.query('select').value,'computing');
  p.root.events.keydown({key:'Escape',target:p.query('.soma-game-close'),stopPropagation(){}});
  assert.equal(p.query('.soma-game-panel').hidden,true);assert.equal(p.focused(),launch);
});
test('saved visibility closes and hides the game, then re-enabling or sign-out restores it',()=>{
  const p=page({enabled:false});assert.equal(p.root.hidden,true);assert.equal(p.body.classList.contains('soma-game-ready'),false);
  p.setUser({settings:{miniGameEnabled:true}});assert.equal(p.root.hidden,false);p.query('.soma-game-launcher').events.click();
  p.setUser({settings:{miniGameEnabled:false}});assert.equal(p.root.hidden,true);assert.equal(p.query('.soma-game-panel').hidden,true);
  p.setUser(null);assert.equal(p.root.hidden,false);assert.equal(p.body.classList.contains('soma-game-ready'),true);
});
test('a global game switch overrides a signed-in learner preference',()=>{
  const p=page();p.setSite(false);assert.equal(p.root.hidden,true);p.setUser({settings:{miniGameEnabled:true}});assert.equal(p.root.hidden,true);p.setSite(true);assert.equal(p.root.hidden,false);
});
test('opening the guide closes the game and keyboard arrows move across the four-column board',()=>{
  const p=page();p.query('.soma-game-launcher').events.click();
  const tiles=p.query('.soma-game-board').children;let prevented=false;
  p.root.events.keydown({target:tiles[0],key:'ArrowDown',preventDefault(){prevented=true;}});
  assert.ok(prevented);assert.equal(p.focused(),tiles[4]);
  p.events['soma:floating-open']({detail:{panel:'guide'}});assert.equal(p.query('.soma-game-panel').hidden,true);
});
test('closing a round cancels mismatch work and leaves no repeating background timers',()=>{
  const p=page();p.query('.soma-game-launcher').events.click();p.clickTile(0);
  for(let i=1;i<16;i++){p.clickTile(i);if(p.timers.size)break;}
  // Either a match was made, or the mismatch timer is active; closing clears it.
  p.query('.soma-game-close').events.click();assert.equal(p.timers.size,0);
  p.query('.soma-game-new').events.click();assert.match(p.query('.soma-game-score').textContent,/0 \/ 8 pairs · 0 turns/);
});
