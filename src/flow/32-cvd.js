  // CVD and price per bar (cvdInt seconds), from the 1-second records of the selected venues.
  function series() {
    var sel = selected(), primary = null, cvd = 0, out = [], cur = null, lastP = 0;
    for (var i = 0; i < secs.length && !primary; i++) for (var j = 0; j < sel.length; j++) if (secs[i].v[sel[j]]) { primary = sel[j]; break; }
    secs.forEach(function (rec) {
      var key = Math.floor(rec.t / cvdInt);
      sel.forEach(function (id) { var r = rec.v[id]; if (r) cvd += r.bv - r.sv; });
      if (primary && rec.v[primary]) lastP = rec.v[primary].p;
      if (!cur || cur.k !== key) { cur = { k: key, cvd: cvd, p: lastP }; out.push(cur); } else { cur.cvd = cvd; cur.p = lastP; }
    });
    return { bars: out.slice(-120), cvd: cvd, primary: primary };
  }
  function windowStats(sec) {
    var sel = selected(), now = Math.floor(Date.now() / 1000), bv = 0, sv = 0;
    for (var i = secs.length - 1; i >= 0 && secs[i].t > now - sec; i--) sel.forEach(function (id) { var r = secs[i].v[id]; if (r) { bv += r.bv; sv += r.sv; } });
    return { bv: bv, sv: sv };
  }
  function renderCvd() {
    var t = w(), s = series(), cv = sizeCanvas($("fl-cvd")), g = cv.g, accent = cssVar("--accent"), fg = cssVar("--fg"), line = cssVar("--line");
    g.strokeStyle = line; g.lineWidth = 1; for (var k = 1; k < 4; k++) { var y = Math.round(cv.h * k / 4) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(cv.w, y); g.stroke(); }
    var bars = s.bars.filter(function (b) { return b.p > 0; });
    function plot(get, color, dash, width) {
      if (bars.length < 2) return;
      var vals = bars.map(get), mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), span = mx - mn || 1;
      g.beginPath(); g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = width;
      vals.forEach(function (v, i) { var x = i / Math.max(vals.length - 1, 1) * cv.w, y = 8 + (1 - (v - mn) / span) * (cv.h - 16); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke(); g.setLineDash([]);
    }
    var xs = cvdX ? xSeries() : null, spotC = cssVar("--pa");
    if (xs) bars = xs.bars;
    if (bars.length < 2) { g.fillStyle = cssVar("--muted"); g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, cv.w / 2, cv.h / 2); }
    plot(function (b) { return b.p; }, fg, [4, 3], 1.2);
    // Each CVD on its own scale: the perpetual's volume is usually several times the spot's.
    if (xs) { plot(function (b) { return b[xs.spot.cvd]; }, spotC, [], 2); plot(function (b) { return b[xs.perp.cvd]; }, accent, [], 2); }
    else plot(function (b) { return b.cvd; }, accent, [], 2);
    renderCvdX(xs, t, spotC, accent);
    var cvdEl = $("fl-k-cvd"); cvdEl.textContent = (s.cvd < 0 ? "−" : s.cvd > 0 ? "+" : "") + fmtSize(Math.abs(s.cvd)) + " " + base; cvdEl.className = "num " + (s.cvd > 0 ? "up" : s.cvd < 0 ? "down" : "");
    [[300, "fl-k-5"], [900, "fl-k-15"]].forEach(function (x) { var st = windowStats(x[0]), tot = st.bv + st.sv; $(x[1]).textContent = tot > 0 ? pctText(st.bv / tot, 0) + " / " + pctText(st.sv / tot, 0) : "—"; });
    // Divergence: over the last 60 s the price moved at least 3 bp one way while the CVD moved the other way by a real share of the volume.
    var flag = $("fl-div"), now = Math.floor(Date.now() / 1000), sel = selected();
    if (!s.primary || Date.now() - started < 60000) { flag.className = "flag muted"; flag.textContent = t.divWait; return; }
    var p0 = 0, p1 = 0, dc = 0, vol = 0;
    secs.forEach(function (rec) {
      var r = rec.v[s.primary];
      if (r && rec.t <= now - 60) p0 = r.p;
      if (r) p1 = r.p;
      if (rec.t > now - 60) sel.forEach(function (id) { var x = rec.v[id]; if (x) { dc += x.bv - x.sv; vol += x.bv + x.sv; } });
    });
    var dp = p0 > 0 ? p1 / p0 - 1 : 0;
    if (Math.abs(dp) >= 0.0003 && vol > 0 && Math.abs(dc) >= vol * 0.1 && (dp > 0) !== (dc > 0)) { flag.className = "flag on"; flag.textContent = "⚠ " + fill(dp > 0 ? t.divUp : t.divDown, { p: pctText(dp) }); }
    else { flag.className = "flag muted"; flag.textContent = t.divNone; }
  }

  // The legend and the reading of the comparison: over the bars shown, which side's net buying or selling (as a share
  // of its own volume) goes with the price move.
  var cvdLegKey = "";
  function renderCvdX(xs, t, spotC, perpC) {
    var lg = $("fl-cvd-legend"), key = (xs ? "x" : "s") + lang();
    if (lg && key !== cvdLegKey) {
      cvdLegKey = key; lg.textContent = "";
      (xs ? [[spotC, t.cvdSpot], [perpC, t.cvdPerp], [null, t.priceLegend]] : [[perpC, t.cvdLegend], [null, t.priceLegend]]).forEach(function (x) {
        var sp = document.createElement("span"), i = document.createElement("i"), tx = document.createElement("span");
        if (x[0]) i.style.background = x[0]; else i.className = "p"; tx.textContent = x[1]; sp.appendChild(i); sp.appendChild(tx); lg.appendChild(sp);
      });
    }
    var el = $("fl-lead"); if (!el) return;
    el.hidden = !xs; if (!xs) return;
    var b = xs.bars, sh = function (o) { return o.vol > 0 ? o.net / o.vol : null; }, s = sh(xs.spot), f = sh(xs.perp);
    var src = fill(t.cvdXSrc, { s: (MARKET === "futures" ? Object.keys(xLive) : selected()).map(function (id) { return NAME[id]; }).join(", ") || "—", f: (MARKET === "futures" ? selected() : Object.keys(xLive)).map(function (id) { return NAME[id]; }).join(", ") || "—" });
    if (b.length < 2 || s == null || f == null) { el.textContent = t.cvdXWait + " " + src; return; }
    var dp = b[0].p > 0 ? b[b.length - 1].p / b[0].p - 1 : 0, txt;
    function pc(x) { return (x > 0 ? "+" : x < 0 ? "−" : "") + pctText(Math.abs(x), 0); }
    var nums = fill(t.cvdXNums, { s: pc(s), f: pc(f) });
    if (Math.abs(dp) < 0.001) txt = fill(t.cvdXFlat, { n: nums });
    else {
      var up = dp > 0, sOk = up ? s > 0.02 : s < -0.02, fOk = up ? f > 0.02 : f < -0.02, lead;
      if (sOk && fOk) lead = Math.abs(s) >= Math.abs(f) ? t.cvdXSpotLead : t.cvdXPerpLead;
      else if (sOk) lead = t.cvdXSpotOnly; else if (fOk) lead = t.cvdXPerpOnly; else lead = t.cvdXNone;
      txt = fill(up ? t.cvdXUp : t.cvdXDown, { p: pctText(Math.abs(dp)), n: nums }) + " " + fill(lead, { dir: up ? t.cvdXBuying : t.cvdXSelling });
    }
    el.textContent = txt + " " + src;
  }

  panel("cvd", { card: "c-cvd", sizes: ["1x1", "1x2", "2x1", "2x2"], jobs: [[500, renderCvd]], help: "cvd", lib: ["cvd"] });
