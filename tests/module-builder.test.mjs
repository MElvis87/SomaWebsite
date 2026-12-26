import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateLesson} from '../lib/soma-admin.mjs';
import {storeModuleAsset,moduleAsset} from '../lib/soma-module-assets.mjs';
import {searchLessons} from '../lib/soma-search.mjs';

const base={key:'3dbio.html#custom-test-module',title:'Cell comparison',notes:[],published:true,placement:{mode:'inside',target:'collapseCell'}};
const model={title:'Plant xylem',src:'assets/3dmodels/model.glb',annotations:[{title:'Cell wall',position:'0m 1m 0m',normal:'0 1 0'}],notes:'Plant tissue notes',fact:'Xylem carries water',quiz:{title:'Which tissue carries water?',choices:['Xylem','Phloem'],answer:0}};
test('module builder preserves ordered teaching blocks, per-model materials and subject placement',()=>{
 const lesson=validateLesson({...base,blocks:[
  {type:'overview',title:'Overview',text:'Introduction to plant tissues.'},
  {type:'quick-facts',title:'Quick facts',items:['Vascular tissues transport materials.']},
  {type:'concepts',title:'Key concepts',items:['Xylem','Phloem']},
  {type:'comparison',title:'Compare plant tissues',models:[model,{...model,title:'Phloem'}]},
  {type:'research',title:'Research links',links:[{label:'Reference',url:'https://example.test/plants'}]}
 ]});
 assert.equal(lesson.placement.target,'collapseCell');
 assert.deepEqual(lesson.blocks.map(item=>item.type),['overview','quick-facts','concepts','comparison','research']);
 assert.equal(lesson.blocks[3].models[0].annotations[0].title,'Cell wall');
 assert.equal(searchLessons({q:'Plant xylem',type:'model'},[lesson]).results[0].url,'3dbio.html#custom-test-module-block-3-0');
 assert.equal(searchLessons({q:'Plant xylem',type:'model'},[{...lesson,published:false}]).results.some(item=>item.url.includes('custom-test-module')),false);
 assert.equal(searchLessons({q:'Plant xylem',type:'model'},[lesson,{id:'collapseCell',page:'3dbio.html',published:false}]).results.some(item=>item.url.includes('custom-test-module')),false);
 assert.throws(()=>validateLesson({...base,published:false,placement:{mode:'inside',target:'another-subject'}}),/placement/);
 assert.throws(()=>validateLesson({...base,blocks:[{type:'research',title:'Links',links:[{label:'Unsafe',url:'javascript:alert(1)'}]}]}),/HTTPS/);
});
test('module assets accept a project GLB and reject executable files',async()=>{
 const records=new Map();
 const bucket={async put(key,body){records.set(key,{body,size:body.length});},async get(key){return records.get(key);}};
 const catalog=JSON.parse(await readFile('content/source-models.json','utf8'));
 const file=await readFile(catalog[0].src);
 const uploaded=await storeModuleAsset(new Uint8Array(file),bucket);
 const key=uploaded.url.split('/').at(-1);
 const response=await moduleAsset(key,{method:'GET'},bucket);
 assert.equal(response.headers.get('content-type'),'model/gltf-binary');
 assert.equal(response.headers.get('x-content-type-options'),'nosniff');
 assert.equal((await response.arrayBuffer()).byteLength,file.length);
 await assert.rejects(storeModuleAsset(new TextEncoder().encode('<svg onload="alert(1)"/>'),bucket),{status:400});
 assert.equal((await moduleAsset('../secret',{method:'GET'},bucket)).status,404);
});

test('original content edits preserve layouts and validate Sketchfab source changes',async()=>{
 const html=await readFile('3dbio.html','utf8');
 const embeds=[...html.matchAll(/<iframe\b[^>]*data-author-field="sketchfab"[^>]*>/g)]
   .map(match=>match[0]).filter(tag=>tag.includes('data-author-topic="cellCollapseTwo"'));
 assert.equal(embeds.length,2);
 const embed=embeds[0];
 const key=embed.match(/data-author-key="([^"]+)"/)[1];
 const source=embed.match(/src="([^"]+)"/)[1];
 const lesson=validateLesson({...base,key:'3dbio.html#cellCollapseTwo',placement:undefined,originalEdits:[{key,field:'sketchfab',value:source}]});
 assert.deepEqual(lesson.originalEdits,[{key,field:'sketchfab',value:source}]);
 assert.throws(()=>validateLesson({...lesson,originalEdits:[{key,field:'sketchfab',value:'https://example.test/embed'}]}),/URL/);
 assert.throws(()=>validateLesson({...lesson,originalEdits:[{key,field:'link',value:'javascript:alert(1)'}]}),/URL/);
 const comparison=validateLesson({...base,blocks:[{type:'comparison',title:'Cell models',models:embeds.map((tag,i)=>({title:i?'Animal cell':'Plant cell',sourceType:'sketchfab',src:tag.match(/src="([^"]+)"/)[1],credit:i?'brubsaqui':'InfraTrace.ch',annotations:[]}))}]});
 assert.equal(comparison.blocks[0].models.length,2);
 assert.equal(comparison.blocks[0].models[0].credit,'InfraTrace.ch');
});

test('a saved topic can contain another module and hidden topics hide their children from search',()=>{
 const topic=validateLesson({...base,key:'3dchem.html#custom-equipment',title:'Laboratory Equipment',kind:'topic',placement:undefined});
 const child=validateLesson({...base,key:'3dchem.html#custom-test-tube',title:'Laboratory Test Tube',notes:['An apparatus for holding samples.'],placement:{mode:'inside',target:topic.id}},[topic]);
 assert.equal(child.placement.target,topic.id);
 assert.throws(()=>validateLesson({...topic,placement:{mode:'inside',target:child.id}},[child]),/placement chain/);
 assert.equal(searchLessons({q:'Laboratory Test Tube'},[{...topic,published:false},child]).results.some(item=>item.url.includes(child.id)),false);
});

test('single viewer placement persists independently of comparison and grid layouts',()=>{
 for(const viewerPlacement of ['below','centered','beside','beside-left']){
   const lesson=validateLesson({...base,blocks:[{type:'model',title:'Viewer',models:[model],viewerPlacement}]});
   assert.equal(lesson.blocks[0].viewerPlacement,viewerPlacement);
 }
 assert.throws(()=>validateLesson({...base,blocks:[{type:'model',title:'Viewer',models:[model],viewerPlacement:'invalid'}]}),/placement/);
 assert.throws(()=>validateLesson({...base,blocks:[{type:'comparison',title:'Compare',models:[model,model],viewerPlacement:'beside'}]}),/placement/);
});
