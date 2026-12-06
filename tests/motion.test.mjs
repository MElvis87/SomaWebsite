import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../assets/js/soma-motion.js", import.meta.url), "utf8");
function motionPage({ home = false, loaded = true, supportsObserver = true, reducedPreference = false } = {}) {
  const events = new Map(), frames = new Map(), windowEvents = {};
  let nextFrame = 1;
  function media(matches) {
    const listeners = [];
    return { matches, addEventListener(_name, callback) { listeners.push(callback); }, change() { listeners.forEach(callback => callback()); } };
  }
  const fine = media(true), reduced = media(reducedPreference);
  let intersection, loading;
  const window = {
    matchMedia(query) { return query.includes("reduced-motion") ? reduced : fine; },
    requestAnimationFrame(callback) { const id = nextFrame++; frames.set(id, callback); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    addEventListener(name, callback) { windowEvents[name] = callback; }
  };
  if (supportsObserver) window.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; this.targets = new Set(); intersection = this; }
    observe(target) { this.targets.add(target); }
    unobserve(target) { this.targets.delete(target); }
    disconnect() { this.targets.clear(); this.disconnected = true; }
  };
  window.MutationObserver = class {
    constructor(callback) { this.callback = callback; loading = this; }
    observe() {}
    disconnect() { this.disconnected = true; }
  };
  function surface(classes = []) {
    const values = {}, attributes = {}, state = new Set(classes);
    let reads = 0;
    const node = {
      values, attributes, state,
      classList: { contains: key => state.has(key), add: (...keys) => keys.forEach(key => state.add(key)), remove: key => state.delete(key) },
      style: { setProperty: (key, value) => { values[key] = value; } },
      setAttribute(key, value) { attributes[key] = value; },
      closest() { return node; }, contains(other) { return other === node; },
      getBoundingClientRect() { reads++; return { left: 10, top: 20 }; },
      reads: () => reads
    };
    return node;
  }
  const targets = [surface(), surface(), surface()];
  const row = surface(["row"]); row.children = targets;
  targets.forEach(target => { target.parentElement = row; });
  const body = surface([...(home ? ["soma-home"] : []), ...(loaded ? ["content-loaded"] : [])]);
  body.querySelectorAll = () => targets;
  const document = { body, getElementById: () => ({}), addEventListener(name, callback, options) { events.set(name, { callback, options }); } };
  vm.runInNewContext(source, { window, document });
  return { fine, reduced, frames, events, surface, windowEvents, targets, body,
    observer: () => intersection, loading: () => loading,
    dispatch(name, event) { events.get(name).callback(event); },
    flush() { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback()); } };
}

test("cursor glow batches repeated moves into one layout read and uses the latest coordinates", () => {
  const page = motionPage(), card = page.surface();
  for (let index = 0; index < 5; index++) page.dispatch("pointermove", { target: card, pointerType: "mouse", clientX: 50 + index, clientY: 80 + index });
  assert.equal(page.frames.size, 1);
  assert.equal(card.reads(), 0);
  page.flush();
  assert.equal(card.reads(), 1);
  assert.equal(card.values["--soma-glow-x"], "44px");
  assert.equal(card.values["--soma-glow-y"], "64px");
  assert.equal(card.state.has("soma-glow-active"), true);
  assert.equal(page.events.get("pointermove").options.passive, true);
});

test("switching surfaces, leaving a surface or blurring clears the previous glow", () => {
  const page = motionPage(), first = page.surface(), dynamic = page.surface();
  page.dispatch("pointermove", { target: first, pointerType: "mouse", clientX: 30, clientY: 40 }); page.flush();
  page.dispatch("pointermove", { target: dynamic, pointerType: "mouse", clientX: 40, clientY: 50 }); page.flush();
  assert.equal(first.state.has("soma-glow-active"), false);
  assert.equal(dynamic.attributes["data-soma-hover-light"], "true");
  page.dispatch("pointerout", { relatedTarget: null });
  assert.equal(dynamic.state.has("soma-glow-active"), false);
  page.dispatch("pointermove", { target: first, pointerType: "mouse", clientX: 30, clientY: 40 });
  page.windowEvents.blur();
  assert.equal(page.frames.size, 0);
});

test("touch and reduced-motion preferences prevent glow updates and clear active effects", () => {
  const page = motionPage(), card = page.surface();
  page.dispatch("pointermove", { target: card, pointerType: "touch", clientX: 30, clientY: 40 });
  assert.equal(page.frames.size, 0);
  page.dispatch("pointermove", { target: card, pointerType: "mouse", clientX: 30, clientY: 40 }); page.flush();
  page.reduced.matches = true; page.reduced.change();
  assert.equal(card.state.has("soma-glow-active"), false);
  page.dispatch("pointermove", { target: card, pointerType: "mouse", clientX: 30, clientY: 40 });
  assert.equal(page.frames.size, 0);
});

test("accordion entrance classes follow Bootstrap opening events and are removed for closing", () => {
  const page = motionPage(), panel = page.surface(["accordion-collapse"]);
  page.dispatch("show.bs.collapse", { target: panel });
  assert.equal(panel.state.has("soma-expanding"), true);
  page.dispatch("shown.bs.collapse", { target: panel });
  assert.equal(panel.state.has("soma-expanding"), false);
  page.dispatch("show.bs.collapse", { target: panel });
  page.dispatch("hide.bs.collapse", { target: panel });
  assert.equal(panel.state.has("soma-expanding"), false);
});

test("homepage entrances stagger cards and reveal each target only once when it enters view", () => {
  const page = motionPage({ home: true });
  assert.equal(page.observer().targets.size, 3);
  assert.equal(page.targets[0].state.has("soma-reveal-pending"), true);
  assert.equal(page.targets[1].values["--soma-reveal-delay"], "65ms");
  assert.equal(page.targets[2].values["--soma-reveal-delay"], "130ms");
  page.observer().callback([{ target: page.targets[0], isIntersecting: false }]);
  assert.equal(page.targets[0].state.has("soma-reveal-pending"), true);
  page.observer().callback([{ target: page.targets[0], isIntersecting: true }]);
  assert.equal(page.targets[0].state.has("soma-reveal-pending"), false);
  assert.equal(page.observer().targets.has(page.targets[0]), false);
});

test("homepage entrances wait until the loading screen has finished", () => {
  const page = motionPage({ home: true, loaded: false });
  assert.equal(page.observer(), undefined);
  page.body.classList.add("content-loaded");
  page.loading().callback();
  assert.equal(page.loading().disconnected, true);
  assert.equal(page.observer().targets.size, 3);
});

test("reduced motion or missing IntersectionObserver never hides homepage content", () => {
  for (const options of [{ home: true, reducedPreference: true }, { home: true, supportsObserver: false }]) {
    const page = motionPage(options);
    assert.equal(page.observer(), undefined);
    assert.ok(page.targets.every(target => !target.state.has("soma-reveal-pending")));
  }
  const page = motionPage({ home: true });
  page.reduced.matches = true; page.reduced.change();
  assert.ok(page.targets.every(target => !target.state.has("soma-reveal-pending")));
  assert.equal(page.observer().disconnected, true);
});

test("keyboard focus reveals pending content immediately", () => {
  const page = motionPage({ home: true });
  page.dispatch("focusin", { target: page.targets[1] });
  assert.equal(page.targets[1].state.has("soma-reveal-pending"), false);
});
