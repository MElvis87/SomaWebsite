import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { createCheckout, verifyCheckout, paymentConfig, createQuote, PREMIUM, PLANS } from "../lib/flutterwave.mjs";
import { createRateService, roundedAmount } from "../lib/exchange-rates.mjs";

const env = { FLW_SECRET_KEY: "FLWSECK_TEST-unit-test-only", APP_BASE_URL: "http://localhost:3000" };
const customer = { name: "Soma Learner", email: "learner@example.com" };
const response = data => new Response(JSON.stringify({ status: "success", data }));

async function checkout() {
  let payload;
  const result = await createCheckout({ ...customer, amount: 0.01, currency: "USD" }, env, async (url, options) => {
    assert.equal(url, "https://api.flutterwave.com/v3/payments");
    assert.equal(options.headers.Authorization, "Bearer " + env.FLW_SECRET_KEY);
    payload = JSON.parse(options.body);
    return response({ link: "https://checkout.flutterwave.com/v3/hosted/pay/test" });
  });
  return { result, payload, order: new URL(payload.redirect_url).searchParams.get("order") };
}

test("missing keys, live keys and unsafe callback URLs disable checkout", async () => {
  assert.equal(paymentConfig(env).ready, true);
  assert.equal(paymentConfig({ ...env, FLW_SECRET_KEY: "" }).ready, false);
  assert.equal(paymentConfig({ ...env, FLW_SECRET_KEY: "FLWSECK-live" }).ready, false);
  assert.equal(paymentConfig({ ...env, APP_BASE_URL: "http://example.com" }).ready, false);
  await assert.rejects(createCheckout(customer, { ...env, FLW_SECRET_KEY: "FLWSECK-live" }), { status: 503 });
});

test("server fixes the price and currency and signs a unique order", async () => {
  const first = await checkout();
  const second = await checkout();
  assert.equal(first.payload.amount, 1.50);
  assert.equal(first.payload.currency, "USD");
  assert.equal(Object.hasOwn(first.payload, "payment_options"), false);
  assert.deepEqual(first.payload.configuration, { session_duration: 30, max_retry_attempt: 3 });
  assert.equal(first.payload.payment_plan, undefined);
  assert.notEqual(first.result.reference, second.result.reference);
  assert.ok(first.order.includes("."));
});

test("bad customer details and untrusted checkout addresses are rejected", async () => {
  await assert.rejects(createCheckout(null, env), { status: 400 });
  await assert.rejects(verifyCheckout(null, env), { status: 400 });
  await assert.rejects(createCheckout({ name: "", email: "bad" }, env), { status: 400 });
  await assert.rejects(createCheckout(customer, env, async () => response({ link: "https://example.com/pay" })), { status: 503 });
  await assert.rejects(createCheckout(customer, env, async () => new Response("bad gateway", { status: 502 })), { status: 503 });
});

test("hosted checkout accepts the sandbox host returned by Flutterwave's test API", async () => {
  const link = "https://checkout-v2.dev-flutterwave.com/v3/hosted/pay/test";
  const result = await createCheckout(customer, env, async () => response({ link }));
  assert.equal(result.link, link);
});

test("checkout rejects insecure URLs, lookalike hosts and unexpected credentials or ports", async () => {
  for (const link of [
    "http://checkout-v2.dev-flutterwave.com/pay/test",
    "https://checkout-v2.dev-flutterwave.com.attacker.example/pay/test",
    "https://attacker.example/?next=https://checkout-v2.dev-flutterwave.com",
    "https://user:password@checkout-v2.dev-flutterwave.com/pay/test",
    "https://checkout-v2.dev-flutterwave.com:8443/pay/test"
  ]) {
    await assert.rejects(createCheckout(customer, env, async () => response({ link })), { status: 503 });
  }
});

test("gateway authentication and validation errors remain distinguishable without exposing keys", async () => {
  await assert.rejects(createCheckout(customer, env, async () => new Response("Unauthorized", { status: 401 })),
    error => error.status === 503 && /rejected the configured test key/.test(error.message));
  await assert.rejects(createCheckout(customer, env, async () => new Response(JSON.stringify({ status: "error", message: "Currency is not supported" }), { status: 400 })),
    error => error.status === 422 && /Currency is not supported/.test(error.message));
  await assert.rejects(createCheckout(customer, env, async () => new Response(JSON.stringify({ status: "error", message: "Invalid key " + env.FLW_SECRET_KEY }), { status: 400 })),
    error => error.status === 422 && !error.message.includes(env.FLW_SECRET_KEY) && error.message.includes("[redacted]"));
  await assert.rejects(createCheckout(customer, env, async () => { throw new Error("network failure"); }),
    error => error.status === 503 && /Could not connect/.test(error.message));
});

