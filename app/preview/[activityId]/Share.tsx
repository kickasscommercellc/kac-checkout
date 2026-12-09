"use client";
import { useState } from "react";

/** "Share"-link naast de reviews: opent een deelvenster met kant-en-klare berichten. */
const I = ({ children }: { children: React.ReactNode }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);

export default function Share({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? location.href.split("#")[0] : "";
  const msg = `I found this and thought you'd love it: ${title}`;
  const enc = encodeURIComponent;
  const items = [
    { k: "copy", label: copied ? "Link copied ✓" : "Copy link", icon: <I><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></I> },
    { k: "mail", label: "Email", href: `mailto:?subject=${enc("Check out this trip: " + title)}&body=${enc(msg + "\n\nCheck it out: " + url)}`, icon: <I><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></I> },
    { k: "wa", label: "WhatsApp", href: `https://wa.me/?text=${enc(msg + " " + url)}`, icon: <I><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" /><path d="M9 9.5c0 2.5 2.5 5 5 5l1.2-1.2-1.8-1-1 .6c-.8-.4-1.5-1.1-1.9-1.9l.6-1-1-1.8z" /></I> },
    { k: "fb", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, icon: <I><circle cx="12" cy="12" r="9" /><path d="M13 21v-8h2.5l.5-3H13V8.5c0-.9.4-1.5 1.6-1.5H16V4.4c-.5-.1-1.4-.2-2.3-.2C11.6 4.2 10 5.5 10 8v2H8v3h2v8" /></I> },
    { k: "x", label: "X (Twitter)", href: `https://twitter.com/intent/tweet?text=${enc(msg)}&url=${enc(url)}`, icon: <I><path d="M4 4l16 16M20 4 4 20" /></I> },
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };
  return (
    <>
      <button className="pv-sharelink" onClick={() => setOpen(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3m0 0L8 7m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
        <span>Share</span>
      </button>
      {open && (
        <div className="pv-modal" onClick={() => setOpen(false)}>
          <div className="pv-sharebox" role="dialog" aria-label="Share" onClick={(e) => e.stopPropagation()}>
            <div className="hd"><button className="x" aria-label="Close" onClick={() => setOpen(false)}>✕</button><b>Share</b><span /></div>
            {items.map((it) => it.href
              ? <a key={it.k} href={it.href} target={it.k === "mail" ? undefined : "_blank"} rel="noreferrer" onClick={() => setTimeout(() => setOpen(false), 300)}>{it.icon}<span>{it.label}</span></a>
              : <button key={it.k} onClick={copy}>{it.icon}<span>{it.label}</span></button>)}
          </div>
        </div>
      )}
    </>
  );
}
