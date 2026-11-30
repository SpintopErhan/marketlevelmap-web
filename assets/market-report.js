/* Market map report (README "Market map page"): five sections of the market map page drawn in the browser from the
   site's daily candles (data.marketlevelmap.com/candles/<PAIR>/1d/, this year's file and last year's; rows
   [openSec, open, high, low, close, volume, EMA20, EMA50, EMA200]):
   - #ozet     week summary: a few plain sentences from the figures below, last week's changes (/api/closed-changes),
               the ETF flows (/api/etf-flows?asset=ALL) and the next Fed meeting (/api/fed). Descriptions only.
   - #genislik breadth history: the share of crypto assets (PAXG and tokenized stocks left out) whose daily close is
               above their EMA20 / EMA50 / EMA200, day by day over 180 or 365 days.
   - #rotasyon relative strength map: each crypto asset against BTC, x = 30-day change vs BTC, y = 7-day change vs BTC
               ((1 + asset) / (1 + BTC) − 1), with where it stood 7 and 14 days before as a faint tail.
   - #korelasyon how assets move together: Pearson correlation of daily log returns over 30 or 90 days (pairs with a
               tokenized stock use weekdays only, as stocks do not trade at the weekend).
   - #oynaklik volatility: annualised standard deviation of daily log returns over 30 and 90 days (×√365, stocks ×√252)
               and where today's 30-day figure stands among the last year's (percentile).
   All figures use closed daily candles; the date of the last one is shown. Needs MarketUI; uses SectionPng buttons
   through data-png on the sections. */
