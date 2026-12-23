import { getSession, stripeMode, stripeEnabled } from "../../lib/stripe";
import PayBtn from "./PayBtn";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false }, title: "iDEAL test" };

// Tijdelijke testpagina: €1 betalen met iDEAL via Stripe, zonder boeking. Weghalen na de test.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  let result: { ok: boolean; text: string } | null = null;
  if (sp.sid) {
    try {
      const s: any = await getSession(sp.sid);
      result = s.payment_status === "paid"
        ? { ok: true, text: `Betaald: €${(s.amount_total / 100).toFixed(2)} via iDEAL. Zie Stripe → Payments.` }
        : { ok: false, text: `Niet betaald (status: ${s.status} / ${s.payment_status}).` };
    } catch (e) { result = { ok: false, text: String(e) }; }
  }
  return (
    <main style={{ fontFamily: "Inter, system-ui, sans-serif", maxWidth: 460, margin: "80px auto", padding: 24, color: "#1f2937" }}>
      <h1 style={{ fontSize: 26, marginBottom: 6 }}>iDEAL test (Stripe)</h1>
      <p style={{ color: "#6b7280", marginTop: 0 }}>Betaal €1,00 met iDEAL. Er wordt niets geboekt. Modus: <b>{stripeEnabled() ? stripeMode() : "geen sleutel"}</b></p>
      {result && <div style={{ borderRadius: 14, padding: "14px 16px", margin: "18px 0", background: result.ok ? "#e6f4ec" : "#fdeceb", color: result.ok ? "#2f7a52" : "#b42318" }}>{result.text}</div>}
      <PayBtn />
    </main>
  );
}
