"use client";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { isValidPhoneNumber } from "libphonenumber-js";
import type { PreviewQuestion } from "../../../../lib/preview";
import { LEGAL } from "../../../../lib/legal";

const LOGOS: Record<string, string[]> = { ideal: ["svg/ideal-wero.svg"], card: ["svg/visa.svg", "svg/mastercard.svg"], applepay: ["svg/apple-pay.svg"], googlepay: ["svg/google-pay.svg"] };
const LOCK_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3"/></svg>';
const METHODS: [string, string, string?][] = [
  ["ideal", "iDEAL | Wero"],
  ["card", "Credit / debit card"],
  ["applepay", "Apple Pay"],
  ["googlepay", "Google Pay"],
];

export type CkExtra = { id: number; title: string; information: string; perPerson: boolean; max: number; unit: number; included: boolean };
export type CkLine = { title: string; n: number; sum: number };
type PhoneCountry = { code: string; name: string; dial: string };

const Ic = ({ d }: { d: React.ReactNode }) => (
  <svg className="ck-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const CAL = <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>;
const PPL = <><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="9" r="2.4" /><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5" /></>;
const PIN = <><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>;
const PLUS = <><path d="M12 5v14M5 12h14" /></>;
const TAG = <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>;
const money = (n: number) => "$" + n.toFixed(2);

// Veelgemaakte typfouten in e-maildomeinen → suggestie ("Did you mean gmail.com?").
const DOMAINS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "icloud.com", "live.com", "aol.com", "me.com", "msn.com", "hotmail.nl", "live.nl", "ziggo.nl", "kpnmail.nl", "planet.nl", "gmx.de", "web.de", "yahoo.co.uk", "hotmail.co.uk", "comcast.net", "verizon.net", "att.net"];
function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function emailHint(email: string) {
  const m = email.trim().toLowerCase().match(/^[^@\s]+@([^@\s]+)$/);
  if (!m || DOMAINS.includes(m[1])) return "";
  const best = DOMAINS.map((d) => [d, lev(m[1], d)] as const).sort((x, y) => x[1] - y[1])[0];
  return best && best[1] > 0 && best[1] <= 2 ? email.trim().replace(/@.*/, "@" + best[0]) : "";
}
const emailOk = (e: string) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e.trim());

