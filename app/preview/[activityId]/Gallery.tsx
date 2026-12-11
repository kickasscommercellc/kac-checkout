"use client";
import { useEffect, useRef, useState } from "react";
import { t as tr, type Lang } from "../../../lib/i18n";

type Photo = { large: string; thumb: string };

/** Foto's: strip (grote foto + rij), vertical (kolom links + grote foto) of film (rij foto's in eigen verhouding). */
export default function Gallery({ photos, variant = "strip", lang = "en" }: { photos: Photo[]; variant?: "strip" | "vertical" | "film"; lang?: Lang }) {
  const L = tr(lang);
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null); // grote weergave (lightbox)
  const zx = useRef<number | null>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLDivElement>(null);
  const x0 = useRef<number | null>(null);
  const n = photos.length;
  const go = (k: number) => setI((k + n) % n);
  useEffect(() => {
    if (zoom === null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(null);
      if (e.key === "ArrowRight") setZoom((z) => (z === null ? z : (z + 1) % n));
      if (e.key === "ArrowLeft") setZoom((z) => (z === null ? z : (z - 1 + n) % n));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [zoom, n]);
  const lbStrip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (zoom !== null) lbStrip.current?.children[zoom]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [zoom]);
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
        <button className="pv-nav l" aria-label={L.prevPhotos} onClick={() => step(-1)}>‹</button>
        <button className="pv-nav r" aria-label={L.nextPhotos} onClick={() => step(1)}>›</button>
      </div>
    );
  }

  const main = (
    <div className="pv-main"
      onTouchStart={(e) => (x0.current = e.touches[0].clientX)}
      onTouchEnd={(e) => { if (x0.current == null) return; const d = e.changedTouches[0].clientX - x0.current; if (Math.abs(d) > 40) go(i + (d < 0 ? 1 : -1)); x0.current = null; }}>
      <div className="bg" style={{ backgroundImage: `url(${photos[i].large})` }} />
      <img src={photos[i].large} alt="" onClick={() => setZoom(i)} style={{ cursor: "zoom-in" }} />
      <button className="pv-count" onClick={() => setAll(true)} aria-label={L.showAllPhotos}>{i + 1} / {n}</button>
      {n > 1 && <><button className="pv-nav l" aria-label={L.prevPhoto} onClick={() => go(i - 1)}>‹</button><button className="pv-nav r" aria-label={L.nextPhoto} onClick={() => go(i + 1)}>›</button></>}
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
        <button key={k} className={k === i ? "on" : ""} onClick={() => setI(k)} aria-label={L.photoN(k + 1)}><img src={p.thumb} alt="" loading="lazy" /></button>
      ))}
      {more && (
        <button className={"pv-seemore" + (i >= MAX - 1 ? " on" : "")} onClick={() => setAll(true)} aria-label={L.seeAllPhotos(n)}>
          <img src={photos[MAX - 1].thumb} alt="" loading="lazy" /><span>{L.seeMore}</span>
        </button>
      )}
    </div>
  );
  const grid = all && (
    <div className="pv-allph" role="dialog" aria-label={L.allPhotos}>
      <div className="hd"><b>{L.nPhotos(n)}</b><button aria-label={L.close} onClick={() => setAll(false)}>✕</button></div>
      <div className="gr">
        {photos.map((p, k) => (
          <button key={k} onClick={() => { setI(k); setZoom(k); }} aria-label={L.showPhotoN(k + 1)}><img src={p.large} alt="" loading="lazy" /></button>
        ))}
      </div>
    </div>
  );
  const lightbox = zoom !== null && (
    <div className="pv-lightbox" role="dialog" aria-label={L.photoViewer} onClick={() => setZoom(null)}>
      <div className="lb-in" onClick={(e) => e.stopPropagation()}>
        <div className="lb-photo"
          onTouchStart={(e) => (zx.current = e.touches[0].clientX)}
          onTouchEnd={(e) => { if (zx.current == null) return; const d = e.changedTouches[0].clientX - zx.current; if (Math.abs(d) > 40) setZoom((zoom + (d < 0 ? 1 : -1) + n) % n); zx.current = null; }}>
          <div className="lb-bg" style={{ backgroundImage: `url(${photos[zoom].large})` }} />
          <img src={photos[zoom].large.replace(/w=\d+/, "w=2000")} alt="" />
          <button className="lb-btn x" aria-label={L.close} onClick={() => setZoom(null)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
          {n > 1 && <>
            <button className="lb-btn l" aria-label={L.prevPhoto} onClick={() => setZoom((zoom - 1 + n) % n)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m6-6-6 6 6 6" /></svg></button>
            <button className="lb-btn r" aria-label={L.nextPhoto} onClick={() => setZoom((zoom + 1) % n)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></button>
          </>}
          <span className="lb-cnt">{zoom + 1} / {n}</span>
        </div>
        {n > 1 && (
          <div className="lb-strip" ref={lbStrip}>
            {photos.map((p, k) => (
              <button key={k} className={k === zoom ? "on" : ""} onClick={() => setZoom(k)} aria-label={L.photoN(k + 1)}><img src={p.thumb} alt="" loading="lazy" /></button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
  return variant === "vertical" ? <div className="pv-vert">{list}{main}{grid}{lightbox}</div> : <div>{main}{list}{grid}{lightbox}</div>;
}
