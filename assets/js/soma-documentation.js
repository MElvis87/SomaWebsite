(function(){
  'use strict';
  var search=document.getElementById('manualSearch');
  var status=document.getElementById('manualSearchStatus');
  var links=Array.from(document.querySelectorAll('.manual-sidebar nav a'));
  var index=links.map(function(link){
    var section=document.getElementById(link.hash.slice(1));
    return {link:link,item:link.parentElement,text:section.textContent.toLowerCase()};
  });
  function filter(){
    var query=search.value.trim().toLowerCase();
    var terms=query.split(/\s+/).filter(Boolean),count=0;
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
  window.addEventListener('hashchange',current);current();
}());
