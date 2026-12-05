// Shared by Express and Cloudflare Pages. Only test secret keys are accepted.
export const PREMIUM = Object.freeze({ amount: 2.99, currency: "USD", name: "Soma Premium", months: 1 });
const encoder = new TextEncoder();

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

export function paymentConfig(env) {
  let ready = true;
  try { secretKey(env); baseUrl(env); } catch { ready = false; }
  return { ready, sandbox: true, plan: PREMIUM };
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
async function readOrder(token, env) {
  try {
    if (typeof token !== "string" || token.length > 2048) throw new Error();
    const parts = token.split(".");
    if (parts.length !== 2) throw new Error();
    const valid = await crypto.subtle.verify("HMAC", await signingKey(env), fromBase64(parts[1]), encoder.encode(parts[0]));
    if (!valid) throw new Error();
    const order = JSON.parse(new TextDecoder().decode(fromBase64(parts[0])));
    if (order.expires <= Date.now() || order.amount !== PREMIUM.amount || order.currency !== PREMIUM.currency) throw new Error();
    return order;
  } catch {
    throw new PaymentError("This checkout session is invalid or expired. Please start a new test payment.");
  }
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
  const order = {
    reference: "soma-test-" + crypto.randomUUID(), email,
    amount: PREMIUM.amount, currency: PREMIUM.currency,
    expires: Date.now() + 24 * 60 * 60 * 1000
  };
  const token = await signOrder(order, env);
  const callback = new URL("/payment.html", origin);
  callback.searchParams.set("order", token);
  const data = await flutterwave("payments", env, {
    method: "POST",
    body: JSON.stringify({
      tx_ref: order.reference, amount: order.amount, currency: order.currency,
      redirect_url: callback.href, customer: { email, name }, payment_options: "card",
      session_duration: 30, max_retry_attempt: 3,
      customizations: { title: "Soma Premium — Test payment", description: "One month of Premium (sandbox, no automatic renewal)" }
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

export async function verifyCheckout(input, env, fetcher) {
  secretKey(env);
  if (!input || typeof input !== "object") throw new PaymentError("Send valid verification details.");
  const order = await readOrder(input.order, env);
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
  return { verified: true, sandbox: true, reference: order.reference, plan: PREMIUM };
}
