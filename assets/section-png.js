/* "Download image" for the sections of a page (README "Section images"). A section with data-png="<name>" gets a
   button; data-png-slot="<selector>" says where it goes (appended there; looked up inside the section, else, when it
   starts with "#", in the whole page), else it floats at the section's top right. A title line can be put above the
   image: data-png-title="<text>", or a function set as the element's pngTitle property (for titles that follow the
   page's state, e.g. the chosen asset). A click draws the section as a PNG (at least twice the screen size, in the
   current theme) with the brand row under it (logo left, "date · marketlevelmap.com · Charts, not signals" right,
   assets/brand-mark.js), without the buttons and ⓘ icons,
   and saves it as marketlevelmap-<name>-<date>.png. SectionPng.shootMany({ elements, name, title }) draws several
   panels into one image in their places on the screen (the live flow). The drawing uses html-to-image (the
   browser's own rendering through SVG; canvases are taken at their own pixel size), a copy kept in assets/vendor
   (MIT), loaded on the first click only. A section that is rebuilt by its script gets its button back. */
(function () {
  "use strict";
  var LIB = "/assets/vendor/html-to-image-1.11.11.js"; // a copy kept with the site (MIT), so no outside host is needed
  var BRAND = "/assets/brand-mark.js"; // the brand row: logo left, "marketlevelmap.com · Charts, not signals" right
  var WORDS = { en: { dl: "Download image", busy: "Preparing…", fail: "Could not be made" }, tr: { dl: "Görseli indir", busy: "Hazırlanıyor…", fail: "Hazırlanamadı" } };
  var CSS = ".png-btn{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--fg);font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}" +
    ".png-btn:hover:not(:disabled){border-color:var(--accent);color:var(--accent)}.png-btn:disabled{opacity:.6;cursor:default}.png-btn svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".png-btn.png-sm{min-height:24px;padding:0 8px;border-radius:7px;font-size:11px;gap:4px}.png-btn.png-sm svg{width:12px;height:12px}" +
    ".png-host{position:relative}.png-float{position:absolute;top:14px;right:16px;z-index:2}" +
    ".png-shooting>.page-head:first-child{margin-top:0}.png-brand{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:16px;padding-top:12px;border-top:1px solid var(--line);color:var(--muted);font:500 12.5px Inter,system-ui,sans-serif}.png-brand img{display:block;height:30px;width:auto}" +
    ".png-title{margin:0 0 12px;color:var(--fg);font:700 16px Inter,system-ui,sans-serif}";
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>';
  var lib = null;
  function w() { return WORDS[document.documentElement.lang === "tr" ? "tr" : "en"]; }
  function script(src, has) { return has() ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  var brandLib = null;
  function brand() { if (!brandLib) brandLib = script(BRAND, function () { return !!window.MLMBrand; }).catch(function () {}); return brandLib; }
  function load() {
    if (!lib) lib = script(LIB, function () { return !!window.htmlToImage; }).then(function () { if (!window.htmlToImage) throw new Error("lib"); return window.htmlToImage; });
    return Promise.all([lib, brand()]).then(function (r) { return r[0]; });
  }
  // "light" when the colour behind the image is light (the logo with dark letters), else "dark".
  function themeOf(color) { var m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(color || ""); return m && (+m[1] * 0.299 + +m[2] * 0.587 + +m[3] * 0.114) > 150 ? "light" : "dark"; }
  function ratio() { return Math.max(2, Math.min(3, window.devicePixelRatio || 1)); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dateText() { return new Date().toLocaleDateString(document.documentElement.lang === "tr" ? "tr-TR" : "en-US", { day: "numeric", month: "long", year: "numeric" }); }
  function brandText() { return window.MLMBrand ? MLMBrand.text(dateText()) : dateText() + " · marketlevelmap.com"; }
  // The brand row of an HTML shot: the logo (for the section's background) and the words; filled once the logo loaded.
  function brandRow(theme) {
    var row = document.createElement("div"); row.className = "png-brand";
    var img = document.createElement("img"); img.alt = "MarketLevelMap"; var span = document.createElement("span"); span.textContent = brandText();
    row.appendChild(img); row.appendChild(span);
    return (window.MLMBrand ? MLMBrand.load(theme) : Promise.resolve(null)).then(function (i) { if (i) img.src = i.src; else img.remove(); return row; });
  }
  function clear(c) { return !c || c === "transparent" || /rgba\(.*,\s*0\)$/.test(c); }
  function bg(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) { var c = getComputedStyle(n).backgroundColor; if (!clear(c)) return c; }
    return getComputedStyle(document.body).backgroundColor || "#10161d";
  }
  function skip(n) { return !(n.classList && (n.classList.contains("png-btn") || n.classList.contains("tip-wrap") || n.classList.contains("tip-pop"))) && !(n.hasAttribute && n.hasAttribute("data-png-skip")); }
  // data-png-expand="<selector>": inner scrolling boxes opened to their full height while the picture is taken (the
  // scanner's table), with the section itself; put back after.
  function expand(sec) {
    var sel = sec.getAttribute("data-png-expand"); if (!sel) return function () {};
    var list = [sec].concat([].slice.call(sec.querySelectorAll(sel))), keep = list.map(function (e) { return e.style.cssText; });
    list.forEach(function (e, i) { e.style.overflow = "visible"; e.style.maxHeight = "none"; e.style.height = "auto"; if (i) e.style.flex = "none"; else e.style.alignSelf = "start"; });
    return function () { list.forEach(function (e, i) { e.style.cssText = keep[i]; }); };
  }
  function titleOf(sec) { return typeof sec.pngTitle === "function" ? sec.pngTitle() : sec.getAttribute("data-png-title") || ""; }
  function save(url, name) { var a = document.createElement("a"); a.href = url; a.download = "marketlevelmap-" + name + "-" + today() + ".png"; document.body.appendChild(a); a.click(); a.remove(); }
  function busy(btn, on, ok) {
    if (!btn) return; var t = w();
    btn.disabled = on; btn.lastChild.textContent = on ? t.busy : ok === false ? t.fail : t.dl;
    if (ok === false) setTimeout(function () { btn.lastChild.textContent = w().dl; }, 2500);
  }
  function shoot(sec, btn) {
    var name = sec.getAttribute("data-png");
    // A grid or flex box (the multi view's charts) would take a title or brand line inside it as one more cell: such a
    // section is drawn alone and the title and the brand line are painted around it.
    if (/grid|flex/.test(getComputedStyle(sec).display)) { shootMany({ elements: [sec], name: name, title: titleOf(sec), button: btn }).catch(function () {}); return; }
    busy(btn, true);
    var brand = document.createElement("div"), head = null, title = titleOf(sec);
    if (title) { head = document.createElement("div"); head.className = "png-title"; head.textContent = title; }
    var undo = function () {};
    function done(ok) { brand.remove(); if (head) head.remove(); undo(); sec.classList.remove("png-shooting"); busy(btn, false, ok); }
    var h2i = null;
    load().then(function (lib) { h2i = lib; return brandRow(themeOf(bg(sec))); }).then(function (row) {
      brand = row; sec.appendChild(brand); if (head) sec.insertBefore(head, sec.firstChild); undo = expand(sec);
      // margin 0: an outer margin (the Fed card has one) would push the drawing down and cut its bottom. A section
      // without its own background (a plain block) gets a 24 px frame so its content does not touch the edges.
      var plain = clear(getComputedStyle(sec).backgroundColor), style = { margin: "0" }, size = {};
      // Measured on the page itself with the frame on (the first heading's top margin dropped), then put back.
      sec.classList.add("png-shooting");
      if (plain) {
        var W = sec.offsetWidth, keep = sec.style.cssText;
        sec.style.padding = "24px"; sec.style.margin = "0"; sec.style.width = W + 48 + "px"; sec.style.boxSizing = "border-box";
        var H = sec.offsetHeight; sec.style.cssText = keep;
        style.padding = "24px"; style.width = W + 48 + "px"; style.boxSizing = "border-box"; size = { width: W + 48, height: H };
      }
      return h2i.toPng(sec, Object.assign({ pixelRatio: ratio(), backgroundColor: bg(sec), cacheBust: false, style: style, filter: skip }, size));
    }).then(function (url) { save(url, name); done(true); }).catch(function () { done(false); });
  }
  // Several panels into one image, each where it is on the screen (gaps filled with the page colour), with a title
  // above and the brand line under them.
  function shootMany(o) {
    var els = (o.elements || []).filter(function (e) { return e && !e.hidden && e.offsetWidth > 0; });
    if (!els.length) return Promise.reject(new Error("nothing"));
    busy(o.button, true);
    var pr = ratio(), page = getComputedStyle(document.body), boxes = els.map(function (e) { return e.getBoundingClientRect(); });
    var L = Math.min.apply(null, boxes.map(function (b) { return b.left; })), T = Math.min.apply(null, boxes.map(function (b) { return b.top; }));
    var R = Math.max.apply(null, boxes.map(function (b) { return b.right; })), B = Math.max.apply(null, boxes.map(function (b) { return b.bottom; }));
    var pad = 20, top = o.title ? 44 : 0, foot = 58, Wd = R - L + pad * 2, Hd = B - T + pad * 2 + top + foot;
    return load().then(function (h2i) {
      return window.MLMBrand ? MLMBrand.load(themeOf(page.backgroundColor)).then(function () { return h2i; }) : h2i;
    }).then(function (h2i) {
      return Promise.all(els.map(function (e) { return h2i.toCanvas(e, { pixelRatio: pr, backgroundColor: bg(e), cacheBust: false, filter: skip, style: { margin: "0" } }); }));
    }).then(function (canvases) {
      var c = document.createElement("canvas"); c.width = Math.round(Wd * pr); c.height = Math.round(Hd * pr);
      var x = c.getContext("2d"); x.scale(pr, pr);
      x.fillStyle = page.backgroundColor || "#10161d"; x.fillRect(0, 0, Wd, Hd);
      var fg = page.color || "#edf2f4", muted = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim() || "#9aaab5";
      if (o.title) { x.fillStyle = fg; x.font = "700 17px Inter, system-ui, sans-serif"; x.textBaseline = "middle"; x.fillText(o.title, pad, pad + 14); }
      canvases.forEach(function (cv, i) { var b = boxes[i]; x.drawImage(cv, pad + b.left - L, pad + top + b.top - T, b.width, b.height); });
      // Brand row: a thin line, the logo at the left and the words at the right.
      var lineCol = getComputedStyle(document.documentElement).getPropertyValue("--line").trim() || "#28343d";
      x.fillStyle = lineCol; x.fillRect(pad, Hd - foot + 6, Wd - 2 * pad, 1);
      if (window.MLMBrand) MLMBrand.draw(x, { x: pad, y: Hd - foot / 2 + 4, w: Wd - 2 * pad, h: 30, theme: themeOf(page.backgroundColor), color: muted, size: 12.5, date: dateText() });
      else { x.fillStyle = muted; x.font = "500 12px Inter, system-ui, sans-serif"; x.textAlign = "right"; x.textBaseline = "middle"; x.fillText(brandText(), Wd - pad, Hd - foot / 2); }
      save(c.toDataURL("image/png"), o.name); busy(o.button, false, true);
    }).catch(function (e) { busy(o.button, false, false); throw e; });
  }
  // A download button made by a page for its own use (e.g. the live flow's header).
  function button(onClick, small) {
    var b = document.createElement("button"); b.type = "button"; b.className = "png-btn" + (small ? " png-sm" : "");
    b.innerHTML = ICON + "<span></span>"; b.lastChild.textContent = w().dl;
    b.addEventListener("click", function () { onClick(b); });
    return b;
  }
  function ensure(sec) {
    if (sec.hidden || (sec.__pngBtn && document.contains(sec.__pngBtn))) return;
    var sel = sec.getAttribute("data-png-slot"), slot = sel ? sec.querySelector(sel) || (sel.charAt(0) === "#" ? document.querySelector(sel) : null) : null;
    if (sel && !slot) return; // its content is not drawn yet
    var b = button(function (btn) { shoot(sec, btn); }, sec.hasAttribute("data-png-small"));
    if (!slot) b.classList.add("png-float");
    sec.__pngBtn = b;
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
  window.SectionPng = { shoot: shoot, shootMany: shootMany, button: button, ratio: ratio };
})();
