/*! Widget de reservas: inserta el formulario de reserva en cualquier web.
 *  Modo en línea:  <div data-reservas-widget="SLUG" data-lang="es"></div><script src=".../embed.js" async></script>
 *  Botón flotante: <script src=".../embed.js" data-venue="SLUG" data-mode="button" data-label="Reservar" data-color="#111" async></script>
 */
(function () {
  "use strict";
  var script =
    document.currentScript ||
    (function () {
      var all = document.querySelectorAll('script[src*="embed.js"]');
      return all[all.length - 1];
    })();
  if (!script) return;
  var base = script.src.replace(/\/embed\.js(\?.*)?$/, "");
  if (window.__reservasEmbedLoaded && !script.getAttribute("data-venue")) return;
  window.__reservasEmbedLoaded = true;

  function widgetUrl(slug, lang) {
    var url = base + "/book/" + encodeURIComponent(slug) + "?embed=1";
    if (lang) url += "&lang=" + encodeURIComponent(lang);
    return url;
  }

  function makeIframe(slug, lang) {
    var iframe = document.createElement("iframe");
    iframe.src = widgetUrl(slug, lang);
    iframe.title = "Reservar mesa";
    iframe.loading = "lazy";
    iframe.setAttribute("allow", "payment");
    iframe.style.cssText = "border:0;width:100%;max-width:520px;height:640px;display:block;margin:0 auto;background:transparent";
    window.addEventListener("message", function (event) {
      if (event.source !== iframe.contentWindow) return;
      var data = event.data || {};
      if (data.type === "reservas:height" && typeof data.height === "number") {
        iframe.style.height = Math.min(Math.max(data.height, 360), 2000) + "px";
      }
    });
    return iframe;
  }

  // Modo en línea.
  var targets = document.querySelectorAll("[data-reservas-widget]");
  for (var i = 0; i < targets.length; i++) {
    var el = targets[i];
    if (el.getAttribute("data-reservas-ready")) continue;
    el.setAttribute("data-reservas-ready", "1");
    el.appendChild(makeIframe(el.getAttribute("data-reservas-widget"), el.getAttribute("data-lang")));
  }

  // Botón flotante + ventana.
  var slug = script.getAttribute("data-venue");
  if (!slug || script.getAttribute("data-mode") !== "button") return;
  var label = script.getAttribute("data-label") || "Reservar mesa";
  var color = script.getAttribute("data-color") || "#111827";
  var lang = script.getAttribute("data-lang");

  var button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.setAttribute("aria-haspopup", "dialog");
  button.style.cssText =
    "position:fixed;right:20px;bottom:20px;z-index:2147483000;padding:14px 22px;border:0;border-radius:999px;font:600 15px/1 system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.25);background:" +
    color;

  var overlay = document.createElement("div");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", label);
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:2147483001;display:none;align-items:flex-start;justify-content:center;overflow-y:auto;padding:24px 12px;background:rgba(15,23,42,.55)";
  var panel = document.createElement("div");
  panel.style.cssText = "position:relative;width:100%;max-width:540px";
  var close = document.createElement("button");
  close.type = "button";
  close.setAttribute("aria-label", "Cerrar");
  close.textContent = "×";
  close.style.cssText =
    "position:absolute;top:-6px;right:-6px;z-index:1;width:36px;height:36px;border:0;border-radius:999px;background:#fff;color:#111;font:600 22px/1 system-ui;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.2)";
  panel.appendChild(close);
  var frame = null;
  overlay.appendChild(panel);

  function open() {
    if (!frame) {
      frame = makeIframe(slug, lang);
      frame.loading = "eager";
      panel.appendChild(frame);
    }
    overlay.style.display = "flex";
    close.focus();
  }
  function hide() {
    overlay.style.display = "none";
    button.focus();
  }
  button.addEventListener("click", open);
  close.addEventListener("click", hide);
  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) hide();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && overlay.style.display !== "none") hide();
  });

  function mount() {
    document.body.appendChild(button);
    document.body.appendChild(overlay);
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
