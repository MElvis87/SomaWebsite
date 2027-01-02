import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateLesson} from '../lib/soma-admin.mjs';
import {storeModuleAsset,moduleAsset} from '../lib/soma-module-assets.mjs';
import {searchLessons} from '../lib/soma-search.mjs';
import catalog from '../lib/soma-admin-catalog.mjs';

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


// A content addition must remain reachable through the subject/topic block editor.
for (const page of [...new Set(catalog.map(lesson=>lesson.page))]) {
 test(page+' maps every authored lesson field to an editable topic',async()=>{
   const html=await readFile(page,'utf8');
   const topics=new Set(catalog.filter(lesson=>lesson.page===page).map(lesson=>lesson.id));
   const voidTags=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
   const stack=[],keys=new Set(),missing=[];
   const editableTypes=new Set(['text','link','image','model','sketchfab','annotation','answer','legacy-answer','explanation']);
   let textCount=0,viewerCount=0;
   const source=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
   for (const token of source.matchAll(/<\/?[a-zA-Z][\w-]*\b(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g)) {
     const value=token[0];
     if(value.startsWith('</')){
       const tag=value.match(/^<\/([\w-]+)/)[1].toLowerCase();
       const index=stack.map(node=>node.tag).lastIndexOf(tag);
       if(index>=0)stack.length=index;
       continue;
     }
     if(value.startsWith('<')){
       const tag=value.match(/^<([\w-]+)/)[1].toLowerCase();
       const attrs=Object.fromEntries([...value.matchAll(/([\w-]+)=(?:"([^"]*)"|'([^']*)')/g)].map(match=>[match[1],match[2]??match[3]]));
       const parent=stack.at(-1)||{};
       const inside=parent.inside||attrs.id==='topicsAccordion';
       const key=attrs['data-author-key'];
       const skip=parent.skip||['svg','template'].includes(tag)||(attrs.class||'').split(/\s+/).includes('accordion-button');
       if(inside&&key){
         assert.ok(editableTypes.has(attrs['data-author-field']),'Missing editor for content type '+attrs['data-author-field']);
         assert.ok(topics.has(attrs['data-author-topic']),'Unreachable field '+key);
         assert.ok(!keys.has(key),'Duplicate field '+key);keys.add(key);
       }
       if(inside&&['soma-viewer','soma-note','iframe','img','video','audio','source','model-viewer'].includes(tag)){
         viewerCount++;
         if(!key)missing.push(tag+' has no editor field');
       }
       if(!voidTags.has(tag)&&!value.endsWith('/>'))stack.push({tag,inside,skip,editable:parent.editable||!!key});
     }else{
       const parent=stack.at(-1);
       if(parent?.inside&&!parent.skip&&value.trim()){
         textCount++;
         if(!parent.editable)missing.push(value.trim().slice(0,80));
       }
     }
   }
   assert.ok(textCount>0&&viewerCount>0,'The subject audit must reach content and viewers.');
   assert.deepEqual(missing,[],'Lesson content must have editable blocks.');
 });
}

test('block bookmarks keep stable identifiers and the administrator visibility choice',()=>{
 const block={type:'notes',id:'block-stable',title:'Detailed notes',text:'Example',bookmarkable:false};
 const lesson=validateLesson({...base,blocks:[block]});
 assert.equal(lesson.blocks[0].id,'block-stable');
 assert.equal(lesson.blocks[0].bookmarkable,false);
 assert.equal(validateLesson({...base,blocks:[{...block,bookmarkable:true}]}).blocks[0].bookmarkable,true);
 assert.throws(()=>validateLesson({...base,blocks:[{...block,id:'bad#id'}]}),/identifier/);
});

for(const page of [...new Set(catalog.map(lesson=>lesson.page))]){
 test(page+' legacy quizzes expose explanations, correct answers and choice text to the builder',async()=>{
  const html=await readFile(page,'utf8');
  const questions=[...html.matchAll(/<div\b[^>]*class="qz-q"[^>]*>/g)];assert.ok(questions.length>0);
  for(const [tag] of questions){assert.match(tag,/data-ex="[^"]+"/);assert.match(tag,/data-author-field="explanation"/);assert.match(tag,/data-author-key="[^"]+"/);}
  const options=[...html.matchAll(/<button\b[^>]*class="qz-o"[^>]*>[\s\S]*?<\/button>/g)];assert.ok(options.length>0);
  for(const [option] of options){assert.match(option,/data-c="[01]"/);assert.match(option,/data-author-field="legacy-answer"/);assert.match(option,/data-author-field="text"[^>]*>[^<]+/);}
 });
}
