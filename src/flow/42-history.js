  // ─── History before the page opened ──────────────────────────────────────
  // The order book has no history on any exchange, so the heatmap still fills while the page is open; the price, the
  // CVD and the volume do (user 2026-12-16): each venue's last 60 one-minute candles are put in front of the live data.
  // The buy/sell split: only Binance candles carry the taker-buy volume (OKX's taker statistics refuse browser
  // requests); OKX, Coinbase and Bybit minutes add price and volume but nothing to the CVD. Minutes are only those
  // closed before the page opened.
  var BACK_MIN = 60, back = { gen: 0, bars: {}, n: 0 };
  function backUrls(id) {
    var lim = "&limit=" + (BACK_MIN + 1);
    if (MARKET === "futures") return {
      binance: { c: [BF + "/fapi/v1/klines?symbol=" + base + "USDT&interval=1m" + lim] },
      okx: { c: ["https://www.okx.com/api/v5/market/candles?instId=" + base + "-USDT-SWAP&bar=1m" + lim] },
      bybit: { c: ["https://api.bybit.com/v5/market/kline?category=linear&symbol=" + base + "USDT&interval=1" + lim] } }[id];
    return {
      binance: { c: ["https://api.binance.com/api/v3/klines?symbol=", "https://data-api.binance.vision/api/v3/klines?symbol="].map(function (u) { return u + base + "USDT&interval=1m" + lim; }) },
      okx: { c: ["https://www.okx.com/api/v5/market/candles?instId=" + base + "-USDT&bar=1m" + lim] },
      coinbase: { c: ["https://api.exchange.coinbase.com/products/" + base + "-USD/candles?granularity=60"] } }[id];
  }
  // One minute: { t (s, open), o, h, l, c, v (base), b (taker-buy base or null) }.
  function backParse(id, d) {
    var rows = [];
    function put(t, o, h, l, c, v, b) { if (t > 0 && h > 0 && l > 0 && c > 0 && v >= 0) rows.push({ t: t, o: o, h: h, l: l, c: c, v: v, b: b }); }
    if (id === "binance" && Array.isArray(d)) d.forEach(function (r) { put(Math.floor(+r[0] / 1000), +r[1], +r[2], +r[3], +r[4], +r[5], +r[9]); });
    else if (id === "okx" && d && Array.isArray(d.data)) d.data.forEach(function (r) { put(Math.floor(+r[0] / 1000), +r[1], +r[2], +r[3], +r[4], MARKET === "futures" ? +r[6] : +r[5], null); });
    else if (id === "bybit" && d && d.result && Array.isArray(d.result.list)) d.result.list.forEach(function (r) { put(Math.floor(+r[0] / 1000), +r[1], +r[2], +r[3], +r[4], +r[5], null); });
    else if (id === "coinbase" && Array.isArray(d)) d.forEach(function (r) { put(+r[0], +r[3], +r[2], +r[1], +r[4], +r[5], null); });
    var cut = Math.floor(started / 1000);
    return rows.filter(function (r) { return r.t + 60 <= cut; }).sort(function (a, b) { return a.t - b.t; }).slice(-BACK_MIN);
  }
  // Perpetuals: Binance futures is unreachable on some networks, so the OKX and Bybit minutes get the buy/sell split
  // of Bitget's 5-minute perpetual taker statistics (which, unlike OKX's, allow browser requests): an estimate, said
  // so in the note. { bucket start (s): buy share }.
  function bitgetShare() {
    return fetch("https://api.bitget.com/api/v2/mix/market/taker-buy-sell?symbol=" + base + "USDT&period=5m", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var sh = {}; if (d && Array.isArray(d.data)) d.data.forEach(function (x) { var b = +x.buyVolume, v = b + +x.sellVolume; if (v > 0) sh[Math.floor(+x.ts / 1000)] = b / v; }); return sh;
    }).catch(function () { return {}; });
  }
  function applyShare(bars, sh) { bars.forEach(function (b) { var x = sh[Math.floor(b.t / 300) * 300]; if (b.b == null && x != null) { b.b = b.v * x; b.est = true; } }); return bars; }
  function backfill() {
    var gen = ++back.gen, share = MARKET === "futures" ? bitgetShare() : null; back.bars = {}; back.n = 0;
    ORDER.forEach(function (id) {
      var u = backUrls(id); if (!u) return;
      getJson(u.c).then(function (res) {
        if (gen !== back.gen || !res || !res.data) return;
        var bars = backParse(id, res.data); if (!bars.length) return;
        (share && id !== "binance" ? share : Promise.resolve(null)).then(function (sh) { if (gen === back.gen) backPut(id, sh ? applyShare(bars, sh) : bars); });
      });
    });
  }
  function backPut(id, bars) {
    back.bars[id] = bars; back.n = Math.max(back.n, bars.length);
    // CVD and the buy/sell shares: one record per minute, in front of the live seconds.
    var recs = new Map(); secs.forEach(function (r) { if (r.back) recs.set(r.t, r); });
    bars.forEach(function (b) {
      var r = recs.get(b.t); if (!r) { r = { t: b.t, v: {}, back: true }; recs.set(b.t, r); }
      var bv = b.b != null && b.b >= 0 ? Math.min(b.b, b.v) : 0, sv = b.b != null && b.b >= 0 ? b.v - bv : 0;
      r.v[id] = { bv: bv, sv: sv, p: b.c };
    });
    var live = secs.filter(function (r) { return !r.back; });
    secs = Array.from(recs.values()).sort(function (a, b) { return a.t - b.t; }).concat(live);
    // Volume profile: each minute's volume spread evenly between its low and high (an approximation).
    var vp = profile[id] || (profile[id] = { fine: niceStep(bars[bars.length - 1].c * 0.00001), m: new Map() }), f = vp.fine;
    bars.forEach(function (b) {
      var k0 = Math.round(b.l / f), k1 = Math.round(b.h / f), n = k1 - k0 + 1, stepK = Math.max(1, Math.ceil(n / 400)), parts = Math.ceil(n / stepK);
      for (var k = k0; k <= k1; k += stepK) { var key = k * f; vp.m.set(key, (vp.m.get(key) || 0) + b.v / parts); }
    });
    fpBack(id, bars, f);
    dirty = true;
  }
  // The price line before the page opened: the closes of the first shown venue that has minutes.
  function backLine() {
    var sel = selected();
    for (var i = 0; i < sel.length; i++) { var bars = back.bars[sel[i]]; if (bars && bars.length) return bars.map(function (b) { return { t: (b.t + 60) * 1000, l: b.c }; }); }
    return [];
  }
  function backEst() { return selected().filter(function (id) { var bars = back.bars[id]; return bars && bars.some(function (b) { return b.est; }); }).map(function (id) { return NAME[id]; }); }
  function backNoSplit() { return selected().filter(function (id) { var bars = back.bars[id]; return bars && bars.length && !bars.some(function (b) { return b.b != null; }); }).map(function (id) { return NAME[id]; }); }

