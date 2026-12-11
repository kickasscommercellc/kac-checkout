"use client";
import { t as tr, type Lang } from "../../../lib/i18n";
import { useState } from "react";

/** Beschrijving: eerst 5 regels, daarna "Read more". */
export default function Clamp({ html, lang = "en" }: { html: string; lang?: Lang }) {
  const L = tr(lang);
  const [open, setOpen] = useState(false);
  if (!html) return null;
  return (
    <>
      <div className={"pv-desc" + (open ? "" : " clamp")} dangerouslySetInnerHTML={{ __html: html }} />
      <button className="pv-more" onClick={() => setOpen(!open)}>{open ? L.showLess : L.readMore}</button>
    </>
  );
}
