"use client";
import { useEffect } from "react";

/**
 * Verbinding met widget.js op de site van de partner:
 * - hoogte van de inhoud doorgeven zodat het kader meegroeit (geen eigen scrollbalk);
 * - zichtbaar deel van het scherm ontvangen, zodat popups (fee, share) in beeld verschijnen.
 */
export default function Bridge() {
  useEffect(() => {
    const fid = new URLSearchParams(location.search).get("fid") || "";
    const root = document.documentElement;
    root.classList.add("kac-embed");
    let last = 0;
    const send = () => {
      // Hoogte van de inhoud zelf (niet van het kader), plus open uitklapmenu's die eronder uitsteken.
      const els = [...Array.from(document.body.children), ...Array.from(document.querySelectorAll(".pv-drop, .pv-pop"))] as HTMLElement[];
      const h = Math.ceil(Math.max(0, ...els.filter((e) => e.tagName !== "SCRIPT").map((e) => e.getBoundingClientRect().bottom + window.scrollY)));
      if (h !== last) { last = h; window.parent.postMessage({ type: "kac:height", id: fid, h }, "*"); }
    };
    const ro = new ResizeObserver(send);
    ro.observe(document.body);
    const mo = new MutationObserver(() => requestAnimationFrame(send));
    mo.observe(document.body, { childList: true, subtree: true, attributes: true });
    // Boekblok "meeschuiven" zoals sticky op de gewone pagina (in een iframe werkt sticky niet).
    const stick = (top: number) => {
      const box = document.querySelector<HTMLElement>(".pv-embed .pv-box");
      const col = box?.parentElement;
      if (!box || !col || window.innerWidth <= 860 || getComputedStyle(box).position !== "sticky") return;
      box.style.transform = "";
      const colTop = col.getBoundingClientRect().top + window.scrollY;
      const max = col.offsetHeight - box.offsetHeight;
      const y = Math.min(Math.max(top + 24 - colTop, 0), Math.max(max, 0));
      box.style.transform = y ? `translateY(${y}px)` : "";
    };
    const onMsg = (e: MessageEvent) => {
      const d = e.data || {};
      if (d.type === "kac:vp" && typeof d.top === "number") {
        root.style.setProperty("--vpt", Math.max(0, d.top) + "px");
        root.style.setProperty("--vph", d.h + "px");
        stick(d.top);
      }
    };
    window.addEventListener("message", onMsg);
    window.parent.postMessage({ type: "kac:ready", id: fid }, "*");
    send();
    return () => { ro.disconnect(); mo.disconnect(); window.removeEventListener("message", onMsg); };
  }, []);
  return null;
}
