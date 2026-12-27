(function(){
  'use strict';
  var search=document.getElementById('manualSearch');
  var status=document.getElementById('manualSearchStatus');
  var links=Array.from(document.querySelectorAll('.manual-sidebar nav a'));
  function normalise(value){
    return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  }
  var ignored=new Set('a an the how do does did i me my we our you your can could would should to of for in on at with and or is are it this that please want need get make use using put'.split(' '));
  var equivalents={drawings:'drawing',models:'model',strokes:'stroke',quizzes:'quiz',buttons:'button',teachers:'teacher',colours:'colour',colors:'colour',color:'colour',settings:'settings'};
  function termsFor(value){
    return normalise(value).split(/\s+/).filter(function(term){return term&&!ignored.has(term);}).map(function(term){return equivalents[term]||term;});
  }
  var index=links.map(function(link){
    var section=document.getElementById(link.hash.slice(1));
    return {link:link,item:link.parentElement,text:termsFor(section.textContent+' '+(section.dataset.keywords||'')).join(' ')};
  });
  function filter(){
    var query=normalise(search.value);
    var terms=termsFor(query),count=0;
    index.forEach(function(entry){
      var match=terms.every(function(term){return entry.text.includes(term);});
      entry.item.hidden=!match;
      if(match)count++;
    });
    status.textContent=query?(count?count+' matching chapters. Choose a chapter below.':'No matching chapters. Try a shorter phrase.'):'';
  }
  search.addEventListener('input',filter);
  search.addEventListener('keydown',function(event){
    if(event.key==='Escape'){search.value='';filter();}
    if(event.key==='Enter'){
      var match=index.find(function(entry){return !entry.item.hidden;});
      if(match){event.preventDefault();match.link.click();}
    }
  });
  function current(){
    links.forEach(function(link){
      if(link.hash===location.hash)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  links.forEach(function(link){
    link.addEventListener('click',function(){
      search.value='';filter();
      document.getElementById(link.hash.slice(1)).focus({preventScroll:true});
    });
  });
  var backTop=document.getElementById('manualBackTop');
  function updateBackTop(){backTop.hidden=window.scrollY<400;}
  window.addEventListener('scroll',updateBackTop,{passive:true});
  backTop.addEventListener('click',function(){
    var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top:0,behavior:reduced?'instant':'smooth'});
    document.getElementById('manual').focus({preventScroll:true});
  });
  updateBackTop();
  window.addEventListener('hashchange',current);current();
}());
