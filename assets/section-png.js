/* "Download image" for the sections of a page (README "Section images"). A section with data-png="<name>" gets a
   button; data-png-slot="<selector inside the section>" says where it goes (appended there), else it floats at the
   section's top right. A click draws the section as a PNG (twice the screen size, in the current theme) with a line
   "MarketLevelMap · marketlevelmap.com · date" under it, without the buttons and ⓘ icons, and saves it as
   marketlevelmap-<name>-<date>.png. The drawing uses html-to-image (the browser's own rendering through SVG), a copy kept
   in assets/vendor (MIT), loaded on the first click only. A section that is rebuilt by its script gets its button back. */
(function () {
  "use strict";
  var LIB = "/assets/vendor/html-to-image-1.11.11.js"; // a copy kept with the site (MIT), so no outside host is needed
  var WORDS = { en: { dl: "Download image", busy: "Preparing…", fail: "Could not be made" }, tr: { dl: "Görseli indir", busy: "Hazırlanıyor…", fail: "Hazırlanamadı" } };
  var CSS = ".png-btn{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--fg);font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}" +
    ".png-btn:hover:not(:disabled){border-color:var(--accent);color:var(--accent)}.png-btn:disabled{opacity:.6;cursor:default}.png-btn svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".png-host{position:relative}.png-float{position:absolute;top:14px;right:16px;z-index:2}" +
    ".png-shooting>.page-head:first-child{margin-top:0}.png-brand{margin-top:12px;padding-top:8px;border-top:1px solid var(--line);color:var(--muted);font:500 12px Inter,system-ui,sans-serif;text-align:right}";
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>';
  var lib = null;
  function w() { return WORDS[document.documentElement.lang === "tr" ? "tr" : "en"]; }
  function load() {
    if (window.htmlToImage) return Promise.resolve(window.htmlToImage);
    if (!lib) lib = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = LIB; s.onload = function () { window.htmlToImage ? ok(window.htmlToImage) : no(); }; s.onerror = no; document.head.appendChild(s); });
    return lib;
  }
  function today() { return new Date().toISOString().slice(0, 10); }
  function bg(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) { var c = getComputedStyle(n).backgroundColor; if (c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c)) return c; }
    return getComputedStyle(document.body).backgroundColor || "#10161d";
  }
  function shoot(sec, btn) {
    var name = sec.getAttribute("data-png"), t = w();
    btn.disabled = true; btn.lastChild.textContent = t.busy;
    var brand = document.createElement("div"); brand.className = "png-brand";
    brand.textContent = "MarketLevelMap · marketlevelmap.com · " + new Date().toLocaleDateString(document.documentElement.lang === "tr" ? "tr-TR" : "en-US", { day: "numeric", month: "long", year: "numeric" });
    function done(ok) { brand.remove(); sec.classList.remove("png-shooting"); btn.disabled = false; btn.lastChild.textContent = ok ? t.dl : t.fail; if (!ok) setTimeout(function () { btn.lastChild.textContent = w().dl; }, 2500); }
    load().then(function (h2i) {
      sec.appendChild(brand);
      // margin 0: an outer margin (the Fed card has one) would push the drawing down and cut its bottom. A section
      // without its own background (a plain block) gets a 24 px frame so its content does not touch the edges.
      var own = getComputedStyle(sec).backgroundColor, plain = !own || own === "transparent" || /rgba\(.*,\s*0\)$/.test(own);
      var style = { margin: "0" }, size = {};
      // Measured on the page itself with the frame on (the first heading's top margin dropped), then put back.
      sec.classList.add("png-shooting");
      if (plain) {
        var W = sec.offsetWidth, keep = sec.style.cssText;
        sec.style.padding = "24px"; sec.style.margin = "0"; sec.style.width = W + 48 + "px"; sec.style.boxSizing = "border-box";
        var H = sec.offsetHeight; sec.style.cssText = keep;
        style.padding = "24px"; style.width = W + 48 + "px"; style.boxSizing = "border-box"; size = { width: W + 48, height: H };
      }
      return h2i.toPng(sec, Object.assign({ pixelRatio: 2, backgroundColor: bg(sec), cacheBust: false, style: style }, size, {
        filter: function (n) { return !(n.classList && (n.classList.contains("png-btn") || n.classList.contains("tip-wrap") || n.classList.contains("tip-pop"))); } }));
    }).then(function (url) {
      var a = document.createElement("a"); a.href = url; a.download = "marketlevelmap-" + name + "-" + today() + ".png"; document.body.appendChild(a); a.click(); a.remove(); done(true);
    }).catch(function () { done(false); });
  }
  function ensure(sec) {
    if (sec.hidden || sec.querySelector(":scope .png-btn")) return;
    var slotSel = sec.getAttribute("data-png-slot"), slot = slotSel ? sec.querySelector(slotSel) : null;
    if (slotSel && !slot) return; // its content is not drawn yet
    var b = document.createElement("button"); b.type = "button"; b.className = "png-btn" + (slot ? "" : " png-float");
    b.innerHTML = ICON + "<span></span>"; b.lastChild.textContent = w().dl;
    b.addEventListener("click", function () { shoot(sec, b); });
    if (slot) slot.appendChild(b); else { sec.classList.add("png-host"); sec.appendChild(b); }
  }
  function start() {
    var style = document.createElement("style"); style.textContent = CSS; document.head.appendChild(style);
    document.querySelectorAll("[data-png]").forEach(function (sec) {
      ensure(sec);
      new MutationObserver(function () { ensure(sec); }).observe(sec, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    });
    new MutationObserver(function () { document.querySelectorAll(".png-btn span").forEach(function (s) { if (!s.parentNode.disabled) s.textContent = w().dl; }); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.SectionPng = { shoot: shoot };
})();
