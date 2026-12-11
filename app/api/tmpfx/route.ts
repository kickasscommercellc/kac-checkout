// TIJDELIJK: Repayd-entiteiten en koersen bekijken. Wordt direct weer verwijderd.
import { usdPerEur } from "../../../lib/fx";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("k") !== "bafc6c1849f9d534d30744dd") return new Response("Not found", { status: 404 });
  const tok = process.env.REPAYD_API_TOKEN;
  if (!tok) return Response.json({ error: "REPAYD_API_TOKEN ontbreekt" });
  const get = async (p: string) => { const r = await fetch("https://api.repayd.com/api" + p, { headers: { Authorization: "Bearer " + tok, Accept: "application/json" }, cache: "no-store" }); return { status: r.status, body: await r.json().catch(() => null) }; };
  const ents = await get("/entities?per_page=50");
  const list: any[] = Array.isArray(ents.body) ? ents.body : ents.body?.data ?? [];
  const out: any[] = [];
  for (const e of list) out.push({ uuid: e.uuid, name: e.name, is_live: e.is_live, usd: await get(`/entities/${e.uuid}/fx/USD/current`), eur: await get(`/entities/${e.uuid}/fx/EUR/current`) });
  let ecb: number | null = null; try { ecb = await usdPerEur(); } catch { /* */ }
  return Response.json({ entitiesStatus: ents.status, entities: out, raw: list.length ? undefined : ents.body, ecbUsdPerEur: ecb });
}
