import {lessonBadges} from '../content/lesson-badges.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { lessons } from '../content/curriculum.mjs';
import { modelAssignments } from '../content/model-assignments.mjs';

export const pages = {'3dbio.html':'biology','3dchem.html':'chemistry',
  '3dphysics.html':'physics','3dcomp.html':'computing','3dgeo.html':'geography','3dculture.html':'culture'};
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const start = '<!-- SOMA CURRICULUM START -->', end = '<!-- SOMA CURRICULUM END -->';
export function renderLesson(lesson) {
  const id = escape(lesson.id);
  const [badge,icon]=lessonBadges[lesson.id]||['Explore','book-open'];
  const assignment=modelAssignments[lesson.id];
  let modelMarkup=`<div class="soma-model-stage"><i class="fas fa-cube" aria-hidden="true"></i><p>Model space reserved</p><small>The lesson and quiz are ready to use. A 3D model can be added here later.</small></div>`;
  if (assignment) {
    if (assignment.type==='sketchfab') {
      if (!/^https:\/\/sketchfab\.com\/models\/[a-z0-9]+\/embed(?:\?.*)?$/i.test(assignment.src)) throw new Error('Invalid Sketchfab assignment: '+lesson.id);
      modelMarkup=`<div class="model-container" data-model-src="${escape(assignment.src)}" data-model-title="${escape(assignment.title||lesson.title)}"></div>`;
    } else {
      if (!/^(?:assets\/|https:\/\/)[^<>"']+\.(?:glb|gltf)(?:\?[^<>"']*)?$/i.test(assignment.src)) throw new Error('Invalid model assignment: '+lesson.id);
      const notes=(assignment.notes||[]).map(note=>`<soma-note position="${escape(note.position)}" normal="${escape(note.normal||'0 0 1')}" title="${escape(note.title)}">${escape(note.text)}</soma-note>`).join('\n');
      modelMarkup=`<soma-viewer src="${escape(assignment.src)}" title="${escape(assignment.title||lesson.title)}" alt="${escape(assignment.description||assignment.title||lesson.title)}"${assignment.poster?' poster="'+escape(assignment.poster)+'"':''}>${notes}</soma-viewer>
      <details class="soma-model-labels"><summary>Model labels and limitations</summary><p>${escape(assignment.description||'Educational schematic; colors and scale are simplified.')}</p><dl>${(assignment.notes||[]).map(note=>`<dt>${escape(note.title)}</dt><dd>${escape(note.text)}</dd>`).join('')}</dl></details>`;
    }
  }
  const questions = lesson.questions.map((question,index) => `<fieldset class="soma-quiz-question" data-answer="${question.answer}">
    <legend>${index+1}. ${escape(question.prompt)}</legend>
    ${question.options.map((option,choice) => `<label class="soma-quiz-option"><input type="radio" name="${id}-q${index}" value="${choice}"><span>${escape(option)}</span></label>`).join('\n')}
    <p class="soma-quiz-feedback" hidden>${escape(question.explanation)}</p>
  </fieldset>`).join('\n');
  return `<div class="accordion-item soma-curriculum-item">
  <h2 class="accordion-header" id="${id}-heading"><button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#${id}" aria-expanded="false" aria-controls="${id}"><span class="subject-badge soma-topic-tag" aria-hidden="true"><i class="fas fa-${escape(icon)}"></i><span>${escape(badge)}</span></span><span class="soma-topic-title">${escape(lesson.title)}</span></button></h2>
  <div id="${id}" class="accordion-collapse collapse" aria-labelledby="${id}-heading"><div class="accordion-body">
    <section class="soma-topic-expansion soma-lesson" aria-label="${escape(lesson.title)} study notes">
      <p class="soma-topic-kicker">Explore · understand · apply</p>
      <div class="soma-topic-grid"><article class="soma-note-card">
      ${lesson.sections.map(([title,text])=>`<h3>${escape(title)}</h3><p>${escape(text)}</p>`).join('\n')}
      <h3>Apply your understanding</h3><p>${escape(lesson.activity)}</p>
      <p class="soma-lesson-source">Source and further reading: <a href="${escape(lesson.source[1])}" target="_blank" rel="noopener noreferrer">${escape(lesson.source[0])}</a></p>
      </article><aside class="soma-model-slot" aria-label="${assignment?'Interactive':'Future'} 3D exploration">
        <h3>3D exploration</h3><p class="soma-model-hint">${escape(lesson.model)}</p>
        <div class="model-container ${assignment?'soma-assigned-model':'soma-future-model'}" data-model-key="${id}" data-model-title="${escape(lesson.title)}">
          ${modelMarkup}
        </div>
        <p class="soma-model-hint">${assignment?'Select View in 3D, drag to orbit, scroll or pinch to zoom, and select numbered markers for labels. The labels above are also available without loading 3D.':'When a model is available, compare its structure with these notes. Colors, scale and omitted detail may be simplified.'}</p>
      </aside></div>
      <form class="soma-lesson-quiz" aria-label="${escape(lesson.title)} practice quiz">
        <h3>Check your understanding</h3>${questions}
        <div class="soma-quiz-actions"><button type="submit" class="btn btn-primary">Check answers</button><button type="reset" class="btn btn-outline-secondary">Try again</button></div>
        <p class="soma-quiz-result" role="status" aria-live="polite"></p>
      </form>
    </section>
  </div></div></div>`;
}

const posters = {'Biology/Amoeba':'Amoeba','Chemistry/LiebigCondenser':'LiebigCondenser','Culture/LongDrum':'LongDrum','Culture/KalanguDrum':'KalanguDrum','Physics/ElectricBell':'ElectricBell'};
for (const [page,subject] of Object.entries(pages)) {
  let html = await readFile(page,'utf8');
  const first = html.indexOf(start), last = html.indexOf(end);
  if (first !== -1) {
    if (last === -1) throw new Error('Incomplete generated block in '+page);
    html = html.slice(0,first)+html.slice(last+end.length);
  }
  const root = html.indexOf('id="topicsAccordion"');
  if (root === -1) throw new Error('Missing topic accordion: '+page);
  const tags = /<\/?div\b[^>]*>/gi; tags.lastIndex = html.lastIndexOf('<div',root);
  let depth=0, insertion=-1, match;
  while ((match=tags.exec(html))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (!depth) { insertion=match.index; break; }
  }
  if (insertion<0) throw new Error('Unclosed topic accordion: '+page);
  const subset=lessons.filter(l=>l.subject===subject);
  const block=start+'\n'+subset.map(renderLesson).join('\n')+'\n'+end;
  html=html.slice(0,insertion)+block+html.slice(insertion);
  if (!html.includes('assets/js/soma-lesson-quiz.js')) html=html.replace('</body>','<script src="assets/js/soma-lesson-quiz.js" defer></script>\n</body>');
  if (subset.some(l=>modelAssignments[l.id] && modelAssignments[l.id].type!=='sketchfab') && !html.includes('assets/js/soma-viewer.js'))
    html=html.replace('</body>','<script src="assets/js/soma-viewer.js" defer></script>\n</body>');
  html=html.replace(/<soma-viewer\b[^>]*>/g, tag => {
    if (/\bposter=/.test(tag)) return tag;
    for (const [src,name] of Object.entries(posters)) if (tag.includes('assets/3dmodels/'+src+'.glb'))
      return tag.replace('<soma-viewer','<soma-viewer poster="assets/images/model-previews/'+name+'.webp"');
    return tag;
  });
  await writeFile(page,html);
  console.log(page+': '+subset.length+' extended lessons');
}
