/**
 * Wisselkoers USD -> EUR voor iDEAL en wallets.
 * Bókun rekent altijd in USD (de prijs die de aanbieder zelf instelt); wij rekenen alleen het te betalen bedrag om.
 * Bron: ECB-referentiekoers (dagelijks, ~16:00 CET), 1 uur gecachet.
 */
export async function usdPerEur(): Promise<number> {
  const res = await fetch("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`ECB ${res.status}`);
  const xml = await res.text();
  const m = xml.match(/currency=['"]USD['"]\s+rate=['"]([\d.]+)['"]/);
  const rate = m ? Number(m[1]) : NaN;
  if (!(rate > 0.5 && rate < 2)) throw new Error("ECB-koers USD ongeldig");
  return rate;
}

/** USD-bedrag naar EUR, naar boven afgerond op centen. */
export async function usdToEur(usd: number): Promise<{ eur: number; rate: number }> {
  const rate = await usdPerEur();
  return { eur: Math.ceil((usd / rate) * 100 - 1e-6) / 100, rate };
}