/** Checkout op één pagina met uitklapstappen (zoals Viator): contact → activiteit (extra's + vragen) → betalen. */
export default function CheckoutForm(props: {
  terms: string; privacy: string; cancelText: string;
  title: string; photo?: string; whenText?: string; meeting?: string; cancelByText?: string;
  lines: CkLine[]; pax: number; extras: CkExtra[]; questions: PreviewQuestion[];
  back: React.ReactNode; phoneCountries: PhoneCountry[]; topPhone: PhoneCountry[]; defaultCountry: string;
  promoCtx: { id: number; d: string; t: string; qty: Record<number, number> };
  holdSeconds?: number; backHref: string; live?: boolean;
}) {
  const { extras, questions, lines } = props;
  const optional = extras.filter((e) => !e.included);
  const included = extras.filter((e) => e.included);
  const hasDetails = optional.length > 0 || questions.length > 0;
  const steps = hasDetails ? ["contact", "details", "pay"] : ["contact", "pay"];

  const [open, setOpen] = useState("contact");
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [tried, setTried] = useState<Record<string, boolean>>({});
  const [c, setC] = useState({ first: "", last: "", email: "", cc: props.defaultCountry, phone: "", news: true });
  const [xq, setXq] = useState<Record<number, number>>({});
  const [ans, setAns] = useState<Record<string, string>>({});
  const [mSel, setM] = useState("ideal");
  const m = mSel;
  // Mislukte betaling: terug in de checkout met de plek nog vast.
  const [payFail, setPayFail] = useState(false);
  // "declined" = betaling geweigerd na terugkeer; "wallet" = Google/Apple Pay kon niet starten (nog vóór AxcessMS).
  const [failKind, setFailKind] = useState<"declined" | "wallet" | "start">("declined");
  // Apple Pay alleen tonen waar het kan (Safari op Apple-apparaat).
  const [hasApplePay, setHasApplePay] = useState(true);
  useEffect(() => { try { const A = (window as any).ApplePaySession; setHasApplePay(!!(A && A.canMakePayments())); } catch { setHasApplePay(false); } }, []);
  const [holdSecs, setHoldSecs] = useState<number | undefined>(undefined);
  const [holdUntil, setHoldUntil] = useState(0);
  const [msg, setMsg] = useState("");
  const [policy, setPolicy] = useState(false);
  const [legal, setLegal] = useState<null | "terms" | "privacy">(null);
  const [expired, setExpired] = useState(false);
  const [run, setRun] = useState(0);
  const [busy, setBusy] = useState(false);
  // Stap 4: echte reservering in Bókun (alleen als live aan staat voor dit product).
  const [res, setRes] = useState<{ order: string; ref: string; total: number; currency: string } | null>(null);
  const [resState, setResState] = useState<"" | "busy" | "unavailable" | "failed">("");
  const resRef = useRef<typeof res>(null);
  // Klant gaat naar de betaalpagina (iDEAL, 3DS): plek dan NIET vrijgeven bij het verlaten van de pagina.
  const payingRef = useRef(false);
  const holdUntilRef = useRef(0);
  useEffect(() => { resRef.current = res; }, [res]);
  const release = (r: { order: string } | null, timeout = false) => {
    if (!r) return;
    fetch("/api/preview/release", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: r.order, timeout }), keepalive: true }).catch(() => {});
  };
  // Terug na een mislukte betaling (?payfail=1): ingevulde gegevens en de lopende reservering herstellen.
  useEffect(() => {
    if (!props.live || !/[?&]payfail=1/.test(location.search)) return;
    try {
      const sv = JSON.parse(sessionStorage.getItem("kac-ck") || "null");
      history.replaceState(null, "", location.pathname + location.search.replace(/[?&]payfail=1/, "").replace(/^&/, "?"));
      if (!sv || sv.path !== location.pathname || !sv.res || !(sv.holdUntil > Date.now() + 5000)) return;
      setC(sv.c); setAns(sv.ans || {}); setXq(sv.xq || {}); if (sv.promo) setPromo(sv.promo); setM(sv.m || "ideal");
      resRef.current = sv.res; setRes(sv.res);
      holdUntilRef.current = sv.holdUntil; setHoldUntil(sv.holdUntil);
      setHoldSecs(Math.round((sv.holdUntil - Date.now()) / 1000)); setRun((x) => x + 1);
      setDone(Object.fromEntries(steps.filter((x) => x !== "pay").map((x) => [x, true])));
      setOpen("pay"); setFailKind("declined"); setPayFail(true);
      setTimeout(() => document.getElementById("ck-pay")?.scrollIntoView({ block: "start" }), 100);
    } catch { /* */ }
    // eslint-disable-next-line
  }, []);
  // Pagina dicht of weg: plek direct vrijgeven.
  useEffect(() => {
    const bye = () => { const r = resRef.current; if (r && !payingRef.current) navigator.sendBeacon?.("/api/preview/release", new Blob([JSON.stringify({ order: r.order })], { type: "application/json" })); };
    window.addEventListener("pagehide", bye);
    return () => window.removeEventListener("pagehide", bye);
  }, []);
  const reserve = async (promoCode?: string | null, currency?: "USD" | "EUR"): Promise<boolean> => {
    setResState("busy");
    try {
      const r = await fetch("/api/preview/reserve", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...props.promoCtx, prev: resRef.current?.order || "",
          contact: { first: c.first, last: c.last, email: c.email, cc: c.cc, phone: c.phone },
          currency: currency || (resRef.current?.currency === "EUR" ? "EUR" : "USD"), shown: total,
          answers: ans, promo: promoCode === undefined ? promo?.code || "" : promoCode || "",
          extras: xLines.map((l) => ({ id: l.id, n: optional.find((e) => e.id === l.id)?.perPerson ? 1 : l.n })),
        }),
      }).then((x) => x.json());
      if (r.ok) { const nr = { order: r.order, ref: r.ref, total: r.total, currency: r.currency || "USD" }; resRef.current = nr; setRes(nr); holdUntilRef.current = Date.now() + (props.holdSeconds || 900) * 1000; setHoldUntil(holdUntilRef.current); setHoldSecs(undefined); setPayFail(false); setPayW(null); setResState(""); setExpired(false); setRun((x) => x + 1); return true; }
      resRef.current = null; setRes(null); setResState(r.error === "unavailable" ? "unavailable" : "failed"); return false;
    } catch { setRes(null); setResState("failed"); return false; }
  };
  const reserveAgain = async () => {
    if (props.live) { setBusy(true); await reserve(); setBusy(false); return; }
    setBusy(true); await new Promise((r) => setTimeout(r, 600)); setBusy(false); setExpired(false); setRun((x) => x + 1);
  };
  const onHoldEnd = () => { if (props.live && res) { release(res, true); setRes(null); } setExpired(true); };
  const edit = (step: string) => { setPayFail(false); if (res) { release(res); setRes(null); } setResState(""); setOpen(step); };
  const [promoOpen, setPromoOpen] = useState(false);
  const [code, setCode] = useState("");
  const [promo, setPromo] = useState<{ code: string; discount: number } | null>(null);
  const [promoState, setPromoState] = useState<"" | "busy" | "bad">("");

  const xLines = optional.filter((e) => xq[e.id]).map((e) => ({ id: e.id, title: e.title, n: e.perPerson ? props.pax : xq[e.id], sum: e.unit * (e.perPerson ? props.pax : xq[e.id]) }));
  const subtotal = lines.reduce((a, l) => a + l.sum, 0) + xLines.reduce((a, l) => a + l.sum, 0);
  const total = Math.max(0, subtotal - (promo?.discount || 0));
  // Na reserveren geldt het bedrag van Bókun. Afrondingsverschil van een paar cent (all-in per persoon vs. over het totaal): bedrag van de regels aanhouden.
  const shown = res ? res.total : total;
  const cur = res?.currency === "EUR" ? "EUR" : "USD";
  const fmt = (n: number) => (cur === "EUR" ? "€" : "$") + n.toFixed(2);
  // Korting opnieuw controleren als de extra's veranderen (bedrag kan afhangen van de inhoud).
  useEffect(() => { if (promo) setPromo(null); /* eslint-disable-next-line */ }, [JSON.stringify(xq)]);

  const dial = useMemo(() => props.phoneCountries.find((p) => p.code === c.cc)?.dial || "", [c.cc, props.phoneCountries]);
  const phoneValid = c.phone.trim() !== "" && (() => { try { return isValidPhoneNumber(c.phone, c.cc as never); } catch { return false; } })();
  const hint = emailHint(c.email);
  const contactOk = c.first.trim() && c.last.trim() && emailOk(c.email) && phoneValid;
  const missing = questions.filter((q) => q.required && !String(ans[q.id] || "").trim());
  const detailsOk = missing.length === 0;

  const next = (step: string) => {
    setTried({ ...tried, [step]: true });
    if (step === "contact" && !contactOk) return;
    if (step === "details" && !detailsOk) return;
    setDone({ ...done, [step]: true });
    setOpen(steps[steps.indexOf(step) + 1]);
    if (props.live && steps[steps.indexOf(step) + 1] === "pay") reserve();
    setTimeout(() => document.getElementById("ck-" + steps[steps.indexOf(step) + 1])?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  // Stap 5: betaling bij AxcessMS klaarzetten. iDEAL en wallets in EUR, kaart in USD: zo nodig eerst in die valuta opnieuw reserveren.
  const [payW, setPayW] = useState<null | { scriptUrl: string; brands: string; shopperResultUrl: string; entityId?: string; mode: string; method: string }>(null);
  const [payBusy, setPayBusy] = useState(false);
  const walletFail = () => {
    try { (window as any).wpwl?.unload?.(); } catch { /* */ }
    payingRef.current = false;
    setPayW(null); setFailKind("wallet"); setPayFail(true);
    setTimeout(() => document.getElementById("ck-pay")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const pay = async (pm?: string) => {
    const m = pm || mSel;
    if (expired) return;
    if (!props.live) { setMsg("This is a preview: no payment is taken and nothing is booked."); return; }
    if (!res) return;
    setMsg(""); setPayBusy(true);
    try {
      const want = m === "card" ? "USD" : "EUR";
      let order = res.order;
      if (res.currency !== want) {
        if (!(await reserve(undefined, want))) { setPayBusy(false); return; }
        order = resRef.current?.order || order;
      }
      const back = (() => { try { return new URLSearchParams(location.search).get("pu") || (window.top !== window ? document.referrer : location.href); } catch { return ""; } })();
      const ret = location.pathname + location.search.replace(/[?&]payfail=1/, "").replace(/^&/, "?");
      const r = await fetch("/api/preview/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order, method: m, back, ret }) }).then((x) => x.json());
      if (!r.ok) { if (r.error === "expired") setMsg("Your hold has ended. Please reserve again."); else { setPayW(null); setFailKind("start"); setPayFail(true); } setPayBusy(false); return; }
      // payingRef pas zetten als de klant echt op betalen klikt (zie listener hieronder), zodat weggaan zonder betalen de plek vrijgeeft.
      // Ingevulde gegevens bewaren voor als de betaling mislukt en de klant hier terugkomt.
      try { sessionStorage.setItem("kac-ck", JSON.stringify({ path: location.pathname, c, ans, xq, promo, m, res: resRef.current, holdUntil: holdUntilRef.current })); } catch { /* */ }
      setPayFail(false);
      setPayW({ ...r, method: m });
    } catch { setPayW(null); setFailKind("start"); setPayFail(true); }
    setPayBusy(false);
  };
  // Andere betaalmethode gekozen: betaalformulier opnieuw opbouwen en direct onder de gekozen optie tonen.
  useEffect(() => { setPayW(null); payingRef.current = false; }, [m]);
  // Klant start de betaling in het betaalformulier (knop of submit): plek niet vrijgeven bij het verlaten van de pagina.
  useEffect(() => {
    const mark = (e: Event) => { const el = e.target as HTMLElement; if (e.type === "submit" ? el?.closest?.(".ck-aci") : el?.closest?.(".ck-aci button, .ck-aci [role=button], .ck-aci input[type=submit]")) payingRef.current = true; };
    document.addEventListener("submit", mark, true); document.addEventListener("click", mark, true);
    return () => { document.removeEventListener("submit", mark, true); document.removeEventListener("click", mark, true); };
  }, []);
  useEffect(() => {
    if (!props.live || open !== "pay" || !res || payFail || expired || payW || payBusy || resState === "busy") return;
    const t = window.setTimeout(() => pay(m), 250);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line
  }, [m, open, res, payFail, expired, payW]);
  useEffect(() => {
    if (!payW) return;
    const w = window as any;
    w.wpwlOptions = payW.method === "card"
      ? {
          style: "plain", locale: "en", brandDetection: true, brandDetectionType: "binlist",
          billingAddress: { country: (c.cc || "").toUpperCase() },
          mandatoryBillingFields: { country: true, state: false, city: false, postcode: false, street1: true, street2: false },
          onReady: () => {
            // Alleen wat verplicht is tonen: land komt uit de contactgegevens (verborgen, wel meegestuurd).
            ["billing.country", "billing.state", "billing.city", "billing.postcode", "billing.street2"].forEach((n) => document.querySelectorAll(`[name="${n}"]`).forEach((el) => {
              (el as HTMLElement).style.display = "none";
              const id = (el as HTMLElement).id; if (id) document.querySelectorAll(`label[for="${id}"]`).forEach((l) => ((l as HTMLElement).style.display = "none"));
            }));
            const btn = document.querySelector(".wpwl-button-pay"); if (btn) btn.innerHTML = LOCK_SVG + `<span>Pay ${fmt(shown)}</span>`;
            const lbl = (sel: string, txt: string) => document.querySelectorAll(sel).forEach((l) => ((l as HTMLElement).textContent = txt));
            lbl(".wpwl-group-cardNumber .wpwl-label", "Card number");
            lbl(".wpwl-group-cardHolder .wpwl-label", "Name on card");
            document.querySelectorAll('[name="card.holder"]').forEach((el) => ((el as HTMLInputElement).placeholder = "Full name"));
            lbl(".wpwl-group-expiry .wpwl-label", "Expiry date");
            lbl(".wpwl-group-billing .wpwl-label", "Street address");
            document.querySelectorAll('[name="billing.street1"]').forEach((el) => ((el as HTMLInputElement).placeholder = "Street and number"));
          },
        }
      : payW.method === "googlepay"
      ? { style: "plain", locale: "en", googlePay: { gatewayMerchantId: payW.entityId, merchantName: "Kick Ass Commerce", allowedAuthMethods: ["PAN_ONLY", "CRYPTOGRAM_3DS"], allowedCardNetworks: ["VISA", "MASTERCARD", "DISCOVER"] } }
      : {
          style: "plain", locale: "en",
          // iDEAL: zelfde knop als bij de kaart (blauw, slotje, "Pay €…").
          onReady: () => document.querySelectorAll(".ck-aci button, .ck-aci .wpwl-button").forEach((b) => {
            const el = b as HTMLElement; el.classList.add("ck-paybtn"); el.innerHTML = LOCK_SVG + `<span>Pay ${fmt(shown)}</span>`;
          }),
        };
    const wallet = payW.method === "googlepay" || payW.method === "applepay";
    // Google/Apple Pay weigert of start niet: zelfde foutmelding als bij een geweigerde betaling.
    if (wallet) w.wpwlOptions.onError = (e: any) => { if (!/cancel/i.test(String(e?.event || e?.message || ""))) walletFail(); };
    const t = wallet ? window.setTimeout(() => { if (!document.querySelector(".paymentWidgets button, .paymentWidgets .wpwl-apple-pay-button, .paymentWidgets .gpay-button, .paymentWidgets [class*='google'], .paymentWidgets [class*='apple']")) walletFail(); }, 8000) : 0;
    try { w.wpwl?.unload?.(); } catch { /* */ }
    const s = document.createElement("script");
    s.src = payW.scriptUrl; s.async = true;
    document.body.appendChild(s);
    return () => { window.clearTimeout(t); s.remove(); try { w.wpwl?.unload?.(); } catch { /* */ } };
    // eslint-disable-next-line
  }, [payW]);
  const applyPromo = async () => {
    if (!code.trim()) return;
    setPromoState("busy");
    try {
      const r = await fetch("/api/preview/promo", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...props.promoCtx, code: code.trim(), extras: xLines.map((l) => ({ id: l.id, n: optional.find((e) => e.id === l.id)?.perPerson ? 1 : l.n })) }),
      }).then((x) => x.json());
      if (r.ok) {
        const used = String(r.code || code.trim());
        if (props.live && res && !(await reserve(used))) { setPromoState("bad"); return; }
        setPromo({ code: used, discount: r.discount }); setPromoState(""); setPromoOpen(false);
      }
      else setPromoState("bad");
    } catch { setPromoState("bad"); }
  };

  const head = (step: string, title: string, summary: string) => {
    const n = steps.indexOf(step) + 1;
    const isOpen = open === step;
    return (
      <div className="ck-sh">
        <h2><span className={"ck-n" + (done[step] && !isOpen ? " ok" : "")}>{done[step] && !isOpen ? "✓" : n}</span>{title}</h2>
        {!isOpen && done[step] && <><span className="ck-sum1">{summary}</span><button className="ck-edit" onClick={() => edit(step)}>Edit</button></>}
      </div>
    );
  };
  const err = (step: string, bad: boolean) => tried[step] && bad;

  return (
    <div className="ck-wrap">
      <div className="ck-main">
        {props.back}

        {/* 1. Contactgegevens */}
        <div className={"ck-card ck-step" + (open === "contact" ? " open" : "")} id="ck-contact">
          {head("contact", "Contact details", `${c.first} ${c.last} · ${c.email}`)}
          {open === "contact" && (
            <div className="ck-body">
              <p className="ck-intro">We&apos;ll use this to send your confirmation and updates about your booking.</p>
              <div className="ck-row">
                <div><label>First name</label><input value={c.first} onChange={(e) => setC({ ...c, first: e.target.value })} autoComplete="given-name" className={err("contact", !c.first.trim()) ? "bad" : ""} />{err("contact", !c.first.trim()) && <p className="ck-ferr">Please enter your first name</p>}</div>
                <div><label>Last name</label><input value={c.last} onChange={(e) => setC({ ...c, last: e.target.value })} autoComplete="family-name" className={err("contact", !c.last.trim()) ? "bad" : ""} />{err("contact", !c.last.trim()) && <p className="ck-ferr">Please enter your last name</p>}</div>
              </div>
              <label>Email</label>
              <input type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} autoComplete="email" className={err("contact", !emailOk(c.email)) ? "bad" : ""} />
              {err("contact", !emailOk(c.email)) ? <p className="ck-ferr">Please enter a valid email address</p> : hint ? <p className="ck-hint">Did you mean <button type="button" onClick={() => setC({ ...c, email: hint })}>{hint}</button>?</p> : <p className="ck-note">We&apos;ll send your booking confirmation and payment receipt here.</p>}
              <label>Phone number</label>
              <div className={"ck-phone" + (err("contact", !phoneValid) ? " bad" : "")}>
                <select value={c.cc} onChange={(e) => setC({ ...c, cc: e.target.value })} aria-label="Country code">
                  {props.topPhone.map((p) => <option key={"t" + p.code} value={p.code}>{p.name} (+{p.dial})</option>)}
                  <option disabled>──────────</option>
                  {props.phoneCountries.map((p) => <option key={p.code} value={p.code}>{p.name} (+{p.dial})</option>)}
                </select>
                <span className="dial">{c.cc} (+{dial})</span>
                <input type="tel" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} autoComplete="tel-national" placeholder="Phone number" />
              </div>
              {err("contact", !phoneValid) ? <p className="ck-ferr">Please enter a valid phone number</p> : <p className="ck-note">In case the provider needs to reach you (e.g. weather changes).</p>}
              <label className="ck-toggle"><input type="checkbox" checked={c.news} onChange={(e) => setC({ ...c, news: e.target.checked })} /><span className="sw" /><span>Get emails with special offers, inspiration, tips, and other updates. You can unsubscribe at any time. <button type="button" className="ck-lnk" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setLegal("privacy"); }}>Privacy policy</button></span></label>
                            <button className="ck-next" onClick={() => next("contact")}>Next</button>
            </div>
          )}
        </div>

        {/* 2. Activiteit: extra's + boekingsvragen */}
        {hasDetails && (
          <div className={"ck-card ck-step" + (open === "details" ? " open" : "")} id="ck-details">
            {head("details", "Activity details", [xLines.length ? `${xLines.length} extra${xLines.length > 1 ? "s" : ""} added` : "", questions.length ? "Questions answered" : ""].filter(Boolean).join(" · ") || "No extras")}
            {open === "details" && (
              <div className="ck-body">
                {optional.length > 0 && (
                  <>
                    <h3>Add extras <small>optional</small></h3>
                    {optional.map((e) => {
                      const on = (xq[e.id] || 0) > 0;
                      return (
                        <div className={"ck-x" + (on ? " on" : "")} key={e.id}>
                          <div className="t"><b>{e.title}</b>{e.information && <span>{e.information}</span>}<em>{money(e.unit)} {e.perPerson ? "per person" : "each"}</em></div>
                          {e.perPerson || e.max === 1 ? (
                            <button className={"ck-add" + (on ? " on" : "")} onClick={() => setXq({ ...xq, [e.id]: on ? 0 : 1 })}>{on ? "✓ Added" : <><Ic d={PLUS} />Add</>}</button>
                          ) : (
                            <div className="pv-step">
                              <button aria-label={`Fewer ${e.title}`} disabled={!xq[e.id]} onClick={() => setXq({ ...xq, [e.id]: Math.max(0, (xq[e.id] || 0) - 1) })}>−</button>
                              <b>{xq[e.id] || 0}</b>
                              <button aria-label={`More ${e.title}`} disabled={!!e.max && (xq[e.id] || 0) >= e.max} onClick={() => setXq({ ...xq, [e.id]: (xq[e.id] || 0) + 1 })}>+</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
                {questions.length > 0 && (
                  <>
                    <h3 className={optional.length ? "sep" : ""}>A few questions from the provider</h3>
                    {questions.map((q) => {
                      const v = ans[q.id] || "";
                      const set = (x: string) => setAns({ ...ans, [q.id]: x });
                      const bad = err("details", q.required && !v.trim());
                      return (
                        <div className="ck-q" key={q.id}>
                          <label>{q.label}{q.required ? "" : <small> (optional)</small>}</label>
                          {q.help && <p className="ck-help">{q.help}</p>}
                          {q.options && q.options.length > 0 ? (
                            <select value={v} onChange={(e) => set(e.target.value)} className={bad ? "bad" : ""}><option value="" disabled>Choose…</option>{q.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                          ) : q.type.includes("LONG") ? (
                            <textarea rows={3} value={v} onChange={(e) => set(e.target.value)} placeholder={q.placeholder} className={bad ? "bad" : ""} />
                          ) : q.type.includes("BOOLEAN") || q.type.includes("CHECKBOX") ? (
                            <label className="ck-check"><input type="checkbox" checked={v === "true"} onChange={(e) => set(e.target.checked ? "true" : "")} /> Yes</label>
                          ) : (
                            <input value={v} onChange={(e) => set(e.target.value)} type={q.type.includes("DATE") ? "date" : q.type.includes("INT") || q.type.includes("DOUBLE") ? "number" : "text"} placeholder={q.placeholder} className={bad ? "bad" : ""} />
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
                {err("details", !detailsOk) && <div className="ck-msg err">Please answer the required questions.</div>}
                <button className="ck-next" onClick={() => next("details")}>Next</button>
              </div>
            )}
          </div>
        )}

        {/* 3. Betalen */}
        <div className={"ck-card ck-step" + (open === "pay" ? " open" : "")} id="ck-pay">
          {head("pay", "Payment", "")}
          {open === "pay" && (
            <div className="ck-body">
              {props.live && resState === "busy" && !res && <div className="ck-box blu"><span className="ck-spin" /><div><b>Holding your spot…</b>This only takes a few seconds.</div></div>}
              {props.live && resState === "unavailable" && <><div className="ck-box red"><span className="ck-boxic">✕</span><div><b>This time is no longer available</b>Someone just booked the last spot. Nothing was charged.</div></div>{props.backHref && <a className="ck-pay ck-pay-plain" href={props.backHref}>Choose another time</a>}</>}
              {props.live && resState === "failed" && <><div className="ck-box red"><span className="ck-boxic">✕</span><div><b>We couldn&apos;t hold your spot</b>Nothing was charged. Please try again.</div></div><button type="button" className="ck-pay ck-pay-plain" onClick={() => reserve()}>Try again</button></>}
              {/* Plek nog niet (of niet meer) vastgehouden: alleen de melding hierboven, geen betaalmethodes of Pay-knop. */}
              {!(props.live && !res && ["busy", "unavailable", "failed"].includes(resState)) && (<>
              {payFail && !payW && (
                <>
                  <div className="ck-fail"><span className="ck-fail-x">✕</span><div>{failKind === "wallet"
                    ? <><b>{m === "applepay" ? "Apple Pay" : "Google Pay"} isn&apos;t available right now</b>No money was charged. Please choose another method.</>
                    : failKind === "start" ? <><b>We couldn&apos;t start the payment</b>Nothing was charged. Please try again or choose another method.</>
                    : <><b>Your payment was declined</b>No money was charged. Please try again or use another method.</>}</div></div>
                </>
              )}
              {!payFail && METHODS.filter(([k]) => k !== "applepay" || hasApplePay).map(([k, t, s]) => (
                <Fragment key={k}>
                <div className={"ck-pm" + (m === k ? " on" : "")} onClick={() => setM(k)} role="radio" aria-checked={m === k}>
                  <span className="r" /><span>{t} {s && <small>{s}</small>}</span>
                  {k === "card" && <span className="ck-pm-logos">{LOGOS.card.map((l) => <img key={l} src={`/preview/logos/${l}`} alt="" />)}</span>}
                </div>
                {m === k && props.live && (payBusy || (payW && payW.method === k)) && (
                  <div className={"ck-aci ck-aci-in" + (k === "card" ? " ck-aci-card" : "")}>
                    {payBusy && !payW && <div className="ck-aci-load">Loading secure payment…</div>}
                    {payW && payW.method === k && <>
                      {payW.mode === "test" && <div className="ck-testmode">TEST MODE — use a test card, no real money</div>}
                      <form action={payW.shopperResultUrl} className="paymentWidgets" data-brands={payW.brands} target={typeof window !== "undefined" && window.top !== window && k !== "card" ? "_top" : undefined}></form>
                      {k === "ideal" && <p className="ck-aci-note ck-aci-under">You&apos;ll approve the payment in your banking app and come straight back here. Charged in EUR.</p>}
                      {(k === "applepay" || k === "googlepay") && <p className="ck-aci-note ck-aci-under">Pay in one tap. Charged in EUR.</p>}
                    </>}
                  </div>
                )}
                </Fragment>
              ))}
              {!payFail && <p className="ck-consent">By clicking Pay, you accept the <button type="button" onClick={() => setLegal("terms")}>terms and conditions</button> and <button type="button" onClick={() => setPolicy(true)}>cancellation policy</button>.</p>}
              {props.live && !payFail && (payW || payBusy) ? null : payW ? (
                <div className="ck-aci">
                  {payW.mode === "test" && <div className="ck-testmode">TEST MODE — use a test card, no real money</div>}
                  {payW.method === "ideal" && <p className="ck-aci-note">You&apos;ll approve the payment in your banking app and come straight back here. Charged in EUR.</p>}
                  {(payW.method === "applepay" || payW.method === "googlepay") && <p className="ck-aci-note">Pay in one tap. Charged in EUR.</p>}
                  <form action={payW.shopperResultUrl} className="paymentWidgets" data-brands={payW.brands} target={typeof window !== "undefined" && window.top !== window && payW.method !== "card" ? "_top" : undefined}></form>
                </div>
              ) : (
              <>
              {!(payFail && failKind === "wallet") && <button className="ck-pay" onClick={() => pay()} disabled={payBusy || (props.live && (!res || resState === "busy"))}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4.5" y="10" width="15" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><circle cx="12" cy="15.5" r="1.3" /></svg>{payBusy ? "Starting payment…" : `${payFail ? "Try again" : "Pay"} ${payFail ? "· " : ""}${fmt(shown)}`}</button>}
              {payFail && <p className="ck-still2"><span>✓</span> Your spot is still reserved for <b><Countdown until={holdUntil} /></b></p>}
              {payFail && (
                <div className="ck-other">
                  <b>{failKind === "wallet" ? "Choose another method" : "Or choose another method"}</b>
                  <div>{METHODS.filter(([k]) => k !== m && (k !== "applepay" || hasApplePay)).map(([k, t]) => (
                    <button key={k} type="button" disabled={payBusy} aria-label={t} title={t} onClick={() => { setM(k); pay(k); }}>
                      {(LOGOS[k] || []).map((l) => <img key={l} src={`/preview/logos/${l}`} alt="" />)}
                    </button>
                  ))}</div>
                </div>
              )}
              </>
              )}
              {payFail && !payW && <p className="ck-consent ck-consent-end">By clicking {failKind === "wallet" ? "a payment method" : "Try again"}, you accept the <button type="button" onClick={() => setLegal("terms")}>terms and conditions</button> and <button type="button" onClick={() => setPolicy(true)}>cancellation policy</button>.</p>}
              </>)}
              {msg && <div className={"ck-msg" + (/couldn|ended|went wrong/i.test(msg) ? " err" : "")}>{msg}</div>}
            </div>
          )}
        </div>
      </div>

      <aside className="ck-sum">
        {(!props.live || res || expired) && <div style={payFail && !payW ? { display: "none" } : undefined}><Hold seconds={holdSecs ?? props.holdSeconds} run={run} onEnd={onHoldEnd} /></div>}
        <div className="ck-sb">
          <div className="ck-prod">{props.photo && <img src={props.photo} alt="" />}<b>{props.title}</b></div>
          {props.whenText && <div className="ck-li"><Ic d={CAL} />{props.whenText}</div>}
          {lines.map((l) => <div className="ck-li" key={l.title}><Ic d={PPL} />{l.n} × {l.title}<span className="v">{money(l.sum)}</span></div>)}
          {xLines.map((l) => <div className="ck-li ck-xl" key={l.title}><Ic d={PLUS} />{l.n} × {l.title}<span className="v">{money(l.sum)}</span></div>)}
          {included.length > 0 && <div className="ck-inc">Included: {included.map((e) => e.title).join(", ")}</div>}
          {props.meeting && <div className="ck-li"><Ic d={PIN} />{props.meeting}</div>}
          {props.cancelByText && <div className="ck-cx"><b>✓ Free cancellation</b><br />{props.cancelByText}</div>}
          <div className="ck-promo">
            {promo ? (
              <div className="ck-li ck-disc"><Ic d={TAG} />Promo {promo.code}<button onClick={() => { setPromo(null); setCode(""); if (props.live && res) reserve(null); }}>Remove</button><span className="v">−{money(promo.discount)}</span></div>
            ) : promoOpen ? (
              <div className="ck-pf">
                <input className={promoState === "bad" ? "bad" : ""} value={code} onChange={(e) => { setCode(e.target.value); setPromoState(""); }} onKeyDown={(e) => e.key === "Enter" && applyPromo()} placeholder="Promo code" aria-label="Promo code" autoFocus />
                <button onClick={applyPromo} disabled={promoState === "busy" || !code.trim()}>{promoState === "busy" ? "…" : "Apply"}</button>
                {promoState === "bad" && <p className="ck-ferr">✕ This code isn&apos;t valid for this booking.</p>}
              </div>
            ) : (
              <button className="ck-plink" onClick={() => setPromoOpen(true)}><Ic d={TAG} />Enter promo code</button>
            )}
          </div>
          <div className="ck-tot"><span>Total ({cur})</span><b>{fmt(shown)}</b></div>
          <div className="ck-allin">All-in price</div>
        </div>
      </aside>

      {expired && (
        <div className="pv-modal ck-timeout" role="alertdialog" aria-labelledby="ck-to-h">
          <div className="pv-modal-box">
            <h4 id="ck-to-h">Your reservation timed out</h4>
            <p>Your {Math.max(1, Math.round((props.holdSeconds || 900) / 60))}-minute reservation hold has ended. We&apos;ll need to check availability before you can complete your booking.</p>
            {props.live && resState === "unavailable" ? (
              <><p className="ck-to-na">Sorry, this time is no longer available.</p>{props.backHref ? <a className="ck-next" href={props.backHref}>Choose another time</a> : <p>Please close this window and choose another time.</p>}</>
            ) : (
              <>{props.live && resState === "failed" && <p className="ck-to-na">Something went wrong. Please try again.</p>}
              <button className="ck-next" onClick={reserveAgain} disabled={busy}>{busy ? "Checking…" : "Reserve Again"}</button></>
            )}
          </div>
        </div>
      )}

      {legal && (
        <div className="pv-modal" onClick={() => setLegal(null)}>
          <div className="pv-modal-box ck-legal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={LEGAL[legal].title}>
            <button className="x" aria-label="Close" onClick={() => setLegal(null)}>✕</button>
            <h4>{LEGAL[legal].title}</h4>
            <p className="ck-legal-upd">Kick Ass Commerce, LLC · {LEGAL[legal].updated}</p>
            <div className="ck-legal-body" dangerouslySetInnerHTML={{ __html: LEGAL[legal].html }} />
          </div>
        </div>
      )}

      {policy && (
        <div className="pv-modal" onClick={() => setPolicy(false)}>
          <div className="pv-modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Cancellation policy">
            <button className="x" aria-label="Close" onClick={() => setPolicy(false)}>✕</button>
            <h4>Cancellation policy</h4>
            <p>{props.cancelText}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Teller "Holding your spot" (in de preview start hij op 15:00; ?hold=SEC om te testen). Roept onEnd aan bij 0:00. */
export function Hold({ seconds = 900, run = 0, onEnd }: { seconds?: number; run?: number; onEnd?: () => void }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    setLeft(seconds);
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [seconds, run]);
  useEffect(() => { if (left === 0) onEnd?.(); /* eslint-disable-next-line */ }, [left]);
  return <div className={"ck-hold" + (left === 0 ? " end" : left <= 60 ? " low" : "")}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{verticalAlign:"-3px",marginRight:6}}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></svg>{left === 0 ? "Your hold has ended" : <>Holding your spot for <b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b></>}</div>;
}

/** Resterende tijd tot een tijdstip, als m:ss. */
export function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.round((until - now) / 1000));
  return <>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</>;
}
