  // ─── Footprint and TPO (README "Live flow: footprint and TPO") ───────────
  // Footprint: the shown venues' trades of each candle (1, 5 or 15 minutes) by price, sold with market orders on the
  // left and bought on the right, in USD, from the live trades since the page opened (exact) and, before that, from
  // the exchanges' 1-minute data (each minute's buying and selling spread evenly between its low and high: an
  // approximation; minutes without a buy/sell split are left out). Kept per venue and minute at the venue's fine
  // price step; FP_KEEP minutes. TPO: today's UTC session from Binance 30-minute candles (OKX when Binance cannot be
  // reached), the current period kept up to date from that venue's trades: how many periods traded at each price,
  // the POC and the 70 % value area, letters A, B, … one per period.
  var FP_KEEP = 240, fpMin = 5, fpData = {}, tpo = { day: 0, src: null, periods: [], loading: false };
  function fpAdd(id, mn, key, sell, buy) {
    var V = fpData[id] || (fpData[id] = new Map()), M = V.get(mn);
    if (!M) { M = new Map(); V.set(mn, M); V.forEach(function (_, k) { if (k < mn - FP_KEEP * 60) V.delete(k); }); }
    var r = M.get(key) || [0, 0]; r[0] += sell; r[1] += buy; M.set(key, r);
  }
  function fpTrade(id, p, q, buy, fine, now) {
    fpAdd(id, Math.floor(now / 60000) * 60, Math.round(p / fine), buy ? 0 : p * q, buy ? p * q : 0);
    if (tpo.src === id) { var pt = Math.floor(now / 1800000) * 1800, last = tpo.periods[tpo.periods.length - 1];
      if (!last || last.t < pt) { if (Math.floor(pt / 86400) === tpo.day) tpo.periods.push({ t: pt, h: p, l: p }); }
      else if (last.t === pt) { if (p > last.h) last.h = p; if (p < last.l) last.l = p; } }
  }
  function fpBack(id, bars, fine) {
    var live = fpData[id]; var firstLive = Infinity; if (live) live.forEach(function (_, k) { if (k < firstLive) firstLive = k; });
    bars.forEach(function (b) {
      if (b.b == null || !(b.b >= 0) || b.t >= firstLive) return;
      var bv = Math.min(b.b, b.v), k0 = Math.round(b.l / fine), k1 = Math.round(b.h / fine), n = k1 - k0 + 1, st = Math.max(1, Math.ceil(n / 400)), parts = Math.ceil(n / st);
      for (var k = k0; k <= k1; k += st) fpAdd(id, b.t, k, (b.v - bv) * b.c / parts, bv * b.c / parts);
    });
  }
  function tpoLoad() {
    var day = Math.floor(Date.now() / 86400000); if (tpo.loading || (tpo.day === day && tpo.src)) return;
    tpo.loading = true; tpo.day = day;
    var from = day * 86400000, bin = MARKET === "futures" ? [BF + "/fapi/v1/klines?symbol=" + base + "USDT&interval=30m&limit=48&startTime=" + from]
      : ["https://api.binance.com/api/v3/klines?symbol=", "https://data-api.binance.vision/api/v3/klines?symbol="].map(function (u) { return u + base + "USDT&interval=30m&limit=48&startTime=" + from; });
    var okx = ["https://www.okx.com/api/v5/market/candles?instId=" + base + (MARKET === "futures" ? "-USDT-SWAP" : "-USDT") + "&bar=30m&limit=48"];
    function take(src, rows) { tpo.src = src; tpo.periods = rows.filter(function (r) { return r.t >= day * 86400; }).sort(function (a, b) { return a.t - b.t; }); tpo.loading = false; dirty = true; }
    getJson(bin).then(function (res) {
      var d = res && res.data; if (Array.isArray(d) && d.length) return take("binance", d.map(function (r) { return { t: Math.floor(+r[0] / 1000), h: +r[2], l: +r[3] }; }));
      return getJson(okx).then(function (r2) { var d2 = r2 && r2.data && r2.data.data; if (Array.isArray(d2)) take("okx", d2.map(function (r) { return { t: Math.floor(+r[0] / 1000), h: +r[2], l: +r[3] }; })); else tpo.loading = false; });
    }).catch(function () { tpo.loading = false; });
  }
  function shown(id) { var c = $(id); return c && !c.hidden; }
  function fpCompact(v) { var a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(1) + "B" : a >= 1e6 ? (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M" : a >= 1e3 ? (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K" : v.toFixed(0); }
  function renderFootprint() {
    if (!shown("c-fp")) return;
    var t = w(), cv = sizeCanvas($("fl-fp")), g = cv.g, up = cssVar("--up"), down = cssVar("--down"), muted = cssVar("--muted"), fg = cssVar("--fg"), line = cssVar("--line"), gold = cssVar("--cz");
    var sel = selected(), axW = 64, W2 = cv.w - axW, H = cv.h - 34, iv = fpMin * 60, colW = Math.max(84, Math.min(150, W2 / 6)), n = Math.max(2, Math.floor(W2 / colW));
    colW = W2 / n;
    var nowC = Math.floor(Date.now() / 1000 / iv) * iv, cols = [], lo = Infinity, hi = 0;
    for (var i = n - 1; i >= 0; i--) cols.push({ t: nowC - i * iv, m: new Map(), s: 0, b: 0 });
    sel.forEach(function (id) {
      var V = fpData[id], vp = profile[id]; if (!V || !vp) return; var k = venueK[id] || 1, f = vp.fine;
      V.forEach(function (M, mn) { var c = cols[cols.length - 1 - Math.round((nowC - Math.floor(mn / iv) * iv) / iv)]; if (!c) return;
        M.forEach(function (r, key) { var p = key * f * k; c.m.set(p, (c.m.get(p) || [0, 0])); var x = c.m.get(p); x[0] += r[0]; x[1] += r[1]; c.s += r[0]; c.b += r[1]; if (p < lo) lo = p; if (p > hi) hi = p; }); });
    });
    if (!(hi > 0)) { g.fillStyle = muted; g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, cv.w / 2, cv.h / 2); $("fl-fp-note").textContent = ""; return; }
    var maxRows = Math.max(6, Math.floor(H / 15)), bucket = niceStep(Math.max((hi - lo) / maxRows, lo * 0.00002));
    for (var g2 = 0; g2 < 12 && (Math.floor(hi / bucket) - Math.floor(lo / bucket) + 1) > maxRows; g2++) bucket = nextStep(bucket);
    var b0 = Math.floor(lo / bucket), b1 = Math.floor(hi / bucket), rows = b1 - b0 + 1, rh = H / rows, d = Math.max(digits || 0, decimals(bucket));
    function Y(b) { return 4 + (b1 - b) * rh; }
    // Rows inside an analysis zone: a stripe on the price axis.
    g.font = "10.5px Inter, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    var every = Math.max(1, Math.ceil(13 / rh));
    for (var b = b0; b <= b1; b++) {
      var z = zoneAt(b * bucket, (b + 1) * bucket); if (z) { g.fillStyle = z === "support" ? up : z === "resistance" ? down : gold; g.globalAlpha = 0.35; g.fillRect(W2 + 2, Y(b), 3, rh - 1); g.globalAlpha = 1; }
      if ((b1 - b) % every === 0) { g.fillStyle = muted; g.fillText(fmtPrice(b * bucket, d), W2 + 8, Y(b) + rh / 2); }
    }
    var cur = lastPrice(null); if (cur > 0) { var cy = Y(Math.floor(cur / bucket)) + rh / 2; g.strokeStyle = fg; g.globalAlpha = 0.5; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, cy); g.lineTo(W2, cy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    var figs = colW >= 84 && rh >= 11, fs = Math.max(8, Math.min(11, Math.floor(rh - 2)));
    cols.forEach(function (c, ci) {
      var x0 = ci * colW, xm = x0 + colW / 2, half = colW / 2 - 6, R = new Map(), max = 0, poc = null, best = -1;
      g.strokeStyle = line; g.beginPath(); g.moveTo(x0 + 0.5, 0); g.lineTo(x0 + 0.5, H + 4); g.stroke();
      c.m.forEach(function (r, p) { var bb = Math.floor(p / bucket), x = R.get(bb) || [0, 0]; x[0] += r[0]; x[1] += r[1]; R.set(bb, x); });
      R.forEach(function (x, bb) { max = Math.max(max, x[0], x[1]); if (x[0] + x[1] > best) { best = x[0] + x[1]; poc = bb; } });
      R.forEach(function (x, bb) {
        var y = Y(bb), h = Math.max(1, rh - 1);
        g.fillStyle = down; g.globalAlpha = figs ? 0.3 : 0.6; g.fillRect(xm - x[0] / max * half, y, x[0] / max * half, h);
        g.fillStyle = up; g.fillRect(xm, y, x[1] / max * half, h); g.globalAlpha = 1;
        if (figs) { g.font = fs + "px Inter, system-ui, sans-serif"; g.fillStyle = fg; g.textAlign = "right"; g.fillText(fpCompact(x[0]), xm - 3, y + h / 2); g.textAlign = "left"; g.fillText(fpCompact(x[1]), xm + 3, y + h / 2); }
      });
      if (poc !== null) { g.strokeStyle = gold; g.lineWidth = 1.2; g.strokeRect(xm - half, Y(poc) + 0.5, 2 * half, Math.max(1, rh - 1)); g.lineWidth = 1; }
      var dl = c.b - c.s; g.textAlign = "center"; g.font = "10.5px Inter, system-ui, sans-serif";
      g.fillStyle = dl > 0 ? up : dl < 0 ? down : muted; g.fillText(c.b + c.s > 0 ? (dl > 0 ? "+" : dl < 0 ? "−" : "") + fpCompact(Math.abs(dl)) : "", xm, H + 14);
      g.fillStyle = muted; var tm = new Date(c.t * 1000); g.fillText(String(tm.getUTCHours()).padStart(2, "0") + ":" + String(tm.getUTCMinutes()).padStart(2, "0"), xm, H + 27);
    });
    g.textAlign = "start"; g.textBaseline = "alphabetic";
    $("fl-fp-note").textContent = fill(t.fpNote, { s: fmtPrice(bucket, d) });
  }
  var TPO_L = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  function renderTpo() {
    if (!shown("c-tpo")) return;
    tpoLoad();
    var t = w(), cv = sizeCanvas($("fl-tpo")), g = cv.g, muted = cssVar("--muted"), fg = cssVar("--fg"), gold = cssVar("--cz"), ink = cssVar("--accent"), up = cssVar("--up"), down = cssVar("--down");
    var P = tpo.periods, axW = 64, H = cv.h - 8;
    if (!P.length) { g.fillStyle = muted; g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, cv.w / 2, cv.h / 2); $("fl-tpo-note").textContent = ""; return; }
    var lo = Infinity, hi = 0; P.forEach(function (p) { if (p.l < lo) lo = p.l; if (p.h > hi) hi = p.h; });
    var maxRows = Math.max(8, Math.floor(H / 13)), bucket = niceStep(Math.max((hi - lo) / maxRows, lo * 0.00002));
    for (var g2 = 0; g2 < 12 && (Math.floor(hi / bucket) - Math.floor(lo / bucket) + 1) > maxRows; g2++) bucket = nextStep(bucket);
    var b0 = Math.floor(lo / bucket), b1 = Math.floor(hi / bucket), rows = b1 - b0 + 1, rh = H / rows, d = Math.max(digits || 0, decimals(bucket));
    var L = {}, cnt = {}, total = 0;
    P.forEach(function (p, i) { for (var b = Math.floor(p.l / bucket); b <= Math.floor(p.h / bucket); b++) { (L[b] || (L[b] = [])).push(i); cnt[b] = (cnt[b] || 0) + 1; total++; } });
    var poc = b0; for (var b = b0; b <= b1; b++) if ((cnt[b] || 0) > (cnt[poc] || 0) || ((cnt[b] || 0) === (cnt[poc] || 0) && Math.abs(b - (b0 + b1) / 2) < Math.abs(poc - (b0 + b1) / 2))) poc = b;
    var vl = poc, vh = poc, sum = cnt[poc] || 0;
    while (sum < total * 0.7 && (vl > b0 || vh < b1)) { var u = vh < b1 ? (cnt[vh + 1] || 0) : -1, dn = vl > b0 ? (cnt[vl - 1] || 0) : -1; if (u >= dn) { vh++; sum += Math.max(u, 0); } else { vl--; sum += Math.max(dn, 0); } }
    var maxC = 0; Object.keys(cnt).forEach(function (k) { maxC = Math.max(maxC, cnt[k]); });
    var uw = Math.min(14, (cv.w - axW - 8) / Math.max(maxC, 1)), letters = uw >= 7 && rh >= 9, fs = Math.max(8, Math.min(12, Math.floor(rh - 1)));
    function Y(b) { return 4 + (b1 - b) * rh; }
    g.textBaseline = "middle"; var every = Math.max(1, Math.ceil(13 / rh));
    for (var r = b0; r <= b1; r++) {
      var y = Y(r), inVa = r >= vl && r <= vh, col = r === poc ? gold : inVa ? ink : muted;
      var z = zoneAt(r * bucket, (r + 1) * bucket); if (z) { g.fillStyle = z === "support" ? up : z === "resistance" ? down : gold; g.globalAlpha = 0.35; g.fillRect(axW - 6, y, 3, rh - 1); g.globalAlpha = 1; }
      if ((b1 - r) % every === 0 || r === poc) { g.font = "10.5px Inter, system-ui, sans-serif"; g.textAlign = "right"; g.fillStyle = r === poc ? gold : muted; g.fillText(fmtPrice(r * bucket, d), axW - 10, y + rh / 2); }
      (L[r] || []).forEach(function (pi, j) {
        if (letters) { g.font = fs + "px ui-monospace, Menlo, Consolas, monospace"; g.textAlign = "left"; g.fillStyle = col; g.globalAlpha = r === poc || inVa ? 0.95 : 0.6; g.fillText(TPO_L.charAt(pi % TPO_L.length), axW + j * uw, y + rh / 2); }
        else { g.fillStyle = col; g.globalAlpha = r === poc ? 0.75 : inVa ? 0.5 : 0.28; g.fillRect(axW + j * uw, y, Math.max(1, uw - 1), Math.max(1, rh - 1)); }
        g.globalAlpha = 1;
      });
    }
    var cur = lastPrice(null); if (cur > 0 && cur >= b0 * bucket && cur <= (b1 + 1) * bucket) { var cy = Y(Math.floor(cur / bucket)) + rh / 2; g.strokeStyle = fg; g.globalAlpha = 0.6; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(axW, cy); g.lineTo(cv.w, cy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    g.textAlign = "start"; g.textBaseline = "alphabetic";
    $("fl-tpo-note").textContent = fill(t.tpoNote, { poc: fmtPrice((poc + 0.5) * bucket, d), lo: fmtPrice(vl * bucket, d), hi: fmtPrice((vh + 1) * bucket, d), n: P.length, src: tpo.src === "okx" ? "OKX" : "Binance" });
  }

  panel("fp", { card: "c-fp", sizes: ["2x1", "3x1", "4x1", "2x2", "3x2", "4x2", "1x1", "1x2"], jobs: [[1000, renderFootprint]], help: "fp", lib: ["footprint"] });
  panel("tpo", { card: "c-tpo", sizes: ["1x1", "1x2", "2x1", "2x2"], jobs: [[2000, renderTpo]], help: "tpo", lib: ["tpo"] });
