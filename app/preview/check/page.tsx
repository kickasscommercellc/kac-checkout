import { getActivity, searchActivities } from "../../../lib/bokun";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bókun check", robots: { index: false, follow: false } };

/**
 * TIJDELIJK: welke productvelden vult elke partner in Bókun? Alleen ja/nee en aantallen, geen klantgegevens.
 * Wordt na controle weer verwijderd.
 */
const txt = (v: any) => (typeof v === "string" ? v.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "");
const len = (v: any) => (Array.isArray(v) ? v.length : 0);

function fields(a: any) {
  const cp = a.rates?.[0]?.cancellationPolicy || a.cancellationPolicy;
  const sp = a.startPoints?.[0];
  const geo = sp?.address?.geoPoint || sp?.geoPoint || a.googlePlace?.geoLocationCenter;
  const tr = a.tripAdvisorReview;
  return {
    "Photos": len(a.photos) + (a.keyPhoto ? 1 : 0),
    "Description": txt(a.description).length,
    "Excerpt": txt(a.excerpt).length,
    "Tripadvisor": tr?.rating ? `${tr.rating} (${tr.numReviews ?? "?"})` : "",
    "Duration": a.durationText || (a.durationMinutes ? `${a.durationMinutes} min` : "") || "",
    "Included": txt(a.included).length || len(a.inclusions),
    "Excluded": txt(a.excluded).length || len(a.exclusions),
    "What to bring": txt(a.requirements).length,
    "Know before you go": txt(a.attention).length || len(a.knowBeforeYouGoItems),
    "Meeting point": sp?.title || a.googlePlace?.name || "",
    "Coordinates": geo ? "yes" : "",
    "Pickup": a.pickupService ? "yes" : "",
    "Min. age": a.minAge ?? "",
    "Max group": a.maxPerBooking ?? a.bookingCutoff?.maxPerBooking ?? "",
    "Pricing categories": (a.pricingCategories || []).map((c: any) => c.title).join(", "),
    "Languages": (a.guidanceTypes || []).flatMap((g: any) => g.languages || []).join(", "),
    "Cancellation": cp ? `${cp.policyType || ""} ${(cp.penaltyRules || []).map((r: any) => `${r.cutoffHours}h/${r.percentage ?? r.charge ?? "?"}%`).join(" ")}`.trim() || cp.title || "set" : "",
  } as Record<string, string | number>;
}

export default async function Check() {
  let items: any[] = [];
  let total = 0;
  let err = "";
  try {
    const r = await searchActivities(1, 100);
    items = r.items || [];
    total = r.totalHits ?? items.length;
  } catch (e: any) {
    err = String(e?.message || e);
  }
  const rows = await Promise.all(
    items.slice(0, 60).map(async (it) => {
      try {
        const a: any = await getActivity(Number(it.id));
        return { id: it.id, title: a.title || it.title, vendor: a.vendor?.title || it.vendor?.title || "", f: fields(a) };
      } catch (e: any) {
        return { id: it.id, title: it.title, vendor: it.vendor?.title || "", f: null as any, err: String(e?.message || e).slice(0, 80) };
      }
    }),
  );
  const cols = rows.find((r) => r.f) ? Object.keys(rows.find((r) => r.f)!.f) : [];
  return (
    <div style={{ fontFamily: "system-ui", padding: 20, fontSize: 13 }}>
      <h1 style={{ fontSize: 20 }}>Bókun check: {total} products in channel {err && <span style={{ color: "#b91c1c" }}>— {err}</span>}</h1>
      <table id="chk" style={{ borderCollapse: "collapse" }}>
        <thead><tr>{["ID", "Vendor", "Product", ...cols].map((c) => <th key={c} style={{ textAlign: "left", borderBottom: "1px solid #ccc", padding: "4px 8px", position: "sticky", top: 0, background: "#fff" }}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td style={{ padding: "4px 8px" }}>{r.id}</td><td style={{ padding: "4px 8px" }}>{r.vendor}</td><td style={{ padding: "4px 8px" }}>{r.title}</td>
              {r.f ? cols.map((c) => <td key={c} style={{ padding: "4px 8px", color: r.f[c] === "" || r.f[c] === 0 ? "#b91c1c" : undefined }}>{r.f[c] === "" || r.f[c] === 0 ? "—" : String(r.f[c])}</td>) : <td colSpan={cols.length} style={{ color: "#b91c1c" }}>{(r as any).err}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
