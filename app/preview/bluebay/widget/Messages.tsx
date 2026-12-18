"use client";
import { useRef, useState } from "react";

// Alle meldingen die een gast in de boekingsflow kan zien, zoals in de checkout (zelfde kleuren en teksten).
type Tone = "blu" | "red" | "amb" | "grn";
type Msg = { cat: "booking" | "payment" | "after"; tone: Tone; icon: "spin" | "x" | "!" | "✓"; title: string; text: string; extra?: string; when: string };

const MSGS: Msg[] = [
  { cat: "booking", tone: "blu", icon: "spin", title: "Holding your spot…", text: "This only takes a few seconds.", when: "Right after the guest enters their details. The spot is held in Bókun for 15 minutes." },
  { cat: "booking", tone: "red", icon: "x", title: "This time is no longer available", text: "Someone just booked the last spot. Nothing was charged.", when: "The last spot was taken while the guest was filling in the form." },
  { cat: "booking", tone: "red", icon: "x", title: "We couldn't hold your spot", text: "Nothing was charged. Please try again.", when: "Bókun could not reserve the spot, for example a short connection problem." },
  { cat: "payment", tone: "red", icon: "x", title: "We couldn't start the payment", text: "Nothing was charged. Please try again or choose another method.", when: "The payment form could not be loaded. The spot stays held." },
  { cat: "payment", tone: "red", icon: "x", title: "Your payment was declined", text: "No money was charged. Please try again or use another method.", extra: "✓ Your spot is still reserved for 12:48", when: "The bank or card declined the payment. The spot stays held." },
  { cat: "payment", tone: "amb", icon: "!", title: "Payment is processing", text: "This can take a few minutes. You'll get your confirmation by email as soon as it's done.", when: "The bank hasn't confirmed yet (for example iDEAL). The page checks again automatically." },
  { cat: "payment", tone: "red", icon: "x", title: "Not live yet in this test", text: "This payment method is coming soon. For this test, please pay by credit / debit card.", when: "Only in this pilot: iDEAL, Apple Pay and Google Pay are not live yet." },
  { cat: "after", tone: "grn", icon: "✓", title: "You're booked!", text: "Your booking is confirmed. Your tickets are on their way to your inbox.", when: "Payment succeeded and the booking is confirmed in Bókun." },
  { cat: "after", tone: "amb", icon: "!", title: "Payment received", text: "We're doing a quick final check. You'll get your confirmation by email shortly.", when: "The payment provider does an extra check before confirming." },
  { cat: "after", tone: "red", icon: "x", title: "Your reservation expired", text: "We held your spot for 15 minutes.", when: "The guest took longer than 15 minutes. Nothing was charged." },
];
const CATS: [string, string][] = [["all", "All"], ["booking", "While booking"], ["payment", "Payment"], ["after", "After payment"]];
const CAT_LABEL: Record<Msg["cat"], string> = { booking: "While booking", payment: "Payment", after: "After payment" };

export default function Messages() {
  const [cat, setCat] = useState("all");
  const [page, setPage] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const list = MSGS.filter((m) => cat === "all" || m.cat === cat);
  const go = (dir: number) => {
    const t = track.current; if (!t) return;
    t.scrollBy({ left: dir * t.clientWidth, behavior: "smooth" });
  };
  const pages = Math.max(1, Math.ceil(list.length / 3));
  return (
    <section className="msgs">
      <style>{CSS}</style>
      <h2>What your guests may see</h2>
      <p className="sub">Every message in the booking flow, in plain words. Swipe through them.</p>
      <div className="filters">
        {CATS.map(([k, t]) => (
          <button key={k} className={k === cat ? "on" : ""} onClick={() => { setCat(k); setPage(0); track.current?.scrollTo({ left: 0 }); }}>
            {t}{k === "all" ? ` (${MSGS.length})` : ""}
          </button>
        ))}
      </div>
      <div className="rail">
        <div className="track" ref={track} onScroll={(e) => { const t = e.currentTarget; setPage(Math.round(t.scrollLeft / t.clientWidth)); }}>
          {list.map((m, i) => (
            <div className="card" key={m.title}>
              <div className="top"><span className="chip">{CAT_LABEL[m.cat]}</span><span className="num">{i + 1} / {list.length}</span></div>
              <div className={"box " + m.tone}>
                {m.icon === "spin" ? <span className="spin" /> : <span className="ic">{m.icon === "x" ? "✕" : m.icon}</span>}
                <div><b>{m.title}</b>{m.text}</div>
              </div>
              {m.extra && <div className="extra">{m.extra}</div>}
              <div className="when"><b>When:</b> {m.when}</div>
            </div>
          ))}
        </div>
        {page > 0 && <button className="arrow l" aria-label="Previous" onClick={() => go(-1)}>‹</button>}
        {page < pages - 1 && <button className="arrow r" aria-label="Next" onClick={() => go(1)}>›</button>}
      </div>
      <div className="dots">{Array.from({ length: pages }, (_, i) => <i key={i} className={i === page ? "on" : ""} />)}</div>
    </section>
  );
}

