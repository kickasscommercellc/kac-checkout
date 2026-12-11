import "../preview.css";
import { notFound } from "next/navigation";
import { loadPreview, previewAllowed } from "../../../lib/preview";
import Product from "./Product";
import SiteHeader from "./SiteHeader";
import { headers } from "next/headers";
import { pickLang } from "../../../lib/i18n";

export const dynamic = "force-dynamic";
const baseMeta = { title: "Preview", robots: { index: false, follow: false } };

/** Titel, beschrijving en foto voor het voorbeeldkaartje bij delen (Facebook, WhatsApp, X). */
export async function generateMetadata({ params }: { params: Promise<{ activityId: string }> }) {
  const id = Number((await params).activityId);
  if (!previewAllowed(id)) return baseMeta;
  try {
    const p = await loadPreview(id);
    const text = p.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const desc = text.length > 160 ? text.slice(0, 157).replace(/\s+\S*$/, "") + "…" : text;
    const big = p.photos[0]?.large;
    const img = big ? (big.includes("imgcdn.bokun.tools") ? big.split("?")[0] + "?fm=jpg&w=1200&h=630&q=80" : big) : undefined;
    return {
      title: p.title,
      description: desc,
      robots: { index: false, follow: false },
      openGraph: { title: p.title, description: desc, type: "website", ...(img ? { images: [{ url: img, width: 1200, height: 630, alt: p.title }] } : {}) },
      twitter: { card: img ? "summary_large_image" : "summary", title: p.title, description: desc, ...(img ? { images: [img] } : {}) },
    };
  } catch {
    return baseMeta;
  }
}

export default async function Preview({ params, searchParams }: { params: Promise<{ activityId: string }>; searchParams: Promise<Record<string, string>> }) {
  const id = Number((await params).activityId);
  const sp = await searchParams;
  const layout = ["a", "c", "d"].includes(sp.layout) ? sp.layout : "b";
  if (!previewAllowed(id)) notFound();
  const lang = pickLang(sp.lang, (await headers()).get("accept-language"));
  return (
    <Product id={id} layout={layout} lang={lang} header={<>
      <div className="pv-flag">Preview of the new booking page — nothing is booked or charged.</div>
      <SiteHeader id={id} />
    </>} />
  );
}
