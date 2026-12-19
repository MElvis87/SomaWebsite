import {readJsonBody} from '../../../lib/soma-request-body.mjs';
import { paymentConfig, createQuote, createCheckout, verifyCheckout } from "../../../lib/flutterwave.mjs";

export async function onRequest({ request, env, params }) {
  const path = (params.path || []).join("/");
  const headers = { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
  try {
    if (request.method === "GET" && path === "config") return reply(paymentConfig(env, request.cf?.country));
    if (request.method === "POST" && ["quote", "checkout", "verify"].includes(path)) {
      const origin = request.headers.get("origin");
      if (origin && origin !== new URL(request.url).origin) return reply({ error: "Use Soma on its own site." }, 403);
      const input = await readJsonBody(request, { strict: true, limit: 32 * 1024 });
      if (!input || typeof input !== "object" || Array.isArray(input)) return reply({ error: "Send payment details as an object." }, 400);
      const handlers = { quote: createQuote, checkout: createCheckout, verify: verifyCheckout };
      return reply(await handlers[path](input, env));
    }
    return reply({ error: "Payment route not found." }, 404);
  } catch (error) {
    return reply({ error: error.status ? error.message : "The payment service is temporarily unavailable." }, error.status || 500);
  }
}
