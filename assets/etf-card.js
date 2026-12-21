/* ETF flows card (README "Site section modules"): /api/etf-flows?asset=ALL; BTC, ETH and the other coins together: the
   latest US trading day's net flow, the last five days' sum and bars, each box on its own scale (the other coins'
   flows are far smaller than BTC's).
   - [data-etf="card"] (market map page): filled in place; the day goes into the [data-etf-day] element of its section,
     and the section is shown once BTC or ETH answers.
   - MLMWidgets.etf.mount(el) (personal board): the day and the boxes in el; returns { update, destroy }.
   One request per page, whatever the number of cards. Needs MarketUI. */
(function () {
  "use strict";
  var W = {
    en: { day: "US spot ETFs · {d}", five: "5 days {v}", others: "Other coins", failed: "The ETF flows could not be loaded.", loading: "Loading…" },
    tr: { day: "ABD spot ETF'leri · {d}", five: "5 gün {v}", others: "Diğer coinler", failed: "ETF akışları yüklenemedi.", loading: "Yükleniyor…" }
  };
  var CSS = ".etf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}@media(max-width:800px){.etf-grid{grid-template-columns:minmax(0,1fr)}}" +
    ".etf-grid.etf-fit{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.etf-fit .etf-box{border:1px solid var(--line);background:var(--bg)}" +
    ".etf-box{padding:14px 16px;border-radius:14px;background:var(--panel);text-decoration:none;color:var(--fg);display:block}.etf-box:hover{outline:2px solid var(--accent);outline-offset:-2px}" +
    ".etf-box h3{margin:0;font-size:14px}.etf-box .v{margin:6px 0 2px;font-size:22px;font-weight:700;font-variant-numeric:tabular-nums}.etf-box .s{color:var(--muted);font-size:12px}" +
    ".etf-box .up{color:var(--up)}.etf-box .down{color:var(--down)}" +
    ".etf-bars{display:flex;align-items:center;gap:4px;height:56px;margin-top:10px;position:relative}.etf-bars::before{content:\"\";position:absolute;left:0;right:0;top:50%;border-top:1px solid var(--line)}" +
    ".etf-bars span{position:relative;flex:1;height:100%}.etf-bars i{position:absolute;left:0;right:0;border-radius:3px}" +
    ".etf-bars small{position:absolute;bottom:-16px;left:0;right:0;text-align:center;color:var(--muted);font-size:10px}.etf-box .bars-pad{height:14px}" +
    ".etf-day{margin:0 0 10px;color:var(--muted);font-size:12.5px}.etf-msg{color:var(--muted);font-size:13px}";
  function w() { return W[MarketUI.lang() === "tr" ? "tr" : "en"]; }
  function esc(s) { return MarketUI.escape(String(s)); }
  function usd(v, signed) {
    if (v == null || !isFinite(v)) return "–";
    var a = Math.abs(v), tr = MarketUI.lang() === "tr", u = tr ? [[1e9, " Mr"], [1e6, " Mn"], [1e3, " B"]] : [[1e9, "B"], [1e6, "M"], [1e3, "K"]], t = null;
    for (var i = 0; i < u.length; i++) if (a >= u[i][0]) { var x = a / u[i][0]; t = x.toLocaleString(MarketUI.locale(), { maximumFractionDigits: x >= 100 ? 0 : x >= 10 ? 1 : 2 }) + u[i][1]; break; }
    if (t == null) t = a.toLocaleString(MarketUI.locale(), { maximumFractionDigits: 0 });
    var sg = signed ? (v > 0 ? "+" : v < 0 ? "−" : "") : "";
    return tr ? sg + t + " $" : sg + "$" + t;
  }
  var got = null, failed = false, asked = null, boxes = [];
  function load() {
    return asked || (asked = fetch("/api/etf-flows?asset=ALL").then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && Array.isArray(d.assets)) got = d.assets; else failed = true; })
      .catch(function () { failed = true; }));
  }
  // { day, html } from the answer, or null when neither BTC nor ETH has days.
  function build() {
    if (!got) return null;
    var t = w(), by = {};
    got.forEach(function (a) { by[a.asset] = a.days || []; });
    var main = ["BTC", "ETH"].filter(function (a) { return by[a] && by[a].length; }); if (!main.length) return null;
    var dates = [];
    main.forEach(function (a) { by[a].forEach(function (d) { if (dates.indexOf(d.date) < 0) dates.push(d.date); }); });
    dates = dates.sort().slice(-5);
    var others = got.filter(function (a) { return a.asset !== "BTC" && a.asset !== "ETH" && a.days && a.days.length; });
    function series(list) { return dates.map(function (d) { var v = 0, seen = false; list.forEach(function (a) { (by[a] || []).forEach(function (x) { if (x.date === d) { v += x.netInflow || 0; seen = true; } }); }); return seen ? v : null; }); }
    var groups = main.map(function (a) { return { name: a, href: "etf" + (a === "BTC" ? "" : "?a=" + a), vals: series([a]) }; });
    if (others.length) groups.push({ name: t.others, title: others.map(function (a) { return a.asset; }).join(", "), href: "etf?a=" + others[0].asset, vals: series(others.map(function (a) { return a.asset; })) });
    var day = function (d) { return new Date(d + "T00:00:00Z").toLocaleDateString(MarketUI.locale(), { timeZone: "UTC", day: "numeric", month: "short" }); };
    var html = groups.map(function (g) {
      var last = g.vals[g.vals.length - 1], five = g.vals.reduce(function (a, v) { return a + (v || 0); }, 0), max = 0;
      g.vals.forEach(function (v) { if (v != null) max = Math.max(max, Math.abs(v)); });
      var bars = g.vals.map(function (v, i) {
        var h = max && v != null ? Math.abs(v) / max * 50 : 0;
        return '<span title="' + esc(day(dates[i]) + " · " + usd(v, true)) + '"><i style="height:' + h.toFixed(1) + "%;" + (v >= 0 ? "bottom:50%;background:var(--up)" : "top:50%;background:var(--down)") + '"></i><small>' + esc(day(dates[i]).split(" ")[0]) + "</small></span>";
      }).join("");
      return '<a class="etf-box" href="' + g.href + '"' + (g.title ? ' title="' + esc(g.title) + '"' : "") + "><h3>" + esc(g.name) + '</h3><div class="v ' + (last >= 0 ? "up" : "down") + '">' + usd(last, true) +
        '</div><div class="s">' + esc(t.five.replace("{v}", usd(five, true))) + '</div><div class="etf-bars">' + bars + '</div><div class="bars-pad"></div></a>';
    }).join("");
    return { day: t.day.replace("{d}", day(dates[dates.length - 1])), html: html };
  }
  // A page card: the boxes in place, the day beside the section's title, the section shown once there is data.
  function drawPage(el) {
    var b = build(); if (!b) return;
    var sec = el.closest("section"), d = sec && sec.querySelector("[data-etf-day]");
    if (d) d.textContent = b.day;
    el.innerHTML = b.html;
    if (sec) sec.hidden = false;
  }
  function drawOwn(el) {
    var b = build(), t = w();
    if (!b) { el.innerHTML = '<p class="etf-msg">' + esc(got || failed ? t.failed : t.loading) + "</p>"; return; }
    el.innerHTML = '<p class="etf-day">' + esc(b.day) + '</p><div class="etf-grid etf-fit">' + b.html + "</div>";
  }
  function drawAll() { boxes.forEach(function (x) { x.draw(x.el); }); }
  function add(el, draw) {
    var x = { el: el, draw: draw }; boxes.push(x); draw(el);
    load().then(function () { if (boxes.indexOf(x) > -1) draw(el); });
    return x;
  }
  var style = document.createElement("style"); style.textContent = CSS; document.head.appendChild(style);
  new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  function scan() { document.querySelectorAll('[data-etf="card"]').forEach(function (el) { add(el, drawPage); }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan); else scan();
  window.MLMWidgets = window.MLMWidgets || {};
  window.MLMWidgets.etf = {
    mount: function (el) {
      var x = add(el, drawOwn);
      return { update: function () { drawOwn(el); }, destroy: function () { boxes.splice(boxes.indexOf(x), 1); el.textContent = ""; } };
    }
  };
})();
