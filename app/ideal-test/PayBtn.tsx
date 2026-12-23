"use client";
import { useState } from "react";
export default function PayBtn() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <>
      <button disabled={busy} onClick={async () => {
        setBusy(true); setErr("");
        const r = await fetch("/api/ideal-test", { method: "POST" }).then((x) => x.json()).catch(() => ({ ok: false, error: "netwerkfout" }));
        if (r.ok) location.href = r.url; else { setErr(r.error); setBusy(false); }
      }} style={{ width: "100%", padding: 15, border: 0, borderRadius: 999, background: "#3153be", color: "#fff", fontSize: 17, fontWeight: 700, cursor: "pointer" }}>
        {busy ? "Even geduld…" : "Betaal €1,00 met iDEAL"}
      </button>
      {err && <p style={{ color: "#b42318" }}>{err}</p>}
    </>
  );
}
