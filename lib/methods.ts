/**
 * Welke betaalmethodes aan staan. In Vercel: PAYMENT_METHODS="card,applepay,googlepay,ideal" (komma-gescheiden).
 * Live voorlopig zonder iDEAL (nog niet actief bij de bank) en zonder Google Pay (wacht op goedkeuring Google).
 */
export type PayMethod = "card" | "ideal" | "applepay" | "googlepay";
const ALL: PayMethod[] = ["card", "applepay", "googlepay", "ideal"];

export function enabledMethods(): PayMethod[] {
  const raw = process.env.PAYMENT_METHODS;
  if (!raw) return ALL;
  const set = raw.split(",").map((x) => x.trim().toLowerCase());
  const list = ALL.filter((m) => set.includes(m));
  return list.length ? list : ["card"];
}

/** Wat de klant op zijn afschrift ziet (vaste descriptor, per betaling aanpassen kan niet). */
// Repayd (Melanie, dec 2026): nieuwe descriptor "Trpts.me*KickAss", nooit meer met 6193. Een oude waarde met 6193 in Vercel negeren we.
const RAW_DESCRIPTOR = (process.env.STATEMENT_DESCRIPTOR || "").trim();
export const STATEMENT_NAME = RAW_DESCRIPTOR && !/6193/.test(RAW_DESCRIPTOR) ? RAW_DESCRIPTOR : "Trpts.me*KickAss";
