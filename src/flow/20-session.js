  // ─── Session data ────────────────────────────────────────────────────────
  var venues = {}, trades = [], secs = [], mode = "all", base = "", started = 0, profile = {}, zs = null, liqs = [], oiS = [], heat = [], bigs = [], avgQ = {}, curTrades = {}, tradeRing = [], venueK = {}, wallMarks = [], lastMark = {};
  function liq(v, side, p, q) { if (!(p > 0 && q > 0)) return; liqs.unshift({ v: v.id, side: side, p: p, q: q, t: Date.now() }); if (liqs.length > 500) liqs.pop(); }
  function trade(v, p, q, buy) {
    if (!(p > 0 && q > 0)) return;
    var now = Date.now();
    trades.push({ v: v.id, p: p, q: q, buy: buy, t: now });
    if (trades.length > KEEP_TRADES) trades.splice(0, trades.length - KEEP_TRADES);
    var s = Math.floor(now / 1000), rec = secs[secs.length - 1];
    if (!rec || rec.t !== s) { rec = { t: s, v: {} }; secs.push(rec); if (secs.length > KEEP_SECS) secs.shift(); }
    var r = rec.v[v.id] || (rec.v[v.id] = { bv: 0, sv: 0, p: 0 });
    if (buy) r.bv += q; else r.sv += q;
    r.p = p;
    // Volume profile: per venue, at a fine price step fixed by the venue's first trade (0.1 bp, rounded 1-2-5).
    var vp = profile[v.id] || (profile[v.id] = { fine: niceStep(p * 0.00001), m: new Map() }), key = Math.round(p / vp.fine) * vp.fine;
    vp.m.set(key, (vp.m.get(key) || 0) + q);
    fpTrade(v.id, p, q, buy, vp.fine, now);
    if (zs && zs.active) { var zv = zs.v[v.id] || (zs.v[v.id] = { bv: 0, sv: 0 }); if (buy) zv.bv += q; else zv.sv += q; }
    // Traded size per heatmap bucket in the current second (for the wall marks).
    if (heatStep) { var tm = curTrades[v.id] || (curTrades[v.id] = new Map()), bk = Math.floor(p * (venueK[v.id] || 1) / heatStep); tm.set(bk, (tm.get(bk) || 0) + q); }
    // Big prints for the heatmap: at least 5× the venue's running average trade (after 50 trades).
    var av = avgQ[v.id] || (avgQ[v.id] = { n: 0, m: 0 });
    if (av.n >= 50 && q >= av.m * 5) { bigs.push({ t: now, p: p, q: q, buy: buy, v: v.id }); if (bigs.length > 3000) bigs.shift(); }
    av.n++; av.m += (q - av.m) / Math.min(av.n, 500);
  }
  function selected() { return (mode === "all" ? ORDER : [mode]).filter(function (id) { return venues[id] && venues[id].status !== "unavailable"; }); }
  function bookVenues() { return selected().filter(function (id) { return venues[id].ready && venues[id].best(); }).map(function (id) { return venues[id]; }); }

