/* Brand row of the site's downloaded images (README "Section images", brand row): the logo at the left and
   "marketlevelmap.com · Charts, not signals" ("Sinyal değil, harita") at the right, as on the monthly returns image.
   The logo follows the image's background: the white-lettered one on dark, the coloured one on light (same-origin
   SVGs, so a canvas they are drawn on stays exportable). window.MLMBrand:
   - load(theme) → Promise<Image|null> ("dark" | "light"); both are started at once when this file loads.
   - src(theme) → the logo's address; text(date?) → the right-hand words (with a date in front when given).
   - draw(g, { x, y, w, h, theme, color, size, font, date }): on a 2D context, the logo h high at x (vertically
     centred on y) and the words right-aligned at x + w; without the logo yet, the name in text. */
(function () {
  "use strict";
  if (window.MLMBrand) return;
  var SRC = { dark: "/assets/MarketLevelMap-mark-reverse.svg", light: "/assets/MarketLevelMap-mark-color.svg" };
  var imgs = {}, ready = {};
  function load(theme) {
    theme = theme === "light" ? "light" : "dark";
    if (!ready[theme]) ready[theme] = new Promise(function (ok) {
      var i = new Image();
      i.onload = function () { imgs[theme] = i; ok(i); };
      i.onerror = function () { ok(null); };
      i.src = SRC[theme];
    });
    return ready[theme];
  }
  function words() { return document.documentElement.lang === "tr" ? "Sinyal değil, harita" : "Charts, not signals"; }
  function text(date) { return (date ? date + " · " : "") + "marketlevelmap.com · " + words(); }
  function draw(g, o) {
    var theme = o.theme === "light" ? "light" : "dark", img = imgs[theme], font = o.font || "Inter, system-ui, sans-serif";
    g.save();
    g.textBaseline = "middle";
    if (img) {
      var ar = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 6.6;
      g.drawImage(img, o.x, o.y - o.h / 2, o.h * ar, o.h);
    } else {
      g.fillStyle = theme === "light" ? "#10161d" : "#edf2f4"; g.textAlign = "left";
      g.font = "700 " + Math.round(o.h * 0.62) + "px " + font; g.fillText("MarketLevelMap", o.x, o.y);
    }
    g.fillStyle = o.color; g.textAlign = "right"; g.font = "500 " + o.size + "px " + font;
    g.fillText(text(o.date), o.x + o.w, o.y);
    g.restore();
  }
  load("dark"); load("light");
  window.MLMBrand = { load: load, src: function (t) { return SRC[t === "light" ? "light" : "dark"]; }, text: text, draw: draw };
})();
