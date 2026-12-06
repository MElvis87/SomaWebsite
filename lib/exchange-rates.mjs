export const CHARGE_CURRENCIES = Object.freeze([
  "USD", "UGX", "KES", "TZS", "RWF", "NGN", "GHS", "ZAR", "ZMW", "XAF", "XOF", "EGP", "EUR", "GBP", "CAD", "COP"
]);
export const DISPLAY_CURRENCIES = Object.freeze([...new Set([
  ...CHARGE_CURRENCIES,
  ...(typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("currency") : ["AUD", "INR", "JPY", "CNY", "CHF", "BRL", "AED", "SAR"])
])].sort());

export function chargeCurrencies(env) {
  if (!env.FLW_CHECKOUT_CURRENCIES) return [...CHARGE_CURRENCIES];
  const requested = String(env.FLW_CHECKOUT_CURRENCIES).toUpperCase().split(",").map(value => value.trim());
  return [...new Set(["USD", ...requested.filter(value => CHARGE_CURRENCIES.includes(value))])];
}

export function roundedAmount(amount, currency) {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
  const multiplier = 10 ** digits;
  return Math.round((amount + Number.EPSILON) * multiplier) / multiplier;
}

const RATE_URL = "https://open.er-api.com/v6/latest/USD";
const DAY = 24 * 60 * 60 * 1000;

function validSnapshot(data, now) {
  const updatedAt = Number(data?.time_last_update_unix) * 1000;
  return data?.result === "success" && data.base_code === "USD" && data.rates?.USD === 1 &&
    Number.isFinite(updatedAt) && updatedAt <= now + 300000 && now - updatedAt < 3 * DAY;
}

// One upstream request per hour at most, shared by concurrent quotes. Pages also
// uses its edge cache, so fresh isolates need not fetch the rate feed again.
export function createRateService({ fetcher = (...args) => fetch(...args), now = () => Date.now(), edgeCache } = {}) {
  let snapshot;
  let refreshAt = 0;
  let retryAt = 0;
  let pending;
  const cacheKey = new Request("https://soma-fx-cache.invalid/usd-v1");

  async function load() {
    if (snapshot && now() < refreshAt && validSnapshot(snapshot, now())) return snapshot;
    if (now() < retryAt) return validSnapshot(snapshot, now()) ? snapshot : null;
    if (pending) return pending;
    pending = (async () => {
      try {
        const cache = edgeCache || globalThis.caches?.default;
        const cached = await cache?.match(cacheKey).catch(() => null);
        if (cached) {
          const data = await cached.json();
          if (validSnapshot(data, now())) {
            snapshot = data;
            refreshAt = now() + 60 * 60 * 1000;
            return snapshot;
          }
        }
        const response = await fetcher(RATE_URL, { signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("Rate service unavailable");
        const data = await response.json();
        if (!validSnapshot(data, now())) throw new Error("Invalid or outdated rates");
        snapshot = data;
        refreshAt = now() + 60 * 60 * 1000;
        await cache?.put(cacheKey, new Response(JSON.stringify(data), { headers: {
          "Content-Type": "application/json", "Cache-Control": "public, max-age=3600"
        } })).catch(() => {});
        return snapshot;
      } catch {
        retryAt = now() + 60000;
        return validSnapshot(snapshot, now()) ? snapshot : null;
      } finally { pending = null; }
    })();
    return pending;
  }

  return {
    async rate(currency, env) {
      if (currency === "USD") return { rate: 1, source: "base", updatedAt: null };
      const data = await load();
      const rate = data?.rates?.[currency];
      if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
        return { rate, source: "automatic", updatedAt: data.time_last_update_unix * 1000 };
      }
      let manual;
      try { manual = JSON.parse(env.FX_MANUAL_RATES || "{}")[currency]; } catch { /* An invalid fallback never sets a price. */ }
      if (typeof manual === "number" && Number.isFinite(manual) && manual > 0) {
        return { rate: manual, source: "manual", updatedAt: null };
      }
      return null;
    }
  };
}
