import { loadPreview, loadQuestions, reserveEnabled, methodsFor, allIn, TERMS_URL, PRIVACY_URL } from "../../../../lib/preview";
import { channelFor } from "../../../../lib/vendors";
import CloseLink from "./CloseLink";
import { countryList, TOP_COUNTRIES } from "../../../../lib/countries";
import { getCountries, getCountryCallingCode } from "libphonenumber-js";
import { headers } from "next/headers";
import CheckoutForm, { type CkExtra } from "./CheckoutForm";
import SiteHeader from "../SiteHeader";
import { pickLang, t as tr, LOCALE } from "../../../../lib/i18n";

/** Checkout (gegevens, extra's, vragen, betalen + samenvatting). embed = in het venster van widget.js op de site van de partner. */
export default async function CheckoutView({ id, q, embed = false }: { id: number; q: Record<string, string>; embed?: boolean }) {
  const lang = pickLang(q.lang, (await headers()).get("accept-language"));
  const L = tr(lang);
  const p = await loadPreview(id, lang);
  const slot = p.slots.find((s) => s.date === q.d && s.time === q.t);
  const qty: Record<number, number> = Object.fromEntries(String(q.q || "").split(",").filter(Boolean).map((x) => x.split(":").map(Number)));
  const lines = p.categories.filter((c) => qty[c.id]).map((c) => ({ title: c.title, n: qty[c.id], sum: allIn(qty[c.id] * (slot?.prices[c.id] || 0)) }));
  const pax = Object.values(qty).reduce((a, b) => a + (Number(b) || 0), 0);
  // Prijs per extra (all-in): per persoon = gemiddelde over de gekozen deelnemers; per stuk = vaste prijs.
  const extras: CkExtra[] = p.extras.map((e) => {
    const ep = slot?.extraPrices?.[e.id];
    let unit = 0;
    if (e.perPerson && pax) unit = Object.entries(qty).reduce((a, [cat, n]) => a + (ep?.perCategory?.[Number(cat)] ?? ep?.perUnit ?? 0) * Number(n), 0) / pax;
    else unit = ep?.perUnit ?? Object.values(ep?.perCategory ?? {})[0] ?? 0;
    return { id: e.id, title: e.title, information: e.information, perPerson: e.perPerson, max: e.maxPerBooking, unit: allIn(unit), included: e.included };
  }).filter((e) => e.included || e.unit > 0);
  const questions = await loadQuestions(id, p.rateId, q.d, slot?.startTimeId, qty, lang);
  const when = q.d ? new Date(q.d + "T12:00:00") : null;
  const cancelByRaw = when && q.t && p.freeCancelHours ? new Date(new Date(`${q.d}T${q.t}:00`).getTime() - p.freeCancelHours * 3600e3) : null;
  // Termijn al verstreken: geen "gratis annuleren" meer tonen.
  const cancelBy = cancelByRaw && cancelByRaw.getTime() > Date.now() ? cancelByRaw : null;
  const fmt = (dt: Date, o: Intl.DateTimeFormatOptions) => dt.toLocaleDateString(LOCALE[lang], o);
  // Telefoon: landen met kengetal; standaardland = land van de bezoeker (Vercel), anders VS.
  const known = new Set(getCountries() as string[]);
  const phoneCountries = countryList().filter((c) => known.has(c.code)).map((c) => ({ ...c, dial: String(getCountryCallingCode(c.code as never)) }));
  const topPhone = TOP_COUNTRIES.map((code) => phoneCountries.find((p) => p.code === code)!).filter(Boolean);
  const ipc = (await headers()).get("x-vercel-ip-country") || "";
  const defaultCountry = known.has(ipc) ? ipc : "US";

  return (
    <div className={"pv ck" + (embed ? " ck-embed" : "")}>
      {/* Alleen in de preview; bij echte reserveringen (live) geen "er wordt niets geboekt"-melding. */}
      {!reserveEnabled(id, q.reserve) && <div className="pv-flag">{L.previewFlag}</div>}
      {!embed && <SiteHeader id={id} />}
      <CheckoutForm
        terms={TERMS_URL} privacy={PRIVACY_URL} cancelText={p.cancelText} statement={channelFor(id).descriptor}
        title={p.title} photo={p.photos[0]?.thumb} meeting={p.meeting?.name || undefined}
        whenText={when ? `${fmt(when, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · ${q.t}` : undefined}
        cancelByText={cancelBy ? L.cancelBy(cancelBy.toTimeString().slice(0, 5), fmt(cancelBy, { weekday: "short", month: "short", day: "numeric" })) : undefined}
        phoneCountries={phoneCountries} topPhone={topPhone} defaultCountry={defaultCountry}
        promoCtx={{ id, d: q.d || "", t: q.t || "", qty }}
        holdSeconds={Math.min(900, Math.max(5, Number(q.hold) || 900))}
        live={reserveEnabled(id, q.reserve)}
        methods={reserveEnabled(id, q.reserve) ? methodsFor(id) : undefined}
        backHref={embed ? "" : `/preview/${id}${lang !== "en" ? `?lang=${lang}` : ""}`}
        lang={lang}
        lines={lines} pax={pax} extras={extras} questions={questions}
        back={embed ? <CloseLink key="back">{L.backTo(p.title)}</CloseLink> : <a key="back" className="ck-back" href={`/preview/${id}${lang !== "en" ? `?lang=${lang}` : ""}`}>{L.backTo(p.title)}</a>}
      />
    </div>
  );
}