// Exercise the actual browser script without making network requests or storing user data.
async function paymentPage(query, api, quoteApi = async currency => ({ token: "ui-quote-token", amount: 1.50, currency: "USD",
  displayAmount: 1.50, displayCurrency: currency, source: "base", rate: 1, expires: Date.now() + 900000 }), savedTheme = "light") {
  const elements = new Map();
  const storage = new Map([["theme", savedTheme]]);
  const element = id => {
    if (!elements.has(id)) elements.set(id, { hidden: ["paymentStatus", "retryVerification", "newPayment", "accountNext", "refreshQuote", "useUsd"].includes(id),
      disabled: id === "payButton", dataset: {}, events: {}, textContent: "", value: "",
      setAttribute(name, value) { this[name] = value; },
      appendChild(child) { (this.children ||= []).push(child); },
      replaceChildren(...children) { this.children=children; },
      addEventListener(name, action) { this.events[name] = action; } });
    return elements.get(id);
  };
  const body = { setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; }, getAttribute(name) { return this[name]; } };
  const navigations = [];
  const location = { protocol: "http:", pathname: "/payment.html", search: query, assign(url) { navigations.push(url); } };
  const context = {
    document: { body, getElementById: element, createElement() { return {}; } }, location,
    window: { location, history: { replaceState() {} } },
    localStorage: { getItem(key) { return storage.get(key) || null; }, setItem(key, value) { storage.set(key, value); } }, URL, URLSearchParams, AbortSignal,
    setTimeout(fn, ms) { const timer = setTimeout(fn, ms); timer.unref(); return timer; }, clearTimeout,
    fetch: async (url, options) => {
      const result = url.endsWith("/quote") ? await quoteApi(JSON.parse(options.body).currency,JSON.parse(options.body)) : await api(url, options);
      return result instanceof Response ? result : new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
    }
  };
  vm.runInNewContext(await readFile(new URL("../assets/js/soma-payment.js", import.meta.url), "utf8"), context);
  await new Promise(resolve => setImmediate(resolve));
  return { element, body, navigations, storage };
}

test("the payment theme switch restores and persists the shared light/dark preference", async () => {
  const page = await paymentPage("", async () => ({ ready: false, sandbox: true, plan: PREMIUM }), undefined, "dark");
  const toggle = page.element("paymentThemeToggle");
  assert.equal(page.body.getAttribute("data-theme"), "dark");
  assert.equal(toggle.checked, true);
  assert.equal(toggle["aria-checked"], "true");
  toggle.checked = false;
  toggle.events.change();
  assert.equal(page.body.getAttribute("data-theme"), undefined);
  assert.equal(page.storage.get("theme"), "light");
  assert.equal(toggle["aria-checked"], "false");
  toggle.checked = true;
  toggle.events.change();
  assert.equal(page.body.getAttribute("data-theme"), "dark");
  assert.equal(page.storage.get("theme"), "dark");
});

test("payment form redirects to either official checkout host and blocks lookalikes", async () => {
  for (const host of ["checkout.flutterwave.com", "checkout-v2.dev-flutterwave.com", "checkout-v2.dev-flutterwave.com.attacker.example"]) {
    const link = "https://" + host + "/v3/hosted/pay/test";
    const page = await paymentPage("", async url => url.endsWith("config")
      ? { ready: true, sandbox: true, plan: PREMIUM } : { link });
    page.element("customerName").value = customer.name;
    page.element("customerEmail").value = customer.email;
    await page.element("paymentForm").events.submit({ preventDefault() {} });
    if (host.endsWith("attacker.example")) {
      assert.deepEqual(page.navigations, []);
      assert.equal(page.element("paymentStatus").dataset.state, "error");
      assert.equal(page.element("payButton").disabled, false);
    } else {
      assert.deepEqual(page.navigations, [link]);
    }
  }
});

test("payment UI disables checkout when the server is not configured", async () => {
  const page = await paymentPage("", async () => ({ ready: false, sandbox: true, plan: PREMIUM }));
  assert.equal(page.element("payButton").disabled, true);
  assert.match(page.element("paymentStatus").textContent, /being set up/);
});

