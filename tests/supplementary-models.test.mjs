import test from 'node:test';import assert from 'node:assert/strict';import {readFile,stat} from 'node:fs/promises';import lessons from '../lib/soma-supplementary-lessons.mjs';import catalog from '../lib/soma-admin-catalog.mjs';import {validateLesson,publicSiteRequest} from '../lib/soma-admin.mjs';import {searchLessons} from '../lib/soma-search.mjs';
test('supplementary lessons are populated editable modules across all six subjects',()=>{
 assert.equal(lessons.length,12);assert.equal(new Set(lessons.map(l=>l.page)).size,6);
 for(const lesson of lessons){const saved=validateLesson(lesson);assert.ok(saved.blocks.length>=6);assert.ok(saved.blocks.some(b=>b.type==='quiz'));assert.ok(saved.blocks.some(b=>b.type==='research'));assert.ok(catalog.some(l=>l.key===lesson.key));for(const model of saved.blocks.flatMap(b=>b.models||[])){assert.ok(model.annotations.length);assert.ok(model.notes);}}
});
test('new GLB geometry has valid bounds, triangle indices and a small total footprint',async()=>{
 let bytes=0,count=0;for(const lesson of lessons)for(const model of lesson.blocks.flatMap(b=>b.models||[])){
 const buf=await readFile(model.src);count++;bytes+=buf.length;assert.equal(buf.toString('ascii',0,4),'glTF');assert.equal(buf.readUInt32LE(8),buf.length);assert.ok(buf.length<150000);const js=buf.readUInt32LE(12),data=JSON.parse(buf.toString('utf8',20,20+js)),bin=28+js;assert.ok(data.nodes.length>0);for(const mesh of data.meshes){const prim=mesh.primitives[0],pos=data.accessors[prim.attributes.POSITION],indices=data.accessors[prim.indices],view=data.bufferViews[indices.bufferView];assert.ok(pos.min.every(Number.isFinite));assert.equal(indices.count%3,0);for(let i=0;i<indices.count;i++)assert.ok(buf.readUInt16LE(bin+view.byteOffset+i*2)<pos.count);}assert.ok((await stat(model.poster)).size>0);}
 assert.equal(count,16);assert.ok(bytes<1500000);
});
test('new modules are discoverable and saved visibility overrides win',async()=>{
 const lesson=lessons.find(l=>l.id.includes('stack-queue'));assert.ok(searchLessons({q:'stack queue'}).results.some(r=>r.url===lesson.key));const store={settings:async()=>({}),content:async()=>[{...lesson,published:false}]};const result=await publicSiteRequest({path:'config',method:'GET',input:{page:lesson.page},store});const match=result.lessons.filter(l=>l.id===lesson.id);assert.equal(match.length,1);assert.equal(match[0].published,false);assert.equal(match[0].blocks,undefined);
});
