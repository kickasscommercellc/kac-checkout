"use client";
import { useEffect, useRef, useState } from "react";

type Photo = { large: string; thumb: string };

/** Foto's: strip (grote foto + rij), vertical (kolom links + grote foto) of film (rij foto's in eigen verhouding). */
export default function Gallery({ photos, variant = "strip" }: { photos: Photo[]; variant?: "strip" | "vertical" | "film" }) {
  const [i, setI] = useState(0);
  const thumbs = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLDivElement>(null);
  const x0 = useRef<number | null>(null);
  const n = photos.length;
  const go = (k: number) => setI((k + n) % n);
  useEffect(() => {
    thumbs.current?.children[i]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }, [i]);
  if (!n) return null;
  const share = async () => {
    try { if (navigator.share) await navigator.share({ url: location.href }); else await navigator.clipboard.writeText(location.href); } catch {}
  };
  const shareBtn = (
    <button className="pv-share" aria-label="Share" onClick={share}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5" /></svg>
    </button>
  );

  if (variant === "film") {
    const step = (d: number) => film.current?.scrollBy({ left: d * film.current.clientWidth * 0.7, behavior: "smooth" });
    return (
      <div className="pv-film-wrap">
        <div className="pv-film" ref={film}>
          {photos.map((p, k) => <img key={k} src={p.large} alt="" loading={k < 3 ? "eager" : "lazy"} />)}
        </div>
        {shareBtn}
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
      <span className="pv-count">{i + 1} / {n}</span>
      {shareBtn}
      {n > 1 && <><button className="pv-nav l" aria-label="Previous photo" onClick={() => go(i - 1)}>‹</button><button className="pv-nav r" aria-label="Next photo" onClick={() => go(i + 1)}>›</button></>}
      <div className="pv-dots">{photos.map((_, k) => <i key={k} className={k === i ? "on" : ""} />)}</div>
    </div>
  );
  const list = n > 1 && (
    <div className={variant === "vertical" ? "pv-vthumbs" : "pv-strip"} ref={thumbs}>
      {photos.map((p, k) => (
        <button key={k} className={k === i ? "on" : ""} onClick={() => setI(k)} aria-label={`Photo ${k + 1}`}><img src={p.thumb} alt="" loading="lazy" /></button>
      ))}
    </div>
  );
  return variant === "vertical" ? <div className="pv-vert">{list}{main}</div> : <div>{main}{list}</div>;
}
