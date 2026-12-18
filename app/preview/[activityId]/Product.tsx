import { loadPreview, FEE_PERCENT, TERMS_URL, PRIVACY_URL } from "../../../lib/preview";
import Gallery from "./Gallery";
import BookBox from "./BookBox";
import Share from "./Share";
import Clamp from "./Clamp";
import { placeFor } from "../../../lib/places";
import "./map.css";
import { t as tr, type Lang } from "../../../lib/i18n";



const I = {
  boat: <path d="M3 16l2 3h14l2-3zM6 16V11h10l2 5M9 11V8h4v3M2 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />,
  back: <path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  people: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.8M18 19a6 6 0 0 0-3-5.2" /></>,
  cancel: <><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4M9.5 14.5l2 2 3.5-3.5" /></>,
  ticket: <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM9 12l2 2 4-4" />,
  pin: <><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  check: <path d="M5 12l5 5L20 7" />,
  bag: <path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
};
const Chev = () => <svg className="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 15 6-6 6 6" /></svg>;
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

/** Productpagina (titel, foto's, details, boekblok). Gebruikt door /preview en door de widget (/embed). */
export default async function Product({ id, layout = "b", embed = false, shareUrl, header, lang = "en" }: { id: number; layout?: string; embed?: boolean; shareUrl?: string; header?: React.ReactNode; lang?: Lang }) {
  const L = tr(lang);
  let p;
  try {
    p = await loadPreview(id, lang);
  } catch (e) {
    console.error(e);
    return (
      <div className="pv"><div className="pv-wrap"><h1>{L.loadFailTitle}</h1>
        <p>{L.loadFailText}</p></div></div>
    );
  }
  const lastBack = p.comeBack || p.important.find((s) => /last boat|return boat/i.test(s));
  // Label "Example text · fill in Bókun" uitgezet op verzoek; voorbeeldtekst blijft staan zolang PREVIEW_DEMO_FILL aan staat.
  const Ex = (_: { k: string }) => null;
  const tset = [...new Set(p.slots.map((s) => s.time))].sort();
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const hourly = tset.length > 2 && tset.every((t, i) => i === 0 || mins(t) - mins(tset[i - 1]) === 60);
  const facts = [
    p.durationText && { i: I.clock, t: p.durationText },
    tset.length > 1 && { i: I.boat, t: (hourly ? L.everyHour : L.departures)(tset[0], tset[tset.length - 1]) },
    lastBack && { i: I.back, t: L.returnWhenYouLike, k: p.comeBack ? "comeBack" : "" },
    p.maxPax && { i: I.people, t: L.maxPeople(p.maxPax) },
    p.freeCancelHours && { i: I.cancel, t: L.freeCancelFact(p.freeCancelHours) },
    { i: I.ticket, t: L.instantConfirmation },
  ].filter(Boolean) as { i: React.ReactNode; t: string; k?: string }[];
  const maps = p.meeting?.lat ? `https://www.google.com/maps/search/?api=1&query=${p.meeting.lat},${p.meeting.lng}` : p.meeting?.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.meeting.address)}` : null;
  const important = p.important.filter((s) => s !== lastBack);
  // Kaartje als plaatje (Google Static Maps), alleen als er een sleutel in Vercel staat.
  const gkey = process.env.GOOGLE_MAPS_KEY;
  const sty = ["feature:poi|visibility:off", "feature:transit|visibility:off", "feature:water|color:0xc9dcf2", "feature:landscape|color:0xf3f4f6"].map((x) => "&style=" + encodeURIComponent(x)).join("");
  const staticMap = gkey && p.meeting?.lat ? `https://maps.googleapis.com/maps/api/staticmap?center=${p.meeting.lat},${p.meeting.lng}&zoom=16&size=600x340&scale=2&markers=color:0x3153be%7C${p.meeting.lat},${p.meeting.lng}${sty}&key=${gkey}` : null;
  // Google-bedrijfsprofiel (Maps Embed API): naam, sterren, route. Anders het vaste kaartje.
  const place = placeFor(id);
  const embedMap = gkey && place ? `https://www.google.com/maps/embed/v1/place?key=${gkey}&q=${encodeURIComponent(place.q)}&center=${place.lat},${place.lng}&zoom=17&maptype=roadmap` : null;
  const mapsLink = place ? `https://maps.google.com/?cid=${place.cid}` : maps;
  const half = p.included.length > 0 && p.bring.length > 0 ? "pv-tile" : "pv-tile w";
  const users = <><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="9" r="2.4" /><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5" /></>;
  const kid = <><circle cx="8" cy="6" r="2.6" /><path d="M4 21v-6a4 4 0 0 1 8 0v6" /><circle cx="17" cy="11" r="2" /><path d="M14.3 21v-3.5a2.7 2.7 0 0 1 5.4 0V21" /></>;
  const child = p.categories.find((c) => /child|kid/i.test(c.title));

  const title = (
    <>
      <h1>{p.title}</h1>
      {p.rating && (
        <div className="pv-rate"><em className="pv-ta">Tripadvisor</em><Bubbles score={p.rating.score} /><b>{p.rating.score.toFixed(1)}</b><span>({p.rating.count})</span><i className="pv-dot">·</i><Share title={p.title} url={shareUrl} lang={lang} /></div>
      )}
      {!p.rating && <div className="pv-rate"><Share title={p.title} url={shareUrl} lang={lang} /></div>}
    </>
  );
  const rest = (
    <div className="pv-rest">
      {/* Rij met kernpunten (20 minutes / Come back / Instant confirmation) tijdelijk weg: Richard maakt hier iets nieuws voor. */}
      {p.meeting && (
        <details className="pv-sec" open>
          <summary><h2>{L.meetingPoint}</h2><Chev /></summary>
          <div className={"pv-meet" + (staticMap || embedMap ? " has-map" : "")}>
            <div className="txt">
              <span className="pin"><Svg d={I.pin} /></span>
              <div><b>{p.meeting.name}</b>{p.meeting.address && <span>{p.meeting.address}</span>}{mapsLink && <a href={mapsLink} target="_blank" rel="noreferrer">{L.openInMaps}</a>}</div>
            </div>
            {embedMap && <div className="map pv-gmap"><iframe src={embedMap} title={L.mapOf(place!.q)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen /></div>}
            {!embedMap && staticMap && maps && <a className="map" href={maps} target="_blank" rel="noreferrer" aria-label={L.openInMaps.replace(" ›", "")}><img src={staticMap} alt={L.mapOf(p.meeting.name || "")} loading="lazy" /></a>}
          </div>
        </details>
      )}
      <details className="pv-sec" open>
        <summary><h2>{L.whatsIncluded}</h2><Chev /></summary>
        <Ex k="included" />
        {p.included.length ? <ul className="pv-ticks">{p.included.map((x) => <li key={x}><Svg d={I.check} />{x}</li>)}</ul> : null}
      </details>
      <details className="pv-sec">
        <summary><h2>{L.additionalInfo}</h2><Chev /></summary>
        <ul className="pv-addl">
          {p.groupSize && <li>{p.groupSize}{p.demo.includes("groupSize") && <Ex k="groupSize" />}</li>}
          {p.ages && <li>{p.ages}{child ? L.atChildPrice(child.title) : ""}{p.demo.includes("ages") && <Ex k="ages" />}</li>}
          {p.bring.map((x) => <li key={x}>{x}</li>)}
          {important.map((x) => <li key={x}>{x}{p.demo.includes("important") && <Ex k="important" />}</li>)}
        </ul>
      </details>
      <details className="pv-sec pv-cxl">
        <summary><h2>{L.cancellationPolicy}</h2><Chev /></summary>
        <ul className="pv-cxl-list">{p.cancelLines.map((x) => <li key={x}>{x}</li>)}</ul>
      </details>
    </div>
  );
  const box = <BookBox id={p.id} title={p.title} photo={p.photos[0]?.thumb || ""} categories={p.categories} slots={p.slots} fromPrice={p.fromPrice} freeCancelHours={p.freeCancelHours} fee={FEE_PERCENT} meeting={p.meeting?.name || ""} terms={TERMS_URL} privacy={PRIVACY_URL} cancelText={p.cancelText} embed={embed} lang={lang} />;
  const top = layout === "b" || layout === "c";

  return (
    <div className={"pv pv-l-" + layout + (embed ? " pv-embed" : "")}>
      {header}
      <div className="pv-wrap">
        {top && <div className="pv-title">{title}</div>}
        {!top && <Gallery photos={p.photos} variant={layout === "d" ? "film" : "strip"} lang={lang} />}
        <div className="pv-cols">
          <div className="pv-info">
            {top && <div className="pv-gal"><Gallery photos={p.photos} variant={layout === "b" ? "vertical" : "strip"} lang={lang} /></div>}
            <div className="pv-head">
              {!top && title}
              <div className="pv-facts">{facts.map((f) => <div key={f.t}><Svg d={f.i} />{f.t}{f.k && <Ex k={f.k} />}</div>)}</div>
              <Clamp html={p.description} lang={lang} />
            </div>
            {rest}
          </div>
          {box}
        </div>
      </div>
    </div>
  );
}
