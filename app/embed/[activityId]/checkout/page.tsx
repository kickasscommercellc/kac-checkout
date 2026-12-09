import "../../../preview/preview.css";
import { notFound } from "next/navigation";
import { previewAllowed } from "../../../../lib/preview";
import CheckoutView from "../../../preview/[activityId]/checkout/CheckoutView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

/** Checkout in het venster dat widget.js over de site van de partner opent. */
export default async function EmbedCheckout({ params, searchParams }: { params: Promise<{ activityId: string }>; searchParams: Promise<Record<string, string>> }) {
  const id = Number((await params).activityId);
  if (!previewAllowed(id)) notFound();
  return <CheckoutView id={id} q={await searchParams} embed />;
}
