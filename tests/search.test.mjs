import test from 'node:test';
import assert from 'node:assert/strict';
import {searchLessons} from '../lib/soma-search.mjs';
import index from '../lib/soma-search-index.mjs';
import {readFile} from 'node:fs/promises';
test('global search spans subjects and filters actual models versus placeholders',()=>{
 assert.ok(new Set(searchLessons().results.map(x=>x.subject)).size>1);
 const models=searchLessons({type:'model',available:'true'}).results;assert.ok(models.length);assert.ok(models.every(x=>x.type==='model'&&x.available));
 assert.ok(searchLessons({type:'model'}).results.some(x=>!x.available));
 assert.ok(searchLessons({q:'heart',type:'quiz',subject:'Biology'}).results.length);
});
test('synonyms and a single typing error retrieve relevant lessons',()=>{
 assert.ok(searchLessons({q:'cpu'}).total);assert.ok(searchLessons({q:'mountan'}).total);assert.ok(searchLessons({q:'mountan'}).suggestion);
});
test('hidden parent topics cannot leak descendants and custom published topics are searchable',()=>{
 const entry=index.find(x=>x.type==='model'&&x.ancestors.length);const hidden={page:entry.page,id:entry.ancestors[0],published:false};
 const result=searchLessons({q:entry.title},[hidden]);assert.ok(!result.results.some(x=>x.url===entry.page+'#'+entry.id));
 const custom={page:'3dbio.html',id:'custom-sample',title:'Unique prototype lesson',notes:['Example content'],published:true};assert.equal(searchLessons({q:'Unique prototype'},[custom]).results[0].url,'3dbio.html#custom-sample');assert.equal(searchLessons({q:'Unique prototype'},[{...custom,published:false}]).total,0);
});
test('every indexed destination exists and external embeds are not mistaken for models',async()=>{
 for(const page of new Set(index.map(x=>x.page))){const html=await readFile(page,'utf8');for(const item of index.filter(x=>x.page===page))assert.ok(html.includes('id="'+item.id+'"'),page+'#'+item.id);}
 assert.ok(index.filter(x=>x.type==='model').some(x=>!x.available));assert.equal(searchLessons({q:'x'.repeat(500)}).query.length,120);
});

test('public search endpoint applies administrator visibility without exposing saved override records',async()=>{
 const {publicSiteRequest}=await import('../lib/soma-admin.mjs');
 const result=await publicSiteRequest({path:'search',method:'GET',input:{q:'heart',type:'model',available:'true'},store:{content:async()=>[]}});
 assert.ok(result.total);assert.ok(result.results.every(x=>x.type==='model'&&x.available));assert.ok(result.results.every(x=>!('notes' in x)&&!('ancestors' in x)));
});
