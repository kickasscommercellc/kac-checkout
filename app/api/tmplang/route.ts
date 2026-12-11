import { NextResponse } from "next/server";
import { searchActivities } from "../../../lib/bokun";

// TIJDELIJK: welke producten zijn in Bókun vertaald naar NL en DE? Direct weer verwijderen na het uitlezen.
export const dynamic = "force-dynamic";
export async function GET() {
  const out: Record<string, { id: number; title: string; desc: string }[]> = {};
  for (const lang of ["EN", "NL", "DE"]) {
    const r = await searchActivities(1, 100, lang).catch((e) => ({ items: [], err: String(e) } as any));
    out[lang] = (r.items || []).map((a: any) => ({ id: a.id, title: a.title, desc: String(a.excerpt || a.summary || a.description || "").replace(/<[^>]+>/g, "").slice(0, 90) }));
  }
  return NextResponse.json(out);
}
