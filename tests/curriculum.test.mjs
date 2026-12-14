import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,stat} from 'node:fs/promises';
import {lessons} from '../content/curriculum.mjs';
import {modelAssignments} from '../content/model-assignments.mjs';
const sourceModels=JSON.parse(await readFile('content/source-models.json','utf8'));

test('all six subjects have substantial notes, applied tasks, explained quizzes and HTTPS sources',()=>{
  assert.equal(lessons.length,64);
  assert.equal(new Set(lessons.map(l=>l.id)).size,64);
  for (const subject of ['biology','chemistry','physics','computing','geography','culture']) {
    assert.equal(lessons.filter(l=>l.subject===subject).length,subject==='culture'?24:8);
  }
  const positions=new Set();
  for (const lesson of lessons) {
    assert.equal(lesson.sections.length,3);
    assert.ok(lesson.sections.map(s=>s[1]).join(' ').split(/\s+/).length>=90,lesson.title);
    assert.ok(lesson.activity.length>60);
    assert.ok(lesson.model.length>30);
    assert.equal(new URL(lesson.source[1]).protocol,'https:');
    assert.equal(lesson.questions.length,2);
    for (const question of lesson.questions) {
      assert.equal(new Set(question.options).size,3);
      assert.ok(Number.isInteger(question.answer) && question.answer>=0 && question.answer<3);
      assert.ok(question.explanation.length>30 || question.explanation.includes('=')); positions.add(question.answer);
    }
  }
  assert.equal(positions.size,3);
});

test('every custom viewer has a real lightweight local thumbnail',async()=>{
  let count=0;
  for (const page of ['3dbio.html','3dchem.html','3dculture.html','3dphysics.html','3dcomp.html','3dgeo.html']) {
    const html=await readFile(page,'utf8');
    for (const [tag] of html.matchAll(/<soma-viewer\b[^>]*>/g)) {
      const poster=tag.match(/poster="([^"]+)"/)?.[1]; assert.ok(poster,tag);
      const info=await stat(poster); assert.ok(info.size>1000 && info.size<100000);
      count++;
    }
  }
  assert.equal(count,5+Object.keys(modelAssignments).length+sourceModels.length);
});

function quizHarness() {
  const listeners={}; let focused=false;
  const fields=[0,1].map(answer=>{
    const labels=[0,1,2].map(()=>({attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}}));
    const inputs=labels.map((label,index)=>({value:String(index),focus(){focused=true;},closest(){return label;}}));
    const feedback={hidden:true};
    return {answer,labels,inputs,feedback,selected:null,attrs:{},
      getAttribute(k){return k==='data-answer'?String(answer):this.attrs[k];},
      setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},
      querySelector(selector){if(selector==='input:checked')return this.selected===null?null:inputs[this.selected];
        if(selector==='input')return inputs[0]; if(selector==='.soma-quiz-feedback')return feedback;
        return inputs[Number(selector.match(/value="(\d)"/)[1])];},
      querySelectorAll(){return labels;}};
  });
  const result={textContent:''};
  const form={matches(s){return s==='.soma-lesson-quiz';},querySelectorAll(){return fields;},querySelector(){return result;}};
  return {listeners,fields,result,form,get focused(){return focused;},
    document:{addEventListener(name,fn){listeners[name]=fn;}}};
}
const quizScript=await readFile('assets/js/soma-lesson-quiz.js','utf8');
test('quiz prevents incomplete grading, reports score and explanations, and clears stale feedback',()=>{
  const h=quizHarness(); vm.runInNewContext(quizScript,{document:h.document});
  let prevented=false; const event={target:h.form,preventDefault(){prevented=true;}};
  h.listeners.submit(event); assert.ok(prevented); assert.ok(h.focused);
  assert.match(h.result.textContent,/each question/); assert.ok(h.fields.every(f=>f.feedback.hidden));
  h.fields[0].selected=0; h.fields[1].selected=2;
  h.listeners.submit(event); assert.match(h.result.textContent,/1 of 2 correct/);
  assert.ok(h.fields.every(f=>!f.feedback.hidden));
  assert.equal(h.fields[1].labels[1].attrs['data-correct'],'true');
  h.listeners.change({target:{closest(){return h.form;}}});
  assert.equal(h.result.textContent,''); assert.ok(h.fields.every(f=>f.feedback.hidden));
  h.fields[1].selected=1; h.listeners.submit(event); assert.match(h.result.textContent,/2 of 2 correct/);
  h.listeners.reset({target:h.form}); assert.equal(h.result.textContent,'');
  assert.ok(h.fields.every(f=>f.labels.every(l=>!l.attrs['data-correct'])));
});

test('unrelated forms are not intercepted',()=>{
  const h=quizHarness(); vm.runInNewContext(quizScript,{document:h.document});
  h.listeners.submit({target:{matches(){return false;}},preventDefault(){assert.fail('Unrelated form intercepted');}});
});

test('poster is a lazy image, title remains plain text, and a missing poster preserves activation',async()=>{
  class Element {
    constructor(){this.attrs={};this.children=[];this.listeners={};this.parts={};}
    getAttribute(k){return this.attrs[k]||null;}
    setAttribute(k,v){this.attrs[k]=v;}
    set innerHTML(value){this.markup=value;this.parts.small={textContent:''};}
    querySelector(s){return this.parts[s];}
    addEventListener(name,fn){this.listeners[name]=fn;}
    appendChild(child){this.children.push(child);return child;}
    prepend(child){this.children.unshift(child);}
    remove(){this.removed=true;}
  }
  const window={matchMedia(){return {matches:false};}};
  const document={currentScript:null,createElement(){return new Element();}};
  vm.runInNewContext(await readFile('assets/js/soma-viewer.js','utf8'),{
    window,document,navigator:{},HTMLElement:Element,customElements:{get(){return false;},define(){}}});
  const host=new window.SomaViewer();
  host._name='<img onerror=bad> Model';host.attrs.poster='assets/images/model-previews/Amoeba.webp';
  let activated=0;host._activate=()=>activated++;
  host._buildStart();
  const button=host.children[0],image=button.children[0];
  assert.equal(image.loading,'lazy');assert.equal(image.decoding,'async');assert.equal(image.alt,'');
  assert.equal(image.src,host.attrs.poster);
  assert.equal(button.parts.small.textContent,host._name+' · interactive model');
  assert.ok(!button.markup.includes(host._name)); assert.equal(activated,0);
  image.listeners.error(); assert.ok(image.removed);
  button.listeners.click();assert.equal(activated,1);
  host._buildStart();assert.equal(host.children.at(-1).children[0].src,host.attrs.poster);
});