const CSS = `
.msgs{margin:56px auto 0;max-width:1180px;font-family:Inter,system-ui,-apple-system,Arial,sans-serif;color:#1f2937}
.msgs h2{text-align:center;font-size:22px;margin:0 0 6px}
.msgs .sub{text-align:center;color:#6b7280;font-size:14px;margin:0 0 20px}
.msgs .filters{display:flex;justify-content:center;gap:8px;margin-bottom:20px;flex-wrap:wrap}
.msgs .filters button{padding:7px 14px;border-radius:999px;border:1px solid #d6dcea;background:#fff;font-size:13px;font-weight:700;color:#374151;cursor:pointer;font-family:inherit}
.msgs .filters button.on{background:#3153be;border-color:#3153be;color:#fff}
.msgs .rail{position:relative}
.msgs .track{display:flex;gap:18px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 4px 10px;scrollbar-width:none}
.msgs .track::-webkit-scrollbar{display:none}
.msgs .card{flex:0 0 calc((100% - 36px)/3);scroll-snap-align:start;background:#fff;border:1px solid #e3e7ef;border-radius:20px;padding:18px;box-sizing:border-box;box-shadow:0 4px 16px rgba(20,35,60,.05)}
@media (max-width:900px){.msgs .card{flex-basis:calc((100% - 18px)/2)}}
@media (max-width:600px){.msgs .card{flex-basis:88%}}
.msgs .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
.msgs .chip{font-size:11.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#3153be;background:#ecf0fc;border-radius:999px;padding:4px 10px}
.msgs .num{font-size:12px;color:#9ca3af;font-weight:700}
.msgs .box{display:flex;gap:12px;align-items:flex-start;border-radius:14px;padding:14px 16px;font-size:14px;line-height:1.45}
.msgs .box b{display:block;font-size:15px;margin-bottom:2px}
.msgs .red{background:#fdeceb;color:#b42318}.msgs .amb{background:#fff4e5;color:#9a3d0a}.msgs .blu{background:#eef1fb;color:#2a3d8f}.msgs .grn{background:#e6f4ec;color:#2f7a52}
.msgs .ic{width:26px;height:26px;border-radius:50%;color:#fff;display:grid;place-items:center;flex:none;font-size:14px;font-weight:700}
.msgs .red .ic{background:#b42318}.msgs .amb .ic{background:#c2410c}.msgs .grn .ic{background:#2f7a52}
.msgs .spin{width:22px;height:22px;border:3px solid #c8d0ef;border-top-color:#3153be;border-radius:50%;flex:none;animation:msgspin .8s linear infinite}
@keyframes msgspin{to{transform:rotate(360deg)}}
.msgs .extra{margin-top:10px;color:#6b7280;font-size:13px}
.msgs .when{margin-top:14px;padding-top:12px;border-top:1px dashed #e3e7ef;font-size:13px;color:#6b7280;line-height:1.45}
.msgs .when b{color:#374151}
.msgs .arrow{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;background:#fff;border:1px solid #d6dcea;display:grid;place-items:center;font-size:22px;color:#374151;box-shadow:0 4px 14px rgba(20,35,60,.1);cursor:pointer}
.msgs .arrow.l{left:-22px}.msgs .arrow.r{right:-22px}
@media (max-width:600px){.msgs .arrow{display:none}}
.msgs .dots{display:flex;justify-content:center;gap:7px;margin-top:16px}
.msgs .dots i{width:8px;height:8px;border-radius:50%;background:#d1d6e2;transition:width .2s}.msgs .dots i.on{width:22px;border-radius:99px;background:#3153be}
`;
