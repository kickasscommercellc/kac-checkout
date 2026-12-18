export const metadata = { title: "Kick Ass Commerce — secure checkout", robots: { index: false, follow: false } };

// Neutrale startpagina: geen demo van een partner meer (partners krijgen een eigen demolink, bv. /preview/bluebay/widget).
export default function Home() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f4f6f9", fontFamily: "Inter, system-ui, -apple-system, Arial, sans-serif", color: "#1f2937", padding: 24 }}>
      <div style={{ textAlign: "center", maxWidth: 420 }}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#3153be" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4.5" y="10" width="15" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><circle cx="12" cy="15.5" r="1.3" /></svg>
        <h1 style={{ fontSize: 22, margin: "12px 0 6px" }}>Kick Ass Commerce</h1>
        <p style={{ color: "#6b7280", margin: "0 0 18px", lineHeight: 1.5 }}>Secure booking and payment checkout for our partners.</p>
        <a href="https://kickasscommerce.com" style={{ color: "#3153be", fontWeight: 700, textDecoration: "none" }}>kickasscommerce.com ›</a>
      </div>
    </div>
  );
}
