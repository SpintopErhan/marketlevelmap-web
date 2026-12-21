  // ─── Page state ──────────────────────────────────────────────────────────
  var zones = [], step = 0, stepIdx = 1, steps = [], cvdInt = 5, tapeMin = 0, digits = null, ladder = null, tapeRows = null;

  function niceStep(x) { var e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; }
  function nextStep(s) { var e = Math.pow(10, Math.floor(Math.log10(s) + 1e-9)), f = Math.round(s / e); return (f === 1 ? 2 : f === 2 ? 5 : 10) * e; }
  function decimals(x) { return Math.max(0, -Math.floor(Math.log10(x) + 1e-9)); }
  function stepDigits() { return Math.max(digits || 0, decimals(step)); }
  function fmtPrice(p, d) { return nf(p, d == null ? (digits == null ? 2 : digits) : d); }
  function lastPrice(bs) { var l = trades.length ? trades[trades.length - 1] : null; return bs ? bs.mid : l ? l.p : 0; }
  function fmtSize(q) { var a = Math.abs(q); return nf(q, a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 3 : 4); }
  function compact(v) { return Number(v).toLocaleString(locale(), { notation: "compact", maximumFractionDigits: v >= 1e6 ? 2 : 0 }); }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888"; }

  // Grouping steps from 0.005% of the price up to one whose rows reach the deepest book on show (user 2026-12-16:
  // as far as the exchanges give); each option says how far its rows reach. Rebuilt when a book grows deeper.
  var stepsReach = 0;
  function setupSteps(mid, reach) {
    var s = niceStep(mid * 0.00005); steps = [s];
    while (steps.length < 4 || (steps[steps.length - 1] * ROWS < reach * mid && steps.length < 16)) steps.push(nextStep(steps[steps.length - 1]));
    stepsReach = reach; stepIdx = Math.min(stepIdx, steps.length - 1); step = steps[stepIdx];
    var sel = $("fl-group"); sel.textContent = "";
    steps.forEach(function (v, i) { var o = document.createElement("option"), r = v * ROWS / mid; o.value = i; o.textContent = nf(v, decimals(v)) + "  ·  ±" + pctText(r, r < 0.01 ? 2 : r < 0.1 ? 1 : 0); if (i === stepIdx) o.selected = true; sel.appendChild(o); });
  }

  // Combined book: each venue's levels are scaled by primaryMid/venueMid (so USD and USDT books line up), then bucketed.
  function bookState() {
    var vs = bookVenues(); if (!vs.length) return null;
    var pm = vs[0].best().mid, out = { mid: pm, top: vs[0].best(), venues: [] };
    vs.forEach(function (v) { var b = v.best(), k = pm / b.mid; out.venues.push({ v: v, k: k, cover: Math.min((pm - b.low * k) / pm, (b.high * k - pm) / pm) }); });
    return out;
  }
  function sideSums(bs, x) {
    var b = 0, a = 0, n = 0;
    bs.venues.forEach(function (o) {
      if (o.cover < x * 0.98) return; n++;
      var lo = bs.mid * (1 - x), hi = bs.mid * (1 + x);
      o.v.bids.forEach(function (q, p) { p *= o.k; if (p >= lo && p <= bs.mid) b += q; });
      o.v.asks.forEach(function (q, p) { p *= o.k; if (p <= hi && p >= bs.mid) a += q; });
    });
    return n ? { b: b, a: a } : null;
  }

  // The zone type at a price range ("support"/"resistance"), plus " conf" when zones of two or more timeframes overlap there.
  function zoneAt(lo, hi) { var type = "", tfs = {}; for (var i = 0; i < zones.length; i++) { var z = zones[i]; if (hi >= z.low && lo <= z.high) { if (!type) type = z.type; tfs[z.tf] = 1; } } return type ? type + (Object.keys(tfs).length > 1 ? " conf" : "") : ""; }
  // Support or resistance at the price (user 2026-12-15: only where the price entered the zone): below it support,
  // above it resistance, inside it the side the report gives (the side it entered from).
  function retype(p) { if (p > 0) zones.forEach(function (z) { z.type = MarketUI.zoneSide({ low: z.low, high: z.high, type: z.reportType || z.type }, p); }); }
  function tfTag(z) { return z && z.tf ? (z.conf && z.conf.length > 1 ? z.conf.join("+") : z.tf) : ""; }


  // ─── Panels ──────────────────────────────────────────────────────────────
  // Every card on the board is defined once, by the file that draws it: panel(key, { … }). A panel that is not in
  // this market's script (the futures panels in spot and the other way round) simply does not exist here.
  //   card   the card's element id
  //   sizes  the sizes offered in the layout editor (columns×rows); the first is used when the market's default
  //          layout does not list the panel
  //   jobs   [[rate ms, draw(bs)], …]: run by the scheduler at that rate while the card is shown and on screen
  //          (none for panels that keep their own timer: heatmap, liquidation map, scanner)
  //   help   its section in the help dialog; lib: library concepts linked from that section (LIB)
  // The page's layout (sizes, order, hidden panels), the scheduler, the "?" buttons and the help dialog all read
  // this list; the personal board will too.
  var PANEL = {}, PANEL_KEYS = [];
  function panel(k, o) { o.key = k; o.jobs = o.jobs || []; o.sizes = o.sizes || ["1x1"]; PANEL[k] = o; PANEL_KEYS.push(k); }
