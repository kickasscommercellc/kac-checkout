import { NextResponse } from "next/server";
import { baseUrl } from "../../../lib/baseurl";
import { createIdealSession, stripeEnabled } from "../../../lib/stripe";

/** Tijdelijke test: €1 via iDEAL (Stripe), zonder boeking in Bókun. Weghalen na de test. */
export async function POST(req: Request) {
  if (!stripeEnabled()) return NextResponse.json({ ok: false, error: "STRIPE_SECRET_KEY ontbreekt" }, { status: 500 });
  try {
    const back = `${baseUrl(req)}/ideal-test`;
    const s = await createIdealSession({
      amount: 1, currency: "EUR", ref: `TEST-${Date.now()}`, title: "Kick Ass Commerce iDEAL test",
      successUrl: `${back}?sid={CHECKOUT_SESSION_ID}`, cancelUrl: `${back}?sid={CHECKOUT_SESSION_ID}&cancel=1`,
    });
    return NextResponse.json({ ok: true, url: s.url });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 502 });
  }
}
