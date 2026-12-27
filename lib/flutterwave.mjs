// Shared by Express and Cloudflare Pages. Only test secret keys are accepted.
import { DISPLAY_CURRENCIES, CHARGE_CURRENCIES, chargeCurrencies, roundedAmount, createRateService } from "./exchange-rates.mjs";
export const PLANS = Object.freeze({
 'individual-monthly':Object.freeze({id:'individual-monthly',amount:1.5,currency:'USD',name:'Premium Individual',months:1}),
 'individual-yearly':Object.freeze({id:'individual-yearly',amount:15,currency:'USD',name:'Premium Individual',months:12}),
 'school-monthly':Object.freeze({id:'school-monthly',amount:8,currency:'USD',name:'School / Institution',months:1,teachers:20}),
 'school-yearly':Object.freeze({id:'school-yearly',amount:80,currency:'USD',name:'School / Institution',months:12,teachers:20})
});
export const PREMIUM=PLANS['individual-monthly'];
function planFor(id){
 if(id===undefined)return PREMIUM;
 if(typeof id!=='string'||!Object.hasOwn(PLANS,id))throw new PaymentError('Choose an available plan.');
 return PLANS[id];
}
function orderPlan(order){
 if(order.planId)return planFor(order.planId);
 return order.baseAmount===2.99||(!order.baseAmount&&order.amount===2.99)?{...PREMIUM,amount:2.99}:PREMIUM;
}
const encoder = new TextEncoder();
const rateService = createRateService();

export class PaymentError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function secretKey(env) {
  const key = String(env.FLW_SECRET_KEY || "").trim();
  if (!/^FLWSECK_TEST-\S+$/.test(key)) {
    throw new PaymentError("Sandbox checkout is not configured. Add a Flutterwave v3 test secret key on the server.", 503);
  }
  return key;
}

function baseUrl(env) {
  let url;
  try { url = new URL(env.APP_BASE_URL); } catch {
    throw new PaymentError("Set APP_BASE_URL to the address where you open Soma.", 503);
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) {
    throw new PaymentError("APP_BASE_URL must use HTTPS, or http://localhost for local testing.", 503);
  }
  return url.origin;
}

