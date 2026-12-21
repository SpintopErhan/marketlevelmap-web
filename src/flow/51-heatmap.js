  // ─── Liquidity heatmap ───────────────────────────────────────────────────
  // Every second: resting size of the shown venues per price bucket (1 bp of the price, rounded 1-2-5) within ±1%
  // (or as far as the books reach), kept for 60 minutes in memory only. Drawn as an image (one pixel per second and
  // bucket) scaled to the canvas, with the price line, big prints, liquidations and the analysis zones on top.
  var HEAT_KEEP = 3600, heatStep = 0, heatWin = 30, heatRange = 0.05, heatLast = {}, heatRef = 0, heatRefRange = 0;
  function sampleHeat(bs) {
    if (!bs) return;
    if (!heatStep) heatStep = niceStep(bs.mid * 0.0001);
    var R = Math.min(0.01, Math.max.apply(null, bs.venues.map(function (o) { return o.cover; })));
    if (!(R > 0)) return;
    var lo = Math.floor(bs.mid * (1 - R) / heatStep), hi = Math.ceil(bs.mid * (1 + R) / heatStep), a = new Float32Array(hi - lo + 1), now = Date.now(), seen = {};
    bs.venues.forEach(function (o) {
      var va = new Float32Array(a.length);
      function add(q, pr) { pr *= o.k; var i = Math.floor(pr / heatStep) - lo; if (i >= 0 && i < va.length) va[i] += q; }
      o.v.bids.forEach(add); o.v.asks.forEach(add);
      for (var i = 0; i < a.length; i++) a[i] += va[i];
      heatLast[o.v.id] = { t: now, lo: lo, a: va }; seen[o.v.id] = 1;
    });
    // A venue whose book is briefly unusable (resync, reconnect) keeps its last column for up to 15 s, so the map does
    // not flash darker and brighter.
    selected().forEach(function (id) {
      var L = heatLast[id]; if (seen[id] || !L || now - L.t > 15000) return;
      for (var i = 0; i < L.a.length; i++) { var j = i + L.lo - lo; if (j >= 0 && j < a.length) a[j] += L.a[i]; }
    });
    var l = trades.length ? trades[trades.length - 1].p : bs.mid;
    heat.push({ t: Date.now(), b0: lo, a: a, p: bs.mid, l: l });
    if (heat.length > HEAT_KEEP) heat.shift();
    if (!heatW.length || now - heatW[heatW.length - 1].t >= WIDE_EVERY) sampleWide(bs, now, l);
  }
  // Wide range (zoom beyond ±1%): every 10 s, buckets of 0.1% of the price (rounded 1-2-5), as far as the books reach
  // (at most ±35%), kept for 60 minutes. Spot books reach far only where a venue sends its whole book (Coinbase) or a
  // deep snapshot (Binance, 5000 levels); futures books are shallow. `reach` keeps each venue's distance for the note.
  var WIDE_EVERY = 10000, WIDE_KEEP = 360, WIDE_MAX = 0.35, heatW = [], heatStepW = 0, wideLast = {}, reach = {};
  function sampleWide(bs, now, l) {
    if (!heatStepW) heatStepW = niceStep(bs.mid * 0.001);
    var R = Math.min(WIDE_MAX, Math.max.apply(null, bs.venues.map(function (o) { return o.cover; })));
    if (!(R > 0)) return;
    var lo = Math.floor(bs.mid * (1 - R) / heatStepW), hi = Math.ceil(bs.mid * (1 + R) / heatStepW), a = new Float32Array(hi - lo + 1), seen = {};
    reach = {};
    bs.venues.forEach(function (o) {
      var va = new Float32Array(a.length);
      function add(q, pr) { pr *= o.k; var i = Math.floor(pr / heatStepW) - lo; if (i >= 0 && i < va.length) va[i] += q; }
      o.v.bids.forEach(add); o.v.asks.forEach(add);
      for (var i = 0; i < a.length; i++) a[i] += va[i];
      wideLast[o.v.id] = { t: now, lo: lo, a: va }; seen[o.v.id] = 1; reach[o.v.id] = Math.max(0, o.cover);
    });
    // A venue briefly without a usable book keeps its last column for up to 25 s (as on the fine map).
    selected().forEach(function (id) {
      var L = wideLast[id]; if (seen[id] || !L || now - L.t > 25000) return;
      for (var i = 0; i < L.a.length; i++) { var j = i + L.lo - lo; if (j >= 0 && j < a.length) a[j] += L.a[i]; }
    });
    heatW.push({ t: now, b0: lo, a: a, p: bs.mid, l: l });
    if (heatW.length > WIDE_KEEP) heatW.shift();
  }
  // ─── Volume profile strip on the heatmap ─────────────────────────────────
  // At the map's right edge, on its price axis. Up to ±1%: the session's traded volume (the profile panel's data). On the
  // wide range: the last 7/30/90 days from the site's 1-hour candles (Binance spot, data.marketlevelmap.com), each hour's
  // volume spread evenly between its low and high in buckets of the wide layer's step: an approximation.
  var vpDays = 30, hist = { pair: "", state: "", rows: [] }, histVp = { key: "", m: null, max: 0 };
  try { var vd0 = +localStorage.getItem("mlm-flow-vpdays"); if ([7, 30, 90].indexOf(vd0) > -1) vpDays = vd0; } catch (e) {}
  var CANDLES = "https://data.marketlevelmap.com/candles/";
  function loadHist() {
    var pair = base + "USDT";
    if (!base || (hist.pair === pair && hist.state)) return;
    hist = { pair: pair, state: "loading", rows: [] };
    function get(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
    get(CANDLES + "index.json").then(function (idx) {
      var tf = idx && idx.pairs && idx.pairs[pair] && idx.pairs[pair]["1h"];
      if (!tf) { hist.state = "none"; return; }
      // The current month's file and the archives of the last three months (enough for 90 days).
      var d = new Date(), months = [];
      for (var i = 1; i <= 3; i++) { var m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)); months.push(m.toISOString().slice(0, 7)); }
      var urls = [CANDLES + encodeURIComponent(pair) + "/1h/latest.json"].concat(months.filter(function (m) { return (tf.archives || []).indexOf(m) > -1 && m !== String(tf.latest); }).map(function (m) { return CANDLES + encodeURIComponent(pair) + "/1h/" + m + ".json"; }));
      return Promise.all(urls.map(get)).then(function (files) {
        var rows = [];
        files.forEach(function (f) { ((f && f.candles) || []).forEach(function (r) { if (Array.isArray(r) && Number(r[2]) > 0 && Number(r[3]) > 0 && Number(r[5]) > 0) rows.push([Number(r[0]), Number(r[2]), Number(r[3]), Number(r[5]), Number(r[1]), Number(r[4])]); }); });
        rows.sort(function (a, b) { return a[0] - b[0]; });
        hist.rows = rows; hist.state = rows.length ? "ok" : "none"; histVp.key = ""; dirty = true;
      });
    }).catch(function () { hist.state = "none"; });
  }
  function histProfile(st) {
    var key = hist.pair + vpDays + ":" + st + ":" + hist.rows.length;
    if (histVp.key === key) return histVp;
    var from = Date.now() / 1000 - vpDays * 86400, m = new Map(), max = 0;
    hist.rows.forEach(function (r) {
      if (r[0] < from) return;
      var lo = r[2], hi = r[1], b0 = Math.floor(lo / st), b1 = Math.floor(hi / st);
      if (b1 === b0 || hi <= lo) { m.set(b0, (m.get(b0) || 0) + r[3]); return; }
      for (var b = b0; b <= b1; b++) { var part = (Math.min(hi, (b + 1) * st) - Math.max(lo, b * st)) / (hi - lo); if (part > 0) m.set(b, (m.get(b) || 0) + r[3] * part); }
    });
    m.forEach(function (v) { if (v > max) max = v; });
    histVp = { key: key, m: m, max: max };
    return histVp;
  }
  // The session's traded volume of the shown venues per bucket of `st` (venue prices scaled like the book).
  function sessionProfile(st) {
    var m = new Map(), max = 0;
    selected().forEach(function (id) { var vp = profile[id], k = venueK[id] || 1; if (vp) vp.m.forEach(function (q, p) { var b = Math.floor(p * k / st); m.set(b, (m.get(b) || 0) + q); }); });
    m.forEach(function (v) { if (v > max) max = v; });
    return { m: m, max: max };
  }
  // "Coinbase ±35% · Binance ±4.2% · OKX ±0.3%": how far each shown venue's book reached at the last wide sample.
  function reachText() {
    return selected().filter(function (id) { return reach[id] != null; }).sort(function (a, b) { return reach[b] - reach[a]; })
      .map(function (id) { var r = Math.min(WIDE_MAX, reach[id]); return NAME[id] + " ±" + pctText(r, r < 0.01 ? 2 : 1) + (r >= WIDE_MAX ? "+" : ""); }).join(" · ");
  }
  var RAMP = [[0, 0, 0, 0], [20, 70, 110, 120], [30, 150, 160, 200], [90, 210, 170, 235], [245, 210, 100, 250], [255, 250, 230, 255]];
  // On the light theme a dark ramp (light teal to navy) reads better than the glow.
  var RAMP_L = [[0, 0, 0, 0], [170, 215, 210, 110], [70, 175, 165, 190], [25, 115, 125, 230], [30, 55, 95, 250], [12, 22, 45, 255]];
  function lightTheme() { var m = /#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(cssVar("--bg")); return m ? parseInt(m[1], 16) + parseInt(m[2], 16) + parseInt(m[3], 16) > 384 : false; }
  var rampSet = RAMP;
  function ramp(x) {
    var RAMP = rampSet, f = Math.max(0, Math.min(1, x)) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(f)), r = f - i, A = RAMP[i], B = RAMP[i + 1];
    return [A[0] + (B[0] - A[0]) * r, A[1] + (B[1] - A[1]) * r, A[2] + (B[2] - A[2]) * r, A[3] + (B[3] - A[3]) * r];
  }
  var heatImg = document.createElement("canvas"), showZones = true, showBg = false;
  try { showBg = localStorage.getItem("mlm-flow-heatbg") === "1"; } catch (e) {}
  // Analysis chart behind the map (user 2026-12-15: faint, with its own time axis, on the map's price axis). With one
  // zone timeframe chosen ("Zone timeframe"), the candles of that timeframe (the site's candle files): 1H over 7 days,
  // 4H over 30, 1D over 180, 1W over 3 years, about 160-180 bars. With "All": the last 7/30/90 days of the strip's
  // choice, 1H / 4H / 12H bars built from the 1-hour candles. The time axis is not the map's: dates along the top edge.
  var zoneTf = "all", TF_SEC = { "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800 }, TF_SPAN = { "1h": 7, "4h": 30, "1d": 180, "1w": 1095 };
  var bgBars = { key: "", per: 0, bars: [] }, bgTf = { key: "", state: "", bars: [] };
  function bgCandles() {
    var per = vpDays <= 7 ? 3600 : vpDays <= 30 ? 14400 : 43200, key = hist.pair + ":" + per + ":" + hist.rows.length;
    if (bgBars.key === key) return bgBars;
    var bars = [], cur = null;
    hist.rows.forEach(function (r) {
      if (!(r[4] > 0) || !(r[5] > 0)) return;
      var b = Math.floor(r[0] / per) * per;
      if (!cur || cur.t !== b) { cur = { t: b, o: r[4], h: r[1], l: r[2], c: r[5] }; bars.push(cur); }
      else { cur.h = Math.max(cur.h, r[1]); cur.l = Math.min(cur.l, r[2]); cur.c = r[5]; }
    });
    bgBars = { key: key, per: per, bars: bars };
    return bgBars;
  }
  // The candle file of one timeframe: the current file and the last three archives (months for 1H/4H, years for 1D/1W).
  function loadBgTf(tf) {
    var pair = base + "USDT", key = pair + ":" + tf;
    if (!base || bgTf.key === key) return;
    bgTf = { key: key, state: "loading", bars: [] };
    function get(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
    get(CANDLES + "index.json").then(function (idx) {
      var e = idx && idx.pairs && idx.pairs[pair] && idx.pairs[pair][tf];
      if (!e) { if (bgTf.key === key) bgTf.state = "none"; return; }
      var arch = (e.archives || []).filter(function (m) { return m !== String(e.latest); }).slice(-3);
      var urls = [CANDLES + encodeURIComponent(pair) + "/" + tf + "/latest.json"].concat(arch.map(function (m) { return CANDLES + encodeURIComponent(pair) + "/" + tf + "/" + m + ".json"; }));
      return Promise.all(urls.map(get)).then(function (files) {
        if (bgTf.key !== key) return;
        var m = new Map();
        files.forEach(function (f) { ((f && f.candles) || []).forEach(function (r) { if (Array.isArray(r) && Number(r[1]) > 0 && Number(r[4]) > 0) m.set(Number(r[0]), { t: Number(r[0]), o: Number(r[1]), h: Number(r[2]), l: Number(r[3]), c: Number(r[4]) }); }); });
        bgTf.bars = Array.from(m.values()).sort(function (x, y) { return x.t - y.t; }); bgTf.state = bgTf.bars.length ? "ok" : "none"; dirty = true;
      });
    }).catch(function () { if (bgTf.key === key) bgTf.state = "none"; });
  }
  // What is drawn behind: { per, span (s), bars, tf } or null while loading / without candles.
  function bgSource() {
    if (zoneTf === "all" || !TF_SEC[zoneTf]) { if (hist.state !== "ok") return null; var cs = bgCandles(); return { per: cs.per, span: vpDays * 86400, bars: cs.bars, tf: cs.per === 3600 ? "1H" : cs.per === 14400 ? "4H" : "12H" }; }
    loadBgTf(zoneTf);
    return bgTf.state === "ok" ? { per: TF_SEC[zoneTf], span: TF_SPAN[zoneTf] * 86400, bars: bgTf.bars, tf: zoneTf.toUpperCase() } : null;
  }
  function bgDate(sec, span) { return new Date(sec * 1000).toLocaleDateString(lang() === "tr" ? "tr-TR" : "en-GB", span > 400 * 86400 ? { month: "short", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" }); }
  function drawBg(g, W, H, Y, top, bot, now, src) {
    var span = src.span, end = now / 1000, per = src.per;
    var bw = Math.max(1, W * per / span * 0.7), up = cssVar("--up"), down = cssVar("--down");
    g.globalAlpha = 0.5;
    src.bars.forEach(function (b) {
      if (b.t + per < end - span || b.h < bot || b.l > top) return;
      var xc = W * (1 - (end - (b.t + per / 2)) / span); if (xc < 0 || xc > W) return;
      var col = b.c >= b.o ? up : down; g.fillStyle = col;
      g.fillRect(Math.round(xc) - 0.5, Y(b.h), 1, Math.max(1, Y(b.l) - Y(b.h)));
      var y1 = Y(Math.max(b.o, b.c)), y2 = Y(Math.min(b.o, b.c)); g.fillRect(xc - bw / 2, y1, bw, Math.max(1, y2 - y1));
    });
    g.globalAlpha = 0.75; g.fillStyle = cssVar("--muted"); g.font = "10px Inter, system-ui, sans-serif"; g.textBaseline = "top";
    [0.25, 0.5, 0.75].forEach(function (k) {
      var x = W * k; g.fillRect(x, 0, 1, 5); g.textAlign = "center"; g.fillText(bgDate(end - span * (1 - k), span), x, 6);
    });
    g.globalAlpha = 1; g.textBaseline = "alphabetic";
  }
  try { showZones = localStorage.getItem("mlm-flow-heatzones") !== "0"; } catch (e) {}
  function drawHeat() {
    var c = $("fl-heat"); if (!c || document.hidden || !visible("heat")) return;
    var cv = sizeCanvas(c), g = cv.g, t = w(), now = Date.now(), win = heatWin * 60000;
    // A young session fills the width: the window is the session's age (at least 30 s) up to the chosen one.
    var bline = backLine(), first = bline.length ? bline[0].t : heat.length ? heat[0].t : 0;
    if (first) win = Math.min(win, Math.max(30000, now - first));
    // Beyond ±1% the wide layer is drawn (coarser in price and time); the price line always comes from the 1 s samples.
    var wide = heatRange > 0.01, src = wide ? heatW : heat, st = wide ? heatStepW : heatStep;
    var cols = src.filter(function (x) { return x.t >= now - win; }), line = heat.filter(function (x) { return x.t >= now - win; });
    // The volume profile has its own column between the map and the price axis, so it never covers the newest columns.
    var axisW = 64, SW = Math.round(Math.max(48, Math.min(110, cv.w * 0.09))), W = cv.w - axisW - SW, AX = W + SW, H = cv.h - 16;
    g.fillStyle = cssVar("--bg"); g.fillRect(0, 0, W, H);
    $("fl-heat-zoom").textContent = fill(t.heatZoom, { r: pctText(heatRange, heatRange < 0.01 ? 1 : 0) }) +
      (wide && heatStepW ? " (" + fill(t.heatWide, { s: fmtPrice(heatStepW, decimals(heatStepW)) }) + ")" : "");
    var rt = $("fl-heat-reach"); if (rt) { var rx = reachText(); rt.hidden = !wide || !rx; rt.textContent = rx ? fill(t.heatReach, { v: rx }) + ". " + t.heatWideMarks : ""; }
    if (wide || (showBg && zoneTf === "all")) loadHist();
    var bgs = showBg ? bgSource() : null;
    var vn = $("fl-heat-vpnote"), vc = $("fl-heat-vpd");
    if (vc) vc.hidden = !wide && !(showBg && zoneTf === "all");
    if (vn) vn.textContent = (!wide ? t.vpSess : hist.state === "ok" ? fill(t.vpHist, { d: vpDays }) : hist.state === "none" ? t.vpNone : t.vpLoad) +
      (bgs ? " " + fill(t.bgNote, { c: bgs.tf, from: bgDate(now / 1000 - bgs.span, bgs.span) }) : "");
    // The history note (see "History before the page opened") and the session profile's subtitle.
    var hn = $("fl-heat-note"), ns = backNoSplit();
    var es = backEst();
    if (hn) hn.textContent = fill(t.heatNote, { liq: MARKET === "futures" ? t.heatLiq : "" }) + (back.n ? fill(t.backNote, { m: back.n, x: (ns.length ? fill(t.backNoSplit, { v: ns.join(", ") }) : "") + (es.length ? fill(t.backEst, { v: es.join(", ") }) : "") }) : "");
    var vs = document.querySelector('#c-vp [data-fl="vpSub"]'); if (vs) vs.textContent = back.n ? fill(t.vpSubBack, { m: back.n }) : t.vpSub;
    if (cols.length < 2 || !st) { g.fillStyle = cssVar("--muted"); g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, W / 2, H / 2); return; }
    var center = cols[cols.length - 1].p, top = center * (1 + heatRange), bot = center * (1 - heatRange);
    var r0 = Math.floor(bot / st), r1 = Math.ceil(top / st), rows = r1 - r0 + 1;
    // Scale: the 98th percentile of the visible non-empty cells is full brightness (square-root curve).
    var vals = [];
    cols.forEach(function (col, ci) { if (ci % 3) return; for (var r = r0; r <= r1; r += 2) { var v = col.a[r - col.b0]; if (v > 0) vals.push(v); } });
    vals.sort(function (x, y) { return x - y; });
    // The reference moves slowly toward the current 99th percentile, so the colours do not jump between frames.
    var target = vals.length ? vals[Math.floor(vals.length * 0.99)] : 1;
    heatRef = heatRef > 0 && heatRefRange === heatRange ? heatRef + (target - heatRef) * 0.08 : target; heatRefRange = heatRange;
    var ref = heatRef;
    rampSet = lightTheme() ? RAMP_L : RAMP;
    // On the wide range the orders next to the price outweigh far ones many times over: a softer curve lets far walls show.
    var gam = wide ? 0.6 : 0.9;
    heatImg.width = cols.length; heatImg.height = rows;
    var hg = heatImg.getContext("2d"), img = hg.createImageData(cols.length, rows), d = img.data;
    cols.forEach(function (col, x) {
      for (var r = r0; r <= r1; r++) {
        var v = col.a[r - col.b0]; if (!(v > 0)) continue;
        var px = ramp(Math.pow(v / ref, gam)), o = ((r1 - r) * cols.length + x) * 4;
        d[o] = px[0]; d[o + 1] = px[1]; d[o + 2] = px[2]; d[o + 3] = px[3];
      }
    });
    hg.putImageData(img, 0, 0);
    var x0 = W * (1 - (now - cols[0].t) / win);
    function X(tm) { return W * (1 - (now - tm) / win); }
    function Y(pr) { return (top - pr) / (top - bot) * H; }
    if (bgs) drawBg(g, W, H, Y, top, bot, now, bgs);
    g.imageSmoothingEnabled = false;
    if (showBg) g.globalAlpha = 0.7;
    g.drawImage(heatImg, 0, 0, cols.length, rows, x0, Y((r1 + 1) * st), W - x0, Y(r0 * st) - Y((r1 + 1) * st));
    g.globalAlpha = 1;
    // Zones (one timeframe label per 16 px, drawn last, so nearby bands do not print over each other).
    var labelsDrawn = [];
    // The visitor can turn the bands off (the checkbox in the legend, kept in mlm-flow-heatzones); the order book's
    // zone stripes and the zone flow panel are not affected.
    (showZones ? zones : []).forEach(function (z) {
      if (z.high < bot || z.low > top) return;
      var col2 = z.type === "support" ? cssVar("--up") : cssVar("--down"), y1 = Y(Math.min(z.high, top)), y2 = Y(Math.max(z.low, bot)), conf = z.conf && z.conf.length > 1;
      g.globalAlpha = conf ? 0.14 : 0.08; g.fillStyle = col2; g.fillRect(0, y1, W, y2 - y1); g.globalAlpha = conf ? 0.95 : 0.7; g.strokeStyle = col2; g.setLineDash(conf ? [] : [5, 4]); g.lineWidth = conf ? 1.5 : 1;
      [z.high, z.low].forEach(function (v2) { if (v2 <= top && v2 >= bot) { var yy = Math.round(Y(v2)) + 0.5; g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); } });
      g.setLineDash([]); g.globalAlpha = 1;
      // Timeframe label at the left edge (several timeframes joined with "+" where they overlap).
      var lyTry = Math.max(y1, 0) + 1;
      // Drawn after the bands, the price line and the marks, so a later band or the line does not cover it.
      if (z.tf && y2 - y1 >= 0 && !labelsDrawn.some(function (q) { return Math.abs(q.y - lyTry) < 16; })) labelsDrawn.push({ y: lyTry, lab: tfTag(z), col: col2, conf: conf });
    });
    // Volume profile strip at the right edge (see "Volume profile strip"): a dimmed backing, bars from the right,
    // the busiest bucket (POC) brighter.
    var vpf = wide ? (hist.state === "ok" ? histProfile(st) : null) : sessionProfile(st), pocP = null;
    if (vpf && vpf.max > 0) {
      var vmax = 0, pocB = null;
      vpf.m.forEach(function (v, b) { if ((b + 1) * st >= bot && b * st <= top && v > vmax) { vmax = v; pocB = b; } });
      if (vmax > 0) {
        pocP = (pocB + 0.5) * st;
        g.fillStyle = cssVar("--bg"); g.fillRect(W, 0, SW, H); g.fillStyle = cssVar("--line"); g.fillRect(W, 0, 1, H);
        var acc = cssVar("--accent");
        vpf.m.forEach(function (v, b) {
          if ((b + 1) * st < bot || b * st > top) return;
          var ya = Y((b + 1) * st), yb = Y(b * st), hh = Math.max(1, yb - ya - (yb - ya > 3 ? 1 : 0)), bw = v / vmax * (SW - 6);
          g.globalAlpha = b === pocB ? 0.95 : 0.55; g.fillStyle = acc; g.fillRect(AX - bw, ya, bw, hh);
        });
        g.globalAlpha = 1;
      }
    }
    // Price before the page opened (1-minute closes, dashed), joined to the live line.
    var bl = bline.filter(function (x) { return x.t >= now - win; });
    if (bl.length) { g.beginPath(); g.strokeStyle = cssVar("--fg"); g.lineWidth = 1.2; g.setLineDash([4, 3]); g.globalAlpha = 0.8; bl.forEach(function (x, i) { var xx = X(x.t), yy = Y(x.l); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); }); if (line.length) g.lineTo(X(line[0].t), Y(line[0].l)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    // Price line.
    g.beginPath(); g.strokeStyle = cssVar("--fg"); g.lineWidth = 1.5;
    line.forEach(function (col, i) { var xx = X(col.t), yy = Y(col.l); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); }); g.stroke();
    // Wall marks: absorption ◆ (amber), pulled wall × (text colour).
    // On the wide range (beyond ±1%) the marks, big trades and liquidations are left out: at that scale they pile up on
    // the price line and hide the far walls; they describe what happens next to the price, shown on the near ranges.
    var cz = cssVar("--cz"), fgc = cssVar("--fg");
    if (!wide) wallMarks.forEach(function (m2) {
      if (m2.t <= now - win || m2.p > top || m2.p < bot) return;
      var mx = X(m2.t), my = Y(m2.p);
      if (m2.kind === "abs") { g.beginPath(); g.moveTo(mx, my - 6); g.lineTo(mx + 6, my); g.lineTo(mx, my + 6); g.lineTo(mx - 6, my); g.closePath(); g.fillStyle = cz; g.fill(); g.strokeStyle = cssVar("--bg"); g.lineWidth = 1; g.stroke(); }
      else { g.strokeStyle = fgc; g.lineWidth = 2; g.beginPath(); g.moveTo(mx - 5, my - 5); g.lineTo(mx + 5, my + 5); g.moveTo(mx + 5, my - 5); g.lineTo(mx - 5, my + 5); g.stroke(); }
    });
    // Big prints of the shown venues and, on futures, liquidations.
    var sel = selected(), up = cssVar("--up"), down = cssVar("--down"), maxN = 1;
    var bp = wide ? [] : bigs.filter(function (b) { return b.t > now - win && sel.indexOf(b.v) > -1 && b.p <= top && b.p >= bot; });
    bp.forEach(function (b) { maxN = Math.max(maxN, b.q); });
    bp.forEach(function (b) { g.beginPath(); g.arc(X(b.t), Y(b.p), 2 + 5 * Math.sqrt(b.q / maxN), 0, Math.PI * 2); g.globalAlpha = 0.45; g.fillStyle = b.buy ? up : down; g.fill(); g.globalAlpha = 1; g.strokeStyle = b.buy ? up : down; g.stroke(); });
    if (MARKET === "futures" && !wide) liqs.forEach(function (l) {
      if (l.t <= now - win || sel.indexOf(l.v) < 0 || l.p > top || l.p < bot) return;
      var s2 = 3 + Math.min(8, Math.sqrt(l.p * l.q / 20000)); g.fillStyle = l.side === "long" ? down : up; g.fillRect(X(l.t) - s2 / 2, Y(l.p) - s2 / 2, s2, s2);
    });
    labelsDrawn.forEach(function (q) { g.font = (q.conf ? "700 " : "600 ") + "10px Inter, system-ui, sans-serif"; var lw = g.measureText(q.lab).width + 8; g.globalAlpha = 0.9; g.fillStyle = q.col; g.fillRect(4, q.y, lw, 13); g.globalAlpha = 1; g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "top"; g.fillText(q.lab, 8, q.y + 1.5); g.textBaseline = "alphabetic"; });
    // Price axis and time labels (a tick next to the current price's box is left out so the two do not overlap).
    g.fillStyle = cssVar("--panel"); g.fillRect(AX, 0, axisW, cv.h); g.fillRect(0, H, AX, 16);
    g.fillStyle = cssVar("--muted"); g.font = "11px ui-monospace, Menlo, monospace"; g.textAlign = "left"; g.textBaseline = "middle";
    var tickStep = niceStep((top - bot) / 6), d2 = Math.max(digits || 0, decimals(tickStep));
    var last = line.length ? line[line.length - 1].l : cols[cols.length - 1].l, yLast = Y(last);
    // The strip's busiest level (POC) gets its price on the axis too (user 2026-12-15), unless it sits on the price box.
    var yPoc = pocP != null && pocP <= top && pocP >= bot && Math.abs(Y(pocP) - yLast) >= 16 ? Y(pocP) : null;
    for (var v3 = Math.ceil(bot / tickStep) * tickStep; v3 <= top; v3 += tickStep) { var yy2 = Y(v3); if (yy2 < 7 || yy2 > H - 7 || Math.abs(yy2 - yLast) < 15 || (yPoc != null && Math.abs(yy2 - yPoc) < 15)) continue; g.fillRect(AX, yy2, 4, 1); g.fillText(fmtPrice(v3, d2), AX + 7, yy2); }
    if (yPoc != null) { g.fillStyle = cssVar("--accent"); g.fillRect(AX, yPoc - 8, axisW, 16); g.fillStyle = "#fff"; g.font = "bold 11px ui-monospace, Menlo, monospace"; g.fillText(fmtPrice(pocP, d2), AX + 4, yPoc); }
    g.fillStyle = cssVar("--fg"); g.fillRect(AX, Y(last) - 8, axisW, 16); g.fillStyle = cssVar("--bg"); g.font = "bold 11px ui-monospace, Menlo, monospace"; g.fillText(fmtPrice(last), AX + 4, Y(last));
    g.fillStyle = cssVar("--muted"); g.font = "11px Inter, system-ui, sans-serif"; g.textBaseline = "alphabetic";
    g.textAlign = "left"; var wm = win / 60000, mt = function (m) { return fill(t.heatMin, { m: m >= 10 ? Math.round(m) : nf(m, 1) }); };
    g.fillText(mt(wm), 2, cv.h - 3); g.textAlign = "center"; g.fillText(mt(wm / 2), W / 2, cv.h - 3); g.textAlign = "right"; g.fillText(t.heatNow, W - 2, cv.h - 3);
    drawCross(g, "fl-heat", AX, axisW, H, function (y) { return top - y / H * (top - bot); }, d2);
  }
  function setupHeat() {
    var card = $("c-heat");
    $("fl-heat-win").addEventListener("click", function (e) { var b = e.target.closest("button[data-w]"); if (!b) return; heatWin = +b.dataset.w; this.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); drawHeat(); });
    var RANGES = [0.001, 0.0025, 0.005, 0.01, 0.05, 0.1, 0.2, 0.35];
    var zc = $("fl-heat-zones");
    var bgc = $("fl-heat-bg");
    if (bgc) { bgc.checked = showBg; bgc.addEventListener("change", function () { showBg = bgc.checked; try { localStorage.setItem("mlm-flow-heatbg", showBg ? "1" : "0"); } catch (_) {} drawHeat(); }); }
    if (zc) { zc.checked = showZones; zc.addEventListener("change", function () { showZones = zc.checked; try { localStorage.setItem("mlm-flow-heatzones", showZones ? "1" : "0"); } catch (_) {} drawHeat(); }); }
    var vd = $("fl-heat-vpd");
    if (vd) {
      vd.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(+x.dataset.d === vpDays)); });
      vd.addEventListener("click", function (e) { var b = e.target.closest("button[data-d]"); if (!b) return; vpDays = +b.dataset.d; try { localStorage.setItem("mlm-flow-vpdays", String(vpDays)); } catch (_) {} this.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); drawHeat(); });
    }
    function zoom(dir) { var i = RANGES.indexOf(heatRange) + dir; heatRange = RANGES[Math.max(0, Math.min(RANGES.length - 1, i))]; drawHeat(); }
    $("fl-heat-in").addEventListener("click", function () { zoom(-1); });
    $("fl-png").addEventListener("click", function () { drawHeat(); shootFlow(this); });
    $("fl-heat-out").addEventListener("click", function () { zoom(1); });
    $("fl-heat").addEventListener("wheel", function (e) { if (!card.classList.contains("fs") && !document.fullscreenElement) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1 : -1); }, { passive: false });
    function setFull(on) { card.classList.toggle("fs", on); $("fl-heat-fs").textContent = on ? w().heatExit : w().heatFull; setTimeout(drawHeat, 50); }
    $("fl-heat-fs").addEventListener("click", function () {
      var on = !(card.classList.contains("fs"));
      if (on && card.requestFullscreen) card.requestFullscreen().then(function () { setFull(true); }).catch(function () { setFull(true); });
      else if (!on && document.fullscreenElement) document.exitFullscreen().catch(function () {}); else setFull(on);
    });
    document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && card.classList.contains("fs")) setFull(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && card.classList.contains("fs") && !document.fullscreenElement) setFull(false); });
    setInterval(function () { pulse(); drawHeat(); }, 1000);
    trackHover($("fl-heat"), drawHeat);
  }


  panel("heat", { card: "c-heat", sizes: ["2x1", "3x1", "4x1", "2x2", "3x2", "4x2"], help: "heat", lib: ["heatmap"] });
