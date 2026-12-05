import { paymentConfig, createCheckout, verifyCheckout } from "../../../lib/flutterwave.mjs";

export async function onRequest({ request, env, params }) {
  const path = (params.path || []).join("/");
  const headers = { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store" };
  const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
  try {
    if (request.method === "GET" && path === "config") return reply(paymentConfig(env));
    if (request.method === "POST" && (path === "checkout" || path === "verify")) {
      let input;
      try { input = await request.json(); } catch { return reply({ error: "Send a valid JSON request." }, 400); }
      if (!input || typeof input !== "object") return reply({ error: "Send payment details as an object." }, 400);
      return reply(await (path === "checkout" ? createCheckout(input, env) : verifyCheckout(input, env)));
    }
    return reply({ error: "Payment route not found." }, 404);
  } catch (error) {
    return reply({ error: error.status ? error.message : "The payment service is temporarily unavailable." }, error.status || 500);
  }
}
