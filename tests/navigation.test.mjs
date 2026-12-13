import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../assets/js/soma-navigation.js", import.meta.url), "utf8");

// Minimal DOM that enforces real move/insert semantics, so restoring controls
// cannot silently duplicate them or lose their values/listeners.
function navigationPage({ subject = true, mobile = false } = {}) {
  let focused;
  class Element {
    constructor(name = "div") {
      this.name = name;
      this.children = [];
      this.parentNode = null;
      this.attributes = {};
      this.events = {};
      this.className = "";
      this.selectors = {};
      this.classList = {
        contains: value => this.className.split(/\s+/).includes(value),
        add: value => { if (!this.classList.contains(value)) this.className += " " + value; },
        remove: value => { this.className = this.className.split(/\s+/).filter(item => item !== value).join(" "); },
        toggle: value => { const exists = this.classList.contains(value); this.classList[exists ? "remove" : "add"](value); return !exists; }
      };
    }
    get nextSibling() { return this.parentNode?.children[this.parentNode.children.indexOf(this) + 1] || null; }
    appendChild(node) { return this.insertBefore(node, null); }
    insertBefore(node, before) {
      if (before && before.parentNode !== this) throw new Error("Invalid insertion point");
      if (node === before) return node;
      if (node.parentNode) node.parentNode.removeChild(node);
      this.children.splice(before ? this.children.indexOf(before) : this.children.length, 0, node);
      node.parentNode = this;
      return node;
    }
    removeChild(node) {
      assert.equal(node.parentNode, this);
      this.children.splice(this.children.indexOf(node), 1);
      node.parentNode = null;
    }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; }
    querySelector(selector) { return this.selectors[selector] || null; }
    closest(name) { return name === "li" ? this.parentNode : null; }
    addEventListener(name, action) { this.events[name] = action; }
    focus() { focused = this; }
    cloneNode(deep) {
      const clone = new Element(this.name);
      clone.attributes = { ...this.attributes };
      clone.className = this.className;
      if (deep) this.children.forEach(child => clone.appendChild(child.cloneNode(true)));
      return clone;
    }
  }
  const nav = new Element("nav");
  const container = nav.appendChild(new Element());
  const burger = container.appendChild(new Element("button"));
  const collapse = container.appendChild(new Element());
  const subjects = collapse.appendChild(new Element("li"));
  const subjectsLink = subjects.appendChild(new Element("a"));
  const menu = subjects.appendChild(new Element("ul"));
  menu.setAttribute("aria-labelledby", "navbarDropdown");
  const link = menu.appendChild(new Element("a"));
  link.setAttribute("href", "3dbio.html");
  subjects.selectors[".dropdown-menu"] = menu;
  const controls = collapse.appendChild(new Element());
  const toggle = controls.appendChild(new Element());
  const form = controls.appendChild(new Element("form"));
  form.id = "searchForm";
  const input = form.appendChild(new Element("input"));
  input.value = "cell division";
  form.selectors.input = input;
  const originalListener = () => {};
  form.addEventListener("submit", originalListener);
  nav.selectors = { ".container": container, ".theme-toggle": toggle, ".navbar-toggler": burger, "#navbarDropdown": subjectsLink, ".navbar-collapse": collapse };
  const body = new Element("body");
  if (subject) body.classList.add("soma-subject");
  const media = { matches: mobile, addEventListener(_name, action) { this.change = action; } };
  const document = { body, querySelector: () => nav, getElementById: () => form,
    createComment: () => new Element("comment"), createElement: name => new Element(name) };
  vm.runInNewContext(source, { document, window: { matchMedia: () => media } });
  const find = className => container.children.find(node => node.classList.contains(className));
  return { container, controls, toggle, form, input, find, collapse, burger, originalListener, focused: () => focused,
    resize(value) { media.matches = value; media.change(); } };
}

test("responsive navigation moves and restores existing search/theme controls without losing state", () => {
  const page = navigationPage();
  assert.equal(page.form.parentNode, page.controls);
  page.resize(true);
  assert.equal(page.form.parentNode, page.container);
  assert.equal(page.toggle.parentNode, page.container);
  assert.equal(page.find("nav-subjects-panel").children[0].attributes.href, "3dbio.html");
  const searchButton = page.find("nav-search-btn");
  searchButton.events.click();
  assert.equal(page.form.classList.contains("search-open"), true);
  assert.equal(searchButton.attributes["aria-expanded"], "true");
  assert.equal(page.focused(), page.input);
  page.resize(false);
  assert.equal(page.form.parentNode, page.controls);
  assert.equal(page.toggle.parentNode, page.controls);
  assert.equal(page.form.classList.contains("search-open"), false);
  assert.equal(searchButton.parentNode, null);
  assert.equal(page.input.value, "cell division");
  assert.equal(page.form.events.submit, page.originalListener);
  page.resize(true);
  assert.equal(page.find("nav-search-btn"), searchButton);
  assert.equal(page.container.children.filter(node => node.classList.contains("nav-search-btn")).length, 1);
});

test("Escape closes mobile search and restores focus to its trigger", () => {
  const page = navigationPage({ mobile: true });
  const button = page.find("nav-search-btn");
  button.events.click();
  page.form.events.keydown({ key: "Escape" });
  assert.equal(page.form.classList.contains("search-open"), false);
  assert.equal(button.attributes["aria-expanded"], "false");
  assert.equal(page.focused(), button);
});

test("home and account navigation keep hidden search out of the mobile header", () => {
  const page = navigationPage({ subject: false, mobile: true });
  assert.equal(page.find("nav-search-btn"), undefined);
  assert.equal(page.form.parentNode, page.controls);
  assert.equal(page.toggle.parentNode, page.container);
  assert.ok(page.find("nav-subjects-dd"));
  page.resize(false);
  assert.equal(page.toggle.parentNode, page.controls);
});

test("standalone pages without a Bootstrap navbar exit cleanly", () => {
  assert.doesNotThrow(() => vm.runInNewContext(source, { document: { querySelector: () => null } }));
});

test('mobile subjects expand in navbar flow and opening either menu closes the other',()=>{
 const page=navigationPage({mobile:true});const panel=page.find('nav-subjects-panel'),button=page.find('nav-subjects-dd').children[0];
 assert.equal(button.attributes['data-bs-toggle'],'collapse');assert.equal(button.attributes['aria-controls'],'somaNavSubjects');assert.equal(panel.parentNode,page.container);
 page.collapse.classList.add('show');panel.events['show.bs.collapse']({target:panel});panel.classList.add('show');
 assert.equal(page.collapse.classList.contains('show'),false);assert.equal(page.burger.attributes['aria-expanded'],'false');
 page.collapse.events['show.bs.collapse']({target:page.collapse});page.collapse.classList.add('show');assert.equal(panel.classList.contains('show'),false);assert.equal(button.attributes['aria-expanded'],'false');
 // An earlier opening animation finishing late must not reopen its menu.
 panel.classList.add('show');panel.events['shown.bs.collapse']({target:panel});assert.equal(panel.classList.contains('show'),false);
 panel.events['show.bs.collapse']({target:panel});panel.classList.add('show');panel.events.keydown({key:'Escape',preventDefault(){}});assert.equal(panel.classList.contains('show'),false);assert.equal(page.focused(),button);
 page.resize(false);assert.equal(panel.parentNode,null);assert.equal(button.attributes['aria-expanded'],'false');
});
