"use client";
import { useEffect, useState } from "react";
import { t as tr, type Lang } from "../../../lib/i18n";

/**
 * Betaling nog in behandeling: vraag na `seconds` de status opnieuw op via /api/axcess/result.
 * AxcessMS staat maximaal 2 statusvragen per minuut per checkout toe, dus niet vaker dan elke 35 s (geen "nu checken"-knop: te vaak vragen geeft een fout).
 */
export default function AutoCheck({ href, seconds = 35, lang = "en" }: { href: string; seconds?: number; lang?: Lang }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    const go = setTimeout(() => window.location.replace(href), seconds * 1000);
    return () => { clearInterval(t); clearTimeout(go); };
  }, [href, seconds]);
  return <p className="kv3-auto">{tr(lang).autoCheck(left)}</p>;
}
