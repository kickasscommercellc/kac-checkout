import Script from "next/script";
import { BLUEBAY_PRODUCTS, LIVE_TEST } from "@/lib/preview";

export const dynamic = "force-dynamic";
export const metadata = { title: "Blue Bay Bonaire — booking widget demo", robots: { index: false, follow: false } };

/**
 * Schone demo van alleen de kalender-widget (het boekblok rechts op hun productpagina),
 * zonder de site van Blue Bay eromheen. ?id=… kiest het product, ?lang=nl|en.
 */
export default async function Demo({ searchParams }: { searchParams: Promise<{ id?: string; lang?: string }> }) {
  const sp = await searchParams;
  const id = BLUEBAY_PRODUCTS.some(([p]) => p === Number(sp.id)) ? Number(sp.id) : 20376;
  const lang = sp.lang === "nl" ? "nl" : "en";
  const live = !!LIVE_TEST[id];
  return (
    <div style={{ minHeight: "100vh", background: "#f4f6f9", fontFamily: "Arial, Helvetica, sans-serif", padding: "48px 16px" }}>
      <div style={{ maxWidth: 420, margin: "0 auto" }}>
        <div style={{ textAlign: "center", fontSize: 13, color: live ? "#92400e" : "#6b7280", marginBottom: 18 }}>
          {live
            ? lang === "nl" ? "Live test — echte kaartbetaling" : "Live test — real card payment"
            : lang === "nl" ? "Demo — er wordt niets geboekt of betaald" : "Demo — nothing is booked or charged"}
        </div>
        <div style={{ background: "#fff", borderRadius: 20, border: "1px solid #e8ebf0", boxShadow: "0 8px 30px rgba(20,35,60,.08)", overflow: "hidden" }}>
          <div className="kacWidget" data-src={`https://checkout.kickasscommerce.com/w/preview/experience-calendar/${id}`} data-lang={lang} />
        </div>
      </div>
      <Script src="/widget.js" strategy="afterInteractive" />
    </div>
  );
}
