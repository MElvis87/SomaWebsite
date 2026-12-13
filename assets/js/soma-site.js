/* Public site controls, plain-text lesson updates and aggregate feature counters. */
(function(){
  'use strict';
  var page=location.pathname.split('/').pop()||'index.html',settings={analyticsEnabled:false},seenModels=new WeakSet();
  function element(tag,text,className){var node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
  function track(event){if(!settings.analyticsEnabled)return;fetch('/api/site/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page:page,event:event}),credentials:'omit',keepalive:true}).catch(function(){});}
  function model(lesson,body){
    if(!lesson.modelSrc)return;
    body.querySelectorAll('.model-container,.soma-model-slot').forEach(function(node){node.remove();});
    var container=element('div',undefined,'model-container soma-managed-model');container.id=lesson.id+'-model';
    if(/^https:\/\/sketchfab\.com\/models\/[a-z0-9]+\/embed/i.test(lesson.modelSrc)){
      container.dataset.modelSrc=lesson.modelSrc;container.dataset.modelTitle=lesson.title;body.appendChild(container);
      if(window.SomaModels)window.SomaModels.mountAll(body);
    }else{
      var viewer=element('soma-viewer');viewer.setAttribute('src',lesson.modelSrc);viewer.setAttribute('title',lesson.title);viewer.setAttribute('alt','Interactive 3D model for '+lesson.title);
      if(lesson.poster)viewer.setAttribute('poster',lesson.poster);container.appendChild(viewer);body.appendChild(container);
      if(!customElements.get('soma-viewer')&&!document.querySelector('script[data-soma-viewer-loader]')){var script=element('script');script.src='assets/js/soma-viewer.js';script.dataset.somaViewerLoader='true';document.head.appendChild(script);}
    }
  }
  function applyLesson(lesson){
    var accordion=document.getElementById('topicsAccordion');if(!accordion)return;
    var collapse=document.getElementById(lesson.id);
    if(!collapse&&/^custom-[\w-]+$/.test(lesson.id)){
      var item=element('div',undefined,'accordion-item');var heading=element('h2',undefined,'accordion-header'),button=element('button',lesson.title,'accordion-button collapsed');
      button.type='button';button.dataset.bsToggle='collapse';button.dataset.bsTarget='#'+lesson.id;button.setAttribute('aria-controls',lesson.id);button.setAttribute('aria-expanded','false');heading.appendChild(button);item.appendChild(heading);
      collapse=element('div',undefined,'accordion-collapse collapse');collapse.id=lesson.id;collapse.appendChild(element('div',undefined,'accordion-body'));item.appendChild(collapse);accordion.appendChild(item);
    }
    if(!collapse)return;
    var item=collapse.closest('.accordion-item');if(!item)return;
    item.hidden=!lesson.published;item.classList.add('soma-managed-lesson');if(!lesson.published)return;
    var button=item.querySelector('.accordion-header .accordion-button');if(button){var title=button.querySelector('.soma-topic-title');if(title)title.textContent=lesson.title;else button.textContent=lesson.title;}
    var body=Array.from(collapse.children).find(function(node){return node.classList.contains('accordion-body');});if(!body)return;
    body.querySelectorAll('.learn-block,.soma-note-card').forEach(function(node){node.hidden=true;node.classList.add('soma-site-overridden');});
    var notes=element('article',undefined,'soma-note-card soma-managed-notes');notes.appendChild(element('h3',lesson.title));
    lesson.notes.forEach(function(note){notes.appendChild(element('p',note));});body.prepend(notes);model(lesson,body);
  }
  function apply(data){
    settings=data.settings||{};window.SomaSiteSettings=settings;
    window.dispatchEvent(new CustomEvent('soma:site-settings',{detail:settings}));
    (data.lessons||[]).forEach(applyLesson);window.dispatchEvent(new CustomEvent('soma:content-ready',{detail:{}}));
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
      .then(function(response){if(!response.ok)throw Error('Site configuration unavailable');return response.json();}).then(apply).catch(function(){/* Existing published pages remain available during service outages. */});
    document.addEventListener('click',function(event){var target=event.target;if(!(target instanceof Element))return;
      var model=target.closest('.sv-start');if(model&&!seenModels.has(model)){seenModels.add(model);track('model_open');}
      var game=target.closest('.soma-game-launcher');if(game&&game.getAttribute('aria-expanded')!=='true')track('game_open');
      var guide=target.closest('.soma-guide-launcher');if(guide&&guide.getAttribute('aria-expanded')!=='true')track('guide_open');
    },true);
    document.addEventListener('submit',function(event){if(event.target.classList.contains('soma-guide-form')&&event.target.querySelector('textarea').value.trim())track('guide_question');},true);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready);else ready();
}());
