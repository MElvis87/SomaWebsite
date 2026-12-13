import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
test('subject model iframes contain only real Sketchfab model IDs',async()=>{
 let valid=0,empty=0;
 for(const name of ['3dbio','3dchem','3dcomp','3dculture','3dgeo','3dphysics']){
  const html=await readFile(name+'.html','utf8');
  for(const match of html.matchAll(/<iframe\b[^>]*>/g)){const src=match[0].match(/src="([^"]+)"/)?.[1];assert.match(src,/^https:\/\/sketchfab\.com\/models\/[a-f\d]{32}\/embed(?:[?#].*)?$/i);valid++;}
  empty+=(html.match(/soma-model-stage soma-empty-model/g)||[]).length;
 }
 assert.equal(empty,15);assert.ok(valid>0);
});
test('model loader refuses missing, relative and fake sources without creating an iframe',async()=>{
 const dom=makeDOM();dom.document.readyState='loading';const window={};vm.runInNewContext(await readFile('assets/js/soma-model-organizer.js','utf8'),{document:dom.document,window});
 for(const src of ['', 'YOUR_SKETCHFAB_MODEL_URL_HERE','https://www.somaorbit.com/','https://sketchfab.com/models/your-model-id/embed']){
  const result=window.SomaModels.build({src,title:'Future model'});assert.equal(result.querySelector('iframe'),null);assert.match(result.textContent,/coming soon/);
 }
});
