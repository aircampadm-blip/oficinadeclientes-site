/* Clique de WhatsApp no site: não confirma conversa recebida nem venda. */
(function (w, d) {
  "use strict";
  if (w.__ocWhatsAppTrackingInstalled) return;
  w.__ocWhatsAppTrackingInstalled = true;
  w.dataLayer = w.dataLayer || [];
  w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
  var seen = new WeakSet();
  function onActivation(event) {
    if (event.type === "auxclick" && event.button !== 1) return;
    if (event.type === "click" && event.button > 0) return;
    if (event.defaultPrevented || seen.has(event)) return;
    var target = event.target;
    if (target && target.nodeType !== 1) target = target.parentElement;
    var link = target && target.closest ? target.closest("a[href]") : null;
    if (!link || link.hasAttribute("download")) return;
    var url;
    try { url = new URL(link.href, w.location.href); } catch (_) { return; }
    var host = url.hostname.toLowerCase();
    var isWeb = (url.protocol === "https:" || url.protocol === "http:") &&
      (host === "wa.me" || host === "api.whatsapp.com" || host === "web.whatsapp.com");
    if (!isWeb && url.protocol !== "whatsapp:") return;
    seen.add(event);
    var section = link.closest("section[id], header, footer");
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({
      event: "oc_whatsapp_click",
      event_source: "website",
      contact_channel: "whatsapp",
      page_path: w.location.pathname,
      cta_id: link.id || "",
      cta_location: section ? (section.id || section.tagName.toLowerCase()) : "page",
      cta_text: (link.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120)
    });
    // Não impedir navegação nem transmitir href, telefone ou mensagem.
    // Uma conversão direta; não duplicar com uma tag de conversão no GTM.
    w.gtag("event", "conversion", {
      send_to: "AW-18580548143/iI6MCNihjLodEK_U8ptF",
      value: 1.0,
      currency: "BRL",
      transport_type: "beacon"
    });
  }
  d.addEventListener("click", onActivation, false);
  d.addEventListener("auxclick", onActivation, false);
})(window, document);
