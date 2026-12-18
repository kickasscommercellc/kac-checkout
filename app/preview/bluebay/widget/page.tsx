import Script from "next/script";
import { BLUEBAY_PRODUCTS, LIVE_TEST } from "@/lib/preview";
import Messages from "./Messages";

export const dynamic = "force-dynamic";
export const metadata = { title: "Blue Bay Bonaire — booking widget demo", robots: { index: false, follow: false } };

/**
 * Demo voor Blue Bay: kies tussen (1) productpagina-widget (hele productpagina) en (2) kalender-widget (alleen het boekblok).
 * ?id=… product, ?view=product|calendar. Voorlopig alleen Engels.
 */
export default async function Demo({ searchParams }: { searchParams: Promise<{ id?: string; view?: string }> }) {
  const sp = await searchParams;
  const id = BLUEBAY_PRODUCTS.some(([p]) => p === Number(sp.id)) ? Number(sp.id) : 1387091;
  const view = sp.view === "product" ? "product" : "calendar";
  const live = !!LIVE_TEST[id];
  const tabs: [string, string, string][] = [
    ["product", "Product page widget", "The full product page: photos, description, details and booking."],
    ["calendar", "Calendar widget", "Only the booking block, to place next to your own product text."],
  ];
  return (
    <div style={{ minHeight: "100vh", background: "#f4f6f9", fontFamily: "Arial, Helvetica, sans-serif", padding: "40px 16px 60px" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        <h1 style={{ textAlign: "center", fontSize: 24, margin: "0 0 6px", color: "#111827" }}>Blue Bay Bonaire — booking widget</h1>
        <div style={{ textAlign: "center", fontSize: 13, color: live ? "#92400e" : "#6b7280", marginBottom: 20 }}>
          {live ? "Live test — real card payment" : "Demo — nothing is booked or charged"}
        </div>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "stretch", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
          {tabs.map(([k, t, d], i) => {
            const on = k === view;
            return (
              <a key={k} href={`?id=${id}&view=${k}`} style={{ width: 280, boxSizing: "border-box", textDecoration: "none", borderRadius: 16, padding: "14px 16px", background: "#fff", border: on ? "2px solid #3451c7" : "1px solid #d6dcea", boxShadow: on ? "0 6px 20px rgba(52,81,199,.15)" : "none", color: "#111827" }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: on ? "#3451c7" : "#111827" }}>{i + 1}. {t}</div>
                <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4, lineHeight: 1.4 }}>{d}</div>
              </a>
            );
          })}
        </div>
        <div style={{ margin: "0 auto", maxWidth: view === "product" ? 1180 : 420, background: "#fff", borderRadius: 20, border: "1px solid #e8ebf0", boxShadow: "0 8px 30px rgba(20,35,60,.08)", overflow: "hidden" }}>
          <div className="kacWidget" data-src={`https://checkout.kickasscommerce.com/w/preview/${view === "product" ? "experience" : "experience-calendar"}/${id}`} data-lang="en" />
        </div>
      </div>
      <Messages />
      <Script src="/widget.js" strategy="afterInteractive" />
    </div>
  );
}
