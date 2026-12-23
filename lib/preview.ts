import { enabledMethods } from "./methods";
// Data voor de preview-productpagina: haalt product + beschikbaarheid live uit Bókun en zet het om naar wat de pagina toont.
import { getActivity, getAvailability, getCheckoutOptions, reserveForExternalPayment, abortReserved, type BookingRequest } from "./bokun";
import { t as i18n, type Lang } from "./i18n";
import { placeFor } from "./places";

export const FEE_PERCENT = Number(process.env.FEE_PERCENT || "4.5");

/**
 * Prijs die de klant betaalt: Bókun-prijs plus de service & transaction fee
 * (in Bókun ingesteld als tax "excluded"; bij het boeken rekent Bókun die erbij: totalDue).
 * FEE_PERCENT gebruiken we alleen om in de uitleg het fee-deel te tonen.
 */
export function allIn(price: number): number {
  // Bókun-prijzen zijn zonder de service & transaction fee (tax "excluded", 4,5%); Bókun telt die er bij het boeken bij op.
  return Math.round(price * (1 + FEE_PERCENT / 100) * 100) / 100;
}

/** Pilot Blue Bay Bonaire: verkoopbare producten (de "Fill in availability"-producten zijn de agenda's achter de combo's). */
export const BLUEBAY_PRODUCTS: [number, string][] = [
  [1387091, "Test Tour 1 (test product, agreed with owner)"],
  [20924, 'Half Day Motor Boat Rental "Betty Boop"'],
  [20936, 'Full Day "Betty Boop"'],
  [692963, 'Half Day "Dutch" Sloep Rental Orange'],
  [692965, 'Full Day "Dutch" sloep Rental Orange'],
  [693987, 'Half Day "Dutch" Sloep boat Rental BLUE'],
  [694007, 'Full Day "Dutch" Sloep Rental BLUE'],
  [995855, "Half Day Yellow Sloep"],
  [995856, "Full Day Yellow Sloep"],
  [1079154, "The Hurricane (Half Day)"],
  [1141567, "The Hurricane (Full Day)"],
  [806207, "Watersports with a Private Captain in Bonaire"],
  [20376, "Sail, Snorkel & Dinner Cruise"],
  [76035, 'Original Dutch "Sloep" for 6 Persons'],
  [26761, 'Original "Dutch" sloep Orange for 6 persons'],
  [388246, 'Original "Dutch" sloep BLUE for 6 persons'],
];

export function previewAllowed(id: number): boolean {
  const list = [process.env.ALLOWED_ACTIVITY_IDS || "", process.env.PREVIEW_ACTIVITY_IDS || "1167909", BLUEBAY_PRODUCTS.map((p) => p[0]).join(",")].join(",");
  return list.split(",").map((s) => Number(s.trim())).filter(Boolean).includes(id);
}

/** Alleen eenvoudige opmaak uit Bókun-teksten laten staan (geen scripts, styles of event-attributen). */
export function cleanHtml(html: unknown): string {
  return String(html || "")
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, "")
    .replace(/<(?!\/?(p|br|ul|ol|li|b|strong|i|em)\b)[^>]*>/gi, "")
    .replace(/\s(on\w+|style|class|id)="[^"]*"/gi, "")
    .trim();
}

function decode(s: string): string {
  return s.replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function listItems(html: unknown): string[] {
  const s = String(html || "");
  const li = [...s.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1]);
  const parts = li.length ? li : s.split(/<br\s*\/?>|<\/p>|\n/i);
  return parts.map((p) => decode(p.replace(/<[^>]+>/g, "")).trim()).filter(Boolean);
}

