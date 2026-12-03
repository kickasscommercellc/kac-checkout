import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Repayd / Trust My Travel Payment Modal.
 * authstring = SHA256( SHA256("channels&currencies&total&timestamp") + channelSecret ) + timestamp
 * timestamp = GMT "YmdHis"; total in centen; geldig 15 min.
 * Bron: developer.trustmy.group/payment-modal
 */

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

export function tmtTimestamp(d = new Date()): string {
  return d.toISOString().replace(/[-:T]/g, "").slice(0, 14); // YYYYmmddHHMMSS (UTC)
}

export function tmtAuthString(
  p: { channels: string; currencies: string; totalCents: number },
  secret: string,
  timestamp = tmtTimestamp(),
): string {
  const a = sha256([p.channels, p.currencies, p.totalCents, timestamp].join("&"));
  return sha256(a + secret) + timestamp;
}

/** Controleer het hash-veld dat TMT terugstuurt bij transaction_logged / transaction_failed. */
export function tmtVerifyTransaction(
  t: { id: string | number; status: string; total: string | number; hash: string },
  secret: string,
): boolean {
  const expected = sha256(sha256([t.id, t.status, t.total].join("&")) + secret);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(t.hash));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Config voor de modal in de browser. Bevat GEEN secret. Geen transactionType => purchase/sale (geen authorize). */
export function tmtModalConfig(p: {
  totalCents: number;
  reference: string;
  date: string;
  firstname: string;
  surname: string;
  email: string;
  country: string;
}) {
  const channels = env("TMT_CHANNEL_ID");
  const currencies = env("TMT_CURRENCY");
  return {
    path: env("TMT_SITE_PATH"),
    environment: env("TMT_ENVIRONMENT"),
    data: {
      booking_id: "0",
      booking_auth: tmtAuthString({ channels, currencies, totalCents: p.totalCents }, env("TMT_CHANNEL_SECRET")),
      channels,
      currencies,
      total: p.totalCents,
      reference: p.reference,
      date: p.date,
      country: p.country,
      firstname: p.firstname,
      surname: p.surname,
      email: p.email,
      payee_name: `${p.firstname} ${p.surname}`,
      payee_email: p.email,
      payee_country: p.country,
    },
  };
}

/**
 * TMT REST API (server-only). Auth: API-token uit het TMT-dashboard ("Authorization: Bearer ...").
 * Transactie: GET https://tmtprotects.com/{path}/wp-json/tmt/v2/transactions/{id}
 * Statussen: complete = geslaagd, failed, pending (wacht op 3DS), expired, incomplete, locked.
 */
export async function tmtGet(path: string): Promise<any> {
  const url = `https://tmtprotects.com/${env("TMT_SITE_PATH")}/wp-json/tmt/v2/${path.replace(/^\/+/, "")}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${env("TMT_API_TOKEN")}`, Accept: "application/json" }, cache: "no-store" });
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`TMT API ${res.status}: ${JSON.stringify(j)?.slice(0, 300)}`);
  return j;
}

export type TmtCheck =
  | { state: "complete"; tx: any }
  | { state: "pending" }
  | { state: "failed"; status: string }
  | { state: "mismatch"; reason: string; tx: any };

/** Haal de transactie op en controleer bedrag, valuta, kanaal, type en (indien aanwezig) de boekingsreferentie. */
export async function tmtCheckTransaction(id: string, expect: { amount: number; currency: string; reference: string }): Promise<TmtCheck> {
  if (!/^\d+$/.test(id)) return { state: "mismatch", reason: "bad id", tx: null };
  const tx = await tmtGet(`transactions/${id}`);
  const status = String(tx?.status ?? "").toLowerCase();
  if (status === "pending") return { state: "pending" };
  if (status !== "complete") return { state: "failed", status };

  const cents = Math.round(expect.amount * 100);
  const total = Number(tx?.total);
  if (!(total === cents || Math.abs(total - expect.amount) < 0.005)) return { state: "mismatch", reason: `total ${tx?.total} != ${cents}`, tx };
  const cur = String(tx?.currencies ?? "").toUpperCase();
  if (cur && cur !== expect.currency.toUpperCase()) return { state: "mismatch", reason: `currency ${cur}`, tx };
  const ch = String(tx?.channels ?? "");
  if (ch && ch !== String(env("TMT_CHANNEL_ID"))) return { state: "mismatch", reason: `channel ${ch}`, tx };
  const type = String(tx?.transaction_types ?? tx?.transaction_type ?? "").toLowerCase();
  if (type && type !== "purchase") return { state: "mismatch", reason: `type ${type}`, tx };

  // Transactie hoort bij onze boeking: de TMT-boeking draagt onze Bókun-referentie.
  const ids: string[] = (Array.isArray(tx?.bookings) ? tx.bookings : []).map((b: any) => String(b?.id ?? "")).filter(Boolean);
  if (ids.length) {
    let found = false;
    for (const bid of ids.slice(0, 3)) {
      const b = await tmtGet(`bookings/${bid}`).catch(() => null);
      if (b && String(b.reference ?? "") === expect.reference) found = true;
    }
    if (!found) return { state: "mismatch", reason: "reference", tx };
  }
  return { state: "complete", tx };
}
