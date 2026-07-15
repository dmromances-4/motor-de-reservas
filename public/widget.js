(function () {
  var script = document.currentScript;
  if (!script) return;

  var slug =
    script.getAttribute("data-venue") ||
    script.getAttribute("data-restaurant");
  if (!slug) {
    console.error(
      "[MotorReservas] data-venue (or data-restaurant) attribute is required",
    );
    return;
  }

  var baseUrl = script.getAttribute("data-base-url");
  if (!baseUrl) {
    var src = script.getAttribute("src") || "";
    baseUrl = src.replace(/\/widget\.js.*$/, "");
  }

  var container = document.createElement("div");
  container.id = "motor-reservas-widget-" + slug;
  script.parentNode.insertBefore(container, script.nextSibling);

  var iframe = document.createElement("iframe");
  iframe.src = baseUrl + "/book/" + encodeURIComponent(slug);
  iframe.title = "Reservar mesa";
  iframe.style.width = "100%";
  iframe.style.maxWidth = "480px";
  iframe.style.height = "640px";
  iframe.style.border = "none";
  iframe.style.borderRadius = "12px";
  iframe.style.boxShadow = "0 4px 24px rgba(0,0,0,0.08)";
  iframe.loading = "lazy";

  container.appendChild(iframe);
})();
