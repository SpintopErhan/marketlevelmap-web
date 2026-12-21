  // ─── Background-safe tick ────────────────────────────────────────────────
  // Browsers slow the timers of a background tab (Chrome and Opera: to once a minute after a while) but keep delivering
  // WebSocket messages. Each message calls pulse(); once a second it samples what must not have gaps: the heatmap
  // column, the zone the price is in and the open-interest series. The 1 s timer does the same while the tab is shown.
  var lastTick = 0;
  function pulse() { var now = Date.now(); if (now - lastTick >= 1000) { lastTick = now; tick(); } }
  function tick() {
    var bs = bookState(); sampleHeat(bs);
    if (bs) bs.venues.forEach(function (o) { venueK[o.v.id] = o.k; });
    tradeRing.push(curTrades); curTrades = {}; if (tradeRing.length > 20) tradeRing.shift();
    detectWalls(); updateZone(bs); if (MARKET === "futures") sampleOi(bs ? bs.mid : trades.length ? trades[trades.length - 1].p : 0); }

  // ─── Wall marks on the heatmap ───────────────────────────────────────────
  // A wall is a bucket with at least 5× the median resting size within ±0.5% of the price.
  // Pulled (×): a wall within ±0.15% of the price shrinks by 70% or more in 3 s while less than 30% of the drop traded
  //   there and the price has not reached it — the order was most likely cancelled.
  // Absorption (◆): the price is at a wall (within 2 buckets); over 10 s at least half the wall's size traded into it,
  //   yet it still holds 70% of its size — it is being refilled or is bigger than it shows.
  // One mark per bucket and kind every 30 s. Descriptions, not signals.
  function detectWalls() {
    var n = heat.length; if (n < 12 || !heatStep) return;
    var cur = heat[n - 1], prev = heat[n - 4], old = heat[n - 11], p = cur.l, sel = selected(), now = cur.t;
    function val(col, b) { var i = b - col.b0; return i >= 0 && i < col.a.length ? col.a[i] : 0; }
    function traded(b, k) { var s2 = 0; for (var i = Math.max(0, tradeRing.length - k); i < tradeRing.length; i++) sel.forEach(function (id) { var m = tradeRing[i][id]; if (m) s2 += m.get(b) || 0; }); return s2; }
    var lo = Math.floor(p * 0.995 / heatStep), hi = Math.ceil(p * 1.005 / heatStep), xs = [];
    for (var b = lo; b <= hi; b++) { var v = val(cur, b); if (v > 0) xs.push(v); }
    if (xs.length < 10) return;
    xs.sort(function (a, c) { return a - c; });
    var thr = xs[Math.floor(xs.length / 2)] * 5;
    function mark(b, kind) { var key = kind + b; if (lastMark[key] && now - lastMark[key] < 30000) return; lastMark[key] = now; wallMarks.push({ t: now, p: (b + 0.5) * heatStep, kind: kind }); if (wallMarks.length > 600) wallMarks.shift(); dirty = true; }
    var near = Math.ceil(p * 0.0015 / heatStep), pb = Math.floor(p / heatStep);
    for (b = pb - near; b <= pb + near; b++) {
      var was = val(prev, b), is = val(cur, b), lvl = (b + 0.5) * heatStep;
      if (was >= thr && is <= was * 0.3 && Math.abs(b - pb) >= 2 && (lvl < p) === (lvl < prev.l) && traded(b, 3) < (was - is) * 0.3) mark(b, "pull");
      var w0 = val(old, b);
      if (Math.abs(b - pb) <= 2 && w0 >= thr && is >= w0 * 0.7 && traded(b, 10) >= w0 * 0.5) mark(b, "abs");
    }
  }

