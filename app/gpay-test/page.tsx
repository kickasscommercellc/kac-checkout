"use client";
import Script from "next/script";
import { useState } from "react";

// Testpagina voor de Google Pay-aanvraag: opent het echte Google Pay-venster in TEST-modus.
// Er wordt niets betaald. Mag weg zodra Google de aanvraag heeft goedgekeurd.
const req = {
  apiVersion: 2,
  apiVersionMinor: 0,
  allowedPaymentMethods: [{
    type: "CARD",
    parameters: { allowedAuthMethods: ["PAN_ONLY", "CRYPTOGRAM_3DS"], allowedCardNetworks: ["VISA", "MASTERCARD", "DISCOVER"] },
    tokenizationSpecification: { type: "PAYMENT_GATEWAY", parameters: { gateway: "aciworldwide", gatewayMerchantId: "test" } },
  }],
  merchantInfo: { merchantId: "BCR2DN6D6KIORMLK", merchantName: "Kick Ass Commerce" },
  transactionInfo: { totalPriceStatus: "FINAL", totalPrice: "50.00", currencyCode: "USD", countryCode: "US" },
};

export default function GPayTest() {
  const [msg, setMsg] = useState("");
  function ready() {
    const g = (window as any).google;
    const client = new g.payments.api.PaymentsClient({ environment: "TEST" });
    const btn = client.createButton({
      buttonColor: "black", buttonType: "pay", buttonSizeMode: "fill",
      onClick: () => client.loadPaymentData(req).then(() => setMsg("Test complete — nothing was charged.")).catch((e: any) => setMsg(e?.statusCode === "CANCELED" ? "" : String(e?.statusMessage || e))),
    });
    const box = document.getElementById("gp");
    if (box) { box.innerHTML = ""; box.appendChild(btn); }
  }
  return (
    <div style={{ background: "#f5f6fa", minHeight: "100vh", padding: "40px 16px" }}>
      <Script src="https://pay.google.com/gp/p/js/pay.js" onLoad={ready} />
      <div style={{ maxWidth: 440, margin: "0 auto", background: "#fff", borderRadius: 20, padding: 28, boxShadow: "0 4px 20px rgba(0,0,0,.06)" }}>
        <div style={{ fontWeight: 700, fontSize: 20, marginBottom: 4 }}>Watertaxi To Klein Bonaire (and return)</div>
        <div style={{ color: "#667", marginBottom: 20 }}>Thu 17 Dec · 09:15 · 2 guests</div>
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 18, borderTop: "1px dashed #dde", paddingTop: 16, marginBottom: 20 }}>
          <span>Total</span><span>$50.00</span>
        </div>
        <div id="gp" style={{ height: 48 }} />
        {msg && <div style={{ marginTop: 14, color: "#556", fontSize: 14 }}>{msg}</div>}
      </div>
    </div>
  );
}
