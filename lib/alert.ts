/**
 * Directe mail naar Richard als er iets misgaat met geld (betaald maar niet bevestigd, bedrag klopt niet).
 * Via Resend (resend.com). Zonder RESEND_API_KEY of ALERT_EMAIL: alleen loggen.
 * Zonder eigen domein werkt afzender onboarding@resend.dev, maar dan alleen naar het e-mailadres van je Resend-account.
 */
export async function alertOps(subject: string, details: Record<string, unknown>) {
  console.error("ALERT", subject, details);
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ALERT_EMAIL;
  if (!key || !to) return;
  const lines = Object.entries(details).map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.ALERT_FROM || "KAC Checkout <onboarding@resend.dev>",
        to: to.split(",").map((s) => s.trim()),
        subject: `[KAC Checkout] ${subject}`,
        text: `${subject}\n\n${lines.join("\n")}\n\nTijd: ${new Date().toISOString()}`,
      }),
    });
  } catch (e) {
    console.error("Alert-mail mislukt", e);
  }
}
