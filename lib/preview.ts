// Data voor de preview-productpagina: haalt product + beschikbaarheid live uit Bókun en zet het om naar wat de pagina toont.
import { getActivity, getAvailability } from "./bokun";

export const FEE_PERCENT = Number(process.env.FEE_PERCENT || "4.5");

/** Prijs inclusief onze service & transaction fee, per persoon afgerond op centen. */
export function allIn(price: number): number {
  return Math.round(price * (1 + FEE_PERCENT / 100) * 100) / 100;
}

export function previewAllowed(id: number): boolean {
  const list = [process.env.ALLOWED_ACTIVITY_IDS || "", process.env.PREVIEW_ACTIVITY_IDS || "1167909"].join(",");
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

export interface PreviewSlot { date: string; time: string; available: number; prices: Record<number, number> }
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
  ages: string | null;
  comeBack: string | null;
  demo: string[]; // onderdelen die met voorbeeldtekst zijn gevuld omdat ze in Bókun leeg zijn
  categories: { id: number; title: string; isDefault: boolean }[];
  slots: PreviewSlot[];
  fromPrice: number | null;
}

export async function loadPreview(id: number): Promise<PreviewData> {
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const start = ymd(new Date(Date.now() + 864e5));
  const end = ymd(new Date(Date.now() + 180 * 864e5));
  const [activity, avail] = await Promise.all([getActivity(id), getAvailability(id, start, end, "USD")]);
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
  const span = (h: number) => (h % 24 === 0 ? `${h / 24} day${h === 24 ? "" : "s"}` : `${h} hour${h === 1 ? "" : "s"}`);
  const pct = (r: any) => Number(r?.percentage ?? r?.charge ?? 100);
  const cancelLines: string[] = [];
  if (cp?.policyType === "NON_REFUNDABLE") cancelLines.push("Non-refundable");
  else if (rules.length) {
    rules.forEach((r: any, i: number) => {
      const h = Number(r.cutoffHours ?? 0);
      const refund = i === 0 ? 100 : 100 - pct(rules[i - 1]);
      if (h > 0 && refund > 0) cancelLines.push(`${refund === 100 ? "Refund" : `${refund}% refund`} if cancelled at least ${span(h)} before the event`);
    });
    const last = rules[rules.length - 1];
    if (Number(last.cutoffHours ?? 0) <= 0 && pct(last) < 100) cancelLines.push(pct(last) === 0 ? "Refund if cancelled any time before the event" : `${100 - pct(last)}% refund if cancelled on the day of the event`);
  } else if (freeCancelHours) cancelLines.push(`Refund if cancelled at least ${span(freeCancelHours)} before the event`);
  if (!cancelLines.length) cancelLines.push(freeCancelHours ? `Refund if cancelled at least ${span(freeCancelHours)} before the event` : "Non-refundable");
  const cancelText = cancelLines.join(". ") + ".";
  const sp = a.startPoints?.[0];
  const adr = sp?.address;
  const geo = adr?.geoPoint || sp?.geoPoint || a.googlePlace?.geoLocationCenter;
  const meeting = sp || a.googlePlace
    ? { name: decode(String(sp?.title || a.googlePlace?.name || "")).replace(/^meeting point:\s*/i, ""), address: adr ? [adr.addressLine1, adr.city].filter(Boolean).join(", ") : undefined, lat: geo?.latitude ?? geo?.lat, lng: geo?.longitude ?? geo?.lng }
    : null;

  const pricesFor = (s: any) => {
    const r = (s?.pricesByRate || []).find((p: any) => p.activityRateId === rateId) || s?.pricesByRate?.[0];
    const out: Record<number, number> = {};
    for (const c of r?.pricePerCategoryUnit || []) out[c.id] = Number(c.amount?.amount ?? 0);
    return out;
  };
  const slots: PreviewSlot[] = (avail as any[])
    .filter((s) => !s.soldOut && !s.unavailable)
    .map((s) => ({ date: ymd(new Date(s.date)), time: s.startTime, available: s.unlimitedAvailability ? 99 : s.availabilityCount, prices: pricesFor(s) }));
  const categories = (a.pricingCategories || []).filter((c: any) => !c.internalUseOnly).map((c: any) => ({ id: c.id, title: c.title, isDefault: !!c.defaultCategory }));
  const mainCat = (categories.find((c: any) => c.isDefault) || categories[0])?.id;
  const mainPrices = slots.map((s) => s.prices[mainCat]).filter((n) => n > 0);

  // Preview: lege Bókun-velden tijdelijk vullen met voorbeeldtekst (gemarkeerd), zodat de klant het volledige ontwerp ziet.
  const fill = process.env.PREVIEW_DEMO_FILL !== "0";
  const demo: string[] = [];
  const orDemo = <T,>(v: T, empty: boolean, key: string, example: T): T => (empty && fill ? (demo.push(key), example) : v);
  const included = orDemo(listItems(a.included), !listItems(a.included).length, "included", ["Return boat trip", "Life jackets on board", "Choose your own return time"]);
  const important = orDemo(listItems(a.attention), !listItems(a.attention).length, "important", ["There are no shops or facilities on Klein Bonaire", "Bring enough water, food and reef-safe sunscreen"]);
  const maxPax = Number(a.maxPerBooking || a.maxParticipants || 0);
  const groupSize = orDemo(maxPax ? `Up to ${maxPax} people per booking` : null, !maxPax, "groupSize", "Up to 20 people per booking");
  const minAge = Number(a.minAge || 0);
  const ages = orDemo(minAge ? `Minimum age ${minAge}` : null, !minAge, "ages", "All ages welcome");
  const comeBack = orDemo(null as string | null, true, "comeBack", "Return boats every hour until 16:45");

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
    ages,
    comeBack,
    demo,
    categories,
    slots,
    fromPrice: mainPrices.length ? allIn(Math.min(...mainPrices)) : null,
  };
}

export const TERMS_URL = process.env.TERMS_URL || "https://www.kickasscommerce.com/terms-conditions";
export const PRIVACY_URL = process.env.PRIVACY_URL || "https://www.kickasscommerce.com/privacy-cookies";
