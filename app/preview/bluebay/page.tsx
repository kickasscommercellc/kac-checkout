import { BLUEBAY_PRODUCTS } from "@/lib/preview";

export const metadata = { title: "Blue Bay Bonaire — preview" };

// Overzicht voor de pilot: alle Blue Bay-producten met een link naar hun preview.
export default function BlueBay() {
  return (
    <div style={{ background: "#f5f6fa", minHeight: "100vh", padding: "40px 16px" }}>
      <div style={{ maxWidth: 640, margin: "0 auto" }}>
        <div style={{ background: "#fef3c7", color: "#78350f", borderRadius: 10, padding: "10px 14px", fontSize: 14, marginBottom: 20 }}>
          Preview — nothing is booked or charged.
        </div>
        <h1 style={{ fontSize: 26, margin: "0 0 6px" }}>Blue Bay Bonaire</h1>
        <p style={{ color: "#667", margin: "0 0 20px" }}>Pilot: all bookable products</p>
        <div style={{ background: "#fff", borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,.06)", overflow: "hidden" }}>
          {BLUEBAY_PRODUCTS.map(([id, title], i) => (
            <a key={id} href={`/preview/bluebay/${id}`} style={{ display: "flex", justifyContent: "space-between", padding: "16px 20px", borderTop: i ? "1px solid #eef0f4" : "none", color: "#1f2937", textDecoration: "none", fontWeight: 600 }}>
              <span>{title}</span><span style={{ color: "#3451c7" }}>Open ›</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
