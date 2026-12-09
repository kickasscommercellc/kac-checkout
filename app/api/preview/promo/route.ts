import { NextResponse } from "next/server";
import { loadPreview, previewAllowed, quotePromo } from "../../../../lib/preview";

/** Preview: promocode controleren bij Bókun (geen boeking, alleen prijs opvragen). */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id);
  const code = String(b.code || "").trim().slice(0, 40);
  if (!previewAllowed(id) || !code || !/^[\w-]+$/.test(code)) return NextResponse.json({ ok: false });
  try {
    const p = await loadPreview(id);
    const slot = p.slots.find((s) => s.date === b.d && s.time === b.t);
    const qty: Record<number, number> = Object.fromEntries(Object.entries(b.qty || {}).map(([k, v]) => [Number(k), Math.max(0, Math.min(50, Number(v) || 0))]));
    const extras = (Array.isArray(b.extras) ? b.extras : [])
      .map((e: any) => ({ id: Number(e.id), n: Math.max(0, Math.min(50, Number(e.n) || 0)), perPerson: !!p.extras.find((x) => x.id === Number(e.id))?.perPerson }))
      .filter((e: any) => p.extras.some((x) => x.id === e.id && !x.included));
    const base = { id, rateId: p.rateId, date: String(b.d || ""), startTimeId: slot?.startTimeId, qty, extras };
    // Eerst precies zoals ingetypt, daarna in hoofdletters (codes worden meestal zo aangemaakt).
    let used = code;
    let r = await quotePromo({ ...base, code });
    if (!r.ok && code !== code.toUpperCase()) { used = code.toUpperCase(); r = await quotePromo({ ...base, code: used }); }
    return NextResponse.json(r.ok ? { ...r, code: used } : r);
  } catch {
    return NextResponse.json({ ok: false });
  }
}
