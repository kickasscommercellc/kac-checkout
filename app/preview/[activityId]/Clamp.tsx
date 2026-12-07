"use client";
import { useState } from "react";

/** Beschrijving: eerst 5 regels, daarna "Read more". */
export default function Clamp({ html }: { html: string }) {
  const [open, setOpen] = useState(false);
  if (!html) return null;
  return (
    <>
      <div className={"pv-desc" + (open ? "" : " clamp")} dangerouslySetInnerHTML={{ __html: html }} />
      <button className="pv-more" onClick={() => setOpen(!open)}>{open ? "Show less ⌃" : "Read more ⌄"}</button>
    </>
  );
}
