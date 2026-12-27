import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
test('overlay coordinator closes search and menus for another panel but preserves newly opened search',()=>{
 const events={};let clicked=0,cleared=0,menus=0;
 vm.runInNewContext(readFileSync('assets/js/soma-overlays.js','utf8'),{window:{addEventListener:(k,f)=>events[k]=f,SomaSearch:{clear(){cleared++;}},bootstrap:{Collapse:{getOrCreateInstance:()=>({hide(){menus++;}})}}},document:{getElementById:()=>({click(){clicked++;}}),querySelectorAll:s=>s==='.navbar-collapse.show'?[{}]:[]}});
 events['soma:floating-open']({detail:{panel:'bookmarks'}});assert.equal(clicked,1);assert.equal(cleared,1);assert.equal(menus,1);
 events['soma:floating-open']({detail:{panel:'search'}});assert.equal(cleared,1);assert.equal(menus,2);
});
