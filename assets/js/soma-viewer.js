/* <soma-viewer>: a lightweight, reusable 3D model viewer for Soma, built on <model-viewer>.
   Usage:
     <soma-viewer src="assets/3dmodels/Amoeba.glb" title="Amoeba" alt="3D model of an amoeba">
       <soma-note position="x y z" normal="x y z" title="Nucleus">Text shown in the tooltip.</soma-note>
       <soma-note surface="3 0 112365 112366 112394 -95.277 124.000 -27.723" title="Drum">Code copied from the model-viewer editor's "data-surface".
                                                              These notes stay attached to the surface while the model animates.</soma-note>
       <soma-note at="0.5 0.9 1" normal="0 0 1" title="Shoulder">Placed as a fraction (0 to 1) of the model's width, height and depth,
                                                                  so it stays put if you rescale the model.</soma-note>
     </soma-viewer>
   Optional attributes: poster (preview image), autoload (load when scrolled into view), camera-orbit, exposure,
   shadow-intensity, environment-image, ar="false" (hide the AR button), auto-rotate="false",
   vr="false", note-occlusion="off" (keeps note markers clickable from any angle: use it for transparent or glass models), animation-name="Walk", ios-src="model.usdz" (iPhone AR file), ar-modes, ar-scale, ar-placement,
   idle-timeout="180" (seconds of no interaction before the viewer returns to its preview; 0 turns it off).
   Nothing heavy loads (not the viewer library, not the model) until the visitor taps "View in 3D". */
