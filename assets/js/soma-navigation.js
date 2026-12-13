/* Shared responsive navigation. Move the existing controls so their state and
   event listeners survive breakpoint changes. */
(function () {
  "use strict";
  var nav = document.querySelector(".navbar");
  if (!nav) return;
  var container = nav.querySelector(".container");
  var toggle = nav.querySelector(".theme-toggle");
  var burger = nav.querySelector(".navbar-toggler");
  var form = document.body.classList.contains("soma-subject") ? document.getElementById("searchForm") : null;
  if (!container || !toggle || !burger) return;

  function mark(element) {
    var placeholder = document.createComment("");
    element.parentNode.insertBefore(placeholder, element);
    return placeholder;
  }
  var togglePosition = mark(toggle);
  var formPosition = form ? mark(form) : null;
  var subjectsLink = nav.querySelector("#navbarDropdown");
  var subjectsItem = subjectsLink ? subjectsLink.closest("li") : null;
  var subjectsMenu = subjectsItem ? subjectsItem.querySelector(".dropdown-menu") : null;
  var subjects = null, subjectsPanel = null, subjectsButton = null;
  var mainPanel = nav.querySelector(".navbar-collapse");
  var desiredMenu = null;
  if (subjectsItem && subjectsMenu) {
    subjectsItem.classList.add("subjects-desktop-only");
    subjects = document.createElement("div");
    subjects.className = "dropdown nav-subjects-dd";
    subjectsButton = document.createElement('button');
    subjectsButton.type = 'button';subjectsButton.className = 'nav-subjects-btn';
    subjectsButton.setAttribute('data-bs-toggle','collapse');subjectsButton.setAttribute('data-bs-target','#somaNavSubjects');
    subjectsButton.setAttribute('aria-controls','somaNavSubjects');subjectsButton.setAttribute('aria-expanded','false');subjectsButton.setAttribute('aria-label','Subjects');
    subjectsButton.innerHTML = '<i class="fas fa-book" aria-hidden="true"></i>';
    subjects.appendChild(subjectsButton);
    var menu = subjectsMenu.cloneNode(true);
    menu.removeAttribute("aria-labelledby");
    menu.classList.remove('dropdown-menu');menu.classList.remove('dropdown-menu-end');
    menu.classList.add('collapse');menu.classList.add('nav-subjects-panel');menu.id='somaNavSubjects';menu.setAttribute('aria-label','Subjects');
    subjectsPanel = menu;
  }

  var searchButton = null;
  if (form) {
    searchButton = document.createElement("button");
    searchButton.type = "button";
    searchButton.className = "nav-search-btn";
    searchButton.setAttribute("aria-label", "Search learning topics");
    searchButton.setAttribute("aria-controls", form.id);
    searchButton.setAttribute("aria-expanded", "false");
    searchButton.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i>';
    searchButton.addEventListener("click", function () {
      var open = form.classList.toggle("search-open");
      searchButton.setAttribute("aria-expanded", String(open));
      if (open) {
        var input = form.querySelector("input");
        if (input) input.focus();
      }
    });
    form.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && form.classList.contains("search-open")) {
        form.classList.remove("search-open");
        searchButton.setAttribute("aria-expanded", "false");
        searchButton.focus();
      }
    });
  }

  var mobile = window.matchMedia("(max-width: 991.98px)");
  function place() {
    if (mobile.matches) {
      if (subjects) container.insertBefore(subjects, burger);
      if (subjectsPanel) container.appendChild(subjectsPanel);
      if (searchButton) container.insertBefore(searchButton, burger);
      container.insertBefore(toggle, burger);
      if (form) container.insertBefore(form, burger.nextSibling);
    } else {
      desiredMenu=null;
      closeMenu(subjectsPanel,subjectsButton);
      if (subjectsPanel && subjectsPanel.parentNode) subjectsPanel.parentNode.removeChild(subjectsPanel);
      if (subjects && subjects.parentNode) subjects.parentNode.removeChild(subjects);
      togglePosition.parentNode.insertBefore(toggle, togglePosition.nextSibling);
      if (form) {
        form.classList.remove("search-open");
        searchButton.setAttribute("aria-expanded", "false");
        if (searchButton.parentNode) searchButton.parentNode.removeChild(searchButton);
        formPosition.parentNode.insertBefore(form, formPosition.nextSibling);
      }
    }
  }
  function closeMenu(panel,button){
    if(!panel)return;
    if(window.bootstrap&&window.bootstrap.Collapse)window.bootstrap.Collapse.getOrCreateInstance(panel,{toggle:false}).hide();
    else panel.classList.remove('show');
    if(button)button.setAttribute('aria-expanded','false');
  }
  function bindMenu(panel,button,name,other,otherButton){
    if(!panel)return;
    panel.addEventListener('show.bs.collapse',function(event){if(event.target!==panel||!mobile.matches)return;desiredMenu=name;closeMenu(other,otherButton);if(button)button.setAttribute('aria-expanded','true');});
    panel.addEventListener('shown.bs.collapse',function(event){if(event.target!==panel)return;if((!mobile.matches&&name==='subjects')||(mobile.matches&&desiredMenu!==name))closeMenu(panel,button);});
    panel.addEventListener('hidden.bs.collapse',function(event){if(event.target!==panel)return;if(button)button.setAttribute('aria-expanded','false');});
  }
  bindMenu(subjectsPanel,subjectsButton,'subjects',mainPanel,burger);
  bindMenu(mainPanel,burger,'main',subjectsPanel,subjectsButton);
  if(subjectsPanel){
    subjectsPanel.addEventListener('click',function(event){if(event.target.closest('a')){desiredMenu=null;closeMenu(subjectsPanel,subjectsButton);}});
    subjectsPanel.addEventListener('keydown',function(event){if(event.key==='Escape'){event.preventDefault();desiredMenu=null;closeMenu(subjectsPanel,subjectsButton);subjectsButton.focus();}});
  }
  place();
  if (mobile.addEventListener) mobile.addEventListener("change", place);
  else mobile.addListener(place);
}());
