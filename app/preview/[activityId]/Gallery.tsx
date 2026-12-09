"use client";
import { useEffect, useRef, useState } from "react";

type Photo = { large: string; thumb: string };

/** Foto's: strip (grote foto + rij), vertical (kolom links + grote foto) of film (rij foto's in eigen verhouding). */
export default function Gallery({ photos, variant = "strip" }: { photos: Photo[]; variant?: "strip" | "vertical" | "film" }) {
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  const thumbs = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLDivElement>(null);
  const x0 = useRef<number | null>(null);
  const n = photos.length;
  const go = (k: number) => setI((k + n) % n);
  useEffect(() => {
    thumbs.current?.children[i]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }, [i]);
  if (!n) return null;

  if (variant === "film") {
    const step = (d: number) => film.current?.scrollBy({ left: d * film.current.clientWidth * 0.7, behavior: "smooth" });
    return (
      <div className="pv-film-wrap">
        <div className="pv-film" ref={film}>
          {photos.map((p, k) => <img key={k} src={p.large} alt="" loading={k < 3 ? "eager" : "lazy"} />)}
        </div>
        <span className="pv-count">{n} photos</span>
        <button className="pv-nav l" aria-label="Previous photos" onClick={() => step(-1)}>‹</button>
        <button className="pv-nav r" aria-label="Next photos" onClick={() => step(1)}>›</button>
      </div>
    );
  }

  const main = (
    <div className="pv-main"
      onTouchStart={(e) => (x0.current = e.touches[0].clientX)}
      onTouchEnd={(e) => { if (x0.current == null) return; const d = e.changedTouches[0].clientX - x0.current; if (Math.abs(d) > 40) go(i + (d < 0 ? 1 : -1)); x0.current = null; }}>
      <div className="bg" style={{ backgroundImage: `url(${photos[i].large})` }} />
      <img src={photos[i].large} alt="" />
      <button className="pv-count" onClick={() => setAll(true)} aria-label="Show all photos">{i + 1} / {n}</button>
      {n > 1 && <><button className="pv-nav l" aria-label="Previous photo" onClick={() => go(i - 1)}>‹</button><button className="pv-nav r" aria-label="Next photo" onClick={() => go(i + 1)}>›</button></>}
      <div className="pv-dots">{photos.map((_, k) => <i key={k} className={k === i ? "on" : ""} />)}</div>
    </div>
  );
  // Kolom links: maximaal MAX miniaturen; bij meer foto's wordt de laatste een "See more"-tegel (zoals Viator).
  const MAX = 5;
  const more = variant === "vertical" && n > MAX;
  const shown = more ? photos.slice(0, MAX - 1) : photos;
  const list = n > 1 && (
    <div className={variant === "vertical" ? "pv-vthumbs" : "pv-strip"} ref={thumbs}>
      {shown.map((p, k) => (
        <button key={k} className={k === i ? "on" : ""} onClick={() => setI(k)} aria-label={`Photo ${k + 1}`}><img src={p.thumb} alt="" loading="lazy" /></button>
      ))}
      {more && (
        <button className={"pv-seemore" + (i >= MAX - 1 ? " on" : "")} onClick={() => setAll(true)} aria-label={`See all ${n} photos`}>
          <img src={photos[MAX - 1].thumb} alt="" loading="lazy" /><span>See more</span>
        </button>
      )}
    </div>
  );
  const grid = all && (
    <div className="pv-allph" role="dialog" aria-label="All photos">
      <div className="hd"><b>{n} photos</b><button aria-label="Close" onClick={() => setAll(false)}>✕</button></div>
      <div className="gr">
        {photos.map((p, k) => (
          <button key={k} onClick={() => { setI(k); setAll(false); }} aria-label={`Show photo ${k + 1}`}><img src={p.large} alt="" loading="lazy" /></button>
        ))}
      </div>
    </div>
  );
  return variant === "vertical" ? <div className="pv-vert">{list}{main}{grid}</div> : <div>{main}{list}{grid}</div>;
}
