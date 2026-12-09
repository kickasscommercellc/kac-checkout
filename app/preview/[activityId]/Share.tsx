"use client";
import { useState } from "react";

/** "Share"-link naast de titel: deelmenu op mobiel, anders link kopiëren. */
export default function Share() {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ url: location.href });
      else { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch {}
  };
  return (
    <button className="pv-sharelink" onClick={share}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3m0 0L8 7m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
      <span>{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}
