import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {ensureAccountPreferences} from '../lib/account-preferences.mjs';
const require=createRequire(import.meta.url);
const {decks,createGame,flip,resolve}=require('../assets/js/soma-mini-game.js');

test('every subject and mixed round has sixteen cards with eight distinct, teachable pairs',()=>{
  for(const subject of [...Object.keys(decks),'mixed'])for(let seed=1;seed<=15;seed++){
    let value=seed;const rng=()=>((value=(value*1664525+1013904223)>>>0)/4294967296);
    const state=createGame(subject,rng), groups=new Map();
    assert.equal(state.cards.length,16);
    state.cards.forEach(card=>{groups.set(card.id,[...(groups.get(card.id)||[]),card]);assert.ok(card.fact.length>35);});
    assert.equal(groups.size,8);
    for(const pair of groups.values()){assert.equal(pair.length,2);assert.notEqual(pair[0].label,pair[1].label);}
    assert.equal(new Set(state.cards.map(card=>card.label)).size,16);
  }
});
test('only distinct unmatched cards can be turned, mismatches lock until resolved, and each attempt counts once',()=>{
  const state=createGame('biology',()=>.4);
  assert.equal(flip(state,-1).type,'ignored');assert.equal(flip(state,99).type,'ignored');
  assert.equal(flip(state,0).type,'first');assert.equal(flip(state,0).type,'ignored');
  const other=state.cards.findIndex(card=>card.id!==state.cards[0].id);
  assert.equal(flip(state,other).type,'mismatch');assert.equal(state.moves,1);
  assert.equal(flip(state,1).type,'ignored');resolve(state);assert.equal(state.pending,false);assert.equal(state.selected.length,0);
});
test('all matches reveal facts, produce one win, and a new round starts cleanly',()=>{
  const state=createGame('mixed'), pairs=new Map();let wins=0;
  state.cards.forEach((card,i)=>pairs.set(card.id,[...(pairs.get(card.id)||[]),i]));
  for(const indices of pairs.values()){
    assert.equal(flip(state,indices[0]).type,'first');const result=flip(state,indices[1]);
    assert.match(result.type,/^(match|win)$/);assert.ok(result.fact);if(result.type==='win')wins++;
    assert.equal(flip(state,indices[0]).type,'ignored');
  }
  assert.equal(wins,1);assert.equal(state.moves,8);assert.equal(state.matched.length,16);
  const next=createGame('chemistry');assert.equal(next.moves,0);assert.equal(next.matched.length,0);
});
test('the Node account settings sanitizer accepts strict booleans and defaults existing accounts to visible',async()=>{
  const code=await readFile('server.js','utf8');
  const fragment=code.slice(code.indexOf('function defaultSettings('),code.indexOf('function publicUser('));
  const sandbox={DEFAULT_THEME_COLOR:'#2563eb',cleanName:x=>x.trim(),isHexColor:x=>/^#[a-f\d]{6}$/i.test(x)};
  vm.runInNewContext(fragment,sandbox);
  assert.equal(sandbox.defaultSettings('Test').miniGameEnabled,true);
  for(const value of [true,false])assert.equal(sandbox.sanitizeSettings({miniGameEnabled:value}).miniGameEnabled,value);
  for(const value of ['false',0,null])assert.equal(sandbox.sanitizeSettings({miniGameEnabled:value}).miniGameEnabled,undefined);
});
test('D1 preferences are initialized once per binding and initialization failures can be retried',async()=>{
  let calls=0,fail=true;
  const db={prepare(sql){assert.match(sql,/ON DELETE CASCADE/);return {async run(){calls++;if(fail)throw Error('temporary');}};}};
  await assert.rejects(ensureAccountPreferences(db));fail=false;
  await Promise.all([ensureAccountPreferences(db),ensureAccountPreferences(db)]);assert.equal(calls,2);
});
test('all ten pages load the small shared game assets once',async()=>{
  for(const page of ['index.html','signinup.html','payment.html','3dbio.html','3dbio1.html','3dchem.html','3dphysics.html','3dgeo.html','3dcomp.html','3dculture.html']){
    const html=await readFile(page,'utf8');
    assert.equal(html.split('assets/js/soma-mini-game.js').length-1,1,page);
    assert.equal(html.split('assets/css/soma-mini-game.css').length-1,1,page);
  }
});
