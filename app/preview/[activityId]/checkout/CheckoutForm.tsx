"use client";
import { useEffect, useState } from "react";

const METHODS: [string, string, string?][] = [
  ["ideal", "iDEAL | Wero"],
  ["card", "Credit / debit card", "(Visa, Mastercard, Maestro, Discover, Diners)"],
  ["applepay", "Apple Pay"],
  ["googlepay", "Google Pay"],
];

function CheckoutForm({ total, terms, privacy }: { total: number; terms: string; privacy: string }) {
  const [m, setM] = useState("ideal");
  const [msg, setMsg] = useState(false);
  return (
    <>
      <div className="ck-card">
        <h2><span className="ck-n">1</span>Your details</h2>
        <div className="ck-row"><div><label>First name</label><input /></div><div><label>Last name</label><input /></div></div>
        <label>Email</label><input type="email" />
        <div className="ck-row"><div><label>Country</label><select defaultValue="US"><option value="US">United States</option><option value="NL">Netherlands</option><option value="CA">Canada</option><option value="DE">Germany</option></select></div><div><label>Phone (optional)</label><input type="tel" /></div></div>
      </div>
      <div className="ck-card">
        <h2><span className="ck-n">2</span>Choose how to pay</h2>
        {METHODS.map(([k, t, s]) => (
          <div key={k} className={"ck-pm" + (m === k ? " on" : "")} onClick={() => setM(k)} role="radio" aria-checked={m === k}>
            <span className="r" /><span>{t} {s && <small>{s}</small>}</span>
          </div>
        ))}
        <button className="ck-pay" onClick={() => setMsg(true)}>Pay ${total.toFixed(2)}</button>
        {msg && <div className="ck-msg">This is a preview: no payment is taken and nothing is booked.</div>}
        <div className="ck-legal">By paying you agree to the <a href={terms} target="_blank" rel="noreferrer">Terms</a> and <a href={privacy} target="_blank" rel="noreferrer">Privacy policy</a>.</div>
      </div>
    </>
  );
}

/** Teller "Holding your spot" (in de preview start hij op 15:00). */
export function Hold() {
  const [left, setLeft] = useState(900);
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return <div className="ck-hold"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{verticalAlign:"-3px",marginRight:6}}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></svg>Holding your spot for <b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b></div>;
}

export default CheckoutForm;
