import { NextResponse } from "next/server";
import { abortReserved } from "../../../../lib/bokun";
import { decodeOrder } from "../../../../lib/order";

/** Reservering vrijgeven: klant past iets aan, de tijd is om, of de pagina wordt gesloten (sendBeacon). */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  try {
    const o = decodeOrder(String(b.order || ""));
    await abortReserved(o.confirmationCode, Boolean(b.timeout));
  } catch { /* ongeldig, verlopen of al vrijgegeven */ }
  return NextResponse.json({ ok: true });
}
