import { NextResponse } from "next/server";
import { decodeOrder } from "../../../../lib/order";
import { createCheckout, widgetScriptUrl } from "../../../../lib/axcess";
import { enabledMethods, type PayMethod } from "../../../../lib/methods";
import { baseUrl } from "../../../../lib/baseurl";
import { env } from "../../../../lib/env";
import { channelFor } from "../../../../lib/vendors";
import { methodsFor } from "../../../../lib/preview";

/**
 * Stap 5: betaling klaarzetten bij AxcessMS (Repayd via ACI) voor een plek die al in Bókun vastgehouden wordt.
 * Bedrag en valuta komen uit het ondertekende order-token (dus uit Bókun), nooit uit de browser.
 * Na betalen: /api/axcess/result controleert de betaling en bevestigt pas dan in Bókun.
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const method = String(b.method || "") as PayMethod;
  if (!enabledMethods().includes(method)) return NextResponse.json({ ok: false, error: "method" }, { status: 400 });
  let order;
  try { order = decodeOrder(String(b.order || "")); } catch { return NextResponse.json({ ok: false, error: "expired" }, { status: 400 }); }
  if (order.provider !== "axcess") return NextResponse.json({ ok: false, error: "provider" }, { status: 400 });
  const wantCur = method === "card" ? "USD" : "EUR";
  if (order.currency !== wantCur) return NextResponse.json({ ok: false, error: "currency" }, { status: 409 });

  const d = order.d || ({} as NonNullable<typeof order.d>);
  const ch = channelFor(d.activityId);
  if (!methodsFor(d.activityId).includes(method)) return NextResponse.json({ ok: false, error: "method" }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
  try {
    const { checkoutId } = await createCheckout({
      amount: order.amount, currency: order.currency, merchantTransactionId: order.confirmationCode, method, entityId: ch.entityId,
      customer: { firstname: d.firstname || "", surname: d.surname || "", email: d.email || "", phone: d.phone, country: (d.country || "NL").toUpperCase(), ip },
    });
    // Checkout-pagina om naar terug te keren als de betaling mislukt (alleen eigen paden).
    const ret = typeof b.ret === "string" && /^\/(preview|embed)\/\d+\/checkout(\?|$)/.test(b.ret) ? b.ret.slice(0, 1500) : "";
    const back = typeof b.back === "string" && /^https?:\/\//.test(b.back) ? b.back.slice(0, 500) : "";
    const lang = ["nl", "de"].includes(b.lang) ? String(b.lang) : "";
    return NextResponse.json({
      ok: true,
      mode: /test/i.test(env("AXCESS_BASE_URL")) ? "test" : "live",
      amount: order.amount, currency: order.currency,
      scriptUrl: widgetScriptUrl(checkoutId),
      entityId: method === "googlepay" ? ch.entityId : undefined,
      brands: ({ card: "VISA MASTER DISCOVER DINERS", ideal: "IDEAL_VA", applepay: "APPLEPAY", googlepay: "GOOGLEPAY" } as Record<string, string>)[method],
      shopperResultUrl: `${baseUrl(req)}/api/axcess/result?order=${encodeURIComponent(String(b.order))}${back ? `&back=${encodeURIComponent(back)}` : ""}${ret ? `&ret=${encodeURIComponent(ret)}` : ""}${lang ? `&lang=${lang}` : ""}`,
    });
  } catch (err) {
    console.error("preview pay", err);
    return NextResponse.json({ ok: false, error: "failed" }, { status: 502 });
  }
}