test("a plain-text edge gateway error is not misreported as missing deployment", async () => {
  const page = await paymentPage("", async () => new Response("error code: 502", { status: 502 }));
  assert.equal(page.element("payButton").disabled, true);
  assert.match(page.element("paymentStatus").textContent, /temporarily unavailable \(HTTP 502\)/);
  assert.doesNotMatch(page.element("paymentStatus").textContent, /npm start|deploy/);
});

test("a successful redirect parameter alone never shows a verified payment", async () => {
  let calls = 0;
  const page = await paymentPage("?status=successful", async () => { calls++; return { ready: true, sandbox: true, plan: PREMIUM }; });
  assert.equal(calls, 1);
  assert.equal(page.element("accountNext").hidden, true);
  assert.equal(page.element("newPayment").hidden, false);
  assert.match(page.element("paymentStatus").textContent, /did not return a completed payment/);
});

test("a verified sandbox response shows the result and account continuation", async () => {
  const page = await paymentPage("?order=test&transaction_id=12345", async url => url.endsWith("config")
    ? { ready: true, sandbox: true, plan: PREMIUM }
    : { verified: true, sandbox: true, reference: "soma-test-reference", payment: { amount: 1.50, currency: "USD" } });
  assert.equal(page.element("paymentStatus").dataset.state, "success");
  assert.equal(page.element("accountNext").hidden, false);
  assert.equal(page.element("paymentForm").hidden, true);
  assert.match(page.element("paymentStatus").textContent, /No real money was charged/);
});

test("successful verification checks Flutterwave and remains sandbox only, including repeat verification", async () => {
  const order = await checkout();
  const fetcher = async url => {
    assert.equal(url, "https://api.flutterwave.com/v3/transactions/12345/verify");
    return response({ id: 12345, status: "successful", tx_ref: order.result.reference,
      amount: 1.50, currency: "USD", customer: { email: customer.email } });
  };
  const input = { transactionId: "12345", order: order.order };
  const result = await verifyCheckout(input, env, fetcher);
  assert.deepEqual(result, { verified: true, sandbox: true, reference: order.result.reference, plan: PREMIUM, payment: { amount: 1.50, currency: "USD" } });
  assert.deepEqual(await verifyCheckout(input, env, fetcher), result);
});

test("failed, pending, underpaid, mismatched and cross-customer transactions cannot be verified", async t => {
  const order = await checkout();
  const valid = { id: 12345, status: "successful", tx_ref: order.result.reference,
    amount: 1.50, currency: "USD", customer: { email: customer.email } };
  for (const changes of [{ status: "failed" }, { status: "pending" }, { amount: 0.01 }, { amount: "bad" },
    { currency: "UGX" }, { tx_ref: "different" }, { id: 9876 }, { customer: { email: "other@example.com" } }]) {
    await t.test(JSON.stringify(changes), async () => {
      await assert.rejects(verifyCheckout({ transactionId: "12345", order: order.order }, env,
        async () => response({ ...valid, ...changes })), { status: 409 });
    });
  }
});

test("tampered, malformed, expired orders and invalid IDs are rejected before contacting Flutterwave", async () => {
  const order = await checkout();
  let called = false;
  const neverFetch = async () => { called = true; throw new Error("Must not call gateway"); };
  const [payload, signature] = order.order.split(".");
  const decoded = JSON.parse(Buffer.from(payload, "base64url").toString());
  decoded.amount = 0.01;
  const tampered = Buffer.from(JSON.stringify(decoded)).toString("base64url") + "." + signature;
  for (const token of [tampered, "malformed", "x.y", "", order.order + ".extra"]) {
    await assert.rejects(verifyCheckout({ transactionId: "12345", order: token }, env, neverFetch), { status: 400 });
  }
  await assert.rejects(verifyCheckout({ transactionId: "../payments", order: order.order }, env, neverFetch), { status: 400 });
  const now = Date.now;
  try {
    Date.now = () => now() + 25 * 60 * 60 * 1000;
    await assert.rejects(verifyCheckout({ transactionId: "12345", order: order.order }, env, neverFetch), { status: 400 });
  } finally { Date.now = now; }
  assert.equal(called, false);
});

const fixedRates = { async rate(currency) {
  const rate = { USD: 1, UGX: 3800, EUR: 0.92, JPY: 150 }[currency];
  return rate ? { rate, source: currency === "USD" ? "base" : "automatic", updatedAt: Date.now() } : null;
} };

