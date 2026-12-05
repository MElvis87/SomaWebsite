import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { createCheckout, verifyCheckout, paymentConfig, PREMIUM } from "../lib/flutterwave.mjs";

const env = { FLW_SECRET_KEY: "FLWSECK_TEST-unit-test-only", APP_BASE_URL: "http://localhost:3000" };
const customer = { name: "Soma Learner", email: "learner@example.com" };
const response = data => new Response(JSON.stringify({ status: "success", data }));

async function checkout() {
  let payload;
  const result = await createCheckout({ ...customer, amount: 0.01, currency: "NGN" }, env, async (url, options) => {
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
  assert.equal(first.payload.amount, 2.99);
  assert.equal(first.payload.currency, "USD");
  assert.equal(first.payload.payment_options, "card");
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
async function paymentPage(query, api) {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, { hidden: ["paymentStatus", "retryVerification", "newPayment", "accountNext"].includes(id),
      disabled: id === "payButton", dataset: {}, events: {}, textContent: "", value: "",
      setAttribute(name, value) { this[name] = value; },
      addEventListener(name, action) { this.events[name] = action; } });
    return elements.get(id);
  };
  const body = { setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; }, getAttribute(name) { return this[name]; } };
  const navigations = [];
  const location = { protocol: "http:", pathname: "/payment.html", search: query, assign(url) { navigations.push(url); } };
  const context = {
    document: { body, getElementById: element }, location,
    window: { location, history: { replaceState() {} } },
    localStorage: { getItem() { return "light"; }, setItem() {} }, URL, URLSearchParams, AbortSignal,
    fetch: async (url, options) => {
      const result = await api(url, options);
      return result instanceof Response ? result : new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
    }
  };
  vm.runInNewContext(await readFile(new URL("../assets/js/soma-payment.js", import.meta.url), "utf8"), context);
  await new Promise(resolve => setImmediate(resolve));
  return { element, body, navigations };
}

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
    : { verified: true, sandbox: true, reference: "soma-test-reference" });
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
      amount: 2.99, currency: "USD", customer: { email: customer.email } });
  };
  const input = { transactionId: "12345", order: order.order };
  const result = await verifyCheckout(input, env, fetcher);
  assert.deepEqual(result, { verified: true, sandbox: true, reference: order.result.reference, plan: PREMIUM });
  assert.deepEqual(await verifyCheckout(input, env, fetcher), result);
});

test("failed, pending, underpaid, mismatched and cross-customer transactions cannot be verified", async t => {
  const order = await checkout();
  const valid = { id: 12345, status: "successful", tx_ref: order.result.reference,
    amount: 2.99, currency: "USD", customer: { email: customer.email } };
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