(function () {
  "use strict";

  var script = document.currentScript;
  var BASE = script && script.src ? script.src.replace(/[^\/]*$/, "") : "assets/js/";
  var LIB_URL = BASE + "model-viewer.min.js";
  var DRACO_URL = BASE + "draco/";
  var VR_URL = BASE + "soma-vr.js";
  var MESHOPT_URL = BASE + "meshopt_decoder.js";
  var BASIS_URL = BASE + "basis/";   // KTX2 texture transcoder (basis_transcoder.js + .wasm)
  var IDLE_DEFAULT = 180;   // seconds
  var libPromise = null;

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var conn = navigator.connection;
  var lowData = !!(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "")));

  // Teaches the viewer to read Draco and Meshopt compressed models and KTX2 textures (it picks the right one from the file itself).
  // The Meshopt decoder is only switched on if its file is really there, so a missing file can never break Draco models.
  // Runs the Meshopt decoder script once, before model-viewer is told about it. If the file is missing, broken or
  // too slow, Meshopt simply stays off and Draco / plain models keep working exactly as before.
  function checkDecoderScript(url) {
    return new Promise(function (resolve) {
      var done = false, tag = document.createElement("script");
      var finish = function (ok) { if (!done) { done = true; window.clearTimeout(timer); resolve(ok); } };
      var timer = window.setTimeout(function () { finish(false); }, 8000);
      tag.async = true;
      tag.src = url;
      tag.onerror = function () { finish(false); };
      tag.onload = function () {
        var d = window.MeshoptDecoder;
        if (!d || d.supported === false) { finish(false); return; }
        Promise.resolve(d.ready).then(function () { finish(true); }, function () { finish(false); });
      };
      document.head.appendChild(tag);
    });
  }

  function configure(m) {
    var el = m && m.ModelViewerElement;
    if (!el) return;
    el.dracoDecoderLocation = DRACO_URL;
    // Bundled decoder files are published with the viewer; avoid serial HEAD probes.
    el.ktx2TranscoderLocation = BASIS_URL;
    return checkDecoderScript(MESHOPT_URL).then(function (ok) {
      if (ok) el.meshoptDecoderLocation = MESHOPT_URL;
    });
  }

  function loadLib() {
    if (!libPromise) {
      libPromise = import(LIB_URL).then(configure).then(function () { return customElements.whenDefined("model-viewer"); });
    }
    return libPromise;
  }

  var I = {
    play:  '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" stroke="none"/>',
    pin:   '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
    ar:    '<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>',
    full:  '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    exit:  '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    vr:    '<path d="M3 8h18a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-5l-2-3h-4l-2 3H3a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/>',
    help:  '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1 1-1.1 1.8"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    draw:'<path d="m4 16 11-11 4 4L8 20l-5 1zM13 7l4 4M4 16l4 4"/>',
    inspect:'<path d="M12 3 3 8v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8"/><path d="m7 5 10 13"/>',
    anim:  '<path d="M2 12c2.2-6.5 4.2-6.5 6.4 0s4.2 6.5 6.4 0 4.2-6.5 7.2 0"/>'
  };
  function icon(name, filled) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[name] + "</svg>";
  }

  var CSS = [
    "soma-viewer{position:relative;display:block;width:100%;aspect-ratio:16/9;min-height:260px;overflow:hidden;border-radius:inherit;color:#fff;",
    "background:radial-gradient(120% 90% at 30% 15%,#17386b 0%,#0c1a3a 55%,#070e22 100%);font-family:system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-tap-highlight-color:transparent}",
    ".responsive-iframe-container>soma-viewer{position:absolute;inset:0;aspect-ratio:auto;min-height:0}",
    "soma-viewer.sv-expanded{position:fixed!important;inset:0!important;z-index:3000;border-radius:0}",
    "soma-viewer model-viewer{position:absolute;inset:0;width:100%;height:100%;background:transparent;--poster-color:transparent;--progress-bar-color:transparent;outline:none}",
    ".sv-start{position:absolute;inset:0;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;border:0;",
    "background:center/cover no-repeat;color:#fff;cursor:pointer;text-align:center;font:inherit}",
    ".sv-poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;pointer-events:none;z-index:0}",
    ".sv-start:has(.sv-poster){background:linear-gradient(transparent,rgba(7,14,34,.3))}",
    ".sv-start>span,.sv-start>strong,.sv-start>small{position:relative;z-index:1;text-shadow:0 2px 5px #070e22}",
    ".sv-start:focus-visible{outline:3px solid #1caad9;outline-offset:-6px}",
    ".sv-play{width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.16);",
    "border:1px solid rgba(255,255,255,.35);backdrop-filter:blur(8px);transition:transform .2s ease,background .2s ease}",
    ".sv-inspect{position:absolute;right:12px;bottom:62px;z-index:12;width:min(300px,calc(100% - 24px));max-height:calc(100% - 84px);overflow:auto;overscroll-behavior:contain;padding:14px;border:1px solid var(--soma-border,#64748b80);border-radius:14px;background:var(--card-bg,#121c27);color:var(--text-color,#f3f7fb);box-shadow:0 12px 40px #0004;font-size:13px;line-height:1.5;box-sizing:border-box}",
    ".sv-drawing-canvas{position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none}.sv-drawing-active{cursor:crosshair}.sv-drawing-controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin-top:10px}.sv-drawing-controls label{margin:0;min-width:0}.sv-drawing-controls>button:first-child,.sv-drawing-controls>button:last-child{grid-column:1/-1}.sv-drawing-controls input{width:100%;min-height:36px}",
    ".sv-inspect button{background:color-mix(in srgb,var(--soma-account-accent,var(--primary,#4361ee)) 38%,#101827);color:#fff;border-color:color-mix(in srgb,var(--soma-account-accent,var(--primary,#4361ee)) 45%,#64748b)}.sv-inspect button:hover{filter:brightness(1.15)}.sv-inspect button:disabled{opacity:.55;cursor:default}.sv-inspect select{background:var(--card-bg,#121c27);color:var(--text-color,#f3f7fb)}",
    "soma-viewer .sv-inspect :is(button,select){background:color-mix(in srgb,var(--soma-account-accent,var(--primary,#4361ee)) 35%,#172333)!important;color:#f8fafc!important;-webkit-text-fill-color:#f8fafc!important;border:1px solid #64748b80;box-sizing:border-box;min-height:40px;line-height:1.4}body soma-viewer .sv-inspect select{appearance:none!important;padding:8px 30px 8px 10px!important;background-image:linear-gradient(45deg,transparent 50%,#f8fafc 50%),linear-gradient(135deg,#f8fafc 50%,transparent 50%)!important;background-position:calc(100% - 15px) 50%,calc(100% - 10px) 50%!important;background-size:5px 5px!important;background-repeat:no-repeat!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color-scheme:dark}soma-viewer .sv-inspect select option{background:#172333;color:#f8fafc}",
    ".sv-drawing-controls{align-items:end}.sv-drawing-controls>button:nth-child(2){grid-column:1/-1}.sv-drawing-controls button{align-self:end}.sv-draw-panel>button{margin-top:8px}.sv-inspect .sv-drawing-controls label{margin:0}.sv-inspect button:disabled{opacity:.7}",
    ".sv-plane-depth-guide{font-size:12px}.sv-plane-depth-guide[hidden]{display:none}.sv-depth-diagram{height:42px;position:relative;margin:10px 6px 4px;border-bottom:1px solid #64748b}.sv-depth-model{position:absolute;inset:4px 27%;display:grid;place-items:center;background:#64748b26;border:1px solid #64748b80;border-radius:6px}.sv-depth-marker{position:absolute;top:0;bottom:0;width:3px;background:#0891b2;box-shadow:0 0 0 1px #fff8;border-radius:2px;transform:translateX(-50%)}.sv-depth-legend{display:flex;justify-content:space-between;gap:8px;font-size:10px}.sv-depth-presets{display:flex;gap:6px;margin-top:10px}.sv-depth-presets button{flex:1;min-width:0}",
    ".sv-eraser-cursor{position:absolute;z-index:4;border:1.5px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #111827,0 0 3px #111827;pointer-events:none;transform:translate(-50%,-50%)}.sv-eraser-cursor[hidden]{display:none}",
    ".sv-inspect[hidden]{display:none}.sv-inspect-header{display:flex;align-items:center;justify-content:space-between;gap:10px}.sv-inspect h3{font-size:15px;margin:0;color:inherit}.sv-inspect p{font-size:12px;color:inherit;margin:10px 0;opacity:.85}",
    ".sv-inspect label{display:block;margin:10px 0 4px;color:inherit}.sv-inspect select{width:100%;min-height:36px;border:1px solid var(--soma-border,#64748b80);border-radius:8px;padding:6px;background:var(--input-bg,#1a2a35);color:inherit;font:inherit}.sv-inspect input{width:100%;accent-color:var(--primary,#709cff)}",
    ".sv-inspect button{min-height:36px;border:1px solid var(--soma-border,#64748b80);border-radius:8px;padding:5px 10px;background:var(--input-bg,#1a2a35);color:inherit;font:inherit;cursor:pointer}.sv-inspect :focus-visible{outline:2px solid var(--primary,#709cff);outline-offset:2px}",
    ".sv-start:hover .sv-play,.sv-start:focus-visible .sv-play{transform:scale(1.08);background:rgba(28,170,217,.55)}",
    ".sv-start strong{font-size:1.05rem}.sv-start small{opacity:.75;font-size:.8rem}",
    ".sv-title{position:absolute;top:10px;left:10px;padding:3px 10px;border-radius:999px;background:rgba(0,0,0,.45);font-size:12px;font-weight:600;pointer-events:none}",
    ".sv-hint{position:absolute;left:12px;bottom:14px;font-size:12px;opacity:.8;pointer-events:none;transition:opacity .6s ease;text-shadow:0 1px 3px rgba(0,0,0,.6)}",
    ".sv-hint.sv-gone{opacity:0}",
    ".sv-progress{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.12);transition:opacity .4s ease}",
    ".sv-progress i{display:block;height:100%;width:0;background:#1caad9;transition:width .15s linear}",
    ".sv-progress.sv-done{opacity:0}",
    "soma-viewer{container-type:inline-size}.sv-tools-toggle{display:none!important;position:absolute;bottom:10px;right:10px;z-index:6}@container(max-width:600px){soma-viewer>.sv-tools-toggle{display:inline-flex!important}soma-viewer>.sv-tools{display:none;bottom:54px;max-width:min(250px,calc(100% - 20px));padding:8px;border-radius:14px;background:#142131;border:1px solid #64748b80}soma-viewer.sv-tools-open>.sv-tools{display:flex}soma-viewer>.sv-inspect{bottom:108px}}",
    ".sv-tools{position:absolute;right:10px;bottom:10px;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;max-width:calc(100% - 20px);z-index:5}",
    ".sv-btn{width:36px;height:36px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;color:#fff;cursor:pointer;",
    "background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.24);backdrop-filter:blur(8px);transition:background .2s ease}",
    ".sv-btn:hover,.sv-btn:focus-visible{background:rgba(255,255,255,.28);outline:none}",
    ".sv-btn[aria-pressed='true']{background:#1caad9;border-color:transparent}",
    ".sv-btn[hidden]{display:none}",
    ".sv-close{position:absolute;top:10px;right:10px;z-index:6}",
    ".sv-error{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;background:rgba(7,14,34,.85)}",
    ".sv-error button{padding:6px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;cursor:pointer}",
    ".sv-hot{position:relative;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.96);color:#1b1f2a;cursor:pointer;",
    "box-shadow:0 0 0 3px rgba(255,255,255,.35),0 4px 12px rgba(0,0,0,.35);transition:opacity .25s,transform .2s,background .2s,color .2s}",
    ".sv-hot:hover,.sv-hot:focus-visible{transform:scale(1.15);outline:none}",
    ".sv-hot.sv-on{background:#1caad9;color:#fff;transform:scale(1.15)}",
    ".sv-hot:not([data-visible]){opacity:.72;pointer-events:auto}",
    ".sv-hot:not([data-visible]):is(:hover,:focus-visible,.sv-on){opacity:1}",
    ".sv-num{display:block;font:700 13px/28px system-ui,sans-serif;pointer-events:none}",
    "soma-viewer.sv-notes-off .sv-hot{display:none}",
    ".sv-tip{--ax:50%;position:absolute;left:50%;bottom:calc(100% + 12px);transform:translateX(-50%) translateY(4px);display:block;width:max-content;max-width:230px;",
    "padding:10px 12px;border-radius:10px;background:rgba(15,18,32,.95);border:1px solid rgba(255,255,255,.14);box-shadow:0 8px 24px rgba(0,0,0,.4);",
    "color:#fff;text-align:left;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .2s,transform .2s,visibility .2s;z-index:10}",
    ".sv-tip::after{content:'';position:absolute;left:var(--ax);top:100%;width:10px;height:10px;background:rgba(15,18,32,.95);",
    "border-right:1px solid rgba(255,255,255,.14);border-bottom:1px solid rgba(255,255,255,.14);transform:translate(-50%,-50%) rotate(45deg)}",
    ".sv-hot.sv-below .sv-tip{bottom:auto;top:calc(100% + 12px)}",
    ".sv-hot.sv-below .sv-tip::after{top:0;border:0;border-left:1px solid rgba(255,255,255,.14);border-top:1px solid rgba(255,255,255,.14)}",
    ".sv-hot.sv-on .sv-tip{opacity:1;visibility:visible;transform:translateX(0) translateY(0)}",
    ".sv-tip strong{display:block;font-size:14px;color:#1caad9}",
    ".sv-tip span{display:block;margin-top:4px;font-size:12.5px;line-height:1.4;color:rgba(255,255,255,.9)}",
    ".sv-help{position:absolute;right:10px;bottom:56px;width:min(340px,calc(100% - 20px));max-height:calc(100% - 70px);overflow:auto;padding:12px 14px;",
    "border-radius:14px;background:rgba(15,18,32,.95);border:1px solid rgba(255,255,255,.16);box-shadow:0 10px 30px rgba(0,0,0,.45);z-index:8;font-size:13px}",
    ".sv-help-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}",
    ".sv-help-head strong{font-size:14px;color:#1caad9}",
    ".sv-help .sv-btn{width:28px;height:28px}",
    ".sv-help-row{display:flex;gap:10px;align-items:flex-start;margin:8px 0;line-height:1.35}",
    ".sv-help-ico{flex:0 0 28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(255,255,255,.14)}",
    ".sv-help-row b{display:block}.sv-help-row span span{opacity:.85}",
    ".sv-help-foot{margin:8px 0 0;padding-top:8px;border-top:1px solid rgba(255,255,255,.14);opacity:.85}",
    ".sv-toast{position:absolute;left:50%;bottom:56px;transform:translateX(-50%);max-width:90%;padding:8px 14px;border-radius:999px;background:rgba(15,18,32,.95);",
    "border:1px solid rgba(255,255,255,.16);font-size:13px;z-index:9;text-align:center}",
    "@media (max-width:575.98px){.sv-btn{width:34px;height:34px}.sv-tip{max-width:190px}.sv-hint{display:none}}",
    "@media (prefers-reduced-motion:reduce){.sv-hot,.sv-tip,.sv-progress,.sv-hint{transition:none}}"
  ].join("");

  // model-viewer wants units on positions ("0.4m"), so add metres where the number has none.
  function meters(text) {
    return String(text || "").trim().split(/\s+/).map(function (t) { return /[a-z]+$/i.test(t) ? t : t + "m"; }).join(" ");
  }
  function nums(text) { return String(text || "").trim().split(/\s+/).map(parseFloat); }
  function orbitFor(normal) {
    var n = nums(normal), l = Math.hypot(n[0], n[1], n[2]) || 1;
    var theta = Math.atan2(n[0] / l, n[2] / l) * 180 / Math.PI;
    var phi = Math.acos(Math.max(-1, Math.min(1, n[1] / l))) * 180 / Math.PI;
    return theta.toFixed(1) + "deg " + Math.min(105, Math.max(60, phi)).toFixed(1) + "deg 60%";
  }

  class SomaViewer extends HTMLElement {
    connectedCallback() {
      if (this._init) return;
      this._init = true;
      if (!document.getElementById("somaViewerStyle")) {
        var st = document.createElement("style");
        st.id = "somaViewerStyle";
        st.textContent = CSS;
        document.head.appendChild(st);
      }
      var authoredNotes = Array.from(this.querySelectorAll("soma-note"));
      this.authorNotes = authoredNotes.length ? authoredNotes : (this.authorNotes || []);
      this.authorNotes.forEach(function(note){note.authorViewer=this;},this);
      this._notes = this.authorNotes.map(function (n) {
        return { position: n.getAttribute("position"), normal: n.getAttribute("normal") || "0 0 1", title: n.getAttribute("title") || "",
                 text: (n.textContent || "").trim(), orbit: n.getAttribute("orbit"), target: n.getAttribute("target"),
                 at: n.getAttribute("at") ? nums(n.getAttribute("at")) : null, surface: n.getAttribute("surface") };
      });
      this._name = this.getAttribute("title") || "3D model";
      this._buildStart();
      var act = this._bump.bind(this);
      ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"].forEach(function (name) {
        this.addEventListener(name, act, { passive: true });
      }, this);
      if (this.hasAttribute("autoload") && "IntersectionObserver" in window && !lowData) {
        this._io = new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) { this._io.disconnect(); this._activate(); }
        }.bind(this), { rootMargin: "200px" });
        this._io.observe(this);
      }
    }

    refreshAuthoredPreview() {
      var replacement = this.cloneNode(false);
      this.authorNotes.forEach(function(note){replacement.appendChild(note.cloneNode(true));});
      this.replaceWith(replacement);
    }

    disconnectedCallback() {
      if (this._io) this._io.disconnect();
      this._release();
      this._init = false;
    }

    _buildStart() {
      this.textContent = "";
      this.setAttribute("role", "region");
      this.setAttribute("aria-label", this._name + " 3D viewer");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "sv-start";
      var poster = this.getAttribute("poster");
      b.innerHTML = '<span class="sv-play">' + icon("play") + '</span><strong>View in 3D</strong><small></small>';
      b.querySelector('small').textContent = this._name + ' · interactive model';
      if (poster) {
        var image = document.createElement('img');
        image.className = 'sv-poster'; image.src = poster; image.alt = '';
        image.loading = 'lazy'; image.decoding = 'async';
        image.addEventListener('error', function () { image.remove(); }, { once: true });
        b.prepend(image);
      }
      var warm = function () { loadLib().catch(function () {}); };
      b.addEventListener("pointerenter", warm, { once: true });
      b.addEventListener("focus", warm, { once: true });
      b.addEventListener("touchstart", warm, { once: true, passive: true });
      b.addEventListener("click", this._activate.bind(this));
      this.appendChild(b);
      this._start = b;
      if (!lowData) {
        var warm = function () { SomaViewer.loadLib().catch(function () { libPromise = null; }); };
        b.addEventListener("pointerenter", warm, {once:true});
        b.addEventListener("focus", warm, {once:true});
      }
    }

    _activate() {
      if (this._mv || this._busy) return;
      var other = SomaViewer.active;
      if (other && other !== this) other._release();   // one live 3D scene at a time keeps phones smooth
      SomaViewer.active = this;
      this._busy = true;
      this._start.disabled = true;
      this._start.querySelector("strong").textContent = "Loading…";
      var self = this, tok = this._tok = (this._tok || 0) + 1;   // lets a close tap cancel a load that is still in flight
      var cancel=document.createElement("button");cancel.type="button";cancel.className="sv-btn sv-close";cancel.textContent="Cancel";cancel.setAttribute("aria-label","Cancel model loading");cancel.addEventListener("click",function(){self._release();self._start?.focus();});this._loadCancel=cancel;this.appendChild(cancel);
      this._loadTimer = window.setTimeout(function () { if (self._tok === tok && self._busy) self._fail(); }, 60000);
      this._slowTimer = window.setTimeout(function () {
        if (self._tok === tok && self._busy && self._start) self._start.querySelector("strong").textContent = "Still loading... slower connections may take longer";
      }, 12000);
      SomaViewer.loadLib().then(function () { if (self._tok === tok && self._busy) self._mount(); })
                          .catch(function () { if (self._tok === tok) self._fail(); });
    }

    _attr(name, fallback) { return this.getAttribute(name) || fallback; }

    _mount() {
      var self = this, mv = document.createElement("model-viewer");
      this._mv = mv;
      mv.setAttribute("src", this.getAttribute("src"));
      mv.setAttribute("alt", this.getAttribute("alt") || this._name + " 3D model");
      mv.setAttribute("camera-controls", "");
      mv.setAttribute("touch-action", "pan-y");
      mv.setAttribute("interaction-prompt", "none");
      mv.setAttribute("environment-image", this._attr("environment-image", "neutral"));
      mv.setAttribute("tone-mapping", "neutral");
      mv.setAttribute("exposure", this._attr("exposure", "1.05"));
      mv.setAttribute("shadow-intensity", this._attr("shadow-intensity", lowData ? "0" : "0.8"));
      mv.setAttribute("interpolation-decay", "120");
      mv.setAttribute("loading", "eager");
      mv.setAttribute("reveal", "auto");
      if (this.getAttribute("camera-target")) mv.setAttribute("camera-target", this.getAttribute("camera-target"));
      if (this.getAttribute("camera-orbit")) mv.setAttribute("camera-orbit", this.getAttribute("camera-orbit"));
      if (this.getAttribute("ar") !== "false") {
        // Default skips Google's Scene Viewer, which re-downloads the file and may not read Meshopt or KTX2.
        // Android Chrome uses WebXR (the model already in the page); iPhone uses Quick Look with ios-src.
        mv.setAttribute("ar", "");
        mv.setAttribute("ar-modes", this.getAttribute("ar-modes") || "webxr quick-look");
        ["ios-src", "ar-scale", "ar-placement"].forEach(function (a) {
          if (self.getAttribute(a)) mv.setAttribute(a, self.getAttribute(a));
        });
      }
      this._spin = this.getAttribute("auto-rotate") !== "false" && !reduceMotion && !lowData;
      if (this._spin) { mv.setAttribute("auto-rotate", ""); mv.setAttribute("auto-rotate-delay", "1500"); mv.setAttribute("rotation-per-second", "18deg"); }

      this._notes.forEach(function (note, i) {
        if (!note.position && !note.at && !note.surface) return;
        var h = document.createElement("button");
        h.type = "button";
        h.className = "sv-hot";
        h.slot = "hotspot-" + (i + 1);
        if (note.surface) {
          h.setAttribute("data-surface", note.surface);   // from the editor: stays attached to the surface while the model animates
        } else {
          h.setAttribute("data-position", meters(note.position || "0 0 0"));   // "at" notes are moved into place once the model has loaded
          h.setAttribute("data-normal", meters(note.normal));
        }
        if (self.getAttribute("note-occlusion") === "off") h.setAttribute("data-visible", "");   // always visible and clickable, even behind glass
        else h.setAttribute("data-visibility-attribute", "visible");
        h.setAttribute("aria-label", "Note " + (i + 1) + ": " + note.title);
        h.innerHTML = '<span class="sv-num">' + (i + 1) + '</span><span class="sv-tip" role="tooltip"><strong></strong><span></span></span>';
        h.querySelector("strong").textContent = note.title;
        h.querySelector(".sv-tip span").textContent = note.text;
        h._note = note;
        h.addEventListener("click", function () { self._toggleNote(h); });
        mv.appendChild(h);
      });

      mv.addEventListener("progress", function (e) {
        var p = Math.round(((e.detail && e.detail.totalProgress) || 0) * 100);
        if (self._mv !== mv) return;
        p=Math.max(0,Math.min(100,p));if(self._progress)self._progress.setAttribute("aria-valuenow",String(p));
        if (self._bar) self._bar.style.width = p + "%";
        if (self._start) self._start.querySelector("strong").textContent = p < 100 ? "Loading... " + p + "%" : "Preparing 3D view...";
      });
      mv.addEventListener("load", function () { if (self._mv === mv) self._ready(); }, { once: true });
      mv.addEventListener("error", function () { if (self._mv === mv) self._fail(); }, { once: true });
      mv.addEventListener("camera-change", function (e) {
        if (e.detail && e.detail.source === "user-interaction") { self._bump(); if (self._hint) self._hint.classList.add("sv-gone"); }
        if (self._cur) self._place(self._cur);
      });
      var down = [0, 0];
      mv.addEventListener("pointerdown", function (e) { down = [e.clientX, e.clientY]; });
      mv.addEventListener("click", function (e) {
        if (!self._cur || (e.target.closest && e.target.closest(".sv-hot"))) return;
        if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
        self._closeNote(true);
      });

      this.appendChild(mv);
      this._progress = document.createElement("div");
      this._progress.className = "sv-progress";this._progress.setAttribute("role","progressbar");this._progress.setAttribute("aria-label","Model loading progress");this._progress.setAttribute("aria-valuemin","0");this._progress.setAttribute("aria-valuemax","100");
      this._progress.innerHTML = "<i></i>";
      this._bar = this._progress.firstChild;
      this.appendChild(this._progress);

      // Close (X): back to the preview with the play button, which frees the 3D scene and its GPU memory.
      var x = document.createElement("button");
      x.type = "button";
      x.className = "sv-btn sv-close";
      x.setAttribute("data-k", "close");
      x.title = "Close 3D view";
      x.setAttribute("aria-label", "Close 3D view");
      x.innerHTML = icon("close");
      x.addEventListener("click", function () {
        self._release();
        if (self._start) self._start.focus();
      });
      this.appendChild(x);
    }

    _clearLoadTimers() {
      window.clearTimeout(this._loadTimer); window.clearTimeout(this._slowTimer);
    }

    _ready() {
      if(this._loadCancel){this._loadCancel.remove();this._loadCancel=null;}
      this._clearLoadTimers();
      var self = this;
      this._busy = false;
      this._placeNotes();
      if (this._start) { this._start.remove(); this._start = null; }
      if(this._loadCancel){this._loadCancel.remove();this._loadCancel=null;}
      if (this._progress) this._progress.classList.add("sv-done");

      var t = document.createElement("span");
      t.className = "sv-title";
      t.textContent = this._name;
      this._hint = document.createElement("span");
      this._hint.className = "sv-hint";
      this._hint.textContent = "Cancel stops an in-progress load and returns to preview. If loading fails, use Try again or Return to preview. Use Present beside a subject topic for classroom teaching; Escape exits presentation. Drag to rotate · scroll or pinch to zoom" + (this._notes.length ? " · tap the numbers" : "");
      var tools = document.createElement("div");
      tools.className = "sv-tools";
      var mk = function (name, label, onclick, pressed, key) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "sv-btn";
        if (key) b.setAttribute("data-k", key);
        b.title = label;
        b.setAttribute("aria-label", label);
        b.innerHTML = icon(name);
        if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed));
        b.addEventListener("click", onclick);
        tools.appendChild(b);
        return b;
      };
      this._spinBtn = mk("pause", "Auto-rotate", function () {
        if(!self._mv.autoRotate && self.getAttribute("camera-target")){self._closeNote(false);self._mv.cameraTarget=self.getAttribute("camera-target");}
        self._mv.autoRotate = !self._mv.autoRotate;
        self._spin = self._mv.autoRotate;
        self._syncSpin();
      }, this._spin, "spin");
      this._syncSpin();
      this._inspectBtn = mk("inspect", "Inspect model", function () { self._toggleInspection(); }, undefined, "inspect");
      this._inspectBtn.setAttribute("aria-expanded", "false");
      this._inspectBtn.setAttribute("aria-haspopup", "dialog");
      this._drawBtn = mk("draw", "Draw on model view", function () { self._toggleDrawing(); }, undefined, "draw");
      this._drawBtn.setAttribute("aria-expanded", "false");
      this._drawBtn.setAttribute("aria-haspopup", "dialog");
      var clips = this._mv.availableAnimations || [];
      if (clips.length > 1) {
        console.warn("[soma-viewer] \"" + this._name + "\" has " + clips.length + " animation clips (" + clips.join(", ") +
          "). The viewer plays one clip at a time, so merge them into one clip with the merge-animations tool, or set animation-name.");
      }
      if (clips.length) {                                   // models with built-in animation get a play/pause button
        var clip = this.getAttribute("animation-name");
        if (!clip || clips.indexOf(clip) < 0) clip = clips[0];
        this._mv.animationName = clip;
        var autoplay = !reduceMotion && !lowData;
        if (autoplay) this._mv.play({ repetitions: Infinity });
        this._animBtn = mk("anim", "Play or pause the animation", function () {
          if (self._mv.paused) self._mv.play({ repetitions: Infinity }); else self._mv.pause();
          self._animBtn.setAttribute("aria-pressed", String(!self._mv.paused));
        }, autoplay, "anim");
      }
      if (this._notes.length) {
        mk("pin", "Show or hide notes", function (e) {
          var off = self.classList.toggle("sv-notes-off");
          e.currentTarget.setAttribute("aria-pressed", String(!off));
          self._closeNote(false);
        }, true, "notes");
      }
      mk("reset", "Reset view", function () { self._reset(); }, undefined, "reset");
      var arBtn = mk("ar", "View in your space (AR)", function () { if (self._mv.activateAR) self._mv.activateAR(); }, undefined, "ar");
      arBtn.hidden = !self._mv.canActivateAR;
      this._vrBtn = mk("vr", "Enter VR (headset)", function () { self._vr(); }, undefined, "vr");
      this._vrBtn.hidden = true;
      if (this.getAttribute("vr") !== "false" && navigator.xr && navigator.xr.isSessionSupported) {
        navigator.xr.isSessionSupported("immersive-vr").then(function (ok) { if (ok && self._vrBtn) self._vrBtn.hidden = false; }).catch(function () {});
        var warmVR = function () { SomaViewer.loadVR().catch(function () {}); };
        this._vrBtn.addEventListener("pointerenter", warmVR, { once: true });
        this._vrBtn.addEventListener("focus", warmVR, { once: true });
        this._vrBtn.addEventListener("touchstart", warmVR, { once: true, passive: true });
      }
      this._fsBtn = mk("full", "Full screen", function () { self._fullscreen(); }, false, "full");
      this._helpBtn = mk("help", "Help: what do the buttons do?", function () { self._toggleHelp(); }, false, "help");
      this.appendChild(t);
      this.appendChild(this._hint);
      var drawer = document.createElement("button");
      drawer.type = "button"; drawer.className = "sv-btn sv-tools-toggle";
      drawer.innerHTML = icon("inspect"); drawer.setAttribute("aria-label", "Viewer tools"); drawer.setAttribute("aria-expanded", "false");
      drawer.addEventListener("click", function () {
        var open = self.classList.toggle("sv-tools-open");
        drawer.setAttribute("aria-expanded", String(open));
      });
      this.appendChild(tools); this.appendChild(drawer);

      this._onKey = function (e) { if (e.key === "Escape") { if (self._drawing?.drawing) { self._drawing.pause(); e.preventDefault(); } else if (self._drawPanel&&!self._drawPanel.hidden) { self._closeDrawing(); e.preventDefault(); } else if (self._inspectPanel&&!self._inspectPanel.hidden) { self._closeInspection(); e.preventDefault(); } else if (self._help) self._toggleHelp(); else if (self._cur) self._closeNote(true); else if (self.classList.contains("sv-expanded")) self._fullscreen(); } };
      document.addEventListener("keydown", this._onKey);
      this._onFs = function () { self._syncFs(); };
      document.addEventListener("fullscreenchange", this._onFs);
      this._startIdle();
      this.dispatchEvent(new CustomEvent("sv-ready", { bubbles: true }));
    }

    _closeDrawing() {
      this._drawing?.pause();
      if (this._drawPanel) this._drawPanel.hidden = true;
      this._drawBtn?.setAttribute("aria-expanded", "false");
    }

    async _toggleDrawing() {
      if (this._drawPanel) {
        if (!this._drawPanel.hidden) { this._closeDrawing(); return; }
        this._drawPanel.hidden = false;
        this._drawBtn.setAttribute("aria-expanded", "true");
        this._drawPanel.querySelector("button").focus({preventScroll:true}); return;
      }
      if (this._drawLoading) return;
      this._drawLoading = true;
      var viewer = this._mv, token = this._tok, button = this._drawBtn, self = this;
      button.disabled = true;
      try {
        var module = await import(BASE + "soma-drawing.mjs?v=6");
        if (token !== this._tok || viewer !== this._mv) return;
        this._closeInspection();
        var panel = document.createElement("div"), title = document.createElement("h3"), close = document.createElement("button");
        panel.className = "sv-inspect sv-draw-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Draw on model view");
        title.textContent = "Draw on model view"; close.type = "button"; close.textContent = "Close";
        close.addEventListener("click", function () { self._closeDrawing(); button.focus({preventScroll:true}); });
        panel.append(title, close);
        this._drawing = module.createDrawing({host:this,viewer:viewer,panel:panel,
          notify:function (text) { self._toast(text); },
          syncPlayback:function (drawing) {
            self._spinBtn.disabled = drawing;
            button.setAttribute("aria-pressed", String(drawing));
            if (drawing) { panel.hidden = true; button.setAttribute("aria-expanded", "false"); }
            if (self._hint) {
              if (!self._drawHint) self._drawHint = self._hint.textContent;
              self._hint.textContent = drawing ? "Drawing · open Draw to change tools · Escape to rotate" : self._drawHint;
            }
            if (self._animBtn) self._animBtn.disabled = drawing;
            self._syncSpin();
            if (self._animBtn) self._animBtn.setAttribute("aria-pressed", String(!viewer.paused));
          }});
        this._drawPanel = panel; this.appendChild(panel); button.setAttribute("aria-expanded", "true");
        panel.querySelector("button").focus({preventScroll:true});
      } catch (error) {
        if (viewer === this._mv) this._toast(error.message || "Drawing tools are unavailable.");
      } finally { button.disabled = false; this._drawLoading = false; }
    }

    _closeInspection() {
      if (this._inspectPanel) this._inspectPanel.hidden = true;
      if (this._inspectBtn) { this._inspectBtn.setAttribute("aria-expanded", "false"); this._inspectBtn.focus({preventScroll:true}); }
    }

    async _toggleInspection() {
      this._closeDrawing();
      if (this._inspectPanel) {
        this._inspectPanel.hidden = !this._inspectPanel.hidden;
        this._inspectBtn.setAttribute("aria-expanded", String(!this._inspectPanel.hidden));
        if (!this._inspectPanel.hidden) this._inspectPanel.querySelector("button").focus({preventScroll:true});
        return;
      }
      if (this._inspectLoading) return;
      this._inspectLoading = true;
      var token = this._tok, viewer = this._mv, button = this._inspectBtn, self = this;
      button.disabled = true;
      try {
        var module = await import(BASE + "soma-inspection.mjs");
        if (token !== this._tok || viewer !== this._mv) return;
        this._inspection = module.createInspection(viewer);
        var panel = document.createElement("div"), header = document.createElement("div");
        panel.className = "sv-inspect"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Inspect model");
        header.className = "sv-inspect-header";
        var title = document.createElement("h3"); title.textContent = "Inspect model";
        var close = document.createElement("button"); close.type = "button"; close.textContent = "×"; close.setAttribute("aria-label", "Close inspection tools");
        close.addEventListener("click", function () { self._closeInspection(); });
        header.append(title, close); panel.appendChild(header);
        function select(label, options) {
          var wrapper = document.createElement("label"), control = document.createElement("select");
          wrapper.textContent = label;
          options.forEach(function (pair) { var option = document.createElement("option"); option.value = pair.value; option.textContent = pair.label; control.appendChild(option); });
          wrapper.appendChild(control); panel.appendChild(wrapper); return control;
        }
        var surfaces = select("Apply to", [{value:"all",label:"All surfaces"}].concat(this._inspection.surfaces));
        var mode = select("View", [{value:"normal",label:"Original materials"},{value:"wireframe",label:"Wireframe"},{value:"xray",label:"X-ray"}]);
        var wrapper = document.createElement("label"), slider = document.createElement("input"), amount = document.createElement("span");
        wrapper.append("Transparency · ", amount); amount.textContent = "0%";
        slider.type = "range"; slider.min = "0"; slider.max = "95"; slider.step = "5"; slider.value = "0";
        slider.setAttribute("aria-label", "Transparency"); wrapper.appendChild(slider); panel.appendChild(wrapper);
        function apply() {
          amount.textContent = slider.value + "%";
          self._inspection.apply({mode:mode.value,transparency:slider.value,target:surfaces.value});
        }
        surfaces.addEventListener("change", apply); mode.addEventListener("change", apply); slider.addEventListener("input", apply);
        var help = document.createElement("p");
        help.textContent = "Choose a surface to fade an outer layer. Internal parts must already exist in the model. X-ray is a visual aid.";
        panel.appendChild(help);
        var reset = document.createElement("button"); reset.type = "button"; reset.textContent = "Reset appearance";
        reset.addEventListener("click", function () { self._inspection.reset(); surfaces.value = "all"; mode.value = "normal"; slider.value = "0"; amount.textContent = "0%"; });
        panel.appendChild(reset);
        this._inspectPanel = panel; this.appendChild(panel);
        button.setAttribute("aria-expanded", "true"); close.focus({preventScroll:true});
      } catch (error) {
        if (viewer === this._mv) this._toast(error.message || "Inspection tools are unavailable for this model.");
      } finally {
        button.disabled = false; this._inspectLoading = false;
      }
    }

    _syncSpin() {
      this._spinBtn.innerHTML = icon(this._mv.autoRotate ? "pause" : "play");
      this._spinBtn.setAttribute("aria-pressed", String(!!this._mv.autoRotate));
    }

    _syncFs() {
      var on = document.fullscreenElement === this || this.classList.contains("sv-expanded");
      this._fsBtn.innerHTML = icon(on ? "exit" : "full");
      this._fsBtn.title = on ? "Exit full screen" : "Full screen";
      this._fsBtn.setAttribute("aria-pressed", String(on));
    }

    _fullscreen() {
      if (document.fullscreenElement === this) { document.exitFullscreen(); return; }
      if (this.classList.contains("sv-expanded")) { this.classList.remove("sv-expanded"); this._syncFs(); return; }
      if (this.requestFullscreen) {
        this.requestFullscreen().catch(function () { this.classList.add("sv-expanded"); this._syncFs(); }.bind(this));
      } else {
        this.classList.add("sv-expanded");   // iPhone Safari has no element fullscreen, so fill the screen instead
        this._syncFs();
      }
    }

    // Idle: after a few minutes with no interaction the viewer returns to its preview and frees its memory.
    _startIdle() {
      var seconds = parseFloat(this.getAttribute("idle-timeout"));
      if (isNaN(seconds)) seconds = IDLE_DEFAULT;
      this._idleMs = seconds > 0 ? seconds * 1000 : 0;
      this._lastBump = 0;
      this._bump(true);
    }

    _stopIdle() {
      window.clearTimeout(this._idleT);
      window.clearTimeout(this._warnT);
      this._idleMs = 0;
      this._idleToast = null;
    }

    _bump(force) {
      if (!this._idleMs || !this._mv) return;
      var now = Date.now();
      if (force !== true && now - this._lastBump < 1000) return;   // movement events are frequent, so check once a second
      this._lastBump = now;
      window.clearTimeout(this._idleT);
      window.clearTimeout(this._warnT);
      if (this._idleToast && this._toastEl === this._idleToast) { this._toastEl.remove(); this._toastEl = null; }
      this._idleToast = null;
      var self = this, lead = Math.min(10000, this._idleMs / 4);
      this._warnT = window.setTimeout(function () {
        self._toast("Still there? This 3D view will close soon to save memory. Tap to keep it open.", lead);
        self._idleToast = self._toastEl;
      }, this._idleMs - lead);
      this._idleT = window.setTimeout(function () { self._idle(); }, this._idleMs);
    }

    _idle() {
      if (this._inVR || this._vrBusy) { this._bump(true); return; }   // never close during a headset session
      this._release();
      this.dispatchEvent(new CustomEvent("sv-idle", { bubbles: true }));
    }

    // Notes written with at="fx fy fz" are fractions of the model's bounding box, so they survive rescaling.
    _placeNotes() {
      var mv = this._mv;
      if (!mv || !mv.getDimensions || !mv.getBoundingBoxCenter) return;
      var d = mv.getDimensions(), c = mv.getBoundingBoxCenter();
      this._notes.forEach(function (note, i) {
        if (!note.at) return;
        note.position = (c.x - d.x / 2 + note.at[0] * d.x) + "m " + (c.y - d.y / 2 + note.at[1] * d.y) + "m " + (c.z - d.z / 2 + note.at[2] * d.z) + "m";
        if (mv.updateHotspot) mv.updateHotspot({ name: "hotspot-" + (i + 1), position: note.position, normal: meters(note.normal) });
      });
    }

    _toast(message, ms) {
      var self = this;
      if (this._toastEl) this._toastEl.remove();
      var t = document.createElement("div");
      t.className = "sv-toast";
      t.setAttribute("role", "status");
      t.textContent = message;
      this.appendChild(t);
      this._toastEl = t;
      window.setTimeout(function () { if (self._toastEl === t) { t.remove(); self._toastEl = null; } }, ms || 3500);
    }

    _toggleHelp() {
      if (this._help) {
        this._help.remove();
        this._help = null;
        this._helpBtn.setAttribute("aria-pressed", "false");
        return;
      }
      var rows = [
        ["spin", "play", "Auto-rotate", "Starts or stops the slow spin."],
        ["anim", "anim", "Animation", "Plays or pauses the model's built-in animation."],
        ["draw", "draw", "Draw", "Pen colours, thickness and a circular eraser. Draw pauses motion. Undo also recovers a cleared drawing. Choose Screen, 3D surface, or 3D plane. Plane mode supports drawing in empty space with adjustable depth. Surface strokes stay fixed in model space while animated meshes move beneath them. Save annotated image downloads a PNG."],
        ["inspect", "inspect", "Inspect", "Fade selected surfaces, show wireframe or X-ray, and reset the original appearance. Internal parts must exist in the model."],
        ["notes", "pin", "Notes", "Shows or hides the numbered markers."],
        ["reset", "reset", "Reset view", "Returns the camera to the starting view."],
        ["ar", "ar", "AR", "Places the model in your room using your phone camera."],
        ["vr", "vr", "VR", "Opens the model in your VR headset."],
        ["full", "full", "Full screen", "Makes the viewer fill the screen."],
        ["close", "close", "Close (X)", "Closes the 3D view and returns to the preview. Tap the play button to open it again."]
      ];
      var html = '<div class="sv-help-head"><strong>What the buttons do</strong><button type="button" class="sv-btn" aria-label="Close help">' + icon("close") + "</button></div>";
      for (var i = 0; i < rows.length; i++) {
        var b = this.querySelector('.sv-btn[data-k="' + rows[i][0] + '"]');
        if (!b || b.hidden) continue;
        html += '<div class="sv-help-row"><span class="sv-help-ico">' + icon(rows[i][1]) + "</span><span><b>" + rows[i][2] + "</b><span>" + rows[i][3] + "</span></span></div>";
      }
      html += '<p class="sv-help-foot">Drag to rotate · scroll or pinch to zoom' + (this._notes.length ? " · tap a number to read its note" : "") + "</p>";
      var h = document.createElement("div");
      h.className = "sv-help";
      h.setAttribute("role", "dialog");
      h.setAttribute("aria-label", "Viewer help");
      h.innerHTML = html;
      h.querySelector(".sv-help-head .sv-btn").addEventListener("click", this._toggleHelp.bind(this));
      this.appendChild(h);
      this._help = h;
      this._helpBtn.setAttribute("aria-pressed", "true");
    }

    // Positions handed to VR as fractions of the model's size, so they line up whichever coordinate system they were made in.
    _vrNotes() {
      var mv = this._mv, d = mv && mv.getDimensions && mv.getDimensions(), c = mv && mv.getBoundingBoxCenter && mv.getBoundingBoxCenter();
      return this._notes.map(function (n) {
        var at = n.at;
        if (!at && n.position && d && c) {
          var p = nums(n.position);
          at = [(p[0] - (c.x - d.x / 2)) / (d.x || 1), (p[1] - (c.y - d.y / 2)) / (d.y || 1), (p[2] - (c.z - d.z / 2)) / (d.z || 1)];
        }
        return { title: n.title, text: n.text, position: n.position, at: at };
      });
    }

    // True VR: loads the separate VR module only on headsets, then opens the model in an immersive scene.
    async _vr() {
      var self = this, btn = this._vrBtn;
      if (this._vrBusy) return;
      this._vrBusy = true;
      btn.setAttribute("aria-busy", "true");
      try {
        if (!this._vrPrepared) {
          this._toast("Preparing VR…");
          var mod = await SomaViewer.loadVR();
          this._vrPrepared = await mod.prepare({
            src: new URL(this.getAttribute("src"), location.href).href,
            dracoUrl: DRACO_URL,
            basisUrl: BASIS_URL,
            notes: this._vrNotes(),
            animation: (this._mv && this._mv.animationName) || ""
          });
        }
        await this._vrPrepared.enter(function () {
          self._vrPrepared = null;
          self._inVR = false;
          self._bump();
          if (self._mv) self._mv.style.display = "";
        });
        this._inVR = true;
        if (this._mv) this._mv.style.display = "none";   // pauses the page's own 3D scene while in VR
      } catch (err) {
        var blocked = err && (err.name === "SecurityError" || err.name === "NotAllowedError");
        this._toast(blocked && this._vrPrepared ? "Ready. Tap the VR button again to enter." : "VR could not start on this device.");
        if (this._vrPrepared && !blocked) { try { this._vrPrepared.dispose(); } catch (e) {} this._vrPrepared = null; }
      } finally {
        this._vrBusy = false;
        btn.removeAttribute("aria-busy");
      }
    }

    _reset() {
      var mv = this._mv;
      this._closeNote(false);
      mv.cameraTarget = this.getAttribute("camera-target") || "auto auto auto";
      mv.cameraOrbit = this.getAttribute("camera-orbit") || "0deg 75deg 105%";
      mv.fieldOfView = "auto";
      if (this.getAttribute("auto-rotate") !== "false" && !reduceMotion && !lowData) { mv.autoRotate = true; this._spin = true; }
      this._syncSpin();
    }

    _place(h) {
      var tip = h.querySelector(".sv-tip"), v = this._mv.getBoundingClientRect(), b = h.getBoundingClientRect();
      var tw = tip.offsetWidth, th = tip.offsetHeight, cx = b.left + b.width / 2 - v.left;
      var left = Math.min(Math.max(cx - tw / 2, 8), Math.max(v.width - tw - 8, 8));
      tip.style.left = (left - (b.left - v.left)) + "px";
      tip.style.transform = "";
      tip.style.setProperty("--ax", Math.min(Math.max(cx - left, 14), tw - 14) + "px");
      h.classList.toggle("sv-below", (b.top - v.top) - th - 16 < 8);
    }

    _toggleNote(h) {
      if (this._cur === h) { this._closeNote(true); return; }
      if (this._cur) this._cur.classList.remove("sv-on");
      else this._wasSpinning = !!this._mv.autoRotate;
      this._cur = h;
      h.classList.add("sv-on");
      var note = h._note, mv = this._mv;
      mv.autoRotate = false;
      this._syncSpin();
      // Surface notes have no fixed position, so the camera only moves for them if the note gives its own orbit / target.
      if (note.target || note.position) mv.cameraTarget = meters(note.target || note.position);
      if (note.orbit || note.position) mv.cameraOrbit = note.orbit || orbitFor(note.normal);
      this._place(h);
      this._track();
    }

    // While a note is open on a moving model, keep its tooltip placed correctly as the marker moves.
    _track() {
      var self = this;
      window.cancelAnimationFrame(this._raf);
      (function loop() {
        if (!self._cur) return;
        self._place(self._cur);
        self._raf = window.requestAnimationFrame(loop);
      })();
    }

    _closeNote(restoreView) {
      if (!this._cur) return;
      this._cur.classList.remove("sv-on");
      this._cur = null;
      if (restoreView) {
        this._mv.cameraTarget = this.getAttribute("camera-target") || "auto auto auto";
        this._mv.cameraOrbit = this.getAttribute("camera-orbit") || "0deg 75deg 105%";
        if (this._wasSpinning) this._mv.autoRotate = true;
        this._syncSpin();
      }
    }

    _fail() {
      if(this._loadCancel){this._loadCancel.remove();this._loadCancel=null;}
      this._clearLoadTimers();
      this._tok = (this._tok || 0) + 1;
      this._busy = false;
      libPromise = null;
      var self = this;
      if (this._mv) { this._mv.remove(); this._mv = null; }
      if (this._progress) this._progress.remove();
      this.querySelectorAll(".sv-error").forEach(function (n) { n.remove(); });
      var e = document.createElement("div");
      window.SomaDiagnostics?.report("viewer_failure");
      e.className = "sv-error";
      e.innerHTML = "<span>Sorry, the 3D model could not be loaded.</span>";
      var r = document.createElement("button");
      r.type = "button";
      r.textContent = "Try again";
      r.addEventListener("click", function () { self._release(); self._activate(); });
      e.appendChild(r);
      var back=document.createElement("button");back.type="button";back.textContent="Return to preview";back.addEventListener("click",function(){self._release();});e.appendChild(back);
      this.appendChild(e);
    }

    // Frees the 3D scene (GPU memory) and shows the start screen again.
    _release() {
      if (!this._init) return;
      if(this._loadCancel){this._loadCancel.remove();this._loadCancel=null;}
      this._clearLoadTimers();
      this._tok = (this._tok || 0) + 1;
      this._stopIdle();
      this._inVR = false;
      if (document.fullscreenElement === this && document.exitFullscreen) { try { document.exitFullscreen().catch(function () {}); } catch (e) {} }
      this._drawing?.dispose(); this._drawing = null; this._drawPanel = null; this._drawBtn = null; this._drawHint = null;
      if (this._inspection) this._inspection.reset();
      this._inspection = null; this._inspectPanel = null; this._inspectBtn = null;
      if (this._mv) { this._mv.removeAttribute("src"); this._mv.remove(); }
      this._mv = null; this._cur = null; this._busy = false; this._hint = null; this._progress = null;
      if (this._vrPrepared) { try { this._vrPrepared.dispose(); } catch (e) {} this._vrPrepared = null; }
      this._help = null; this._toastEl = null;
      if (this._onKey) document.removeEventListener("keydown", this._onKey);
      if (this._onFs) document.removeEventListener("fullscreenchange", this._onFs);
      this.classList.remove("sv-expanded", "sv-notes-off", "sv-tools-open");
      if (SomaViewer.active === this) SomaViewer.active = null;
      this._buildStart();
    }
  }

  SomaViewer.active = null;
  SomaViewer.loadLib = loadLib;
  SomaViewer.configure = configure;
  SomaViewer.loadVR = function () { return import(VR_URL); };
  window.SomaViewer = SomaViewer;
  if (!customElements.get("soma-viewer")) customElements.define("soma-viewer", SomaViewer);
}());
