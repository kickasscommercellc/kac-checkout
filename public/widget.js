/*!
 * Kick Ass Commerce booking widget.
 * Gebruik (zelfde opbouw als de Bókun-widget):
 *   <script src="https://checkout.kickasscommerce.com/widget.js" async></script>
 *   <div class="kacWidget" data-src="https://checkout.kickasscommerce.com/w/<kanaal>/experience/1167909"></div>
 * Bestaande Bókun-code werkt ook: vervang alleen de <script>-regel, de div met class "bokunWidget" mag blijven staan.
 *   .../experience/<id>          → productweergave (foto's, titel, beschrijving + boekblok)
 *   .../experience-calendar/<id> → alleen het boekblok
 * Taal (en/nl/de): data-lang="nl" op de div, anders de taal van de pagina (<html lang>), anders de browser.
 * "Book now" opent de checkout in een venster over de site; de bezoeker blijft op de site van de partner.
 */
(function () {
  if (window.__kacWidget) return;
  window.__kacWidget = true;
  var me = document.currentScript;
  var BASE = me && me.src ? new URL(me.src).origin : "https://checkout.kickasscommerce.com";
  var frames = [];

  function mount(el) {
    if (el.getAttribute("data-kac-mounted")) return;
    var src = el.getAttribute("data-src") || "";
    var m = src.match(/\/(experience-calendar|experience)\/(\d+)/);
    var activity = el.getAttribute("data-activity") || (m && m[2]);
    if (!activity) return;
    el.setAttribute("data-kac-mounted", "1");
    var mode = el.getAttribute("data-mode") || (m && m[1] === "experience" ? "experience" : "calendar");
    var ch = (src.match(/\/(?:online-sales|w)\/([0-9a-f-]{36})/i) || [])[1] || el.getAttribute("data-channel") || "";
    var id = "kac" + Math.random().toString(36).slice(2);
    // Taal: data-lang, of ?lang= in de bestaande Bókun-code, of de taal van de partnersite (<html lang>).
    var lang = (el.getAttribute("data-lang") || (src.match(/[?&]lang=([a-z]{2})/i) || [])[1] || document.documentElement.lang || "").slice(0, 2).toLowerCase();
    var f = document.createElement("iframe");
    f.src = BASE + "/embed/" + encodeURIComponent(activity) + "?mode=" + mode + "&fid=" + id +
      "&pu=" + encodeURIComponent(location.href.split("#")[0]) + (ch ? "&ch=" + ch : "") + (lang ? "&lang=" + lang : "");
    f.title = "Book online";
    f.setAttribute("allow", "payment; clipboard-write");
    f.setAttribute("data-kac-id", id);
    f.style.cssText = "display:block;width:100%;border:0;height:520px;background:transparent;overflow:hidden";
    f.setAttribute("scrolling", "no");
    el.innerHTML = "";
    el.appendChild(f);
    frames.push(f);
  }

  // Zichtbaar deel van het scherm doorgeven, zodat popups en het boekblok in de widget in beeld blijven.
  function viewport() {
    for (var i = 0; i < frames.length; i++) {
      var f = frames[i], r = f.getBoundingClientRect();
      if (!f.contentWindow) continue;
      f.contentWindow.postMessage({ type: "kac:vp", top: -r.top, h: window.innerHeight }, BASE);
    }
  }
  var vpQueued = false;
  function onScroll() { if (vpQueued) return; vpQueued = true; requestAnimationFrame(function () { vpQueued = false; viewport(); }); }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", viewport);

  // Checkout als venster over de site van de partner.
  var overlay = null, prevOverflow = "";
  function openCheckout(url) {
    closeCheckout();
    overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Checkout");
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center";
    var box = document.createElement("div");
    var small = window.innerWidth < 760;
    box.style.cssText = small
      ? "position:relative;width:100%;height:100%;background:#fff"
      : "position:relative;width:min(1080px,94vw);height:min(92vh,980px);background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 24px 70px rgba(0,0,0,.35)";
    var x = document.createElement("button");
    x.type = "button";
    x.setAttribute("aria-label", "Close checkout");
    x.textContent = "✕";
    x.style.cssText = "position:absolute;top:12px;right:12px;z-index:2;width:40px;height:40px;border-radius:50%;border:1px solid #e3e7ef;background:#fff;font-size:17px;cursor:pointer;color:#1f2937";
    x.onclick = closeCheckout;
    var f = document.createElement("iframe");
    f.src = url;
    f.title = "Checkout";
    f.setAttribute("allow", "payment; clipboard-write");
    f.style.cssText = "display:block;width:100%;height:100%;border:0";
    box.appendChild(f);
    box.appendChild(x);
    overlay.appendChild(box);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeCheckout(); });
    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.appendChild(overlay);
  }
  function closeCheckout() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.documentElement.style.overflow = prevOverflow;
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeCheckout(); });

  window.addEventListener("message", function (e) {
    if (e.origin !== BASE) return;
    var d = e.data || {};
    if (d.type === "kac:height" && d.id) {
      var f = document.querySelector('iframe[data-kac-id="' + d.id + '"]');
      if (f && d.h > 0) f.style.height = d.h + "px";
    }
    if (d.type === "kac:ready") viewport();
    if (d.type === "kac:checkout" && typeof d.url === "string" && d.url.indexOf(BASE + "/embed/") === 0) openCheckout(d.url);
    if (d.type === "kac:close") closeCheckout();
  });

  function scan() {
    var els = document.querySelectorAll(".kacWidget, .bokunWidget");
    for (var i = 0; i < els.length; i++) mount(els[i]);
  }
  if (document.readyState !== "loading") scan();
  else document.addEventListener("DOMContentLoaded", scan);
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
