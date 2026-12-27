(function(){
 'use strict';
 var track=document.querySelector('#pricing>.row');
 if(track){
  var controls=document.createElement('div');controls.className='soma-pricing-controls';
  var previous=document.createElement('button'),next=document.createElement('button'),position=document.createElement('span');
  previous.type=next.type='button';previous.textContent='‹';next.textContent='›';
  previous.setAttribute('aria-label','Previous pricing plan');next.setAttribute('aria-label','Next pricing plan');
  controls.append(previous,position,next);track.after(controls);
  track.setAttribute('aria-label','Soma pricing plans');track.tabIndex=0;
  var frame=0;
  function current(){
   var left=track.getBoundingClientRect().left;
   var cards=Array.from(track.children);
   return cards.reduce(function(best,card,index){
    return Math.abs(card.getBoundingClientRect().left-left)<Math.abs(cards[best].getBoundingClientRect().left-left)?index:best;
   },0);
  }
  function update(){
   frame=0;var index=current();
   position.textContent=(index+1)+' / '+track.children.length;
   previous.disabled=index===0;next.disabled=index===track.children.length-1;
  }
  function move(direction){
   var index=Math.max(0,Math.min(track.children.length-1,current()+direction));
   var card=track.children[index],bounds=track.getBoundingClientRect();
   var left=track.scrollLeft+card.getBoundingClientRect().left-bounds.left;
   track.scrollTo({left:left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  previous.addEventListener('click',function(){move(-1);});
  next.addEventListener('click',function(){move(1);});
  track.addEventListener('keydown',function(event){
   if(event.target!==track)return;
   if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(event.key==='ArrowLeft'?-1:1);}
  });
  track.addEventListener('scroll',function(){if(!frame)frame=requestAnimationFrame(update);},{passive:true});
  window.addEventListener('resize',update);update();
 }
 var toggle=document.querySelector('.soma-billing-toggle');if(!toggle)return;
 toggle.addEventListener('click',function(event){
  var button=event.target.closest('[data-billing]');if(!button)return;
  var yearly=button.dataset.billing==='yearly';
  toggle.querySelectorAll('button').forEach(function(item){item.setAttribute('aria-pressed',String(item===button));});
  document.querySelectorAll('[data-monthly-price]').forEach(function(price){price.textContent=yearly?price.dataset.yearlyPrice:price.dataset.monthlyPrice;});
  document.querySelectorAll('[data-monthly-caption]').forEach(function(caption){caption.textContent=yearly?caption.dataset.yearlyCaption:caption.dataset.monthlyCaption;});
  document.querySelectorAll('[data-price-period]').forEach(function(period){period.textContent=yearly?'/ year':'/ month';});
  document.querySelectorAll('[data-pricing-plan]').forEach(function(link){link.href='payment.html?plan='+link.dataset.pricingPlan+(yearly?'-yearly':'-monthly');});
 });
}());