test("UGX quotes round to whole shillings, EUR to cents, and unsupported charge currencies use USD", async () => {
  const ugx = await createQuote({ currency: "UGX" }, env, fixedRates);
  assert.equal(ugx.amount, 5700);
  assert.equal(ugx.currency, "UGX");
  assert.equal(ugx.displayAmount, 5700);
  assert.ok(ugx.expires > Date.now());
  assert.ok(ugx.expires <= Date.now() + 900000);
  const eur = await createQuote({ currency: "EUR" }, env, fixedRates);
  assert.equal(eur.amount, 1.38);
  const jpy = await createQuote({ currency: "JPY" }, env, fixedRates);
  assert.equal(jpy.displayAmount, 225);
  assert.equal(jpy.displayCurrency, "JPY");
  assert.equal(jpy.amount, 1.50);
  assert.equal(jpy.currency, "USD");
  assert.equal(roundedAmount(123.789, "UGX"), 124);
});

test("merchant currency configuration limits direct checkout and gives Uganda a useful default", async () => {
  const restricted = { ...env, FLW_CHECKOUT_CURRENCIES: "UGX, EUR, JPY, BAD" };
  const config = paymentConfig(restricted, "UG");
  assert.equal(config.suggestedCurrency, "UGX");
  assert.equal(config.currencies.find(item => item.code === "UGX").chargeable, true);
  assert.equal(config.currencies.find(item => item.code === "JPY").chargeable, false);
  assert.equal(config.currencies.find(item => item.code === "KES").chargeable, false);
  const quote = await createQuote({ currency: "EUR" }, { ...env, FLW_CHECKOUT_CURRENCIES: "USD" }, fixedRates);
  assert.equal(quote.currency, "USD");
  assert.equal(quote.displayCurrency, "EUR");
});

test("converted checkout locks the signed price and verifies UGX without re-fetching exchange rates", async () => {
  const quote = await createQuote({ currency: "UGX" }, env, fixedRates);
  let payload;
  const checkout = await createCheckout({ ...customer, quote: quote.token, amount: 1, currency: "USD" }, env, async (_url, options) => {
    payload = JSON.parse(options.body);
    return response({ link: "https://checkout-v2.dev-flutterwave.com/v3/hosted/pay/test" });
  });
  assert.equal(payload.amount, quote.amount);
  assert.equal(payload.currency, "UGX");
  const order = new URL(payload.redirect_url).searchParams.get("order");
  const paid = { id: 123, tx_ref: checkout.reference, amount: quote.amount, currency: "UGX", status: "successful", customer: { email: customer.email } };
  const result = await verifyCheckout({ transactionId: "123", order }, env, async () => response(paid));
  assert.deepEqual(result.payment, { amount: 5700, currency: "UGX" });
  for (const changes of [{ currency: "USD" }, { amount: 5699 }]) {
    await assert.rejects(verifyCheckout({ transactionId: "123", order }, env, async () => response({ ...paid, ...changes })), { status: 409 });
  }
  await assert.rejects(verifyCheckout({ transactionId: "123", order: quote.token }, env), { status: 400 });
  await assert.rejects(createCheckout({ ...customer, quote: order }, env), { status: 400 });
});

test("currency conversion cannot be requested without a valid, unexpired server quote", async () => {
  await assert.rejects(createCheckout({ ...customer, currency: "UGX", amount: 1 }, env), { status: 400 });
  await assert.rejects(createQuote({ currency: "BAD" }, env, fixedRates), { status: 400 });
  await assert.rejects(createQuote({ currency: "UGX" }, env, { async rate() { return null; } }), { status: 503 });
  const quote = await createQuote({ currency: "UGX" }, env, fixedRates);
  const [payload, signature] = quote.token.split(".");
  const decoded = JSON.parse(Buffer.from(payload, "base64url"));
  decoded.amount = 1;
  const forged = Buffer.from(JSON.stringify(decoded)).toString("base64url") + "." + signature;
  await assert.rejects(createCheckout({ ...customer, quote: forged }, env), { status: 400 });
  const now = Date.now;
  try {
    Date.now = () => now() + 16 * 60 * 1000;
    await assert.rejects(createCheckout({ ...customer, quote: quote.token }, env), { status: 400 });
  } finally { Date.now = now; }
});

