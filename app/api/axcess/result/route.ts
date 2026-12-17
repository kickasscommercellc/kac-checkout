import { alertOps } from "../../../../lib/alert";
import { NextResponse } from "next/server";
import { confirmReserved, abortReserved, travelDocLinks } from "../../../../lib/bokun";
import { getPaymentStatus, classifyResultCode } from "../../../../lib/axcess";
import { decodeOrder, encodeDocs } from "../../../../lib/order";
import { baseUrl } from "../../../../lib/baseurl";
import { channelFor } from "../../../../lib/vendors";

/**
 * shopperResultUrl: hier komt de klant terug na iDEAL / Apple Pay / Google Pay.
 * We vertrouwen de redirect niet: we vragen de status zelf op bij AxcessMS.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  let reason = "";
  let docs = "";
  let pm = ""; // betaalmethode (merk) voor de bevestigingspagina
  const token = url.searchParams.get("order") ?? "";
  // Partnerpagina waar de klant vandaan kwam (alleen http(s)), voor de knop terug op de bevestigingspagina.
  const backRaw = url.searchParams.get("back") ?? "";
  const back = /^https?:\/\//.test(backRaw) ? backRaw.slice(0, 500) : "";
  const lang = ["nl", "de"].includes(url.searchParams.get("lang") || "") ? url.searchParams.get("lang")! : "";
  // Pending: laat de bevestigingspagina het later opnieuw proberen (cid = checkoutId, n = poging, ret = checkout).
  const tries = Math.min(Number(url.searchParams.get("n") ?? 0) || 0, 99);
  const retRaw = url.searchParams.get("ret") ?? "";
  const poll = (status: string) =>
    status === "pending" && url.searchParams.get("id")
      ? `&cid=${encodeURIComponent(url.searchParams.get("id")!)}&n=${tries}${retRaw ? `&ret=${encodeURIComponent(retRaw)}` : ""}`
      : "";
  const done = (status: string, code?: string) =>
    NextResponse.redirect(
      `${baseUrl(req)}/checkout/done?status=${status}${poll(status)}${code ? `&code=${encodeURIComponent(code)}` : ""}${token ? `&t=${encodeURIComponent(token)}` : ""}${docs ? `&docs=${encodeURIComponent(docs)}` : ""}${reason && !["success", "review"].includes(status) ? `&reason=${encodeURIComponent(reason)}` : ""}${back ? `&back=${encodeURIComponent(back)}` : ""}${pm ? `&pm=${encodeURIComponent(pm)}` : ""}${lang ? `&lang=${lang}` : ""}`,
    );

  let order;
  try {
    order = decodeOrder(url.searchParams.get("order") ?? "");
  } catch {
    return done("expired");
  }
  const checkoutId = url.searchParams.get("id");
  if (!checkoutId || order.provider !== "axcess") return done("error");

  const payment = await getPaymentStatus(checkoutId, channelFor(order.d?.activityId).entityId);
  const outcome = classifyResultCode(payment?.result?.code ?? "");
  pm = String(payment?.paymentBrand ?? "").replace(/[^\w]/g, "").slice(0, 20);
  const paramErrors = Array.isArray(payment?.result?.parameterErrors)
    ? " [" + payment.result.parameterErrors.map((e: any) => `${e.name}: ${e.message}`).join("; ") + "]"
    : "";
  reason = `${payment?.result?.code ?? "?"} ${payment?.result?.description ?? ""}${paramErrors}`.trim();
  console.log("AxcessMS resultaat", { checkoutId, outcome, reason, brand: payment?.paymentBrand, amount: payment?.amount, currency: payment?.currency });

  if (outcome === "pending") return done("pending", order.confirmationCode); // webhook rondt dit later af (fase d)
  if (outcome === "failed") {
    // Terug naar de checkout met de plek nog vast (klant probeert opnieuw of kiest een andere methode).
    const ret = url.searchParams.get("ret") ?? "";
    if (/^\/(preview|embed)\/\d+\/checkout(\?|$)/.test(ret) && Date.now() < order.expiresAt - 60_000) {
      return NextResponse.redirect(`${baseUrl(req)}${ret}${ret.includes("?") ? "&" : "?"}payfail=1`);
    }
    await abortReserved(order.confirmationCode).catch(() => {});
    return done("failed");
  }

  // Bedrag en valuta moeten exact overeenkomen met de Bókun-reservering.
  if (Number(payment.amount) !== order.amount || payment.currency !== order.currency) {
    await alertOps("Bedrag wijkt af: niet bevestigd in Bókun", { boeking: order.confirmationCode, verwacht: `${order.amount} ${order.currency}`, betaald: `${payment.amount} ${payment.currency}`, axcessId: payment.id });
    return done("error");
  }

  try {
    const confirmed = await confirmReserved(order.confirmationCode, {
      amount: order.bokunAmount ?? order.amount,
      currency: order.bokunCurrency ?? order.currency,
      transactionId: `AXC-${payment.id}`,
      cardBrand: payment.paymentBrand,
    });
    const links = travelDocLinks(confirmed);
    console.log("Bókun travelDocuments", { code: order.confirmationCode, keys: Object.keys((confirmed as any)?.travelDocuments ?? {}), links });
    if (links.tickets.length || links.invoice) docs = encodeDocs({ code: order.confirmationCode, ...links });
  } catch (err) {
    await alertOps("Betaald maar NIET bevestigd in Bókun – direct opvolgen", { boeking: order.confirmationCode, bedrag: `${order.amount} ${order.currency}`, axcessId: payment.id, fout: String(err) });
    return done("attention", order.confirmationCode);
  }
  return done(outcome === "review" ? "review" : "success", order.confirmationCode);
}
