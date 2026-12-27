(function(){
 'use strict';if(location.pathname.startsWith('/admin'))return;
 function make(tag,text,cls){var n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
 function iconButton(button,label,path){button.textContent='';button.setAttribute('aria-label',label);button.title=label;button.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+path+'</svg>';}
 function read(key){try{return localStorage.getItem(key);}catch{return null;}}function save(key,value){try{localStorage.setItem(key,value);}catch{}}
 var banner=make('dialog',undefined,'soma-beta-notice');
 var noticeTitle=make('h2','Welcome to Soma’s public beta');
 noticeTitle.id='somaBetaNoticeTitle';
 var copy=make('p','Explore 3D models, study notes and quizzes. Soma is still growing, and your feedback helps shape what comes next.');
 copy.id='somaBetaNoticeDescription';
 var paymentNote=make('p','Payments are currently simulated.','soma-beta-payment-note');
 var start=make('button','Take a tour'),dismiss=make('button','×','soma-beta-notice-close'),continueButton=make('button','Start exploring');
 start.type=dismiss.type=continueButton.type='button';
 dismiss.setAttribute('aria-label','Dismiss public beta notice');
 var noticeActions=make('div',undefined,'soma-beta-notice-actions');
 noticeActions.append(continueButton,start);
 banner.setAttribute('aria-labelledby',noticeTitle.id);
 banner.setAttribute('aria-describedby',copy.id);
 banner.append(dismiss,noticeTitle,copy,paymentNote,noticeActions);
 banner.hidden=true;document.body.appendChild(banner);
 var noticeOpener,noticeSeen=false;
 function closeNotice(restoreFocus){
  banner.close();banner.hidden=true;
  if(restoreFocus&&noticeOpener?.isConnected)noticeOpener.focus();
 }
 dismiss.addEventListener('click',function(){closeNotice(true);});
 continueButton.addEventListener('click',function(){closeNotice(true);});
 banner.addEventListener('cancel',function(event){event.preventDefault();closeNotice(true);});
 function firstEntryNotice(){
  if(noticeSeen||read('somaBetaNoticeV2')==='seen'||read('somaBetaNoticeV1')==='dismissed')return;
  if(document.querySelector('dialog[open]'))return;
  noticeOpener=document.activeElement;
  noticeSeen=true;banner.hidden=false;banner.showModal();
  save('somaBetaNoticeV2','seen');save('somaBetaNoticeV1','dismissed');
  continueButton.focus();
 }
 async function revealTourAnchor(){
  var id=(location.hash||'').slice(1);if(!['heart-model','heart-quiz'].includes(id))return;
  var target=document.getElementById(id);if(!target||!window.bootstrap?.Collapse)return;
  var chain=[],parent=target.parentElement;while(parent){if(parent.classList.contains('accordion-collapse'))chain.unshift(parent);parent=parent.parentElement;}
  for(var collapse of chain){if(collapse.classList.contains('show'))continue;await new Promise(function(resolve){collapse.addEventListener('shown.bs.collapse',resolve,{once:true});window.bootstrap.Collapse.getOrCreateInstance(collapse,{toggle:false}).show();});}
  target.style.scrollMarginTop='150px';target.scrollIntoView({block:'start',behavior:'instant'});target.focus({preventScroll:true});
 }
 window.addEventListener('hashchange',revealTourAnchor);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',revealTourAnchor);else revealTourAnchor();
 var launcher=make('button','Feedback','soma-beta-launcher');iconButton(launcher,'Send feedback','<path d="M8 19H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-5l-4 3v-3Z"/><path d="M7 9h10M7 13h6"/>');launcher.type='button';launcher.setAttribute('aria-haspopup','dialog');document.body.appendChild(launcher);
 var dialog=make('dialog',undefined,'soma-beta-dialog'),heading=make('h2'),close=make('button','×','soma-beta-close'),content=make('div'),footer=make('div',undefined,'soma-beta-actions');heading.id='somaBetaTitle';dialog.setAttribute('aria-labelledby',heading.id);close.type='button';close.setAttribute('aria-label','Close');dialog.append(close,heading,content,footer);document.body.appendChild(dialog);var opener;
 function hide(){dialog.close();if(drawer&&drawer.dataset.open!=='true'&&(opener===launcher||opener===tour))drawerToggle.focus();else if(opener&&opener.isConnected)opener.focus();}
 close.addEventListener('click',hide);dialog.addEventListener('cancel',function(e){e.preventDefault();hide();});
 function show(title,trigger){if(typeof CustomEvent!=='undefined')window.dispatchEvent(new CustomEvent('soma:floating-open',{detail:{panel:'feedback-tour'}}));opener=trigger;heading.textContent=title;content.replaceChildren();footer.replaceChildren();if(!dialog.open)dialog.showModal();close.focus();}
 var tour=make('button','Welcome tour','soma-beta-tour');iconButton(tour,'Start welcome tour','<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/>');tour.type='button';tour.setAttribute('aria-haspopup','dialog');document.body.appendChild(tour);
 function preference(){var color='';try{color=JSON.parse(read('somaAccountSettings')||'{}').themeColor||'';}catch{}[banner,launcher,tour,dialog,drawer,drawerToggle,gameShortcut].forEach(function(node){if(/^#[a-f\d]{6}$/i.test(color))node?.style.setProperty('--beta-preference',color);else node?.style.removeProperty?.('--beta-preference');});}
 preference();window.addEventListener('storage',function(event){if(event.key==='somaAccountSettings')preference();});

 var drawer=make('div',undefined,'soma-tools-drawer'),drawerToggle=make('button',undefined,'soma-tools-toggle'),drawerItems=make('div',undefined,'soma-tools-items'),gameShortcut=make('button',undefined,'soma-tools-game');
 drawerToggle.id='somaToolsToggle';drawerToggle.type='button';drawerToggle.setAttribute('aria-controls','somaToolsItems');drawerItems.id='somaToolsItems';drawerItems.setAttribute('role','group');drawerItems.setAttribute('aria-label','Learning tools');gameShortcut.type='button';gameShortcut.setAttribute('aria-haspopup','dialog');gameShortcut.setAttribute('aria-controls','somaGamePanel');
 iconButton(gameShortcut,'Play Puzzle Pairs','<path d="M7 7h10c2 0 3 2 3.5 4l1 5c.4 2-1.5 3-3 1.5L15 15H9l-3.5 2.5C4 19 2.1 18 2.5 16l1-5C4 9 5 7 7 7Z"/><path d="M7 10v4m-2-2h4"/><circle cx="16" cy="11" r=".7"/><circle cx="18" cy="13" r=".7"/>');
 launcher.remove();tour.remove();drawerItems.append(tour,launcher,gameShortcut);drawer.append(drawerItems,drawerToggle);document.body.appendChild(drawer);document.body.classList.add('soma-tools-ready');
 function drawerOpen(value,focus){drawer.dataset.open=String(value);drawerToggle.setAttribute('aria-expanded',String(value));drawerItems.inert=!value;drawerItems.setAttribute('aria-hidden',String(!value));iconButton(drawerToggle,value?'Close learning tools':'Open learning tools',value?'<path d="m6 6 12 12M18 6 6 18"/>':'<rect x="4" y="4" width="6" height="6" rx="2"/><rect x="14" y="4" width="6" height="6" rx="2"/><rect x="4" y="14" width="6" height="6" rx="2"/><rect x="14" y="14" width="6" height="6" rx="2"/>');if(focus)drawerToggle.focus();}
 preference();drawerOpen(false);
 drawerToggle.addEventListener('click',function(){drawerOpen(drawer.dataset.open!=='true');});
 drawerItems.addEventListener('click',function(event){if(event.target.closest('button'))drawerOpen(false);});
 gameShortcut.addEventListener('click',function(){var original=document.querySelector('.soma-game-launcher');if(original&&!original.closest('.soma-game').hidden)original.click();});
 function gameAvailable(){var game=document.querySelector('.soma-game');gameShortcut.hidden=!game||game.hidden;}
 gameAvailable();window.addEventListener('soma:game-availability',gameAvailable);
 window.addEventListener('soma:floating-open',function(){drawerOpen(false);});
 document.addEventListener('click',function(event){if(drawer.dataset.open==='true'&&!drawer.contains(event.target))drawerOpen(false);});
 document.addEventListener('keydown',function(event){if(event.key==='Escape'&&drawer.dataset.open==='true'){event.preventDefault();drawerOpen(false,true);}});
 var steps=[['Welcome to Soma','Explore complex ideas through 3D models, detailed notes and quizzes. You can browse subjects without an account.','index.html#explore-subjects','Browse subjects'],['Explore a subject','Open a topic accordion to reveal notes. Some topics have model placeholders while our library grows.','3dbio.html','Explore Biology'],['Try a 3D perspective','Start an available model, drag to rotate and scroll or pinch to zoom. Model controls and availability vary by viewer.','3dbio.html#heart-model','Explore the human heart in 3D'],['Check your understanding','Look for topic quizzes, try the mini-game, or ask Soma Guide a learning question. AI replies can be mistaken, so check important facts.','3dbio.html#heart-quiz','Try the heart quiz'],['Make Soma yours','Sign in to save account preferences, choose your theme and explore the temporary Premium experience. Use Feedback anytime to report a bug or share an idea. Payments are currently sandbox simulations.','signinup.html','Sign in or register']];
 function showStep(index,trigger){show('Your Soma tour · '+(index+1)+' of '+steps.length,trigger||opener);var step=steps[index];content.append(make('h3',step[0]),make('p',step[1]));if(step[2]){var link=make('a',step[3]);link.href=step[2];link.addEventListener('click',function(event){if(location.pathname.split('/').pop().replace(/\.html$/,'')==='3dbio'&&step[2].startsWith('3dbio.html#')){event.preventDefault();hide();var hash='#'+step[2].split('#')[1];if(location.hash===hash)revealTourAnchor();else location.hash=hash;}});content.appendChild(link);}if(index){var back=make('button','Back');back.type='button';back.addEventListener('click',function(){showStep(index-1);});footer.appendChild(back);}var next=make('button',index===steps.length-1?'Finish tour':'Next');next.type='button';next.addEventListener('click',function(){if(index===steps.length-1){save('somaWelcomeTourV1','complete');hide();}else showStep(index+1);});footer.appendChild(next);}
 start.addEventListener('click',function(){closeNotice(false);showStep(0,drawerToggle);});tour.addEventListener('click',function(){showStep(0,tour);});
 launcher.addEventListener('click',function(){show('Help improve Soma',launcher);var form=make('form'),intro=make('p','Report a bug, suggest an idea or tell us about your experience. Avoid passwords and sensitive personal information.'),category=make('select'),message=make('textarea'),email=make('input'),status=make('p'),submit=make('button','Send feedback');category.id='somaFeedbackCategory';message.id='somaFeedbackMessage';email.id='somaFeedbackEmail';message.required=true;message.minLength=10;message.maxLength=3000;message.rows=5;email.type='email';email.maxLength=254;email.autocomplete='email';submit.type='submit';status.setAttribute('role','status');status.setAttribute('aria-live','polite');[['experience','My experience'],['bug','Report a bug'],['idea','Suggest an idea']].forEach(function(pair){var option=make('option',pair[1]);option.value=pair[0];category.appendChild(option);});function field(text,id,input){var label=make('label',text);label.htmlFor=id;form.append(label,input);}form.appendChild(intro);field('Category',category.id,category);field('Your feedback (10–3,000 characters)',message.id,message);field('Email (optional, if you would like a reply)',email.id,email);var privacy=make('a','How we handle your information');privacy.href='privacy.html';form.append(privacy,status,submit);content.appendChild(form);message.focus();form.addEventListener('submit',async function(event){event.preventDefault();if(submit.disabled)return;submit.disabled=true;status.textContent='Sending…';try{var page=location.pathname.split('/').pop()||'index';var response=await fetch('/api/site/feedback',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({category:category.value,message:message.value,email:email.value,page:page}),signal:AbortSignal.timeout(12000)});var result=await response.json().catch(function(){return {};});if(!response.ok)throw Error(result.error||'Could not send feedback. Please try again.');form.reset();status.textContent='Thank you! Your feedback has been saved for the Soma team.';}catch(error){status.textContent=error.name==='TimeoutError'?'The request timed out. Please try again later.':error.message;}finally{submit.disabled=false;}});});
 if(document.readyState==='complete')firstEntryNotice();else window.addEventListener('load',firstEntryNotice,{once:true});
 document.addEventListener('close',firstEntryNotice,true);
}());
