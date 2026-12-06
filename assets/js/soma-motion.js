/* One delegated pointer listener and one frame update for all glow surfaces,
   including cards inserted later by lessons or the assistant. */
(function () {
  "use strict";
  var surfaces = ".navbar, #learning-modules.card, .feature-card, .feature-card-new, .subject-card-new, .testimonial-card, .benefit-card, .pricing-card, .auth-container, #topicsAccordion > .accordion-item, .subtopic-panel, .model-container, .soma-topic-expansion, .soma-note-card, .soma-model-slot, .comparison-item, .process-step, .model-grid-item, .benefits-card, .checkout-card, .soma-guide-panel";
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var current = null;
  var point = null;
  var frame = 0;
  var revealObserver;
  var loadObserver;
  var homeTargets = [];

  function reveal(target) {
    target.classList.remove("soma-reveal-pending");
    if (revealObserver) revealObserver.unobserve(target);
  }
  function finishReveals() {
    if (!reducedMotion.matches) return;
    homeTargets.forEach(reveal);
    if (revealObserver) revealObserver.disconnect();
    if (loadObserver) loadObserver.disconnect();
  }
  function homeEntrances() {
    if (!document.body.classList.contains("soma-home") || reducedMotion.matches || typeof window.IntersectionObserver !== "function") return;
    function start() {
      if (loadObserver) loadObserver.disconnect();
      if (reducedMotion.matches) return;
      revealObserver = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) { if (entry.isIntersecting) reveal(entry.target); });
      }, { threshold: .08, rootMargin: "0px 0px -16px 0px" });
      homeTargets = Array.prototype.slice.call(document.body.querySelectorAll(
        ".features-section-new .row > div, .subjects-showcase .row > div, .benefits-section .row > div, .pricing-section > .row > div, .home-eyebrow, .section-title, .home-section-intro, .section-title + .text-muted, .home-cta, .footer > .container"
      ));
      homeTargets.forEach(function (target) {
        var index = target.parentElement ? Array.prototype.indexOf.call(target.parentElement.children, target) : 0;
        target.style.setProperty("--soma-reveal-delay", (target.parentElement && target.parentElement.classList.contains("row") ? index % 3 * 65 : 0) + "ms");
        target.classList.add("soma-reveal-target", "soma-reveal-pending");
        revealObserver.observe(target);
      });
    }
    if (document.body.classList.contains("content-loaded") || !document.getElementById("loading-screen")) start();
    else if (typeof window.MutationObserver === "function") {
      loadObserver = new window.MutationObserver(function () {
        if (document.body.classList.contains("content-loaded")) start();
      });
      loadObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }
  }

  function clear() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    point = null;
    if (current) current.classList.remove("soma-glow-active");
    current = null;
  }
  function paint() {
    frame = 0;
    if (!current || !point || !finePointer.matches || reducedMotion.matches) return;
    var rect = current.getBoundingClientRect();
    current.style.setProperty("--soma-glow-x", (point.x - rect.left) + "px");
    current.style.setProperty("--soma-glow-y", (point.y - rect.top) + "px");
    current.classList.add("soma-glow-active");
  }
  document.addEventListener("pointermove", function (event) {
    if (!finePointer.matches || reducedMotion.matches || event.pointerType === "touch") return;
    var target = event.target.closest ? event.target.closest(surfaces) : null;
    if (!target) { clear(); return; }
    if (target !== current) {
      clear();
      current = target;
      current.setAttribute("data-soma-hover-light", "true");
    }
    point = { x: event.clientX, y: event.clientY };
    if (!frame) frame = window.requestAnimationFrame(paint);
  }, { passive: true });
  document.addEventListener("pointerout", function (event) {
    if (current && (!event.relatedTarget || !current.contains(event.relatedTarget))) clear();
  }, { passive: true });
  window.addEventListener("blur", clear);
  [finePointer, reducedMotion].forEach(function (query) {
    if (query.addEventListener) query.addEventListener("change", clear);
    else query.addListener(clear);
  });
  if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", finishReveals);
  else reducedMotion.addListener(finishReveals);
  homeEntrances();
  document.addEventListener("focusin", function (event) {
    var target = event.target.closest ? event.target.closest(".soma-reveal-pending") : null;
    if (target) reveal(target);
  });

  // Let Bootstrap own height calculation; animate only the opening content.
  document.addEventListener("show.bs.collapse", function (event) {
    if (event.target.classList.contains("accordion-collapse")) event.target.classList.add("soma-expanding");
  });
  ["shown.bs.collapse", "hide.bs.collapse", "hidden.bs.collapse"].forEach(function (name) {
    document.addEventListener(name, function (event) { event.target.classList.remove("soma-expanding"); });
  });
}());
