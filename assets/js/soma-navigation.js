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
  var subjects = null;
  if (subjectsItem && subjectsMenu) {
    subjectsItem.classList.add("subjects-desktop-only");
    subjects = document.createElement("div");
    subjects.className = "dropdown nav-subjects-dd";
    subjects.innerHTML = '<button type="button" class="nav-subjects-btn" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Subjects"><i class="fas fa-book" aria-hidden="true"></i></button>';
    var menu = subjectsMenu.cloneNode(true);
    menu.removeAttribute("aria-labelledby");
    menu.classList.add("dropdown-menu-end");
    subjects.appendChild(menu);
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
      if (searchButton) container.insertBefore(searchButton, burger);
      container.insertBefore(toggle, burger);
      if (form) container.insertBefore(form, burger.nextSibling);
    } else {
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
  place();
  if (mobile.addEventListener) mobile.addEventListener("change", place);
  else mobile.addListener(place);
}());
