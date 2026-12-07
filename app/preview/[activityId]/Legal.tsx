"use client";
import { useState } from "react";

/**
 * Voorwaarden, privacy en annuleringsbeleid (uit Bókun).
 * mode "links": kleine regel onder de betaallogo's in de boekwidget.
 * mode "consent": akkoordregel onder de Pay-knop in de checkout.
 */
export default function Legal({ terms, privacy, cancelText, mode = "links" }: { terms: string; privacy: string; cancelText: string; mode?: "links" | "consent" }) {
  const [open, setOpen] = useState(false);
  const modal = open && (
    <div className="pv-modal" onClick={() => setOpen(false)}>
      <div className="pv-modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Cancellation policy">
        <button className="x" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
        <h4>Cancellation policy</h4>
        <p>{cancelText}</p>
      </div>
    </div>
  );
  if (mode === "consent") {
    return (
      <div className="ck-legal">
        By paying you agree to the <a href={terms} target="_blank" rel="noreferrer">Terms</a>, <a href={privacy} target="_blank" rel="noreferrer">Privacy policy</a> and <button onClick={() => setOpen(true)}>Cancellation policy</button>.
        {modal}
      </div>
    );
  }
  return (
    <div className="pv-legal">
      <a href={terms} target="_blank" rel="noreferrer">Terms</a><span>·</span>
      <a href={privacy} target="_blank" rel="noreferrer">Privacy</a><span>·</span>
      <button onClick={() => setOpen(true)}>Cancellation policy</button>
      {modal}
    </div>
  );
}
