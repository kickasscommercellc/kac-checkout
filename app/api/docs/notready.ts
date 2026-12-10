/** Nette pagina als het ticket/de factuur nog niet bij Bókun klaarstaat (ontwerp 7F). */
export function notReadyPage(kind: "ticket" | "invoice", retryUrl: string): Response {
  const what = kind === "invoice" ? "invoice" : "ticket";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your ${what} isn't ready yet</title>
<style>body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;background:#f4f6fa;color:#111827;display:grid;place-items:center;min-height:100vh;padding:20px;box-sizing:border-box}
.c{background:#fff;border:1px solid #e6e9ef;border-radius:20px;padding:32px 24px;max-width:440px;width:100%;text-align:center;box-sizing:border-box}
.i{width:72px;height:72px;border-radius:50%;background:#c2410c;display:grid;place-items:center;margin:0 auto 14px}
h1{font-size:21px;margin:0 0 6px}p{color:#6b7280;margin:0 0 18px;font-size:14.5px;line-height:1.5}
a{display:block;max-width:300px;margin:0 auto 10px;border-radius:999px;padding:13px;font-weight:600;font-size:16px;text-decoration:none}
.p{background:#3a53b8;color:#fff}.g{border:1.5px solid #cfd5df;color:#111827}</style></head>
<body><div class="c"><div class="i"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></div>
<h1>Your ${what} isn't ready yet</h1><p>It can take a minute after booking. You'll also find it in your confirmation email.</p>
<a class="p" href="${retryUrl}">Try again</a><a class="g" href="javascript:history.length>1?history.back():window.close()">Back to my booking</a></div></body></html>`;
  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
