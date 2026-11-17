/* Oficina de Clientes: clique WhatsApp não confirma conversa nem venda. */
(function (w, d) {
  "use strict";
  if (w.__ocWhatsAppTrackingInstalled) return;
  w.__ocWhatsAppTrackingInstalled = true;
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbyS_SYuoJoo-Zo7rf9uyHln6_ImCw_ED3Xtd8wb6E3oxLYC8DFElcaQuA-_cJRK1nCfRw/exec";
  var ATTR_KEY = "oc_attribution_v1", QUEUE_KEY = "oc_click_queue_v1";
  var DAY = 86400000, now = Date.now(), seen = new WeakSet(), sending = {};
  w.dataLayer = w.dataLayer || [];
  w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
  function read(key, fallback) {
    try { return JSON.parse(w.localStorage.getItem(key)) || fallback; } catch (_) { return fallback; }
  }
  function write(key, value) { try { w.localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} }
  function clean(value, max) {
    value = String(value || "");
    return /[{}\x00-\x1F]/.test(value) ? "" : value.slice(0, max);
  }
  function path() { return w.location.pathname.slice(0, 300); }
  var params = new URLSearchParams(w.location.search), stored = read(ATTR_KEY, null);
  var fresh = {
    gclid: clean(params.get("gclid"), 512),
    gbraid: clean(params.get("gbraid"), 512),
    wbraid: clean(params.get("wbraid"), 512),
    keyword: clean(params.get("oc_keyword") || params.get("utm_term"), 200),
    campaignId: clean(params.get("oc_campaign") || params.get("campaignid"), 30),
    adgroupId: clean(params.get("oc_adgroup") || params.get("adgroupid"), 30),
    adId: clean(params.get("oc_ad") || params.get("creative"), 30),
    device: clean(params.get("oc_device") || params.get("device"), 20),
    matchtype: clean(params.get("oc_matchtype") || params.get("matchtype"), 20),
    entryPath: path(), entryAt: new Date(now).toISOString(), savedAt: now
  };
  var hasId = fresh.gclid || fresh.gbraid || fresh.wbraid;
  var explicitOther = params.get("utm_source") && !/^(google|googleads|google_ads)$/i.test(params.get("utm_source"));
  var attribution;
  if (hasId || explicitOther || !stored || !Number.isFinite(stored.savedAt) ||
      now - stored.savedAt > 90 * DAY || stored.savedAt > now) {
    attribution = fresh;
    write(ATTR_KEY, fresh);
  } else {
    attribution = stored;
  }
  var queue = read(QUEUE_KEY, []);
  if (!Array.isArray(queue)) queue = [];
  queue = queue.filter(function (item) {
    return item && item.payload && /^[A-F0-9]{32}$/.test(item.payload.eventId || "") &&
      Number.isFinite(item.at) && now - item.at < DAY && item.at <= now;
  }).slice(-10);
  function saveQueue() { write(QUEUE_KEY, queue); }
  saveQueue();
  function body(payload) {
    var encoded = new URLSearchParams();
    Object.keys(payload).forEach(function (key) { encoded.set(key, payload[key]); });
    return encoded;
  }
  function send(payload) {
    if (sending[payload.eventId]) return;
    sending[payload.eventId] = true;
    function fallback() {
      try { if (w.navigator.sendBeacon) w.navigator.sendBeacon(ENDPOINT, body(payload)); } catch (_) {}
    }
    if (!w.fetch) { fallback(); return; }
    try {
      w.fetch(ENDPOINT, {
        method: "POST", body: body(payload), mode: "cors",
        credentials: "omit", keepalive: true, redirect: "follow"
      }).then(function (response) {
        if (!response.ok) throw new Error("receiver");
        return response.json();
      }).then(function (result) {
        if (!result || result.ok !== true) throw new Error("not_saved");
        queue = queue.filter(function (item) { return item.payload.eventId !== payload.eventId; });
        saveQueue();
      }).catch(fallback);
    } catch (_) { fallback(); }
  }
  // Reenviar o mesmo ID permite ao receptor eliminar duplicatas.
  queue.slice(-3).forEach(function (item) { send(item.payload); });
  function randomHex() {
    var bytes = new Uint8Array(16);
    if (!w.crypto || !w.crypto.getRandomValues) throw new Error("crypto_unavailable");
    w.crypto.getRandomValues(bytes);
    return Array.prototype.map.call(bytes, function (n) {
      return ("0" + n.toString(16)).slice(-2);
    }).join("").toUpperCase();
  }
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
    var phone = host === "wa.me" ? url.pathname.replace(/\D/g, "") : (url.searchParams.get("phone") || "").replace(/\D/g, "");
    if (phone !== "5519995942304") return;
    seen.add(event);
    var section = link.closest("section[id], header, footer");
    var location = section ? (section.id || section.tagName.toLowerCase()) : "page";
    try {
      var eventId = randomHex(), code = "OC-" + eventId.slice(0, 12);
      var original = (url.searchParams.get("text") || "").replace(/(?:\n\n|^)Código de atendimento: OC-[A-F0-9]{12}$/, "");
      url.searchParams.set("text", (original ? original + "\n\n" : "") + "Código de atendimento: " + code);
      link.href = url.toString();
      var payload = {
        version: "1", code: code, eventId: eventId,
        gclid: clean(attribution.gclid,512), gbraid: clean(attribution.gbraid,512),
        wbraid: clean(attribution.wbraid,512), keyword: clean(attribution.keyword,200),
        campaignId: clean(attribution.campaignId,30), adgroupId: clean(attribution.adgroupId,30),
        adId: clean(attribution.adId,30), device: clean(attribution.device,20),
        matchtype: clean(attribution.matchtype,20),
        entryPath: clean(attribution.entryPath,300), entryAt: clean(attribution.entryAt,40),
        clickPath: path(), cta: clean(link.id || location,100)
      };
      queue.push({at:Date.now(),payload:payload});
      queue = queue.slice(-10); saveQueue(); send(payload);
    } catch (_) { /* Nunca bloquear o acesso ao WhatsApp por falha no rastreamento. */ }
    w.dataLayer.push({
      event: "oc_whatsapp_click", event_source: "website", contact_channel: "whatsapp",
      page_path: w.location.pathname, cta_id: link.id || "", cta_location: location,
      cta_text: (link.textContent || "").replace(/\s+/g, " ").trim().slice(0,120)
    });
    // Preservar a conversão atual. Não duplicar este disparo no GTM.
    w.gtag("event", "conversion", {
      send_to: "AW-18580548143/iI6MCNihjLodEK_U8ptF",
      value: 1.0, currency: "BRL", transport_type: "beacon"
    });
  }
  d.addEventListener("click", onActivation, false);
  d.addEventListener("auxclick", onActivation, false);
})(window, document);
