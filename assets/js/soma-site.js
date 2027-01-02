/* Public site controls, plain-text lesson updates and aggregate feature counters. */
(function(){
  'use strict';
  var page=location.pathname.split('/').pop()||'index.html',settings={analyticsEnabled:false},seenModels=new WeakSet();
  if(/^(?:3d(?:bio|chem|physics|geo|comp|culture)|signinup|payment|index)$/.test(page))page+='.html';
  var previewId=location.search?new URLSearchParams(location.search).get('modulePreview'):null;
  function element(tag,text,className){var node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
  function track(event){if(previewId||!settings.analyticsEnabled)return;fetch('/api/site/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page:page,event:event}),credentials:'omit',keepalive:true}).catch(function(){});}
  function model(lesson,body){
    if(!lesson.modelSrc)return;
    body.querySelectorAll('.model-container,.soma-model-slot').forEach(function(node){node.remove();});
    var container=element('div',undefined,'model-container soma-managed-model');container.id=lesson.id+'-model';
    if(/^https:\/\/sketchfab\.com\/models\/[a-z0-9]+\/embed/i.test(lesson.modelSrc)){
      container.dataset.modelSrc=lesson.modelSrc;container.dataset.modelTitle=lesson.title;body.appendChild(container);
      if(window.SomaModels)window.SomaModels.mountAll(body);
    }else{
      var viewer=element('soma-viewer');viewer.setAttribute('src',lesson.modelSrc);viewer.setAttribute('title',lesson.title);viewer.setAttribute('alt','Interactive 3D model for '+lesson.title);
      if(lesson.poster)viewer.setAttribute('poster',lesson.poster);
      (lesson.annotations||[]).forEach(function(note){
        var hotspot=element('soma-note',note.text);hotspot.setAttribute('title',note.title);
        ['position','normal','surface','at'].forEach(function(key){if(note[key])hotspot.setAttribute(key,note[key]);});
        viewer.appendChild(hotspot);
      });
      container.appendChild(viewer);body.appendChild(container);
      if(!customElements.get('soma-viewer')&&!document.querySelector('script[data-soma-viewer-loader]')){var script=element('script');script.src='assets/js/soma-viewer.js?v=loading-1';script.dataset.somaViewerLoader='true';document.head.appendChild(script);}
    }
  }
  function renderQuiz(block,key) {
    var form=element('form',undefined,'soma-lesson-quiz'),question=element('fieldset',undefined,'soma-quiz-question');
    form.appendChild(element('h3','❓ Check your understanding','soma-quiz-heading'));
    question.dataset.answer=String(block.answer);
    question.appendChild(element('legend',block.title));
    block.choices.forEach(function(text, choice){
      var label=element('label',undefined,'soma-quiz-option'),radio=element('input');
      radio.type='radio';radio.name=key;radio.value=String(choice);
      label.append(radio,element('span',text));question.appendChild(label);
    });
    var feedback=element('p',block.explanation,'soma-quiz-feedback');feedback.hidden=true;question.appendChild(feedback);
    var check=element('button','Check answer','btn btn-primary'),reset=element('button','Try again','btn btn-outline-secondary');
    check.type='submit';reset.type='reset';
    var status=element('p',undefined,'soma-quiz-result');status.setAttribute('role','status');
    form.setAttribute('aria-label',block.title);form.append(question,check,reset,status);return form;
  }
  function renderBlocks(lesson, body) {
    var previousSection;
    lesson.blocks.forEach(function(block, index) {
      var section=element('section',undefined,'soma-note-card soma-module-block');
      section.dataset.blockType=block.type;
      section.id=block.id||lesson.id+'-section-'+index;
      section.dataset.bookmarkable=String(block.bookmarkable!==false);
      if(block.type!=='quiz')section.appendChild(element('h3',block.title));
      if(['overview','notes','fact'].includes(block.type)) {
        block.text.split(/\n\s*\n/).forEach(function(text){section.appendChild(element('p',text));});
      } else if(block.type==='quick-facts'||block.type==='concepts') {
        var list=element('ul',undefined,block.type==='quick-facts'?'soma-module-facts':'soma-module-concepts');
        block.items.forEach(function(text){list.appendChild(element('li',text));});section.appendChild(list);
      } else if(block.type==='research') {
        var sources=element('ul');
        block.links.forEach(function(entry){
          var item=element('li'),link=element('a',entry.label);
          link.href=entry.url;link.target='_blank';link.setAttribute('rel','noopener noreferrer');item.appendChild(link);sources.appendChild(item);
        });section.appendChild(sources);
      } else if(block.type==='atom') {
        var atom=element('soma-atom-viewer');atom.setAttribute('element',String(block.element));if(block.allowSelection===false)atom.setAttribute('fixed','');section.appendChild(atom);if(block.notes)section.appendChild(element('p',block.notes));
      } else if(block.type==='quiz') {
        section.appendChild(renderQuiz(block,lesson.id+'-quiz-'+index));
      } else {
        var grid=element('div',undefined,block.type==='model'?'soma-module-single':'soma-module-model-grid soma-module-'+block.type);
        block.models.forEach(function(entry, number){
          var card=element('article',undefined,'soma-module-viewer');
          card.appendChild(element('h4',entry.title));
          model({id:lesson.id+'-block-'+index+'-'+number,title:entry.title,modelSrc:entry.src,poster:entry.poster,annotations:entry.annotations},card);
          if(entry.credit)card.appendChild(element('p',entry.credit,'soma-model-credit'));
          if(entry.notes)entry.notes.split(/\n\s*\n/).forEach(function(text){card.appendChild(element('p',text));});
          if(entry.fact)card.appendChild(element('p','Fun fact: '+entry.fact,'soma-note-card'));
          if(entry.quiz){
            var quiz=renderQuiz(entry.quiz,lesson.id+'-quiz-'+index+'-'+number);
            quiz.id=lesson.id+'-quiz-'+index+'-'+number;card.appendChild(quiz);
          }
          grid.appendChild(card);
        });
        section.appendChild(grid);
      }
      var previousBlock=lesson.blocks[index-1];
      if(block.type==='model'&&['beside','beside-left'].includes(block.viewerPlacement)&&previousSection&&
        ['notes','overview'].includes(previousBlock?.type)&&previousSection.parentElement===body){
        var row=element('div',undefined,'soma-module-notes-viewer'+(block.viewerPlacement==='beside-left'?' soma-module-viewer-left':''));
        previousSection.remove();
        row.append(previousSection,section);body.appendChild(row);
      }else{
        if(block.type==='model'&&block.viewerPlacement==='centered')section.classList.add('soma-module-viewer-centered');
        body.appendChild(section);
      }
      previousSection=section;
    });
    // Group consecutive teaching cards without changing the admin's block order.
    // Viewer comparison and explicit notes/viewer rows remain separate.
    var arranged=[],run=null;
    Array.from(body.children).forEach(function(section){
      if(['overview','concepts','quick-facts','notes','fact'].includes(section.dataset.blockType)){
        if(!run){run=element('div',undefined,'soma-module-teaching-grid');arranged.push(run);}run.appendChild(section);
      }else{run=null;arranged.push(section);}
    });
    body.replaceChildren(...arranged);
  }
  function placeNewLesson(item, accordion, placement) {
    if (!placement) { accordion.appendChild(item); return; }
    var target=document.getElementById(placement.target);
    var anchor=target?.closest('.accordion-item');
    if (!anchor || !accordion.contains(anchor)) { accordion.appendChild(item); return; }
    if(placement.mode==='inside'){
      var targetBody=Array.from(target.children).find(function(child){return child.classList.contains('accordion-body');});
      if(targetBody){
        var list=Array.from(targetBody.children).find(function(child){return child.classList.contains('soma-child-topics');});
        if(!list){list=element('div',undefined,'accordion soma-child-topics');targetBody.appendChild(list);}
        list.appendChild(item);return;
      }
    }
    anchor.parentNode.insertBefore(item,placement.mode==='before'?anchor:anchor.nextSibling);
  }
  function applyOriginalEdits(lesson, body) {
    var fields=new Map(),refresh=new Set();
    body.querySelectorAll('[data-author-key]').forEach(function(node){
      if(node.dataset.authorTopic===lesson.id)fields.set(node.dataset.authorKey,node);
      if(node.dataset.authorField==='model'&&node.dataset.authorTopic===lesson.id){
        fields.set(node.dataset.authorKey+'-poster',node);
        (node.authorNotes||[]).forEach(function(note){fields.set(note.dataset.authorKey,note);});
      }
    });
    (lesson.originalEdits||[]).forEach(function(edit){
      var suffix=edit.key.match(/-(poster|title|alt|position|surface|normal|at)$/)?.[1];
      var node=fields.get(suffix?edit.key.slice(0,-suffix.length-1):edit.key);
      if(!node)return;
      var field=node.dataset.authorField;
      var poster=field==='model'&&edit.field==='poster'&&edit.key.endsWith('-poster');
      var attributeAllowed=suffix===edit.field&&(
        (suffix==='title'&&['model','sketchfab','annotation'].includes(field))||
        (suffix==='alt'&&['model','image'].includes(field))||
        (['position','surface','normal','at'].includes(suffix)&&field==='annotation')
      );
      if(field!==edit.field&&!poster&&!attributeAllowed)return;
      if(poster){node.setAttribute('poster',edit.value);refresh.add(node);}
      else if(attributeAllowed){
        if(edit.value)node.setAttribute(suffix,edit.value);else node.removeAttribute(suffix);
        if(field==='model')refresh.add(node);
        if(field==='annotation'&&node.authorViewer)refresh.add(node.authorViewer);
      }
      else if(field==='text'||field==='annotation'){
        node.textContent=edit.value;
        if(field==='annotation'&&node.authorViewer)refresh.add(node.authorViewer);
      }else if(field==='link')node.setAttribute('href',edit.value);
      else if(field==='answer')node.setAttribute('data-answer',edit.value);
      else if(field==='legacy-answer')node.setAttribute('data-c',edit.value);
      else if(field==='explanation')node.setAttribute('data-ex',edit.value);
      else {node.setAttribute('src',edit.value);if(field==='model')refresh.add(node);}
    });
    if(lesson.originalOrder?.length){
      var sections=Array.from(body.children).filter(function(node){return node.dataset.authorSectionTopic===lesson.id;});
      var byKey=new Map(sections.map(function(node){return [node.dataset.authorSection,node];}));
      var ordered=[];
      lesson.originalOrder.forEach(function(key){if(byKey.has(key)){ordered.push(byKey.get(key));byKey.delete(key);}});
      byKey.forEach(function(node){ordered.push(node);});
      var slots=sections.map(function(node){
        var marker=document.createComment('lesson section');body.insertBefore(marker,node);return marker;
      });
      slots.forEach(function(marker,index){body.insertBefore(ordered[index],marker);marker.remove();});
    }
    refresh.forEach(function(viewer){if(viewer.refreshAuthoredPreview)viewer.refreshAuthoredPreview();});
  }
  function applyLesson(lesson){
    var accordion=document.getElementById('topicsAccordion');if(!accordion)return;
    var collapse=document.getElementById(lesson.id);
    if(!collapse&&/^custom-[\w-]+$/.test(lesson.id)){
      var item=element('div',undefined,'accordion-item soma-managed-topic');var heading=element('h2',undefined,'accordion-header'),button=element('button',undefined,'accordion-button collapsed');
      if(lesson.badge){
        var badge=element('span',undefined,'subject-badge soma-topic-tag');
        badge.setAttribute('aria-hidden','true');
        badge.append(element('i',undefined,'fas fa-'+lesson.badge.icon),element('span',lesson.badge.label));
        button.appendChild(badge);
      }
      button.appendChild(element('span',lesson.title,'soma-topic-title'));
      button.type='button';button.dataset.bsToggle='collapse';button.dataset.bsTarget='#'+lesson.id;button.setAttribute('aria-controls',lesson.id);button.setAttribute('aria-expanded','false');heading.appendChild(button);item.appendChild(heading);
      collapse=element('div',undefined,'accordion-collapse collapse');collapse.id=lesson.id;collapse.appendChild(element('div',undefined,'accordion-body'));item.appendChild(collapse);placeNewLesson(item,accordion,lesson.placement);
    }
    if(!collapse)return;
    var item=collapse.closest('.accordion-item');if(!item)return;
    item.hidden=!lesson.published;item.classList.add('soma-managed-lesson');if(!lesson.published)return;
    var button=item.querySelector('.accordion-header .accordion-button');if(button){var title=button.querySelector('.soma-topic-title');if(title)title.textContent=lesson.title;else button.textContent=lesson.title;}
    var body=Array.from(collapse.children).find(function(node){return node.classList.contains('accordion-body');});if(!body)return;
    var replacements=lesson.blocks?.filter(function(block){return block.replaceOriginal;})||[];
    if(replacements.some(function(block){return block.type==='notes';})){
      body.querySelectorAll('.learn-block,.soma-note-card').forEach(function(node){node.hidden=true;node.classList.add('soma-site-overridden');});
    }
    if(replacements.some(function(block){return block.type==='model';})){
      body.querySelectorAll('.model-container,.soma-model-slot').forEach(function(node){node.remove();});
    }
    if(lesson.originalEdits){applyOriginalEdits(lesson,body);if(lesson.blocks?.length)renderBlocks(lesson,body);return;}
    var paragraphs=lesson.notes||[];
    if(paragraphs.length)body.querySelectorAll('.learn-block,.soma-note-card').forEach(function(node){node.hidden=true;node.classList.add('soma-site-overridden');});
    var notes=element('article',undefined,'soma-note-card soma-managed-notes');notes.appendChild(element('h3',lesson.title));
    paragraphs.forEach(function(note){notes.appendChild(element('p',note));});if(paragraphs.length)body.prepend(notes);model(lesson,body);if(lesson.blocks?.length)renderBlocks(lesson,body);
  }
  function apply(data){
    settings=data.settings||{};window.SomaSiteSettings=settings;
    window.dispatchEvent(new CustomEvent('soma:site-settings',{detail:settings}));
    var lessons=new Map((data.lessons||[]).map(function(lesson){return [lesson.id,lesson];})), applied=new Set();
    function insert(lesson, visiting){
      if(applied.has(lesson.id)||visiting.has(lesson.id))return;
      visiting.add(lesson.id);
      var target=lessons.get(lesson.placement?.target);
      if(target)insert(target,visiting);
      applyLesson(lesson);
      applied.add(lesson.id);
    }
    lessons.forEach(function(lesson){insert(lesson,new Set());});window.dispatchEvent(new CustomEvent('soma:content-ready',{detail:{}}));
    var signup=document.getElementById('signUpFormElement');
    if(signup&&settings.signupEnabled===false){signup.querySelector('[type=submit]').disabled=true;signup.prepend(element('p','New account registration is temporarily closed. Existing accounts can still sign in.','soma-registration-closed'));}
    if(settings.announcement){
      var banner=element('aside',settings.announcement,'soma-site-announcement');banner.setAttribute('role','status');document.body.prepend(banner);document.body.classList.add('soma-has-announcement');
      var size=function(){document.body.style.setProperty('--soma-site-banner-height',Math.ceil(banner.getBoundingClientRect().height)+'px');};size();if(window.ResizeObserver)new ResizeObserver(size).observe(banner);
    }
    if(location.hash){try{var id=decodeURIComponent(location.hash.slice(1)),target=document.getElementById(id);if(target&&target.closest('.soma-managed-lesson')&&!target.closest('.soma-managed-lesson').hidden&&window.bootstrap?.Collapse)bootstrap.Collapse.getOrCreateInstance(target,{toggle:false}).show();}catch{}}
    track('page_view');
  }
  function ready(){
    if(location.protocol==='file:')return;
    fetch('/api/site/config?page='+encodeURIComponent(page),{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)})
      .then(function(response){if(!response.ok)throw Error('Site configuration unavailable');return response.json();}).then(async function(data){
        if(previewId&&/^[-\w]{1,90}$/.test(previewId)){
          try{
            var session=JSON.parse(sessionStorage.getItem('somaAdminSession')||'null');
            if(session?.token){
              var response=await fetch('/api/admin/content',{headers:{Authorization:'Bearer '+session.token},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
              if(response.ok){
                var result=await response.json();
                var preview=result.lessons.find(function(item){return item.page===page&&item.id===previewId;});
                if(preview){
                  data.lessons=(data.lessons||[]).filter(function(item){return item.id!==preview.id;});
                  data.lessons.push({...preview,published:true});
                  document.body.prepend(element('p','Administrator preview of the saved module.','soma-site-announcement'));
                }
              }
            }
          }catch(_){/* Public content is still usable if the admin session expires. */}
        }
        apply(data);
      }).catch(function(){/* Existing published pages remain available during service outages. */});
    document.addEventListener('click',function(event){var target=event.target;if(!(target instanceof Element))return;
      var model=target.closest('.sv-start');if(model&&!seenModels.has(model)){seenModels.add(model);track('model_open');}
      var game=target.closest('.soma-game-launcher');if(game&&game.getAttribute('aria-expanded')!=='true')track('game_open');
      var guide=target.closest('.soma-guide-launcher');if(guide&&guide.getAttribute('aria-expanded')!=='true')track('guide_open');
    },true);
    document.addEventListener('submit',function(event){if(event.target.classList.contains('soma-guide-form')&&event.target.querySelector('textarea').value.trim())track('guide_question');},true);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready);else ready();
}());
