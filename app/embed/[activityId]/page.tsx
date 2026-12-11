import "../../preview/preview.css";
import { notFound } from "next/navigation";
import { loadPreview, previewAllowed, FEE_PERCENT, TERMS_URL, PRIVACY_URL } from "../../../lib/preview";
import Product from "../../preview/[activityId]/Product";
import BookBox from "../../preview/[activityId]/BookBox";
import Bridge from "./Bridge";
import { headers } from "next/headers";
import { pickLang } from "../../../lib/i18n";

export const dynamic = "force-dynamic";
export const metadata = { title: "Book online", robots: { index: false, follow: false } };

/**
 * Widget op de site van de partner (geladen door /widget.js in een iframe).
 * ?mode=experience → volledige productweergave; anders alleen het boekblok (kalender).
 * ?pu=<url van de partnerpagina> → wordt gedeeld via "Share".
 */
export default async function Embed({ params, searchParams }: { params: Promise<{ activityId: string }>; searchParams: Promise<Record<string, string>> }) {
  const id = Number((await params).activityId);
  const sp = await searchParams;
  if (!previewAllowed(id)) notFound();
  const shareUrl = /^https?:\/\//.test(sp.pu || "") ? sp.pu : undefined;
  // Taal: ?lang van widget.js (data-lang of de taal van de partnersite), anders de browser.
  const lang = pickLang(sp.lang, (await headers()).get("accept-language"));
  if (sp.mode === "experience") return <><Bridge /><Product id={id} embed shareUrl={shareUrl} lang={lang} /></>;
  const p = await loadPreview(id, lang);
  return (
    <div className="pv pv-embed pv-embed-cal">
      <Bridge />
      <BookBox id={p.id} title={p.title} photo={p.photos[0]?.thumb || ""} categories={p.categories} slots={p.slots} fromPrice={p.fromPrice} freeCancelHours={p.freeCancelHours} fee={FEE_PERCENT} meeting={p.meeting?.name || ""} terms={TERMS_URL} privacy={PRIVACY_URL} cancelText={p.cancelText} embed lang={lang} />
    </div>
  );
}
