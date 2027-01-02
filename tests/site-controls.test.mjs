import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {makeDOM} from './helpers/dom.mjs';
const code=await readFile('assets/js/soma-site.js','utf8');
async function site(data,pathname='/3dbio.html',original='',preview){
  const dom=makeDOM('<div id="topicsAccordion"><div class="accordion-item"><h2 class="accordion-header"><button class="accordion-button">Original title</button></h2><div id="collapseCell" class="accordion-collapse"><div class="accordion-body"><div class="learn-block">Original notes</div><div class="model-container"></div>'+original+'</div></div></div></div><form id="signUpFormElement"><button type="submit"></button></form>');
  const calls=[],events=[];const window={dispatchEvent(event){events.push(event);}};
  vm.runInNewContext(code,{document:dom.document,window,Element:dom.Element,Array,location:{pathname,protocol:'https:',hash:'',search:preview?'?modulePreview='+preview.id:''},URLSearchParams,sessionStorage:{getItem:()=>preview?'{"token":"test"}':null},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},AbortSignal,
    customElements:{get(){return false;}},fetch:async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify(url.startsWith('/api/site/config')?data:{lessons:preview?[preview]:[]}));}});
  await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));return {...dom,calls,windowEvents:events,window};
}
test('published overrides use plain text, preserve quizzes, and replace models without executing HTML',async()=>{
  const p=await site({settings:{analyticsEnabled:false},lessons:[{key:'3dbio.html#collapseCell',id:'collapseCell',page:'3dbio.html',title:'<script>not code</script>',notes:['<img src=x onerror=bad>'],published:true,modelSrc:'assets/3dmodels/Example.glb',poster:'assets/images/example.webp'}]});
  const body=p.document.getElementById('collapseCell').querySelector('.accordion-body');
  assert.equal(body.querySelector('.learn-block').hidden,true);assert.match(body.querySelector('.soma-managed-notes').textContent,/<img src=x onerror=bad>/);assert.equal(body.querySelector('.soma-managed-notes').querySelector('img'),null);
  const viewer=body.querySelector('soma-viewer');assert.equal(viewer.getAttribute('src'),'assets/3dmodels/Example.glb');assert.equal(p.document.head.children.length,1);
});
test('hidden lessons and registration controls apply while new lessons join the existing accordion',async()=>{
  const p=await site({settings:{signupEnabled:false,assistantEnabled:false,miniGameEnabled:false,analyticsEnabled:false},lessons:[{id:'collapseCell',title:'Hidden',notes:[],published:false},{id:'custom-added',key:'3dbio.html#custom-added',title:'New module',notes:['New notes'],published:true}]});
  assert.equal(p.document.getElementById('collapseCell').closest('.accordion-item').hidden,true);
  assert.ok(p.document.getElementById('custom-added'));assert.equal(p.document.getElementById('signUpFormElement').querySelector('button').disabled,true);
  assert.equal(p.window.SomaSiteSettings.assistantEnabled,false);assert.equal(p.windowEvents[0].type,'soma:site-settings');
});
test('usage reports contain only allowlisted event names and page names, never questions',async()=>{
  const p=await site({settings:{analyticsEnabled:true},lessons:[]});
  const form=p.document.createElement('form');form.className='soma-guide-form';const textarea=p.document.createElement('textarea');textarea.value='A private question that must not be stored';form.appendChild(textarea);
  p.events.submit({target:form});
  // Document listeners are separate from dispatched window configuration events.
  const reports=p.calls.filter(call=>call.url==='/api/site/events');assert.equal(reports.length,2);
  assert.deepEqual(JSON.parse(reports[0].options.body),{page:'3dbio.html',event:'page_view'});
  assert.deepEqual(JSON.parse(reports[1].options.body),{page:'3dbio.html',event:'guide_question'});
  assert.ok(!JSON.stringify(reports).includes(textarea.value));
});

