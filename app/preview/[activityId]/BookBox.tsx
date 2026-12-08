"use client";
import { useMemo, useState } from "react";

type Slot = { date: string; time: string; available: number; prices: Record<number, number> };
type Cat = { id: number; title: string; isDefault: boolean };

const money = (n: number) => "$" + n.toFixed(2);
const PAYS = ["ideal", "visa", "mastercard", "maestro", "discover", "diners", "applepay", "googlepay"];

export default function BookBox(props: { id: number; title: string; photo: string; categories: Cat[]; slots: Slot[]; fromPrice: number | null; freeCancelHours: number | null; fee: number; meeting: string; terms: string; privacy: string; cancelText: string }) {
  const { categories, slots, fee } = props;
  const allIn = (p: number) => Math.round(p * (1 + fee / 100) * 100) / 100;
  const main = categories.find((c) => c.isDefault) || categories[0];
  const [qty, setQty] = useState<Record<number, number>>(main ? { [main.id]: 2 } : {});
  const dates = useMemo(() => [...new Set(slots.map((s) => s.date))].slice(0, 30), [slots]);
  const [date, setDate] = useState<string>(dates[0] || "");
  const times = slots.filter((s) => s.date === date);
  const [time, setTime] = useState<string>("");
  const slot = times.find((s) => s.time === time);
  const people = Object.values(qty).reduce((a, b) => a + b, 0);
  const total = slot ? categories.reduce((sum, c) => sum + (qty[c.id] || 0) * allIn(slot.prices[c.id] || 0), 0) : 0;
  const base = slot ? categories.reduce((sum, c) => sum + (qty[c.id] || 0) * (slot.prices[c.id] || 0), 0) : 0;
  const [pop, setPop] = useState(false);
  const ref = slots.find((s) => s.date === date) || slots[0];
  const catPrice = (c: Cat) => (slot || ref)?.prices[c.id];

  const d = (s: string) => new Date(s + "T12:00:00");
  const label = !date ? "Select a date" : !slot ? "Select a time" : people === 0 ? "Add participants" : `Book now · ${money(total)}`;
  const href = slot && people ? `/preview/${props.id}/checkout?d=${date}&t=${slot.time}&q=${categories.filter((c) => qty[c.id]).map((c) => `${c.id}:${qty[c.id]}`).join(",")}` : undefined;

  return (
    <aside className="pv-box">
      {props.fromPrice != null && <>
        <div className="pv-from">From</div>
        <div className="pv-price"><b>{money(props.fromPrice)}</b><span>per person</span></div>
      </>}
      <div className="pv-badges">
        <span className="pv-badge">✓ All-in price</span>
        {props.freeCancelHours && <span className="pv-badge g">✓ Free cancellation {props.freeCancelHours}h</span>}
      </div>
      <div className="pv-note">Price includes all fees · <button onClick={() => setPop(!pop)}>What&apos;s included?</button>
        {pop && (
          <div className="pv-modal" onClick={() => setPop(false)}>
          <div className="pv-pop" role="dialog" aria-label="Service and Transaction fee" onClick={(e) => e.stopPropagation()}>
            <button className="x" aria-label="Close" onClick={() => setPop(false)}>✕</button>
            <h4>Service &amp; Transaction fee</h4>
            <p>Our prices are all-in and already include a {fee}% Service &amp; Transaction fee. You see the full price from the start, so there are no surprises at checkout.</p>
            <div className="pv-bill">
              <div><span>{props.title.length > 28 ? "Activity" : props.title}{slot && people ? ` · ${people} ${people === 1 ? "person" : "people"}` : ""}</span><span>{slot && people ? money(base) : "—"}</span></div>
              <div className="fee"><span>Service &amp; transaction fee</span><span>{slot && people ? money(total - base) : `${fee}%`}</span></div>
              <div className="tot"><span>Total</span><span>{slot && people ? money(total) : "—"}</span></div>
            </div>
            <h5>Where does the fee go?</h5>
            <ol>
              <li><b>Payment costs.</b> Card companies and payment providers charge a fee on every payment. That&apos;s included, so every payment method costs you the same.</li>
              <li><b>Payment protection.</b> Your booking is handled by Kick Ass Commerce and your payment is processed and protected by Repayd, our certified payment partner. After booking you&apos;ll receive a separate email confirming your payment is protected.</li>
              <li><b>Booking management &amp; support.</b> Our team handles your booking from start to finish, including changes, cancellations, refunds and any questions you have.</li>
            </ol>
          </div>
          </div>
        )}
      </div>

      <div className="pv-lab">Participants</div>
      {categories.map((c) => (
        <div className="pv-pax" key={c.id}>
          <div>{c.title}{catPrice(c) ? <small>{money(allIn(catPrice(c)!))} per person</small> : null}</div>
          <div className="pv-step">
            <button aria-label={`Fewer ${c.title}`} disabled={!qty[c.id]} onClick={() => setQty({ ...qty, [c.id]: Math.max(0, (qty[c.id] || 0) - 1) })}>−</button>
            <b>{qty[c.id] || 0}</b>
            <button aria-label={`More ${c.title}`} onClick={() => setQty({ ...qty, [c.id]: (qty[c.id] || 0) + 1 })}>+</button>
          </div>
        </div>
      ))}

      <div className="pv-lab">Date</div>
      <div className="pv-dates">
        {dates.map((s) => (
          <button key={s} className={"pv-date" + (s === date ? " on" : "")} onClick={() => { setDate(s); setTime(""); }}>
            {d(s).toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()}<b>{d(s).getDate()}</b>{d(s).toLocaleDateString("en-US", { month: "short" }).toUpperCase()}
          </button>
        ))}
        {!dates.length && <span style={{ color: "#6b7280", fontSize: 14 }}>No availability in the next 30 days.</span>}
      </div>

      {date && <>
        <div className="pv-lab">{d(date).toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" })} · choose a time</div>
        <div className="pv-times">
          {times.map((s) => (
            <button key={s.time} className={"pv-time" + (s.time === time ? " on" : "")} onClick={() => setTime(s.time)}>
              {s.time === time ? "✓ " : ""}{s.time}{s.available < 6 && <small>Only {s.available} left</small>}
            </button>
          ))}
        </div>
      </>}

      {href ? <a className="pv-book" href={href}>{label}</a> : <button className="pv-book off" disabled>{label}</button>}
      <div className="pv-pays">{PAYS.map((p) => <span key={p}><img src={`/preview/logos/${p}.${p === "discover" || p === "diners" ? "svg" : "png"}`} alt={p} style={{ height: 18, maxWidth: "90%", objectFit: "contain" }} /></span>)}</div>
    </aside>
  );
}
