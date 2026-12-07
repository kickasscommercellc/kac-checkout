import "../../preview.css";
import { notFound } from "next/navigation";
import { loadPreview, previewAllowed, allIn } from "../../../../lib/preview";
import CheckoutForm, { Hold } from "./CheckoutForm";

import SiteHeader from "../SiteHeader";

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
          <CheckoutForm total={total} />
        </div>
        <aside className="ck-sum">
          <Hold />
          <div className="ck-sb">
            <div className="ck-prod">{p.photos[0] && <img src={p.photos[0].thumb} alt="" />}<b>{p.title}</b></div>
            {when && <div className="ck-li">📅 {fmt(when, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · {q.t}</div>}
            {lines.map((l) => <div className="ck-li" key={l.title}>👥 {l.n} × {l.title}<span className="v">${l.sum.toFixed(2)}</span></div>)}
            {p.meeting?.name && <div className="ck-li">📍 {p.meeting.name}</div>}
            {cancelBy && <div className="ck-cx"><b>✓ Free cancellation</b><br />before {cancelBy.toTimeString().slice(0, 5)} on {fmt(cancelBy, { weekday: "short", month: "short", day: "numeric" })}</div>}
            <div className="ck-tot"><span>Total (USD)</span><b>${total.toFixed(2)}</b></div>
            <div className="ck-allin">All-in price</div>
          </div>
        </aside>
      </div>
    </div>
  );
}
