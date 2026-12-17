import { BLUEBAY_PRODUCTS } from "@/lib/preview";

export const dynamic = "force-dynamic";

const ORIGIN = "https://www.bluebaybonaire.com";

/**
 * Pilot-preview voor de eigenaar van Blue Bay (met hun akkoord): hun eigen productpagina,
 * maar met onze kalender-widget op de plek van de Bókun-kalenderwidget.
 * ?path=/en/sailing-tours/sail-snorkel-dinner/   (pagina op bluebaybonaire.com)
 * ?id=1387091                                    (optioneel: ander product in de widget, bv. de testtour)
 * Tracking (Google Tag Manager, Vercel Insights) wordt weggelaten, zodat hun statistieken niet vervuilen.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const path = sp.get("path") || "/en/sailing-tours/sail-snorkel-dinner/";
  if (!/^\/[a-z0-9\-\/]*$/i.test(path)) return new Response("Bad path", { status: 400 });
  const id = Number(sp.get("id") || 0);
  if (id && !BLUEBAY_PRODUCTS.some(([p]) => p === id)) return new Response("Unknown product", { status: 400 });
  const lang = path.startsWith("/en/") ? "en" : "nl";

  const res = await fetch(ORIGIN + path, { cache: "no-store", headers: { "User-Agent": "Mozilla/5.0 KAC-preview" } });
  if (!res.ok) return new Response("Page not found", { status: 404 });
  let html = await res.text();

  // Bókun-scripts en tracking eruit.
  html = html.replace(/<script\b[^>]*src="[^"]*(bokun|googletagmanager|_vercel\/insights|lead-source)[^"]*"[^>]*>\s*<\/script>/gi, "");
  html = html.replace(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (all, body) => (/googletagmanager|gtag\(|dataLayer|BokunWidgets/.test(body) ? "" : all));
  // Ander product in de widget (alleen producten uit de Blue Bay-lijst).
  if (id) html = html.replace(/(experience-calendar\/)\d+/g, `$1${id}`);
  // Relatieve links/afbeeldingen naar hun site laten wijzen.
  const banner = `<div style="position:relative;z-index:2147483001;background:#fef3c7;color:#78350f;text-align:center;font:14px Arial,sans-serif;padding:8px 12px">${
    lang === "en"
      ? "Preview — your page with the new Kick Ass Commerce booking widget." + (id === 1387091 ? " Test Tour 1 is live: real card payment." : " Nothing is booked or charged.")
      : "Preview — jullie pagina met de nieuwe boekingswidget van Kick Ass Commerce." + (id === 1387091 ? " Test Tour 1 staat live: echte kaartbetaling." : " Er wordt niets geboekt of betaald.")
  }</div>`;
  html = html.replace(/<head([^>]*)>/i, `<head$1><base href="${ORIGIN}${path}"><meta name="robots" content="noindex,nofollow">`);
  html = html.replace(/<body([^>]*)>/i, `<body$1>${banner}`);
  // Hun ruimte was afgestemd op de hoge Bókun-kalender (min-height); onze widget is compacter.
  html = html.replace(/<\/head>/i, `<style>.bokun-panel [class*="min-h"], .bokun-panel > div{min-height:0!important}.card:has(.bokun-panel){background:#fff!important;padding:0!important;box-shadow:0 8px 30px rgba(20,35,60,.08)!important;border:1px solid #e8ebf0!important;border-radius:20px!important}.bokun-panel > div{border:0!important;border-radius:20px!important}</style></head>`);
  html = html.replace(/<\/body>/i, `<script src="https://checkout.kickasscommerce.com/widget.js" async></script></body>`);

  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
