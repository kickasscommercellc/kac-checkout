import { NextResponse } from "next/server";
import { isValidPhoneNumber, parsePhoneNumber } from "libphonenumber-js";
import { loadPreview, loadQuestions, previewAllowed, reservePreview, allIn } from "../../../../lib/preview";
import { abortReserved } from "../../../../lib/bokun";
import { encodeOrder, decodeOrder } from "../../../../lib/order";
import { usdToEur } from "../../../../lib/fx";
import { pickLang } from "../../../../lib/i18n";

/**
 * Stap 4: plek in Bókun vasthouden zodra de klant naar "Payment" gaat.
 * Alles (slot, prijzen, extra's, vragen) wordt server-side opnieuw uit Bókun gehaald; de browser levert alleen keuzes.
 * Een eerdere reservering (bv. na Edit of promocode) wordt eerst vrijgegeven.
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id);
  if (!previewAllowed(id)) return NextResponse.json({ ok: false, error: "not_allowed" }, { status: 403 });

  // Vorige reservering van deze klant vrijgeven (alleen met geldig ondertekend token).
  if (typeof b.prev === "string" && b.prev) {
    try { await abortReserved(decodeOrder(b.prev).confirmationCode); } catch { /* al verlopen of vrijgegeven */ }
  }

  const c = b.contact || {};
  const first = String(c.first || "").trim().slice(0, 80), last = String(c.last || "").trim().slice(0, 80);
  const email = String(c.email || "").trim().slice(0, 200), cc = String(c.cc || "").slice(0, 2);
  const phoneRaw = String(c.phone || "").slice(0, 40);
  if (!first || !last || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ ok: false, error: "contact" }, { status: 400 });
  let phone = "";
  try { if (isValidPhoneNumber(phoneRaw, cc as never)) phone = parsePhoneNumber(phoneRaw, cc as never).number; } catch { /* */ }
  if (!phone) return NextResponse.json({ ok: false, error: "phone" }, { status: 400 });

  // Taal van de klant: Bókun-boeking (mails, tickets) in dezelfde taal.
  const lang = pickLang(b.lang);
  try {
    const p = await loadPreview(id);
    const date = String(b.d || "");
    const slot = p.slots.find((s) => s.date === date && s.time === b.t);
    if (!slot) return NextResponse.json({ ok: false, error: "unavailable" }, { status: 409 });
    const qty: Record<number, number> = Object.fromEntries(Object.entries(b.qty || {}).map(([k, v]) => [Number(k), Math.max(0, Math.min(50, Number(v) || 0))]));
    if (!Object.values(qty).some((n) => n > 0)) return NextResponse.json({ ok: false, error: "people" }, { status: 400 });
    const extras = (Array.isArray(b.extras) ? b.extras : [])
      .map((e: any) => ({ id: Number(e.id), n: Math.max(0, Math.min(50, Number(e.n) || 0)), perPerson: !!p.extras.find((x) => x.id === Number(e.id))?.perPerson }))
      .filter((e: any) => e.n > 0 && p.extras.some((x) => x.id === e.id && !x.included));
    // Alleen antwoorden op vragen die Bókun voor dit slot echt stelt.
    const qs = await loadQuestions(id, p.rateId, date, slot.startTimeId, qty);
    const given: Record<string, string> = b.answers || {};
    const answers = qs.flatMap((q) => { const value = String(given[q.id] ?? "").slice(0, 2000); return [{ scope: (q.scope || "activity") as "main" | "activity" | "passenger" | "pdetail", id: q.id, value }, ...(q.alias || []).map((x) => ({ ...x, value }))]; });
    if (qs.some((q) => q.required && !String(given[q.id] ?? "").trim())) return NextResponse.json({ ok: false, error: "questions" }, { status: 400 });
    const code = String(b.promo || "").trim().slice(0, 40);
    const promoCode = code && /^[\w-]+$/.test(code) ? code : undefined;

    // Bókun altijd in USD: dan geldt precies de prijs die in Bókun staat (Bókun's eigen EUR-prijzen kunnen afwijken).
    // iDEAL en wallets betalen in EUR: wij rekenen het all-in USD-bedrag om tegen de ECB-koers.
    const r = await reservePreview({ id, rateId: p.rateId, date, startTimeId: slot.startTimeId, qty, extras, promoCode, contact: { first, last, email, phone }, answers, currency: "USD", lang });
    // Klant betaalt all-in (Bókun-bedrag + fee); in Bókun wordt het Bókun-bedrag bevestigd (keuze A).
    // De checkout telt all-in per persoon op; scheelt dat een paar cent met all-in over het totaal, dan geldt het getoonde bedrag.
    const allin = Math.round(r.total * 100) / 100; // Bókun totalDue, fee zit er al in
    const shown = Number(b.shown);
    const usdCharge = Number.isFinite(shown) && Math.abs(shown - allin) <= 0.05 ? Math.round(shown * 100) / 100 : allin;
    const currency = b.currency === "EUR" ? "EUR" : "USD";
    let charge = usdCharge;
    if (currency === "EUR") {
      try { charge = (await usdToEur(usdCharge)).eur; }
      catch (e) { await abortReserved(r.confirmationCode).catch(() => {}); throw e; }
    }
    const order = encodeOrder({
      confirmationCode: r.confirmationCode, amount: charge, bokunAmount: r.total, bokunCurrency: r.currency, currency, provider: "axcess",
      vendor: process.env.VENDOR_ID || "", expiresAt: Date.now() + 28 * 60 * 1000,
      d: { activityId: String(id), title: p.title, date, startTime: slot.time, pax: Object.values(qty).reduce((a, n) => a + n, 0), meeting: p.meeting ? { name: p.meeting.name, address: p.meeting.address, lat: p.meeting.lat, lng: p.meeting.lng } : null, email, firstname: first, surname: last, country: cc, phone },
    });
    return NextResponse.json({ ok: true, order, ref: r.confirmationCode, total: charge, currency });
  } catch (err) {
    console.error("preview reserve", err);
    const msg = err instanceof Error ? err.message : String(err);
    const unavailable = /availab|sold|capacity|no seats|not enough/i.test(msg);
    // Tijdelijk (Blue Bay-test): korte foutreden mee voor diagnose, zonder sleutels of URL's.
    const detail = msg.replace(/https?:\/\/\S+/g, "").replace(/[A-Za-z0-9]{24,}/g, "…").slice(0, 300);
    return NextResponse.json({ ok: false, error: unavailable ? "unavailable" : "failed", detail }, { status: unavailable ? 409 : 502 });
  }
}