export interface PreviewSlot { date: string; time: string; startTimeId?: number; available: number; prices: Record<number, number>; extraPrices?: Record<number, { perCategory: Record<number, number>; perUnit: number | null }> }
export interface PreviewExtra { id: number; title: string; information: string; perPerson: boolean; maxPerBooking: number; included: boolean; required: boolean }
export interface PreviewQuestion { alias?: { scope: "main" | "activity" | "passenger" | "pdetail"; id: string }[]; scope?: "main" | "activity" | "passenger" | "pdetail"; id: string; label: string; help?: string; placeholder?: string; required: boolean; type: string; options?: { label: string; value: string }[]; multiple?: boolean }
export interface PreviewData {
  id: number;
  title: string;
  description: string;
  photos: { large: string; thumb: string }[];
  rating: { score: number; count: number } | null;
  vendor: string | null;
  durationText: string;
  meeting: { name?: string; address?: string; lat?: number; lng?: number } | null;
  freeCancelHours: number | null;
  cancelText: string;
  cancelLines: string[];
  included: string[];
  bring: string[];
  important: string[];
  groupSize: string | null;
  maxPax: number | null;
  ages: string | null;
  comeBack: string | null;
  demo: string[]; // onderdelen die met voorbeeldtekst zijn gevuld omdat ze in Bókun leeg zijn
  categories: { id: number; title: string; isDefault: boolean }[];
  slots: PreviewSlot[];
  rateId: number | null;
  extras: PreviewExtra[];
  fromPrice: number | null;
}

