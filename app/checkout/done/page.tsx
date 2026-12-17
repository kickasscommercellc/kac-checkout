import "../../book/book.css";
import "./done.css";
import "./done2.css";
import "./done3.css";
import { headers } from "next/headers";
import Upsell from "./Upsell";
import MeetLink from "./MeetLink";
import AutoCheck from "./AutoCheck";
import { loadPreview } from "../../../lib/preview";
import { placeFor } from "../../../lib/places";
import { enabledMethods } from "../../../lib/methods";
import { channelFor } from "../../../lib/vendors";
import { readOrderForDisplay, readDocs } from "../../../lib/order";
import { UPSELL, PRODUCTS_DEMO, BUNDLE_DEMO } from "../../../lib/upsell";
import { googleCalendarUrl, directionsUrl, placeText } from "../../../lib/calendar";
import { pickLang, t as tr, LOCALE_GB } from "../../../lib/i18n";

// Toon per status; de teksten staan per taal in lib/i18n (status).
const TONE: Record<string, "ok" | "wait" | "bad"> = { success: "ok", review: "wait", pending: "wait", attention: "wait", failed: "bad", expired: "bad", error: "bad" };


const Ico = {
  ticket: <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5V10a2 2 0 0 0 0 4v2.5A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5V14a2 2 0 0 0 0-4zM14 6v12" />,
  invoice: <path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5" />,
  calendar: <path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-12A1.5 1.5 0 0 1 5 5zM3.5 10h17M8 3v4M16 3v4" />,
  directions: <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z" />,
};
const Icon = ({ k }: { k: keyof typeof Ico }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{Ico[k]}</svg>
);

const DEMO = {
  confirmationCode: "DEMO-123456", amount: 178, currency: "USD", provider: "axcess" as const, vendor: "demo", expiresAt: 0,
  d: { activityId: "1167909" as string | undefined, title: "Watertaxi To Klein Bonaire (and return)", date: "2026-12-12", startTime: "10:00", pax: 2, durationMin: 150, email: "you@example.com", firstname: "Demo", surname: "Guest", country: "US" as string, meeting: { name: "Harbour Village Marina", address: "Kaya Gobernador N. Debrot, Kralendijk, Bonaire", lat: 12.1636, lng: -68.2797 } },
};

const WHATSAPP = process.env.SUPPORT_WHATSAPP?.replace(/[^\d]/g, "") || "";
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || "info@kickasscommerce.com";

