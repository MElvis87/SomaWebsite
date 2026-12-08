import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
const source=await readFile('assets/js/soma-auth-client.js','utf8');
test('suspension popup shows the contact message, clears the password, traps focus and closes with Escape',()=>{
  const dom=makeDOM('<form><input id="signInEmail"><input id="signInPassword"></form>');
  dom.document.createTextNode=text=>{const node=new dom.Element('text');node.textContent=text;return node;};
  Object.defineProperty(dom.document,'activeElement',{get:()=>dom.focused()});Object.defineProperty(dom.Element.prototype,'isConnected',{get(){return !!this.closest('body');}});
  const email=dom.document.getElementById('signInEmail'),password=dom.document.getElementById('signInPassword');password.value='private-password';email.focus();
  const context={document:dom.document};const start=source.indexOf('  function showSuspensionNotice()');vm.runInNewContext(source.slice(start,source.indexOf('  async function handleSignIn',start)),context);
  context.showSuspensionNotice();const overlay=dom.document.getElementById('somaSuspensionNotice'),panel=overlay.querySelector('section'),close=panel.querySelector('button'),contact=panel.querySelector('a');
  assert.equal(panel.getAttribute('role'),'alertdialog');assert.match(panel.textContent,/Account Suspended\.Reasons yet to be specified/);assert.match(panel.textContent,/elvismukuru23@gmail.com/);assert.equal(contact.href,'mailto:elvismukuru23@gmail.com');assert.equal(password.value,'');assert.equal(dom.focused(),close);
  dom.emit(overlay,'keydown',{key:'Tab'});assert.equal(dom.focused(),contact);dom.emit(overlay,'keydown',{key:'Tab',shiftKey:true});assert.equal(dom.focused(),close);
  context.showSuspensionNotice();assert.equal(dom.document.querySelectorAll('#somaSuspensionNotice').length,1);
  dom.emit(overlay,'keydown',{key:'Escape'});assert.equal(dom.document.getElementById('somaSuspensionNotice'),null);assert.equal(dom.focused(),email);assert.equal(dom.document.body.classList.contains('soma-suspension-open'),false);
});