export async function loadPreview(id: number, lang: Lang = "en"): Promise<PreviewData> {
  const L = i18n(lang);
  const BL = lang.toUpperCase();
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const start = ymd(new Date(Date.now() + 864e5));
  const end = ymd(new Date(Date.now() + 180 * 864e5));
  const [activity, avail] = await Promise.all([getActivity(id, BL), getAvailability(id, start, end, "USD", BL)]);
  const a = activity as any;
  const rateId = a.defaultRateId || a.rates?.[0]?.id;
  const rate = (a.rates || []).find((r: any) => r.id === rateId) || a.rates?.[0];

  const pick = (p: any, names: string[]) => names.map((n) => p?.derived?.find((d: any) => d.name === n)?.url).find(Boolean) || p?.originalUrl;
  const photos = [a.keyPhoto, ...(a.photos || [])]
    .filter(Boolean)
    .filter((p: any, i: number, arr: any[]) => arr.findIndex((q: any) => q.id === p.id) === i)
    .map((p: any) => {
      // Bókun-originelen staan op S3 (vaak meerdere MB); via hun beeld-CDN schalen zonder bij te snijden.
      const file = String(p?.originalUrl || pick(p, ["large"]) || "").split("?")[0].split("/").pop();
      const base = file ? `https://imgcdn.bokun.tools/${file}` : "";
      // Geen bijsnijden: alleen de breedte begrenzen, de verhouding blijft zoals de foto is.
      return { large: base ? `${base}?fm=auto&w=1600&q=80` : pick(p, ["large"]), thumb: base ? `${base}?fm=auto&w=480&q=70` : pick(p, ["preview", "thumbnail"]) };
    })
    .filter((p) => p.large);

  const tr = a.tripAdvisorReview || a.tripadvisorReview || null;
  const rating = tr && (tr.rating || tr.averageRating) ? { score: Number(tr.rating ?? tr.averageRating), count: Number(tr.numReviews ?? tr.reviewCount ?? 0) } : null;

  const rules = [...((rate?.cancellationPolicy || a.cancellationPolicy)?.penaltyRules || [])].sort((x: any, y: any) => (y.cutoffHours ?? 0) - (x.cutoffHours ?? 0));
  const cp = rate?.cancellationPolicy || a.cancellationPolicy;
  const freeCancelHours = cp?.policyType === "NON_REFUNDABLE" ? null : Number(cp?.simpleCutoffHours ?? cp?.cutoffHours ?? (rules.length ? rules[0].cutoffHours : 0)) || null;

  // Annuleringsregels in dezelfde bewoording als de Bókun-widget ("Refund if cancelled at least 1 day before the event").
  const span = L.span;
  const pct = (r: any) => Number(r?.percentage ?? r?.charge ?? 100);
  const cancelLines: string[] = [];
  if (cp?.policyType === "NON_REFUNDABLE") cancelLines.push(L.nonRefundable);
  else if (rules.length) {
    rules.forEach((r: any, i: number) => {
      const h = Number(r.cutoffHours ?? 0);
      const refund = i === 0 ? 100 : 100 - pct(rules[i - 1]);
      if (h > 0 && refund > 0) cancelLines.push(L.refundIfAtLeast(refund, span(h)));
    });
    const last = rules[rules.length - 1];
    if (Number(last.cutoffHours ?? 0) <= 0 && pct(last) < 100) cancelLines.push(pct(last) === 0 ? L.refundAnyTime : L.refundOnDay(100 - pct(last)));
  } else if (freeCancelHours) cancelLines.push(L.refundIfAtLeast(100, span(freeCancelHours)));
  if (!cancelLines.length) cancelLines.push(freeCancelHours ? L.refundIfAtLeast(100, span(freeCancelHours)) : L.nonRefundable);
  const cancelText = cancelLines.join(". ") + ".";
  const sp = a.startPoints?.[0];
  const adr = sp?.address;
  const geo = adr?.geoPoint || sp?.geoPoint || a.googlePlace?.geoLocationCenter;
  const meeting = sp || a.googlePlace
    ? { name: decode(String(sp?.title || a.googlePlace?.name || "")).replace(/^meeting point:\s*/i, ""), address: adr ? [adr.addressLine1, adr.city].filter(Boolean).join(", ") : undefined, lat: geo?.latitude ?? geo?.lat, lng: geo?.longitude ?? geo?.lng }
    : (() => { const pl = placeFor(id); return pl?.name ? { name: pl.name, address: pl.address, lat: pl.lat, lng: pl.lng } : null; })();

  const pricesFor = (s: any) => {
    const r = (s?.pricesByRate || []).find((p: any) => p.activityRateId === rateId) || s?.pricesByRate?.[0];
    const out: Record<number, number> = {};
    for (const c of r?.pricePerCategoryUnit || []) out[c.id] = Number(c.amount?.amount ?? 0);
    return out;
  };
  // Extra prijzen per tijdslot (per categorie of per stuk), zoals in de echte checkout (/api/availability).
  const extraPricesFor = (s: any) => {
    const r = (s?.pricesByRate || []).find((p: any) => p.activityRateId === rateId) || s?.pricesByRate?.[0];
    const out: Record<number, { perCategory: Record<number, number>; perUnit: number | null }> = {};
    for (const e of r?.extraPricePerCategoryUnit || []) out[e.id] = { perCategory: Object.fromEntries((e.prices || []).map((p: any) => [p.id, Number(p.amount?.amount ?? 0)])), perUnit: null };
    for (const e of r?.extraPricePerUnit || []) out[e.id] = { ...(out[e.id] || { perCategory: {} }), perUnit: Number(e.amount?.amount ?? 0) };
    return out;
  };
  const slots: PreviewSlot[] = (avail as any[])
    .filter((s) => !s.soldOut && !s.unavailable)
    .map((s) => ({ date: ymd(new Date(s.date)), time: s.startTime, startTimeId: s.startTimeId, available: s.unlimitedAvailability ? 99 : s.availabilityCount, prices: pricesFor(s), extraPrices: extraPricesFor(s) }));
  // Extra's uit Bókun: alleen die in het tarief zitten. OPTIONAL + PRICED_SEPARATELY = te kiezen, anders inbegrepen.
  const extras: PreviewExtra[] = (rate?.extraConfigs || [])
    .map((cfg: any) => {
      const e = (a.bookableExtras || []).find((x: any) => x.id === cfg.activityExtraId);
      if (!e) return null;
      return {
        id: e.id,
        title: decode(String(e.title || "").trim()),
        information: decode(cleanHtml(String(e.information || "")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()),
        perPerson: e.pricingType === "PER_PERSON" || cfg.pricedPerPerson === true,
        maxPerBooking: e.maxPerBooking || 0,
        included: cfg.pricingType === "INCLUDED_IN_PRICE" || cfg.selectionType !== "OPTIONAL",
        required: cfg.selectionType === "MANDATORY",
      };
    })
    .filter(Boolean) as PreviewExtra[];
  const categories = (a.pricingCategories || []).filter((c: any) => !c.internalUseOnly).map((c: any) => ({ id: c.id, title: c.title, isDefault: !!c.defaultCategory }));
  const mainCat = (categories.find((c: any) => c.isDefault) || categories[0])?.id;
  const mainPrices = slots.map((s) => s.prices[mainCat]).filter((n) => n > 0);

  // Preview: lege Bókun-velden tijdelijk vullen met voorbeeldtekst (gemarkeerd), zodat de klant het volledige ontwerp ziet.
  // Voorbeeldteksten (watertaxi) alleen voor de Caribe-demo, niet voor andere aanbieders.
  const fill = process.env.PREVIEW_DEMO_FILL !== "0" && id === 1167909;
  const demo: string[] = [];
  const orDemo = <T,>(v: T, empty: boolean, key: string, example: T): T => (empty && fill ? (demo.push(key), example) : v);
  const included = orDemo(listItems(a.included), !listItems(a.included).length, "included", L.demoIncluded);
  const important = orDemo(listItems(a.attention), !listItems(a.attention).length, "important", L.demoImportant);
  const maxPax = Number(a.maxPerBooking || a.maxParticipants || 0);
  const groupSize = orDemo(maxPax ? L.upToPeople(maxPax) : null, !maxPax, "groupSize", L.demoGroup);
  const minAge = Number(a.minAge || 0);
  const ages = orDemo(minAge ? L.minAge(minAge) : null, !minAge, "ages", L.demoAges);
  const comeBack = orDemo(null as string | null, true, "comeBack", L.demoComeBack);

  return {
    id,
    title: a.title,
    description: cleanHtml(a.description || a.excerpt),
    photos,
    rating,
    vendor: a.vendor?.title || null,
    durationText: a.durationText || "",
    meeting,
    freeCancelHours,
    cancelText,
    cancelLines,
    included,
    bring: listItems(a.requirements),
    important,
    groupSize,
    maxPax: maxPax || null,
    ages,
    comeBack,
    demo,
    categories,
    slots,
    rateId: rateId ?? null,
    extras,
    fromPrice: mainPrices.length ? allIn(Math.min(...mainPrices)) : null,
  };
}

export const TERMS_URL = process.env.TERMS_URL || "https://www.kickasscommerce.com/terms-conditions";
export const PRIVACY_URL = process.env.PRIVACY_URL || "https://www.kickasscommerce.com/privacy-cookies";


/**
 * Boekingsvragen van de aanbieder (bv. "At which accommodation are you staying?"), zoals Bókun ze in de checkout stelt.
 * Bron: Bókun checkout options voor dit tijdslot en deze deelnemers. Standaard contactvelden (naam, e-mail, telefoon) worden overgeslagen.
 */
const STANDARD_FIELDS = new Set(["firstName", "lastName", "email", "phoneNumber"]);
const PASSENGER_NAME = new Set(["firstName", "lastName"]);

export async function loadQuestions(id: number, rateId: number | null, date: string, startTimeId: number | undefined, qty: Record<number, number>, lang: Lang = "en"): Promise<PreviewQuestion[]> {
  if (!date) return [];
  const passengers = Object.entries(qty).flatMap(([cat, n]) => Array.from({ length: Number(n) || 0 }, () => ({ pricingCategoryId: Number(cat) })));
  try {
    const r: any = await getCheckoutOptions({
      mainContactDetails: [],
      activityBookings: [{ activityId: id, ...(rateId ? { rateId } : {}), ...(startTimeId ? { startTimeId } : {}), date, passengers }],
    }, "USD", lang.toUpperCase());
    const qs = r?.questions || {};
    const ab = (qs.activityBookings || [])[0] || {};
    const raw: any[] = [
      // Nieuwsbrief-vraag van Bókun overslaan: die staat al als schakelaar bij de contactgegevens.
      ...(qs.mainContactDetails || []).filter((q: any) => !STANDARD_FIELDS.has(q.questionId) && !/newsletter|news and offers|marketing/i.test(`${q.questionId} ${q.label}`)).map((q: any) => ({ ...q, _scope: "main" })),
      ...(ab.questions || []).map((q: any) => ({ ...q, _scope: "activity" })),
      // Vragen per passagier: één keer vragen en voor alle passagiers invullen. Naam per passagier vullen we zelf met de contactpersoon.
      ...((ab.passengers || [])[0]?.questions || []).map((q: any) => ({ ...q, _scope: "passenger" })),
      ...((ab.passengers || [])[0]?.passengerDetails || []).filter((q: any) => !PASSENGER_NAME.has(q.questionId)).map((q: any) => ({ ...q, _scope: "pdetail" })),
    ];
    const seen = new Set<string>();
    return raw
      .filter((q) => q?.questionId && !seen.has(q.questionId) && seen.add(q.questionId))
      .map((q) => ({
        scope: q._scope as "main" | "activity" | "passenger" | "pdetail",
        id: String(q.questionId),
        label: decode(String(q.label || q.title || q.questionId)),
        help: q.help ? decode(String(q.help)) : undefined,
        placeholder: q.placeholder || undefined,
        required: !!q.required,
        type: String(q.dataType || (q.selectFromOptions ? "OPTIONS" : "SHORT_TEXT")).toUpperCase(),
        options: (q.answerOptions || []).map((o: any) => ({ label: decode(String(o.label ?? o.value)), value: String(o.value ?? o.label) })),
        multiple: !!q.selectMultiple,
      }))
      // Zelfde vraag op twee niveaus (bv. boeking én passagier): één keer tonen, antwoord voor beide gebruiken.
      .reduce((list: PreviewQuestion[], q: PreviewQuestion) => {
        const twin = list.find((x) => x.label.trim().toLowerCase() === q.label.trim().toLowerCase() && x.type === q.type);
        if (twin) { twin.alias = [...(twin.alias || []), { scope: q.scope!, id: q.id }]; twin.required = twin.required || q.required; return list; }
        return [...list, q];
      }, []);
  } catch {
    return [];
  }
}

/**
 * Promocode controleren via Bókun: prijs opvragen (checkout options) met en zonder code; het verschil is de korting.
 * Bókun: BookingRequest.promoCode "applies if there are valid products for the given promo code in the booking request".
 */
export async function quotePromo(args: { id: number; rateId: number | null; date: string; startTimeId?: number; qty: Record<number, number>; extras: { id: number; perPerson: boolean; n: number }[]; code: string }) {
  const { id, rateId, date, startTimeId, qty, extras, code } = args;
  const perPerson = extras.filter((e) => e.perPerson && e.n > 0).map((e) => ({ extraId: e.id, quantity: 1 }));
  const perBooking = extras.filter((e) => !e.perPerson && e.n > 0).map((e) => ({ extraId: e.id, quantity: e.n }));
  const passengers = Object.entries(qty)
    .flatMap(([cat, n]) => Array.from({ length: Number(n) || 0 }, () => ({ pricingCategoryId: Number(cat), extras: [...perPerson] as { extraId: number; quantity: number }[] })))
    .map((p, i) => (i === 0 ? { ...p, extras: [...p.extras, ...perBooking] } : p));
  const req = (promoCode?: string) => ({
    mainContactDetails: [],
    activityBookings: [{ activityId: id, ...(rateId ? { rateId } : {}), ...(startTimeId ? { startTimeId } : {}), date, passengers }],
    ...(promoCode ? { promoCode } : {}),
  });
  const amountOf = (r: any): number | null => {
    const opts: any[] = r?.options || [];
    const o = opts.find((x) => x.type === "RESERVE_FOR_EXTERNAL_PAYMENT") || opts[0];
    const v = Number(o?.amount ?? o?.invoice?.totalAsMoney?.amount ?? o?.invoice?.total);
    return Number.isFinite(v) ? v : null;
  };
  const before = amountOf(await getCheckoutOptions(req(), "USD"));
  let after: number | null = null;
  try {
    after = amountOf(await getCheckoutOptions(req(code), "USD"));
  } catch {
    return { ok: false as const };
  }
  if (before === null || after === null || after >= before) return { ok: false as const };
  return { ok: true as const, discount: allIn(before - after) };
}


/** Passagiers + extra's in Bókun-vorm (per-persoon-extra's bij iedereen, per-boeking-extra's bij de eerste). */
function passengersFor(qty: Record<number, number>, extras: { id: number; perPerson: boolean; n: number }[]) {
  const perPerson = extras.filter((e) => e.perPerson && e.n > 0).map((e) => ({ extraId: e.id, quantity: 1 }));
  const perBooking = extras.filter((e) => !e.perPerson && e.n > 0).map((e) => ({ extraId: e.id, quantity: e.n }));
  return Object.entries(qty)
    .flatMap(([cat, n]) => Array.from({ length: Number(n) || 0 }, () => ({ pricingCategoryId: Number(cat), extras: [...perPerson] as { extraId: number; quantity: number }[] })))
    .map((p, i) => (i === 0 ? { ...p, extras: [...p.extras, ...perBooking] } : p));
}

/** Echte reservering aan of uit voor dit product (Vercel: RESERVE_ACTIVITY_IDS). ?reserve=1 zet het aan om te testen. */
/** Live testproducten met hun betaalmethodes (Blue Bay pilot: Test Tour 1, alleen kaart). */
export const LIVE_TEST: Record<number, string[]> = Object.fromEntries(BLUEBAY_PRODUCTS.map(([id]) => [id, id === 1387091 ? ["card", "googlepay", ...(process.env.STRIPE_SECRET_KEY ? ["ideal"] : [])] : ["card"]]));

/** Betaalmethodes voor dit product: testproduct → vaste lijst, anders PAYMENT_METHODS. */
export function methodsFor(id: number | string | undefined): string[] {
  const t = LIVE_TEST[Number(id)];
  return t || enabledMethods();
}

export function reserveEnabled(id: number, flag?: string): boolean {
  if (flag === "1") return true;
  if (LIVE_TEST[id]) return true;
  return (process.env.RESERVE_ACTIVITY_IDS || "").split(",").map((s) => Number(s.trim())).includes(id);
}

/**
 * Stap 4: plek echt vasthouden in Bókun (RESERVE_FOR_EXTERNAL_PAYMENT, max. 30 min).
 * Bedrag komt uit Bókun. Betalen + bevestigen volgt in stap 5.
 */
export async function reservePreview(args: {
  id: number; rateId: number | null; date: string; startTimeId?: number; qty: Record<number, number>;
  extras: { id: number; perPerson: boolean; n: number }[]; promoCode?: string;
  contact: { first: string; last: string; email: string; phone: string };
  answers: { scope: "main" | "activity" | "passenger" | "pdetail"; id: string; value: string }[];
  currency?: "USD" | "EUR";
  lang?: Lang;
}) {
  const { id, rateId, date, startTimeId, qty, extras, promoCode, contact, answers } = args;
  const currency = args.currency || "USD";
  const val = (a: { value: string }) => a.value.split("\n").map((v) => v.trim()).filter(Boolean);
  const booking: BookingRequest = {
    mainContactDetails: [
      { questionId: "firstName", values: [contact.first] },
      { questionId: "lastName", values: [contact.last] },
      { questionId: "email", values: [contact.email] },
      { questionId: "phoneNumber", values: [contact.phone] },
      ...answers.filter((a) => a.scope === "main" && a.value.trim()).map((a) => ({ questionId: a.id, values: val(a) })),
    ],
    activityBookings: [{
      activityId: id, ...(rateId ? { rateId } : {}), ...(startTimeId ? { startTimeId } : {}), date,
      passengers: passengersFor(qty, extras).map((p) => ({
        ...p,
        passengerDetails: [
          { questionId: "firstName", values: [contact.first] },
          { questionId: "lastName", values: [contact.last] },
          ...answers.filter((a) => a.scope === "pdetail" && a.value.trim()).map((a) => ({ questionId: a.id, values: val(a) })),
        ],
        answers: answers.filter((a) => a.scope === "passenger" && a.value.trim()).map((a) => ({ questionId: a.id, values: val(a) })),
      })),
      answers: answers.filter((a) => a.scope === "activity" && a.value.trim()).map((a) => ({ questionId: a.id, values: val(a) })),
    }],
    ...(promoCode ? { promoCode } : {}),
  };
  const { confirmationCode, raw } = await reserveForExternalPayment(booking, 0, currency, (args.lang || "en").toUpperCase());
  const b = raw?.booking ?? raw;
  // Te betalen = totalDue (incl. de excluded tax / fee), niet totalPrice (zonder fee).
  const total = Number(b?.totalDue ?? b?.invoice?.totalDueAsMoney?.amount ?? b?.totalPrice);
  if (!Number.isFinite(total) || total < 0) {
    await abortReserved(confirmationCode).catch(() => {});
    throw new Error("Geen totaalbedrag in Bókun-response");
  }
  const cur = String(b?.currency || currency);
  if (cur !== currency) {
    await abortReserved(confirmationCode).catch(() => {});
    throw new Error(`Bókun gaf ${cur} i.p.v. ${currency}: zet ${currency} aan op het booking channel`);
  }
  return { confirmationCode, total, currency: cur };
}
