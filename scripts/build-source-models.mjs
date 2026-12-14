// Run from the Soma website root. Idempotently inserts author models into topic notes.
import {readFile,writeFile} from 'node:fs/promises';
const catalog=JSON.parse(await readFile('content/source-models.json','utf8'));
const pages={Biology:'3dbio.html',Chemistry:'3dchem.html',Physics:'3dphysics.html',Geography:'3dgeo.html',Culture:'3dculture.html'};
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function card(m){
 const notes=m.notes.map(n=>`<soma-note ${n.position?'position="'+escape(n.position)+'"':'at="'+escape(n.at)+'"'} normal="${escape(n.normal||'0 0 1')}" title="${escape(n.title)}">${escape(n.text)}</soma-note>`).join('\n');
 return `<article class="soma-source-card" id="${escape(m.id)}">
 <h4>${escape(m.title)}</h4>
 <div class="model-container soma-source-viewer" data-model-key="${escape(m.id)}" data-model-title="${escape(m.title)}">
 <soma-viewer src="${escape(m.src)}" poster="${escape(m.poster)}" title="${escape(m.title)}" alt="${escape(m.description)}" note-occlusion="off" ar="false">${notes}</soma-viewer>
 </div>
 <div class="soma-source-study">${m.sections.map(([heading,text])=>`<h5>${escape(heading)}</h5><p>${escape(text)}</p>`).join('')}</div>
 <details class="soma-source-notes"><summary>Model annotations</summary><dl>${m.notes.map(n=>`<dt>${escape(n.title)}</dt><dd>${escape(n.text)}</dd>`).join('')}</dl></details>
 <form class="soma-lesson-quiz" aria-label="${escape(m.title)} practice quiz">
 <h5>Check your understanding</h5>${m.questions.map((q,index)=>`<fieldset class="soma-quiz-question" data-answer="${q.answer}"><legend>${index+1}. ${escape(q.prompt)}</legend>${q.options.map((option,choice)=>`<label class="soma-quiz-option"><input type="radio" name="${escape(m.id)}-q${index}" value="${choice}"><span>${escape(option)}</span></label>`).join('')}<p class="soma-quiz-feedback" hidden>${escape(q.explanation)}</p></fieldset>`).join('')}
 <div class="soma-quiz-actions"><button type="submit" class="btn btn-primary">Check answers</button><button type="reset" class="btn btn-outline-secondary">Try again</button></div><p class="soma-quiz-result" role="status" aria-live="polite"></p></form>
 ${m.reference?`<p class="soma-source-reference">Further reading: <a href="${escape(m.reference[1])}" target="_blank" rel="noopener noreferrer">${escape(m.reference[0])}</a></p>`:''}
 <p class="soma-source-size">${(m.bytes/1024/1024).toFixed(2)} MB · loads when selected</p>
 </article>`;
}
function insertionFor(html,id){
 const needle='id="'+id+'"';const found=html.indexOf(needle);if(found<0)throw Error('Missing topic '+id);
 const start=html.lastIndexOf('<div',found);const tags=/<\/?div\b[^>]*>/gi;tags.lastIndex=start;let depth=0,m;
 while((m=tags.exec(html))){depth+=m[0].startsWith('</')?-1:1;if(depth===0){
  // Insert before the topic's accordion-body closing tag.
  const before=html.slice(0,m.index);const close=before.lastIndexOf('</div>');if(close<start)throw Error('Missing topic body '+id);return close;
 }}throw Error('Unclosed topic '+id);
}
for(const [subject,page] of Object.entries(pages)){
 let html=await readFile(page,'utf8');
 html=html.replace(/<!-- SOMA SOURCE MODELS [\w-]+ START -->[\s\S]*?<!-- SOMA SOURCE MODELS [\w-]+ END -->/g,'');
 const models=catalog.filter(m=>m.subject===subject);
 for(const topic of new Set(models.map(m=>m.topic))){
  const list=models.filter(m=>m.topic===topic);
  const block=`<!-- SOMA SOURCE MODELS ${topic} START --><section class="soma-source-models" aria-label="3D models and study notes for this topic"><h3>Explore in 3D</h3><p>Rotate each model, explore its annotations, and check your understanding with the questions below.</p><div class="soma-source-grid">${list.map(card).join('\n')}</div></section><!-- SOMA SOURCE MODELS ${topic} END -->`;
  const at=insertionFor(html,topic);html=html.slice(0,at)+block+html.slice(at);
 }
 if(models.length&&!html.includes('assets/js/soma-viewer.js'))html=html.replace('</body>','<script src="assets/js/soma-viewer.js" defer></script>\n</body>');
 if(!html.includes('assets/css/soma-source-models.css'))html=html.replace('</head>','<link rel="stylesheet" href="assets/css/soma-source-models.css">\n</head>');
 await writeFile(page,html);console.log(page+': '+models.length+' source-model viewers');
}