export function paymentConfig(env, country = "") {
  let ready = true;
  try { secretKey(env); baseUrl(env); } catch { ready = false; }
  const enabled = chargeCurrencies(env);
  const local = { UG: "UGX", KE: "KES", TZ: "TZS", RW: "RWF", NG: "NGN", GH: "GHS", ZA: "ZAR", ZM: "ZMW", EG: "EGP", GB: "GBP", CA: "CAD", CO: "COP", AU: "AUD", IN: "INR", JP: "JPY", CN: "CNY", DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR" };
  return { ready, sandbox: true, plan: PREMIUM, plans:Object.values(PLANS), suggestedCurrency: local[country] || "USD",
    currencies: DISPLAY_CURRENCIES.map(code => ({ code, chargeable: enabled.includes(code) })) };
}

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64(value) {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
}
async function signingKey(env) {
  return crypto.subtle.importKey("raw", encoder.encode("soma-sandbox-order:" + secretKey(env)),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function signOrder(order, env) {
  const payload = toBase64(encoder.encode(JSON.stringify(order)));
  const signature = await crypto.subtle.sign("HMAC", await signingKey(env), encoder.encode(payload));
  return payload + "." + toBase64(new Uint8Array(signature));
}
async function readSigned(token, env) {
  try {
    if (typeof token !== "string" || token.length > 2048) throw new Error();
    const parts = token.split(".");
    if (parts.length !== 2) throw new Error();
    const valid = await crypto.subtle.verify("HMAC", await signingKey(env), fromBase64(parts[1]), encoder.encode(parts[0]));
    if (!valid) throw new Error();
    const order = JSON.parse(new TextDecoder().decode(fromBase64(parts[0])));
    if (!Number.isFinite(order.expires) || order.expires <= Date.now()) throw new Error();
    return order;
  } catch {
    throw new PaymentError("This checkout session is invalid or expired. Please start a new test payment.");
  }
}

function validMoney(amount, currency) {
  return CHARGE_CURRENCIES.includes(currency) && Number.isFinite(amount) && amount > 0 &&
    amount === roundedAmount(amount, currency);
}

async function readOrder(token, env) {
  const order = await readSigned(token, env);
  // Keep already-issued USD sandbox orders valid across deployment.
  const legacy = !order.kind && [PREMIUM.amount,2.99].includes(order.amount) && order.currency === PREMIUM.currency;
  if (!legacy && (order.kind !== "order" || (!order.planId?![PREMIUM.amount,2.99].includes(order.baseAmount):order.baseAmount!==planFor(order.planId).amount) ||
      order.baseCurrency !== PREMIUM.currency || !validMoney(order.amount, order.currency))) {
    throw new PaymentError("This checkout order is invalid. Please start a new test payment.");
  }
  return order;
}

export async function createQuote(input, env, rates = rateService) {
  secretKey(env);
  const currency = String(input?.currency || "USD").toUpperCase();
  if (!DISPLAY_CURRENCIES.includes(currency)) throw new PaymentError("Choose a valid currency from the list.");
  const plan=planFor(input?.plan);
  const conversion = await rates.rate(currency, env);
  if (!conversion) throw new PaymentError("A reliable exchange rate is unavailable for " + currency + ". Please choose USD or try again shortly.", 503);
  const direct = chargeCurrencies(env).includes(currency);
  const displayAmount = roundedAmount(plan.amount * conversion.rate, currency);
  if (!Number.isFinite(displayAmount) || displayAmount <= 0) throw new PaymentError("A valid converted price is unavailable. Please choose USD.", 503);
  const quote = {
    kind: "quote", planId:plan.id, baseAmount: plan.amount, baseCurrency: PREMIUM.currency,
    amount: direct ? displayAmount : plan.amount, currency: direct ? currency : "USD",
    displayAmount, displayCurrency: currency, rate: conversion.rate,
    source: conversion.source, updatedAt: conversion.updatedAt,
    expires: Date.now() + 15 * 60 * 1000
  };
  return { ...quote, token: await signOrder(quote, env) };
}

async function flutterwave(endpoint, env, options = {}, fetcher = fetch) {
  const key = secretKey(env);
  let response;
  try {
    response = await fetcher("https://api.flutterwave.com/v3/" + endpoint, {
      ...options,
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", Accept: "application/json" },
      signal: AbortSignal.timeout(20000)
    });
  } catch {
    throw new PaymentError("Could not connect to Flutterwave. Please try again shortly.", 503);
  }
  if (response.status === 401 || response.status === 403) {
    throw new PaymentError("Flutterwave rejected the configured test key. Check the server's FLW_SECRET_KEY against your V3 test secret key and redeploy.", 503);
  }
  let data;
  try { data = await response.json(); } catch {
    throw new PaymentError("Flutterwave returned an unreadable response (HTTP " + response.status + "). Please try again shortly.", 503);
  }
  if (response.status >= 500) {
    throw new PaymentError("Flutterwave is temporarily unavailable (HTTP " + response.status + "). Please try again shortly.", 503);
  }
  if (!response.ok || data?.status !== "success") {
    // Preserve useful provider validation errors without exposing the server key.
    const detail = typeof data?.message === "string" ? data.message
      .split(key).join("[redacted]")
      .replace(/FLW(?:SEC|PUB)K[^\s"'<>]*/gi, "[redacted]")
      .replace(/[\r\n\t]+/g, " ").slice(0, 240) : "Please check your test payment settings.";
    throw new PaymentError("Flutterwave could not complete this request: " + detail, 422);
  }
  if (!data.data || typeof data.data !== "object") throw new PaymentError("Flutterwave returned incomplete payment details. Please try again.", 503);
  return data.data;
}

export async function createCheckout(input, env, fetcher) {
  secretKey(env);
  const origin = baseUrl(env);
  if (!input || typeof input !== "object") throw new PaymentError("Send valid payment details.");
  const email = String(input.email || "").trim().toLowerCase();
  const name = String(input.name || "").trim().replace(/\s+/g, " ");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !name || name.length > 96) {
    throw new PaymentError("Enter your name and a valid email address.");
  }
  let plan=planFor(input.plan);
  let quote = { amount: plan.amount, currency: plan.currency,planId:plan.id };
  if (input.quote !== undefined) {
    quote = await readSigned(input.quote, env);
    plan=quote.planId?planFor(quote.planId):orderPlan(quote);
    if (quote.kind !== "quote" || quote.baseAmount !== plan.amount || quote.baseCurrency !== PREMIUM.currency ||
        !chargeCurrencies(env).includes(quote.currency) || !validMoney(quote.amount, quote.currency)) {
      throw new PaymentError("The price quote is invalid. Please refresh your price before paying.");
    }
  } else if (input.currency && input.currency !== "USD") {
    throw new PaymentError("Request a price quote before paying in another currency.");
  }
  const order = {
    kind: "order", ...(quote.baseAmount===2.99&&!quote.planId?{}:{planId:plan.id}), baseAmount: plan.amount, baseCurrency: PREMIUM.currency,
    reference: "soma-test-" + crypto.randomUUID(), email,
    amount: quote.amount, currency: quote.currency,
    expires: Date.now() + 24 * 60 * 60 * 1000
  };
  const token = await signOrder(order, env);
  const callback = new URL("/payment.html", origin);
  callback.searchParams.set("order", token);
  const data = await flutterwave("payments", env, {
    method: "POST",
    body: JSON.stringify({
      tx_ref: order.reference, amount: order.amount, currency: order.currency,
      // Omit payment_options so Flutterwave uses the merchant's enabled methods.
      // Flutterwave still filters those methods by the order's currency.
      redirect_url: callback.href, customer: { email, name },
      configuration: { session_duration: 30, max_retry_attempt: 3 },
      customizations: { title: plan.name+" - Test payment", description: plan.months+" month(s)"+(plan.teachers?" - up to "+plan.teachers+" teachers":"")+" (sandbox, no automatic renewal)" }
    })
  }, fetcher);
  let link;
  try { link = new URL(data.link); } catch { throw new PaymentError("Flutterwave returned an invalid checkout link.", 503); }
  const checkoutHosts = ["checkout.flutterwave.com", "checkout-v2.dev-flutterwave.com"];
  if (link.protocol !== "https:" || !checkoutHosts.includes(link.hostname) || link.username || link.password || link.port) {
    throw new PaymentError("Flutterwave returned an unexpected checkout address.", 503);
  }
  return { link: link.href, reference: order.reference };
}

export async function verifyCheckout(input, env, fetcher, expectedEmail) {
  secretKey(env);
  if (!input || typeof input !== "object") throw new PaymentError("Send valid verification details.");
  const order = await readOrder(input.order, env);
  if(expectedEmail&&order.email!==String(expectedEmail).trim().toLowerCase())throw new PaymentError("This payment belongs to a different account email.",403);
  const id = String(input.transactionId || "");
  if (!/^\d{1,20}$/.test(id)) throw new PaymentError("A valid Flutterwave transaction ID is required.");
  const transaction = await flutterwave("transactions/" + id + "/verify", env, {}, fetcher);
  if (transaction.status !== "successful" || String(transaction.id) !== id ||
      transaction.tx_ref !== order.reference || transaction.currency !== order.currency ||
      !Number.isFinite(Number(transaction.amount)) || Number(transaction.amount) < order.amount ||
      String(transaction.customer?.email || "").trim().toLowerCase() !== order.email) {
    throw new PaymentError("This payment has not been confirmed for your Premium order. You can retry verification.", 409);
  }
  // No real entitlement or recurring subscription is created by a test payment.
  return { verified: true, sandbox: true, reference: order.reference, plan: orderPlan(order),
    payment: { amount: order.amount, currency: order.currency } };
}
