/* Managed in-app ads. Premium/admin eligibility is also checked by the API. */
(function(){
  'use strict';
  var page=location.pathname.split('/').pop()||'index.html';if(!page.endsWith('.html'))page+='.html';var ads=[],settings={enabled:false,interval:20,duration:5},eligible=false,accountAdFree=null,epoch=0,identity='',active=null,timer=0,request=null,last='',lastRefresh=0;
  function node(tag,text,cls){var el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
  function token(){try{return localStorage.getItem('somaAuthToken')||'';}catch{return '';}}
  function user(){return window.SomaAuth?.currentUser?.()||null;}
  function premium(){return accountAdFree===null?!!user():accountAdFree;}
  function authKey(){return token()+'|'+(user()?.id||'guest')+'|'+(user()?.role||'')+'|'+document.documentElement.classList.contains('soma-auth-pending');}
  function blocked(){var target=document.activeElement;return document.hidden||premium()||document.documentElement.classList.contains('soma-auth-pending')||document.body.classList.contains('modal-open')||document.body.classList.contains('soma-account-open')||document.body.classList.contains('soma-suspension-open')||!!document.querySelector('.soma-guide-launcher[aria-expanded=true],.soma-game-launcher[aria-expanded=true],.soma-notice-bell[aria-expanded=true],.soma-beta-dialog[open],.soma-tools-drawer[data-open=true]')||!!(target&&(/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)||target.isContentEditable));}
  function schedule(){if(timer)return;if(eligible&&settings.enabled&&ads.length)timer=setTimeout(function(){timer=0;attempt();},settings.interval*1000);}
  function close(complete){
    var item=active;if(!item)return;active=null;clearTimeout(item.viewTimer);clearTimeout(item.endTimer);clearTimeout(item.loadTimer);clearInterval(item.counter);
    if(complete&&item.viewed)send(item,'complete');if(item.video){item.media.pause();item.media.removeAttribute('src');item.media.load();}
    var visible=item.overlay.isConnected;item.overlay.remove();if(visible){document.body.style.overflow=item.overflow;if(item.focus?.isConnected)item.focus.focus();}schedule();
  }
  function send(item,event){
    if(premium()||item.epoch!==epoch)return Promise.resolve();var headers={'Content-Type':'application/json'};if(item.token)headers.Authorization='Bearer '+item.token;
    function post(){return fetch('/api/site/ads/events',{method:'POST',headers:headers,credentials:'same-origin',keepalive:true,body:JSON.stringify({id:item.ad.id,page:page,event:event,impression:item.impression})}).catch(function(){});}
    if(event==='view'){item.receipt=post();return item.receipt;}return (item.receipt||Promise.resolve()).then(post);
  }
  function show(ad){
    var overlay=node('div',undefined,'soma-ad-overlay'),card=node('div',undefined,'soma-ad-card'),video=ad.type.startsWith('video/'),media=node(video?'video':'img'),dismiss=node('button','×','soma-ad-close'),tag=node('span','Advertisement','soma-ad-tag'),count=node('span','','soma-ad-count');
    overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Advertisement');dismiss.type='button';dismiss.setAttribute('aria-label','Close advertisement');
    var item={overlay:overlay,media:media,video:video,ad:ad,epoch:epoch,token:token(),impression:crypto.randomUUID(),viewed:false,focus:document.activeElement,overflow:document.body.style.overflow};active=item;
    media.alt=ad.alt;media.setAttribute('aria-label',ad.alt);if(video){media.muted=true;media.playsInline=true;media.controls=false;media.preload='auto';}
    if(ad.href){var link=node('a');link.href=ad.href;link.target='_blank';link.rel='sponsored noopener noreferrer';link.setAttribute('aria-label',ad.alt+' (opens in a new tab)');link.appendChild(media);link.addEventListener('click',function(){if(item.viewed)send(item,'click');});card.appendChild(link);}else card.appendChild(media);
    card.append(tag,count,dismiss);overlay.appendChild(card);dismiss.addEventListener('click',function(){close(false);});media.addEventListener('error',function(){if(active===item)close(false);});
    var ready=false;
    function reveal(){if(active!==item||ready)return;ready=true;clearTimeout(item.loadTimer);document.body.appendChild(overlay);document.body.style.overflow='hidden';dismiss.focus();
      function countView(){if(active!==item||document.hidden||premium())return;if(video&&(media.paused||media.readyState<3||media.currentTime<1)){item.viewTimer=setTimeout(countView,200);return;}item.viewed=true;send(item,'view');}
      item.viewTimer=setTimeout(countView,1000);
      var end=Date.now()+settings.duration*1000;
      if(!video)item.endTimer=setTimeout(function(){if(active===item)close(true);},settings.duration*1000);
      else item.endTimer=setTimeout(function(){if(active===item)close(false);},180000);
      item.counter=setInterval(function(){var seconds=video?Math.ceil((media.duration||0)-media.currentTime):Math.ceil((end-Date.now())/1000);count.textContent=seconds>0?seconds+'s':'';},250);
    }
    if(video){var sound=node('button','Unmute','soma-ad-sound');sound.type='button';sound.setAttribute('aria-pressed','false');sound.addEventListener('click',function(){media.muted=!media.muted;sound.textContent=media.muted?'Unmute':'Mute';sound.setAttribute('aria-pressed',String(!media.muted));});card.appendChild(sound);
      media.addEventListener('playing',reveal);media.addEventListener('ended',function(){if(active===item)close(true);});media.addEventListener('canplay',function(){if(active!==item)return;var played=media.play();if(played?.catch)played.catch(function(){if(active===item)close(false);});});
    }else media.addEventListener('load',reveal);
    item.loadTimer=setTimeout(function(){if(active===item)close(false);},15000);media.src=ad.src;if(video)media.load();
  }
  function attempt(){if(active||blocked()||!eligible){schedule();return;}var connection=navigator.connection,lowData=connection&&(connection.saveData||/(^|-)2g$/.test(connection.effectiveType||''));var candidates=ads.filter(function(ad){return !(lowData&&ad.type.startsWith('video/'));});if(!candidates.length){schedule();return;}var choices=candidates.filter(function(ad){return ad.id!==last;});if(!choices.length)choices=candidates;var ad=choices[Math.floor(Math.random()*choices.length)];last=ad.id;show(ad);}
  async function refresh(force){
    if(document.hidden&&!force)return;var key=authKey(),changed=key!==identity;
    if(changed||force){identity=key;epoch++;eligible=false;accountAdFree=null;clearTimeout(timer);timer=0;close(false);if(request){request.abort();request=null;}}
    if(request)return;
    var version=epoch,controller=new AbortController();request=controller;var timeout=setTimeout(function(){controller.abort();},8000),headers={},saved=token();if(saved)headers.Authorization='Bearer '+saved;
    try{var response=await fetch('/api/site/ads?page='+encodeURIComponent(page),{headers:headers,credentials:'same-origin',cache:'no-store',signal:controller.signal});if(!response.ok)throw Error();var data=await response.json();if(version!==epoch||key!==authKey())return;eligible=data.eligible===true;accountAdFree=data.adFree===true;if(settings.interval!==data.settings.interval){clearTimeout(timer);timer=0;}settings=data.settings;ads=data.ads;lastRefresh=Date.now();if(active&&(!eligible||!ads.some(function(ad){return ad.id===active.ad.id;})))close(false);if(!active)schedule();}
    catch{if(version===epoch){eligible=false;ads=[];clearTimeout(timer);timer=0;close(false);}}
    finally{clearTimeout(timeout);if(request===controller)request=null;}
  }
  function init(){if(location.protocol==='file:')return;
    window.addEventListener('soma:settings-changed',function(){refresh(true);});window.addEventListener('storage',function(event){if(event.key==='somaAuthToken')refresh(true);});
    new MutationObserver(function(){if(authKey()!==identity)refresh(true);}).observe(document.body,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',function(){if(document.hidden){clearTimeout(timer);timer=0;close(false);clearTimeout(timer);timer=0;}else refresh(true);});
    document.addEventListener('keydown',function(event){if(!active||!active.overlay.isConnected)return;if(event.key==='Escape'){event.preventDefault();close(false);}if(event.key==='Tab'){var buttons=Array.from(active.overlay.querySelectorAll('button,a'));var first=buttons[0],end=buttons[buttons.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();end.focus();}else if(!event.shiftKey&&document.activeElement===end){event.preventDefault();first.focus();}}});
    setInterval(function(){if(!document.hidden&&Date.now()-lastRefresh>=55000)refresh();},60000);refresh(true);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
}());