(function () {
  "use strict";
  var CANDLES = "https://data.marketlevelmap.com/candles/", DAY = 86400;
  var WORDS = {
    en: {
      sumTitle: "Week summary", sumSub: "From the figures on this page · closed daily candles up to {d}",
      sumWeek: "Last week ({r}) BTC closed {b} and ETH {e}; {n} of {m} crypto assets ended the week higher.",
      sumBreadth: "{p} of crypto assets close above their 200-day average; 30 days ago it was {q}.",
      sumRot: "Strongest against BTC over 30 days: {up}. Weakest: {down}.",
      sumVol: "BTC's 30-day volatility is {v}, {lvl} for the last year ({pc}th percentile).",
      sumCorr: "Over 30 days BTC moved with gold (PAXG) at {g} and with the tokenized stocks at {s} on average.",
      sumEtf: "US spot BTC ETFs: {f} net over the last five trading days, {l} on the last one ({d}).",
      sumEtfEth: "ETH ETFs: {f} over five days.",
      sumFed: "Fed: for the {d} meeting the most likely outcome is {r} ({c}) at {p}.",
      sumNote: "Descriptions of what happened, not forecasts or advice.",
      brTitle: "Market breadth over time", brSub: "Share of crypto assets above their daily averages",
      brNote: "Each day: how many of the crypto assets with candles (PAXG and tokenized stocks left out) closed above their 20, 50 and 200-day exponential averages. A rising line means more of the market is going up together; a falling one, fewer.",
      rotTitle: "Relative strength map", rotSub: "Crypto against BTC · 30 days and 7 days",
      rotX: "30 days vs BTC", rotY: "7 days vs BTC", qLead: "Leading", qWeak: "Weakening", qLag: "Lagging", qImp: "Improving",
      rotTail: "Tails", rotNote: "Right of the centre: better than BTC over 30 days; above it: better over the last 7 days. Leading = both; weakening = ahead over the month but behind this week; lagging = behind on both; improving = behind over the month but ahead this week. “Tails” draws where each asset stood 7 and 14 days earlier. It describes the past; it does not say what comes next.",
      coTitle: "How assets move together", coSub: "Correlation of daily returns",
      coNote: "1 = moved the same way every day, 0 = no relation, −1 = opposite ways. Daily log returns over the chosen window; pairs with a tokenized stock use weekdays only. Fewer than 60% of the days → not shown.",
      voTitle: "Volatility", voSub: "How much prices swing · annualised",
      voAsset: "Asset", vo30: "30 days", vo90: "90 days", voRank: "30 days against the last year",
      voLow: "low", voMid: "normal", voHigh: "high",
      voNote: "Standard deviation of daily log returns, annualised (×√365; tokenized stocks: weekdays, ×√252). The bar shows where today's 30-day figure stands among the last year's daily 30-day figures: left = calmest, right = most volatile.",
      d: "{n} days", loading: "Loading candles…", none: "Not enough candle data.", gold: "Gold", stocks: "Tokenized stocks", crypto: "Crypto",
      last: "Last close {d}"
    },
    tr: {
      sumTitle: "Haftanın özeti", sumSub: "Bu sayfadaki verilerden · {d} tarihine kadar kapanmış günlük mumlar",
      sumWeek: "Geçen hafta ({r}) BTC {b}, ETH {e} ile kapattı; {m} kripto varlığın {n}'i haftayı artıda bitirdi.",
      sumBreadth: "Kripto varlıkların {p}'i 200 günlük ortalamasının üstünde kapanıyor; 30 gün önce bu oran {q} idi.",
      sumRot: "Son 30 günde BTC'ye göre en güçlüler: {up}. En zayıflar: {down}.",
      sumVol: "BTC'nin 30 günlük oynaklığı {v}; bu, son bir yıla göre {lvl} ({pc}. yüzdelik dilim).",
      sumCorr: "Son 30 günde BTC altınla (PAXG) {g}, tokenize hisselerle ortalama {s} korelasyonla hareket etti.",
      sumEtf: "ABD spot BTC ETF'leri: son beş işlem gününde net {f}, son günde {l} ({d}).",
      sumEtfEth: "ETH ETF'leri: beş günde {f}.",
      sumFed: "Fed: {d} toplantısı için en olası sonuç {r} ({c}), olasılık {p}.",
      sumNote: "Olanların tarifidir; tahmin ya da tavsiye değildir.",
      brTitle: "Zaman içinde piyasa genişliği", brSub: "Günlük ortalamalarının üstündeki kripto varlıkların payı",
      brNote: "Her gün, mum dosyası olan kripto varlıklardan (PAXG ve tokenize hisseler hariç) kaçının 20, 50 ve 200 günlük üssel ortalamasının üstünde kapandığı. Yükselen çizgi piyasanın daha büyük kısmının birlikte yükseldiğini, düşen çizgi daha azının yükseldiğini gösterir.",
      rotTitle: "Göreli güç haritası", rotSub: "Kripto varlıklar BTC'ye göre · 30 gün ve 7 gün",
      rotX: "30 günde BTC'ye göre", rotY: "7 günde BTC'ye göre", qLead: "Önde", qWeak: "Zayıflıyor", qLag: "Geride", qImp: "Toparlanıyor",
      rotTail: "Kuyruklar", rotNote: "Merkezin sağı: son 30 günde BTC'den iyi; üstü: son 7 günde BTC'den iyi. Önde = ikisi de; zayıflıyor = ayda önde ama bu hafta geride; geride = ikisinde de geride; toparlanıyor = ayda geride ama bu hafta önde. «Kuyruklar» her varlığın 7 ve 14 gün önceki yerini çizer. Geçmişi tarif eder; sonrası için bir şey söylemez.",
      coTitle: "Birlikte hareket", coSub: "Günlük getirilerin korelasyonu",
      coNote: "1 = her gün aynı yönde hareket etmiş, 0 = ilişki yok, −1 = ters yönde. Seçilen dönemin günlük logaritmik getirileri; tokenize hisseli çiftlerde yalnız hafta içi günler. Günlerin %60'ından azı varsa gösterilmez.",
      voTitle: "Oynaklık", voSub: "Fiyatların ne kadar dalgalandığı · yıllık",
      voAsset: "Varlık", vo30: "30 gün", vo90: "90 gün", voRank: "30 gün, son bir yıla göre",
      voLow: "düşük", voMid: "olağan", voHigh: "yüksek",
      voNote: "Günlük logaritmik getirilerin standart sapması, yıllığa çevrilmiş (×√365; tokenize hisseler: hafta içi, ×√252). Çubuk, bugünkü 30 günlük değerin son bir yılın günlük 30 günlük değerleri arasındaki yerini gösterir: sol = en sakin, sağ = en oynak.",
      d: "{n} gün", loading: "Mumlar yükleniyor…", none: "Yeterli mum verisi yok.", gold: "Altın", stocks: "Tokenize hisseler", crypto: "Kripto",
      last: "Son kapanış {d}"
    }
  };
  var CSS = ".mr-box{padding:18px 20px;border:1px solid var(--line);border-radius:16px;background:var(--panel)}" +
    ".mr-sum p{margin:0 0 8px;line-height:1.6;font-size:15px}.mr-sum p:last-child{margin:0}.mr-sum .mr-fine{color:var(--muted);font-size:12.5px;margin-top:10px}" +
    ".mr-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.mr-seg{display:inline-flex;padding:2px;border:1px solid var(--line);border-radius:9px}.mr-seg button{padding:4px 10px;border:0;border-radius:7px;background:none;color:var(--muted);font:600 12px Inter,system-ui,sans-serif;cursor:pointer}.mr-seg button[aria-pressed=true]{background:var(--raise,rgba(127,127,127,.15));color:var(--fg)}" +
    ".mr-row{min-height:20px;margin:0 0 6px;color:var(--muted);font-size:12.5px;font-variant-numeric:tabular-nums}.mr-row b{color:var(--fg);font-weight:600}.mr-row i{display:inline-block;width:10px;height:3px;margin:0 5px 2px 10px;border-radius:2px;vertical-align:middle}" +
    ".mr-svg{display:block;width:100%;overflow:visible}.mr-svg text{font:11px Inter,system-ui,sans-serif;fill:var(--muted)}.mr-svg .lab{fill:var(--fg);font-weight:600}.mr-svg .q{font-weight:700;font-size:12px;opacity:.55}" +
    ".mr-note{margin:10px 0 0;color:var(--muted);font-size:12.5px;line-height:1.5}" +
    ".mr-scroll{overflow-x:auto}.mr-corr{border-collapse:collapse;font-size:11.5px;font-variant-numeric:tabular-nums}.mr-corr th,.mr-corr td{padding:0;text-align:center}.mr-corr th{color:var(--muted);font-weight:600;padding:4px 3px}.mr-corr tbody th{text-align:right;padding-right:8px;white-space:nowrap}.mr-corr td{width:44px;height:30px;min-width:40px;border:1px solid var(--panel)}.mr-corr td.self{color:var(--muted)}" +
    ".mr-corr thead th{writing-mode:vertical-rl;transform:rotate(180deg);height:56px;vertical-align:bottom}.mr-corr .grp th{border-top:2px solid var(--line)}" +
    ".mr-vol{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.mr-vol th{color:var(--muted);font-weight:600;text-align:right;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}.mr-vol th:first-child,.mr-vol td:first-child{text-align:left}.mr-vol td{padding:6px 8px;text-align:right;border-bottom:1px solid color-mix(in srgb,var(--line) 60%,transparent)}.mr-vol small{color:var(--muted)}.mr-vol tr.gh td{padding:14px 8px 6px;color:var(--muted);font-size:11.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;text-align:left;border-bottom:1px solid var(--line)}" +
    ".mr-pc{display:flex;align-items:center;gap:8px;justify-content:flex-end}.mr-pc span{position:relative;width:120px;height:6px;border-radius:3px;background:linear-gradient(90deg,color-mix(in srgb,var(--up) 45%,transparent),color-mix(in srgb,var(--muted) 30%,transparent),color-mix(in srgb,var(--down) 55%,transparent))}.mr-pc span i{position:absolute;top:-4px;width:3px;height:14px;margin-left:-1px;border-radius:2px;background:var(--fg)}.mr-pc em{font-style:normal;min-width:52px;text-align:left;color:var(--muted);font-size:12px}" +
    "@media(max-width:640px){.mr-box{padding:14px}.mr-pc span{width:70px}.mr-vol .h90{display:none}}";

  function lang() { return document.documentElement.lang === "tr" ? "tr" : "en"; }
  function w() { return WORDS[lang()]; }
  function fill(s, o) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return o[k] != null ? o[k] : ""; }); }
  function esc(s) { return MarketUI.escape(String(s)); }
  function loc() { return lang() === "tr" ? "tr-TR" : "en-US"; }
  function nf(v, d) { return v.toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pct(v, d, signed) { // v as a fraction
    if (v == null || !isFinite(v)) return "–";
    var s = signed ? (v > 0.00005 ? "+" : v < -0.00005 ? "−" : "") : "", n = nf(Math.abs(v) * 100, d == null ? 1 : d);
    return lang() === "tr" ? s + "%" + n : s + n + "%";
  }
  function corrText(r) { return r == null ? "–" : (r < 0 ? "−" : "") + nf(Math.abs(r), 2); }
  function day(t, o) { return new Date(t * 1000).toLocaleDateString(loc(), Object.assign({ timeZone: "UTC", day: "numeric", month: "short" }, o || {})); }
  function cssVar(n, f) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f; }
  function base(s) { return MarketUI.baseOf(s); }

  // ─── Data ────────────────────────────────────────────────────────────────
  var S = { state: "loading", series: {}, crypto: [], stocks: [], gold: null, last: 0 };
  function getJson(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function load() {
    return getJson(CANDLES + "index.json").then(function (ix) {
      var pairs = (ix && ix.pairs) || {}, list = Object.keys(pairs).filter(function (p) { return /^[A-Z0-9]{2,20}$/.test(p) && pairs[p]["1d"]; });
      return Promise.all(list.map(function (p) {
        var tf = pairs[p]["1d"], b = CANDLES + encodeURIComponent(p) + "/1d/", prev = String(Number(tf.latest) - 1);
        var files = [getJson(b + "latest.json")];
        if ((tf.archives || []).indexOf(prev) > -1) files.push(getJson(b + prev + ".json"));
        return Promise.all(files).then(function (fs) {
          var m = new Map();
          fs.forEach(function (f) { ((f && f.candles) || []).forEach(function (r) { if (Array.isArray(r) && Number(r[4]) > 0) m.set(Number(r[0]), { c: Number(r[4]), e20: Number(r[6]) || 0, e50: Number(r[7]) || 0, e200: Number(r[8]) || 0 }); }); });
          var days = Array.from(m.keys()).sort(function (a, c) { return a - c; });
          if (days.length > 30) S.series[p] = { m: m, days: days };
        });
      }));
    }).then(function () {
      var syms = Object.keys(S.series).sort(MarketUI.byPopularity);
      S.crypto = syms.filter(function (s) { return !MarketUI.isTokenized(s) && s !== "PAXGUSDT"; });
      S.stocks = syms.filter(MarketUI.isTokenized);
      S.gold = S.series.PAXGUSDT ? "PAXGUSDT" : null;
      var b = S.series.BTCUSDT; S.last = b ? b.days[b.days.length - 1] : 0;
      S.state = S.last ? "ok" : "none";
    }).catch(function () { S.state = "none"; });
  }
  // The close on day t, or (stocks, gaps) the last one within 4 days before.
  function closeOn(s, t) { var x = S.series[s]; if (!x) return null; for (var i = 0; i <= 4; i++) { var r = x.m.get(t - i * DAY); if (r) return r.c; } return null; }
  function change(s, t, n) { var a = closeOn(s, t), b = closeOn(s, t - n * DAY); return a && b ? a / b - 1 : null; }
  function vsBtc(s, t, n) { var a = change(s, t, n), b = change("BTCUSDT", t, n); return a == null || b == null ? null : (1 + a) / (1 + b) - 1; }
  function isWeekend(t) { var d = new Date(t * 1000).getUTCDay(); return d === 0 || d === 6; }
  // Daily log returns on days [from, to] (only days both closes exist); weekdays only when asked.
  function returns(s, from, to, weekdays) {
    var x = S.series[s], out = new Map(); if (!x) return out;
    for (var t = from; t <= to; t += DAY) { if (weekdays && isWeekend(t)) continue; var a = x.m.get(t), b = x.m.get(t - DAY); if (a && b) out.set(t, Math.log(a.c / b.c)); }
    return out;
  }
  function corr(a, b, need) {
    var xs = [], ys = []; a.forEach(function (v, t) { if (b.has(t)) { xs.push(v); ys.push(b.get(t)); } });
    if (xs.length < need) return null;
    var n = xs.length, mx = 0, my = 0, i; for (i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; } mx /= n; my /= n;
    var sxy = 0, sx = 0, sy = 0; for (i = 0; i < n; i++) { var dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sx += dx * dx; sy += dy * dy; }
    return sx > 0 && sy > 0 ? sxy / Math.sqrt(sx * sy) : null;
  }
  function stdev(arr) { var n = arr.length; if (n < 2) return null; var m = 0; arr.forEach(function (v) { m += v; }); m /= n; var s = 0; arr.forEach(function (v) { s += (v - m) * (v - m); }); return Math.sqrt(s / (n - 1)); }
  // Annualised volatility over the n days ending at t.
  function vol(s, t, n) {
    var st = MarketUI.isTokenized(s), r = returns(s, t - (n - 1) * DAY, t, st), v = Array.from(r.values());
    if (v.length < (st ? n * 5 / 7 : n) * 0.8) return null;
    var sd = stdev(v); return sd == null ? null : sd * Math.sqrt(st ? 252 : 365);
  }

  // ─── Breadth history ────────────────────────────────────────────────────
  function breadthAt(t) {
    var n = 0, a = { e20: 0, e50: 0, e200: 0 }, k = { e20: 0, e50: 0, e200: 0 };
    S.crypto.forEach(function (s) { var r = S.series[s].m.get(t); if (!r) return; n++; ["e20", "e50", "e200"].forEach(function (e) { if (r[e] > 0) { k[e]++; if (r.c > r[e]) a[e]++; } }); });
    var min = S.crypto.length * 0.6, out = {};
    ["e20", "e50", "e200"].forEach(function (e) { out[e] = k[e] >= min ? a[e] / k[e] : null; });
    return out;
  }
  var brDays = 180;
  function drawBreadth(box) {
    var t = w(), Wd = Math.max(300, box.clientWidth), H = 230, L = 34, R = 8, T = 8, B = 22, pts = [];
    for (var d = S.last - (brDays - 1) * DAY; d <= S.last; d += DAY) pts.push({ t: d, v: breadthAt(d) });
    var cols = { e20: cssVar("--muted", "#9aaab5"), e50: cssVar("--accent", "#3ccf91"), e200: cssVar("--cz", "#f0b45a") };
    var X = function (i) { return L + (Wd - L - R) * i / (pts.length - 1); }, Y = function (v) { return T + (H - T - B) * (1 - v); };
    var g = "";
    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { g += '<line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--line)" stroke-width="1"' + (v === 0.5 ? "" : ' stroke-dasharray="2 4"') + '/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + esc(pct(v, 0)) + "</text>"; });
    var lastM = -1;
    pts.forEach(function (p, i) { var dt = new Date(p.t * 1000), m = dt.getUTCMonth(); if (dt.getUTCDate() === 1 || (i === 0 && false)) { if (m !== lastM) { lastM = m; g += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(dt.toLocaleDateString(loc(), { timeZone: "UTC", month: "short" })) + "</text>"; } } });
    ["e20", "e50", "e200"].forEach(function (e) {
      var dpath = "", on = false;
      pts.forEach(function (p, i) { var v = p.v[e]; if (v == null) { on = false; return; } dpath += (on ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); on = true; });
      g += '<path d="' + dpath + '" fill="none" stroke="' + cols[e] + '" stroke-width="' + (e === "e200" ? 2.2 : 1.6) + '" stroke-linejoin="round"/>';
    });
    g += '<line class="hv" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--fg)" stroke-dasharray="3 3" opacity="0"/>';
    box.innerHTML = '<div class="mr-row"></div><svg class="mr-svg" viewBox="0 0 ' + Wd + " " + H + '" height="' + H + '">' + g + "</svg>";
    var row = box.firstChild, svg = box.lastChild, hv = svg.querySelector(".hv");
    function show(i) {
      var p = pts[i]; hv.setAttribute("x1", X(i)); hv.setAttribute("x2", X(i)); hv.setAttribute("opacity", i === pts.length - 1 ? 0 : 0.6);
      row.innerHTML = "<b>" + esc(day(p.t, { year: "numeric" })) + "</b>" + ["e20", "e50", "e200"].map(function (e) { return '<i style="background:' + cols[e] + '"></i>EMA' + e.slice(1) + " <b>" + esc(pct(p.v[e], 0)) + "</b>"; }).join("");
    }
    svg.addEventListener("mousemove", function (ev) { var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * Wd / r.width, i = Math.round((x - L) / (Wd - L - R) * (pts.length - 1)); show(Math.max(0, Math.min(pts.length - 1, i))); });
    svg.addEventListener("mouseleave", function () { show(pts.length - 1); });
    show(pts.length - 1);
  }

  // ─── Relative strength map ──────────────────────────────────────────────
  function rotPoint(s, t) { var x = vsBtc(s, t, 30), y = vsBtc(s, t, 7); return x == null || y == null ? null : { x: x, y: y }; }
  function rotation() {
    return S.crypto.filter(function (s) { return s !== "BTCUSDT"; }).map(function (s) {
      var p = rotPoint(s, S.last); if (!p) return null;
      return { s: s, p: p, tail: [rotPoint(s, S.last - 14 * DAY), rotPoint(s, S.last - 7 * DAY)].filter(Boolean) };
    }).filter(Boolean);
  }
  var rotTails = false;
  function quadrant(p) { return p.x >= 0 ? (p.y >= 0 ? "lead" : "weak") : (p.y >= 0 ? "imp" : "lag"); }
  function drawRotation(box) {
    var t = w(), list = rotation(); if (!list.length) { box.textContent = t.none; return; }
    var Wd = Math.max(300, box.clientWidth), H = Math.min(460, Math.max(320, Wd * 0.55)), L = 46, R = 14, T = 14, B = 30;
    var mx = 0.05, my = 0.03;
    list.forEach(function (a) { [a.p].concat(a.tail).forEach(function (p) { mx = Math.max(mx, Math.abs(p.x)); my = Math.max(my, Math.abs(p.y)); }); });
    mx *= 1.12; my *= 1.15;
    var X = function (v) { return L + (Wd - L - R) * (v + mx) / (2 * mx); }, Y = function (v) { return T + (H - T - B) * (1 - (v + my) / (2 * my)); };
    var up = cssVar("--up", "#3ccf91"), down = cssVar("--down", "#ef6b73"), cz = cssVar("--cz", "#f0b45a"), acc = cssVar("--accent", "#3ccf91");
    var qc = { lead: up, weak: cz, lag: down, imp: "#5b9cf0" }, g = "";
    g += '<rect x="' + X(0) + '" y="' + T + '" width="' + (X(mx) - X(0)) + '" height="' + (Y(0) - T) + '" fill="' + up + '" opacity=".06"/>';
    g += '<rect x="' + L + '" y="' + Y(0) + '" width="' + (X(0) - L) + '" height="' + (Y(-my) - Y(0)) + '" fill="' + down + '" opacity=".06"/>';
    g += '<line x1="' + X(0) + '" x2="' + X(0) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--line)" stroke-width="1.5"/><line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="var(--line)" stroke-width="1.5"/>';
    g += '<text class="q" x="' + (Wd - R - 6) + '" y="' + (T + 16) + '" text-anchor="end" fill="' + up + '" style="fill:' + up + '">' + esc(t.qLead) + "</text>";
    g += '<text class="q" x="' + (Wd - R - 6) + '" y="' + (H - B - 8) + '" text-anchor="end" style="fill:' + cz + '">' + esc(t.qWeak) + "</text>";
    g += '<text class="q" x="' + (L + 6) + '" y="' + (H - B - 8) + '" style="fill:' + down + '">' + esc(t.qLag) + "</text>";
    g += '<text class="q" x="' + (L + 6) + '" y="' + (T + 16) + '" style="fill:#5b9cf0">' + esc(t.qImp) + "</text>";
    // Axis ticks.
    [-mx * 0.8, -mx * 0.4, mx * 0.4, mx * 0.8].forEach(function (v) { g += '<text x="' + X(v) + '" y="' + (H - B + 14) + '" text-anchor="middle">' + esc(pct(v, 0, true)) + "</text>"; });
    [-my * 0.8, -my * 0.4, my * 0.4, my * 0.8].forEach(function (v) { g += '<text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + esc(pct(v, 0, true)) + "</text>"; });
    g += '<text x="' + (Wd - R) + '" y="' + (H - 4) + '" text-anchor="end">' + esc(t.rotX) + " →</text>";
    g += '<text x="' + (L - 40) + '" y="' + (T - 2) + '">↑ ' + esc(t.rotY) + "</text>";
    if (rotTails) list.forEach(function (a) {
      var c = qc[quadrant(a.p)], path = a.tail.concat([a.p]).map(function (p, i) { return (i ? "L" : "M") + X(p.x).toFixed(1) + " " + Y(p.y).toFixed(1); }).join("");
      if (a.tail.length) g += '<path d="' + path + '" fill="none" stroke="' + c + '" stroke-width="1.4" opacity=".35"/>';
      a.tail.forEach(function (p) { g += '<circle cx="' + X(p.x) + '" cy="' + Y(p.y) + '" r="2.2" fill="' + c + '" opacity=".35"/>'; });
    });
    // Labels: right of the dot, else left, above or below, the first place that overlaps no other label or dot; when
    // none is free the label is left out (the dot keeps its tooltip).
    var boxes = list.map(function (a) { var cx = X(a.p.x), cy = Y(a.p.y); return [cx - 6, cy - 6, cx + 6, cy + 6]; });
    function free(r) { return r[0] >= L && r[2] <= Wd - R && r[1] >= T && r[3] <= H - B && !boxes.some(function (b) { return r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]; }); }
    list.forEach(function (a) {
      var c = qc[quadrant(a.p)], cx = X(a.p.x), cy = Y(a.p.y), name = base(a.s), lw = name.length * 6.6 + 2, lab = "";
      var tries = [[cx + 8, cy - 7, "start"], [cx - 8 - lw, cy - 7, "end"], [cx - lw / 2, cy - 22, "middle"], [cx - lw / 2, cy + 8, "middle"]];
      for (var i = 0; i < tries.length; i++) {
        var r = [tries[i][0], tries[i][1], tries[i][0] + lw, tries[i][1] + 14];
        if (free(r)) { boxes.push(r); var tx = tries[i][2] === "start" ? r[0] : tries[i][2] === "end" ? r[2] : r[0] + lw / 2; lab = '<text class="lab" x="' + tx + '" y="' + (r[1] + 11) + '" text-anchor="' + tries[i][2] + '">' + esc(name) + "</text>"; break; }
      }
      g += '<g><title>' + esc(name + " · " + t.rotX + " " + pct(a.p.x, 1, true) + " · " + t.rotY + " " + pct(a.p.y, 1, true)) + '</title><circle cx="' + cx + '" cy="' + cy + '" r="5.5" fill="' + c + '" stroke="var(--panel)" stroke-width="1.5"/>' + lab + "</g>";
    });
    box.innerHTML = '<svg class="mr-svg" viewBox="0 0 ' + Wd + " " + H + '" height="' + H + '">' + g + "</svg>";
  }

  // ─── Correlation ────────────────────────────────────────────────────────
  var coDays = 30;
  function corrSet() { return { crypto: S.crypto.slice(0, 12), gold: S.gold ? [S.gold] : [], stocks: S.stocks.slice(0, 6) }; }
  function pairCorr(a, b, n) {
    var st = MarketUI.isTokenized(a) || MarketUI.isTokenized(b), from = S.last - (n - 1) * DAY;
    return corr(returns(a, from, S.last, st), returns(b, from, S.last, st), Math.ceil((st ? n * 5 / 7 : n) * 0.6));
  }
  function drawCorr(box) {
    var t = w(), set = corrSet(), syms = set.crypto.concat(set.gold, set.stocks), acc = cssVar("--accent", "#3ccf91"), down = cssVar("--down", "#ef6b73");
    if (syms.length < 3) { box.textContent = t.none; return; }
    var firstOf = {}; if (set.gold.length) firstOf[set.gold[0]] = 1; if (set.stocks.length) firstOf[set.stocks[0]] = 1;
    var h = '<table class="mr-corr"><thead><tr><th></th>' + syms.map(function (s) { return "<th>" + esc(base(s)) + "</th>"; }).join("") + "</tr></thead><tbody>";
    syms.forEach(function (a) {
      h += "<tr" + (firstOf[a] ? ' class="grp"' : "") + "><th>" + esc(base(a)) + "</th>";
      syms.forEach(function (b) {
        if (a === b) { h += '<td class="self">—</td>'; return; }
        var r = pairCorr(a, b, coDays), bgc = r == null ? "" : "background:color-mix(in srgb," + (r >= 0 ? acc : down) + " " + Math.round(Math.abs(r) * 70) + "%,transparent)";
        h += '<td style="' + bgc + '" title="' + esc(base(a) + " · " + base(b) + " · " + corrText(r)) + '">' + esc(corrText(r)) + "</td>";
      });
      h += "</tr>";
    });
    box.innerHTML = '<div class="mr-scroll">' + h + "</tbody></table></div>";
  }

  // ─── Volatility ─────────────────────────────────────────────────────────
  function volRank(s) {
    var now = vol(s, S.last, 30); if (now == null) return null;
    var hist = [];
    for (var d = S.last - 365 * DAY; d < S.last; d += DAY) { var v = vol(s, d, 30); if (v != null) hist.push(v); }
    if (hist.length < 120) return { now: now, pc: null };
    var below = hist.filter(function (v) { return v < now; }).length;
    return { now: now, pc: below / hist.length };
  }
  var volCache = null;
  function volRows() {
    if (volCache && volCache.last === S.last) return volCache.rows;
    var rows = S.crypto.concat(S.gold ? [S.gold] : [], S.stocks).map(function (s) { var r = volRank(s); return r ? { s: s, v30: r.now, v90: vol(s, S.last, 90), pc: r.pc } : null; }).filter(Boolean);
    var grp = function (s) { return s === S.gold ? 1 : MarketUI.isTokenized(s) ? 2 : 0; };
    rows.sort(function (a, b) { return grp(a.s) - grp(b.s) || b.v30 - a.v30; });
    volCache = { last: S.last, rows: rows };
    return rows;
  }
  function level(pc) { var t = w(); return pc == null ? "" : pc < 0.25 ? t.voLow : pc > 0.75 ? t.voHigh : t.voMid; }
  function drawVol(box) {
    var t = w(), rows = volRows(); if (!rows.length) { box.textContent = t.none; return; }
    box.innerHTML = '<div class="mr-scroll"><table class="mr-vol"><thead><tr><th>' + esc(t.voAsset) + "</th><th>" + esc(t.vo30) + '</th><th class="h90">' + esc(t.vo90) + "</th><th>" + esc(t.voRank) + "</th></tr></thead><tbody>" +
      rows.map(function (r, i) {
        var cat = r.s === S.gold ? t.gold : MarketUI.isTokenized(r.s) ? t.stocks : t.crypto, prev = i ? rows[i - 1].s : null;
        var prevCat = prev == null ? null : prev === S.gold ? t.gold : MarketUI.isTokenized(prev) ? t.stocks : t.crypto;
        return (cat !== prevCat ? '<tr class="gh"><td colspan="4">' + esc(cat) + "</td></tr>" : "") + "<tr><td><b>" + esc(base(r.s)) + "</b></td><td>" + esc(pct(r.v30, 0)) + '</td><td class="h90">' + esc(pct(r.v90, 0)) + "</td><td>" +
          (r.pc == null ? "–" : '<div class="mr-pc"><span><i style="left:' + (r.pc * 100).toFixed(1) + '%"></i></span><em>' + esc(level(r.pc)) + "</em></div>") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  // ─── Week summary ───────────────────────────────────────────────────────
  var extra = { closed: null, etf: null, fed: null };
  function usd(v) {
    if (v == null || !isFinite(v)) return "–"; var a = Math.abs(v), tr = lang() === "tr", u = tr ? [[1e9, " Mr"], [1e6, " Mn"], [1e3, " B"]] : [[1e9, "B"], [1e6, "M"], [1e3, "K"]], s = v > 0 ? "+" : v < 0 ? "−" : "", txt = null;
    for (var i = 0; i < u.length; i++) if (a >= u[i][0]) { txt = (a / u[i][0]).toLocaleString(loc(), { maximumFractionDigits: a / u[i][0] >= 100 ? 0 : 1 }) + u[i][1]; break; }
    if (txt == null) txt = a.toLocaleString(loc(), { maximumFractionDigits: 0 });
    return tr ? s + txt + " $" : s + "$" + txt;
  }
  function sentences() {
    var t = w(), out = [];
    var c = extra.closed;
    if (c && c.assets && c.periods && c.assets.BTCUSDT && c.assets.BTCUSDT.week != null) {
      var cr = Object.keys(c.assets).filter(function (s) { return !MarketUI.isTokenized(s) && s !== "PAXGUSDT" && c.assets[s].week != null; });
      var p = c.periods.week, from = Date.parse(p.from) / 1000, to = Date.parse(p.to) / 1000 - DAY;
      var eth = c.assets.ETHUSDT && c.assets.ETHUSDT.week;
      out.push(fill(t.sumWeek, { r: day(from) + " – " + day(to), b: pct(c.assets.BTCUSDT.week / 100, 1, true), e: pct(eth == null ? null : eth / 100, 1, true), n: cr.filter(function (s) { return c.assets[s].week > 0; }).length, m: cr.length }));
    }
    if (S.state === "ok") {
      var bNow = breadthAt(S.last).e200, bOld = breadthAt(S.last - 30 * DAY).e200;
      if (bNow != null && bOld != null) out.push(fill(t.sumBreadth, { p: pct(bNow, 0), q: pct(bOld, 0) }));
      var rot = S.crypto.filter(function (s) { return s !== "BTCUSDT"; }).map(function (s) { return { s: s, v: vsBtc(s, S.last, 30) }; }).filter(function (a) { return a.v != null; }).sort(function (a, b) { return b.v - a.v; });
      if (rot.length >= 6) {
        var f = function (a) { return base(a.s) + " (" + pct(a.v, 1, true) + ")"; };
        out.push(fill(t.sumRot, { up: rot.slice(0, 3).map(f).join(", "), down: rot.slice(-3).reverse().map(f).join(", ") }));
      }
      var vr = volRows().filter(function (r) { return r.s === "BTCUSDT"; })[0];
      if (vr && vr.pc != null) out.push(fill(t.sumVol, { v: pct(vr.v30, 0), lvl: level(vr.pc), pc: Math.round(vr.pc * 100) }));
      var g = S.gold ? pairCorr("BTCUSDT", S.gold, 30) : null, sc = S.stocks.map(function (s) { return pairCorr("BTCUSDT", s, 30); }).filter(function (r) { return r != null; });
      if (g != null && sc.length) out.push(fill(t.sumCorr, { g: corrText(g), s: corrText(sc.reduce(function (a, b) { return a + b; }, 0) / sc.length) }));
    }
    var e = extra.etf;
    if (e && Array.isArray(e.assets)) {
      var by = {}; e.assets.forEach(function (a) { by[a.asset] = (a.days || []).slice().sort(function (x, y) { return x.date < y.date ? -1 : 1; }); });
      var five = function (k) { var d = (by[k] || []).slice(-5); return d.length ? d.reduce(function (s, x) { return s + (x.netInflow || 0); }, 0) : null; };
      var bd = by.BTC || [];
      if (bd.length) {
        var lastD = bd[bd.length - 1], s1 = fill(t.sumEtf, { f: usd(five("BTC")), l: usd(lastD.netInflow), d: day(Date.parse(lastD.date + "T00:00:00Z") / 1000) });
        if (by.ETH && by.ETH.length) s1 += " " + fill(t.sumEtfEth, { f: usd(five("ETH")) });
        out.push(s1);
      }
    }
    var fd = extra.fed;
    if (fd && Array.isArray(fd.meetings) && fd.meetings.length && Array.isArray(fd.target) && fd.target.length) {
      var m = fd.meetings[0], cur = fd.target[fd.target.length - 1], k = 0;
      m.probs.forEach(function (p, i) { if (p > m.probs[k]) k = i; });
      var lo = cur.lower + 0.25 * k, rng = lang() === "tr" ? "%" + nf(lo, 2) + "–" + nf(lo + 0.25, 2) : nf(lo, 2) + "–" + nf(lo + 0.25, 2) + "%";
      var chg = k ? "+" + k * 25 + " bp" : (lang() === "tr" ? "değişiklik yok" : "no change");
      out.push(fill(t.sumFed, { d: day(Date.parse(m.date + "T00:00:00Z") / 1000), r: rng, c: chg, p: pct(m.probs[k] / 100, 1) }));
    }
    return out;
  }

  // ─── Sections ───────────────────────────────────────────────────────────
  var SECS = [
    { id: "ozet", png: "week-summary", title: "sumTitle", sub: "sumSub", draw: function (b) { var s = sentences(); b.className = "mr-box mr-sum"; b.innerHTML = s.map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") + '<p class="mr-fine">' + esc(w().sumNote) + "</p>"; } },
    { id: "genislik", png: "breadth-history", title: "brTitle", sub: "brSub", note: "brNote", tools: function () { return seg("br", [180, 365], brDays); }, draw: drawBreadth },
    { id: "rotasyon", png: "relative-strength", title: "rotTitle", sub: "rotSub", note: "rotNote", tools: function () { return '<div class="mr-seg" data-seg="tail"><button type="button" data-v="1" aria-pressed="' + rotTails + '">' + esc(w().rotTail) + "</button></div>"; }, draw: drawRotation },
    { id: "korelasyon", png: "correlation", title: "coTitle", sub: "coSub", note: "coNote", tools: function () { return seg("co", [30, 90], coDays); }, draw: drawCorr },
    { id: "oynaklik", png: "volatility", title: "voTitle", sub: "voSub", note: "voNote", draw: drawVol }
  ];
  function seg(k, vals, cur) { return '<div class="mr-seg" data-seg="' + k + '">' + vals.map(function (v) { return '<button type="button" data-v="' + v + '" aria-pressed="' + (v === cur) + '">' + esc(fill(w().d, { n: v })) + "</button>"; }).join("") + "</div>"; }
  function render(only) {
    var t = w();
    SECS.forEach(function (c) {
      if (only && only !== c.id) return;
      var sec = document.getElementById(c.id); if (!sec) return;
      var sub = fill(t[c.sub], { d: S.last ? day(S.last, { year: "numeric" }) : "…" });
      if (c.id !== "ozet" && S.last) sub += " · " + fill(t.last, { d: day(S.last, { year: "numeric" }) });
      sec.innerHTML = '<div class="page-head"><div><h2 class="mm-h2">' + esc(t[c.title]) + '</h2><p class="meta">' + esc(sub) + '</p></div><div class="mr-tools">' + (c.tools && S.state === "ok" ? c.tools() : "") + "</div></div>" +
        '<div class="mr-box"></div>' + (c.note ? '<p class="mr-note">' + esc(t[c.note]) + "</p>" : "");
      var box = sec.querySelector(".mr-box");
      sec.hidden = false;
      if (c.id !== "ozet" && S.state !== "ok") { box.textContent = S.state === "loading" ? t.loading : t.none; return; }
      try { c.draw(box); } catch (e) { box.textContent = t.none; }
    });
  }
  function start() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    document.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".mr-seg button"); if (!b) return;
      var k = b.parentNode.dataset.seg, v = +b.dataset.v;
      if (k === "tail") { rotTails = !rotTails; render("rotasyon"); } else if (k === "br") { brDays = v; render("genislik"); } else if (k === "co") { coDays = v; render("korelasyon"); }
    });
    render();
    load().then(function () { render(); });
    getJson("/api/closed-changes?part=0&v=3").then(function (a) {
      // BTC and ETH sit in different parts; the summary needs all three for the "n of m" count.
      return Promise.all([getJson("/api/closed-changes?part=1&v=3"), getJson("/api/closed-changes?part=2&v=3")]).then(function (more) {
        var all = a && a.assets ? a : { assets: {}, periods: (more[0] || more[1] || {}).periods };
        more.forEach(function (m) { if (m && m.assets) Object.keys(m.assets).forEach(function (k) { all.assets[k] = m.assets[k]; }); });
        extra.closed = all; render("ozet");
      });
    });
    getJson("/api/etf-flows?asset=ALL").then(function (d) { extra.etf = d; render("ozet"); });
    getJson("/api/fed").then(function (d) { extra.fed = d; render("ozet"); });
    new MutationObserver(function () { render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "data-theme"] });
    var rt = null, lastW = window.innerWidth;
    window.addEventListener("resize", function () { if (Math.abs(window.innerWidth - lastW) < 40) return; lastW = window.innerWidth; clearTimeout(rt); rt = setTimeout(function () { render("genislik"); render("rotasyon"); }, 250); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