test('extensionless subject URLs render placed modules and annotations with plain text',async()=>{
 const model={title:'Plant cell',src:'assets/3dmodels/Example.glb',annotations:[{title:'Wall',text:'<b>Cell wall</b>',position:'0m 1m 0m'}]};
 const page=await site({settings:{analyticsEnabled:false},lessons:[{
   id:'custom-layout',published:true,title:'Cell comparison',notes:[],placement:{mode:'inside',target:'collapseCell'},
   blocks:[{type:'overview',title:'Overview',text:'Compare cell structures.'},{type:'comparison',title:'Models',models:[model,{...model,title:'Animal cell'}]},{type:'research',title:'Research',links:[{label:'Reference',url:'https://example.test/'}]}]
 }]},'/3dbio');
 const parent=page.document.getElementById('collapseCell');
 const module=parent.querySelector('#custom-layout');
 assert.ok(module);
 assert.equal(page.calls[0].url,'/api/site/config?page=3dbio.html');
 assert.equal(module.querySelectorAll('soma-viewer').length,2);
 assert.equal(module.querySelector('soma-note').textContent,'<b>Cell wall</b>');
 assert.equal(module.querySelector('a').getAttribute('rel'),'noopener noreferrer');
});

test('original field edits update the existing comparison without replacing it',async()=>{
 const key='original-1234567890abcdef';
 const caption='original-abcdef1234567890';
 const url='https://sketchfab.com/models/72423fbd4e894160aeac61762d9ca592/embed';
 const original='<div class="comparison-container"><iframe data-author-key="'+key+'" data-author-field="sketchfab" data-author-topic="collapseCell" src="'+url+'"></iframe><span data-author-key="'+caption+'" data-author-field="text" data-author-topic="collapseCell"></span><iframe src="'+url+'"></iframe></div>';
 const updated='https://sketchfab.com/models/6a178502879d4bdaa768b44832a4069f/embed';
 const p=await site({settings:{analyticsEnabled:false},lessons:[{id:'collapseCell',title:'Cell models',published:true,notes:[],originalEdits:[{key,field:'sketchfab',value:updated},{key:caption,field:'text',value:'<b>Creator credit</b>'}]}]},'/3dbio',original);
 const comparison=p.document.querySelector('.comparison-container');
 assert.equal(comparison.querySelectorAll('iframe').length,2);
 assert.equal(comparison.querySelector('iframe').getAttribute('src'),updated);
 assert.equal(comparison.querySelector('span').textContent,'<b>Creator credit</b>');
 assert.equal(comparison.querySelector('b'),null);
 assert.equal(p.document.querySelector('.learn-block').hidden,false);
});

test('saved child modules render under their custom topic even when returned first',async()=>{
 const parent='custom-equipment', child='custom-tube';
 const p=await site({settings:{analyticsEnabled:false},lessons:[
   {id:child,published:true,title:'Test Tube',notes:['Study notes'],placement:{mode:'inside',target:parent}},
   {id:parent,published:true,title:'Laboratory Equipment',notes:[],kind:'topic'}
 ]},'/3dchem');
 assert.ok(p.document.getElementById(parent).querySelector('#'+child));
 assert.equal(p.calls[0].url,'/api/site/config?page=3dchem.html');
});

test('saved unpublished topic badges appear in the administrator preview',async()=>{
 const topic={id:'custom-equipment',page:'3dchem.html',published:false,title:'Lab Equipment',notes:[],badge:{label:'Lab',icon:'flask'}};
 const page=await site({settings:{},lessons:[{id:topic.id,published:false}]},'/3dchem','',topic);
 const header=page.document.getElementById(topic.id).closest('.accordion-item').querySelector('.accordion-header');
 assert.equal(header.querySelector('.soma-topic-tag span').textContent,'Lab');
 assert.ok(header.querySelector('.soma-topic-tag .fa-flask'));
 assert.equal(header.querySelector('.soma-topic-title').textContent,'Lab Equipment');
});

