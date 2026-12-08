import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../assets/js/soma-guide.js", import.meta.url), "utf8");
async function guidePage({ signedIn = true, response = { answer: "Open Biology.", sources: [{ title: "Biology", url: "3dbio.html#learning-modules" }] }, reply, statusReply, accent = "#7c3aed" } = {}) {
  const observers = [], calls = [], windowEvents = {};
  let focused;
  class Element {
    constructor(tag = "div") {
      this.tag = tag; this.children = []; this.parentElement = null; this.attrs = {}; this.events = {}; this.className = "";
      this.hidden = false; this.value = ""; this.disabled = false;
      this.properties = {};
      this.style = { setProperty: (key, value) => { this.properties[key] = value; } };
      this.classList = {
        contains: value => this.className.split(/\s+/).includes(value),
        add: value => { if (!this.classList.contains(value)) this.className += " " + value; },
        remove: value => { this.className = this.className.split(/\s+/).filter(item => item !== value).join(" "); }
      };
    }
    set textContent(value) { this.text = String(value); this.children = []; }
    get textContent() { return (this.text || "") + this.children.map(child => child.textContent).join(""); }
    set innerHTML(value) {
      this.children = []; this.html = value;
      const stack = [this];
      for (const match of value.matchAll(/<(\/)?([\w-]+)([^>]*)>/g)) {
        if (match[1]) { stack.pop(); continue; }
        const node = new Element(match[2]);
        for (const attribute of match[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) node.setAttribute(attribute[1], attribute[2] || "");
        stack.at(-1).appendChild(node);
        if (!match[3].endsWith("/") && !["input", "br", "img"].includes(match[2])) stack.push(node);
      }
    }
    appendChild(node) { node.parentElement = this; this.children.push(node); return node; }
    append(...nodes) { nodes.forEach(node => this.appendChild(node)); }
    replaceChildren(...nodes) { this.children = []; this.text = ""; this.append(...nodes); }
    setAttribute(key, value) { this.attrs[key] = value; if (key === "class") this.className = value; if (key === "hidden") this.hidden = true; }
    getAttribute(key) { return this.attrs[key]; }
    querySelector(selector) {
      for (const child of this.children) {
        if (selector.startsWith(".") ? child.classList.contains(selector.slice(1)) : child.tag === selector) return child;
        const match = child.querySelector(selector); if (match) return match;
      }
      return null;
    }
    addEventListener(key, action) { this.events[key] = action; }
    focus() { focused = this; }
  }
  const body = new Element("body"), html = new Element("html");
  if (signedIn) body.classList.add("soma-authenticated");
  const document = { body, documentElement: html, createElement: tag => new Element(tag), getElementById: () => null };
  const window = { SomaAuth: {}, MutationObserver: true, addEventListener(key, action) { windowEvents[key] = action; }, dispatchEvent(event) { windowEvents[event.type]?.(event); } };
  class Observer { constructor(action) { this.action = action; } observe(target) { observers.push({ target, action: this.action }); } }
  const context = {
    window, document, MutationObserver: Observer, AbortController, CustomEvent: class { constructor(type, options) { this.type=type; this.detail=options?.detail; } },
    location: { protocol: "https:", pathname: "/3dbio.html", hash: "" },
    localStorage: { getItem(key) { return key === "somaAuthToken" ? "test-session" : null; } },
    getComputedStyle: () => ({ getPropertyValue: () => accent }),
    setTimeout(fn, ms) { const timer = setTimeout(fn, ms); timer.unref(); return timer; }, clearTimeout,
    fetch: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith("status")){if(statusReply)return statusReply();return new Response(JSON.stringify({ mode: "ai" }));}
      const data = reply ? await reply() : response;
      return data instanceof Response ? data : new Response(JSON.stringify(data));
    }
  };
  vm.runInNewContext(source, context);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  await settle();
  const root = () => body.querySelector(".soma-guide");
  return { body, root, calls, windowEvents, focused: () => focused,
    query: selector => root()?.querySelector(selector), settle,
    async notifyAuth() { observers.filter(item => item.target === body).forEach(item => item.action()); await settle(); },
    async ask(question) {
      const input = root().querySelector("textarea"); input.value = question;
      root().querySelector("form").events.submit({ preventDefault() {} }); await settle();
    }
  };
}

test("guide stays hidden for guests and becomes available after authenticated state changes", async () => {
  const page = await guidePage({ signedIn: false });
  assert.equal(page.root(), null);
  assert.equal(page.calls.length, 0);
  page.body.classList.add("soma-authenticated");
  await page.notifyAuth();
  assert.ok(page.root());
  assert.equal(page.calls[0].url, "/api/assistant/status");
});