export default async function Done({ searchParams }: { searchParams: Promise<{ status?: string; code?: string; reason?: string; t?: string; demo?: string; docs?: string; added?: string; addfail?: string; back?: string; pm?: string; cid?: string; n?: string; ret?: string; lang?: string; pv?: string }> }) {
  const sp = await searchParams;
  const demo = sp.demo === "1";
  const { status = "error", reason, t } = sp;
  const code = demo ? "DEMO-123456" : sp.code;
  const lang = pickLang(sp.lang, (await headers()).get("accept-language"));
  const L = tr(lang);
  const key = TONE[status] ? status : "error";
  const m = { title: L.status[key][0], text: L.status[key][1], tone: TONE[key] };
  const loc = LOCALE_GB[lang];
  // ?demo=1 toont voorbeeldgegevens, alleen om het ontwerp te bekijken.
  // Preview-demo: gegevens die de bezoeker in de demo koos (?pv=…), anders vaste voorbeeldgegevens.
  const pv = demo && sp.pv ? (() => { try { return JSON.parse(Buffer.from(sp.pv!.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")); } catch { return null; } })() : null;
  const DEMO_PV = pv ? {
    ...DEMO, amount: Number(pv.am) || DEMO.amount, currency: pv.c === "EUR" ? "EUR" : "USD",
    d: { ...DEMO.d, activityId: pv.a ? String(pv.a) : DEMO.d.activityId, title: String(pv.ti || DEMO.d.title).slice(0, 200), date: /^\d{4}-\d{2}-\d{2}$/.test(pv.d || "") ? pv.d : DEMO.d.date, startTime: /^\d{1,2}:\d{2}$/.test(pv.t || "") ? pv.t : DEMO.d.startTime, pax: Number(pv.p) || DEMO.d.pax, email: /^[^@\s<>]+@[^@\s<>]+$/.test(pv.e || "") ? pv.e : DEMO.d.email, firstname: String(pv.f || "Demo").slice(0, 60), surname: String(pv.s || "Guest").slice(0, 60), meeting: undefined as any },
  } : DEMO;
  const o = demo ? DEMO_PV : t ? readOrderForDisplay(t) : null;
  const d = o && code && o.confirmationCode === code ? o.d : undefined;
  const paid = m.tone !== "bad";
  const docs = demo ? { code: "DEMO", tickets: ["#"], invoice: "#" } : sp.docs ? readDocs(sp.docs) : null;
  const docUrl = (kind: string, i = 0) => (demo ? "#" : `/api/docs?d=${encodeURIComponent(sp.docs!)}&kind=${kind}&i=${i}${lang !== "en" ? `&lang=${lang}` : ""}`);
  const dir = d ? directionsUrl(d) : null;
  const wa = WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi! Question about my booking ${code ?? ""}`.trim())}` : null;
  const dateText = d ? new Date(d.date + "T12:00:00Z").toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";
  const shortDate = d ? new Date(d.date + "T12:00:00Z").toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "";
  // Agenda: Apple-apparaten krijgen het .ics-bestand, de rest Google Calendar.
  const ua = (await headers()).get("user-agent") || "";
  const apple = /iPhone|iPad|Macintosh/.test(ua);
  const actions: { label: string; icon: "ticket" | "invoice" | "calendar" | "directions"; href: string; ext?: boolean }[] = [];
  if (paid && docs) {
    docs.tickets.forEach((_, i) => actions.push({ label: docs.tickets.length > 1 ? L.ticketN(i + 1) : L.ticket, icon: "ticket", href: docUrl("ticket", i) }));
    if (docs.invoice) actions.push({ label: L.invoice, icon: "invoice", href: docUrl("invoice") });
  }
  if (paid && d && code) {
    actions.push(apple ? { label: L.calendar, icon: "calendar", href: demo ? "#" : `/api/calendar?t=${encodeURIComponent(t!)}${lang !== "en" ? `&lang=${lang}` : ""}` } : { label: L.calendar, icon: "calendar", href: googleCalendarUrl(d, code, lang), ext: true });
    if (dir) actions.push({ label: L.directions, icon: "directions", href: dir, ext: true });
  }
  // "Try again": terug naar dezelfde activiteit en datum (gastgegevens staan nog in de browser).
  const od = o?.d;
  const STATEMENT_NAME = channelFor(od?.activityId).descriptor;
  // Partnerpagina waar de klant vandaan kwam (widget): daar ook "Try again" en "Back to ...".
  const partner = sp.back && /^https?:\/\//.test(sp.back) ? sp.back : "";
  const partnerHost = (() => { try { return partner ? new URL(partner).hostname.replace(/^www\./, "") : ""; } catch { return ""; } })();
  const retryUrl = partner || (od?.activityId ? `/preview/${encodeURIComponent(od.activityId)}?date=${encodeURIComponent(od.date)}${lang !== "en" ? `&lang=${lang}` : ""}` : "https://www.kickasscommerce.com");

  // Terugkeer-URL na een upsell-betaling (zelfde pagina, zonder oude added/addfail).
  const back = "/checkout/done?" + new URLSearchParams(Object.entries(sp).filter(([k, v]) => typeof v === "string" && k !== "added" && k !== "addfail") as [string, string][]).toString();
  const money = o ? new Intl.NumberFormat("en-US", { style: "currency", currency: o.currency }).format(o.amount) : "";

  // Gegevens van de activiteit (ophaalpunt, annulering) uit Bókun, voor "Good to know".
  const act = paid && od?.activityId ? await loadPreview(Number(od.activityId), lang).catch(() => null) : null;
  const meet = act?.meeting || d?.meeting || null;
  const place = od?.activityId ? placeFor(Number(od.activityId)) : null;
  const gkey = process.env.GOOGLE_MAPS_KEY;
  const mapSrc = gkey && (place || meet?.lat) ? `https://www.google.com/maps/embed/v1/place?key=${gkey}&q=${encodeURIComponent(place ? place.q : `${meet!.lat},${meet!.lng}`)}${place ? `&center=${place.lat},${place.lng}` : ""}&zoom=17` : null;
  const mapsLink = place ? `https://maps.google.com/?cid=${place.cid}` : dir;
  // Gratis annuleren tot: starttijd min het aantal uren uit Bókun (lokale tijd van de activiteit).
  const cancelUntil = (() => {
    if (!act?.freeCancelHours || !d?.date) return "";
    const [h, mi] = (d.startTime || "00:00").split(":").map(Number);
    const t0 = Date.UTC(+d.date.slice(0, 4), +d.date.slice(5, 7) - 1, +d.date.slice(8, 10), h, mi) - act.freeCancelHours * 3600e3;
    const x = new Date(t0);
    return `${x.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}, ${x.toISOString().slice(11, 16)}`;
  })();
  const cancelTitle = cancelUntil ? L.freeCancellationTitle : act?.cancelLines?.[0] || "";
  const METHOD: Record<string, string> = { IDEAL_VA: "iDEAL", IDEAL: "iDEAL", VISA: "Visa", MASTER: "Mastercard", MAESTRO: "Maestro", DISCOVER: "Discover", DINERS: "Diners", AMEX: "Amex", APPLEPAY: "Apple Pay", GOOGLEPAY: "Google Pay" };
  const method = demo ? (pv?.m ? ({ ideal: "iDEAL", card: "Credit / debit card", applepay: "Apple Pay", googlepay: "Google Pay" } as Record<string, string>)[pv.m] || "iDEAL" : "iDEAL") : sp.pm ? METHOD[sp.pm] || sp.pm : "";
  const mail = `mailto:${SUPPORT_EMAIL}${code ? `?subject=${encodeURIComponent("Booking " + code)}` : ""}`;

  if (m.tone === "ok") {
    const tickets = actions.filter((x) => x.icon === "ticket");
    const invoice = actions.find((x) => x.icon === "invoice");
    const cal = actions.find((x) => x.icon === "calendar");
    const btns = [...tickets.map((x) => ({ ...x, e: "🎟" })), ...(cal ? [{ ...cal, label: L.addToCalendar, e: "📅" }] : [])];
    return (
      <main className="kac kv3" style={{ ["--kv3-show" as string]: JSON.stringify(L.showMap), ["--kv3-hide" as string]: JSON.stringify(L.hideMap) }}>
        {demo && <div className="kv3-flag">{L.exampleConfirmation}</div>}
        <div className="kv3-page">
          <div className="kv3-head">
            <span className="kv3-ck" aria-hidden><svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
            <h1>{L.booked}</h1>
            <p>{d?.email ? L.confirmationSentTo(d.email) : L.confirmationOnWay}</p>
          </div>

          <div className="kv3-card kv3-rows">
            {d && <div className="kv3-row"><span>{L.experience}</span><b>{d.title}</b></div>}
            {d && <div className="kv3-row"><span>{L.date}</span><b>{[shortDate, d.startTime].filter(Boolean).join(" · ")}</b></div>}
            {d?.pax ? <div className="kv3-row"><span>{L.guests}</span><b>{d.pax}</b></div> : null}
            {code && <div className="kv3-row"><span>{L.bookingRef}</span><b>{code}</b></div>}
            {o && <div className="kv3-row kv3-paid"><span>{L.paid}</span><b>{money}</b><small>{L.statementAs(STATEMENT_NAME)}</small></div>}
            {method && <div className="kv3-row"><span>{L.method}</span><b>{method}</b></div>}
          </div>

          <div className="kv3-acts" style={{ gridTemplateColumns: `repeat(${btns.length + (meet ? 1 : 0) + (invoice ? 1 : 0)}, 1fr)` }}>
            {btns.map((x, i) => (
              <a key={x.label} className={"kv3-act" + (i === 0 && x.icon === "ticket" ? " main" : "")} href={x.href} {...(x.ext || x.icon === "ticket" ? { target: "_blank", rel: "noopener" } : {})}><i>{x.e}</i>{x.label}</a>
            ))}
            {meet && <MeetLink className="kv3-act"><i>📍</i>{L.meetingPoint}</MeetLink>}
            {invoice && <a className="kv3-act" href={invoice.href} target="_blank" rel="noopener"><i>📄</i>{L.invoice}</a>}
          </div>

          {(meet || cancelTitle || act?.bring?.length) && (
            <div className="kv3-card">
              <h2>{L.goodToKnow}</h2>
              {meet && (
                <details className="kv3-it kv3-meet" id="meet">
                  <summary>
                    <span className="kv3-ico">📍</span>
                    <div><b>{L.meetingPoint}</b><span>{meet.name || meet.address}</span></div>
                    <em className="kv3-tog" />
                  </summary>
                  {mapSrc ? (
                    <div className="kv3-map"><iframe src={mapSrc} title={L.meetingPoint} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen /></div>
                  ) : null}
                  {mapsLink && <a className="kv3-maplink" href={mapsLink} target="_blank" rel="noopener">{L.openInMaps}</a>}
                </details>
              )}
              {cancelTitle && (
                <div className="kv3-it">
                  <span className="kv3-ico blue">↩</span>
                  <div><b>{cancelTitle}</b><span>{cancelUntil ? L.fullRefundUntil(cancelUntil) : act?.cancelLines?.[1] || ""}</span></div>
                </div>
              )}
              {act?.bring?.length ? (
                <div className="kv3-it">
                  <span className="kv3-ico">📋</span>
                  <div><b>{L.whatToBring}</b><span>{act.bring.join(" · ")}</span></div>
                </div>
              ) : null}
            </div>
          )}

          {/* "You Might Also Like" (Earnie): voorlopig alleen in de demo, tot de echte producten klaar zijn. */}
          {demo && !pv && (
            <Upsell
              products={PRODUCTS_DEMO}
              bundle={BUNDLE_DEMO}
              t={t}
              demo={demo}
              back={back}
              added={sp.added}
              addfail={sp.addfail === "1"}
              pickup={d ? `${shortDate}${d.meeting?.name ? " · " + d.meeting.name : ""}` : ""}
              country={d?.country}
              methods={enabledMethods()}
            />
          )}

          {partner && <div className="kv3-back"><a href={partner} target="_top">{L.backToSite(partnerHost)}</a></div>}
        </div>
      </main>
    );
  }

  // In behandeling (ontwerp 1) en verlopen (wekker): zelfde opbouw als de bevestigingspagina, met gele box.
  if (m.tone === "wait" || status === "expired") {
    const exp = status === "expired";
    // Pending: elke 35 s opnieuw de status opvragen, maximaal 10 keer (~6 min).
    const tries = Number(sp.n ?? 0) || 0;
    const recheck = status === "pending" && sp.cid && t && tries < 10
      ? `/api/axcess/result?${new URLSearchParams({ id: sp.cid, order: t, n: String(tries + 1), ...(sp.ret ? { ret: sp.ret } : {}), ...(partner ? { back: partner } : {}), ...(lang !== "en" ? { lang } : {}) }).toString()}`
      : "";
    return (
      <main className="kac kv3">
        <div className="kv3-page">
          <div className="kv3-head">
            {exp ? (
              <span className="kv3-ck kv3-alarm" aria-hidden><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="7" /><path d="M12 10v3l2 1.5M4.5 4.5 2.5 6.5M19.5 4.5l2 2M7 20l-1.5 1.5M17 20l1.5 1.5" /></svg></span>
            ) : (
              <span className="kv3-spin" aria-hidden />
            )}
            <h1>{exp ? L.status.expired[0] : L.confirming}</h1>
            <p>{exp ? L.status.expired[1] : L.usuallyMinute}</p>
          </div>
          <div className="kv3-note">
            {exp ? <><b>{L.bookAgain[0]}</b>{L.bookAgain[1]}</> : <><b>{L.dontBookAgain[0]}</b>{L.dontBookAgain[1]}</>}
          </div>
          {recheck && <AutoCheck href={recheck} lang={lang} />}
          {d && (
            <div className="kv3-card kv3-rows">
              <div className="kv3-row"><span>{L.experience}</span><b>{d.title}</b></div>
              <div className="kv3-row"><span>{L.date}</span><b>{[shortDate, d.startTime].filter(Boolean).join(" · ")}</b></div>
              {d.pax ? <div className="kv3-row"><span>{L.guests}</span><b>{d.pax}</b></div> : null}
              {!exp && code && <div className="kv3-row"><span>{L.bookingRef}</span><b>{code}</b></div>}
            </div>
          )}
          {exp ? (
            <a className="kv3-btn" href={retryUrl} target={partner ? "_top" : undefined}>{L.checkAvailability}</a>
          ) : (
            partner && <div className="kv3-back"><a href={partner} target="_top">{L.backToSite(partnerHost)}</a></div>
          )}
        </div>
      </main>
    );
  }

  const tone = (status === "expired" ? "info" : m.tone) as string;
  const icon = (tone as string) === "ok" ? "✓" : tone === "wait" ? "" : tone === "info" ? "" : "!";
  return (
    <main className="kac kv2">
      <div className="kv2-page">
        <div className="kv2-card">
          <div className="kv2-head">
            <span className={`kv2-ic ${tone}`} aria-hidden>
              {tone === "wait" || tone === "info" ? (
                <svg viewBox="0 0 24 24" width="26" height="26"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M12 9v4l2.5 1.5M9 2h6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              ) : icon === "✓" ? (
                <svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 7v6M12 16.5v.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg>
              )}
            </span>
            <h1>{(m.tone as string) === "ok" ? L.booked : m.title}</h1>
            <p>{(m.tone as string) === "ok" ? (d?.email ? L.confirmationSentTo(d.email) : L.confirmationOnWay) : m.text}</p>
          </div>

          {tone === "wait" && (
            <div className="kv2-alert">
              <b>{L.noNeedAgain[0]}</b>{L.noNeedAgain[1]}
            </div>
          )}

          {(d && (paid || status === "expired")) && (
            <div className="kv2-box">
              <div className="kv2-title">{d.title}</div>
              <div className="kv2-meta">{[d.date ? new Date(d.date + "T12:00:00Z").toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : null, d.startTime, d.pax ? L.nPeople(d.pax) : null].filter(Boolean).join(" · ")}</div>
              {placeText(d) && <div className="kv2-meta">{placeText(d)}</div>}
            </div>
          )}

          {paid && code && (
            <div className="kv2-box">
              <div className="kv2-row"><span>{L.bookingRef}</span><b>{code}</b></div>
              {o && <div className="kv2-row"><span>{L.paid}</span><b>{money}</b></div>}
              {o && <div className="kv2-stmt">{L.statementAs(STATEMENT_NAME)}</div>}
            </div>
          )}

          {(m.tone as string) === "ok" && actions.length > 0 && (
            <div className="kv2-acts" style={{ gridTemplateColumns: `repeat(${actions.length}, 1fr)` }}>
              {actions.map((x) => (
                <a key={x.label} className={"kv2-act" + (x.icon === "ticket" ? " main" : "")} href={x.href} {...(x.ext || x.icon === "ticket" ? { target: "_blank", rel: "noopener" } : {})}>
                  <Icon k={x.icon} />
                  {x.label}
                </a>
              ))}
            </div>
          )}

          {!paid && <a className="kv2-btn primary" href={retryUrl} target={partner ? "_top" : undefined}>{status === "expired" ? L.checkAvailability : L.tryAgain}</a>}
          {partner && <a className={"kv2-btn " + (paid ? "primary" : "")} href={partner} target="_top">{L.backToSite(partnerHost)}</a>}

          <div className="kv2-help">
            {L.questions}{" "}
            {wa && <><a href={wa} target="_blank" rel="noopener">{L.whatsappUs}</a>{" · "}</>}
            <a href={`mailto:${SUPPORT_EMAIL}${code ? `?subject=${encodeURIComponent("Booking " + code)}` : ""}`}>{L.emailUs}</a>
          </div>
          {!paid && reason && demo && <p className="kv2-tech">Technical info: {reason}</p>}
        </div>

        {(m.tone as string) === "ok" && demo && (
          <Upsell
            products={PRODUCTS_DEMO}
            bundle={BUNDLE_DEMO}
            t={t}
            demo={demo}
            back={back}
            added={sp.added}
            addfail={sp.addfail === "1"}
            pickup={d ? `${shortDate}${d.meeting?.name ? " · " + d.meeting.name : ""}` : ""}
            country={d?.country}
            methods={enabledMethods()}
          />
        )}

        {(m.tone as string) === "ok" && UPSELL.length > 0 && (
          <section className="kac-up">
            <h2>Complete your trip</h2>
            <div className="kac-up-grid">
              {UPSELL.map((u) => (
                <div key={u.id} className={"kac-card kac-up-card" + (u.embed ? " wide" : "")}>
                  <span className="kac-up-label">{u.label}</span>
                  <div className="kac-up-title">{u.title}</div>
                  {u.text && <p>{u.text}</p>}
                  {u.embed ? (
                    <iframe
                      title={u.title}
                      className="kac-up-frame"
                      style={{ height: u.height ?? 400 }}
                      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
                      referrerPolicy="no-referrer"
                      srcDoc={`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>body{margin:0;font-family:system-ui,sans-serif}</style></head><body>${u.embed}</body></html>`}
                    />
                  ) : (
                    u.href && <a className="kac-done-btn" href={u.href} target="_blank" rel="noopener sponsored">{u.cta ?? "View"}</a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

      </div>
    </main>
  );
}
