"use client";
import "../book.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";

/**
 * Boekingsflow (eerste functionele versie, neutrale stijl):
 * 0 Kies  → 1 Gegevens → 2 Betalen → bevestiging (/checkout/done)
 * Prijzen en beschikbaarheid komen live uit Bókun; het te betalen bedrag komt bij reserveren uit Bókun.
 */
type ExtraPrice = Record<number, { perCategory: Record<number, number>; perUnit: number | null }>;
type Slot = { date: string; startTime: string; startTimeId: number; available: number; prices: { USD: Record<number, number>; EUR: Record<number, number> }; extraPrices: { USD: ExtraPrice; EUR: ExtraPrice } };
type Extra = { id: number; title: string; information: string; perPerson: boolean; maxPerBooking: number; included: boolean; required: boolean };
type Info = { visitorCountry?: string | null; id: number; title: string; excerpt?: string; photo: string | null; durationText?: string; durationMin?: number | null; meetingPoint?: { name?: string; address?: string; lat?: number; lng?: number } | null; cancellationPolicy: string | null; cancellationRules?: string[]; termsUrl?: string; privacyUrl?: string; methods?: Method[]; statementName?: string; rateId: number; extras: Extra[]; categories: { id: number; title: string; isDefault: boolean }[]; slots: Slot[] };
type Method = "ideal" | "googlepay" | "applepay" | "card";

