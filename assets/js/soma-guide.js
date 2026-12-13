(function () {
  "use strict";
  var root, launcher, panel, list, input, sendButton, notice, errorBox, modeLabel;
  var history = [];
  var busy = false;
  var active = false;
  var epoch = 0;
  var requestController;
  var wasSignedIn = false;
  var mode = "guide";
  var connected = false, activating = false, activationQueued = false;
  var allowedPages = ["index.html", "3dbio.html", "3dchem.html", "3dphysics.html", "3dgeo.html", "3dcomp.html", "3dculture.html", "signinup.html", "payment.html"];

  async function api(path, payload) {
    var headers = { "Content-Type": "application/json", Accept: "application/json" };
    try { var token = localStorage.getItem("somaAuthToken"); if (token) headers.Authorization = "Bearer " + token; } catch (_) { /* Cookie authentication may still be available. */ }
    var controller = new AbortController();
    if (payload) requestController = controller;
    var timer = setTimeout(function () { controller.abort(); }, 30000);
    try {
      var response = await fetch("/api/assistant/" + path, {
        method: payload ? "POST" : "GET", headers: headers, credentials: "same-origin",
        ...(payload ? { body: JSON.stringify(payload) } : {}), signal: controller.signal
      });
      var data = await response.json().catch(function () { return {}; });
      if (!response.ok) {
        var error = new Error(data.error || "Soma Guide is unavailable right now. Please try again later.");
        if(response.status>=500&&response.headers.get('X-Request-ID'))error.message+=' Reference: '+response.headers.get('X-Request-ID');
        error.requestId=response.headers.get('X-Request-ID');
        error.status = response.status;
        error.code = data.code;
        throw error;
      }
      return data;
    } finally { clearTimeout(timer); }
  }
  function color() {
    if (!root) return;
    var selected = getComputedStyle(document.body).getPropertyValue("--primary").trim();
    if (!/^#[\da-f]{6}$/i.test(selected)) {
      try { selected = JSON.parse(localStorage.getItem("somaAccountSettings") || "{}").themeColor; } catch (_) { /* Use default. */ }
    }
    if (!/^#[\da-f]{6}$/i.test(selected || "")) selected = "#0a2463";
    var rgb = selected.slice(1).match(/../g).map(function (value) {
      var channel = parseInt(value, 16) / 255;
      return channel <= .04045 ? channel / 12.92 : Math.pow((channel + .055) / 1.055, 2.4);
    });
    var luminance = rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
    root.style.setProperty("--guide-primary", selected);
    root.style.setProperty("--guide-primary-ink", luminance > .179 ? "#0f172a" : "#ffffff");
  }
  function reset() {
    epoch++;
    if (requestController) requestController.abort();
    history = [];
    busy = false;
    if (!root) return;
    list.replaceChildren();
    list.appendChild(welcome());
    input.value = "";
    sendButton.disabled = false;
    notice.textContent = "";
    errorBox.hidden = true;
  }
  function open(value, restoreFocus) {
    if (!root || !active) return;
    panel.hidden = !value;
    launcher.setAttribute("aria-expanded", String(value));
    if (value) { window.dispatchEvent(new CustomEvent('soma:floating-open', { detail: { panel: 'guide' } })); if(connected)input.focus();else{root.querySelector('.soma-guide-retry').focus();activate();} }
    else if (restoreFocus !== false) launcher.focus();
  }
  function welcome() {
    var section = document.createElement("div");
    section.className = "soma-guide-welcome";
    var title = document.createElement("h3");
    title.textContent = "A little guidance. A new discovery.";
    var description = document.createElement("p");
    description.textContent = "Ask me where to start, find a topic, or get help using Soma.";
    section.append(title, description);
    ["Where should I start?", "How do I explore a 3D model?", "How do I change my theme color?"].forEach(function (question) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "soma-guide-prompt";
      button.textContent = question;
      button.addEventListener("click", function () { ask(question); });
      section.appendChild(button);
    });
    return section;
  }
  function safeSource(source) {
    if (!source || typeof source.url !== "string" || typeof source.title !== "string") return null;
    var parts = source.url.split("#");
    if (parts.length > 2 || !allowedPages.includes(parts[0]) || (parts[1] && !/^[\w-]+$/.test(parts[1]))) return null;
    return source;
  }
  function reveal(id) {
    var target = document.getElementById(id);
    if (!target || !target.classList.contains("accordion-collapse") || !window.bootstrap?.Collapse) return;
    var chain = [], node = target;
    while (node) {
      if (node.classList.contains("accordion-collapse")) chain.unshift(node);
      node = node.parentElement;
    }
    chain.forEach(function (collapse) { window.bootstrap.Collapse.getOrCreateInstance(collapse, { toggle: false }).show(); });
    target.addEventListener("shown.bs.collapse", function () { target.scrollIntoView({ block: "start", behavior: "smooth" }); }, { once: true });
  }
  function bubble(text, role, sources) {
    var item = document.createElement("article");
    item.className = "soma-guide-message soma-guide-message--" + role;
    var label = document.createElement("span");
    label.className = "soma-guide-speaker";
    label.textContent = role === "user" ? "You" : "Soma Guide";
    var content = document.createElement("p");
    content.textContent = text;
    item.append(label, content);
    if (Array.isArray(sources)) {
      var links = document.createElement("nav");
      links.className = "soma-guide-sources";
      links.setAttribute("aria-label", "Related Soma pages");
      sources.map(safeSource).filter(Boolean).slice(0, 3).forEach(function (source) {
        var link = document.createElement("a");
        link.href = source.url;
        link.textContent = source.title;
        link.addEventListener("click", function () {
          if (source.url.split("#")[0] === location.pathname.split("/").pop()) {
            open(false, false);
            if (source.url.includes("#")) reveal(source.url.split("#")[1]);
          }
        });
        links.appendChild(link);
      });
      item.appendChild(links);
    }
    list.appendChild(item);
    list.scrollTop = list.scrollHeight;
  }
  async function ask(value) {
    var question = String(value || "").trim();
    if (!active || !connected || busy || !question) return;
    if (question.length > 800) { errorBox.textContent = "Please keep your question under 800 characters."; errorBox.hidden = false; return; }
    busy = true;
    sendButton.disabled = true;
    errorBox.hidden = true;
    input.value = "";
    var turn = epoch;
    bubble(question, "user");
    notice.textContent = mode === "ai" ? "Soma Guide is thinking…" : "Finding a matching guide…";
    list.setAttribute("aria-busy", "true");
    try {
      var result = await api("chat", { message: question, history: history.slice(-6).map(function (message) {
        return { role: message.role, content: message.content.slice(0, 600) };
      }), page: location.pathname.split("/").pop() || "index.html" });
      if (turn !== epoch || !active) return;
      if (typeof result.answer !== "string") throw new Error("Soma Guide could not answer. Please try again.");
      bubble(result.answer, "assistant", result.sources);
      history.push({ role: "user", content: question }, { role: "assistant", content: result.answer });
      history = history.slice(-6);
    } catch (error) {
      if (turn !== epoch || !active) return;
      if (error.status === 401) { deactivate(); return; }
      errorBox.textContent = error.name === "AbortError" ? "The reply took too long. Please try your question again." : error.message;
      errorBox.hidden = false;
      input.value = question;
    } finally {
      if (turn === epoch && root) {
        busy = false;
        sendButton.disabled = false;
        notice.textContent = "";
        list.setAttribute("aria-busy", "false");
      }
    }
  }
  function build() {
    if (root) return;
    root = document.createElement("div");
    root.className = "soma-guide";
    root.innerHTML = '<button type="button" class="soma-guide-launcher" aria-label="Open Soma Guide" aria-expanded="false" aria-controls="somaGuidePanel"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 5h14v11H9l-4 4V5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m12 7 .8 2.2L15 10l-2.2.8L12 13l-.8-2.2L9 10l2.2-.8L12 7Z" fill="currentColor"/></svg></button>' +
      '<section class="soma-guide-panel" id="somaGuidePanel" role="dialog" aria-labelledby="somaGuideTitle" hidden>' +
      '<header class="soma-guide-header"><div><span class="soma-guide-kicker">YOUR LEARNING COMPANION</span><h2 id="somaGuideTitle">Soma Guide <span class="soma-guide-mode"></span></h2></div><div class="soma-guide-header-actions"><button type="button" class="soma-guide-reset" aria-label="Start a new chat" title="New chat">↺</button><button type="button" class="soma-guide-close" aria-label="Close Soma Guide">×</button></div></header>' +
      '<div class="soma-guide-messages" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions"></div>' +
      '<p class="soma-guide-notice" role="status"></p><p class="soma-guide-error" role="alert" hidden></p>' +
      '<button type="button" class="soma-guide-retry" hidden>Retry connection</button>' +
      '<form class="soma-guide-form"><label for="somaGuideQuestion" class="soma-guide-sr-only">Ask Soma Guide a question</label><textarea id="somaGuideQuestion" rows="2" maxlength="800" placeholder="What would you like to explore?" required></textarea><button type="submit" class="soma-guide-send" aria-label="Send question">↑</button></form>' +
      '<p class="soma-guide-privacy"></p></section>';
    document.body.appendChild(root);
    launcher = root.querySelector(".soma-guide-launcher");
    panel = root.querySelector(".soma-guide-panel");
    list = root.querySelector(".soma-guide-messages");
    input = root.querySelector("textarea");
    sendButton = root.querySelector(".soma-guide-send");
    notice = root.querySelector(".soma-guide-notice");
    errorBox = root.querySelector(".soma-guide-error");
    modeLabel = root.querySelector(".soma-guide-mode");
    launcher.addEventListener("click", function () { open(panel.hidden); });
    root.querySelector(".soma-guide-close").addEventListener("click", function () { open(false); });
    root.querySelector(".soma-guide-reset").addEventListener("click", function () { if(!connected){activate();return;}reset(); input.focus(); });
    root.querySelector('.soma-guide-retry').addEventListener('click',function(){activate();});
    root.querySelector("form").addEventListener("submit", function (event) { event.preventDefault(); ask(input.value); });
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); ask(input.value); }
    });
    root.addEventListener("keydown", function (event) { if (event.key === "Escape") { event.stopPropagation(); open(false); } });
    reset();
  }
  function deactivate() {
    active = false;
    connected = false;
    epoch++;
    if (requestController) requestController.abort();
    if (root) { panel.hidden = true; root.hidden = true; history = []; list.replaceChildren(); }
    document.body.classList.remove("soma-guide-ready");
  }
  async function activate() {
    if(window.SomaSiteSettings?.assistantEnabled===false){deactivate();return;}
    if(activating){activationQueued=true;return;}
    activating=true;
    if(root)root.querySelector('.soma-guide-retry').disabled=true;
    var version = ++epoch;
    try {
      var status = await api("status");
      if (version !== epoch) return;
      if (window.SomaAuth && !document.body.classList.contains("soma-authenticated")) return;
      mode = status.mode === "ai" ? "ai" : "guide";
      build();
      active = true;
      connected = true;
      root.hidden = false;
      if (!list.children.length) reset();
      input.disabled=false;sendButton.disabled=busy;errorBox.hidden=true;root.querySelector('.soma-guide-retry').hidden=true;
      modeLabel.textContent = mode === "ai" ? "AI" : "Quick guide";
      root.querySelector(".soma-guide-privacy").textContent = mode === "ai"
        ? "AI can make mistakes. Questions and recent replies are sent to Cloudflare. Chats aren't saved by Soma. Don't share passwords or payment details."
        : "Answers from the Soma site guide. Chats aren't saved. Don't share passwords or payment details.";
      document.body.classList.add("soma-guide-ready");
      color();
    } catch (error) {
      if(version!==epoch)return;
      if(error.status===401||error.code==='ASSISTANT_DISABLED'||window.SomaSiteSettings?.assistantEnabled===false){deactivate();return;}
      if(window.SomaAuth&&!document.body.classList.contains('soma-authenticated')){deactivate();return;}
      if(!window.SomaAuth&&!document.body.classList.contains('soma-authenticated')){try{if(!localStorage.getItem('somaAuthToken')){deactivate();return;}}catch(_){deactivate();return;}}
      build();active=true;connected=false;root.hidden=false;modeLabel.textContent='Unavailable';input.disabled=true;sendButton.disabled=true;
      errorBox.textContent='Soma Guide could not connect. Please retry in a moment.'+(error.requestId?' Reference: '+error.requestId:'');errorBox.hidden=false;notice.textContent='';root.querySelector('.soma-guide-retry').hidden=false;
      document.body.classList.add('soma-guide-ready');color();
    } finally {activating=false;if(root)root.querySelector('.soma-guide-retry').disabled=false;var retry=activationQueued;activationQueued=false;if(retry&&!connected&&window.SomaSiteSettings?.assistantEnabled!==false&&(!window.SomaAuth||document.body.classList.contains('soma-authenticated')))activate();}
  }
  function sync() {
    color();
    var signedIn = document.body.classList.contains("soma-authenticated");
    if (signedIn === wasSignedIn) return;
    wasSignedIn = signedIn;
    if (signedIn) activate(); else deactivate();
  }
  window.addEventListener('soma:guide-request',function(event){if(!active||!input)return;open(true);input.value=String(event.detail?.question||'').slice(0,500);input.focus();});
  if (location.protocol === "file:") return;
  window.addEventListener('soma:floating-open', function (event) {
    if (event.detail?.panel !== 'guide' && panel && !panel.hidden) open(false, false);
  });
  window.addEventListener('soma:site-settings',function(){
    if(window.SomaSiteSettings?.assistantEnabled===false){deactivate();wasSignedIn=false;}
    else if(window.SomaAuth){sync();if(wasSignedIn&&!connected)activate();}else activate();
  });
  window.addEventListener('online',function(){if(!connected&&(!window.SomaAuth||document.body.classList.contains('soma-authenticated')))activate();});
  if (window.MutationObserver) {
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    new MutationObserver(color).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  }
  window.addEventListener("storage", function (event) { if (event.key === "somaAuthToken" && !event.newValue) deactivate(); });
  if (window.SomaAuth) sync(); else activate();
  try { if (location.hash) reveal(decodeURIComponent(location.hash.slice(1))); } catch (_) { /* Ignore malformed URL fragments. */ }
}());
