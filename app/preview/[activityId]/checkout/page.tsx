import "../../preview.css";
import { notFound } from "next/navigation";
import { previewAllowed } from "../../../../lib/preview";
import CheckoutView from "./CheckoutView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout preview", robots: { index: false, follow: false } };

export default async function CheckoutPreview({ params, searchParams }: { params: Promise<{ activityId: string }>; searchParams: Promise<Record<string, string>> }) {
  const id = Number((await params).activityId);
  if (!previewAllowed(id)) notFound();
  return <CheckoutView id={id} q={await searchParams} />;
}