test('converted notes and viewer blocks replace their original content without duplicates',async()=>{
  const page=await site({settings:{},lessons:[{
    id:'collapseCell',title:'Cell Biology',published:true,notes:[],blocks:[
      {type:'notes',title:'Detailed notes',text:'Updated study notes',replaceOriginal:true},
      {type:'model',title:'3D viewer',replaceOriginal:true,models:[{title:'Cell',src:'assets/3dmodels/Cell.glb',poster:'assets/images/cell.webp'}]}
    ]
  }]});
  const body=page.document.getElementById('collapseCell').querySelector('.accordion-body');
  assert.equal(body.querySelector('.learn-block').hidden,true);
  assert.equal(body.querySelectorAll('.model-container').length,1);
  assert.equal(body.querySelector('soma-viewer').getAttribute('src'),'assets/3dmodels/Cell.glb');
  assert.equal(body.querySelector('soma-viewer').getAttribute('poster'),'assets/images/cell.webp');
  assert.match(body.querySelector('.soma-module-block').textContent,/Detailed notes.*Updated study notes/);
});

test('side placement groups the preceding notes and retains comparison viewers',async()=>{
 const model={title:'Test model',src:'assets/3dmodels/Example.glb'};
 const page=await site({settings:{},lessons:[{
   id:'custom-layout',published:true,title:'Layout',notes:[],blocks:[
     {type:'notes',title:'Detailed notes',text:'Model explanation.'},
     {type:'model',title:'Explore',models:[model],viewerPlacement:'beside-left'},
     {type:'comparison',title:'Compare',models:[model,model]},
     {type:'model',title:'Centered',models:[model],viewerPlacement:'centered'}
   ]
 }]});
 const body=page.document.getElementById('custom-layout').querySelector('.accordion-body');
 const row=body.querySelector('.soma-module-notes-viewer');
 assert.ok(row.classList.contains('soma-module-viewer-left'));
 assert.equal(row.children.length,2);
 assert.match(row.children[0].textContent,/Detailed notes/);
 assert.ok(row.children[1].querySelector('soma-viewer'));
 assert.equal(body.querySelector('.soma-module-comparison').children.length,2);
 assert.ok(body.querySelector('.soma-module-viewer-centered'));
});

test('standalone and model-associated module quizzes share a heading without replacing editable questions',async()=>{
 const quiz={type:'quiz',title:'What supports test tubes?',choices:['Rack','Funnel'],answer:0,explanation:'A rack holds the tubes.'};
 const page=await site({settings:{},lessons:[{id:'custom-quizzes',published:true,title:'Lab',notes:[],blocks:[quiz,{type:'model',title:'Viewer',models:[{title:'Tube',src:'assets/3dmodels/Example.glb',quiz}]}]}]});
 const forms=page.document.querySelectorAll('.soma-lesson-quiz');assert.equal(forms.length,2);
 for(const form of forms){assert.equal(form.querySelector('.soma-quiz-heading').textContent,'❓ Check your understanding');assert.equal(form.querySelector('legend').textContent,quiz.title);assert.equal(form.querySelectorAll('.soma-quiz-heading').length,1);}
});

test('new teaching cards share an ordered grid while viewers keep their own layout',async()=>{
 const blocks=[{type:'overview',title:'Overview',text:'Introduction'},{type:'concepts',title:'Key concepts',items:['Concept']},{type:'quick-facts',title:'Quick facts',items:['Fact']},{type:'notes',title:'Detailed notes',text:'Details'},{type:'model',title:'Explore',models:[{title:'Model',src:'assets/3dmodels/Example.glb'}]}];
 const p=await site({settings:{},lessons:[{id:'custom-uniform',title:'Lab',published:true,notes:[],blocks}]});const body=p.document.getElementById('custom-uniform').querySelector('.accordion-body'),grid=body.querySelector('.soma-module-teaching-grid');assert.equal(grid.children.length,4);assert.deepEqual(grid.children.map(n=>n.dataset.blockType),['overview','concepts','quick-facts','notes']);assert.ok(body.querySelector('.soma-module-single'));assert.equal(grid.querySelector('soma-viewer'),null);
});
