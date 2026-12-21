/* Stablecoins (README "Site section modules"): /api/stablecoins (SoSoValue): the total value line (all days kept, about
   400), headline changes, the daily net inflow into fiat-backed stablecoins (last 90 days) and the coins with their
   share and 30-day change.
   - MLMStable.load() → Promise of { state: "ok" | "none", days, flows }: one request per page.
   - MLMStable.draw(box): the figures, the two charts and the coin table in box (the market map page's section,
     assets/market-report.js, writes its own title and note around it). MLMStable.ago / sum help its summary sentence.
   - MLMWidgets.stable.mount(el) (personal board): the same in el, drawn again on a language or width change;
     returns { update, destroy }.
   Descriptive only. Needs MarketUI. */
(function () {
  "use strict";
  var DAY = 86400;
  var W = {
    en: { total: "Total value", d7: "7 days", d30: "30 days", d365: "1 year", flow7: "Fiat-backed net inflow, 7 days", flow30: "30 days",
      chart: "Total stablecoin value", flows: "Daily net inflow into fiat-backed stablecoins (last 90 days)",
      coin: "Coin", cap: "Value", share: "Share", ch30: "30-day change", failed: "Stablecoin data could not be loaded.", loading: "Loading…",
      sub: "Dollars waiting on the crypto side · SoSoValue · last day {d}" },
    tr: { total: "Toplam değer", d7: "7 gün", d30: "30 gün", d365: "1 yıl", flow7: "Fiat destekli net giriş, 7 gün", flow30: "30 gün",
      chart: "Stabilcoinlerin toplam değeri", flows: "Fiat destekli stabilcoinlere günlük net giriş (son 90 gün)",
      coin: "Coin", cap: "Değer", share: "Pay", ch30: "30 günlük değişim", failed: "Stabilcoin verisi yüklenemedi.", loading: "Yükleniyor…",
      sub: "Kripto tarafında bekleyen dolar · SoSoValue · son gün {d}" }
  };
  var NAMES = { usdt: "USDT", usdc: "USDC", usde: "USDe", dai: "DAI", usds: "USDS", rlusd: "RLUSD", usd1: "USD1", usdg: "USDG", pyusd: "PYUSD", u: "U" };
  var CSS = ".sc-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 16px}.sc-kpi{padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--bg)}" +
    ".sc-kpi small{display:block;color:var(--muted);font-size:11.5px;font-weight:600}.sc-kpi b{display:block;margin-top:2px;font-size:18px;font-variant-numeric:tabular-nums}" +
    ".sc-kpi em{display:block;color:var(--muted);font-size:11.5px;font-style:normal;font-variant-numeric:tabular-nums}.sc-kpi .up,.sc-table .up{color:var(--up)}.sc-kpi .down,.sc-table .down{color:var(--down)}" +
    ".sc-h3{margin:14px 0 6px;font-size:13.5px;font-weight:600;color:var(--fg)}.sc-row{font-size:12.5px;color:var(--muted)}.sc-row b{color:var(--fg)}" +
    ".sc-svg{display:block;width:100%;overflow:visible}.sc-svg text{font:11px Inter,system-ui,sans-serif;fill:var(--muted)}.sc-scroll{overflow-x:auto}" +
    ".sc-table{width:100%;margin-top:14px;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.sc-table th{color:var(--muted);font-weight:600;text-align:center;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}" +
    ".sc-table th:first-child,.sc-table td:first-child{text-align:left}.sc-table td{padding:6px 8px;text-align:center;white-space:nowrap;line-height:1.35;border-bottom:1px solid color-mix(in srgb,var(--line) 60%,transparent)}" +
    ".sc-table small{color:var(--muted);font-size:11.5px}.sc-sub{margin:0 0 10px;color:var(--muted);font-size:12.5px}.sc-msg{color:var(--muted);font-size:13px}";
  function lang() { return MarketUI.lang() === "tr" ? "tr" : "en"; }
  function w() { return W[lang()]; }
  function esc(s) { return MarketUI.escape(String(s)); }
  function loc() { return lang() === "tr" ? "tr-TR" : "en-US"; }
  function pct(v, d, signed) { // v as a fraction
    if (v == null || !isFinite(v)) return "–";
    var s = signed ? (v > 0.00005 ? "+" : v < -0.00005 ? "−" : "") : "", n = (Math.abs(v) * 100).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d });
    return lang() === "tr" ? s + "%" + n : s + n + "%";
  }
  function day(iso, o) { return new Date(iso + "T00:00:00Z").toLocaleDateString(loc(), Object.assign({ timeZone: "UTC", day: "numeric", month: "short" }, o || {})); }
  function cssVar(n, f) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f; }
  // "2.3 billion $" / "2,3 milyar $", without a sign.
  function money(v) {
    var a = Math.abs(v), tr = lang() === "tr", u = tr ? [[1e9, " milyar"], [1e6, " milyon"]] : [[1e9, " billion"], [1e6, " million"]];
    for (var i = 0; i < u.length; i++) if (a >= u[i][0]) { var x = (a / u[i][0]).toLocaleString(loc(), { maximumFractionDigits: 1 }); return tr ? x + u[i][1] + " $" : "$" + x + u[i][1]; }
    return tr ? a.toLocaleString(loc(), { maximumFractionDigits: 0 }) + " $" : "$" + a.toLocaleString(loc(), { maximumFractionDigits: 0 });
  }
  function signedMoney(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + money(v); }
  // The row n days before the last one (or the latest before that day), and the sum of the last n daily flows.
  function ago(days, n) { var last = days[days.length - 1], want = new Date(Date.parse(last[0] + "T00:00:00Z") - n * DAY * 1000).toISOString().slice(0, 10), best = null; days.forEach(function (r) { if (r[0] <= want) best = r; }); return best; }
  function sum(flows, n) { var f = flows.slice(-n); return f.length ? f.reduce(function (a, r) { return a + r[1]; }, 0) : null; }

  var sc = { state: "loading", days: [], flows: [] }, asked = null;
  function load() {
    return asked || (asked = fetch("/api/stablecoins").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) {
      if (d && Array.isArray(d.days) && d.days.length) sc = { state: "ok", days: d.days, flows: Array.isArray(d.flows) ? d.flows : [] };
      else sc = { state: "none", days: [], flows: [] };
      return sc;
    }));
  }
  function draw(box) {
    var t = w();
    if (sc.state !== "ok") { box.innerHTML = '<p class="sc-msg">' + esc(sc.state === "loading" ? t.loading : t.failed) + "</p>"; return; }
    var days = sc.days, last = days[days.length - 1], up = cssVar("--up", "#3ccf91"), down = cssVar("--down", "#ef6b73"), acc = cssVar("--accent", "#4fd6c3");
    var chg = function (n) { var o = ago(days, n); return o ? last[1] / o[1] - 1 : null; };
    var kpi = function (label, val, sub, cls) { return '<div class="sc-kpi"><small>' + esc(label) + '</small><b class="' + (cls || "") + '">' + esc(val) + "</b>" + (sub ? "<em>" + esc(sub) + "</em>" : "") + "</div>"; };
    var cl = function (v) { return v == null ? "" : v >= 0 ? "up" : "down"; };
    var f7 = sum(sc.flows, 7), f30 = sum(sc.flows, 30);
    var h = '<div class="sc-kpis">' + kpi(t.total, money(last[1])) +
      [[7, t.d7], [30, t.d30], [365, t.d365]].map(function (x) { var v = chg(x[0]), o = ago(days, x[0]); return kpi(x[1], pct(v, 1, true), o ? signedMoney(last[1] - o[1]) : "", cl(v)); }).join("") +
      kpi(t.flow7, f7 == null ? "–" : signedMoney(f7), f30 == null ? "" : t.flow30 + ": " + signedMoney(f30), cl(f7)) + "</div>";
    // Total value line with a hover row.
    var cs = getComputedStyle(box), inner = box.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    var Wd = Math.max(240, inner), H = 220, L = 58, R = 8, T = 10, B = 22, vals = days.map(function (r) { return r[1]; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * 0.08 || hi * 0.01; lo -= pad; hi += pad;
    var X = function (i) { return L + (Wd - L - R) * i / Math.max(1, days.length - 1); }, Y = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
    var g = "";
    for (var k = 0; k <= 4; k++) { var v = lo + (hi - lo) * k / 4; g += '<line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--line)" stroke-dasharray="2 4"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + esc(money(v).replace(lang() === "tr" ? " milyar $" : " billion", lang() === "tr" ? " Mr" : "B")) + "</text>"; }
    var lastM = "", lastX = -99; days.forEach(function (r, i) { var m = r[0].slice(0, 7); if (m !== lastM && r[0].slice(8) <= "03") { lastM = m; if (i > 4 && X(i) - lastX >= 36) { lastX = X(i); g += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(new Date(r[0] + "T00:00:00Z").toLocaleDateString(loc(), { timeZone: "UTC", month: "short" })) + "</text>"; } } });
    g += '<path d="' + days.map(function (r, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(r[1]).toFixed(1); }).join("") + '" fill="none" stroke="' + acc + '" stroke-width="2"/>';
    g += '<line class="hv" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--fg)" stroke-dasharray="3 3" opacity="0"/>';
    h += '<h3 class="sc-h3">' + esc(t.chart) + '</h3><div class="sc-row"></div><svg class="sc-svg sc-line" viewBox="0 0 ' + Wd + " " + H + '" height="' + H + '">' + g + "</svg>";
    // Daily net inflow bars, last 90 days.
    var fl = sc.flows.slice(-90);
    if (fl.length) {
      var FH = 120, fmax = Math.max.apply(null, fl.map(function (r) { return Math.abs(r[1]); })) || 1, bw = (Wd - L - R) / fl.length, mid = 8 + (FH - 26) / 2, fg2 = "";
      var short = function (v) { return money(v).replace(" milyon $", " Mn").replace(" million", "M"); };
      fl.forEach(function (r, i) { var hgt = Math.abs(r[1]) / fmax * (FH - 26) / 2, x = L + i * bw; fg2 += '<rect x="' + (x + bw * 0.15).toFixed(1) + '" y="' + (r[1] >= 0 ? mid - hgt : mid).toFixed(1) + '" width="' + Math.max(1, bw * 0.7).toFixed(1) + '" height="' + Math.max(0.5, hgt).toFixed(1) + '" fill="' + (r[1] >= 0 ? up : down) + '"><title>' + esc(day(r[0], { year: "numeric" }) + " · " + signedMoney(r[1])) + "</title></rect>"; });
      fg2 += '<line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + mid + '" y2="' + mid + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="16" text-anchor="end">+' + esc(short(fmax)) + '</text><text x="' + (L - 6) + '" y="' + (FH - 18) + '" text-anchor="end">−' + esc(short(fmax)) + "</text>";
      fg2 += '<text x="' + L + '" y="' + (FH - 4) + '">' + esc(day(fl[0][0])) + '</text><text x="' + (Wd - R) + '" y="' + (FH - 4) + '" text-anchor="end">' + esc(day(fl[fl.length - 1][0])) + "</text>";
      h += '<h3 class="sc-h3">' + esc(t.flows) + '</h3><svg class="sc-svg" viewBox="0 0 ' + Wd + " " + FH + '" height="' + FH + '">' + fg2 + "</svg>";
    }
    // Coins.
    var o30 = ago(days, 30), coins = Object.keys(last[2]).sort(function (a, b) { return last[2][b] - last[2][a]; });
    h += '<div class="sc-scroll"><table class="sc-table"><thead><tr><th>' + esc(t.coin) + "</th><th>" + esc(t.cap) + "</th><th>" + esc(t.share) + "</th><th>" + esc(t.ch30) + "</th></tr></thead><tbody>" +
      coins.map(function (c) { var v = last[2][c], ov = o30 && o30[2][c], ch = ov ? v / ov - 1 : null;
        return "<tr><td><b>" + esc(NAMES[c] || c.toUpperCase()) + "</b></td><td>" + esc(money(v)) + "</td><td>" + esc(pct(v / last[1], 1)) + '</td><td><span class="' + cl(ch) + '">' + esc(pct(ch, 1, true)) + "</span>" + (ov ? " <small>" + esc(signedMoney(v - ov)) + "</small>" : "") + "</td></tr>"; }).join("") + "</tbody></table></div>";
    box.innerHTML = h;
    var svg = box.querySelector(".sc-line"), row = box.querySelector(".sc-row"), hv = svg.querySelector(".hv");
    function show(i) { var r = days[i]; hv.setAttribute("x1", X(i)); hv.setAttribute("x2", X(i)); hv.setAttribute("opacity", i === days.length - 1 ? 0 : 0.6); row.innerHTML = "<b>" + esc(day(r[0], { year: "numeric" })) + "</b> · " + esc(t.total) + " <b>" + esc(money(r[1])) + "</b>"; }
    svg.addEventListener("mousemove", function (ev) { var rc = svg.getBoundingClientRect(), x = (ev.clientX - rc.left) * Wd / rc.width; show(Math.max(0, Math.min(days.length - 1, Math.round((x - L) / (Wd - L - R) * (days.length - 1))))); });
    svg.addEventListener("mouseleave", function () { show(days.length - 1); });
    show(days.length - 1);
  }
  var style = document.createElement("style"); style.textContent = CSS; document.head.appendChild(style);
  window.MLMStable = { load: load, draw: draw, ago: ago, sum: sum, data: function () { return sc; } };
  window.MLMWidgets = window.MLMWidgets || {};
  window.MLMWidgets.stable = {
    mount: function (el) {
      var dead = false, sub = document.createElement("p"), box = document.createElement("div"), lastW = 0;
      sub.className = "sc-sub"; el.appendChild(sub); el.appendChild(box);
      function paint() {
        if (dead) return;
        var d = sc.days.length ? day(sc.days[sc.days.length - 1][0], { year: "numeric" }) : "…";
        sub.textContent = w().sub.replace("{d}", d); lastW = el.clientWidth; draw(box);
      }
      var obs = new MutationObserver(paint); obs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "data-theme"] });
      var ro = window.ResizeObserver ? new ResizeObserver(function () { if (Math.abs(el.clientWidth - lastW) >= 40) paint(); }) : null;
      if (ro) ro.observe(el);
      paint(); load().then(paint);
      return { update: paint, destroy: function () { dead = true; obs.disconnect(); if (ro) ro.disconnect(); el.textContent = ""; } };
    }
  };
})();
