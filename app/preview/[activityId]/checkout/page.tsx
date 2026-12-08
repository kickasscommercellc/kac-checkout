import "../../preview.css";
import { notFound } from "next/navigation";
import { loadPreview, previewAllowed, allIn, TERMS_URL, PRIVACY_URL } from "../../../../lib/preview";
import Legal from "../Legal";
import CheckoutForm, { Hold } from "./CheckoutForm";

import SiteHeader from "../SiteHeader";

const Ic = ({ d }: { d: React.ReactNode }) => (
  <svg className="ck-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const CAL = <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>;
const PPL = <><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="9" r="2.4" /><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5" /></>;
const PIN = <><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>;

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout preview", robots: { index: false, follow: false } };

export default async function CheckoutPreview({ params, searchParams }: { params: Promise<{ activityId: string }>; searchParams: Promise<Record<string, string>> }) {
  const id = Number((await params).activityId);
  const q = await searchParams;
  if (!previewAllowed(id)) notFound();
  const p = await loadPreview(id);
  const slot = p.slots.find((s) => s.date === q.d && s.time === q.t);
  const qty = Object.fromEntries(String(q.q || "").split(",").filter(Boolean).map((x) => x.split(":").map(Number)));
  const lines = p.categories.filter((c) => qty[c.id]).map((c) => ({ title: c.title, n: qty[c.id], sum: qty[c.id] * allIn(slot?.prices[c.id] || 0) }));
  const total = lines.reduce((a, l) => a + l.sum, 0);
  const when = q.d ? new Date(q.d + "T12:00:00") : null;
  const cancelBy = when && q.t && p.freeCancelHours
    ? new Date(new Date(`${q.d}T${q.t}:00`).getTime() - p.freeCancelHours * 3600e3)
    : null;
  const fmt = (dt: Date, o: Intl.DateTimeFormatOptions) => dt.toLocaleDateString("en-US", o);

  return (
    <div className="pv ck">
      <div className="pv-flag">Preview of the new checkout — nothing is booked or charged.</div>
      <SiteHeader id={id} />
      <div className="ck-wrap">
        <div className="ck-main">
          <a className="ck-back" href={`/preview/${id}`}>‹ Back to {p.title}</a>
          <h1>Checkout</h1>
          <CheckoutForm total={total} terms={TERMS_URL} privacy={PRIVACY_URL} cancelText={p.cancelText} />
          <Legal terms={TERMS_URL} privacy={PRIVACY_URL} cancelText={p.cancelText} />
        </div>
        <aside className="ck-sum">
          <Hold />
          <div className="ck-sb">
            <div className="ck-prod">{p.photos[0] && <img src={p.photos[0].thumb} alt="" />}<b>{p.title}</b></div>
            {when && <div className="ck-li"><Ic d={CAL} />{fmt(when, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · {q.t}</div>}
            {lines.map((l) => <div className="ck-li" key={l.title}><Ic d={PPL} />{l.n} × {l.title}<span className="v">${l.sum.toFixed(2)}</span></div>)}
            {p.meeting?.name && <div className="ck-li"><Ic d={PIN} />{p.meeting.name}</div>}
            {cancelBy && <div className="ck-cx"><b>✓ Free cancellation</b><br />before {cancelBy.toTimeString().slice(0, 5)} on {fmt(cancelBy, { weekday: "short", month: "short", day: "numeric" })}</div>}
            <div className="ck-tot"><span>Total (USD)</span><b>${total.toFixed(2)}</b></div>
            <div className="ck-allin">All-in price</div>
          </div>
        </aside>
      </div>
    </div>
  );
}