test("automatic rates are cached, shared by concurrent requests and fall back to manual rates on outage", async () => {
  let time = Date.now();
  let calls = 0;
  let offline = false;
  const data = { result: "success", base_code: "USD", time_last_update_unix: Math.floor(time / 1000), rates: { USD: 1, UGX: 3800 } };
  const service = createRateService({ now: () => time, fetcher: async () => {
    calls++;
    if (offline) throw new Error("Offline");
    return new Response(JSON.stringify(data));
  } });
  const [one, two] = await Promise.all([service.rate("UGX", env), service.rate("UGX", env)]);
  assert.equal(calls, 1);
  assert.equal(one.rate, two.rate);
  assert.equal(one.source, "automatic");
  offline = true;
  time += 2 * 60 * 60 * 1000;
  assert.equal((await service.rate("UGX", env)).rate, 3800);
  time += 4 * 24 * 60 * 60 * 1000;
  const manual = await service.rate("UGX", { FX_MANUAL_RATES: '{"UGX":3900}' });
  assert.equal(manual.rate, 3900);
  assert.equal(manual.source, "manual");
  assert.equal(await service.rate("UGX", { FX_MANUAL_RATES: '{"UGX":0}' }), null);
  assert.equal(await service.rate("UGX", { FX_MANUAL_RATES: "not json" }), null);
  assert.equal((await service.rate("USD", env)).rate, 1);
});

test("invalid or stale rate feed cannot set checkout prices", async () => {
  for (const changes of [ { base_code: "EUR" }, { time_last_update_unix: 1 }, { result: "error" }, { rates: { USD: 2, UGX: 1 } } ]) {
    const service = createRateService({ fetcher: async () => new Response(JSON.stringify({ result: "success", base_code: "USD",
      time_last_update_unix: Math.floor(Date.now() / 1000), rates: { USD: 1, UGX: 3800 }, ...changes })) });
    assert.equal(await service.rate("UGX", env), null);
  }
});

test("local-currency UI shows the quoted amount and submits its token", async () => {
  let submitted;
  const page = await paymentPage("", async (url, options) => url.endsWith("config")
    ? { ready: true, sandbox: true, plan: PREMIUM, suggestedCurrency: "UGX", currencies: [{ code: "USD", chargeable: true }, { code: "UGX", chargeable: true }] }
    : (submitted = JSON.parse(options.body), { link: "https://checkout-v2.dev-flutterwave.com/v3/hosted/pay/test" }),
    async currency => ({ token: "signed-ugx-quote", amount: 5700, currency, displayAmount: 5700, displayCurrency: currency,
      source: "automatic", rate: 3800, updatedAt: Date.now(), expires: Date.now() + 900000 }));
  assert.match(page.element("orderTotal").textContent, /UGX/);
  assert.match(page.element("orderTotal").textContent, /5,700/);
  page.element("customerName").value = customer.name;
  page.element("customerEmail").value = customer.email;
  await page.element("paymentForm").events.submit({ preventDefault() {} });
  assert.equal(submitted.quote, "signed-ugx-quote");
  assert.equal(submitted.amount, undefined);
});

test("failed exchange rate lookup blocks payment and offers an explicit USD fallback", async () => {
  const page = await paymentPage("", async () => ({ ready: true, sandbox: true, plan: PREMIUM, suggestedCurrency: "UGX",
    currencies: [{ code: "USD", chargeable: true }, { code: "UGX", chargeable: true }] }), async () => new Response(JSON.stringify({ error: "Rate unavailable" }), { status: 503 }));
  assert.equal(page.element("payButton").disabled, true);
  assert.equal(page.element("useUsd").hidden, false);
  assert.match(page.element("quoteStatus").textContent, /Rate unavailable/);
});

test("USD fallback estimates and verified local-currency payments are labeled correctly", async () => {
  const page = await paymentPage("", async () => ({ ready: true, sandbox: true, plan: PREMIUM, suggestedCurrency: "JPY", currencies: [{ code: "JPY", chargeable: false }] }),
    async () => ({ token: "signed-estimate", amount: 1.50, currency: "USD", displayAmount: 225, displayCurrency: "JPY", source: "automatic", rate: 150, updatedAt: Date.now(), expires: Date.now() + 900000 }));
  assert.match(page.element("quoteStatus").textContent, /Checkout is in USD/);
  assert.match(page.element("orderTotal").textContent, /USD/);
  const verified = await paymentPage("?order=token&transaction_id=123", async url => url.endsWith("config")
    ? { ready: true, sandbox: true, plan: PREMIUM }
    : { verified: true, sandbox: true, reference: "ugx-order", payment: { amount: 5700, currency: "UGX" } });
  assert.match(verified.element("paymentStatus").textContent, /UGX/);
  assert.doesNotMatch(verified.element("paymentStatus").textContent, /1.50/);
});

