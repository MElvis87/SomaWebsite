(function(){
  'use strict';
  function start(){
    var host=document.querySelector('.navbar .d-flex.align-items-center.flex-wrap')||document.querySelector('.payment-nav nav')||document.querySelector('.navbar .container')||document.querySelector('.navbar');
    if(!host||location.protocol==='file:')return;
    var items=[],signedIn=false,epoch=0,identity='',controller,open=false;
    function node(tag,text,cls){var el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
    function token(){try{return localStorage.getItem('somaAuthToken')||'';}catch{return '';}}
    function guestReads(){try{return JSON.parse(localStorage.getItem('somaAnnouncementReads')||'[]').filter(function(id){return typeof id==='string';});}catch{return [];}}
    var button=node('button',undefined,'soma-notice-bell');button.type='button';button.setAttribute('aria-label','Announcements');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','somaNoticePanel');
    var icon=node('span','♧');icon.setAttribute('aria-hidden','true');
    // Inline SVG stays independent of third-party icon fonts.
    var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    var path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4');svg.appendChild(path);
    var badge=node('span','','soma-notice-count');badge.hidden=true;button.append(svg,badge);host.appendChild(button);
    var panel=node('section',undefined,'soma-notice-panel');panel.id='somaNoticePanel';panel.hidden=true;panel.setAttribute('aria-label','Announcements');
    var heading=node('div',undefined,'soma-notice-heading'),title=node('h2','Announcements'),close=node('button','×');close.type='button';close.setAttribute('aria-label','Close announcements');heading.append(title,close);
    var status=node('p','Loading announcements…','soma-notice-status'),list=node('div',undefined,'soma-notice-list');status.setAttribute('role','status');panel.append(heading,status,list);document.body.appendChild(panel);
    function setOpen(value){open=value;panel.hidden=!value;button.setAttribute('aria-expanded',String(value));if(value){window.dispatchEvent(new CustomEvent('soma:floating-open',{detail:{panel:'announcements'}}));close.focus();refresh();}else button.focus();}
    button.addEventListener('click',function(){setOpen(!open);});close.addEventListener('click',function(){setOpen(false);});
    document.addEventListener('keydown',function(event){if(event.key==='Escape'&&open)setOpen(false);});
    window.addEventListener('soma:floating-open',function(event){if(event.detail?.panel!=='announcements'&&open){open=false;panel.hidden=true;button.setAttribute('aria-expanded','false');}});
    function render(){
      list.replaceChildren();var read=guestReads(),unread=0;
      items.forEach(function(item){var isRead=signedIn?item.read:(item.read||read.includes(item.id));if(!isRead)unread++;
        var article=node('article',undefined,'soma-notice-item'+(isRead?' is-read':''));article.append(node('h3',item.title),node('p',item.body),node('small',new Date(item.createdAt).toLocaleString()));
        if(!isRead){var mark=node('button','Mark as read');mark.type='button';mark.addEventListener('click',async function(){var version=epoch;mark.disabled=true;try{if(signedIn){var headers={'Content-Type':'application/json'},saved=token();if(saved)headers.Authorization='Bearer '+saved;var response=await fetch('/api/site/announcements/read',{method:'POST',headers:headers,credentials:'same-origin',body:JSON.stringify({id:item.id}),cache:'no-store'});if(!response.ok)throw Error('Unable to save read status. Please try again.');}else{var ids=guestReads();ids.push(item.id);try{localStorage.setItem('somaAnnouncementReads',JSON.stringify(ids.slice(-200)));}catch{}}
          if(version!==epoch)return;item.read=true;render();
        }catch(error){status.textContent=error.message;mark.disabled=false;}});article.appendChild(mark);}list.appendChild(article);
      });
      badge.hidden=!unread;badge.textContent=unread>9?'9+':String(unread);button.setAttribute('aria-label','Announcements'+(unread?', '+unread+' unread':''));status.textContent=items.length?(signedIn?'Messages for your account.':'Public messages. Sign in to see messages for your account.'):'You’re all caught up. No announcements right now.';
    }
    async function refresh(reset){
      if(document.hidden&&!reset)return;
      var key=token()+'|'+(window.SomaAuth?.currentUser?.()?.id||document.body.classList.contains('soma-authenticated'));
      if(reset||key!==identity){identity=key;epoch++;items=[];signedIn=false;list.replaceChildren();badge.hidden=true;status.textContent='Loading announcements…';if(controller){controller.abort();controller=null;}}
      if(controller&&!reset)return;
      var version=epoch,request=new AbortController();controller=request;var timeout=setTimeout(function(){request.abort();},10000);
      try{var headers={},saved=token();if(saved)headers.Authorization='Bearer '+saved;var response=await fetch('/api/site/announcements',{headers:headers,credentials:'same-origin',cache:'no-store',signal:request.signal});if(!response.ok)throw Error();var data=await response.json();if(version!==epoch)return;items=data.announcements||[];signedIn=data.signedIn===true;render();}
      catch{if(version===epoch)status.textContent='Announcements are temporarily unavailable. Reopen to retry.';}
      finally{clearTimeout(timeout);if(controller===request)controller=null;}
    }
    window.addEventListener('soma:settings-changed',function(){refresh(true);});
    window.addEventListener('storage',function(event){if(event.key==='somaAuthToken')refresh(true);});
    new MutationObserver(function(){refresh();}).observe(document.body,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh();});
    setInterval(refresh,60000);refresh();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
}());
