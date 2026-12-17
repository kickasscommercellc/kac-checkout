import { searchActivities } from "@/lib/bokun";
export const dynamic = "force-dynamic";
// Tijdelijk: productlijst per leverancier opzoeken. Wordt direct weer verwijderd.
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").toLowerCase();
  const out: any[] = [];
  for (let p = 1; p <= 10; p++) {
    const r = await searchActivities(p, 100);
    const items = r.items || [];
    for (const i of items) {
      const v = i.vendor?.title || i.vendor?.name || "";
      if (!q || (v + " " + i.title).toLowerCase().includes(q)) out.push({ id: i.id, title: i.title, vendor: v });
    }
    if (items.length < 100) break;
  }
  return Response.json(out);
}