test("a slower quote response cannot overwrite a newer currency selection", async () => {
  let finishUgx;
  const makeQuote = currency => ({ token: currency + "-quote", amount: currency === "EUR" ? 1.38 : 1.50,
    currency, displayCurrency: currency, displayAmount: 1.50, source: "base", rate: 1, expires: Date.now() + 900000 });
  const page = await paymentPage("", async () => ({ ready: true, sandbox: true, plan: PREMIUM }), currency =>
    currency === "UGX" ? new Promise(resolve => { finishUgx = resolve; }) : Promise.resolve(makeQuote(currency)));
  page.element("paymentCurrency").value = "UGX";
  const slow = page.element("paymentCurrency").events.change();
  assert.equal(page.element("payButton").disabled, true);
  page.element("paymentCurrency").value = "EUR";
  await page.element("paymentCurrency").events.change();
  finishUgx(makeQuote("UGX"));
  await slow;
  assert.match(page.element("orderTotal").textContent, /EUR/);
  assert.doesNotMatch(page.element("orderTotal").textContent, /UGX/);
  assert.equal(page.element("payButton").disabled, false);
});

test("valid edge-cached rates avoid an upstream request", async () => {
  const data = { result: "success", base_code: "USD", time_last_update_unix: Math.floor(Date.now() / 1000), rates: { USD: 1, UGX: 3800 } };
  const service = createRateService({
    edgeCache: { async match() { return new Response(JSON.stringify(data)); } },
    fetcher: async () => { throw new Error("The cache should satisfy this request"); }
  });
  assert.equal((await service.rate("UGX", env)).rate, 3800);
});

test('Pages checkout rejects cross-origin and oversized requests before contacting the gateway', async () => {
  const {onRequest} = await import('../functions/api/payments/[[path]].js');
  const url = 'https://soma.test/api/payments/checkout';
  const submit = (body, headers = {}) => onRequest({request: new Request(url, {method:'POST', body, headers}), env:{}, params:{path:['checkout']}});
  const foreign = await submit('{}', {origin:'https://other.test'});
  assert.equal(foreign.status, 403);
  const oversized = await submit(JSON.stringify({name:'x'.repeat(33 * 1024)}));
  assert.equal(oversized.status, 413);
  assert.equal(oversized.headers.get('cache-control'), 'no-store');
  assert.equal((await submit('{')).status, 400);
});


test('individual and school monthly/yearly prices are signed and verified for the selected plan',async()=>{
 const prices={'individual-monthly':1.5,'individual-yearly':15,'school-monthly':8,'school-yearly':80};
 for(const [plan,amount] of Object.entries(prices)){
  const quote=await createQuote({currency:'USD',plan},env,fixedRates);
  assert.equal(quote.amount,amount);
  let payload;
  const checkout=await createCheckout({...customer,quote:quote.token},env,async(url,options)=>{
   payload=JSON.parse(options.body);return response({link:'https://checkout.flutterwave.com/test'});
  });
  assert.equal(payload.amount,amount);
  const token=new URL(payload.redirect_url).searchParams.get('order');
  const result=await verifyCheckout({order:token,transactionId:'123'},env,async()=>response({
   id:123,status:'successful',tx_ref:checkout.reference,amount,currency:'USD',customer:{email:customer.email}
  }));
  assert.equal(result.plan.id,plan);assert.equal(result.plan.amount,amount);
  if(plan.startsWith('school'))assert.equal(result.plan.teachers,20);
 }
 await assert.rejects(createQuote({currency:'USD',plan:'cheap-plan'},env,fixedRates),{status:400});
});

test('school plan link selects the annual price before requesting checkout',async()=>{
 const requests=[];
 const page=await paymentPage('?plan=school-yearly',async()=>({ready:true,sandbox:true,plan:PREMIUM,plans:Object.values(PLANS)}),
   async(currency,input)=>{
    requests.push(input);
    return {token:'school-quote',amount:80,currency,displayAmount:80,displayCurrency:currency,source:'base',expires:Date.now()+900000};
   });
 assert.equal(requests[0].plan,'school-yearly');
 assert.equal(page.element('paymentPlan').value,'school-yearly');
 assert.match(page.element('planPrice').textContent,/80/);
 assert.equal(page.element('planPeriod').textContent,'per year');
});
