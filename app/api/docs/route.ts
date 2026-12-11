import { readDocs } from "../../../lib/order";
import { bokunPdf } from "../../../lib/bokun";
import { notReadyPage } from "./notready";
import { pickLang } from "../../../lib/i18n";

/** Ticket- of factuur-PDF van Bókun doorgeven aan de klant (Bókun-sleutels blijven op de server). */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const docs = readDocs(u.searchParams.get("d") ?? "");
  if (!docs) return new Response("Not found", { status: 404 });
  const kind = u.searchParams.get("kind") === "invoice" ? "invoice" : "ticket";
  const path = kind === "invoice" ? docs.invoice : docs.tickets[Number(u.searchParams.get("i") ?? 0)];
  if (!path) return new Response("Not found", { status: 404 });
  const pdf = await bokunPdf(path);
  if (!pdf) return notReadyPage(kind, u.pathname + u.search, pickLang(u.searchParams.get("lang"), req.headers.get("accept-language")));
  return new Response(pdf.body, {
    headers: {
      "Content-Type": "application/pdf",
      // inline: de klant ziet het ticket/de factuur direct (pdf-viewer met downloadknop); ?dl=1 downloadt meteen.
      "Content-Disposition": `${u.searchParams.get("dl") === "1" ? "attachment" : "inline"}; filename="${kind}-${docs.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
