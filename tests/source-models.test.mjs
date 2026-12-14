import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
const models=JSON.parse(await readFile('content/source-models.json','utf8'));
const pages={Biology:'3dbio.html',Chemistry:'3dchem.html',Physics:'3dphysics.html',Geography:'3dgeo.html',Culture:'3dculture.html'};
test('source models have subject folders, compressed embedded assets, notes, annotations and explained quizzes',async()=>{
 assert.equal(models.length,74);assert.equal(new Set(models.map(m=>m.id)).size,models.length);
 for(const m of models){
  assert.equal(m.src,`assets/3dmodels/${m.subject}/${m.id}.glb`);
  const b=await readFile(m.src);assert.equal(b.length,m.bytes);assert.ok(b.length<8_000_000,m.id+' exceeds web budget');
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
  const len=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+len)),bin=b.subarray(28+len);
  assert.ok(g.extensionsRequired.includes('EXT_meshopt_compression'));assert.ok(g.buffers.every(x=>!x.uri));
  for(const im of g.images||[]){assert.equal(im.mimeType,'image/ktx2');const v=g.bufferViews[im.bufferView],data=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);assert.equal(data.subarray(0,12).toString('hex'),'ab4b5458203230bb0d0a1a0a');assert.ok(data.readUInt32LE(20)<=1024&&data.readUInt32LE(24)<=1024);}
  const poster=await stat(m.poster);assert.ok(poster.size>1000&&poster.size<100000,m.id+' preview budget');
  assert.equal(m.sections.length,3);assert.ok(m.sections.every(s=>s[1].length>50));assert.equal(m.questions.length,2);
  for(const q of m.questions){assert.equal(q.options.length,3);assert.equal(new Set(q.options).size,3);assert.ok(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<3);assert.ok(q.explanation.length>100);}
  assert.ok(m.notes.length>0);assert.ok(m.notes.every(n=>n.title&&n.text.length>35&&(n.at||n.position)));
  assert.equal(m.validationErrors,0);
  const html=await readFile(pages[m.subject],'utf8');assert.equal(html.split('src="'+m.src+'"').length-1,1,m.id+' duplicated or missing viewer');
  assert.ok(html.includes('id="'+m.id+'"'));assert.ok(html.includes('name="'+m.id+'-q0"'));assert.ok(html.includes('name="'+m.id+'-q1"'));
  const start=html.indexOf('id="'+m.id+'"');const end=html.indexOf('</article>',start);const block=html.slice(start,end);assert.ok(!/work.in.progress|model limitations/i.test(block));
 }
});
test('previously uploaded author models and discarded alternates are not duplicated',()=>{
 const files=new Set(models.map(m=>m.sourceFile));for(const name of ['Amoeba','Heart','LBC','ElectricBell','ElectricBell1','Kalangu','Long Drum','DC-Motor','Simple-Circuit','Thermos-Flask','mosquito_larvae','Prism','Leaves'])assert.ok(!files.has(name+'.blend'),name);
});
