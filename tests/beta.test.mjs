import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
const code=await readFile('assets/js/soma-beta.js','utf8');
function fixture(saved=[]){const dom=makeDOM(),storage=new Map(saved),calls=[],windowEvents={};dom.Element.prototype.showModal=function(){this.open=true;};dom.Element.prototype.close=function(){this.open=false;};dom.Element.prototype.reset=function(){};vm.runInNewContext(code,{window:{addEventListener:(type,fn)=>windowEvents[type]=fn},document:dom.document,location:{pathname:'/3dbio'},localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},AbortSignal,fetch:async(url,options)=>{calls.push({url,...JSON.parse(options.body)});return new Response('{"ok":true}');}});return {...dom,storage,calls,windowEvents};}
test('beta notice dismisses persistently and the complete welcome tour remains replayable',()=>{const f=fixture(),notice=f.document.querySelector('.soma-beta-notice');notice.querySelector('.soma-beta-notice-close').click();assert.equal(notice.hidden,true);assert.equal(f.storage.get('somaBetaNoticeV1'),'dismissed');f.document.querySelector('.soma-beta-tour').click();const dialog=f.document.querySelector('.soma-beta-dialog');assert.equal(dialog.open,true);for(let i=0;i<5;i++){assert.match(dialog.textContent,new RegExp((i+1)+' of 5'));if(i===2)assert.equal(dialog.querySelector('a').href,'3dbio.html#heart-model');if(i===3)assert.equal(dialog.querySelector('a').href,'3dbio.html#heart-quiz');dialog.children[3].children.at(-1).click();}assert.equal(dialog.open,false);assert.equal(f.storage.get('somaWelcomeTourV1'),'complete');f.document.querySelector('.soma-beta-tour').click();assert.match(dialog.textContent,/1 of 5/);});
test('feedback submits only intended fields and confirms server success inside the dialog',async()=>{const f=fixture();f.document.querySelector('.soma-beta-launcher').click();f.document.getElementById('somaFeedbackCategory').value='bug';f.document.getElementById('somaFeedbackMessage').value='A useful report about the model.';f.document.getElementById('somaFeedbackEmail').value='test@example.test';const form=f.document.querySelector('form');await form.events.submit({preventDefault(){}});assert.equal(f.calls.length,1);assert.deepEqual(Object.keys(f.calls[0]).sort(),['category','email','message','page','url']);assert.equal(f.calls[0].page,'3dbio');assert.match(form.textContent,/feedback has been saved/);assert.equal(form.children.at(-1).disabled,false);});

test('tool drawer toggles accessible rollout state, closes on Escape and respects game availability',()=>{
 const f=fixture(),drawer=f.document.querySelector('.soma-tools-drawer'),toggle=f.document.getElementById('somaToolsToggle'),items=f.document.getElementById('somaToolsItems');
 assert.equal(toggle.getAttribute('aria-expanded'),'false');assert.equal(items.inert,true);
 toggle.click();assert.equal(drawer.dataset.open,'true');assert.equal(toggle.getAttribute('aria-label'),'Close learning tools');assert.equal(items.inert,false);
 f.events.keydown({key:'Escape',preventDefault(){}});assert.equal(drawer.dataset.open,'false');assert.equal(f.focused(),toggle);
 const shortcut=f.document.querySelector('.soma-tools-game');assert.equal(shortcut.hidden,true);
 const game=f.document.createElement('div');game.className='soma-game';f.document.body.appendChild(game);f.windowEvents['soma:game-availability']();assert.equal(shortcut.hidden,false);
 game.hidden=true;f.windowEvents['soma:game-availability']();assert.equal(shortcut.hidden,true);
 toggle.click();f.windowEvents['soma:floating-open']();assert.equal(drawer.dataset.open,'false');
});

test('first-entry beta overlay appears once, continues accessibly and respects previous dismissal',()=>{
 const first=fixture(),notice=first.document.querySelector('.soma-beta-notice');
 assert.equal(notice.open,true);
 assert.equal(notice.hidden,false);
 assert.equal(first.storage.get('somaBetaNoticeV2'),'seen');
 const continueButton=notice.querySelector('.soma-beta-notice-actions').children[0];
 assert.equal(first.focused(),continueButton);
 continueButton.click();
 assert.equal(notice.open,false);
 assert.equal(notice.hidden,true);
 const returning=fixture([...first.storage]);
 assert.equal(returning.document.querySelector('.soma-beta-notice').hidden,true);
 const previouslyDismissed=fixture([['somaBetaNoticeV1','dismissed']]);
 assert.equal(previouslyDismissed.document.querySelector('.soma-beta-notice').hidden,true);
});

test('beta overlay can open the tour and Escape closes it',()=>{
 const f=fixture(),notice=f.document.querySelector('.soma-beta-notice');
 notice.querySelector('.soma-beta-notice-actions').children[1].click();
 assert.equal(notice.open,false);
 assert.equal(f.document.querySelector('.soma-beta-dialog').open,true);
 const escaped=fixture(),overlay=escaped.document.querySelector('.soma-beta-notice');
 escaped.emit(overlay,'cancel');
 assert.equal(overlay.hidden,true);
});
