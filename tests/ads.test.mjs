import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inspectCreative,cleanAd,cleanAdSettings,MAX_AD_BYTES,LEGACY_ADS,boundedBytes,mediaResponse,uploadAd} from '../lib/soma-ads.mjs';
import {mongoAdStorage} from '../lib/soma-ads-mongo.mjs';
test('creatives reject disguised files, unbounded uploads, unsafe destinations and broken schedules',async()=>{
  const image=new Uint8Array(await readFile('assets/ads/ad-1.jpg'));assert.equal(inspectCreative(image,'image/jpeg'),'jpg');
  assert.throws(()=>inspectCreative(image,'image/png'));assert.throws(()=>inspectCreative(new Uint8Array(MAX_AD_BYTES+1),'image/jpeg'));assert.throws(()=>inspectCreative(new TextEncoder().encode('<svg/>'),'image/svg+xml'));
  const ad=LEGACY_ADS[0];assert.throws(()=>cleanAd({...ad,href:'https://user:pass@example.test'},ad));assert.throws(()=>cleanAd({...ad,pages:['elsewhere.html']},ad));assert.throws(()=>cleanAd({...ad,startsAt:'2030-01-01',endsAt:'2029-01-01'},ad));assert.throws(()=>cleanAdSettings({enabled:true,interval:20,duration:2}));
  assert.equal(cleanAd({...ad,src:'https://attacker.test/image.png'},ad).src,ad.src);
  const request=new Request('https://soma.test',{method:'POST',headers:{'content-length':String(MAX_AD_BYTES+1)},body:'tiny'});await assert.rejects(boundedBytes(request),error=>error.status===413);
  const rolledBack=[];await assert.rejects(uploadAd({bytes:image,type:'image/jpeg',actor:'admin',storage:{put:async()=>{},delete:async key=>rolledBack.push(key)},store:{saveAd:async()=>{throw Error('database unavailable');}}}));assert.equal(rolledBack.length,1);
});
test('local media storage serves BSON binary data and suffix ranges without filesystem uploads',async()=>{
  const records=new Map(),db={collection:()=>({async insertOne(record){records.set(record._id,{...record,bytes:{buffer:record.bytes}});},async findOne(query){return records.get(query._id)||null;},async deleteOne(query){records.delete(query._id);}})};
  const storage=mongoAdStorage(db),key=crypto.randomUUID()+'.mp4';await storage.put(key,new Uint8Array([1,2,3,4,5]),'video/mp4');
  let response=await mediaResponse(key,new Request('https://soma.test',{headers:{Range:'bytes=-2'}}),storage);assert.equal(response.status,206);assert.deepEqual([...new Uint8Array(await response.arrayBuffer())],[4,5]);
  response=await mediaResponse(key,new Request('https://soma.test',{headers:{Range:'bytes=1-2,3-4'}}),storage);assert.equal(response.status,416);
  await storage.delete(key);assert.equal((await mediaResponse(key,new Request('https://soma.test'),storage)).status,404);
});

test('uploads detect a valid file when the browser omits its MIME type',async()=>{
 const bytes=new Uint8Array(await readFile('assets/ads/ad-1.jpg'));let metadata;
 const result=await uploadAd({bytes,type:'application/octet-stream',actor:'admin',storage:{async put(key,data,type){metadata={key,type};},async delete(){}},store:{async saveAd(){}}});
 assert.equal(result.ad.type,'image/jpeg');assert.equal(metadata.type,'image/jpeg');assert.ok(metadata.key.endsWith('.jpg'));
});
