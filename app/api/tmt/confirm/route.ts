import { alertOps } from "../../../../lib/alert";
import { NextResponse } from "next/server";
import { confirmReserved, travelDocLinks } from "../../../../lib/bokun";
import { tmtCheckTransaction } from "../../../../lib/tmt";
import { decodeOrder, encodeDocs } from "../../../../lib/order";

/**
 * Na de TMT-betaalpop-up (transaction_logged / transaction_result_available):
 * transactie zelf opvragen bij TMT (status, bedrag, valuta, kanaal, referentie), pas dan de Bókun-reservering bevestigen.
 * Directe verkoop: de modal draait zonder transactionType = purchase (geen autorisatie).
 */
export async function POST(req: Request) {
  const { order: token, transactionId } = (await req.json()) as { order: string; transactionId: string | number };
  let order;
  try {
    order = decodeOrder(token);
  } catch {
    return NextResponse.json({ state: "expired" }, { status: 400 });
  }
  if (order.provider !== "tmt") return NextResponse.json({ state: "error" }, { status: 400 });

  const done = (status: string, docs = "") =>
    `/checkout/done?status=${status}&code=${encodeURIComponent(order.confirmationCode)}&t=${encodeURIComponent(token)}${docs ? `&docs=${encodeURIComponent(docs)}` : ""}`;

  let check;
  try {
    check = await tmtCheckTransaction(String(transactionId), { amount: order.amount, currency: order.currency, reference: order.confirmationCode });
  } catch (err) {
    console.error("TMT check mislukt", { code: order.confirmationCode, transactionId, err: String(err) });
    return NextResponse.json({ state: "error" }, { status: 502 });
  }
  if (check.state === "pending") return NextResponse.json({ state: "pending" });
  if (check.state === "failed") return NextResponse.json({ state: "failed", status: check.status });
  if (check.state === "mismatch") {
    await alertOps("TMT-transactie klopt niet: niet bevestigd", { boeking: order.confirmationCode, tmtId: String(transactionId), reden: check.reason });
    return NextResponse.json({ state: "attention", redirect: done("attention") });
  }

  try {
    const confirmed = await confirmReserved(order.confirmationCode, {
      amount: order.bokunAmount ?? order.amount,
      currency: order.bokunCurrency ?? order.currency,
      transactionId: `TMT-${transactionId}`,
      cardBrand: ([] as unknown[]).concat(check.tx?.card_types ?? check.tx?.card_type ?? []).map(String)[0],
      last4: check.tx?.last_four_digits ? String(check.tx.last_four_digits) : undefined,
    });
    const links = travelDocLinks(confirmed);
    const docs = links.tickets.length || links.invoice ? encodeDocs({ code: order.confirmationCode, ...links }) : "";
    return NextResponse.json({ state: "complete", redirect: done("success", docs) });
  } catch (err) {
    await alertOps("Betaald maar NIET bevestigd in Bókun – direct opvolgen", { boeking: order.confirmationCode, tmtId: String(transactionId), fout: String(err) });
    return NextResponse.json({ state: "attention", redirect: done("attention") });
  }
}