const money = (n: number, cur: string) => new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(n);
const DOW = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export default function Book() {
  const { activityId } = useParams<{ activityId: string }>();
  const [info, setInfo] = useState<Info | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [step, setStep] = useState(0);
  const [month, setMonth] = useState<string>("");
  const [date, setDate] = useState("");
  const [slotId, setSlotId] = useState<number | null>(null);
  const [showPolicy, setShowPolicy] = useState(false);
  const [pax, setPax] = useState<Record<number, number>>({});
  const [extraQty, setExtraQty] = useState<Record<number, number>>({}); // per-persoon: 0/1 (voor alle deelnemers), per-boeking: aantal
  const [showExtras, setShowExtras] = useState(false);
  const [c, setC] = useState({ email: "", firstname: "", surname: "", phone: "", country: "NL", terms: false });
  const [touched, setTouched] = useState(false);
  const [method, setMethod] = useState<Method | null>(null);
  const [pay, setPay] = useState<{ scriptUrl: string; brands: string; shopperResultUrl: string; amount: number; currency: string; expiresAt: number; order: string; entityId?: string; provider?: "axcess" | "tmt"; tmt?: any } | null>(null);
  const [tmtState, setTmtState] = useState<"" | "open" | "checking" | "failed" | "error">("");
  const [busy, setBusy] = useState(false);
  const [payErr, setPayErr] = useState("");
  const [now, setNow] = useState(Date.now());
  const [canApplePay, setCanApplePay] = useState(false);
  const [showSum, setShowSum] = useState(false);
  // Widget op de site van de aanbieder: ?embed=calendar | experience (zie public/widget.js)
  const [embed, setEmbed] = useState<"" | "calendar" | "experience">("");
  const [fid, setFid] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const e = q.get("embed");
    if (e === "calendar" || e === "experience") { setEmbed(e); setFid(q.get("fid") || ""); }
  }, []);
  // Hoogte doorgeven aan de widget-loader zodat het kader meegroeit.
  useEffect(() => {
    if (!embed) return;
    const send = () => window.parent.postMessage({ type: "kac:height", id: fid, h: Math.ceil(document.documentElement.scrollHeight) }, "*");
    const ro = new ResizeObserver(send);
    ro.observe(document.body);
    send();
    return () => ro.disconnect();
  }, [embed, fid]);
  useEffect(() => { try { setCanApplePay(!!(window as any).ApplePaySession && (window as any).ApplePaySession.canMakePayments()); } catch {} }, []);

  useEffect(() => {
    fetch(`/api/availability?activityId=${activityId}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); return j as Info; })
      .then((j) => {
        setInfo(j);
        if (j.visitorCountry) setC((x) => ({ ...x, country: String(j.visitorCountry).toUpperCase() }));
        const def = j.categories.find((x) => x.isDefault) ?? j.categories[0];
        if (def) setPax({ [def.id]: 1 });
        // ?date=YYYY-MM-DD (bijv. na "Try again" vanaf de bevestigingspagina) voorselecteren als die datum beschikbaar is.
        const q = new URLSearchParams(window.location.search);
        const want = q.get("date");
        const first = (want && j.slots.find((x: Slot) => x.date === want)) || j.slots[0];
        if (first) { const d0 = first.date; const ds = j.slots.filter((s: Slot) => s.date === d0); setMonth(d0.slice(0, 7)); setDate(d0); setSlotId(ds.length === 1 ? ds[0].startTimeId : null); }
        // Vanuit de widget: ?date=..&slot=<startTimeId>&p=<catId>:<n>,.. → direct door naar "Your details".
        const wantSlot = Number(q.get("slot"));
        if (want && wantSlot && j.slots.some((x: Slot) => x.date === want && x.startTimeId === wantSlot)) {
          setSlotId(wantSlot);
          const p: Record<number, number> = {};
          (q.get("p") || "").split(",").forEach((kv) => { const [k, v] = kv.split(":").map(Number); if (j.categories.some((c) => c.id === k) && v >= 0 && v <= 50) p[k] = v; });
          if (Object.values(p).some((v) => v > 0)) setPax(p);
          if (q.get("embed") === null) setStep(1);
        }
      })
      .catch((e) => setLoadErr(e.message || "Kon de activiteit niet laden"));
    try { const saved = JSON.parse(localStorage.getItem("kac_guest") || "null"); if (saved) setC((x) => ({ ...x, ...saved, terms: false })); } catch {}
  }, [activityId]);

  useEffect(() => { if (!pay) return; const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, [pay]);

  useEffect(() => {
    if (!pay || pay.provider === "tmt") return;
    // Kaart: ACI eist een straat (100.800.100). Adres in hetzelfde formulier, minimaal verplicht: straat + land (vooringevuld).
    (window as any).wpwlOptions = method === "card"
      ? {
          style: "plain",
          brandDetection: true,
          brandDetectionType: "binlist",
          billingAddress: { country: (c.country || "").toUpperCase() },
          mandatoryBillingFields: { country: true, state: false, city: false, postcode: false, street1: true, street2: false },
          onReady: () => {
            // Hide billing fields we don't need: only street + country stay visible.
            ["billing.state", "billing.city", "billing.postcode", "billing.street2"].forEach((n) => {
              document.querySelectorAll(`[name="${n}"]`).forEach((el) => {
                // Alleen het eigen veld verbergen, niet de hele adresgroep (daar zitten straat + land ook in).
                // Alleen het invoerveld zelf verbergen; wrappers kunnen meerdere adresvelden bevatten.
                (el as HTMLElement).style.display = "none";
                const id = (el as HTMLElement).id;
                if (id) document.querySelectorAll(`label[for="${id}"]`).forEach((l) => ((l as HTMLElement).style.display = "none"));
              });
            });
          },
        }
      : method === "googlepay"
      ? {
          style: "plain",
          // Google Pay wordt volledig in ons verzoek geconfigureerd (bevestigd door AxcessMS 25-11-2026).
          // merchantId is pas nodig voor live (na goedkeuring door Google).
          googlePay: {
            gatewayMerchantId: pay.entityId,
            merchantName: "Kick Ass Commerce",
            allowedAuthMethods: ["PAN_ONLY", "CRYPTOGRAM_3DS"],
            allowedCardNetworks: ["VISA", "MASTERCARD", "DISCOVER"],
          },
        }
      : { style: "plain" };
    const s = document.createElement("script");
    s.src = pay.scriptUrl; s.async = true;
    document.body.appendChild(s);
    return () => { s.remove(); };
  }, [pay]);

  // ── TrustMyTravel-betaalpop-up (huidige Repayd/TMT-account), directe verkoop ──
  const tmtRef = useRef<{ finished: boolean; modal: any }>({ finished: false, modal: null });

  async function tmtVerify(transactionId: string | number, attempt = 0): Promise<void> {
    if (!pay) return;
    setTmtState("checking");
    try {
      const r = await fetch("/api/tmt/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: pay.order, transactionId }) });
      const j = await r.json();
      if (j.redirect) { tmtRef.current.finished = true; window.location.href = j.redirect; return; }
      if (j.state === "pending" && attempt < 20) { await new Promise((ok) => setTimeout(ok, 3000)); return tmtVerify(transactionId, attempt + 1); }
      if (j.state === "failed") { setTmtState("failed"); return; }
      setTmtState("error");
    } catch {
      setTmtState("error");
    }
  }

  function openTmt() {
    if (!pay?.tmt) return;
    const Sdk = (window as any).tmtPaymentModalSdk;
    if (!Sdk) return;
    tmtRef.current.finished = false;
    const cfg: any = { path: pay.tmt.path, data: pay.tmt.data };
    if (pay.tmt.environment === "test") cfg.environment = "test";
    const modal = new Sdk(cfg);
    tmtRef.current.modal = modal;
    setTmtState("open");
    modal.on("transaction_logged", (d: any) => { try { modal.closeModal(); } catch {} tmtVerify(d?.id); });
    modal.on("transaction_result_available", (d: any) => { try { modal.closeModal(); } catch {} tmtVerify(d?.id); });
    modal.on("transaction_failed", () => setTmtState("failed"));
    modal.on("transaction_timeout", () => setTmtState("error"));
    modal.on("token_error", () => setTmtState("error"));
    modal.on("booking_error", () => setTmtState("error"));
    modal.on("transaction_error", () => setTmtState("error"));
    modal.on("modal_closed", () => { if (!tmtRef.current.finished) setTmtState((s) => (s === "checking" ? s : "")); });
  }

  useEffect(() => {
    if (!pay || pay.provider !== "tmt") return;
    const ready = () => openTmt();
    if ((window as any).tmtPaymentModalSdk) { ready(); return; }
    (window as any).tmtPaymentModalReady = ready;
    const s = document.createElement("script");
    s.src = "https://payment.tmtprotects.com/tmt-payment-modal.3.6.1.js";
    s.async = true;
    document.body.appendChild(s);
    return () => { try { tmtRef.current.modal?.closeModal?.(); } catch {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pay]);

  const dates = useMemo(() => new Set(info?.slots.map((s) => s.date)), [info]);
  const daySlots = info?.slots.filter((s) => s.date === date) ?? [];
  const slot = daySlots.find((s) => s.startTimeId === slotId) ?? (daySlots.length === 1 ? daySlots[0] : undefined);
  const needTime = daySlots.length > 1 && !slot;
  const ps = slot ?? daySlots[0]; // prices for display before a time is chosen
  const paxCount = Object.values(pax).reduce((a, b) => a + b, 0);
  const lines = (cur: "USD" | "EUR") => (info?.categories ?? []).filter((cat) => pax[cat.id]).map((cat) => ({ title: cat.title, n: pax[cat.id], sum: (ps?.prices[cur][cat.id] ?? 0) * pax[cat.id] }));
  const extraLine = (e: Extra, cur: "USD" | "EUR") => {
    const p = ps?.extraPrices?.[cur]?.[e.id];
    if (e.perPerson) return Object.entries(pax).reduce((a, [cat, n]) => a + (p?.perCategory?.[Number(cat)] ?? p?.perUnit ?? 0) * n, 0);
    return (p?.perUnit ?? Object.values(p?.perCategory ?? {})[0] ?? 0) * (extraQty[e.id] || 0);
  };
  const extraUnitPrice = (e: Extra, cur: "USD" | "EUR") => {
    const p = ps?.extraPrices?.[cur]?.[e.id];
    const def = info?.categories.find((x) => x.isDefault)?.id ?? info?.categories[0]?.id ?? 0;
    return p?.perCategory?.[def] ?? p?.perUnit ?? 0;
  };
  const chosenExtras = (info?.extras ?? []).filter((e) => !e.included && (extraQty[e.id] || 0) > 0);
  const extraLines = (cur: "USD" | "EUR") => chosenExtras.map((e) => ({ title: e.title, n: e.perPerson ? paxCount : extraQty[e.id], sum: extraLine(e, cur) }));
  const total = (cur: "USD" | "EUR") => lines(cur).reduce((a, l) => a + l.sum, 0) + extraLines(cur).reduce((a, l) => a + l.sum, 0);
  const shownCur: "USD" | "EUR" = method === "ideal" || method === "googlepay" || method === "applepay" ? "EUR" : "USD";

  const emailOk = /^\S+@\S+\.\S+$/.test(c.email);
  const phoneOk = /^\+\d{7,15}$/.test(c.phone.replace(/[\s-]/g, ""));
  const detailsOk = emailOk && phoneOk && c.firstname.trim() && c.surname.trim() && c.terms;

  // Terug vanuit betalen: lopende reservering vrijgeven en betaalkeuze resetten.
  function goBack(to: number) {
    if (pay) { fetch("/api/abort", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: pay.order }) }).catch(() => {}); setPay(null); }
    setMethod(null); setPayErr(""); setStep(to);
  }

  async function startPayment(m: Method) {
    if (m === method) return; // kaart: straat + land zitten in het ACI-kaartformulier zelf; iDEAL: geen adres
    setMethod(m); setPayErr("");
    // Vorige reservering vrijgeven als de klant van betaalmethode wisselt.
    if (pay) { fetch("/api/abort", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: pay.order }) }).catch(() => {}); setPay(null); }

    if (!info || !slot) return;

    setBusy(true); setPay(null);
    try {
      // Extra's per deelnemer (Bókun: passengers[].extras met extraId + quantity — geverifieerd 23-11-2026;
      // het veld "unitCount" uit de OpenAPI-spec wordt door Bókun genegeerd). Per-boeking-extra's op de eerste deelnemer.
      const perPerson = chosenExtras.filter((e) => e.perPerson).map((e) => ({ extraId: e.id, quantity: 1 }));
      const perBooking = chosenExtras.filter((e) => !e.perPerson).map((e) => ({ extraId: e.id, quantity: extraQty[e.id] }));
      const passengers = Object.entries(pax)
        .flatMap(([id, n]) => Array.from({ length: n }, () => ({ pricingCategoryId: Number(id), extras: [...perPerson] as { extraId: number; quantity: number }[] })))
        .map((p, i) => (i === 0 ? { ...p, extras: [...p.extras, ...perBooking] } : p));
      const res = await fetch("/api/reserve", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: m, travelDate: slot.date,
          display: { activityId: String(info.id), title: info.title, date: slot.date, startTime: slot.startTime, pax: paxCount, durationMin: info.durationMin ?? undefined, meeting: info.meetingPoint ?? null, email: c.email.trim(), firstname: c.firstname.trim(), surname: c.surname.trim(), country: (c.country || "NL").toUpperCase(), phone: c.phone.replace(/[\s-]/g, "") },
          customer: {
            firstname: c.firstname.trim(), surname: c.surname.trim(), email: c.email.trim(), phone: c.phone.replace(/[\s-]/g, ""), country: (c.country || "NL").toUpperCase(),

          },
          booking: { mainContactDetails: [], activityBookings: [{ activityId: info.id, rateId: info.rateId, startTimeId: slot.startTimeId, date: slot.date, passengers }] },
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(typeof j.error === "string" ? j.error : "Reserveren mislukt");
      if (j.provider === "tmt") {
        setTmtState("");
        setPay({ scriptUrl: "", brands: "", shopperResultUrl: "", provider: "tmt", tmt: j.tmt, amount: j.amount, currency: j.currency, order: j.order, expiresAt: Date.now() + 28 * 60 * 1000 });
      } else {
        setPay({ ...j.axcess, provider: "axcess", amount: j.amount, currency: j.currency, order: j.order, expiresAt: Date.now() + 28 * 60 * 1000 });
      }
    } catch (e: any) {
      setPayErr(e.message || "Er ging iets mis. Probeer het opnieuw.");
    } finally { setBusy(false); }
  }

  if (loadErr) return <div className="kac"><div className="kac-wrap"><div className="kac-card kac-body">{loadErr}</div></div></div>;
  if (!info) return <div className="kac"><div className="kac-wrap"><div className="kac-card kac-body">Loading…</div></div></div>;

  // Kalender voor de gekozen maand
  const [y, mo] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const daysIn = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const months = [...new Set(info.slots.map((s) => s.date.slice(0, 7)))];
  const mIdx = months.indexOf(month);

  // Widget: na kiezen naar de volledige checkout (eigen domein: Apple Pay, iDEAL, PCI) met alles ingevuld.
  function handoff() {
    if (!slot) return;
    const p = Object.entries(pax).filter(([, n]) => n > 0).map(([k, n]) => `${k}:${n}`).join(",");
    const url = `${window.location.origin}/book/${info!.id}?date=${slot.date}&slot=${slot.startTimeId}&p=${encodeURIComponent(p)}`;
    try { window.parent.postMessage({ type: "kac:navigate", id: fid, url }, "*"); } catch {}
    setTimeout(() => { try { window.open(url, "_top"); } catch { window.location.href = url; } }, 400);
  }

  const Summary = (
    <aside className="kac-card">
      {info.photo && <img className="kac-photo" src={info.photo} alt="" />}
      <div className="kac-sum">
        <h3>{info.title}</h3>
        {slot && (
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{new Date(slot.date + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, {slot.startTime} · {paxCount} {paxCount === 1 ? "person" : "people"}</span>
          </div>
        )}
        {slot && step > 0 && <button className="kac-link" style={{ fontSize: 14, margin: "2px 0 6px" }} onClick={() => goBack(0)}>Change date or time</button>}
        {lines(shownCur).map((l) => <div className="kac-line" key={l.title}><span>{l.n} × {l.title}</span><span>{money(l.sum, shownCur)}</span></div>)}
        {extraLines(shownCur).map((l) => <div className="kac-line" key={"x" + l.title}><span>{l.n} × {l.title}</span><span>{money(l.sum, shownCur)}</span></div>)}
        {(info.extras ?? []).filter((e) => e.included).map((e) => <div className="kac-line" key={"i" + e.id}><span>{e.title}</span><span>Included</span></div>)}
        <div className="kac-line"><span>Taxes and fees</span><span>Included</span></div>
        <div className="kac-total"><span>Total</span><span>{money(pay ? pay.amount : total(shownCur), pay ? pay.currency : shownCur)}</span></div>
        {pay && <div className="kac-timer">Your spot is held for {Math.max(0, Math.round((pay.expiresAt - now) / 60000))} more minutes.</div>}
        {info.cancellationPolicy && <button type="button" className="kac-hint kac-a" style={{ marginTop: 8, textAlign: "left" }} onClick={() => setShowPolicy(true)}>{info.cancellationPolicy} · details</button>}
        {showPolicy && (
          <div className="kac-modal" role="dialog" aria-modal="true" onClick={() => setShowPolicy(false)}>
            <div className="kac-modal-box" onClick={(e) => e.stopPropagation()}>
              <h3 style={{ marginTop: 0 }}>Cancellation policy</h3>
              {info.cancellationPolicy && <p><b>{info.cancellationPolicy}</b></p>}
              {(info.cancellationRules ?? []).length > 0
                ? <ul>{info.cancellationRules!.map((r) => <li key={r}>{r}</li>)}</ul>
                : <p>See the product description and your booking confirmation for details.</p>}
              <p className="kac-hint">Your booking is with the activity provider. Full terms: <a className="kac-a" href={info.termsUrl} target="_blank" rel="noopener noreferrer">Terms &amp; Conditions</a></p>
              <button type="button" className="kac-btn" onClick={() => setShowPolicy(false)}>Close</button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );

  const MiniSum = slot && step > 0 ? (
    <button type="button" className="kac-mini" onClick={() => setShowSum(!showSum)} aria-expanded={showSum}>
      <span><b>{info.title}</b><small>{new Date(slot.date + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })} · {slot.startTime} · {paxCount} {paxCount === 1 ? "person" : "people"}</small></span>
      <span className="kac-mini-r">{money(pay ? pay.amount : total(shownCur), pay ? pay.currency : shownCur)} {showSum ? "▴" : "▾"}</span>
    </button>
  ) : null;

  const Steps = (
    <div className="kac-steps">
      {["Details", "Payment", "Confirmed"].map((t, i) => (
        <div key={t} className={"kac-step" + (step === i + 1 ? " on" : step > i + 1 ? " done" : "")}><b>{i + 1}</b>{t}</div>
      ))}
    </div>
  );

  return (
    <div className={"kac" + (embed ? " kac-embed" : "")}>
      <div className="kac-wrap">
        <section className="kac-card">
          {step === 0 && (
            <>
              {embed === "experience" && info.photo && <img className="kac-photo" src={info.photo} alt="" />}
              <div className="kac-head"><h1>{info.title}</h1></div>
              {embed === "experience" && info.excerpt && <p className="kac-excerpt">{info.excerpt}</p>}
              <div className="kac-body">
                <div className="kac-chips">
                  {info.durationText && <span className="kac-chip">{info.durationText}</span>}
                  {info.cancellationPolicy && <button type="button" className="kac-chip" onClick={() => setShowPolicy(true)}>{info.cancellationPolicy}</button>}
                  <span className="kac-chip">All fees included</span>
                </div>
                <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 14 }}>Total for {paxCount} {paxCount === 1 ? "person" : "people"}</div>
                <div style={{ fontSize: 28, fontWeight: 700 }}>{money(total("USD"), "USD")}</div>

                <span className="kac-label">People</span>
                {info.categories.map((cat) => (
                  <div className="kac-pax" key={cat.id}>
                    <div>{cat.title}<small>{money(ps?.prices.USD[cat.id] ?? 0, "USD")} per person</small></div>
                    <div className="kac-stepper">
                      <button aria-label={`Fewer ${cat.title}`} disabled={!pax[cat.id]} onClick={() => setPax({ ...pax, [cat.id]: Math.max(0, (pax[cat.id] || 0) - 1) })}>−</button>
                      <span>{pax[cat.id] || 0}</span>
                      <button aria-label={`More ${cat.title}`} disabled={!!slot && paxCount >= slot.available} onClick={() => setPax({ ...pax, [cat.id]: (pax[cat.id] || 0) + 1 })}>+</button>
                    </div>
                  </div>
                ))}

                <span className="kac-label">Date</span>
                <div className="kac-quick">
                  {[...dates].slice(0, 6).map((d) => {
                    const dt = new Date(d + "T12:00:00Z");
                    return <button key={d} className={"kac-qd" + (d === date ? " sel" : "")} onClick={() => { const ds = info.slots.filter((s) => s.date === d); setDate(d); setMonth(d.slice(0, 7)); setSlotId(ds.length === 1 ? ds[0].startTimeId : null); }}>
                      <small>{dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}</small><b>{dt.getUTCDate()}</b><small>{dt.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</small>
                    </button>;
                  })}
                </div>
                <div className="kac-cal-nav">
                  <button disabled={mIdx <= 0} onClick={() => setMonth(months[mIdx - 1])} aria-label="Previous month">‹</button>
                  <span>{first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</span>
                  <button disabled={mIdx >= months.length - 1} onClick={() => setMonth(months[mIdx + 1])} aria-label="Next month">›</button>
                </div>
                <div className="kac-cal">
                  {DOW.map((d) => <div className="dow" key={d}>{d}</div>)}
                  {Array.from({ length: offset }, (_, i) => <div key={"e" + i} />)}
                  {Array.from({ length: daysIn }, (_, i) => {
                    const d = `${month}-${String(i + 1).padStart(2, "0")}`;
                    const av = dates.has(d);
                    return <button key={d} disabled={!av} className={"kac-day" + (av ? " av" : "") + (d === date ? " sel" : "")} onClick={() => { const ds = info.slots.filter((s) => s.date === d); setDate(d); setSlotId(ds.length === 1 ? ds[0].startTimeId : null); }}>{i + 1}</button>;
                  })}
                </div>

                {daySlots.length > 0 && (
                  <>
                    <span className="kac-label">{new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} · {daySlots.length > 1 ? "choose a time" : "start time"}</span>
                    <div className="kac-times">
                      {daySlots.map((s) => <button key={s.startTimeId} className={"kac-time" + (s.startTimeId === slot?.startTimeId ? " sel" : "")} onClick={() => setSlotId(s.startTimeId)}>{s.startTimeId === slot?.startTimeId ? "✓ " : ""}{s.startTime}</button>)}
                    </div>
                    {slot && slot.available <= 5 && <p className="kac-hint">Only {slot.available} spots left</p>}
                  </>
                )}
                <button className="kac-btn" disabled={!slot || paxCount === 0} onClick={() => (embed ? handoff() : setStep(1))}>{needTime ? "Choose a time" : `Book now · ${money(total("USD"), "USD")}`}</button>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="kac-head"><button className="kac-back" aria-label="Back" onClick={() => setStep(0)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><h2>Your details</h2></div>
              <div className="kac-body">
                {MiniSum}
                {Steps}
                <label className="kac-label" htmlFor="em">Email</label>
                <input id="em" className="kac-input" type="email" autoComplete="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} />
                {touched && !emailOk && <div className="kac-err">Please enter a valid email address</div>}
                <div className="kac-row">
                  <div><label className="kac-label" htmlFor="fn">First name</label><input id="fn" className="kac-input" autoComplete="given-name" value={c.firstname} onChange={(e) => setC({ ...c, firstname: e.target.value })} /></div>
                  <div><label className="kac-label" htmlFor="ln">Last name</label><input id="ln" className="kac-input" autoComplete="family-name" value={c.surname} onChange={(e) => setC({ ...c, surname: e.target.value })} /></div>
                </div>
                {touched && (!c.firstname.trim() || !c.surname.trim()) && <div className="kac-err">Please enter your name</div>}
                <label className="kac-label" htmlFor="ph">Phone (with country code)</label>
                <input id="ph" className="kac-input" type="tel" autoComplete="tel" placeholder="+31 6 12345678" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} />
                {touched && !phoneOk && <div className="kac-err">Please enter your phone number including country code, e.g. +31…</div>}
                {(info.extras ?? []).some((e) => !e.included) && (
                  <>
                    <span className="kac-label" style={{ marginTop: 22 }}>Make it even better</span>
                    {(info.extras ?? []).filter((e) => !e.included).map((e) => {
                      const on = (extraQty[e.id] || 0) > 0;
                      return (
                        <div className={"kac-extra" + (on ? " on" : "")} key={e.id}>
                          <div style={{ flex: 1 }}><b>{e.title}</b><small>+{money(extraUnitPrice(e, "USD"), "USD")} {e.perPerson ? "per person" : "each"}</small>{e.information && <small>{e.information}</small>}</div>
                          {e.perPerson || (e.maxPerBooking === 1) ? (
                            <button type="button" className={"kac-add" + (on ? " on" : "")} onClick={() => setExtraQty({ ...extraQty, [e.id]: on ? 0 : 1 })}>{on ? "✓ Added" : "Add"}</button>
                          ) : (
                            <div className="kac-stepper">
                              <button aria-label={`Fewer ${e.title}`} disabled={!extraQty[e.id]} onClick={() => setExtraQty({ ...extraQty, [e.id]: Math.max(0, (extraQty[e.id] || 0) - 1) })}>−</button>
                              <span>{extraQty[e.id] || 0}</span>
                              <button aria-label={`More ${e.title}`} disabled={!!e.maxPerBooking && (extraQty[e.id] || 0) >= e.maxPerBooking} onClick={() => setExtraQty({ ...extraQty, [e.id]: (extraQty[e.id] || 0) + 1 })}>+</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
                <label style={{ display: "flex", gap: 10, marginTop: 18, alignItems: "flex-start" }}>
                  <input type="checkbox" checked={c.terms} onChange={(e) => setC({ ...c, terms: e.target.checked })} style={{ width: 20, height: 20 }} />
                  <span>I agree to the <a href={info.termsUrl} target="_blank" rel="noopener noreferrer" className="kac-a">terms</a>, the <button type="button" className="kac-a" onClick={(e) => { e.preventDefault(); setShowPolicy(true); }}>cancellation policy</button> and the <a href={info.privacyUrl} target="_blank" rel="noopener noreferrer" className="kac-a">privacy statement</a>.</span>
                </label>
                {touched && !c.terms && <div className="kac-err">Please accept the terms</div>}
                <button className="kac-btn" onClick={() => {
                  setTouched(true);
                  if (!detailsOk) return;
                  try { localStorage.setItem("kac_guest", JSON.stringify({ email: c.email, firstname: c.firstname, surname: c.surname, phone: c.phone, country: c.country })); } catch {}
                  setStep(2);
                }}>Continue</button>
                <button className="kac-link" style={{ marginTop: 14 }} onClick={() => setStep(0)}>‹ Back</button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="kac-head"><button className="kac-back" aria-label="Back" onClick={() => goBack(1)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><h2>Choose how to pay</h2></div>
              <div className="kac-body">
                {MiniSum}
                {Steps}
                {(() => {
                  // Volgorde: wallet van dit apparaat eerst; iDEAL eerst voor bezoekers uit NL. Apple Pay alleen tonen waar het kan.
                  const all: Record<Method, [Method, string, string]> = {
                    ideal: ["ideal", "iDEAL | Wero", "Pay in EUR with your Dutch bank app"],
                    applepay: ["applepay", "Apple Pay", "Fast and secure with Face ID or Touch ID"],
                    googlepay: ["googlepay", "Google Pay", "Fast and secure with your Google account"],
                    card: ["card", "Cards · Visa, Mastercard, Discover, Diners", ""],
                  };
                  const wallet: Method[] = canApplePay ? ["applepay", "googlepay"] : ["googlepay"];
                  const order: Method[] = (c.country || "").toUpperCase() === "NL" ? ["ideal", ...wallet, "card"] : [...wallet, "card", "ideal"];
                  return order.filter((m) => !info.methods || info.methods.includes(m)).map((m) => all[m]);
                })().map(([m, label, sub]) => (
                  <div key={m} className={"kac-pm" + (method === m ? " open" : "")}>
                    <button className="kac-pm-h" onClick={() => !busy && startPayment(m)} disabled={busy}>
                      <span>{label}{sub && <span className="kac-pm-off" style={{ display: "block", fontWeight: 400 }}>{sub}</span>}</span>
                      <span>{method === m ? "▾" : "›"}</span>
                    </button>
                    {method === m && (
                      <div className="kac-pm-b">
                        {busy && <p className="kac-pm-off">Reserving your spot…</p>}
                        {payErr && <p className="kac-err">{payErr}</p>}
                        {pay && (
                          <>
                            <p style={{ margin: "0 0 8px" }}>Amount: <b>{money(pay.amount, pay.currency)}</b></p>
                            {m === "ideal" && <p className="kac-pm-off" style={{ margin: "0 0 4px" }}>You'll approve the payment in your banking app and return here automatically.</p>}
                            {pay.provider === "tmt" ? (
                              <div className="kac-tmt">
                                {tmtState === "checking" && <p className="kac-pm-off">Confirming your payment… please don't close this page.</p>}
                                {tmtState === "failed" && <p className="kac-err">Your bank declined the payment. No booking was made. Please try again or use another card.</p>}
                                {tmtState === "error" && <p className="kac-err">Something went wrong with the payment. Please try again.</p>}
                                {tmtState !== "checking" && (
                                  <button className="kac-btn" onClick={openTmt}>Pay {money(pay.amount, pay.currency)} securely</button>
                                )}
                              </div>
                            ) : (
                              <form action={pay.shopperResultUrl} className="paymentWidgets" data-brands={pay.brands}></form>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                <p className="kac-trust">🔒 Secure payment. You book directly with the activity provider via Kick Ass Commerce.</p>
                {info.statementName && <p className="kac-trust" style={{ marginTop: 4 }}>This payment will appear on your statement as <b>{info.statementName}</b>.</p>}
                <button className="kac-link" onClick={() => goBack(1)}>‹ Back to your details</button>
              </div>
            </>
          )}
        </section>
        {!embed && <div className={"kac-sum-wrap" + (step > 0 && !showSum ? " m-hide" : "")}>{Summary}</div>}
      </div>
      {step === 1 && (
        <div className="kac-sticky">
          <div style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{money(total("USD"), "USD")}</div>
          <button className="kac-btn" onClick={() => {
            setTouched(true);
            if (!detailsOk) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
            try { localStorage.setItem("kac_guest", JSON.stringify({ email: c.email, firstname: c.firstname, surname: c.surname, phone: c.phone, country: c.country })); } catch {}
            setStep(2);
          }}>Continue</button>
        </div>
      )}
      {step === 0 && !embed && (
        <div className="kac-sticky">
          <div style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{money(total("USD"), "USD")}</div>
          <button className="kac-btn" disabled={!slot || paxCount === 0} onClick={() => setStep(1)}>{needTime ? "Choose a time" : "Book now"}</button>
        </div>
      )}
    </div>
  );
}
