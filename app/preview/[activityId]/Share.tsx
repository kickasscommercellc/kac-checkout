"use client";
import { t as tr, type Lang } from "../../../lib/i18n";
import { useState } from "react";

/** "Share"-link naast de reviews: opent een deelvenster met kant-en-klare berichten. */
const I = ({ children }: { children: React.ReactNode }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);

export default function Share({ title, url: shareUrl, lang = "en" }: { title: string; url?: string; lang?: Lang }) {
  const L = tr(lang);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  // In de widget: de pagina van de partner delen (doorgegeven door widget.js), niet onze eigen link.
  const url = shareUrl || (typeof window !== "undefined" ? location.href.split("#")[0] : "");
  const msg = L.shareMsg(title);
  const enc = encodeURIComponent;
  const items = [
    { k: "copy", label: copied ? L.linkCopied : L.copyLink, icon: <I><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></I> },
    { k: "mail", label: L.email, href: `mailto:?subject=${enc(L.shareSubject(title))}&body=${enc(msg + "\n\n" + L.shareCheck + " " + url)}`, icon: <I><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></I> },
    { k: "wa", label: "WhatsApp", href: `https://wa.me/?text=${enc(msg + " " + url)}`, icon: <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden><path d="M3.6 20.4l1.25-4.3A8.9 8.9 0 1 1 8 19.2z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" /><path fill="currentColor" d="M9.2 7.4c.25-.4.55-.45.85-.45h.45c.2 0 .4.1.5.35l.85 1.95c.1.25.05.45-.1.65l-.6.7c-.1.15-.15.3-.05.5.6 1.05 1.45 1.85 2.5 2.45.2.1.4.1.5-.05l.75-.85c.2-.2.4-.25.65-.15l1.9.85c.25.1.35.3.35.55v.35c0 .45-.25.9-.65 1.1-1.05.55-2.35.45-3.6-.2a9.4 9.4 0 0 1-4.15-4.1c-.6-1.2-.65-2.35-.1-3.45z" /></svg> },
    { k: "fb", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, icon: <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10.2" fill="currentColor" /><path fill="#fff" d="M13.6 22.1v-7.6h2.45l.4-2.95H13.6V9.7c0-.85.25-1.45 1.45-1.45h1.5V5.6c-.25-.05-1.15-.1-2.2-.1-2.15 0-3.65 1.3-3.65 3.75v2.3H8.25v2.95h2.45v7.45z" /></svg> },
    { k: "x", label: "X (Twitter)", href: `https://twitter.com/intent/tweet?text=${enc(msg)}&url=${enc(url)}`, icon: <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" /></svg> },
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };
  return (
    <>
      <button className="pv-sharelink" onClick={() => setOpen(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3m0 0L8 7m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
        <span>{L.share}</span>
      </button>
      {open && (
        <div className="pv-modal" onClick={() => setOpen(false)}>
          <div className="pv-sharebox" role="dialog" aria-label={L.share} onClick={(e) => e.stopPropagation()}>
            <div className="hd"><button className="x" aria-label={L.close} onClick={() => setOpen(false)}>✕</button><b>{L.share}</b><span /></div>
            {items.map((it) => it.href
              ? <a key={it.k} href={it.href} target={it.k === "mail" ? undefined : "_blank"} rel="noreferrer" onClick={() => setTimeout(() => setOpen(false), 300)}>{it.icon}<span>{it.label}</span></a>
              : <button key={it.k} onClick={copy}>{it.icon}<span>{it.label}</span></button>)}
          </div>
        </div>
      )}
    </>
  );
}
