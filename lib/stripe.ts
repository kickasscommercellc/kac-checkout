/**
 * iDEAL via Stripe (Kick Ass Commerce LLC, US-account). Alleen iDEAL; kaart/wallets blijven via AxcessMS (Repayd).
 * Vercel: STRIPE_SECRET_KEY (sk_live_… of sk_test_…). Zonder sleutel staat iDEAL via Stripe uit.
 */
const API = "https://api.stripe.com/v1";

export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY;
export const stripeMode = () => (/^sk_test_/.test(process.env.STRIPE_SECRET_KEY || "") ? "test" : "live");

async function call(path: string, init: { method?: string; body?: Record<string, string> } = {}) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Ontbrekende instelling: STRIPE_SECRET_KEY");
  const r = await fetch(API + path, {
    method: init.method || "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: init.body ? new URLSearchParams(init.body).toString() : undefined,
    cache: "no-store",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Stripe ${r.status}: ${j?.error?.message || "fout"}`);
  return j;
}

export async function createIdealSession(a: {
  amount: number; currency: string; ref: string; title: string; email?: string; successUrl: string; cancelUrl: string; lang?: string;
}): Promise<{ id: string; url: string }> {
  const body: Record<string, string> = {
    mode: "payment",
    "payment_method_types[0]": "ideal",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": a.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(Math.round(a.amount * 100)),
    "line_items[0][price_data][product_data][name]": a.title.slice(0, 250) || `Booking ${a.ref}`,
    client_reference_id: a.ref,
    "metadata[booking]": a.ref,
    "payment_intent_data[metadata][booking]": a.ref,
    "payment_intent_data[description]": `Booking ${a.ref}`,
    success_url: a.successUrl,
    cancel_url: a.cancelUrl,
    locale: ["nl", "de"].includes(a.lang || "") ? a.lang! : "en",
  };
  if (a.email) body.customer_email = a.email;
  const s = await call("/checkout/sessions", { method: "POST", body });
  return { id: s.id, url: s.url };
}

export async function getSession(id: string) {
  return call(`/checkout/sessions/${encodeURIComponent(id)}`);
}