test("the panel opens with keyboard focus, closes with Escape and uses the account accent", async () => {
  const page = await guidePage({ accent: "#f59e0b" });
  const launcher = page.query(".soma-guide-launcher"), input = page.query("textarea");
  launcher.events.click();
  assert.equal(page.query(".soma-guide-panel").hidden, false);
  assert.equal(page.focused(), input);
  assert.equal(page.root().properties["--guide-primary"], "#f59e0b");
  assert.equal(page.root().properties["--guide-primary-ink"], "#0f172a");
  page.root().events.keydown({ key: "Escape", stopPropagation() {} });
  assert.equal(page.query(".soma-guide-panel").hidden, true);
  assert.equal(page.focused(), launcher);
});

test("model text is plain text and unsafe source links are never rendered", async () => {
  const answer = '<img src=x onerror="steal()">';
  const page = await guidePage({ response: { answer, sources: [
    { title: "Unsafe", url: "javascript:steal()" }, { title: "External", url: "https://evil.example" },
    { title: "Unknown page", url: "private.html" }, { title: "Biology", url: "3dbio.html#learning-modules" }
  ] } });
  await page.ask("Help me find Biology");
  const messages = page.query(".soma-guide-messages").children;
  const last = messages.at(-1);
  assert.equal(last.querySelector("p").textContent, answer);
  assert.equal(last.querySelector("img"), null);
  const links = last.querySelector("nav").children;
  assert.equal(links.length, 1);
  assert.equal(links[0].href, "3dbio.html#learning-modules");
  const sent = JSON.parse(page.calls.at(-1).options.body);
  assert.equal(sent.page, "3dbio.html");
  assert.equal(sent.message, "Help me find Biology");
  assert.equal(sent.email, undefined);
});

test("sign-out hides the guide and clears the local conversation", async () => {
  const page = await guidePage();
  await page.ask("Find Biology");
  assert.ok(page.query(".soma-guide-messages").children.length > 1);
  page.body.classList.remove("soma-authenticated");
  await page.notifyAuth();
  assert.equal(page.root().hidden, true);
  assert.equal(page.query(".soma-guide-messages").children.length, 0);
});

test("a new chat discards late replies from the previous conversation", async () => {
  let resolve;
  const page = await guidePage({ reply: () => new Promise(done => { resolve = done; }) });
  await page.ask("Find Genetics");
  page.query(".soma-guide-reset").events.click();
  resolve({ answer: "Late answer must not appear", sources: [] });
  await page.settle();
  assert.equal(page.query(".soma-guide-messages").children.length, 1);
  assert.doesNotMatch(page.query(".soma-guide-messages").textContent, /Late answer/);
  assert.equal(page.query(".soma-guide-send").disabled, false);
});

test("a failed response restores the question for retry without showing fake AI output", async () => {
  const page = await guidePage({ response: new Response(JSON.stringify({ error: "Daily limit reached" }), { status: 429 }) });
  await page.ask("Find Genetics");
  assert.equal(page.query(".soma-guide-error").textContent, "Daily limit reached");
  assert.equal(page.query("textarea").value, "Find Genetics");
  assert.equal(page.query(".soma-guide-send").disabled, false);
  assert.equal(page.query(".soma-guide-messages").children.length, 2);
});

test('a failed startup keeps the signed-in launcher visible and retry reconnects',async()=>{
 let attempts=0;const page=await guidePage({statusReply:async()=>{if(!attempts++)throw Error('Temporary network failure');return new Response(JSON.stringify({mode:'ai'}));}});
 assert.equal(page.root().hidden,false);assert.equal(page.query('textarea').disabled,true);assert.equal(page.query('.soma-guide-retry').hidden,false);assert.match(page.query('.soma-guide-error').textContent,/could not connect/);
 page.query('.soma-guide-retry').events.click();await page.settle();assert.equal(page.query('textarea').disabled,false);assert.equal(page.query('.soma-guide-retry').hidden,true);assert.equal(page.query('.soma-guide-mode').textContent,'AI');
});
test('disabled or unauthorized assistant status still hides the launcher',async()=>{
 for(const [status,code] of [[401,''],[503,'ASSISTANT_DISABLED']]){const page=await guidePage({statusReply:async()=>new Response(JSON.stringify({error:'Unavailable',code}),{status})});assert.ok(!page.root()||page.root().hidden);}
});

test('signing out and back in during startup cannot leave the launcher permanently hidden',async()=>{
 let resolve,attempts=0;const page=await guidePage({statusReply:async()=>{if(!attempts++)return new Promise(done=>resolve=done);return new Response(JSON.stringify({mode:'ai'}));}});
 page.body.classList.remove('soma-authenticated');await page.notifyAuth();page.body.classList.add('soma-authenticated');await page.notifyAuth();resolve(new Response(JSON.stringify({mode:'ai'})));await page.settle();await page.settle();assert.ok(page.root());assert.equal(page.root().hidden,false);assert.equal(page.query('textarea').disabled,false);
});
