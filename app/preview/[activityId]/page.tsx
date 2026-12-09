import "../preview.css";
import { notFound } from "next/navigation";
import { loadPreview, previewAllowed, FEE_PERCENT, TERMS_URL, PRIVACY_URL } from "../../../lib/preview";
import Gallery from "./Gallery";
import BookBox from "./BookBox";
import Share from "./Share";
import Clamp from "./Clamp";

import SiteHeader from "./SiteHeader";

export const dynamic = "force-dynamic";
export const metadata = { title: "Preview", robots: { index: false, follow: false } };

const I = {
  boat: <path d="M3 16l2 3h14l2-3zM6 16V11h10l2 5M9 11V8h4v3M2 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />,
  back: <path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" />,
  ticket: <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM9 12l2 2 4-4" />,
  pin: <><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  check: <path d="M5 12l5 5L20 7" />,
  bag: <path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
};
const Svg = ({ d }: { d: React.ReactNode }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);

function Bubbles({ score }: { score: number }) {
  return (
    <span className="bub">
      {[1, 2, 3, 4, 5].map((n) => <i key={n} className={score >= n ? "" : score >= n - 0.5 ? "h" : "o"} />)}
    </span>
  );
}

export default async function Preview({ params, searchParams }: { params: Promise<{ activityId: string }>; searchParams: Promise<Record<string, string>> }) {
  const id = Number((await params).activityId);
  const layout = ["a", "c", "d"].includes((await searchParams).layout) ? (await searchParams).layout : "b";
  if (!previewAllowed(id)) notFound();
  let p;
  try {
    p = await loadPreview(id);
  } catch (e) {
    console.error(e);
    return (
      <div className="pv"><div className="pv-wrap"><h1>Preview not available</h1>
        <p>This product could not be loaded from Bókun. Check that it is in the booking channel of the API key.</p></div></div>
    );
  }
  const lastBack = p.comeBack || p.important.find((s) => /last boat|return boat/i.test(s));
  const Ex = ({ k }: { k: string }) => (p.demo.includes(k) ? <em className="pv-ex">Example text · fill in Bókun</em> : null);
  const key = [
    p.durationText && { i: I.boat, b: p.durationText, s: p.slots.length ? `Departures ${[...new Set(p.slots.map((s) => s.time))].sort()[0]} – ${[...new Set(p.slots.map((s) => s.time))].sort().slice(-1)[0]}` : "" },
    lastBack && { i: I.back, b: "Come back when you like", s: lastBack, k: p.comeBack ? "comeBack" : "" },
    { i: I.ticket, b: "Instant confirmation", s: "Your ticket arrives by email right away" },
  ].filter(Boolean) as { i: React.ReactNode; b: string; s: string; k?: string }[];
  const maps = p.meeting?.lat ? `https://www.google.com/maps/search/?api=1&query=${p.meeting.lat},${p.meeting.lng}` : p.meeting?.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.meeting.address)}` : null;
  const important = p.important.filter((s) => s !== lastBack);
  // Kaartje als plaatje (Google Static Maps), alleen als er een sleutel in Vercel staat.
  const gkey = process.env.GOOGLE_MAPS_KEY;
  const sty = ["feature:poi|visibility:off", "feature:transit|visibility:off", "feature:water|color:0xc9dcf2", "feature:landscape|color:0xf3f4f6"].map((x) => "&style=" + encodeURIComponent(x)).join("");
  const staticMap = gkey && p.meeting?.lat ? `https://maps.googleapis.com/maps/api/staticmap?center=${p.meeting.lat},${p.meeting.lng}&zoom=15&size=640x220&scale=2&markers=color:0x3153be%7C${p.meeting.lat},${p.meeting.lng}${sty}&key=${gkey}` : null;
  const half = p.included.length > 0 && p.bring.length > 0 ? "pv-tile" : "pv-tile w";
  const users = <><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="9" r="2.4" /><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5" /></>;
  const kid = <><circle cx="8" cy="6" r="2.6" /><path d="M4 21v-6a4 4 0 0 1 8 0v6" /><circle cx="17" cy="11" r="2" /><path d="M14.3 21v-3.5a2.7 2.7 0 0 1 5.4 0V21" /></>;
  const child = p.categories.find((c) => /child|kid/i.test(c.title));

  const title = (
    <>
      <h1>{p.title}</h1>
      {p.rating && (
        <div className="pv-rate"><em className="pv-ta">Tripadvisor</em><Bubbles score={p.rating.score} /><b>{p.rating.score.toFixed(1)}</b><span>({p.rating.count})</span><i className="pv-dot">·</i><Share title={p.title} /></div>
      )}
      {!p.rating && <div className="pv-rate"><Share title={p.title} /></div>}
    </>
  );
  const rest = (
    <div className="pv-rest">
      <div className="pv-key">
        {key.map((k) => (
          <div key={k.b}><span className="pv-ic"><Svg d={k.i} /></span><div><b>{k.b}</b><small>{k.s}</small>{k.k && <Ex k={k.k} />}</div></div>
        ))}
      </div>
      <h2>Details</h2>
      <div className="pv-tiles">
        {p.meeting && (
          <div className="pv-tile w"><span className="ti"><Svg d={I.pin} /></span><div><small>Meeting point</small><b>{p.meeting.name}</b>{p.meeting.address && <span>{p.meeting.address}</span>}{maps && <a href={maps} target="_blank" rel="noreferrer">Open in Maps →</a>}{staticMap && maps && <a className="pv-smap" href={maps} target="_blank" rel="noreferrer"><img src={staticMap} alt={`Map of ${p.meeting.name}`} loading="lazy" /></a>}</div></div>
        )}
        {p.included.length > 0 && (
          <div className={half}><span className="ti"><Svg d={I.check} /></span><div><small>Included</small><Ex k="included" /><ul>{p.included.map((x) => <li key={x}>{x}</li>)}</ul></div></div>
        )}
        {p.bring.length > 0 && (
          <div className={half}><span className="ti"><Svg d={I.bag} /></span><div><small>What to bring</small><ul>{p.bring.map((x) => <li key={x}>{x}</li>)}</ul></div></div>
        )}
        {p.groupSize && <div className="pv-tile"><span className="ti"><Svg d={users} /></span><div><small>Group size</small><Ex k="groupSize" /><b>{p.groupSize}</b></div></div>}
        {p.ages && <div className="pv-tile"><span className="ti"><Svg d={kid} /></span><div><small>Ages</small><Ex k="ages" /><b>{p.ages}</b>{child && <span>{child.title} at child price</span>}</div></div>}
        {important.length > 0 && (
          <div className="pv-tile w"><span className="ti"><Svg d={I.info} /></span><div><small>Important to know</small><Ex k="important" /><ul>{important.map((x) => <li key={x}>{x}</li>)}</ul></div></div>
        )}
      </div>
    </div>
  );
  const box = <BookBox id={p.id} title={p.title} photo={p.photos[0]?.thumb || ""} categories={p.categories} slots={p.slots} fromPrice={p.fromPrice} freeCancelHours={p.freeCancelHours} fee={FEE_PERCENT} meeting={p.meeting?.name || ""} terms={TERMS_URL} privacy={PRIVACY_URL} cancelText={p.cancelText} />;
  const top = layout === "b" || layout === "c";

  return (
    <div className={"pv pv-l-" + layout}>
      <div className="pv-flag">Preview of the new booking page — nothing is booked or charged.</div>
      <SiteHeader id={id} />
      <div className="pv-wrap">
        {top && <div className="pv-title">{title}</div>}
        {!top && <Gallery photos={p.photos} variant={layout === "d" ? "film" : "strip"} />}
        <div className="pv-cols">
          <div className="pv-info">
            {top && <div className="pv-gal"><Gallery photos={p.photos} variant={layout === "b" ? "vertical" : "strip"} /></div>}
            <div className="pv-head">
              {!top && title}
              <Clamp html={p.description} />
            </div>
            {rest}
          </div>
          {box}
        </div>
      </div>
    </div>
  );
}
