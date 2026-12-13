import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
const code=await readFile('assets/js/soma-ads.js','utf8');
const settle=async()=>{await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));};
async function player(role=null,interval=20,pathname='/3dbio.html'){
  const dom=makeDOM(''),created=[],timeouts=new Map(),intervals=new Map(),events={},calls=[];let now=0,id=0,mutation;
  const state={user:role?{id:'user',role}:null,ads:[{id:'ad1',src:'/api/site/ad-media/test.jpg',type:'image/jpeg',alt:'Science advertisement',href:'https://example.test'}],enabled:true};
  dom.document.createElement=tag=>{const el=new dom.Element(tag);if(tag==='video'){el.readyState=4;el.currentTime=0;el.duration=10;el.load=()=>{};el.pause=()=>el.paused=true;el.play=()=>{el.paused=false;dom.emit(el,'playing');return Promise.resolve();};}created.push(el);return el;};Object.defineProperty(dom.document,'activeElement',{get:()=>dom.focused()||dom.document.body});Object.defineProperty(dom.Element.prototype,'isConnected',{get(){return !!this.closest('body');}});
  class Clock extends Date{static now(){return now;}}
  const context={document:dom.document,location:{protocol:'https:',pathname:pathname},navigator:{},localStorage:{getItem:()=>state.user?'test-token':''},crypto,Date:Clock,AbortController,
    setTimeout:(fn,ms)=>{const key=++id;timeouts.set(key,{fn,time:now+ms});return key;},clearTimeout:key=>timeouts.delete(key),setInterval:(fn,ms)=>{const key=++id;intervals.set(key,{fn,ms});return key;},clearInterval:key=>intervals.delete(key),
    MutationObserver:class{constructor(fn){mutation=fn;}observe(){}},window:{SomaAuth:{currentUser:()=>state.user},addEventListener:(name,fn)=>events[name]=fn},
    fetch:async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify(url.includes('/events')?{ok:true}:{eligible:state.enabled&&!state.user,adFree:!!state.user,settings:{enabled:state.enabled,interval,duration:5},ads:state.ads}));}};
  vm.runInNewContext(code,context);await settle();
  async function advance(ms){const end=now+ms;for(;;){const entry=[...timeouts].filter(([,v])=>v.time<=end).sort((a,b)=>a[1].time-b[1].time)[0];if(!entry)break;now=entry[1].time;timeouts.delete(entry[0]);entry[1].fn();await settle();}now=end;}
  return {...dom,docEvents:dom.events,state,events,calls,created,timeouts,intervals,mutation,advance,settle,latest:tag=>created.filter(el=>el.tag===tag).at(-1),eventNames:()=>calls.filter(call=>call.url.includes('/events')).map(call=>JSON.parse(call.options.body).event)};
}
test('only visitors see ads; all registered accounts remain ad-free',async()=>{
  for(const role of [null]){const page=await player(role);await page.advance(20000);const image=page.latest('img');assert.ok(image);page.emit(image,'load');assert.ok(page.document.querySelector('.soma-ad-overlay'));await page.advance(1000);assert.deepEqual(page.eventNames(),['view']);page.emit(page.document.querySelector('.soma-ad-card a'),'click');await page.settle();await page.advance(4000);assert.deepEqual(page.eventNames(),['view','click','complete']);assert.equal(page.document.querySelector('.soma-ad-overlay'),null);}
  for(const role of ['free','premium','admin']){const page=await player(role);await page.advance(120000);assert.equal(page.latest('img'),undefined);assert.ok(page.calls.every(call=>call.url.startsWith('/api/site/ads?page=')));}
});
test('plan changes and hidden tabs dismiss ads immediately without counting completions',async()=>{
  const page=await player();await page.advance(20000);page.emit(page.latest('img'),'load');page.state.user={id:'user',role:'premium'};page.events['soma:settings-changed']();await page.settle();assert.equal(page.document.querySelector('.soma-ad-overlay'),null);await page.advance(6000);assert.deepEqual(page.eventNames(),[]);
  page.state.user=null;page.events['soma:settings-changed']();await page.settle();await page.advance(20000);page.emit(page.latest('img'),'load');page.document.hidden=true;page.docEvents.visibilitychange();assert.equal(page.document.querySelector('.soma-ad-overlay'),null);await page.advance(6000);assert.deepEqual(page.eventNames(),[]);
});
test('polling does not postpone longer ad intervals and media errors never count views',async()=>{
  const page=await player(null,120);await page.advance(60000);for(const timer of page.intervals.values())if(timer.ms===60000)timer.fn();await page.settle();await page.advance(60000);assert.ok(page.latest('img'));page.emit(page.latest('img'),'error');await page.advance(1000);assert.deepEqual(page.eventNames(),[]);
});
test('video impressions require playback progress and completion is recorded only at the end',async()=>{
  const page=await player();page.state.ads[0].type='video/mp4';page.events['soma:settings-changed']();await page.settle();await page.advance(20000);const video=page.latest('video');assert.equal(video.muted,true);page.emit(video,'canplay');await page.advance(1000);assert.deepEqual(page.eventNames(),[]);
  video.currentTime=1;await page.advance(200);assert.deepEqual(page.eventNames(),['view']);page.emit(page.document.querySelector('.soma-ad-sound'),'click');assert.equal(video.muted,false);
  page.emit(video,'ended');await page.settle();assert.deepEqual(page.eventNames(),['view','complete']);assert.equal(page.document.querySelector('.soma-ad-overlay'),null);assert.equal(video.paused,true);
});
test('every public page loads managed ad assets once',async()=>{
  for(const name of ['index','signinup','payment','3dbio','3dchem','3dphysics','3dgeo','3dcomp','3dculture']){const html=await readFile(name+'.html','utf8');assert.equal(html.split('src="assets/js/soma-ads.js').length,2);assert.ok(html.includes('assets/css/soma-ads.css'));}
});

test('legacy Free account details cannot show ads under the temporary Premium policy',async()=>{
 const page=await player('free');await page.advance(120000);assert.equal(page.latest('img'),undefined);assert.deepEqual(page.eventNames(),[]);
});

test('clean subject URLs send canonical ad targeting and reporting page names',async()=>{
 const p=await player(null,20,'/3dcomp');assert.ok(p.calls.some(call=>call.url==='/api/site/ads?page=3dcomp.html'));
 await p.advance(20000);p.emit(p.latest('img'),'load');await p.advance(1000);
 const event=p.calls.find(call=>call.url.includes('/events'));assert.equal(JSON.parse(event.options.body).page,'3dcomp.html');
});

test('ads wait while the welcome tour or tools drawer is open',async()=>{
 for(const kind of ['dialog','drawer']){const p=await player();const blocker=p.document.createElement(kind==='dialog'?'dialog':'div');blocker.className=kind==='dialog'?'soma-beta-dialog':'soma-tools-drawer';blocker.setAttribute(kind==='dialog'?'open':'data-open',kind==='dialog'?'':'true');p.document.body.appendChild(blocker);await p.advance(20000);assert.equal(p.latest('img'),undefined);}
});
