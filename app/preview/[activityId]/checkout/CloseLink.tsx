"use client";
/** "Back"-link in het checkout-venster van de widget: sluit het venster op de site van de partner. */
export default function CloseLink({ children }: { children: React.ReactNode }) {
  const close = () => {
    const fid = new URLSearchParams(location.search).get("fid") || "";
    if (window.parent !== window) window.parent.postMessage({ type: "kac:close", id: fid }, "*");
    else history.back();
  };
  return <button className="ck-back" onClick={close} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit" }}>{children}</button>;
}
