import { alertOps } from "../../../../lib/alert";
import { NextResponse } from "next/server";
import { confirmReserved, abortReserved, travelDocLinks } from "../../../../lib/bokun";
import { decodeOrder, encodeDocs } from "../../../../lib/order";
import { baseUrl } from "../../../../lib/baseurl";
import { getSession, getIntent } from "../../../../lib/stripe";

/**
 * Terugkomst na iDEAL via Stripe. We vertrouwen de redirect niet: we vragen de sessie zelf op bij Stripe,
 * controleren bedrag/valuta tegen de Bókun-reservering en bevestigen pas dan in Bókun.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  let docs = "";
  let reason = "";
  const token = url.searchParams.get("order") ?? "";
  const backRaw = url.searchParams.get("back") ?? "";
  const back = /^https?:\/\//.test(backRaw) ? backRaw.slice(0, 500) : "";
  const lang = ["nl", "de"].includes(url.searchParams.get("lang") || "") ? url.searchParams.get("lang")! : "";
  const ret = url.searchParams.get("ret") ?? "";
  const done = (status: string, code?: string) =>
    NextResponse.redirect(
      `${baseUrl(req)}/checkout/done?status=${status}${code ? `&code=${encodeURIComponent(code)}` : ""}${token ? `&t=${encodeURIComponent(token)}` : ""}${docs ? `&docs=${encodeURIComponent(docs)}` : ""}${reason && status !== "success" ? `&reason=${encodeURIComponent(reason)}` : ""}${back ? `&back=${encodeURIComponent(back)}` : ""}&pm=IDEAL${lang ? `&lang=${lang}` : ""}`,
    );

  let order;
  try { order = decodeOrder(token); } catch { return done("expired"); }
  const sid = url.searchParams.get("sid");
  const piId = url.searchParams.get("payment_intent");
  if (!sid && !piId) return done("error");

  let s: any;
  try {
    if (piId) {
      // Direct-naar-bank: PaymentIntent omzetten naar dezelfde vorm als een Checkout Session.
      const pi: any = await getIntent(piId);
      s = {
        client_reference_id: pi?.metadata?.booking,
        payment_status: pi?.status === "succeeded" ? "paid" : "unpaid",
        status: pi?.status === "succeeded" ? "complete" : pi?.status === "processing" ? "processing" : pi?.status === "canceled" ? "expired" : "open",
        amount_total: pi?.amount, currency: pi?.currency, payment_intent: pi?.id,
      };
    } else s = await getSession(sid!);
  } catch (err) { reason = String(err); return done("error"); }
  reason = `stripe ${s?.status}/${s?.payment_status}`;
  console.log("Stripe iDEAL resultaat", { sid, piId, status: s?.status, paid: s?.payment_status, amount: s?.amount_total, currency: s?.currency, ref: s?.client_reference_id });

  if (s?.client_reference_id !== order.confirmationCode) return done("error");

  if (s?.payment_status !== "paid") {
    if (url.searchParams.get("cancel") === "1" || s?.status === "expired" || s?.status === "open") {
      if (/^\/(preview|embed)\/\d+\/checkout(\?|$)/.test(ret) && Date.now() < order.expiresAt - 60_000) {
        return NextResponse.redirect(`${baseUrl(req)}${ret}${ret.includes("?") ? "&" : "?"}payfail=1`);
      }
      await abortReserved(order.confirmationCode).catch(() => {});
      return done("failed");
    }
    return done("pending", order.confirmationCode);
  }

  if (Number(s.amount_total) !== Math.round(order.amount * 100) || String(s.currency).toUpperCase() !== order.currency) {
    await alertOps("Bedrag wijkt af (Stripe iDEAL): niet bevestigd in Bókun", { boeking: order.confirmationCode, verwacht: `${order.amount} ${order.currency}`, betaald: `${s.amount_total / 100} ${s.currency}`, stripe: piId || sid });
    return done("error");
  }

  try {
    const confirmed = await confirmReserved(order.confirmationCode, {
      amount: order.bokunAmount ?? order.amount,
      currency: order.bokunCurrency ?? order.currency,
      transactionId: `STR-${s.payment_intent || piId || sid}`,
      cardBrand: "IDEAL",
    });
    const links = travelDocLinks(confirmed);
    if (links.tickets.length || links.invoice) docs = encodeDocs({ code: order.confirmationCode, ...links });
  } catch (err) {
    await alertOps("Betaald (Stripe iDEAL) maar NIET bevestigd in Bókun – direct opvolgen", { boeking: order.confirmationCode, bedrag: `${order.amount} ${order.currency}`, stripe: piId || sid, fout: String(err) });
    return done("attention", order.confirmationCode);
  }
  return done("success", order.confirmationCode);
}
