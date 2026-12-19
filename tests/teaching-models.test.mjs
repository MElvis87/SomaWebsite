import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {modelAssignments} from '../content/model-assignments.mjs';
import {lessons} from '../content/curriculum.mjs';

test('teaching assets cover core lessons with subject folders, bounded geometry and accessible annotations',async()=>{
  const folders={biology:'Biology',chemistry:'Chemistry',physics:'Physics',computing:'Computing',geography:'Geography',culture:'Culture'};
  for(const lesson of lessons.filter(l=>l.subject!=='culture'))assert.ok(modelAssignments[lesson.id],lesson.id);
  for(const [id,model] of Object.entries(modelAssignments)){
    const lesson=lessons.find(l=>l.id===id);assert.ok(lesson,id);
    assert.ok(model.src.startsWith('assets/3dmodels/'+folders[lesson.subject]+'/'),id);
    const b=await readFile(model.src);assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
    assert.ok(b.length<2_000_000,id+' exceeds 2MB budget');assert.equal(b.length,model.bytes);
    const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    assert.ok(gltf.meshes.length>0);assert.ok(gltf.meshes.length<=12,id+' exceeds draw call budget');
    assert.ok(!gltf.images?.length,id+' should not need texture downloads');assert.ok(gltf.buffers.every(b=>!b.uri));
    let triangles=0;
    for(const mesh of gltf.meshes)for(const p of mesh.primitives){assert.ok(gltf.accessors[p.attributes.POSITION].count>0);triangles+=gltf.accessors[p.indices].count/3;}
    assert.ok(triangles<70000,id+' exceeds triangle budget');
    const image=await stat(model.poster);assert.ok(image.size>1000&&image.size<100000,id+' preview budget');
    assert.ok(model.notes.length>=3,id);assert.ok(model.description.length>50);
    for(const n of model.notes){assert.ok(n.title&&n.text.length>25);assert.ok(n.position.split(' ').length===3&&n.position.split(' ').every(v=>Number.isFinite(Number(v))));}
    const page={biology:'3dbio',chemistry:'3dchem',physics:'3dphysics',computing:'3dcomp',geography:'3dgeo',culture:'3dculture'}[lesson.subject];
    const html=await readFile(page+'.html','utf8');
    assert.ok(html.includes('src="'+model.src+'"'),id+' viewer missing');
    const labels=Array.from(html.matchAll(/<dt\b[^>]*>([\s\S]*?)<\/dt>/g), match=>match[1].replace(/<[^>]*>/g,''));
    for(const n of model.notes)assert.ok(labels.includes(n.title),id+' accessible label missing');
    assert.ok(html.includes('assets/js/soma-viewer.js'));
  }
});
