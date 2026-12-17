import { notFound } from "next/navigation";
import Script from "next/script";
import { BLUEBAY_PRODUCTS, LIVE_TEST, loadPreview, previewAllowed } from "@/lib/preview";

export const dynamic = "force-dynamic";
export const metadata = { title: "Blue Bay Bonaire — preview", robots: { index: false, follow: false } };

const BLUE = "#006280";
const NAV = ["Zeiltochten", "Boot Huren", "Watersport", "Praktisch", "Over Ons", "Contact"];

/**
 * Pilot-preview: zo ziet een productpagina van bluebaybonaire.com eruit met onze kalender-widget
 * (alleen het boekblok, net als hun huidige Bókun-kalenderwidget). Er wordt niets geboekt of betaald.
 */
export default async function BlueBayProduct({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!BLUEBAY_PRODUCTS.some(([p]) => p === id) || !previewAllowed(id)) notFound();
  const p = await loadPreview(id, "nl").catch(() => null);
  if (!p) notFound();
  const photo = p.photos[0]?.large;
  return (
    <div lang="nl" style={{ fontFamily: "Arial, Helvetica, sans-serif", color: "#1f2937", background: "#fff", minHeight: "100vh" }}>
        <div style={{ background: "#fef3c7", color: "#78350f", textAlign: "center", fontSize: 13, padding: "8px 12px" }}>
          {LIVE_TEST[id] ? "Live test — dit product is echt te boeken en te betalen (alleen met kaart)." : "Preview — zo ziet de boekingswidget eruit op jullie website. Er wordt niets geboekt of betaald."}
        </div>
        <header style={{ display: "flex", alignItems: "center", gap: 24, padding: "14px 32px", borderBottom: "1px solid #e5e7eb", flexWrap: "wrap" }}>
          <img src="https://www.bluebaybonaire.com/images/brand/logo.svg" alt="Blue Bay Bonaire" style={{ height: 44 }} />
          <nav style={{ display: "flex", gap: 22, flex: 1, flexWrap: "wrap" }}>
            {NAV.map((n) => <span key={n} style={{ fontSize: 15, fontWeight: 600, color: "#1f2937" }}>{n}</span>)}
          </nav>
          <span style={{ background: BLUE, color: "#fff", fontWeight: 700, borderRadius: 99, padding: "10px 20px", fontSize: 15 }}>Boek nu</span>
          <span style={{ fontSize: 14, color: "#6b7280" }}>EN</span>
        </header>
        {photo && <div style={{ height: 340, background: `url(${photo}) center/cover` }} />}
        <main className="bb-main" style={{ maxWidth: 1080, margin: "0 auto", padding: "32px 24px 60px", display: "grid", gridTemplateColumns: "minmax(0,1fr) 420px", gap: 40 }}>
          <section>
            <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 8 }}>Home › {p.title}</div>
            <h1 style={{ fontSize: 32, color: BLUE, margin: "0 0 16px" }}>{p.title}</h1>
            <div style={{ fontSize: 16, lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: p.description }} />
          </section>
          <aside id="boeken">
            <h2 style={{ fontSize: 22, color: BLUE, margin: "0 0 12px" }}>Direct boeken</h2>
            {/* Zelfde opbouw als de Bókun-kalenderwidget; alleen de script-regel is anders. */}
            <div className="kacWidget" data-src={`https://checkout.kickasscommerce.com/w/preview/experience-calendar/${id}`} data-lang="nl" />
          </aside>
        </main>
        <Script src="/widget.js" strategy="afterInteractive" />
        <style>{`@media (max-width: 860px){ .bb-main{ grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
