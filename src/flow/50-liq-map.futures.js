  // ─── Liquidation map (estimate) ──────────────────────────────────────────
  // Where open positions would be liquidated (user 2026-12-16), estimated the way the usual liquidation heatmaps are:
  // no exchange publishes positions. A rise in open interest over a bar is new positions, as many long as short,
  // opened at the bar's average price and spread over an assumed leverage mix; each part's liquidation price is
  // entry × (1 ∓ 1/leverage ± maintenance margin). A level lives until a later bar trades through it (it is then
  // liquidated); a fall in open interest shrinks every open level in proportion (positions closed). Sources: Bybit's
  // and Gate's open-interest history, plus Binance's where it is reachable (OKX's refuses browser requests; Bitget gives
  // only the current value).
  var LM_LEV = [[5, 0.1], [10, 0.3], [25, 0.3], [50, 0.2], [100, 0.1]], LM_MM = 0.005;
  var LM_RANGE = { 1: { sec: 300, by: "5min", bk: "5", bn: "5m" }, 7: { sec: 1800, by: "30min", bk: "30", bn: "30m" }, 30: { sec: 3600, by: "1h", bk: "60", bn: "1h" } }; // bn: Binance and Gate
  // Zoom (user 2026-12-16): the share of the price range shown, around the price; the grid is rebuilt for it.
  var LM_ZOOM = [1, 0.7, 0.5, 0.35, 0.25, 0.15];
  var lm = { days: 7, gen: 0, res: null, at: 0, busy: false, src: [], zoom: 1 };
  try { var lmz = +localStorage.getItem("mlm-flow-lmapz"); if (LM_ZOOM.indexOf(lmz) >= 0) lm.zoom = lmz; } catch (e) {}
  try { var lmd = +localStorage.getItem("mlm-flow-lmap"); if (LM_RANGE[lmd]) lm.days = lmd; } catch (e) {}
  function lmJson(u) { return fetch(u, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  // Bars with the open interest at their start and its change over them: [{ t (ms), h, l, c, oi, d }], oldest first.
  function lmJoin(k, oi) {
    var m = new Map(); oi.forEach(function (x) { if (x[1] > 0) m.set(x[0], x[1]); });
    k = k.filter(function (r) { return r[1] > 0 && r[2] > 0 && r[3] > 0; }).sort(function (a, b) { return a[0] - b[0]; });
    var st = k.length > 1 ? k[1][0] - k[0][0] : 0, out = [];
    k.forEach(function (r) { var a = m.get(r[0]), b = m.get(r[0] + st); if (a > 0) out.push({ t: r[0], h: r[1], l: r[2], c: r[3], oi: a, d: b > 0 ? b - a : 0 }); });
    return out.length > 10 ? out : null;
  }
  function lmBybit(R, n) {
    var sym = base + "USDT", oi = [];
    function page(cur, left) {
      return lmJson("https://api.bybit.com/v5/market/open-interest?category=linear&symbol=" + sym + "&intervalTime=" + R.by + "&limit=200" + (cur ? "&cursor=" + encodeURIComponent(cur) : "")).then(function (d) {
        var r = d && d.result; if (!r || !Array.isArray(r.list)) return;
        r.list.forEach(function (x) { oi.push([+x.timestamp, +x.openInterest]); });
        if (left > 1 && r.nextPageCursor && r.list.length) return page(r.nextPageCursor, left - 1);
      });
    }
    return Promise.all([page("", Math.ceil((n + 1) / 200)), lmJson("https://api.bybit.com/v5/market/kline?category=linear&symbol=" + sym + "&interval=" + R.bk + "&limit=" + Math.min(1000, n))]).then(function (x) {
      var k = x[1] && x[1].result && x[1].result.list; if (!Array.isArray(k)) return null;
      return lmJoin(k.map(function (r) { return [+r[0], +r[2], +r[3], +r[4]]; }), oi);
    });
  }
  function lmBinance(R, n) {
    var sym = base + "USDT", from = Date.now() - n * R.sec * 1000 + 60000, oi = [];
    function page(st, left) {
      return lmJson(BF + "/futures/data/openInterestHist?symbol=" + sym + "&period=" + R.bn + "&limit=500&startTime=" + st).then(function (d) {
        if (!Array.isArray(d) || !d.length) return;
        d.forEach(function (x) { oi.push([+x.timestamp, +x.sumOpenInterest]); });
        if (left > 1 && d.length === 500) return page(+d[d.length - 1].timestamp + 1, left - 1);
      });
    }
    return Promise.all([page(from, Math.ceil(n / 500) + 1), lmJson(BF + "/fapi/v1/klines?symbol=" + sym + "&interval=" + R.bn + "&limit=" + Math.min(1500, n) + "&startTime=" + from)]).then(function (x) {
      return Array.isArray(x[1]) ? lmJoin(x[1].map(function (r) { return [+r[0], +r[2], +r[3], +r[4]]; }), oi) : null;
    });
  }
  // Gate: open interest in contracts (× the contract's quanto multiplier, in base), times in seconds.
  function lmGate(R, n) {
    var c = base + "_USDT", G = "https://api.gateio.ws/api/v4/futures/usdt/";
    return Promise.all([lmJson(G + "contracts/" + c), lmJson(G + "contract_stats?contract=" + c + "&interval=" + R.bn + "&limit=" + (n + 1)), lmJson(G + "candlesticks?contract=" + c + "&interval=" + R.bn + "&limit=" + n)]).then(function (x) {
      var mult = x[0] && +x[0].quanto_multiplier; if (!(mult > 0) || !Array.isArray(x[1]) || !Array.isArray(x[2])) return null;
      return lmJoin(x[2].map(function (r) { return [+r.t * 1000, +r.h, +r.l, +r.c]; }), x[1].map(function (r) { return [+r.time * 1000, +r.open_interest * mult]; }));
    });
  }
  // The model over a common column grid: levels { p, q, s (1 long, −1 short), b, e (−1 while open), v } and, per
  // venue, the factor by which falls in open interest have shrunk its levels at each column.
  function lmModel(sets, sec) {
    var ms = sec * 1000, t0 = Infinity, t1 = 0;
    sets.forEach(function (bars) { t0 = Math.min(t0, bars[0].t); t1 = Math.max(t1, bars[bars.length - 1].t); });
    var N = Math.round((t1 - t0) / ms) + 1, levels = [], F = [], px = new Array(N).fill(0), lo = Infinity, hi = 0;
    sets.forEach(function (bars, v) {
      var f = 1, open = [], Fv = new Float64Array(N);
      bars.forEach(function (b) {
        var c = Math.round((b.t - t0) / ms); if (c < 0 || c >= N) return;
        if (!px[c]) px[c] = b.c; if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h;
        open = open.filter(function (L) { var hit = L.s > 0 ? b.l <= L.p : b.h >= L.p; if (hit) L.e = c; return !hit; });
        if (b.d > 0) {
          var e = (b.h + b.l + b.c) / 3;
          LM_LEV.forEach(function (x) { [1, -1].forEach(function (s) { var L = { p: e * (1 - s / x[0] + s * LM_MM), q: b.d * x[1] / f, s: s, b: c, e: -1, v: v }; open.push(L); levels.push(L); }); });
        } else if (b.d < 0) f *= Math.max(0, (b.oi + b.d) / b.oi);
        Fv[c] = f;
      });
      for (var j = 0, last = 1; j < N; j++) { if (Fv[j]) last = Fv[j]; else Fv[j] = last; }
      F.push(Fv);
    });
    for (var j = 1; j < N; j++) if (!px[j]) px[j] = px[j - 1];
    return { N: N, t0: t0, sec: sec, levels: levels, F: F, px: px, lo: lo, hi: hi };
  }
  function lmLoad() {
    var R = LM_RANGE[lm.days], n = Math.round(lm.days * 86400 / R.sec), gen = ++lm.gen;
    lm.busy = true; lm.at = Date.now(); drawLmap();
    Promise.all([lmBybit(R, n), lmBinance(R, n), lmGate(R, n)].map(function (p) { return p.catch(function () { return null; }); })).then(function (x) {
      if (gen !== lm.gen) return;
      var sets = [], src = [];
      ["Bybit", "Binance", "Gate"].forEach(function (name, i) { if (x[i]) { sets.push(x[i]); src.push(name); } });
      lm.busy = false; lm.src = src; lm.res = sets.length ? lmModel(sets, R.sec) : null; lm.grid = null; drawLmap();
    });
  }
  function drawLmap() {
    var c = $("fl-lmap"), card = $("c-lmap"); if (!c || !card || document.hidden || !visible("lmap")) return;
    var t = w(), cv = sizeCanvas(c), g = cv.g, note = $("fl-lmap-note"), m = lm.res;
    $("fl-lmap-src").textContent = lm.src.length ? lm.src.join(" · ") : "";
    if (!m) {
      g.fillStyle = cssVar("--muted"); g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(lm.busy ? t.waiting : t.lmNone, cv.w / 2, cv.h / 2);
      note.textContent = lm.busy ? "" : t.lmNone; return;
    }
    rampSet = lightTheme() ? RAMP_L : RAMP;
    var AX = 62, PW = Math.min(90, Math.max(40, cv.w * 0.1)), W = Math.max(50, cv.w - AX - PW - 4), H = Math.max(40, cv.h - 16), N = m.N;
    var cur = m.px[N - 1], span = m.hi - m.lo, pad = Math.max(span * 0.25, cur * 0.03), top = m.hi + pad, bot = Math.max(0, m.lo - pad);
    if (lm.zoom < 1) { var half = Math.max(top - cur, cur - bot) * lm.zoom; top = cur + half; bot = Math.max(0, cur - half); }
    var Rr = Math.max(40, Math.min(260, Math.round(H / 2)));
    // The grid (columns × price rows) is rebuilt only when the data or the row count changes.
    if (!lm.grid || lm.grid.R !== Rr || lm.grid.z !== lm.zoom) {
      var grid = new Float32Array(N * Rr), prof = { l: new Float64Array(Rr), s: new Float64Array(Rr) };
      m.levels.forEach(function (L) {
        var r = Math.floor((top - L.p) / (top - bot) * Rr); if (r < 0 || r >= Rr) return;
        var end = L.e < 0 ? N - 1 : L.e, Fv = m.F[L.v], o = r * N;
        for (var j = L.b; j <= end; j++) grid[o + j] += L.q * Fv[j];
        if (L.e < 0) (L.s > 0 ? prof.l : prof.s)[r] += L.q * Fv[N - 1];
      });
      var nz = []; for (var i = 0; i < grid.length; i += 3) if (grid[i] > 0) nz.push(grid[i]);
      nz.sort(function (a, b) { return a - b; });
      var mx = nz.length ? nz[Math.floor(nz.length * 0.985)] : 1, img = document.createElement("canvas"); img.width = N; img.height = Rr;
      var ig = img.getContext("2d"), id = ig.createImageData(N, Rr);
      for (var k = 0; k < grid.length; k++) { if (!(grid[k] > 0)) continue; var col = ramp(Math.pow(Math.min(1, grid[k] / mx), 0.75)); id.data[k * 4] = col[0]; id.data[k * 4 + 1] = col[1]; id.data[k * 4 + 2] = col[2]; id.data[k * 4 + 3] = col[3]; }
      ig.putImageData(id, 0, 0);
      lm.grid = { R: Rr, img: img, prof: prof, top: top, bot: bot, theme: rampSet, z: lm.zoom };
    }
    var G = lm.grid; top = G.top; bot = G.bot;
    // The live price (the page's last trade, else its book) carries the line to the right edge and sits on the axis.
    var bsL = heat.length ? null : bookState(), live = heat.length ? heat[heat.length - 1].l : bsL ? bsL.mid : 0;
    if (live > 0) cur = live;
    function Y(p) { return (top - p) / (top - bot) * H; }
    g.fillStyle = cssVar("--panel-2"); g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true; g.drawImage(G.img, 0, 0, W, H);
    // Price (clipped to the map when zoomed in).
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.beginPath(); g.strokeStyle = cssVar("--fg"); g.lineWidth = 1.4;
    m.px.forEach(function (p, j) { var x = (j + 0.5) / N * W, y = Y(p); if (j) g.lineTo(x, y); else g.moveTo(x, y); });
    if (live > 0) g.lineTo(W, Y(live)); g.stroke(); g.restore();
    // Profile of what is still open: long liquidations (below the price) and short ones (above).
    var pm = 0, rh = H / G.R; for (var r = 0; r < G.R; r++) pm = Math.max(pm, G.prof.l[r], G.prof.s[r]);
    var best = { l: [0, 0], s: [0, 0] };
    for (r = 0; r < G.R; r++) {
      var pr = top - (r + 0.5) / G.R * (top - bot);
      [["l", cssVar("--down")], ["s", cssVar("--up")]].forEach(function (x) {
        var q = G.prof[x[0]][r]; if (!(q > 0) || !(pm > 0)) return;
        g.fillStyle = x[1]; g.globalAlpha = 0.75; g.fillRect(W + 2, r * rh, Math.max(1, q / pm * (PW - 4)), Math.max(1, rh - 0.5)); g.globalAlpha = 1;
        if (x[0] === "l" && pr < cur && q > best.l[1]) best.l = [pr, q]; if (x[0] === "s" && pr > cur && q > best.s[1]) best.s = [pr, q];
      });
    }
    // Price axis and the current price.
    var ax = W + PW + 4, st = niceStep((top - bot) / Math.max(3, Math.floor(H / 48))), d = decimals(st);
    g.font = "11px Inter, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    var yc = Y(cur);
    for (var p = Math.ceil(bot / st) * st; p <= top; p += st) { var y = Y(p); if (Math.abs(y - yc) < 14 || y < 6 || y > H - 6) continue; g.fillStyle = cssVar("--muted"); g.fillText(fmtPrice(p, d), ax + 4, y); g.fillStyle = cssVar("--line"); g.fillRect(ax, Math.round(y), 3, 1); }
    if (yc >= 0 && yc <= H) { g.fillStyle = cssVar("--fg"); g.fillRect(ax, yc - 8, AX, 16); g.fillStyle = cssVar("--panel"); g.font = "bold 11px Inter, system-ui, sans-serif"; g.fillText(fmtPrice(cur, d), ax + 4, yc); }
    // Time.
    g.textBaseline = "alphabetic"; g.font = "11px Inter, system-ui, sans-serif"; g.fillStyle = cssVar("--muted");
    var span2 = N * m.sec; g.textAlign = "left"; g.fillText(bgDate(m.t0 / 1000, span2), 2, cv.h - 3);
    g.textAlign = "center"; g.fillText(bgDate((m.t0 + N / 2 * m.sec * 1000) / 1000, span2), W / 2, cv.h - 3);
    g.textAlign = "right"; g.fillText(t.lmNow, W, cv.h - 3);
    drawCross(g, "fl-lmap", ax, AX, H, function (y) { return top - y / H * (top - bot); }, d);
    note.textContent = fill(t.lmNote, { src: lm.src.join(" + ") }) +
      (best.s[1] > 0 ? " " + fill(t.lmAbove, { p: fmtPrice(best.s[0], d), q: fmtSize(best.s[1]) + " " + base }) : "") +
      (best.l[1] > 0 ? " " + fill(t.lmBelow, { p: fmtPrice(best.l[0], d), q: fmtSize(best.l[1]) + " " + base }) : "");
  }
  function setupLmap() {
    var seg = $("fl-lmap-d"); if (!seg || MARKET !== "futures") return;
    seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(+x.dataset.d === lm.days)); });
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-d]"); if (!b) return; lm.days = +b.dataset.d;
      try { localStorage.setItem("mlm-flow-lmap", String(lm.days)); } catch (_) {}
      this.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); lm.res = null; lmLoad();
    });
    function zoom(dir) {
      var i = Math.max(0, Math.min(LM_ZOOM.length - 1, LM_ZOOM.indexOf(lm.zoom) + dir)); lm.zoom = LM_ZOOM[i];
      try { localStorage.setItem("mlm-flow-lmapz", String(lm.zoom)); } catch (_) {}
      $("fl-lmap-in").disabled = i === LM_ZOOM.length - 1; $("fl-lmap-out").disabled = i === 0; drawLmap();
    }
    $("fl-lmap-in").addEventListener("click", function () { zoom(1); });
    $("fl-lmap-out").addEventListener("click", function () { zoom(-1); });
    zoom(0);
    lmLoad(); trackHover($("fl-lmap"), drawLmap);
    // New bars every five minutes; redraws on resize and theme changes come from the shared timer.
    setInterval(function () { if (!document.hidden && Date.now() - lm.at > 300000) lmLoad(); }, 30000);
    setInterval(function () { if (lm.grid && lm.grid.theme !== (lightTheme() ? RAMP_L : RAMP)) lm.grid = null; drawLmap(); }, 1000);
  }

  panel("lmap", { card: "c-lmap", sizes: ["2x1", "3x1", "4x1", "2x2", "3x2", "4x2"], help: "lmap", lib: ["lmap", "liq"] });
