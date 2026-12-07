"use client";
import { useState } from "react";

/** Voetregel onder de widget: voorwaarden, privacy en annuleringsbeleid (uit Bókun). */
export default function Legal({ terms, privacy, cancelText }: { terms: string; privacy: string; cancelText: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="pv-legal">
      <a href={terms} target="_blank" rel="noreferrer">Terms and conditions</a>
      <a href={privacy} target="_blank" rel="noreferrer">Privacy policy</a>
      <button onClick={() => setOpen(true)}>Cancellation policy</button>
      {open && (
        <div className="pv-modal" onClick={() => setOpen(false)}>
          <div className="pv-modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Cancellation policy">
            <button className="x" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
            <h4>Cancellation policy</h4>
            <p>{cancelText}</p>
          </div>
        </div>
      )}
    </div>
  );
}
