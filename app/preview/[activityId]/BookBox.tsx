"use client";
import { useMemo, useState } from "react";
import { t as tr, LOCALE, type Lang } from "../../../lib/i18n";

type Slot = { date: string; time: string; available: number; prices: Record<number, number> };
type Cat = { id: number; title: string; isDefault: boolean };

const money = (n: number) => "$" + n.toFixed(2);
const PAYS = ["ideal-wero", "visa", "mastercard", "maestro", "discover", "diners", "apple-pay", "google-pay"];

const Ico = ({ d }: { d: string }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const Chev = () => <svg className="chev" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M5 8h14l-7 8z" /></svg>;

/** Widget: checkout openen als venster over de site van de partner (widget.js). Zonder widget-lader gewoon doorlinken. */
function openCheckout(path: string) {
  const fid = new URLSearchParams(location.search).get("fid") || "";
  const url = location.origin + path + (fid ? "&fid=" + encodeURIComponent(fid) : "");
  if (window.parent !== window && fid) window.parent.postMessage({ type: "kac:checkout", id: fid, url }, "*");
  else location.href = url;
}

export default function BookBox(props: { id: number; title: string; photo: string; categories: Cat[]; slots: Slot[]; fromPrice: number | null; freeCancelHours: number | null; fee: number; meeting: string; terms: string; privacy: string; cancelText: string; embed?: boolean; lang?: Lang }) {
  const { categories, slots, fee } = props;
  const lang = props.lang || "en";
  const L = tr(lang);
  const loc = LOCALE[lang];
  const allIn = (p: number) => Math.round(p * (1 + fee / 100) * 100) / 100; // Bókun-prijs + service & transaction fee (tax excluded)
  const main = categories.find((c) => c.isDefault) || categories[0];
  const [qty, setQty] = useState<Record<number, number>>(main ? { [main.id]: 2 } : {});
  const dates = useMemo(() => [...new Set(slots.map((s) => s.date))].sort(), [slots]);
  const [date, setDate] = useState<string>(dates[0] || "");
  const times = slots.filter((s) => s.date === date);
  const [time, setTime] = useState<string>("");
  const slot = times.find((s) => s.time === time);
  const people = Object.values(qty).reduce((a, b) => a + b, 0);
  const total = slot ? allIn(categories.reduce((sum, c) => sum + (qty[c.id] || 0) * (slot.prices[c.id] || 0), 0)) : 0; // fee over het totaal, zoals Bókun
  const base = Math.round((total / (1 + fee / 100)) * 100) / 100;
  const [pop, setPop] = useState(false);
  const [open, setOpen] = useState<null | "pax" | "date" | "time">(null);
  const avail = useMemo(() => new Set(dates), [dates]);
  const months = useMemo(() => [...new Set(dates.map((x) => x.slice(0, 7)))], [dates]);
  const [mi, setMi] = useState(0);
  const ym = months[mi] || (date || "").slice(0, 7);
  const monthName = ym ? new Date(ym + "-01T12:00:00").toLocaleDateString(loc, { month: "long", year: "numeric" }) : "";
  const cells = useMemo(() => {
    if (!ym) return [] as (string | null)[];
    const [y, m] = ym.split("-").map(Number);
    const first = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const n = new Date(y, m, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`)];
  }, [ym]);
  const paxText = categories.filter((c) => qty[c.id]).map((c) => `${c.title.replace(/\s*\(.*\)/, "")} × ${qty[c.id]}`).join(", ");
  const ref = slots.find((s) => s.date === date) || slots[0];
  const catPrice = (c: Cat) => (slot || ref)?.prices[c.id];

  const d = (s: string) => new Date(s + "T12:00:00");
  const label = !date ? L.selectDate : !slot ? L.selectTime : people === 0 ? L.addParticipants : L.bookNow(money(total));
  const href = slot && people ? `/preview/${props.id}/checkout?d=${date}&t=${slot.time}&q=${categories.filter((c) => qty[c.id]).map((c) => `${c.id}:${qty[c.id]}`).join(",")}${lang !== "en" ? `&lang=${lang}` : ""}` : undefined;

  return (
    <aside className="pv-box">
      {props.fromPrice != null && <>
        <div className="pv-from">{L.from}</div>
        <div className="pv-price"><b>{money(props.fromPrice)}</b><span>{L.perPerson}</span></div>
      </>}
      <div className="pv-badges">
        <span className="pv-badge">{L.allInBadge}</span>
        {props.freeCancelHours && <span className="pv-badge g">{L.freeCancelBadge(props.freeCancelHours)}</span>}
      </div>
      <div className="pv-note"><button className="pv-incl" onClick={() => setPop(!pop)} aria-label={L.taxesIncludedAria}>{L.taxesIncluded} <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="9.5" /><path d="M12 11v6M12 7.5v.2" /></svg></button>
        {pop && (
          <div className="pv-modal" onClick={() => setPop(false)}>
          <div className="pv-pop" role="dialog" aria-label={L.feeTitle} onClick={(e) => e.stopPropagation()}>
            <button className="x" aria-label={L.close} onClick={() => setPop(false)}>✕</button>
            <h4>{L.feeTitle}</h4>
            <p>{L.feeIntro}</p>
            <div className="pv-bill">
              {(() => {
                // Nog geen tijd gekozen: rekenvoorbeeld per persoon met de vanaf-prijs.
                const sel = !!(slot && people);
                const tot = sel ? total : allIn((main && catPrice(main)) || 0);
                const bs = Math.round((tot / (1 + fee / 100)) * 100) / 100;
                const what = (props.title.length > 28 ? L.activity : props.title) + (sel ? ` · ${L.nPeople(people)}` : ` · ${L.perPerson}`);
                return <>
                  <div><span>{what}</span><span>{tot ? money(bs) : "—"}</span></div>
                  <div className="fee"><span>{L.feeLine} ({fee.toLocaleString(loc)}%)</span><span>{tot ? money(tot - bs) : "—"}</span></div>
                  <div className="tot"><span>{L.total}</span><span>{tot ? money(tot) : "—"}</span></div>
                </>;
              })()}
            </div>
            <h5>{L.feeWhere}</h5>
            <ol>
              {[L.feeWhy1, L.feeWhy2, L.feeWhy3].map(([b, x]) => <li key={b}><b>{b}</b> {x}</li>)}
            </ol>
          </div>
          </div>
        )}
      </div>

      <div className="pv-fields">
        {/* Deelnemers */}
        <div className="pv-field">
          <button className={"pv-sel" + (open === "pax" ? " on" : "")} onClick={() => setOpen(open === "pax" ? null : "pax")} aria-expanded={open === "pax"}>
            <Ico d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" />
            <span>{paxText || L.addParticipants}</span><Chev />
          </button>
          {open === "pax" && (
            <div className="pv-drop">
              {categories.map((c) => (
                <div className="pv-pax" key={c.id}>
                  <div>{c.title}{catPrice(c) ? <small>{money(allIn(catPrice(c)!))} {L.perPerson}</small> : null}</div>
                  <div className="pv-step">
                    <button aria-label={L.fewer(c.title)} disabled={!qty[c.id]} onClick={() => setQty({ ...qty, [c.id]: Math.max(0, (qty[c.id] || 0) - 1) })}>−</button>
                    <b>{qty[c.id] || 0}</b>
                    <button aria-label={L.more(c.title)} onClick={() => setQty({ ...qty, [c.id]: (qty[c.id] || 0) + 1 })}>+</button>
                  </div>
                </div>
              ))}
              <button className="pv-apply" onClick={() => setOpen(null)}>{L.apply}</button>
            </div>
          )}
        </div>

        {/* Datum: maandkalender */}
        <div className="pv-field">
          <button className={"pv-sel" + (open === "date" ? " on" : "")} onClick={() => setOpen(open === "date" ? null : "date")} aria-expanded={open === "date"}>
            <Ico d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
            <span>{date ? d(date).toLocaleDateString(loc, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : L.selectDate}</span><Chev />
          </button>
          {open === "date" && (
            <div className="pv-drop pv-cal">
              <div className="pv-cal-h">
                <button aria-label={L.prevMonth} disabled={mi <= 0} onClick={() => setMi(mi - 1)}>‹</button>
                <b>{monthName}</b>
                <button aria-label={L.nextMonth} disabled={mi >= months.length - 1} onClick={() => setMi(mi + 1)}>›</button>
              </div>
              <div className="pv-cal-g">
                {L.weekdays.map((w) => <span key={w} className="w">{w}</span>)}
                {cells.map((c, i) => c ? (
                  <button key={i} disabled={!avail.has(c)} className={(c === date ? "on" : "") + (avail.has(c) ? " ok" : "")} onClick={() => { setDate(c); setTime(""); setOpen("time"); }}>{d(c).getDate()}</button>
                ) : <span key={i} />)}
              </div>
              <div className="pv-cal-f"><i className="ok" /> {L.available}</div>
            </div>
          )}
        </div>

        {/* Tijd */}
        {date && (
          <div className="pv-field">
            <button className={"pv-sel" + (open === "time" ? " on" : "") + (!time ? " ph" : "")} onClick={() => setOpen(open === "time" ? null : "time")} aria-expanded={open === "time"}>
              <Ico d="M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              <span>{time || L.selectTime}{slot && slot.available < 6 ? <small> · {L.onlyLeft(slot.available)}</small> : null}</span><Chev />
            </button>
            {open === "time" && (
              <div className="pv-drop pv-tlist">
                {times.map((s) => (
                  <button key={s.time} className={s.time === time ? "on" : ""} onClick={() => { setTime(s.time); setOpen(null); }}>
                    <b>{s.time}</b>{s.available < 6 ? <small>{L.onlyLeft(s.available)}</small> : <small className="g">{L.available}</small>}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {href ? <a className="pv-book" href={props.embed ? href.replace("/preview/", "/embed/") : href} onClick={props.embed ? (e) => { e.preventDefault(); openCheckout(href.replace("/preview/", "/embed/")); } : undefined}>{label}</a> : <button className="pv-book off" disabled>{label}</button>}
      <div className="pv-pays">{PAYS.map((p) => <span key={p}><img src={`/preview/logos/svg/${p}.svg`} alt={p.replace("-", " ")} style={{ height: p === "google-pay" ? 26 : 18, maxWidth: "90%", objectFit: "contain" }} /></span>)}</div>
    </aside>
  );
}
