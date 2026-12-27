/* Coordinate transient panels without changing saved content or settings. */
(function(){'use strict';
window.addEventListener('soma:floating-open',function(event){
 var kind=event.detail?.panel;if(!kind)return;
 if(kind!=='search'){document.getElementById('clearSearch')?.click();window.SomaSearch?.clear();}
 document.querySelectorAll('.navbar-collapse.show').forEach(function(n){window.bootstrap?.Collapse?.getOrCreateInstance(n,{toggle:false}).hide();});
 document.querySelectorAll('.navbar .dropdown-menu.show').forEach(function(n){var toggle=n.parentElement?.querySelector('[data-bs-toggle="dropdown"]');if(toggle)window.bootstrap?.Dropdown?.getOrCreateInstance(toggle).hide();});
});
// A viewport resize must not leave a popover pinned beyond the visible edge.
window.addEventListener('pagehide',function(){window.SomaSearch?.clear();});
}());
