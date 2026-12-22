/* Interactive analysis chart (Lightweight Charts) built from the public candle data.

   Candles + EMA 20/50/200 come from https://data.marketlevelmap.com/candles/ (format:
   PUBLIC_CHART_CANDLE_DATA_CONTRACT_V1 in the engine repository). Only CLOSED candles exist
   there; the live price is shown as a separate price line, never as a candle. Zones come from
   the active publication's report JSON and are drawn as published — never derived from candles.

   1H/4H open with the last ~2 months and load 2 more months when the user scrolls left;
   1D/1W load their whole history at once (same as the local program).

   Live tail (plan revision 1): R2 holds closed candles written by the local program. What came
   after its last candle — missing closed candles and the forming candle — is fetched from
   Binance in the visitor's browser and only displayed, never stored. The forming candle is
   drawn faded and has no EMA; when it closes the EMA chain advances one step with the same
   formula the engine uses. If Binance is not reachable from this browser the chart stays on
   the R2 candles and the page's existing live price line (MarketFeed, e.g. Coinbase) is used. */
var LiveChart = (function () {
  var DATA = "https://data.marketlevelmap.com/candles/";
  var LIB = "/assets/vendor/lightweight-charts-5.2.1.standalone.production.js"; // kept with the site (Apache 2.0, licence beside it): no outside host
  var STEP = { "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800 };
  var MONTHLY = { "1h": true, "4h": true };
  var PAGE = 2; // monthly files per page = "2 months", like the local chart window
  var ZONE_TAIL_BARS = 5; // zones end this many bars after the last closed candle
  var BINANCE_REST = "https://data-api.binance.vision/api/v3/klines";
  var BINANCE_WS = "wss://data-stream.binance.vision/ws/";
  var EMA_PERIODS = [20, 50, 200];
  // The chart follows the page theme (paper light / paper dark, assets/site.css): every colour comes from pal().
  // Canvas layers read it on each draw; the series and the chart frame are repainted when the theme changes.
  var THEMES = {
    light: { bg: "#fbf9f4", text: "#6b6357", strong: "#29251f", grid: "#efe9dd", border: "#d7cdb9", sep: "#d7cdb9", sepHover: "#cfc5b2",
      up: "#3c7a57", down: "#b3473a", upRgb: "60,122,87", downRgb: "179,71,58", inkRgb: "47,93,124", rustRgb: "176,96,42", mutedRgb: "107,99,87", goldRgb: "168,132,44", pinkRgb: "168,72,122", purpleRgb: "106,85,168", cyanRgb: "47,124,134",
      level: "#2f5d7c", pill: "rgba(251,249,244,0.94)", pillText: "#29251f", tipBorder: "#d7cdb9", tipBg: "rgba(251,249,244,.97)", tipMuted: "#6b6357",
      shadow: "0 6px 18px rgba(60,40,10,.18)", watermark: "rgba(41,37,31,0.06)", watermark2: "rgba(41,37,31,0.08)", halo: "#fbf9f4",
      ema: ["#c0563f", "#2f5d7c", "#a8842c"], avwap: "#29251f", live: "#b0602a", sweep: "#6b6357", cmp: "#5f7f22",
      gold: "#a8842c", pink: "#a8487a", purple: "#6a55a8", orange: "#b0602a", blue: "#2f5d7c", cyan: "#2f7c86", rose: "#a8566e", sand: "#a8842c",
      session: "rgba(47,93,124,0.07)", sessionNote: "rgba(47,93,124,0.10)", sessionText: "#2f5d7c", guide: "rgba(107,99,87,0.55)" },
    dark: { bg: "#23201b", text: "#a39a8b", strong: "#ece6da", grid: "#2c2822", border: "#37322a", sep: "#37322a", sepHover: "#4a443a",
      up: "#6fb08a", down: "#e0786a", upRgb: "111,176,138", downRgb: "224,120,106", inkRgb: "143,179,207", rustRgb: "217,138,78", mutedRgb: "163,154,139", goldRgb: "217,184,92", pinkRgb: "224,122,168", purpleRgb: "169,156,240", cyanRgb: "127,196,200",
      level: "#8fb3cf", pill: "rgba(26,24,20,0.92)", pillText: "#ece6da", tipBorder: "#37322a", tipBg: "rgba(26,24,20,.95)", tipMuted: "#a39a8b",
      shadow: "0 6px 18px rgba(0,0,0,.35)", watermark: "rgba(236,230,218,0.06)", watermark2: "rgba(236,230,218,0.08)", halo: "#23201b",
      ema: ["#e0786a", "#8fb3cf", "#d9b85c"], avwap: "#ece6da", live: "#d98a4e", sweep: "#a39a8b", cmp: "#b5d36b",
      gold: "#d9b85c", pink: "#e07aa8", purple: "#a99cf0", orange: "#d98a4e", blue: "#8fb3cf", cyan: "#7fc4c8", rose: "#d98aa0", sand: "#d9c98c",
      session: "rgba(143,179,207,0.08)", sessionNote: "rgba(143,179,207,0.14)", sessionText: "#8fb3cf", guide: "rgba(163,154,139,0.55)" }
  };
  function lightTheme() {
    var t = document.documentElement.getAttribute("data-theme");
    return t ? t === "light" : !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
  }
  function pal() { return THEMES[lightTheme() ? "light" : "dark"]; }
  function rgba(rgb, a) { return "rgba(" + rgb + "," + a + ")"; }
  var WATERMARK_FONT = "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
  var TAIL_REQUESTS = 2, KLINE_LIMIT = 1000, WS_GIVE_UP = 3;
  var libPromise = null, indexPromise = null;

  function loadLib() {
    if (window.LightweightCharts) return Promise.resolve(window.LightweightCharts);
    if (!libPromise) {
      libPromise = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = LIB; s.async = true;
        s.onload = function () { window.LightweightCharts ? resolve(window.LightweightCharts) : reject(new Error("chart library missing")); };
        s.onerror = function () { libPromise = null; reject(new Error("chart library unavailable")); };
        document.head.appendChild(s);
      });
    }
    return libPromise;
  }

  function getJson(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status + " " + url); return r.json(); });
  }

  function loadIndex() {
    if (!indexPromise) indexPromise = getJson(DATA + "index.json").catch(function (e) { indexPromise = null; throw e; });
    return indexPromise;
  }

  // Exchange sessions (README "Tokenized stocks"): candles/_sessions/<CALENDAR>.json, { sessions: [{ open, close }] } in
  // epoch seconds, oldest first; written by the local program with the tokenized stocks' candles.
  var sessionsPromise = {};
  function loadSessions(calendar) {
    if (!sessionsPromise[calendar]) sessionsPromise[calendar] = getJson(DATA + "_sessions/" + calendar + ".json")
      .then(function (f) { return (f && Array.isArray(f.sessions) ? f.sessions : []).filter(function (x) { return x && x.close > x.open; }); })
      .catch(function () { delete sessionsPromise[calendar]; return []; });
    return sessionsPromise[calendar];
  }
  // Open times of the candles that do not overlap any session ([t, t + step) against [open, close)).
  function offSession(times, step, sessions) {
    var out = [], j = 0;
    for (var i = 0; i < times.length; i++) {
      var t = times[i];
      while (j < sessions.length && sessions[j].close <= t) j++;
      if (!(j < sessions.length && sessions[j].open < t + step)) out.push(t);
    }
    return out;
  }

  var fileCache = {};
  function loadPeriods(pair, tf, names) {
    return Promise.all(names.map(function (name) {
      var url = DATA + pair + "/" + tf + "/" + name + ".json";
      if (!fileCache[url]) fileCache[url] = getJson(url).catch(function (err) { delete fileCache[url]; throw err; });
      return fileCache[url];
    }));
  }

  // Merge candle rows from several files: unique by open time, ascending.
  function mergeRows(existing, files) {
    var byTime = {};
    existing.forEach(function (row) { byTime[row[0]] = row; });
    files.forEach(function (file) { (file.candles || []).forEach(function (row) { byTime[row[0]] = row; }); });
    return Object.keys(byTime).map(Number).sort(function (a, b) { return a - b; }).map(function (t) { return byTime[t]; });
  }

  // ---- Live tail helpers ------------------------------------------------------------------
  // Binance kline → candle row without EMAs: [openSec, open, high, low, close, volume].
  function klineRow(openMs, open, high, low, close, volume) {
    return [Math.round(Number(openMs) / 1000), Number(open), Number(high), Number(low), Number(close), Number(volume)];
  }

  // Continue every EMA from the previous row: ema = a*close + (1-a)*prev, a = 2/(n+1).
  function withEma(previous, row) {
    var out = row.slice(0, 6);
    EMA_PERIODS.forEach(function (period, i) {
      var prev = previous ? previous[6 + i] : null, a = 2 / (period + 1);
      out.push(prev == null ? null : a * out[4] + (1 - a) * prev);
    });
    return out;
  }

  // ---- Zones -------------------------------------------------------------------------------
  // Same palette as the local program's band renderer.
  function palette(zone, inside) {
    var layer = String(zone.layer || "").toUpperCase(), type = zone.type;
    // Price Action FVG (README "Price Action view"): neutral grey, dashed, fading as the gap fills.
    if (layer === "PA_FVG") {
      var left = Math.max(0, Math.min(1, 1 - Number(zone.filledPercent || 0) / 100));
      return { fill: rgba(pal().mutedRgb, (0.05 + 0.11 * left).toFixed(3)), stroke: rgba(pal().mutedRgb, (0.45 + 0.45 * left).toFixed(3)), dash: [4, 3], width: 1.5 };
    }
    // Price Action "no confirmed range" (README "Price Action view"): the last valid range, faded grey and dashed.
    // Price Action Fibonacci (opt-in): the 0.618-0.786 deep pullback band of the current leg, soft gold.
    if (layer === "PA_FIB") return { fill: rgba(pal().goldRgb, 0.10), stroke: rgba(pal().goldRgb, 0.6), dash: [4, 3], width: 1 };
    if (layer === "PA_LAST_VALID") return { fill: rgba(pal().mutedRgb, 0.06), stroke: rgba(pal().mutedRgb, 0.6), dash: [6, 4], width: 1.5 };
    // PA main trend range (README "PA layers"): RH red, EQ blue (dashed edges), RL green, clearly filled.
    if (layer === "PA_RANGE") {
      var rr = type === "resistance" ? pal().downRgb : type === "support" ? pal().upRgb : pal().inkRgb;
      return { fill: rgba(rr, type === "equilibrium" ? 0.16 : 0.22), stroke: rgba(rr, 0.85), dash: type === "equilibrium" ? [4, 3] : [], width: 1 };
    }
    if (layer === "HISTORICAL_BROKEN_CONTEXT") return { fill: rgba(pal().rustRgb, 0.14), stroke: rgba(pal().rustRgb, 0.96), dash: [7, 4], width: 1.5 };
    if (layer === "CANONICAL_EXTENDED") return { fill: rgba(pal().cyanRgb, 0.08), stroke: rgba(pal().cyanRgb, 0.95), dash: [10, 5], width: 1.5 };
    if (layer === "SINGLETON_SWING_CONTEXT") return { fill: rgba(pal().purpleRgb, 0.12), stroke: rgba(pal().purpleRgb, 0.98), dash: [2, 5], width: 1.5 };
    if (layer === "RECENT") return type === "support"
      ? { fill: rgba(pal().goldRgb, 0.12), stroke: rgba(pal().goldRgb, 0.98), dash: [4, 3], width: 1.5 }
      : { fill: rgba(pal().pinkRgb, 0.12), stroke: rgba(pal().pinkRgb, 0.98), dash: [4, 3], width: 1.5 };
    // Critical Zones: support in the theme's muted green, resistance in its muted red (the paper palette's up / down),
    // so the two sides read apart at a glance. A zone without a side keeps the CZ rust. The zone the price is inside
    // is drawn stronger.
    var P = pal(), rgb = type === "support" ? P.upRgb : type === "resistance" ? P.downRgb : P.rustRgb;
    if (inside) return { fill: rgba(rgb, 0.24), stroke: rgba(rgb, 0.95), dash: [], width: 1.5 };
    return { fill: rgba(rgb, 0.13), stroke: rgba(rgb, 0.7), dash: [], width: 1 };
  }

  // Support or resistance of a Critical Zone (user 2026-12-15: only where the price entered it): below the price
  // support, above it resistance; inside it, the side of the last candle that stood wholly outside it (it came from
  // there). No candle outside: the report's type.
  function zoneSide(zone, bars, price) {
    var low = Number(zone.low), high = Number(zone.high);
    if (!(price > 0)) return zone.type;
    if (high < price) return "support";
    if (low > price) return "resistance";
    for (var i = bars.length - 1; i >= 0; i--) {
      var bar = bars[i];
      if (bar.close == null) continue;
      if (Number(bar.low) > high) return "support";
      if (Number(bar.high) < low) return "resistance";
    }
    return zone.type;
  }

  // Where a zone starts on the loaded candles. "unknown": no formedAt (decision B: drawn from the
  // first loaded candle with a faded, dashed left edge). "clipped": its start is older than what is
  // loaded, so no left edge is drawn until the user scrolls back to it.
  // startAt (first structural evidence) wins over formedAt (confirmation); a box that starts at
  // its first evidence opens START_PADDING_BARS candles earlier so that candle sits inside it.
  // The local program draws with the same rule.
  var START_PADDING_BARS = 3;
  // Critical Zones are drawn across the whole chart, like the local program: a zone is a price area, and its age is in
  // the zone table ("Formed"). Price Action layers keep their own starts.
  function czZone(zone) { return !zone.layer && !zone.line && !zone.fibLine; }
  function zoneStart(zone, times) {
    var first = times[0];
    if (czZone(zone)) return { time: first, edge: "clipped" };
    var evidence = Date.parse(zone.startAt || "");
    var formed = isFinite(evidence) ? evidence : Date.parse(zone.formedAt || "");
    if (!isFinite(formed)) return { time: first, edge: "unknown" };
    var seconds = Math.floor(formed / 1000);
    if (seconds < first) return { time: first, edge: "clipped" };
    for (var i = 0; i < times.length; i++) if (times[i] >= seconds) {
      if (!isFinite(evidence)) return { time: times[i], edge: "solid" };
      var padded = i - START_PADDING_BARS;
      return padded < 0 ? { time: first, edge: "clipped" } : { time: times[padded], edge: "solid" };
    }
    return null; // formed after the last loaded candle: nothing to draw yet
  }

  // Price Action structure (README "Price Action view"): BOS soft lavender dashed, CHoCH pink-violet solid,
  // a short line from the broken swing's candle to the break candle with a label in the middle.
  function drawStructureLine(ctx, timeScale, series, zone, start, times) {
    var endSeconds = Math.floor(Date.parse(zone.endAt || "") / 1000), end = null;
    for (var i = 0; i < times.length; i++) if (times[i] >= endSeconds) { end = times[i]; break; }
    if (end === null) return;
    var x0 = timeScale.timeToCoordinate(start.time), x1 = timeScale.timeToCoordinate(end), y = series.priceToCoordinate(Number(zone.low));
    if (x0 === null || x1 === null || y === null || x1 <= x0) return;
    var choch = zone.kind === "CHOCH", color = choch ? pal().pink : pal().blue;
    y = Math.round(y) + 0.5;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = choch ? 2 : 1.25; ctx.setLineDash(choch ? [] : [5, 3]);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = (choch ? "700 " : "600 ") + "11px " + WATERMARK_FONT; ctx.textBaseline = "middle";
    var w = ctx.measureText(zone.label).width + 10, h = 16, left = (x0 + x1) / 2 - w / 2;
    ctx.fillStyle = pal().pill; ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(left, y - h / 2, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.fillText(zone.label, left + 5, y + 0.5);
    ctx.restore();
  }

  // Price Action Fibonacci level line: thin, from the protected swing to the zones' right edge, with its ratio
  // at the right end (0 and 1 solid, 0.5 dashed).
  function drawFibLine(ctx, timeScale, series, zone, start, right) {
    var x0 = timeScale.timeToCoordinate(start.time), y = series.priceToCoordinate(Number(zone.low));
    if (x0 === null || y === null || x0 >= right) return;
    y = Math.round(y) + 0.5; x0 = Math.max(x0, -2);
    ctx.strokeStyle = rgba(pal().goldRgb, 0.75); ctx.lineWidth = 1; ctx.setLineDash(zone.dashed ? [4, 4] : []);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(right, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = "600 11px " + WATERMARK_FONT; ctx.textBaseline = "bottom"; ctx.textAlign = "right";
    ctx.fillStyle = rgba(pal().goldRgb, 0.95); ctx.fillText(zone.label, right - 4, y - 2); ctx.textAlign = "left";
  }

  // Price Action structure points (README "Price Action view"): bold main HH / HL / LH / LL labels, faint internal
  // ones (switchable) and a thin dotted next-BOS line, all from the report's structure.points.
  function POINT_COLOR(layer, label) { var P = pal(), up = label === "HH" || label === "HL"; return rgba(up ? P.upRgb : P.downRgb, layer === "internal" ? 0.6 : 1); }
  function snapTime(iso, times) {
    var seconds = Math.floor(Date.parse(iso || "") / 1000);
    for (var i = 0; i < times.length; i++) if (times[i] >= seconds) return times[i] === seconds ? times[i] : null;
    return null;
  }
  function PointsPrimitive(getTimes) { this.points = null; this.showInternal = true; this.getTimes = getTimes; this.chart = null; this.series = null; this.requestUpdate = null; }
  PointsPrimitive.prototype.attached = function (p) { this.chart = p.chart; this.series = p.series; this.requestUpdate = p.requestUpdate; };
  PointsPrimitive.prototype.detached = function () { this.chart = this.series = this.requestUpdate = null; };
  PointsPrimitive.prototype.update = function () { if (this.requestUpdate) this.requestUpdate(); };
  PointsPrimitive.prototype.updateAllViews = function () {};
  PointsPrimitive.prototype.paneViews = function () {
    var self = this;
    return [{
      zOrder: function () { return "top"; },
      renderer: function () {
        return {
          draw: function (target) {
            if (!self.chart || !self.series || !self.points) return;
            var timeScale = self.chart.timeScale(), times = self.getTimes();
            target.useMediaCoordinateSpace(function (scope) {
              var ctx = scope.context, width = scope.mediaSize.width;
              var labels = (self.points.main || []).map(function (p) { return { p: p, layer: "main" }; });
              if (self.showInternal) labels = labels.concat((self.points.internal || []).map(function (p) { return { p: p, layer: "internal" }; }));
              ctx.textAlign = "center";
              labels.forEach(function (item) {
                var p = item.p, time = p.label ? snapTime(p.time, times) : null;
                if (time === null) return;
                var x = timeScale.timeToCoordinate(time), y = self.series.priceToCoordinate(Number(p.price));
                if (x === null || y === null) return;
                ctx.font = (item.layer === "main" ? "bold 11px " : "8px ") + "sans-serif";
                ctx.fillStyle = POINT_COLOR(item.layer, p.label);
                ctx.textBaseline = p.kind === "high" ? "bottom" : "top";
                ctx.fillText(p.label, x, y + (p.kind === "high" ? -6 : 6));
              });
              var next = self.points.nextBos;
              if (!next || !(Number(next.price) > 0)) return;
              var seconds = Math.floor(Date.parse(next.time || "") / 1000), start = null;
              for (var i = 0; i < times.length; i++) if (times[i] >= seconds) { start = times[i]; break; }
              var x0 = start === null ? null : timeScale.timeToCoordinate(start), y = self.series.priceToCoordinate(Number(next.price));
              if (y === null) return;
              var end = timeScale.logicalToCoordinate(times.length - 1 + ZONE_TAIL_BARS), right = end === null ? width : Math.min(width, end);
              ctx.strokeStyle = pal().blue; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
              ctx.beginPath(); ctx.moveTo(Math.max(0, x0 === null ? 0 : x0), y); ctx.lineTo(right, y); ctx.stroke(); ctx.setLineDash([]);
              ctx.font = "10px sans-serif"; ctx.fillStyle = pal().blue; ctx.textAlign = "right"; ctx.textBaseline = "bottom";
              ctx.fillText(self.nextLabel || "Next BOS", right - 4, y - 2);
            });
          }
        };
      }
    }];
  };

  // Supertrend line: drawn here rather than as line series, so a segment joins only two candles of the same direction
  // (line series join across whitespace, which drew the line through the turns).
  // Index range of time-sorted points inside the visible time range, with one point of margin on each side so lines
  // still run to the chart's edges. Drawing only these keeps a frame's work to what is on screen.
  function visibleSpan(points, ts) {
    var n = points.length, vr = ts.getVisibleRange();
    if (!vr || typeof vr.from !== "number") return [0, n];
    var lo = 0, hi = n; while (lo < hi) { var m = (lo + hi) >> 1; if (points[m].time < vr.from) lo = m + 1; else hi = m; }
    var a = Math.max(0, lo - 1); lo = a; hi = n;
    while (lo < hi) { var k = (lo + hi) >> 1; if (points[k].time <= vr.to) lo = k + 1; else hi = k; }
    return [a, Math.min(n, lo + 1)];
  }
  function TrendLinePrimitive() { this.points = []; this.chart = null; this.series = null; this.requestUpdate = null; }
  TrendLinePrimitive.prototype.attached = function (p) { this.chart = p.chart; this.series = p.series; this.requestUpdate = p.requestUpdate; };
  TrendLinePrimitive.prototype.detached = function () { this.chart = this.series = this.requestUpdate = null; };
  TrendLinePrimitive.prototype.set = function (points) { this.points = points || []; if (this.requestUpdate) this.requestUpdate(); };
  TrendLinePrimitive.prototype.updateAllViews = function () {};
  TrendLinePrimitive.prototype.paneViews = function () {
    var self = this;
    return [{
      zOrder: function () { return "normal"; },
      renderer: function () {
        return { draw: function (target) {
          if (!self.chart || !self.series || self.points.length < 2) return;
          var ts = self.chart.timeScale();
          var span = visibleSpan(self.points, ts);
          target.useMediaCoordinateSpace(function (scope) {
            // One path per run of the same side and colour (a segment takes the colour of its end point).
            var ctx = scope.context, prev = null, open = null;
            ctx.lineWidth = 2; ctx.lineJoin = "round";
            function flush() { if (open) { ctx.stroke(); open = null; } }
            for (var i = span[0]; i < span[1]; i++) {
              var p = self.points[i], x = ts.timeToCoordinate(p.time), y = self.series.priceToCoordinate(p.value);
              if (x === null || y === null) { flush(); prev = null; continue; }
              if (prev && prev.dir === p.dir) {
                var col = p.color || (p.dir === 1 ? pal().up : pal().down);
                if (open !== col) { flush(); ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); open = col; }
                ctx.lineTo(x, y);
              } else flush();
              prev = { x: x, y: y, dir: p.dir };
            }
            flush();
          });
        } };
      }
    }];
  };

  // Session bands (tokenized stocks, README "Tokenized stocks"): full-height faint bands behind the candles over every
  // run of marked candles, by logical index (row i is logical index i). data.off[i] true = marked (the session is open).
  function SessionPrimitive() { this.data = null; this.chart = null; this.series = null; this.requestUpdate = null; }
  SessionPrimitive.prototype.attached = function (p) { this.chart = p.chart; this.series = p.series; this.requestUpdate = p.requestUpdate; };
  SessionPrimitive.prototype.detached = function () { this.chart = null; this.series = null; this.requestUpdate = null; };
  SessionPrimitive.prototype.set = function (data) { this.data = data; if (this.requestUpdate) this.requestUpdate(); };
  SessionPrimitive.prototype.updateAllViews = function () {};
  SessionPrimitive.prototype.paneViews = function () {
    var self = this;
    return [{
      zOrder: function () { return "bottom"; },
      renderer: function () {
        return { draw: function (target) {
          var d = self.data; if (!self.chart || !d || !d.off || !d.off.length) return;
          var ts = self.chart.timeScale(), vl = ts.getVisibleLogicalRange(); if (!vl) return;
          var lo = Math.max(0, Math.floor(vl.from) - 1), hi = Math.min(d.off.length - 1, Math.ceil(vl.to) + 1);
          var half = (ts.options().barSpacing || 6) / 2;
          target.useMediaCoordinateSpace(function (scope) {
            var ctx = scope.context, h = scope.mediaSize.height; ctx.fillStyle = d.color;
            for (var i = lo; i <= hi; i++) {
              if (!d.off[i]) continue;
              var j = i; while (j + 1 <= hi && d.off[j + 1]) j++;
              var x0 = ts.logicalToCoordinate(i), x1 = ts.logicalToCoordinate(j);
              if (x0 !== null && x1 !== null) ctx.fillRect(x0 - half, 0, x1 - x0 + 2 * half, h);
              i = j;
            }
          });
        } };
      }
    }];
  };

  // Ichimoku: lines and the cloud by logical index (row i of the chart is logical index i), so the cloud can run
  // 26 candles past the last one, where there are no candles to hang a series on.
  function IchimokuPrimitive() { this.data = null; this.chart = null; this.series = null; this.requestUpdate = null; }
  IchimokuPrimitive.prototype.attached = TrendLinePrimitive.prototype.attached;
  IchimokuPrimitive.prototype.detached = TrendLinePrimitive.prototype.detached;
  IchimokuPrimitive.prototype.set = function (data) { this.data = data; if (this.requestUpdate) this.requestUpdate(); };
  IchimokuPrimitive.prototype.updateAllViews = function () {};
  IchimokuPrimitive.prototype.paneViews = function () {
    var self = this;
    return [{
      zOrder: function () { return "bottom"; },
      renderer: function () {
        return { draw: function (target) {
          var d = self.data; if (!self.chart || !self.series || !d) return;
          var ts = self.chart.timeScale(), sr = self.series, from = d.from, n = d.close.length;
          var X = function (i) { return ts.logicalToCoordinate(i); }, Y = function (v) { return v == null ? null : sr.priceToCoordinate(v); };
          // Only the indexes on screen (plus one each side), shifted by each line's offset.
          var vl = ts.getVisibleLogicalRange(), lf = vl ? Math.floor(vl.from) - 1 : -Infinity, lt = vl ? Math.ceil(vl.to) + 1 : Infinity;
          target.useMediaCoordinateSpace(function (scope) {
            var ctx = scope.context;
            // Cloud: Senkou A and B of candle i sit at i + 26.
            for (var i = Math.max(from, 52, lf - 27); i < Math.min(n - 1, lt - 25); i++) {
              var a0 = Y(d.spanA[i]), a1 = Y(d.spanA[i + 1]), b0 = Y(d.spanB[i]), b1 = Y(d.spanB[i + 1]), x0 = X(i + 26), x1 = X(i + 27);
              if (a0 === null || a1 === null || b0 === null || b1 === null || x0 === null || x1 === null) continue;
              ctx.fillStyle = d.spanA[i] >= d.spanB[i] ? rgba(pal().upRgb, 0.13) : rgba(pal().downRgb, 0.13);
              ctx.beginPath(); ctx.moveTo(x0, a0); ctx.lineTo(x1, a1); ctx.lineTo(x1, b1); ctx.lineTo(x0, b0); ctx.closePath(); ctx.fill();
            }
            function line(values, shift, color, width, dash) {
              ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.beginPath(); var open = false;
              // A dashed line keeps its full length so the dash pattern stays fixed to the candles while panning.
              var j0 = dash ? from : Math.max(from, lf - shift), j1 = dash ? n : Math.min(n, lt - shift + 1);
              for (var j = j0; j < j1; j++) {
                var x = X(j + shift), y = Y(values[j]);
                if (x === null || y === null) { open = false; continue; }
                if (!open) { ctx.moveTo(x, y); open = true; } else ctx.lineTo(x, y);
              }
              ctx.stroke(); ctx.setLineDash([]);
            }
            line(d.spanA, 26, rgba(pal().upRgb, 0.55), 1);
            line(d.spanB, 26, rgba(pal().downRgb, 0.55), 1);
            line(d.close, -26, pal().purple, 1, [3, 3]);
            line(d.kijun, 0, pal().rose, 1.5);
            line(d.tenkan, 0, pal().cyan, 1.5);
          });
        } };
      }
    }];
  };

  // Economic events (README "Economic events on the chart"): a small marker at the bottom of the price pane under the candle an
  // event falls in (or where that candle will be, for events still ahead), with a faint line up the pane for the
  // very high impact ones. Orange: very high, yellow: high, grey: medium.
  function EventsPrimitive() { this.events = []; this.chart = null; this.series = null; this.requestUpdate = null; this.logical = null; }
  EventsPrimitive.prototype.attached = TrendLinePrimitive.prototype.attached;
  EventsPrimitive.prototype.detached = TrendLinePrimitive.prototype.detached;
  EventsPrimitive.prototype.set = function (events) { this.events = events || []; if (this.requestUpdate) this.requestUpdate(); };
  EventsPrimitive.prototype.updateAllViews = function () {};
  EventsPrimitive.prototype.positions = function (height) {
    var ts = this.chart.timeScale(), out = [], self = this;
    this.events.forEach(function (e) {
      var l = self.logical ? self.logical(e.time) : null, x = l == null ? null : ts.logicalToCoordinate(Math.floor(l));
      if (x !== null) out.push({ x: x, y: height - 9, e: e });
    });
    return out;
  };
  EventsPrimitive.prototype.paneViews = function () {
    var self = this;
    return [{
      zOrder: function () { return "top"; },
      renderer: function () {
        return { draw: function (target) {
          if (!self.chart || !self.events.length) return;
          target.useMediaCoordinateSpace(function (scope) {
            var ctx = scope.context, h = scope.mediaSize.height;
            self.positions(h).forEach(function (p) {
              var c = p.e.impact === "VERY_HIGH" ? "255,159,67" : p.e.impact === "HIGH" ? "242,201,76" : "143,154,171";
              if (p.e.impact === "VERY_HIGH") {
                ctx.strokeStyle = "rgba(" + c + ",0.22)"; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
                ctx.beginPath(); ctx.moveTo(p.x, 0); ctx.lineTo(p.x, p.y - 6); ctx.stroke(); ctx.setLineDash([]);
              }
              ctx.fillStyle = "rgb(" + c + ")"; ctx.strokeStyle = pal().halo; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.moveTo(p.x, p.y - 5); ctx.lineTo(p.x + 5, p.y); ctx.lineTo(p.x, p.y + 5); ctx.lineTo(p.x - 5, p.y); ctx.closePath(); ctx.fill(); ctx.stroke();
            });
          });
        } };
      }
    }];
  };

  // Parabolic SAR: dots, each run joined by a faint curve so its parabolic acceleration shows, and a larger dot where
  // a run starts (the switch of side).
  function SarPrimitive() { this.points = []; this.chart = null; this.series = null; this.requestUpdate = null; }
  SarPrimitive.prototype.attached = TrendLinePrimitive.prototype.attached;
  SarPrimitive.prototype.detached = TrendLinePrimitive.prototype.detached;
  SarPrimitive.prototype.set = TrendLinePrimitive.prototype.set;
  SarPrimitive.prototype.updateAllViews = function () {};
  SarPrimitive.prototype.paneViews = function () {
    var self = this;
    return [{
      zOrder: function () { return "top"; },
      renderer: function () {
        return { draw: function (target) {
          if (!self.chart || !self.series || !self.points.length) return;
          var ts = self.chart.timeScale(), spacing = ts.options().barSpacing || 6;
          target.useMediaCoordinateSpace(function (scope) {
            var ctx = scope.context, runs = [], run = null, span = visibleSpan(self.points, ts);
            for (var j = span[0]; j < span[1]; j++) {
              var p = self.points[j], x = ts.timeToCoordinate(p.time), y = self.series.priceToCoordinate(p.value);
              if (x === null || y === null) { run = null; continue; }
              if (!run || run.dir !== p.dir) { run = { dir: p.dir, pts: [], start: p.start }; runs.push(run); }
              run.pts.push({ x: x, y: y });
            }
            var r = Math.max(1.6, Math.min(3.2, spacing * 0.28));
            runs.forEach(function (rn) {
              var col = rn.dir === 1 ? "85,217,156" : "239,110,118";
              if (rn.pts.length > 1) {
                ctx.strokeStyle = "rgba(" + col + ",0.35)"; ctx.lineWidth = 1.2; ctx.lineJoin = "round";
                ctx.beginPath(); ctx.moveTo(rn.pts[0].x, rn.pts[0].y);
                for (var i = 1; i < rn.pts.length; i++) ctx.lineTo(rn.pts[i].x, rn.pts[i].y);
                ctx.stroke();
              }
              rn.pts.forEach(function (pt, i) {
                var first = i === 0 && rn.start;
                ctx.fillStyle = "rgb(" + col + ")";
                ctx.beginPath(); ctx.arc(pt.x, pt.y, first ? r + 1.4 : r, 0, Math.PI * 2); ctx.fill();
                if (first) { ctx.strokeStyle = pal().halo; ctx.lineWidth = 1; ctx.stroke(); }
              });
            });
          });
        } };
      }
    }];
  };

  function ZonesPrimitive() { this.zones = []; this.times = []; this.chart = null; this.series = null; this.requestUpdate = null; }
  ZonesPrimitive.prototype.attached = function (p) { this.chart = p.chart; this.series = p.series; this.requestUpdate = p.requestUpdate; };
  ZonesPrimitive.prototype.detached = function () { this.chart = this.series = this.requestUpdate = null; };
  ZonesPrimitive.prototype.set = function (zones, times) { this.zones = zones || []; this.times = times || []; if (this.requestUpdate) this.requestUpdate(); };
  ZonesPrimitive.prototype.updateAllViews = function () {};
  ZonesPrimitive.prototype.paneViews = function () {
    var self = this;
    return [{
      zOrder: function () { return "bottom"; },
      renderer: function () {
        return {
          draw: function (target) {
            if (!self.chart || !self.series || !self.times.length || self.hidden) return;
            var timeScale = self.chart.timeScale();
            target.useMediaCoordinateSpace(function (scope) {
              // Zones stop a few bars after the last closed candle instead of running to the price axis.
              var paneWidth = scope.mediaSize.width, end = timeScale.logicalToCoordinate(self.times.length - 1 + ZONE_TAIL_BARS);
              var ctx = scope.context, fullRight = end === null ? paneWidth : Math.min(paneWidth, end), reveal = 1;
              if (fullRight <= 0 || reveal <= 0) return;
              var bars = self.series.data(), price = NaN;
              for (var b = bars.length - 1; b >= 0; b--) if (bars[b].close != null) { price = Number(bars[b].close); break; }  // replay: later slots are empty
              self.zones.forEach(function (zone) {
                var start = zoneStart(zone, self.times), right = fullRight;
                if (!start) return;
                if (zone.line) { ctx.save(); ctx.globalAlpha = reveal; drawStructureLine(ctx, timeScale, self.series, zone, start, self.times); ctx.restore(); return; }
                if (zone.fibLine) { ctx.save(); ctx.globalAlpha = reveal; drawFibLine(ctx, timeScale, self.series, zone, start, right); ctx.restore(); return; }
                var x0 = timeScale.timeToCoordinate(start.time);
                var yHigh = self.series.priceToCoordinate(Number(zone.high)), yLow = self.series.priceToCoordinate(Number(zone.low));
                if (x0 === null || yHigh === null || yLow === null || x0 > right) return;
                var top = Math.min(yHigh, yLow), height = Math.max(1, Math.abs(yLow - yHigh)), left = Math.max(x0, -2);
                var cz = czZone(zone), side = cz ? zoneSide(zone, bars, price) : zone.type;
                var style = palette(side === zone.type ? zone : Object.assign({}, zone, { type: side }), cz && price >= Number(zone.low) && price <= Number(zone.high));
                ctx.save();
                ctx.globalAlpha = reveal * (self.fade && czZone(zone) ? 0.35 : 1);  // the range layer is on: zones step back
                ctx.fillStyle = style.fill; ctx.fillRect(left, top, right - left, height);
                var picked = self.selected === zone;  // clicked zone (README "Zone card"): stronger fill, solid 2 px edges
                if (picked) { ctx.globalAlpha = reveal * 0.18; ctx.fillStyle = style.stroke; ctx.fillRect(left, top, right - left, height); ctx.globalAlpha = reveal; }
                ctx.strokeStyle = style.stroke; ctx.lineWidth = picked ? 2 : style.width; ctx.setLineDash(picked ? [] : style.dash);
                ctx.beginPath();
                ctx.moveTo(left, top + 0.5); ctx.lineTo(right, top + 0.5);
                ctx.moveTo(left, top + height - 0.5); ctx.lineTo(right, top + height - 0.5);
                ctx.stroke();
                if (start.edge !== "clipped" && x0 >= 0) {
                  if (start.edge === "unknown") { ctx.globalAlpha = 0.45; ctx.setLineDash([3, 4]); }
                  ctx.beginPath(); ctx.moveTo(x0 + 0.5, top); ctx.lineTo(x0 + 0.5, top + height); ctx.stroke();
                }
                // A readable label (FVG boxes): dark pill inside the box, above it when the box is thin.
                if (zone.label && right - Math.max(left, 0) > 48) {
                  ctx.globalAlpha = reveal; ctx.setLineDash([]);
                  ctx.font = "600 12px " + WATERMARK_FONT; ctx.textBaseline = "middle";
                  var pillW = ctx.measureText(zone.label).width + 12, pillH = 18, pillX = zone.layer === "PA_RANGE" ? right - pillW - 6 : Math.max(left, 0) + 6;  // range labels on the right, clear of the drawing bar
                  var pillY = height >= pillH + 6 ? top + 4 : top - pillH - 3;
                  ctx.fillStyle = pal().pill; ctx.strokeStyle = style.stroke; ctx.lineWidth = 1;
                  ctx.beginPath(); ctx.rect(pillX, pillY, pillW, pillH); ctx.fill(); ctx.stroke();
                  ctx.fillStyle = pal().pillText; ctx.fillText(zone.label, pillX + 6, pillY + pillH / 2 + 0.5);
                }
                ctx.restore();
              });
            });
          }
        };
      }
    }];
  };

  // ---- Indicators ---------------------------------------------------------------------------
  // Same formulas as the local program, from the closes:
  //   RSI 14       Wilder: gains and losses smoothed with an RMA (alpha = 1/14) from the first change;
  //   MACD 12/26/9 EMA12 - EMA26 (alpha = 2/(n+1), started at the first close), signal = EMA9 of MACD,
  //                histogram = MACD - signal;
  //   Bollinger    20-candle simple average +/- 2 population standard deviations (ddof = 0).
  // Starting values only matter at the very beginning of the history; the chart leaves out the first
  // IND_WARMUP points of RSI and MACD, since the site loads the recent history, not all of it.
  function indicators(closes) {
    var n = closes.length, out = { rsi: new Array(n), macd: new Array(n), signal: new Array(n), hist: new Array(n), bbUpper: new Array(n), bbMid: new Array(n), bbLower: new Array(n) };
    var avgGain = null, avgLoss = null, ema12 = null, ema26 = null, sig = null;
    for (var i = 0; i < n; i++) {
      var c = closes[i];
      if (i > 0) {
        var d = c - closes[i - 1], gain = d > 0 ? d : 0, loss = d < 0 ? -d : 0;
        if (avgGain === null) { avgGain = gain; avgLoss = loss; } else { avgGain += (gain - avgGain) / 14; avgLoss += (loss - avgLoss) / 14; }
        out.rsi[i] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);
      }
      ema12 = ema12 === null ? c : ema12 + (c - ema12) * 2 / 13;
      ema26 = ema26 === null ? c : ema26 + (c - ema26) * 2 / 27;
      out.macd[i] = ema12 - ema26;
      sig = sig === null ? out.macd[i] : sig + (out.macd[i] - sig) * 2 / 10;
      out.signal[i] = sig; out.hist[i] = out.macd[i] - sig;
      if (i >= 19) {
        var sum = 0, sq = 0, k;
        for (k = i - 19; k <= i; k++) sum += closes[k];
        var mean = sum / 20;
        for (k = i - 19; k <= i; k++) sq += (closes[k] - mean) * (closes[k] - mean);
        var sd = Math.sqrt(sq / 20);
        out.bbMid[i] = mean; out.bbUpper[i] = mean + 2 * sd; out.bbLower[i] = mean - 2 * sd;
      }
    }
    return out;
  }
  var IND_WARMUP = 100;

  // From [time, open, high, low, close, volume] rows and the RSI above:
  //   Supertrend 10/3  ATR 10 (Wilder, alpha = 1/10 from the first true range); bands (high+low)/2 +/- 3 ATR, each
  //                    band only tightens until the close crosses it; the line is the lower band while the
  //                    direction is up and the upper band while it is down (dir 1 / -1).
  //   Parabolic SAR    0.02 start and step, 0.2 cap; the SAR never enters the two previous candles' range.
  //   Stochastic RSI   14/14/3/3: where RSI 14 sits in its last 14 values (0-100), %K = 3-candle average of that,
  //                    %D = 3-candle average of %K.
  //   OBV              volume added on a higher close, taken off on a lower one, from 0 at the first loaded candle
  //                    (its level depends on where the history starts; its direction is what counts).
  //   Ichimoku 9/26/52 Tenkan = middle of the 9-candle high/low, Kijun = the same over 26, Senkou A = (Tenkan +
  //                    Kijun) / 2 and Senkou B = middle of 52, both drawn 26 candles ahead (the cloud), Chikou = the
  //                    close drawn 26 candles back.
  //   VWAP             cumulative (typical price x volume) / cumulative volume, restarting each UTC day on 1H, week
  //                    (Monday) on 4H, month on 1D and year on 1W (vwapKey: the period a candle belongs to).
  function vwapPeriod(sec, tf) {
    var d = new Date(sec * 1000);
    if (tf === "1h") return d.toISOString().slice(0, 10);
    if (tf === "4h") return new Date((sec - ((d.getUTCDay() + 6) % 7) * 86400) * 1000).toISOString().slice(0, 10);
    if (tf === "1d") return d.toISOString().slice(0, 7);
    return d.toISOString().slice(0, 4);
  }
  function extraIndicators(rows, rsi, tf) {
    var n = rows.length, out = { tenkan: new Array(n), kijun: new Array(n), spanA: new Array(n), spanB: new Array(n), vwap: new Array(n), vwapKey: new Array(n), st: new Array(n), stDir: new Array(n), psar: new Array(n), psarDir: new Array(n), srsiK: new Array(n), srsiD: new Array(n), obv: new Array(n) };
    var atr = null, fub = null, flb = null, dir = 1, obv = 0, stoch = new Array(n);
    for (var i = 0; i < n; i++) {
      var h = rows[i][2], l = rows[i][3], c = rows[i][4], v = Number(rows[i][5]) || 0;
      if (i > 0) {
        var pc = rows[i - 1][4], tr = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
        atr = atr === null ? tr : atr + (tr - atr) / 10;
        var mid = (h + l) / 2, ub = mid + 3 * atr, lb = mid - 3 * atr;
        if (fub === null) { fub = ub; flb = lb; dir = c >= mid ? 1 : -1; }
        else {
          fub = ub < fub || pc > fub ? ub : fub;
          flb = lb > flb || pc < flb ? lb : flb;
          dir = dir === -1 ? (c > fub ? 1 : -1) : (c < flb ? -1 : 1);
        }
        out.st[i] = dir === 1 ? flb : fub; out.stDir[i] = dir;
        obv += c > pc ? v : c < pc ? -v : 0;
      }
      out.obv[i] = obv;
      // Stochastic RSI
      if (i >= 14 && rsi[i] != null) {
        var lo = Infinity, hi = -Infinity, ok = true;
        for (var k = i - 13; k <= i; k++) { if (rsi[k] == null) { ok = false; break; } lo = Math.min(lo, rsi[k]); hi = Math.max(hi, rsi[k]); }
        if (ok) stoch[i] = hi > lo ? (rsi[i] - lo) / (hi - lo) * 100 : (i > 0 && stoch[i - 1] != null ? stoch[i - 1] : 50);
      }
      if (stoch[i] != null && stoch[i - 1] != null && stoch[i - 2] != null) out.srsiK[i] = (stoch[i] + stoch[i - 1] + stoch[i - 2]) / 3;
      if (out.srsiK[i] != null && out.srsiK[i - 1] != null && out.srsiK[i - 2] != null) out.srsiD[i] = (out.srsiK[i] + out.srsiK[i - 1] + out.srsiK[i - 2]) / 3;
    }
    // Ichimoku: middle of the highest high and lowest low over the last `len` candles.
    function midHL(i, len) { if (i < len - 1) return null; var hi = -Infinity, lo = Infinity; for (var k = i - len + 1; k <= i; k++) { hi = Math.max(hi, rows[k][2]); lo = Math.min(lo, rows[k][3]); } return (hi + lo) / 2; }
    var pv = 0, vol = 0, key = null;
    for (var q = 0; q < n; q++) {
      out.tenkan[q] = midHL(q, 9); out.kijun[q] = midHL(q, 26);
      out.spanA[q] = out.tenkan[q] != null && out.kijun[q] != null ? (out.tenkan[q] + out.kijun[q]) / 2 : null; out.spanB[q] = midHL(q, 52);
      var k2 = vwapPeriod(rows[q][0], tf), vq = Number(rows[q][5]) || 0, typ = (rows[q][2] + rows[q][3] + rows[q][4]) / 3;
      if (k2 !== key) { key = k2; pv = 0; vol = 0; }
      pv += typ * vq; vol += vq; out.vwap[q] = vol > 0 ? pv / vol : typ; out.vwapKey[q] = k2;
    }
    // Parabolic SAR
    if (n > 1) {
      var up = rows[1][4] >= rows[0][4], sar = up ? rows[0][3] : rows[0][2], ep = up ? rows[1][2] : rows[1][3], af = 0.02;
      out.psar[1] = sar; out.psarDir[1] = up ? 1 : -1;
      for (var j = 2; j < n; j++) {
        var hj = rows[j][2], lj = rows[j][3];
        sar = sar + af * (ep - sar);
        if (up) {
          sar = Math.min(sar, rows[j - 1][3], rows[j - 2][3]);
          if (lj < sar) { up = false; sar = ep; ep = lj; af = 0.02; }
          else if (hj > ep) { ep = hj; af = Math.min(af + 0.02, 0.2); }
        } else {
          sar = Math.max(sar, rows[j - 1][2], rows[j - 2][2]);
          if (hj > sar) { up = true; sar = ep; ep = hj; af = 0.02; }
          else if (lj < ep) { ep = lj; af = Math.min(af + 0.02, 0.2); }
        }
        out.psar[j] = sar; out.psarDir[j] = up ? 1 : -1;
      }
    }
    return out;
  }

  // ---- Chart -------------------------------------------------------------------------------
  function show(container, options) {
    var pair = String(options.pair || "").toUpperCase(), tf = String(options.timeframe || "").toLowerCase();
    if (!STEP[tf]) return Promise.reject(new Error("unsupported timeframe " + tf));
    return Promise.all([loadLib(), loadIndex()]).then(function (loaded) {
      var LC = loaded[0], entry = loaded[1].pairs && loaded[1].pairs[pair] && loaded[1].pairs[pair][tf];
      if (!entry) throw new Error("no candles for " + pair + " " + tf);
      var archives = (entry.archives || []).slice();
      var initial = MONTHLY[tf] ? archives.slice(-PAGE) : archives.slice();
      var remaining = MONTHLY[tf] ? archives.slice(0, Math.max(0, archives.length - PAGE)) : [];
      return loadPeriods(pair, tf, initial.concat(["latest"])).then(function (files) {
        var rows = mergeRows([], files);
        if (!rows.length) throw new Error("no closed candles for " + pair + " " + tf);
        // Price-axis decimals: an explicit value, else the site's size rule applied to the last close.
        var lastClose = rows[rows.length - 1][4];
        var decimals = options.decimals != null ? options.decimals : options.decimalsFor ? options.decimalsFor(lastClose) : null;
        return build(LC, container, { pair: pair, tf: tf, rows: rows, tail: [], remaining: remaining, decimals: decimals, onChange: options.onChange, indPane: options.indPane, indShare: options.indShare });
      });
    });
  }

  // Axis, crosshair and price-line labels use the page language's number format (tr-TR: 82.424,0),
  // matching the tables.
  function pageLocale() { return document.documentElement.lang === "tr" ? "tr-TR" : "en-US"; }
  // Number and date formats are built once per locale and option set: the chart asks for a price label for every
  // axis tick on every frame, and building a new format each time was the biggest cost while panning and zooming.
  var fmtCache = {};
  function numFormat(locale, d) {
    var k = "n|" + locale + "|" + d;
    return fmtCache[k] || (fmtCache[k] = new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }));
  }
  function cachedFormat(kind, locale, options) {
    var k = kind + "|" + locale + "|" + JSON.stringify(options);
    return fmtCache[k] || (fmtCache[k] = kind === "date" ? new Intl.DateTimeFormat(locale, options) : new Intl.NumberFormat(locale, options));
  }

  function build(LC, container, state) {
    container.textContent = "";
    var decimals = state.decimals;
    // Numbers on the price axes follow the page language. A chart-wide priceFormatter would also force the asset's
    // decimals onto every pane (the comparison ratio needs its own), so each series gets a formatter of its own
    // instead (addSeries below): the asset's decimals, as before, unless the series brings a custom one.
    function localization() { return { locale: pageLocale() }; }
    function localFormat(pf) {
      var minMove = pf && pf.minMove != null ? pf.minMove : pf && pf.precision != null ? Math.pow(10, -pf.precision) : pf && pf.type === "volume" ? 1 : 0.01;
      return { type: "custom", minMove: minMove, formatter: function (price) { return numFormat(pageLocale(), decimals == null ? 2 : decimals).format(Number(price)); } };
    }
    function frameOptions() {
      var P = pal();
      return { layout: { background: { color: P.bg }, textColor: P.text, panes: { separatorColor: P.sep, separatorHoverColor: P.sepHover } },
        grid: { vertLines: { color: P.grid }, horzLines: { color: P.grid } },
        rightPriceScale: { borderColor: P.border }, timeScale: { borderColor: P.border } };
    }
    var frame = frameOptions();
    var chart = LC.createChart(container, {
      autoSize: true,
      layout: frame.layout,
      grid: frame.grid,
      rightPriceScale: frame.rightPriceScale,
      timeScale: { borderColor: frame.timeScale.borderColor, timeVisible: state.tf === "1h" || state.tf === "4h", secondsVisible: false, rightOffset: 12 },
      crosshair: { mode: LC.CrosshairMode.Normal },
      localization: localization()
    });
    var addSeriesRaw = chart.addSeries.bind(chart);
    chart.addSeries = function (type, options, pane) {
      options = Object.assign({}, options || {});
      if (!options.priceFormat || options.priceFormat.type !== "custom") options.priceFormat = localFormat(options.priceFormat);
      return addSeriesRaw(type, options, pane);
    };
    // Indicator panes (README "Chart indicators"): a second chart under the price chart, in a box that scrolls on its
    // own (indWrap), so the price chart keeps its height however many indicators are open. It holds an empty slot for
    // every candle (indSlots), so both charts count the same bars; the visible range, the crosshair and the right
    // axis width are kept equal. The mouse wheel scrolls the box (it does not zoom there); dragging pans both charts.
    var indWrap = document.createElement("div"), indBox = document.createElement("div");
    indWrap.className = "lc-ind"; indWrap.hidden = true;
    indWrap.style.cssText = "position:relative;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;border-top:1px solid " + frame.rightPriceScale.borderColor;
    indBox.style.cssText = "position:relative;width:100%"; indWrap.appendChild(indBox);
    var chart2 = LC.createChart(indBox, {
      // The price chart above carries the TradingView mark; once is enough.
      autoSize: true, layout: Object.assign({}, frame.layout, { attributionLogo: false }), grid: frame.grid, rightPriceScale: frame.rightPriceScale,
      timeScale: { visible: false, rightOffset: 12 },
      crosshair: { mode: LC.CrosshairMode.Normal, horzLine: { visible: false, labelVisible: false } },
      handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { mouseWheel: false, pinch: true, axisPressedMouseMove: { time: true, price: true }, axisDoubleClickReset: true },
      localization: localization()
    });
    var addSeries2Raw = chart2.addSeries.bind(chart2);
    chart2.addSeries = function (type, options, pane) {
      options = Object.assign({}, options || {});
      if (!options.priceFormat || options.priceFormat.type !== "custom") options.priceFormat = localFormat(options.priceFormat);
      var sr = addSeries2Raw(type, options, pane); sr.__c = chart2; return sr;
    };
    // On a scale of its own: on the shared right scale its number format would be used for the first indicator pane.
    var indSlots = chart2.addSeries(LC.LineSeries, { priceScaleId: "slots", visible: false, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, autoscaleInfoProvider: function () { return null; } }, 0);
    var indSync = false, indHand = false;
    // The indicator chart moves the price chart only while the viewer drags or pinches it (indHand): left alone it
    // sets a range of its own when it is created or resized (all of its slots), which would zoom the price chart out
    // to the whole history, past its first candle.
    // Caught on the way down (capture), so the chart's own handlers cannot stop it.
    ["pointerdown", "mousedown", "touchstart"].forEach(function (name) { indWrap.addEventListener(name, function () { indHand = true; }, { passive: true, capture: true }); });
    var IND_UP = ["pointerup", "pointercancel", "touchend", "touchcancel"];
    function indUp() { indHand = false; }
    IND_UP.forEach(function (name) { window.addEventListener(name, indUp, { passive: true }); });
    function syncRange(from, to) {
      return function (r) {
        if (indSync || !r || indWrap.hidden) return;
        if (from === chart2 && !indHand) { var own = chart.timeScale().getVisibleLogicalRange(); if (own) { indSync = true; try { chart2.timeScale().setVisibleLogicalRange(own); } catch (e) {} indSync = false; } return; }
        indSync = true; try { to.timeScale().setVisibleLogicalRange(r); } catch (e) {} indSync = false; alignAxes();
      };
    }
    chart.timeScale().subscribeVisibleLogicalRangeChange(syncRange(chart, chart2));
    chart2.timeScale().subscribeVisibleLogicalRangeChange(syncRange(chart2, chart));
    var axisFrame = 0;
    function alignAxes() {
      if (axisFrame || indWrap.hidden) return;
      axisFrame = requestAnimationFrame(function () {
        axisFrame = 0; if (destroyed || indWrap.hidden) return;
        // The box's scroll bar takes width from the indicator chart: its axis is that much narrower, so the plotting
        // areas (and the candles) line up.
        var a = 0, b = 0, sb = Math.max(0, indWrap.offsetWidth - indWrap.clientWidth);
        try { a = chart.priceScale("right").width(); b = chart2.priceScale("right").width(); } catch (e) { return; }
        var wv = Math.max(a, b + sb);
        if (a !== wv || b !== wv - sb) { chart.applyOptions({ rightPriceScale: { minimumWidth: wv } }); chart2.applyOptions({ rightPriceScale: { minimumWidth: Math.max(0, wv - sb) } }); }
      });
    }
    var crossSync = false;
    function firstIndSeries() { for (var k in indSeries) if (indSeries[k].__c === chart2) return indSeries[k]; return null; }
    chart.subscribeCrosshairMove(function (p) {
      if (crossSync || indWrap.hidden) return; crossSync = true;
      try { var sr = firstIndSeries(); if (p && p.time != null && sr) chart2.setCrosshairPosition(0, p.time, sr); else chart2.clearCrosshairPosition(); } catch (e) {}
      crossSync = false;
    });
    chart2.subscribeCrosshairMove(function (p) {
      if (crossSync) return; crossSync = true;
      try {
        if (p && p.time != null) { var row = null, rows = allRows(); for (var i = rows.length - 1; i >= 0; i--) if (rows[i][0] === p.time) { row = rows[i]; break; } if (row) chart.setCrosshairPosition(row[4], p.time, candles); }
        else chart.clearCrosshairPosition();
      } catch (e) {}
      crossSync = false;
    });
    // US market session hours (NYSE/Nasdaq, same hours; XNYS calendar) for the tokenized stocks: faint full-height bands over the candles that overlap the session
    // (the short part of the day; nights, weekends and holidays stay plain), with a small "Shaded: US market open" label
    // in the price pane. Off with setSessions(false) (the page's Indicators menu). Nothing for crypto.
    var sessionShade = new SessionPrimitive(), sessionList = null, showSessions = true;
    var sessionNote = document.createElement("div");
    sessionNote.style.cssText = "position:absolute;top:6px;z-index:3;padding:1px 6px;border-radius:4px;background:" + pal().sessionNote + ";color:" + pal().sessionText + ";font:500 11px Inter,system-ui,sans-serif;pointer-events:none;white-space:nowrap";
    sessionNote.hidden = true; container.appendChild(sessionNote);
    function placeSessionNote() {
      sessionNote.textContent = pageLocale() === "tr-TR" ? "Gölgeli alan: ABD borsası açık" : "Shaded: US market open";
      var w = 0; try { w = chart.priceScale("right").width(); } catch (e) {}
      sessionNote.style.right = (w + 8) + "px";
      // A narrow chart (multi view, phones): the legend fills the top line, so the label sits at the bottom instead.
      var narrow = container.clientWidth < 760, th = 0; try { th = chart.timeScale().height(); } catch (e) {}
      sessionNote.style.top = narrow ? "auto" : "6px"; sessionNote.style.bottom = narrow ? (th + 6) + "px" : "auto";
    }
    function paintSessions() {
      if (!onchain() || !showSessions) { sessionList = null; sessionShade.set(null); sessionNote.hidden = true; return; }
      var pair = state.pair, tf = state.tf;
      loadSessions("XNYS").then(function (list) {
        if (destroyed || state.pair !== pair || state.tf !== tf || !showSessions) return; // turned off meanwhile
        sessionList = list;
        var t = allRows().map(function (r) { return r[0]; });
        if (forming) t.push(forming[0]);
        var off = {}; if (list.length) offSession(t, STEP[tf], list).forEach(function (x) { off[x] = 1; });
        sessionShade.set(list.length ? { off: t.map(function (x) { return !off[x]; }), color: pal().session } : null);
        sessionNote.hidden = !list.length; if (list.length) placeSessionNote();
      });
    }
    var candles = chart.addSeries(LC.CandlestickSeries, {
      upColor: pal().up, downColor: pal().down, borderVisible: false, wickUpColor: pal().up, wickDownColor: pal().down,
      priceLineVisible: false
    });
    // Volume lives in its own pane below the price pane, so zone bands (drawn on the price pane)
    // and volume bars can never overlap, whatever the zoom.
    // Volume in US dollars (README "Chart volume"): the candle files carry the coin volume, so each bar is that times the
    // candle's close, an approximation of the dollar volume. Only the bars and the legend use it; VWAP, OBV and the
    // indicator card keep the coin volume, as their definitions use.
    // Files that carry the dollar (quote) volume as field 9 (the tokenized stocks' USDC volume) give it exactly.
    function usdVolume(r) { return r[9] != null ? Number(r[9]) || 0 : (Number(r[5]) || 0) * (Number(r[4]) || 0); }
    var volume = chart.addSeries(LC.HistogramSeries, { priceFormat: { type: "custom", minMove: 1, formatter: function (v) { return cachedFormat("num", pageLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(Number(v)); } },
      priceLineVisible: false, lastValueVisible: false }, 1);
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.15, bottom: 0 } });
    candles.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.06 } });
    // Faint site name in the middle of the price pane. It is drawn on the chart canvas, so chart
    // screenshots (download, share) carry it. Its size follows the chart width.
    var watermark = LC.createTextWatermark ? LC.createTextWatermark(chart.panes()[0], { horzAlign: "center", vertAlign: "center", lines: [] }) : null;
    function sizeWatermark() {
      if (!watermark) return;
      var big = Math.round(Math.max(22, Math.min(56, (container.clientWidth || 800) / 13)));
      watermark.applyOptions({ lines: [
        { text: "MarketLevelMap", color: pal().watermark, fontSize: big, fontFamily: WATERMARK_FONT, fontStyle: "bold" },
        { text: "marketlevelmap.com", color: pal().watermark2, fontSize: Math.round(big * 0.4), fontFamily: WATERMARK_FONT, fontStyle: "" }
      ] });
    }
    // state.indPane (show's options): the height of one indicator pane (130 px; the board's chart card asks for less).
    var IND_PANE = Number(state.indPane) || 130, indPaneCount = 0, indPrefs = { bb: false, rsi: false, macd: false, st: false, psar: false, srsi: false, obv: false, cvd: false, oi: false, fund: false, lsr: false, basis: false, ichi: false, vwap: false, fp: false, tpo: false }, indSeries = {};
    function sizePanes() {
      var panes = chart.panes(), height = container.clientHeight;
      // Stretch factors are relative, so each pane gets its height in pixels and the price pane the rest.
      if (panes.length > 1 && height > 0) {
        // Indicator panes keep IND_PANE px, but together never more than 40% of a chart whose height is fixed (full
        // screen on a phone on its side), so the price pane stays readable.
        var n = panes.length - 2, each = n > 0 ? Math.min(IND_PANE, Math.max(36, Math.floor(height * 0.4 / n))) : 0;
        var ind = n * each, vol = Math.max(48, Math.round((height - ind) * 0.16));
        panes[0].setStretchFactor(Math.max(1, height - ind - vol));
        panes[1].setStretchFactor(vol);
        for (var p = 2; p < panes.length; p++) panes[p].setStretchFactor(each);
      }
      sizeWatermark();
      if (typeof placeCmpLabels === "function" && cmp) requestAnimationFrame(placeCmpLabels);
    }
    sizePanes();
    // The stylesheet sets the chart's height; indicator panes are added below it, so it is measured again
    // without the inline height whenever the panes or the window change.
    // The price chart keeps the height its page gives it. The indicator box shows up to IND_VIEW panes whole and
    // scrolls for more; its height is published as --lc-ind on the container, so a page that fixes the whole chart's height
    // (full screen) can leave room for it.
    var IND_VIEW = 3; // up to three panes show whole, without a scroll bar; more scroll
    function fitHeight() {
      container.style.height = "";
      var n = indPaneCount, view = n ? Math.round(Math.min(n, IND_VIEW) * IND_PANE) : 0;
      // state.indShare (board card): the box takes at most that share of the parent, whose height is fixed; the
      // price chart has the rest, and more panes scroll.
      if (view && state.indShare && container.parentNode && container.parentNode.clientHeight) view = Math.min(view, Math.floor(container.parentNode.clientHeight * state.indShare));
      indWrap.hidden = !n;
      if (n && !indWrap.parentNode && container.parentNode) container.parentNode.insertBefore(indWrap, container.nextSibling);
      indWrap.style.height = (view ? view + 1 : 0) + "px"; /* + its 1 px top line */ indBox.style.height = (n * IND_PANE) + "px";
      container.style.setProperty("--lc-ind", (view ? view + 1 : 0) + "px");
      if (n) {
        var ps = chart2.panes();
        for (var p = 0; p < ps.length; p++) ps[p].setStretchFactor(1);
        var r = chart.timeScale().getVisibleLogicalRange(); if (r) { indSync = true; try { chart2.timeScale().setVisibleLogicalRange(r); } catch (e) {} indSync = false; }
        alignAxes();
      } else { chart.applyOptions({ rightPriceScale: { minimumWidth: 0 } }); }
      sizePanes();
    }
    // autoSize follows the container through a ResizeObserver, but some phone browsers miss the change when the
    // screen turns (the chart stayed at its upright width). After a turn, a window resize or a full-screen change the
    // chart is checked against its container a few times and resized when they differ.
    var fitTimers = [], shareObserver = null, shareFrame = 0;
    if (state.indShare && window.ResizeObserver && container.parentNode) {
      // The card can be resized: the box's share is measured again.
      shareObserver = new ResizeObserver(function () {
        if (shareFrame || !indPaneCount) return;
        shareFrame = requestAnimationFrame(function () { shareFrame = 0; if (!destroyed && indPaneCount) fitHeight(); });
      });
      shareObserver.observe(container.parentNode);
    }
    // force (full-screen changes): resized whatever the table says. Entering full screen the table could already
    // carry the new size while the chart was still drawn at the old one (seen on the analysis page in Chrome).
    function fitNow(force) {
      if (destroyed) return;
      // The drawn size is the chart's table (its element stretches with the container whatever is drawn).
      var el = chart.chartElement(), t = el && el.querySelector("table"), w = container.clientWidth, h = container.clientHeight;
      if (!t || !w || !h || (!force && Math.abs(t.offsetWidth - w) <= 1 && Math.abs(t.offsetHeight - h) <= 1)) return;
      // Hidden for one layout, so the canvases are measured again from nothing (their size observers had missed the
      // change on a second entry into full screen: the price pane kept its old picture and the axes stayed blank).
      if (force && el) { el.style.display = "none"; void el.offsetWidth; el.style.display = ""; }
      // A size one pixel narrower first: the chart skips a resize to the size it already has, and only a real change
      // makes the browser take the new picture.
      chart.applyOptions({ autoSize: false }); if (force) chart.resize(w - 1, h, true); chart.resize(w, h, true); chart.applyOptions({ autoSize: true });
      if (force && !indWrap.hidden && indBox.clientWidth && indBox.clientHeight) {
        var el2 = chart2.chartElement(), w2 = indBox.clientWidth, h2 = indBox.clientHeight; /* the indicator chart had the same stale picture (seen in Brave) */
        if (el2) { el2.style.display = "none"; void el2.offsetWidth; el2.style.display = ""; }
        chart2.applyOptions({ autoSize: false }); chart2.resize(w2 - 1, h2, true); chart2.resize(w2, h2, true); chart2.applyOptions({ autoSize: true });
      }
      sizePanes();
    }
    // The full-screen checks have timers of their own: the window resize that follows the change must not cancel them.
    var fsTimers = [];
    function scheduleFit(force) {
      force = force === true;
      var list = force ? fsTimers : fitTimers;
      list.forEach(clearTimeout);
      list = (force ? [60, 300, 800, 1500] : [60, 300, 800]).map(function (ms) { return setTimeout(function () { fitNow(force); }, ms); });
      if (force) fsTimers = list; else fitTimers = list;
    }
    // The window can finish growing into full screen (or shrinking out of it) well after the change event, slowly on
    // some machines: a window resize in full screen or within 5 s of a change starts the full-screen checks again.
    // Without them the browser could keep showing the chart's old picture, though the canvases were drawn anew.
    var fsAt = 0;
    function onFullscreen() { fsAt = Date.now(); if (indPaneCount > 0) fitHeight(); scheduleFit(true); }
    function onWindowResize() { if (indPaneCount > 0) fitHeight(); scheduleFit(!!document.fullscreenElement || Date.now() - fsAt < 5000); }
    window.addEventListener("resize", onWindowResize);
    window.addEventListener("orientationchange", scheduleFit);
    document.addEventListener("fullscreenchange", onFullscreen);
    var paneObserver = window.ResizeObserver ? new ResizeObserver(sizePanes) : null;
    if (paneObserver) paneObserver.observe(container);
    var emas = pal().ema.map(function (color) {
      return chart.addSeries(LC.LineSeries, { color: color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    });
    // Price Action AVWAP (README "Price Action view"): near-white long-dashed curve from the report's points.
    var avwap = chart.addSeries(LC.LineSeries, { color: pal().avwap, lineWidth: 2, lineStyle: LC.LineStyle.LargeDashed, priceLineVisible: false,
      lastValueVisible: true, title: "AVWAP", crosshairMarkerVisible: false, visible: false }), avwapPoints = [];
    var zones = new ZonesPrimitive(), zoneList = [], baseZones = [], fvgZones = [], structureZones = [], lastValidZones = [], fibZones = [], rangeZones = [];
    candles.attachPrimitive(sessionShade);
    candles.attachPrimitive(zones);
    var eventMarks = new EventsPrimitive();
    var stLine = new TrendLinePrimitive(), sarDots = new SarPrimitive(), ichi = new IchimokuPrimitive(), vwapLine = new TrendLinePrimitive();
    candles.attachPrimitive(eventMarks);
    // Time (seconds) to logical index, interpolated between candles and run on in candle steps past the last one.
    eventMarks.logical = function (t) {
      var T = indicatorTimes(), n = T.length, step = STEP[state.tf];
      if (!n) return null;
      if (t < T[0]) return null;
      if (t >= T[n - 1]) return n - 1 + (t - T[n - 1]) / step;
      var lo = 0, hi = n - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
      return lo + (t - T[lo]) / (T[hi] - T[lo]);
    };
    candles.attachPrimitive(ichi); candles.attachPrimitive(stLine); candles.attachPrimitive(sarDots); candles.attachPrimitive(vwapLine);
    var structurePoints = new PointsPrimitive(function () { return times(); });
    candles.attachPrimitive(structurePoints);
    // Zone tooltip: hovering (or tapping) a band shows its name and price range. The narrowest band under the
    // pointer wins, so a band inside another is still reachable. Lines (structure, Fibonacci levels) are skipped.
    var zoneTip = document.createElement("div");
    function tipStyle() {
      var P = pal();
      zoneTip.style.cssText = "position:absolute;z-index:6;display:" + (zoneTip.style.display || "none") + ";pointer-events:none;padding:5px 9px;border:1px solid " + P.tipBorder + ";border-radius:7px;" +
        "background:" + P.tipBg + ";color:" + P.pillText + ";font:600 12px " + WATERMARK_FONT + ";white-space:nowrap;box-shadow:" + P.shadow +
        (zoneTip.style.left ? ";left:" + zoneTip.style.left + ";top:" + zoneTip.style.top : "");
    }
    tipStyle();
    container.appendChild(zoneTip);
    var ZONE_NAMES = {
      en: { rh: "RH", eq: "EQ", rl: "RL", fvg: "FVG", lastValid: "Last valid range" },
      tr: { rh: "RH", eq: "EQ", rl: "RL", fvg: "FVG", lastValid: "Son geçerli aralık" }
    };
    function zoneName(zone) {
      var n = ZONE_NAMES[document.documentElement.lang === "tr" ? "tr" : "en"];
      var rangeView = baseZones.some(function (z) { return z.type === "equilibrium"; }); // Price Action: the range's three bands
      if (zone.layer === "PA_FVG") return zone.label || n.fvg;
      if (zone.layer === "PA_FIB") return zone.label ? "Fibonacci " + zone.label : "Fibonacci";
      if (zone.layer === "PA_LAST_VALID") return n.lastValid;
      if (zone.layer === "PA_RANGE") return zone.type === "resistance" ? n.rh : zone.type === "support" ? n.rl : n.eq;
      if (rangeView) return zone.type === "resistance" ? n.rh : zone.type === "support" ? n.rl : n.eq;
      return ""; // Critical Zones: the range alone (the colour already says support or resistance)
    }
    function fmtPrice(v) { var d = decimals == null ? 2 : decimals; return numFormat(pageLocale(), d).format(Number(v)); }
    function showEventTip(param) {
      var h = chart.panes()[0].getHeight();
      if (!eventMarks.events.length || param.point.y < h - 22) return false;
      var near = eventMarks.positions(h).filter(function (p) { return Math.abs(p.x - param.point.x) <= 7; });
      if (!near.length) return false;
      zoneTip.innerHTML = near.map(function (p) {
        var e = p.e, d = new Date(e.time * 1000), when = cachedFormat("date", pageLocale(), Object.assign({ timeZone: "UTC", day: "numeric", month: "short" }, e.dateOnly ? {} : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })).format(d);
        var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
        return '<div style="font-weight:600">' + esc(e.title) + '</div><div style="font-weight:400;color:' + pal().tipMuted + '">' + esc(when) + (e.dateOnly ? "" : " UTC") + (e.country ? " · " + esc(e.country) : "") + "</div>";
      }).join('<div style="height:6px"></div>');
      zoneTip.style.display = "block"; zoneTip.style.whiteSpace = "normal"; zoneTip.style.maxWidth = "260px";
      var w = zoneTip.offsetWidth, th = zoneTip.offsetHeight, x = Math.max(4, Math.min(param.point.x - w / 2, container.clientWidth - w - 4));
      zoneTip.style.left = x + "px"; zoneTip.style.top = Math.max(4, h - 22 - th - 6) + "px";
      return true;
    }
    // The band under a chart point (the narrowest wins), or null.
    function zoneAt(param) {
      var price = candles.coordinateToPrice(param.point.y), t = times(), hit = null;
      var time = param.time != null ? param.time : chart.timeScale().coordinateToTime(param.point.x);
      if (time == null && t.length) time = t[t.length - 1];
      if (price == null) return null;
      zoneList.forEach(function (z) {
        if (z.line || z.fibLine) return;
        var lo = Math.min(Number(z.low), Number(z.high)), hi = Math.max(Number(z.low), Number(z.high));
        if (!(price >= lo && price <= hi)) return;
        var start = zoneStart(z, t);
        if (!start || time == null || time < start.time) return;
        if (!hit || hi - lo < hit.hi - hit.lo) hit = { z: z, lo: lo, hi: hi };
      });
      return hit;
    }
    // Zone card (README "Zone card", user 2026-12-15, as in the local program): a click or tap on a Critical Zone
    // highlights it and opens a card with its side (support / resistance at the current price), its price range
    // and its width as a percentage of its low. A click outside the zones, the × or new zones close it.
    var zoneCard = document.createElement("div"), cardAt = null;
    zoneCard.style.cssText = "position:absolute;z-index:7;display:none;min-width:170px;padding:9px 30px 9px 12px;border-radius:9px;font:13px " + WATERMARK_FONT + ";line-height:1.45";
    container.appendChild(zoneCard);
    var CARD_WORDS = { en: { support: "Support", resistance: "Resistance", width: "width", close: "Close" },
      tr: { support: "Destek", resistance: "Direnç", width: "genişlik", close: "Kapat" } };
    function closeZoneCard() { zoneCard.style.display = "none"; cardAt = null; if (zones.selected) { zones.selected = null; if (zones.requestUpdate) zones.requestUpdate(); } }
    function placeZoneCard() {
      if (!cardAt || zoneCard.style.display === "none") return;
      var w = zoneCard.offsetWidth, h = zoneCard.offsetHeight, top = candles.priceToCoordinate(cardAt.hi), bot = candles.priceToCoordinate(cardAt.lo);
      var paneH = chart.panes()[0].getHeight(), x = Math.max(4, Math.min(cardAt.x + 14, container.clientWidth - w - 70));
      var y = top == null ? 8 : Math.min(top, bot) - h - 8;
      if (y < 4) y = (bot == null ? 8 : Math.max(top, bot)) + 8;
      zoneCard.style.left = x + "px"; zoneCard.style.top = Math.max(4, Math.min(y, paneH - h - 4)) + "px";
    }
    function openZoneCard(hit, x) {
      var P = pal(), tr = document.documentElement.lang === "tr", W = CARD_WORDS[tr ? "tr" : "en"];
      var bars = candles.data(), price = NaN;
      for (var b = bars.length - 1; b >= 0; b--) if (bars[b].close != null) { price = Number(bars[b].close); break; }
      var side = zoneSide(hit.z, bars, price) === "support" ? "support" : "resistance", color = palette(Object.assign({}, hit.z, { type: side }), false).stroke;
      var pct = hit.lo > 0 ? (hit.hi - hit.lo) / hit.lo * 100 : 0;
      var pctText = tr ? "%" + numFormat("tr-TR", 2).format(pct) : numFormat("en-US", 2).format(pct) + "%";
      zoneCard.style.background = P.tipBg; zoneCard.style.border = "1px solid " + P.tipBorder; zoneCard.style.boxShadow = P.shadow; zoneCard.style.color = P.pillText;
      zoneCard.innerHTML = '<div style="font-weight:700;color:' + color + '"></div><div style="font-weight:700;font-size:14px"></div><div style="color:' + P.tipMuted + '"></div>' +
        '<button type="button" style="position:absolute;top:4px;right:6px;width:22px;height:22px;padding:0;border:0;background:none;color:' + P.tipMuted + ';font-size:17px;line-height:1;cursor:pointer">×</button>';
      var rows = zoneCard.children;
      rows[0].textContent = W[side]; rows[1].textContent = fmtPrice(hit.lo) + " – " + fmtPrice(hit.hi); rows[2].textContent = W.width + " " + pctText;
      rows[3].setAttribute("aria-label", W.close); rows[3].addEventListener("click", function (e) { e.stopPropagation(); closeZoneCard(); });
      zones.selected = hit.z; if (zones.requestUpdate) zones.requestUpdate();
      cardAt = { lo: hit.lo, hi: hit.hi, x: x };
      zoneCard.style.display = "block"; zoneTip.style.display = "none"; placeZoneCard();
    }
    function zoneClick(param) {
      if (!param || !param.point || (param.paneIndex != null && param.paneIndex !== 0)) return;
      var d = window.MLMDraw && MLMDraw._state ? MLMDraw._state() : null;
      if (d && d.key && d.tool && d.tool !== "select") return;  // a drawing tool is placing a point
      var hit = zones.hidden ? null : zoneAt(param);
      if (!hit || !czZone(hit.z)) { closeZoneCard(); showZoneTip(param); return; }
      if (zones.selected === hit.z) { closeZoneCard(); return; }
      openZoneCard(hit, param.point.x);
    }
    function showZoneTip(param) {
      if (!param || !param.point || (param.paneIndex != null && param.paneIndex !== 0)) { zoneTip.style.display = "none"; return; }
      if (zones.hidden) { if (showEventTip(param)) return; zoneTip.style.display = "none"; return; }
      if (showEventTip(param)) return;
      zoneTip.style.whiteSpace = "nowrap"; zoneTip.style.maxWidth = "";
      // A tap can come without a time (touch); take it from the x position, and past the last candle use the last one.
      var price = candles.coordinateToPrice(param.point.y), t = times(), hit = null;
      var time = param.time != null ? param.time : chart.timeScale().coordinateToTime(param.point.x);
      if (time == null && t.length) time = t[t.length - 1];
      if (price == null) { zoneTip.style.display = "none"; return; }
      zoneList.forEach(function (z) {
        if (z.line || z.fibLine) return;
        var lo = Math.min(Number(z.low), Number(z.high)), hi = Math.max(Number(z.low), Number(z.high));
        if (!(price >= lo && price <= hi)) return;
        var start = zoneStart(z, t);
        if (!start || time == null || time < start.time) return;
        if (!hit || hi - lo < hit.hi - hit.lo) hit = { z: z, lo: lo, hi: hi };
      });
      if (!hit || hit.z === zones.selected) { zoneTip.style.display = "none"; return; }
      var name = zoneName(hit.z);
      zoneTip.textContent = (name ? name + "  " : "") + fmtPrice(hit.lo) + " – " + fmtPrice(hit.hi);

      zoneTip.style.display = "block";
      var w = zoneTip.offsetWidth, h = zoneTip.offsetHeight, maxX = container.clientWidth - w - 4;
      var x = Math.max(4, Math.min(param.point.x + 14, maxX)), y = param.point.y - h - 10;
      if (y < 4) y = param.point.y + 14;
      zoneTip.style.left = x + "px"; zoneTip.style.top = y + "px";
    }
    chart.subscribeCrosshairMove(showZoneTip);
    chart.subscribeClick(zoneClick); // a click or tap on a Critical Zone opens its card; elsewhere a tap shows the tip
    function hideZoneTip() { zoneTip.style.display = "none"; }
    container.addEventListener("mouseleave", hideZoneTip);
    // A tapped tooltip must not outlive what it described: scrolling, zooming or new zones / candles clear it.
    chart.timeScale().subscribeVisibleLogicalRangeChange(function () { if (zoneTip.style.display !== "none") hideZoneTip(); placeZoneCard(); });
    // Candle legend (top left, like most charting tools): date, open, high, low, close, the change from the previous
    // close and the volume of the candle under the pointer; the newest candle when the pointer is off the chart.
    var legend = document.createElement("div");
    legend.className = "lc-legend";
    legend.style.cssText = "position:absolute;left:8px;top:6px;z-index:5;pointer-events:none;display:flex;flex-wrap:wrap;gap:2px 10px;max-width:calc(100% - 90px);" +
      "font:500 11.5px " + WATERMARK_FONT + ";color:" + pal().text + ";font-variant-numeric:tabular-nums;text-shadow:0 0 3px " + pal().halo + ",0 0 3px " + pal().halo;
    container.appendChild(legend);
    // Quick comparison labels (README "Quick comparison"): under the legend on the price pane, and on the ratio pane.
    var cmpLabel = document.createElement("div"), ratioLabel = document.createElement("div");
    [cmpLabel, ratioLabel].forEach(function (el) {
      el.style.cssText = "position:absolute;left:8px;z-index:5;pointer-events:none;display:none;max-width:calc(100% - 90px);font:500 11.5px " + WATERMARK_FONT +
        ";color:" + pal().text + ";font-variant-numeric:tabular-nums;text-shadow:0 0 3px " + pal().halo + ",0 0 3px " + pal().halo;
      container.appendChild(el);
    });
    var LEGEND_WORDS = { en: { o: "O", h: "H", l: "L", c: "C", v: "Vol" }, tr: { o: "A", h: "Y", l: "D", c: "K", v: "Hacim" } };
    function legendDate(sec) {
      var intraday = state.tf === "1h" || state.tf === "4h", o = { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" };
      if (intraday) { o.hour = "2-digit"; o.minute = "2-digit"; o.hourCycle = "h23"; }
      return cachedFormat("date", pageLocale(), o).format(new Date(sec * 1000)) + (intraday ? " UTC" : "");
    }
    var legendHover = false;
    function refreshLegend() { if (!legendHover) showLegend(null); }
    function showLegend(param) {
      var bar = null, vol = null, idx = null;
      if (param && param.time != null && param.seriesData && (param.paneIndex == null || param.paneIndex >= 0)) {
        bar = param.seriesData.get(candles); var v = param.seriesData.get(volume); vol = v ? v.value : null; idx = param.logical;
      }
      legendHover = !!(bar && bar.open != null);
      if (!bar || bar.open == null) {
        var all = candles.data(); if (!all.length) { legend.textContent = ""; return; }
        idx = all.length - 1; bar = all[idx]; var vs = volume.data(); vol = vs.length ? vs[vs.length - 1].value : null;
      }
      var prev = idx != null && idx > 0 && candles.dataByIndex ? candles.dataByIndex(Math.round(idx) - 1) : null;
      var w = LEGEND_WORDS[document.documentElement.lang === "tr" ? "tr" : "en"], up = bar.close >= bar.open, col = up ? pal().up : pal().down;
      var base = prev && prev.close != null ? prev.close : bar.open, chg = base ? (bar.close / base - 1) * 100 : null;
      function item(k, v) { return '<span>' + k + ' <b style="color:' + col + ';font-weight:600">' + v + "</b></span>"; }
      var html = '<span style="color:' + pal().strong + '">' + legendDate(bar.time) + "</span>" + item(w.o, fmtPrice(bar.open)) + item(w.h, fmtPrice(bar.high)) +
        item(w.l, fmtPrice(bar.low)) + item(w.c, fmtPrice(bar.close));
      if (chg != null) {
        var p = numFormat(pageLocale(), 2).format(Math.abs(chg)), sg = chg > 0 ? "+" : chg < 0 ? "−" : "";
        html += '<b style="color:' + (chg >= 0 ? pal().up : pal().down) + ';font-weight:600">' + sg + (pageLocale() === "tr-TR" ? "%" + p : p + "%") + "</b>";
      }
      if (vol != null) {
        var vtxt = cachedFormat("num", pageLocale(), { notation: "compact", maximumFractionDigits: 2 }).format(Number(vol));
        html += "<span>" + w.v + ' <b style="color:' + pal().strong + ';font-weight:600">' + (pageLocale() === "tr-TR" ? vtxt + " $" : "$" + vtxt) + "</b></span>";
      }
      legend.innerHTML = html;
    }
    chart.subscribeCrosshairMove(showLegend);
    container.addEventListener("mouseleave", function () { showLegend(null); });
    var sweepMarkers = LC.createSeriesMarkers ? LC.createSeriesMarkers(candles, []) : null;
    var liveLine = null, loadingOlder = false, destroyed = false, generation = 0;
    // Zone archive replay (README "Zone replay"): candles after replayAt (seconds) are empty slots; null = off.
    var replayAt = null;
    var forming = null, liveStatus = "pending", socket = null, retryTimer = null, socketFailures = 0;
    function allRows() { return state.rows.concat(state.tail); }
    // Candle times, rebuilt only when the candle list changes (they are read on every frame by the event marks,
    // the zones and the drawing tools). Callers must not change the returned array.
    var timesCache = { rows: null, rl: -1, tail: null, tl: -1, list: [] }, indTimesCache = { base: null, forming: null, list: [] };
    function times() {
      var c = timesCache;
      if (c.rows !== state.rows || c.rl !== state.rows.length || c.tail !== state.tail || c.tl !== state.tail.length) {
        c.rows = state.rows; c.rl = state.rows.length; c.tail = state.tail; c.tl = state.tail.length;
        c.list = allRows().map(function (r) { return r[0]; });
      }
      return c.list;
    }
    function indicatorTimes() {
      var base = times(), c = indTimesCache, ft = forming ? forming[0] : null;
      if (c.base !== base || c.forming !== ft) { c.base = base; c.forming = ft; c.list = ft == null ? base : base.concat([ft]); }
      return c.list;
    }
    function notify() { if (state.onChange) try { state.onChange(); } catch (error) { /* page re-render only */ } }

    function applyPrecision() {
      if (decimals == null) return;
      var format = localFormat({ minMove: Math.pow(10, -decimals) });
      chart.applyOptions({ localization: localization() }); chart2.applyOptions({ localization: localization() });
      candles.applyOptions({ priceFormat: format });
      emas.forEach(function (s) { s.applyOptions({ priceFormat: format }); });
      avwap.applyOptions({ priceFormat: format });
    }

    // Only the points on the loaded candles: the values are the engine's cumulative ones from the anchor,
    // so the first visible value is never a new average over the loaded window.
    function drawAvwap() {
      var rows = allRows(), first = rows.length ? rows[0][0] : null, last = rows.length ? rows[rows.length - 1][0] : null;
      var data = first === null ? [] : avwapPoints.filter(function (p) { return p.time >= first && p.time <= last; });
      avwap.setData(data);
      avwap.applyOptions({ visible: data.length > 0 });
    }

    // RSI / MACD panes and Bollinger bands (shown on request: setIndicators). Recomputed from the closes,
    // with the forming candle, whenever candles change.
    var indDataCache = { key: null, data: null };
    function indicatorDataNow() {
      var rows = allRows(), v = indicators(rows.map(function (r) { return r[4]; })), x = extraIndicators(rows, v.rsi, state.tf);
      return { tf: state.tf, tenkan: x.tenkan, kijun: x.kijun, spanA: x.spanA, spanB: x.spanB, vwap: x.vwap, vwapKey: x.vwapKey, volume: rows.map(function (r) { return r[5]; }), st: x.st, stDir: x.stDir, psar: x.psar, psarDir: x.psarDir, srsiK: x.srsiK, srsiD: x.srsiD, obv: x.obv, time: rows.map(function (r) { return r[0]; }), high: rows.map(function (r) { return r[2]; }), low: rows.map(function (r) { return r[3]; }), close: rows.map(function (r) { return r[4]; }),
        ema: [0, 1, 2].map(function (i) { return rows.map(function (r) { return r[6 + i]; }); }), rsi: v.rsi, macd: v.macd, signal: v.signal, hist: v.hist, bbUpper: v.bbUpper, bbMid: v.bbMid, bbLower: v.bbLower, warmup: IND_WARMUP };
    }
    function indicatorRows() { var rows = allRows(); return forming ? rows.concat([forming]) : rows; }
    function drawIndicators() {
      microOn();
      var onPrice = indPrefs.st || indPrefs.psar || indPrefs.ichi || indPrefs.vwap;
      if (!Object.keys(indSeries).length && !onPrice) { stLine.set([]); sarDots.set([]); ichi.set(null); vwapLine.set([]); return; }
      var rows = indicatorRows(), v = indicators(rows.map(function (r) { return r[4]; })), warm = Math.min(IND_WARMUP, Math.max(0, rows.length - 1));
      var x = onPrice || indSeries.srsiK || indSeries.obv ? extraIndicators(rows, v.rsi, state.tf) : null;
      var points = function (values, from) {
        var list = [];
        for (var i = from; i < rows.length; i++) if (values[i] != null && isFinite(values[i])) list.push({ time: rows[i][0], value: values[i] });
        return list;
      };
      if (indSeries.bbUpper) { indSeries.bbUpper.setData(points(v.bbUpper, 19)); indSeries.bbMid.setData(points(v.bbMid, 19)); indSeries.bbLower.setData(points(v.bbLower, 19)); }
      if (indSeries.rsi) indSeries.rsi.setData(points(v.rsi, warm));
      if (indSeries.macd) {
        indSeries.macd.setData(points(v.macd, warm)); indSeries.signal.setData(points(v.signal, warm));
        var hist = [];
        for (var i = warm; i < rows.length; i++) {
          var h = v.hist[i], prev = v.hist[i - 1];
          hist.push({ time: rows[i][0], value: h, color: h >= 0 ? rgba(pal().upRgb, h >= prev ? 0.75 : 0.35) : rgba(pal().downRgb, h <= prev ? 0.75 : 0.35) });
        }
        indSeries.hist.setData(hist);
      }
      // Supertrend: green under the candles while the direction is up, red above them while it is down; a gap
      // (whitespace point) where the direction turns, so the two lines never join.
      var stPoints = [];
      if (indPrefs.st && x) for (var s1 = Math.min(20, rows.length); s1 < rows.length; s1++) if (x.st[s1] != null) stPoints.push({ time: rows[s1][0], value: x.st[s1], dir: x.stDir[s1] });
      stLine.set(stPoints);
      var ps = [];
      if (indPrefs.psar && x) for (var s2 = Math.min(20, rows.length); s2 < rows.length; s2++) if (x.psar[s2] != null) ps.push({ time: rows[s2][0], value: x.psar[s2], dir: x.psarDir[s2], start: x.psarDir[s2 - 1] != null && x.psarDir[s2 - 1] !== x.psarDir[s2] });
      sarDots.set(ps);
      ichi.set(indPrefs.ichi && x ? { from: Math.min(26, rows.length), tenkan: x.tenkan, kijun: x.kijun, spanA: x.spanA, spanB: x.spanB, close: rows.map(function (r) { return r[4]; }) } : null);
      var vw = [];
      if (indPrefs.vwap && x) for (var s3 = 0; s3 < rows.length; s3++) vw.push({ time: rows[s3][0], value: x.vwap[s3], dir: x.vwapKey[s3], color: pal().orange });
      vwapLine.set(vw);
      if (indSeries.srsiK) { indSeries.srsiK.setData(points(x.srsiK, warm)); indSeries.srsiD.setData(points(x.srsiD, warm)); }
      if (indSeries.obv) indSeries.obv.setData(points(x.obv, 1));
      if (indSeries.delta) drawFlow(rows);
      if (indSeries.oi || indSeries.fund || indSeries.lsr || indSeries.basis) drawDeriv(rows);
      drawCompare(rows);
    }
    // ---- Candle delta and CVD (README roadmap "Candle delta and CVD") ----
    // Delta = taker buy minus taker sell volume of a candle in USD (Binance klines: quote volume field 7, taker buy
    // quote volume field 10); CVD = its running sum from the first candle loaded (its level is arbitrary, its slope
    // is the point). Fetched in the browser for the pair and timeframe on screen: FLOW_PAGES x 1000 candles back from
    // now; the last page again every minute. Nothing for the tokenized stocks (not on Binance).
    // Perpetuals: Binance USDT-M futures klines (fapi, open to browsers; the same taker fields), FLOW_PAGES x 1000
    // candles back. Binance futures is closed in some countries: then OKX's taker volume of the USDT swap in USD
    // (functions/api/taker-volume.js: OKX does not let browsers call it), at most 1440 candles back. Bybit's klines
    // carry no taker split. The perp lines have scales of their own (no axis; their last value is labelled), so the shapes
    // compare: where the two CVDs part, spot and perps disagree.
    var FLOW_PAGES = 5, flowData = { key: null, map: {}, fut: {}, loading: false, first: null }, flowTimer = null;
    var FUT_TF = { "1h": 1, "4h": 1, "1d": 1, "1w": 1 };
    function futFetch() {
      return fetch("/api/taker-volume?pair=" + state.pair + "&tf=" + state.tf, { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
    }
    function futTake(data, doc) { (doc && doc.rows || []).forEach(function (x) { data.fut[x[0]] = x[1] - x[2]; }); }
    var FAPI = "https://fapi.binance.com/fapi/v1/";
    // Binance perp klines back `candles` candles: [[openSec, close, takerBuyQuote, quoteVolume]].
    function binancePerp(candles, pages) {
      var start = Date.now() - candles * STEP[state.tf] * 1000;
      return backPages(function (end) {
        return getJson(FAPI + "klines?symbol=" + state.pair + "&interval=" + state.tf + "&limit=1000" + (end ? "&endTime=" + end : "")).then(function (list) {
          list = Array.isArray(list) ? list : [];
          return [list.map(function (k) { return [Number(k[0]) / 1000, Number(k[4]), Number(k[10]) || 0, Number(k[7]) || 0]; }), list.length ? Number(list[0][0]) : 0];
        });
      }, start, pages);
    }
    function binanceFutTake(data, list) { list.forEach(function (k) { data.fut[k[0]] = k[2] - (k[3] - k[2]); }); }
    function loadFut(data) {
      if (!FUT_TF[state.tf] || !/USDT$/.test(state.pair)) return Promise.resolve();
      return binancePerp(FLOW_PAGES * 1000, FLOW_PAGES).then(function (list) {
        if (!list.length) throw new Error("no binance perp");
        if (flowData === data) { data.futSrc = "binance"; binanceFutTake(data, list); }
      }).catch(function () {
        return futFetch().then(function (doc) { if (flowData === data) { data.futSrc = "okx"; futTake(data, doc); } });
      }).catch(function () { /* no perp: its lines stay empty */ });
    }
    function flowKey() { return state.pair + "|" + state.tf; }
    function flowPage(endMs) {
      var url = BINANCE_REST + "?symbol=" + state.pair + "&interval=" + state.tf + "&limit=" + KLINE_LIMIT + (endMs ? "&endTime=" + endMs : "");
      return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
    }
    function flowTake(data, klines) {
      klines.forEach(function (k) {
        var t = Math.floor(Number(k[0]) / 1000), total = Number(k[7]) || 0, buy = Number(k[10]) || 0;
        data.map[t] = buy - (total - buy);
        if (data.first === null || t < data.first) data.first = t;
      });
    }
    function loadFlow() {
      var key = flowKey();
      if (onchain() || (flowData.key === key && (flowData.loading || flowData.first !== null))) return;
      var data = flowData = { key: key, map: {}, fut: {}, loading: true, first: null }, pages = 0;
      function next(endMs) {
        return flowPage(endMs).then(function (klines) {
          if (flowData !== data || !Array.isArray(klines) || !klines.length) return;
          flowTake(data, klines); pages++;
          if (klines.length === KLINE_LIMIT && pages < FLOW_PAGES) return next(Number(klines[0][0]) - 1);
        });
      }
      Promise.all([next(null).catch(function () { /* no data: the panes stay empty */ }), loadFut(data)]).then(function () {
        if (flowData !== data || destroyed) return;
        data.loading = false; drawIndicators();
      });
      clearInterval(flowTimer);
      flowTimer = setInterval(function () {
        if (destroyed || !indPrefs.cvd || flowData.key !== flowKey() || flowData.loading) return;
        var current = flowData;
        flowPage(null).then(function (klines) { if (flowData === current && Array.isArray(klines)) { flowTake(current, klines.slice(-3)); drawIndicators(); } }).catch(function () {});
        if (current.futSrc === "binance") getJson(FAPI + "klines?symbol=" + state.pair + "&interval=" + state.tf + "&limit=3").then(function (list) {
          if (flowData === current && Array.isArray(list)) { binanceFutTake(current, list.map(function (k) { return [Number(k[0]) / 1000, Number(k[4]), Number(k[10]) || 0, Number(k[7]) || 0]; })); drawIndicators(); }
        }).catch(function () {});
        else if (current.futSrc === "okx") futFetch().then(function (doc) { if (flowData === current) { futTake(current, { rows: (doc.rows || []).slice(-3) }); drawIndicators(); } }).catch(function () {});
      }, 60000);
    }
    function drawFlow(rows) {
      if (flowData.key !== flowKey()) { ["delta", "deltaFut", "cvd", "cvdFut"].forEach(function (k) { indSeries[k].setData([]); }); loadFlow(); return; }
      var bars = [], line = [], futBars = [], futLine = [], sum = 0, futSum = null, P = pal();
      for (var i = 0; i < rows.length; i++) {
        var t = rows[i][0], d = flowData.map[t], f = flowData.fut[t];
        if (replayAt !== null && t > replayAt) continue;
        if (d != null) {
          sum += d;
          bars.push({ time: t, value: d, color: rgba(d >= 0 ? P.upRgb : P.downRgb, 0.6) });
          line.push({ time: t, value: sum });
        }
        if (f != null) {
          futSum = (futSum === null ? 0 : futSum) + f;
          futBars.push({ time: t, value: f });
          futLine.push({ time: t, value: futSum });
        }
      }
      indSeries.delta.setData(bars); indSeries.cvd.setData(line);
      // The perp lines say which exchange they come from (Binance futures, or OKX where it cannot be reached).
      var fsrc = flowData.futSrc === "binance" ? "Binance" : flowData.futSrc === "okx" ? "OKX" : "", fw = document.documentElement.lang === "tr" ? "vadeli" : "perp";
      if (fsrc && indSeries.deltaFut.__src !== fsrc) { indSeries.deltaFut.__src = fsrc; indSeries.deltaFut.applyOptions({ title: "Delta " + fw + " · " + fsrc }); indSeries.cvdFut.applyOptions({ title: "CVD " + fw + " · " + fsrc }); }
      indSeries.deltaFut.setData(futBars); indSeries.cvdFut.setData(futLine);
    }
    // ---- Derivatives history (README "Derivatives history") ----
    // The USDT perpetual of the pair on screen, fetched in the browser when a pane is turned on, back DERIV_CANDLES
    // candles. Binance futures (open to browsers, closed in some countries; then Bybit): funding (every 8 h; a candle
    // shows the mean of the fundings in it, in %) and the perp klines for the basis: perp close against the spot close
    // of the same candle, in basis points (as on the live flow page). Bybit (Binance keeps only 30 days of these): open interest (coins, shown in USD at the
    // candle's close) and the account long/short ratio (longs / shorts). A Gate liquidation pane was removed on
    // 22 Dec 2026 (one small exchange's figures read as the market's). Weeks: from days (Bybit). Each
    // point goes to the candle it falls in. Refreshed every 5 minutes while a pane is on. Nothing for tokenized stocks.
    var DERIV_CANDLES = 1000, derivData = { key: null }, derivTimer = null;
    function derivWords() {
      var tr = document.documentElement.lang === "tr";
      return { oi: tr ? "Açık pozisyon" : "Open interest", fund: tr ? "Fonlama" : "Funding", lsr: "Long/short",
        basis: tr ? "Spot-vadeli fark" : "Perp basis" };
    }
    function getJson(url) { return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
    function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
    function derivStart() { return Date.now() - DERIV_CANDLES * STEP[state.tf] * 1000; }
    var BYBIT = "https://api.bybit.com/v5/market/";
    // Pages back in time until `start`: `page(endMs)` gives [list, oldestMs]. A page that fails (a source's history
    // ends with an error on some) ends the walk with what came before it; only a failing first page fails the load.
    function backPages(page, start, maxPages, gap) {
      var out = [], n = 0;
      function next(end) {
        return page(end).then(function (r) {
          out = out.concat(r[0]); n++;
          if (!r[0].length || r[1] <= start || n >= maxPages) return out;
          return wait(gap || 120).then(function () { return next(r[1] - 1); });
        }, function (error) { if (n) return out; throw error; });
      }
      return next(null);
    }
    var bybitIv = function (tf) { return tf === "1w" ? "1d" : tf; };
    function loadOi(sym) {
      var cursor = "", out = [], n = 0, start = derivStart();
      function next() {
        return getJson(BYBIT + "open-interest?category=linear&symbol=" + sym + "&intervalTime=" + bybitIv(state.tf) + "&limit=200" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""))
          .then(function (j) {
            var list = (j.result && j.result.list) || [];
            list.forEach(function (x) { out.push([Number(x.timestamp) / 1000, Number(x.openInterest)]); });
            cursor = j.result && j.result.nextPageCursor; n++;
            if (!list.length || !cursor || Number(list[list.length - 1].timestamp) <= start || n >= 30) return out;
            return wait(120).then(next);
          }, function (error) { if (n) return out; throw error; });
      }
      return next();
    }
    function loadFund(sym) {
      return backPages(function (end) {
        return getJson(FAPI + "fundingRate?symbol=" + sym + "&limit=1000" + (end ? "&endTime=" + end : "")).then(function (list) {
          list = Array.isArray(list) ? list : [];
          return [list.map(function (x) { return [Number(x.fundingTime) / 1000, Number(x.fundingRate) * 100]; }), list.length ? Number(list[0].fundingTime) : 0];
        });
      }, derivStart(), 6).then(function (list) { if (!list.length) throw new Error("no binance funding"); list.src = "Binance"; return list; })
        .catch(function () { return loadFundBybit(sym).then(function (l) { l.src = "Bybit"; return l; }); });
    }
    function loadFundBybit(sym) {
      return backPages(function (end) {
        return getJson(BYBIT + "funding/history?category=linear&symbol=" + sym + "&limit=200" + (end ? "&endTime=" + end : "")).then(function (j) {
          var list = (j.result && j.result.list) || [];
          return [list.map(function (x) { return [Number(x.fundingRateTimestamp) / 1000, Number(x.fundingRate) * 100]; }), list.length ? Number(list[list.length - 1].fundingRateTimestamp) : 0];
        });
      }, derivStart(), 20);
    }
    function loadLsr(sym) {
      return backPages(function (end) {
        return getJson(BYBIT + "account-ratio?category=linear&symbol=" + sym + "&period=" + bybitIv(state.tf) + "&limit=500" + (end ? "&endTime=" + end : "")).then(function (j) {
          var list = (j.result && j.result.list) || [];
          return [list.map(function (x) { var b = Number(x.buyRatio), s = Number(x.sellRatio); return [Number(x.timestamp) / 1000, s > 0 ? b / s : null]; }), list.length ? Number(list[list.length - 1].timestamp) : 0];
        });
      }, derivStart(), 10);
    }
    function loadPerpClose(sym) {
      return binancePerp(DERIV_CANDLES, 2).then(function (list) { if (!list.length) throw new Error("no binance perp"); var l = list.map(function (k) { return [k[0], k[1]]; }); l.src = "Binance"; return l; })
        .catch(function () { return loadPerpCloseBybit(sym).then(function (l) { l.src = "Bybit"; return l; }); });
    }
    function loadPerpCloseBybit(sym) {
      var iv = { "1h": "60", "4h": "240", "1d": "D", "1w": "W" }[state.tf];
      return backPages(function (end) {
        return getJson(BYBIT + "kline?category=linear&symbol=" + sym + "&interval=" + iv + "&limit=1000" + (end ? "&end=" + end : "")).then(function (j) {
          var list = (j.result && j.result.list) || [];
          return [list.map(function (k) { return [Number(k[0]) / 1000, Number(k[4])]; }), list.length ? Number(list[list.length - 1][0]) : 0];
        });
      }, derivStart(), 3);
    }
    function loadDeriv(force) {
      var key = state.pair + "|" + state.tf, sym = state.pair, base = state.pair.replace(/USDT$/, "");
      if (onchain() || !/USDT$/.test(sym)) return;
      var fresh = derivData.key !== key, data = fresh ? (derivData = { key: key }) : derivData;
      var want = { oi: indPrefs.oi, fund: indPrefs.fund, lsr: indPrefs.lsr, basis: indPrefs.basis };
      var jobs = { oi: loadOi, fund: loadFund, lsr: loadLsr, basis: loadPerpClose };
      var SRC = { oi: "Bybit", lsr: "Bybit" }; // the sources with no fallback
      Object.keys(want).forEach(function (k) {
        if (!want[k] || data[k + "Busy"] || (data[k] && !force)) return;
        data[k + "Busy"] = true;
        jobs[k](sym).then(function (list) { if (derivData === data) { data[k] = list; data[k + "Src"] = list.src || SRC[k]; } })
          .catch(function () { if (derivData === data && !data[k]) data[k] = []; })
          .then(function () { data[k + "Busy"] = false; if (derivData === data && !destroyed) drawIndicators(); });
      });
      if (fresh) {
        clearInterval(derivTimer);
        derivTimer = setInterval(function () { if (!destroyed && (indPrefs.oi || indPrefs.fund || indPrefs.lsr || indPrefs.basis)) loadDeriv(true); }, 5 * 60000);
      }
    }
    // Points [tSec, value…] into the candles they fall in: "last", "mean" or "sum" per candle.
    function perCandle(T, list, col, how) {
      var out = {}, cnt = {};
      if (!list || !T.length) return out;
      list.forEach(function (x) {
        var t = x[0], v = x[col];
        if (v == null || !isFinite(v) || t < T[0]) return;
        var lo = 0, hi = T.length - 1;
        if (t >= T[hi]) lo = hi; else { while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; } }
        var c = T[lo];
        if (how === "last") { if (!(c in out) || t >= cnt[c]) { out[c] = v; cnt[c] = t; } }
        else { out[c] = (out[c] || 0) + v; cnt[c] = (cnt[c] || 0) + 1; }
      });
      if (how === "mean") Object.keys(out).forEach(function (c) { out[c] /= cnt[c]; });
      return out;
    }
    function drawDeriv(rows) {
      var key = state.pair + "|" + state.tf;
      loadDeriv(false);  // starts what is turned on and not loaded yet
      var T = rows.map(function (r) { return r[0]; }), close = {}, P = pal(), d = derivData.key === key ? derivData : {};
      rows.forEach(function (r) { close[r[0]] = r[4]; });
      // Each pane says where its figures come from (one exchange, not the market; the live flow page sums its venues).
      var dw = derivWords();
      [["oi", "oi"], ["fund", "fund"], ["lsr", "lsr"], ["basis", "basis"]].forEach(function (x) {
        var sr = indSeries[x[0]], src = d[x[1] + "Src"]; if (!sr || !src) return;
        var title = dw[x[0]] + " · " + src;
        if (sr.__title !== title) { sr.__title = title; sr.applyOptions({ title: title }); }
      });
      var shown = function (t) { return replayAt === null || t <= replayAt; };
      function series(map, fn) { return T.filter(function (t) { return map[t] != null && shown(t); }).map(function (t) { return fn(t, map[t]); }); }
      if (indSeries.oi) { var oi = perCandle(T, d.oi, 1, "last"); indSeries.oi.setData(series(oi, function (t, v) { return { time: t, value: v * close[t] }; })); }
      if (indSeries.fund) {
        // Fundings sit on the hour they are paid: on 1h / 4h candles one per candle at most; the mean on longer ones.
        var f = perCandle(T, d.fund, 1, "mean");
        indSeries.fund.setData(series(f, function (t, v) { return { time: t, value: v, color: rgba(v >= 0 ? P.upRgb : P.downRgb, 0.7) }; }));
      }
      if (indSeries.lsr) indSeries.lsr.setData(series(perCandle(T, d.lsr, 1, "last"), function (t, v) { return { time: t, value: v }; }));
      if (indSeries.basis) {
        var pc = perCandle(T, d.basis, 1, "last");
        indSeries.basis.setData(series(pc, function (t, v) { var b = (v / close[t] - 1) * 10000; return { time: t, value: b, color: rgba(b >= 0 ? P.upRgb : P.downRgb, 0.7) }; }));
      }
    }
    // ---- Footprint and TPO (README "Footprint and TPO") ----
    // Both drawn on the price pane behind the candles, from Binance spot klines of a smaller interval fetched in the
    // browser (nothing for the tokenized stocks). Footprint: for the last MICRO_CANDLES candles, each candle's volume
    // by price, taker sells to the left of the candle and taker buys to the right, each candle scaled to its own
    // largest row, over the candles and see-through; the row with the most volume (POC) outlined. Each small kline's
    // volume is spread evenly over its own low-high, so it is an approximation at the small interval's resolution, not
    // the trade tape. Rows merge on screen until they are tall enough to read; sell x buy figures when zoomed in (a
    // candle 64 px wide or more). Turning it on zooms to the last MICRO_CANDLES / 1.5 candles. TPO (market profile): per session (1H and 4H charts: the UTC day from 30-minute
    // periods; 1D: the week from 4-hour periods; none on 1W, a month is too narrow there) the number of periods that traded at each
    // price; the POC (most periods) and the value area (70 % of the periods around the POC) marked; letters (A, B, ...
    // one per period in time order) when zoomed in. Refreshed every minute while on.
    var MICRO = { "1h": { fp: "1m", tpo: "30m", ses: "day" }, "4h": { fp: "5m", tpo: "30m", ses: "day" },
      "1d": { fp: "30m", tpo: "4h", ses: "week" }, "1w": { fp: "4h", tpo: null, ses: "month" } };
    var MICRO_CANDLES = 40, TPO_SESSIONS = 20, microData = { key: null }, microTimer = null;
    var TPO_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
    function sessionOf(t, ses) {
      if (ses === "day") return Math.floor(t / 86400) * 86400;
      if (ses === "week") { var d = Math.floor(t / 86400); return (d - ((d + 3) % 7)) * 86400; }
      var D = new Date(t * 1000); return Date.UTC(D.getUTCFullYear(), D.getUTCMonth(), 1) / 1000;
    }
    function sessionAfter(s, ses) {
      if (ses === "day") return s + 86400;
      if (ses === "week") return s + 7 * 86400;
      var D = new Date(s * 1000); return Date.UTC(D.getUTCFullYear(), D.getUTCMonth() + 1, 1) / 1000;
    }
    function candleOf(t) { return state.tf === "1w" ? sessionOf(t, "week") : Math.floor(t / STEP[state.tf]) * STEP[state.tf]; }
    function niceStep(x) { if (!(x > 0)) return 0; var p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), m = x / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
    function median(list) { var s = list.slice().sort(function (a, b) { return a - b; }); return s.length ? s[s.length >> 1] : 0; }
    // Binance spot klines of interval `iv` from fromSec on, forward pages of 1000 (at most 12).
    function spotSince(iv, fromSec) {
      var out = [], pages = 0;
      function next(start) {
        return getJson(BINANCE_REST + "?symbol=" + state.pair + "&interval=" + iv + "&limit=1000&startTime=" + start).then(function (list) {
          list = Array.isArray(list) ? list : []; out = out.concat(list); pages++;
          if (list.length === 1000 && pages < 12) return wait(120).then(function () { return next(Number(list[list.length - 1][0]) + 1); });
          return out;
        });
      }
      return next(fromSec * 1000);
    }
    // Footprint rows of the candles from `klines`: { candleOpen: { rows: { binIndex: [sell, buy] }, poc } } (USD).
    function fpBuild(klines, tick, into) {
      var touched = {};
      klines.forEach(function (k) {
        var c = candleOf(Number(k[0]) / 1000);
        if (!touched[c]) { touched[c] = 1; into[c] = { rows: {}, poc: null }; }
        var lo = Number(k[3]), hi = Number(k[2]), q = Number(k[7]) || 0, b = Number(k[10]) || 0;
        if (!(lo > 0) || !(q > 0)) return;
        var b0 = Math.floor(lo / tick), b1 = Math.floor(hi / tick), n = b1 - b0 + 1, rows = into[c].rows;
        for (var i = b0; i <= b1; i++) { var r = rows[i] || (rows[i] = [0, 0]); r[0] += (q - b) / n; r[1] += b / n; }
      });
      Object.keys(touched).forEach(function (c) {
        var best = -1, rows = into[c].rows;
        Object.keys(rows).forEach(function (i) { var v = rows[i][0] + rows[i][1]; if (v > best) { best = v; into[c].poc = Number(i); } });
      });
    }
    // TPO of the sessions in `klines`: { sessionStart: { counts: { bin: n }, letters: { bin: [periodIndex…] }, poc, vaLo, vaHi } }.
    function tpoBuild(klines, tick, ses, into) {
      var touched = {};
      klines.forEach(function (k) {
        var t = Number(k[0]) / 1000, s = sessionOf(t, ses);
        if (!touched[s]) { touched[s] = 1; into[s] = { counts: {}, letters: {}, periods: 0 }; }
        var lo = Number(k[3]), hi = Number(k[2]), S = into[s], p = S.periods++;
        if (!(lo > 0)) return;
        for (var i = Math.floor(lo / tick); i <= Math.floor(hi / tick); i++) { S.counts[i] = (S.counts[i] || 0) + 1; (S.letters[i] || (S.letters[i] = [])).push(p); }
      });
      Object.keys(touched).forEach(function (s) {
        var S = into[s], bins = Object.keys(S.counts).map(Number).sort(function (a, b) { return a - b; });
        if (!bins.length) return;
        var total = 0, poc = bins[0];
        bins.forEach(function (i) { total += S.counts[i]; if (S.counts[i] > S.counts[poc]) poc = i; });
        // Value area: from the POC, add the busier neighbour row until 70 % of the periods are inside.
        var lo = poc, hi = poc, sum = S.counts[poc], lowest = bins[0], highest = bins[bins.length - 1];
        while (sum < total * 0.7 && (lo > lowest || hi < highest)) {
          var up = hi < highest ? (S.counts[hi + 1] || 0) : -1, dn = lo > lowest ? (S.counts[lo - 1] || 0) : -1;
          if (up >= dn) { hi++; sum += Math.max(up, 0); } else { lo--; sum += Math.max(dn, 0); }
        }
        S.poc = poc; S.vaLo = lo; S.vaHi = hi;
      });
    }
    function microKey() { return state.pair + "|" + state.tf; }
    function loadMicro() {
      var m = MICRO[state.tf], key = microKey();
      if (!m || onchain()) { microData = { key: key }; micro.requestUpdate && micro.requestUpdate(); return; }
      if (microData.key !== key) microData = { key: key };
      var data = microData, now = Date.now() / 1000;
      if (indPrefs.fp && !data.fp && !data.fpBusy) {
        data.fpBusy = true;
        var rows = allRows().slice(-MICRO_CANDLES);
        if (rows.length) {
          data.fpTick = niceStep(median(rows.map(function (r) { return r[2] - r[3]; })) / 16);
          spotSince(m.fp, rows[0][0]).then(function (kl) {
            if (microData !== data || !data.fpTick) return;
            var into = {}; fpBuild(kl, data.fpTick, into); data.fp = into; data.fpBusy = false; microDraw();
          }).catch(function () { data.fpBusy = false; });
        } else data.fpBusy = false;
      }
      if (indPrefs.tpo && m.tpo && !data.tpo && !data.tpoBusy) {
        data.tpoBusy = true;
        var start = sessionOf(now, m.ses);
        for (var i = 1; i < TPO_SESSIONS; i++) start = sessionOf(start - 1, m.ses);
        spotSince(m.tpo, start).then(function (kl) {
          if (microData !== data || !kl.length) { data.tpoBusy = false; return; }
          var bySes = {};
          kl.forEach(function (k) { var s = sessionOf(Number(k[0]) / 1000, m.ses), S = bySes[s] || (bySes[s] = [Infinity, -Infinity]); S[0] = Math.min(S[0], Number(k[3])); S[1] = Math.max(S[1], Number(k[2])); });
          data.tpoTick = niceStep(median(Object.keys(bySes).map(function (s) { return bySes[s][1] - bySes[s][0]; })) / 28);
          var into = {}; if (data.tpoTick) tpoBuild(kl, data.tpoTick, m.ses, into);
          data.tpo = into; data.tpoBusy = false; microDraw();
        }).catch(function () { data.tpoBusy = false; });
      }
      clearInterval(microTimer);
      microTimer = setInterval(function () {
        if (destroyed || (!indPrefs.fp && !indPrefs.tpo) || microData !== data) return;
        var t = Date.now() / 1000;
        if (data.fp && data.fpTick) spotSince(m.fp, candleOf(t) - STEP[state.tf]).then(function (kl) { if (microData === data) { fpBuild(kl, data.fpTick, data.fp); microDraw(); } }).catch(function () {});
        if (data.tpo && data.tpoTick) spotSince(m.tpo, sessionOf(t, m.ses)).then(function (kl) { if (microData === data) { tpoBuild(kl, data.tpoTick, m.ses, data.tpo); microDraw(); } }).catch(function () {});
      }, 60000);
    }
    function microDraw() { if (micro.requestUpdate) micro.requestUpdate(); }
    function microOn() {
      if (!indPrefs.fp && !indPrefs.tpo) { clearInterval(microTimer); microTimer = null; microDraw(); return; }
      if (microData.key !== microKey() || (indPrefs.fp && !microData.fp) || (indPrefs.tpo && MICRO[state.tf] && MICRO[state.tf].tpo && !microData.tpo)) loadMicro();
      microDraw();
    }
    function shortNum(v) { var a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(1) + "B" : a >= 1e6 ? (v / 1e6).toFixed(1) + "M" : a >= 1e3 ? (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K" : v.toFixed(0); }
    var micro = { chart: null, series: null, requestUpdate: null };
    function microCanvas(top) {
      return function (target) {
        var data = microData; if (!micro.chart || !micro.series || data.key !== microKey()) return;
        var ts = micro.chart.timeScale(), sr = micro.series, P = pal(), spacing = ts.options().barSpacing || 6;
        var X = function (t) { var l = eventMarks.logical(t); return l === null ? null : ts.logicalToCoordinate(l); };
        target.useMediaCoordinateSpace(function (scope) {
          var ctx = scope.context, W = scope.mediaSize.width;
          if (indPrefs.tpo && data.tpo && data.tpoTick && !top) {
            var m = MICRO[state.tf], tick = data.tpoTick, list = [], maxC = 1;
            Object.keys(data.tpo).forEach(function (s) {
              s = Number(s); var S = data.tpo[s];
              if (S.poc == null || (replayAt !== null && sessionAfter(s, m.ses) > replayAt)) return;
              var x0 = X(s), x1 = X(sessionAfter(s, m.ses));
              if (x0 === null || x1 === null || x1 < 0 || x0 > W) return;
              list.push([x0, x1, S]); Object.keys(S.counts).forEach(function (i) { maxC = Math.max(maxC, S.counts[i]); });
            });
            list.forEach(function (it) {
              var x0 = it[0] - spacing / 2, S = it[2], u = Math.min(12, (it[1] - it[0]) * 0.92 / maxC);
              var bins = Object.keys(S.counts).map(Number), rowH = Math.abs(sr.priceToCoordinate(0) - sr.priceToCoordinate(tick));
              var letters = u >= 6 && rowH >= 8;
              bins.forEach(function (i) {
                var y0 = sr.priceToCoordinate((i + 1) * tick), y1 = sr.priceToCoordinate(i * tick);
                if (y0 === null || y1 === null) return;
                var h = Math.max(1, y1 - y0 - (rowH > 4 ? 1 : 0)), inVa = i >= S.vaLo && i <= S.vaHi;
                if (letters) {
                  ctx.font = Math.min(12, Math.floor(rowH - 1)) + "px ui-monospace,Menlo,Consolas,monospace"; ctx.textBaseline = "middle";
                  ctx.fillStyle = rgba(i === S.poc ? P.goldRgb : inVa ? P.inkRgb : P.mutedRgb, i === S.poc ? 0.95 : inVa ? 0.85 : 0.55);
                  S.letters[i].forEach(function (p, j) { ctx.fillText(TPO_LETTERS.charAt(p % TPO_LETTERS.length), x0 + j * u, y0 + h / 2); });
                } else {
                  ctx.fillStyle = rgba(i === S.poc ? P.goldRgb : inVa ? P.inkRgb : P.mutedRgb, i === S.poc ? 0.6 : inVa ? 0.38 : 0.22);
                  ctx.fillRect(x0, y0, S.counts[i] * u, h);
                }
              });
              var py = sr.priceToCoordinate((S.poc + 0.5) * tick);
              if (py !== null) { ctx.strokeStyle = rgba(P.goldRgb, 0.7); ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(it[1] - spacing / 2, py); ctx.stroke(); ctx.setLineDash([]); }
            });
          }
          if (indPrefs.fp && data.fp && data.fpTick && top) {
            // Rows merge (g at a time) until they are tall enough: 3 px for the bars, 12 px for the figures.
            var tick1 = data.fpTick, half = spacing * 0.47, rowPx = Math.abs(sr.priceToCoordinate(0) - sr.priceToCoordinate(tick1)) || 1;
            var figures = spacing >= 64, g = Math.max(1, Math.ceil((figures ? 12 : 3) / rowPx)), ftick = tick1 * g, fRowH = rowPx * g;
            Object.keys(data.fp).forEach(function (c) {
              c = Number(c); if (replayAt !== null && c > replayAt) return;
              var x = X(c), F = data.fp[c]; if (x === null || x < -spacing || x > W + spacing) return;
              var rows = {}, max = 0, poc = null, best = -1;
              Object.keys(F.rows).forEach(function (k) { var G = Math.floor(Number(k) / g), r = rows[G] || (rows[G] = [0, 0]); r[0] += F.rows[k][0]; r[1] += F.rows[k][1]; });
              Object.keys(rows).forEach(function (G) { var r = rows[G]; max = Math.max(max, r[0], r[1]); if (r[0] + r[1] > best) { best = r[0] + r[1]; poc = Number(G); } });
              if (!max) return;
              Object.keys(rows).forEach(function (k) {
                var i = Number(k), r = rows[k], y0 = sr.priceToCoordinate((i + 1) * ftick), y1 = sr.priceToCoordinate(i * ftick);
                if (y0 === null || y1 === null) return;
                var h = Math.max(1, y1 - y0 - (fRowH > 4 ? 1 : 0)), a = figures ? 0.28 : i === poc ? 0.8 : 0.5;
                ctx.fillStyle = rgba(P.downRgb, a); ctx.fillRect(x - r[0] / max * half, y0, r[0] / max * half, h);
                ctx.fillStyle = rgba(P.upRgb, a); ctx.fillRect(x, y0, r[1] / max * half, h);
                if (figures) {
                  ctx.font = Math.min(11, Math.floor(fRowH - 2)) + "px Inter,system-ui,sans-serif"; ctx.textBaseline = "middle";
                  ctx.fillStyle = P.strong; var mid = y0 + h / 2;
                  ctx.textAlign = "right"; ctx.fillText(shortNum(r[0]), x - 4, mid);
                  ctx.textAlign = "left"; ctx.fillText(shortNum(r[1]), x + 4, mid);
                  ctx.textAlign = "start";
                }
              });
              var py0 = sr.priceToCoordinate((poc + 1) * ftick), py1 = sr.priceToCoordinate(poc * ftick);
              if (py0 !== null && py1 !== null) { ctx.strokeStyle = P.gold; ctx.lineWidth = 1; ctx.strokeRect(x - half, py0, 2 * half, py1 - py0); }
            });
          }
        });
      };
    }
    candles.attachPrimitive({
      attached: function (p) { micro.chart = p.chart; micro.series = p.series; micro.requestUpdate = p.requestUpdate; },
      detached: function () { micro.chart = null; micro.series = null; micro.requestUpdate = null; },
      updateAllViews: function () {},
      paneViews: function () {
        return [{ zOrder: function () { return "bottom"; }, renderer: function () { return { draw: microCanvas(false) }; } },
          { zOrder: function () { return "top"; }, renderer: function () { return { draw: microCanvas(true) }; } }];
      }
    });
    function layoutIndicators() {
      Object.keys(indSeries).forEach(function (key) { (indSeries[key].__c || chart).removeSeries(indSeries[key]); });
      indSeries = {};
      while (chart.panes().length > 2) chart.removePane(chart.panes().length - 1);
      while (chart2.panes().length > 1) chart2.removePane(chart2.panes().length - 1);
      // Pane 0 and 1 are the price and volume panes of the price chart; indicator pane k (from 2) is pane k − 2 of
      // the indicator chart.
      var add = function (type, options, p) { return p >= 2 ? chart2.addSeries(type, options, p - 2) : chart.addSeries(type, options, p); };
      var priceFormat = decimals == null ? undefined : { type: "price", precision: decimals, minMove: Math.pow(10, -decimals) };
      var line = function (color, extra) { return Object.assign({ color: color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, extra || {}); };
      if (indPrefs.bb) {
        // Upper gold, middle pink, lower purple (2 px), so the three bands read apart from the EMAs.
        var bb = function (color) { return line(color, Object.assign({ lineWidth: 2 }, priceFormat ? { priceFormat: priceFormat } : {})); };
        indSeries.bbUpper = add(LC.LineSeries, bb(pal().gold), 0);
        indSeries.bbMid = add(LC.LineSeries, bb(pal().pink), 0);
        indSeries.bbLower = add(LC.LineSeries, bb(pal().purple), 0);
      }
      var pane = 2;
      if (indPrefs.rsi) {
        indSeries.rsi = add(LC.LineSeries, line(pal().purple, { lineWidth: 1.5, lastValueVisible: true, title: "RSI 14", priceFormat: { type: "price", precision: 1, minMove: 0.1 },
          autoscaleInfoProvider: function () { return { priceRange: { minValue: 0, maxValue: 100 } }; } }), pane++);
        [70, 30].forEach(function (level) { indSeries.rsi.createPriceLine({ price: level, color: pal().guide, lineWidth: 1, lineStyle: LC.LineStyle.Dashed, axisLabelVisible: true, title: "" }); });
      }
      if (indPrefs.srsi) {
        var pct = { type: "price", precision: 1, minMove: 0.1 }, range = function () { return { priceRange: { minValue: 0, maxValue: 100 } }; };
        indSeries.srsiK = add(LC.LineSeries, line(pal().blue, { lineWidth: 1.5, lastValueVisible: true, title: "Stoch RSI", priceFormat: pct, autoscaleInfoProvider: range }), pane);
        indSeries.srsiD = add(LC.LineSeries, line(pal().orange, { priceFormat: pct, autoscaleInfoProvider: range }), pane);
        [80, 20].forEach(function (level) { indSeries.srsiK.createPriceLine({ price: level, color: pal().guide, lineWidth: 1, lineStyle: LC.LineStyle.Dashed, axisLabelVisible: true, title: "" }); });
        pane++;
      }
      if (indPrefs.macd) {
        var macdFormat = { type: "price", precision: Math.max(2, decimals == null ? 2 : decimals), minMove: Math.pow(10, -Math.max(2, decimals == null ? 2 : decimals)) };
        indSeries.hist = add(LC.HistogramSeries, { priceLineVisible: false, lastValueVisible: false, priceFormat: macdFormat }, pane);
        indSeries.macd = add(LC.LineSeries, line(pal().blue, { lineWidth: 1.5, lastValueVisible: true, title: "MACD 12/26/9", priceFormat: macdFormat }), pane);
        indSeries.signal = add(LC.LineSeries, line(pal().orange, { priceFormat: macdFormat }), pane);
        pane++;
      }
      if (indPrefs.obv) indSeries.obv = add(LC.LineSeries, line(pal().sand, { lineWidth: 1.5, lastValueVisible: true, title: "OBV", priceFormat: { type: "volume" } }), pane++);
      if (indPrefs.cvd) {
        var usd = { type: "custom", minMove: 1, formatter: function (v) {
          var a = Math.abs(v), sign = v < 0 ? "-" : "";
          return sign + (a >= 1e9 ? (a / 1e9).toFixed(a >= 1e10 ? 0 : 1) + "B" : a >= 1e6 ? (a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M" : a >= 1e3 ? (a / 1e3).toFixed(0) + "K" : a.toFixed(0));
        } };
        var fut = document.documentElement.lang === "tr" ? "vadeli" : "perp";
        indSeries.delta = add(LC.HistogramSeries, { priceLineVisible: false, lastValueVisible: true, title: "Delta spot", priceFormat: usd }, pane);
        // The perp series sit on scales of their own (perp volume is several times spot's), so each line keeps its shape.
        indSeries.deltaFut = add(LC.LineSeries, line(pal().orange, { lineWidth: 1.5, lastValueVisible: true, title: "Delta " + fut, priceFormat: usd, priceScaleId: "perpDelta" }), pane++);
        indSeries.cvd = add(LC.LineSeries, line(pal().cyan, { lineWidth: 1.5, lastValueVisible: true, title: "CVD spot", priceFormat: usd }), pane);
        indSeries.cvdFut = add(LC.LineSeries, line(pal().orange, { lineWidth: 1.5, lastValueVisible: true, title: "CVD " + fut, priceFormat: usd, priceScaleId: "perpCvd" }), pane++);
      }
      // Derivatives history (README "Derivatives history"): one pane each, in this order.
      var pct = function (digits) { return { type: "custom", minMove: Math.pow(10, -digits), formatter: function (v) { return (v > 0 ? "+" : "") + v.toFixed(digits) + "%"; } }; };
      var usdShort = { type: "custom", minMove: 1, formatter: function (v) {
        var a = Math.abs(v), sign = v < 0 ? "-" : "";
        return sign + (a >= 1e9 ? (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + "M" : a >= 1e3 ? (a / 1e3).toFixed(0) + "K" : a.toFixed(0));
      } };
      var dw = derivWords();
      if (indPrefs.oi) indSeries.oi = add(LC.AreaSeries, { lineColor: pal().blue, topColor: rgba("47,93,124", 0.25), bottomColor: rgba("47,93,124", 0.02), lineWidth: 1.5, priceLineVisible: false, lastValueVisible: true, title: dw.oi, priceFormat: usdShort, crosshairMarkerVisible: false }, pane++);
      if (indPrefs.fund) {
        indSeries.fund = add(LC.HistogramSeries, { priceLineVisible: false, lastValueVisible: true, title: dw.fund, priceFormat: pct(4) }, pane++);
      }
      if (indPrefs.lsr) {
        indSeries.lsr = add(LC.LineSeries, line(pal().purple, { lineWidth: 1.5, lastValueVisible: true, title: dw.lsr, priceFormat: { type: "price", precision: 2, minMove: 0.01 } }), pane);
        indSeries.lsr.createPriceLine({ price: 1, color: pal().guide, lineWidth: 1, lineStyle: LC.LineStyle.Dashed, axisLabelVisible: false, title: "" });
        pane++;
      }
      if (indPrefs.basis) {
        // In basis points, as on the live flow page (1 bp = 0.01%).
        indSeries.basis = add(LC.HistogramSeries, { priceLineVisible: false, lastValueVisible: true, title: dw.basis, priceFormat: { type: "custom", minMove: 0.1, formatter: function (v) { return (v > 0 ? "+" : "") + v.toFixed(1) + " bp"; } } }, pane++);
      }
      if (cmp) {
        indSeries.cmpLine = add(LC.LineSeries, line(pal().cmp, Object.assign({ lineWidth: 1.5, autoscaleInfoProvider: function () { return null; } }, priceFormat ? { priceFormat: priceFormat } : {})), 0);
        indSeries.ratio = add(LC.LineSeries, line(pal().cmp, { lineWidth: 1.5, lastValueVisible: true }), pane++);
      }
      // Indicator panes go to the scrolling indicator box (fitHeight); the price chart keeps its height.
      indPaneCount = pane - 2;
      fitHeight();
      drawIndicators();
      drawDivergences();
      requestAnimationFrame(placeCmpLabels);
    }

    // Divergences (README "Indicator summary"): a dashed line between the two swing points on the candles and, when
    // that pane is open, between the same two points on the RSI or MACD line. Green: positive, red: negative.
    // ---- Quick comparison (README "Quick comparison") ----
    // Another analysed asset on the same timeframe: its closes as a line on the price pane that starts on this asset's
    // close at the left edge of the view and follows the other asset's moves from there (see cmpRescale), its ratio in a
    // pane of its own, and the correlation of their candle-to-candle returns over the last 30 and 90 candles.
    // Only candles both have are used. The line does not take part in the price axis's autoscale, so the candles keep
    // their scale. The page passes the other asset's live price (setCompareLive) for the forming candle.
    var QUOTES = ["BTC", "ETH"], cmp = null, cmpGen = 0;
    function cmpWords() {
      return document.documentElement.lang === "tr"
        ? { vs: "Karşılaştırma", range: "görünür aralıkta", corr: "Korelasyon", candles: "mum", wait: "yükleniyor…" }
        : { vs: "Comparison", range: "over the visible range", corr: "Correlation", candles: "candles", wait: "loading…" };
    }
    function baseOf(pair) { return String(pair).replace(/(USDT|USDC|FDUSD|BUSD|USD|TRY|EUR)$/, "") || pair; }
    function loadCompare() {
      var my = ++cmpGen;
      if (!cmp || cmp.pair === state.pair) { cmp = null; layoutIndicators(); return Promise.resolve(); }
      var pair = cmp.pair, tf = state.tf;
      cmp.map = null; cmp.tf = tf; layoutIndicators();
      return loadIndex().then(function (index) {
        var entry = index.pairs && index.pairs[pair] && index.pairs[pair][tf];
        if (!entry) throw new Error("no candles for " + pair + " " + tf);
        var archives = (entry.archives || []).slice(), names = (MONTHLY[tf] ? archives.slice(-PAGE) : archives).concat(["latest"]);
        return loadPeriods(pair, tf, names);
      }).then(function (files) {
        if (destroyed || my !== cmpGen || !cmp || cmp.pair !== pair || state.tf !== tf) return;
        var map = {}; mergeRows([], files).forEach(function (r) { map[r[0]] = Number(r[4]); });
        cmp.map = map; layoutIndicators();
      }).catch(function () { if (!destroyed && my === cmpGen && cmp && cmp.pair === pair) { cmp.map = {}; layoutIndicators(); } });
    }
    function pctText(r) {
      var v = numFormat(pageLocale(), 2).format(Math.abs(r * 100)), sg = r > 0 ? "+" : r < 0 ? "−" : "";
      return sg + (pageLocale() === "tr-TR" ? "%" + v : v + "%");
    }
    function corrOf(a, b, n) {
      var x = [], y = [];
      for (var i = Math.max(1, a.length - n); i < a.length; i++) { x.push(Math.log(a[i] / a[i - 1])); y.push(Math.log(b[i] / b[i - 1])); }
      if (x.length < n) return null;
      var mx = 0, my = 0; x.forEach(function (v, i) { mx += v; my += y[i]; }); mx /= x.length; my /= y.length;
      var sxy = 0, sxx = 0, syy = 0; x.forEach(function (v, i) { var dx = v - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; });
      return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
    }
    var cmpAligned = null, cmpAnchor = "", cmpFrame = 0;
    // The line starts where the visible range starts (TradingView's "same % scale", on this chart's price axis): at
    // the first visible common candle it equals this asset's close, and from there it moves by the other asset's
    // percentage changes. Above the candles: the other asset did better since the left edge; below: worse. Scrolling
    // or zooming moves the starting point to the new left edge (redrawn once per frame at most).
    // Index range of the common candles on screen: [first visible, last visible].
    function cmpSpan() {
      var t = cmpAligned.t, r = chart.timeScale().getVisibleRange(), n = t.length;
      if (!r || typeof r.from !== "number") return [0, n - 1];
      var lo = 0, hi = n; while (lo < hi) { var m = (lo + hi) >> 1; if (t[m] < r.from) lo = m + 1; else hi = m; }
      var i0 = Math.min(lo, n - 1); lo = i0; hi = n;
      while (lo < hi) { var k = (lo + hi) >> 1; if (t[k] <= r.to) lo = k + 1; else hi = k; }
      return [i0, Math.max(i0, lo - 1)];
    }
    // Only the candles on screen are drawn (a frame stays cheap while scrolling); redrawn when the view's first or last
    // common candle changes.
    function cmpRescale() {
      if (!cmp || !cmpAligned || !cmpAligned.t.length || !indSeries.cmpLine) return;
      var span = cmpSpan(), key = span[0] + ":" + span[1];
      if (key === cmpAnchor) return;
      cmpAnchor = key;
      var t = cmpAligned.t, a = cmpAligned.a, b = cmpAligned.b, i0 = span[0], f = a[i0] / b[i0], line = [];
      for (var i = i0; i <= span[1]; i++) line.push({ time: t[i], value: b[i] * f });
      indSeries.cmpLine.setData(line);
    }
    function drawCompare(rows) {
      if (!cmp || !indSeries.cmpLine) { cmpAligned = null; cmpLabel.style.display = ratioLabel.style.display = "none"; return; }
      var w = cmpWords(), name = baseOf(cmp.pair);
      if (!cmp.map) { cmpLabel.textContent = w.vs + ": " + name + " · " + w.wait; cmpLabel.style.display = "block"; ratioLabel.style.display = "none"; return; }
      var t = [], a = [], b = [];
      rows.forEach(function (r, i) {
        var other = cmp.map[r[0]];
        if (other == null && forming && i === rows.length - 1 && r === forming && cmp.live > 0) other = cmp.live;
        if (other > 0 && r[4] > 0) { t.push(r[0]); a.push(r[4]); b.push(other); }
      });
      cmpAligned = { t: t, a: a, b: b };
      if (!t.length) { indSeries.cmpLine.setData([]); indSeries.ratio.setData([]); cmpLabel.style.display = ratioLabel.style.display = "none"; return; }
      // The ratio is quoted the usual way: in BTC when one of the two is BTC, else in ETH, else this asset in the other
      // (BTC chart compared with BNB → BNB/BTC; ETH with SOL → SOL/ETH; SOL with XRP → SOL/XRP).
      var rank = function (pair) { var i = QUOTES.indexOf(baseOf(pair)); return i < 0 ? 99 : i; }, flip = rank(state.pair) < rank(cmp.pair);
      var ratio = [];
      for (var i = 0; i < t.length; i++) ratio.push({ time: t[i], value: flip ? b[i] / a[i] : a[i] / b[i] });
      indSeries.ratio.setData(ratio);
      cmpAnchor = ""; cmpRescale();
      var last = ratio[ratio.length - 1].value, d = last >= 100 ? 2 : last >= 1 ? 4 : Math.min(8, Math.ceil(-Math.log10(last)) + 3);
      // A formatter of its own: the chart-wide price formatter would print the ratio with this asset's few decimals.
      if (indSeries.ratio.__d !== d) { indSeries.ratio.__d = d; indSeries.ratio.applyOptions({ priceFormat: { type: "custom", minMove: Math.pow(10, -d), formatter: function (v) { return numFormat(pageLocale(), d).format(v); } } }); }
      var r30 = corrOf(a, b, 30), r90 = corrOf(a, b, 90), c2 = function (v) { return v == null ? "–" : numFormat(pageLocale(), 2).format(v); };
      ratioLabel.textContent = (flip ? name + "/" + baseOf(state.pair) : baseOf(state.pair) + "/" + name) + " " + numFormat(pageLocale(), d).format(last) + "  ·  " + w.corr + " (30 / 90 " + w.candles + "): " + c2(r30) + " / " + c2(r90);
      ratioLabel.style.display = "block";
      cmpVisible(); placeCmpLabels();
    }
    // The comparison label: how each asset moved over the visible range (first visible common candle → last one).
    function cmpVisible() {
      if (!cmp || !cmpAligned || !cmpAligned.t.length) return;
      var r = chart.timeScale().getVisibleRange(), t = cmpAligned.t, i0 = 0, i1 = t.length - 1;
      if (r && typeof r.from === "number") { while (i0 < t.length - 1 && t[i0] < r.from) i0++; while (i1 > i0 && t[i1] > r.to) i1--; }
      var A = cmpAligned.a, B = cmpAligned.b, w = cmpWords();
      cmpLabel.innerHTML = "";
      var head = document.createElement("span"); head.textContent = w.vs + ": "; cmpLabel.appendChild(head);
      var nm = document.createElement("b"); nm.style.color = pal().cmp; nm.style.fontWeight = "600"; nm.textContent = baseOf(cmp.pair); cmpLabel.appendChild(nm);
      var add = function (sep, label, ratio) { var s = document.createElement("span"); s.textContent = sep + label + " "; var v = document.createElement("b"); v.style.fontWeight = "600"; v.style.color = ratio >= 0 ? pal().up : pal().down; v.textContent = pctText(ratio); s.appendChild(v); cmpLabel.appendChild(s); };
      var tail = document.createElement("span"); tail.textContent = " · " + w.range + ":"; cmpLabel.appendChild(tail);
      add(" ", baseOf(state.pair), A[i1] / A[i0] - 1); add(" · ", baseOf(cmp.pair), B[i1] / B[i0] - 1);
      cmpLabel.style.display = "block";
      placeCmpLabels();
    }
    function placeCmpLabels() {
      // Under the legend, right of the drawing toolbar when there is one.
      var bar = container.querySelector(".cd-bar");
      cmpLabel.style.top = (legend.offsetHeight + 8) + "px";
      cmpLabel.style.left = (bar && bar.offsetParent ? bar.offsetLeft + bar.offsetWidth + 8 : 8) + "px";
      if (!indSeries.ratio) return;
      if (ratioLabel.parentNode !== indBox) indBox.appendChild(ratioLabel); // the ratio pane is in the indicator chart
      var panes = chart2.panes(), idx = indSeries.ratio.getPane().paneIndex(), top = 0;
      for (var p = 0; p < idx; p++) top += panes[p].getHeight() + 1;
      ratioLabel.style.top = (top + 4) + "px";
    }
    chart.timeScale().subscribeVisibleLogicalRangeChange(function () {
      if (!cmp || !cmpAligned || cmpFrame) return;
      cmpFrame = requestAnimationFrame(function () { cmpFrame = 0; if (destroyed || !cmp || !cmpAligned) return; cmpRescale(); cmpVisible(); });
    });

    var divList = [], divShown = true, divSeries = [];
    function drawDivergences() {
      divSeries.forEach(function (sr) { try { (sr.__c || chart).removeSeries(sr); } catch (e) {} }); divSeries = [];
      if (!divShown || destroyed) return;
      divList.forEach(function (d) {
        var color = d.type === "bull" ? pal().up : pal().down;
        function seg(points, pane, on) {
          var sr = (on || chart).addSeries(LC.LineSeries, { color: color, lineWidth: 2, lineStyle: LC.LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, autoscaleInfoProvider: function () { return null; } }, pane);
          sr.setData(points); divSeries.push(sr);
        }
        seg([{ time: d.t1, value: d.p1 }, { time: d.t2, value: d.p2 }], 0);
        var target = d.kind === "rsi" ? indSeries.rsi : d.kind === "macd" ? indSeries.macd : null;
        if (target) { try { seg([{ time: d.t1, value: d.v1 }, { time: d.t2, value: d.v2 }], target.getPane().paneIndex(), target.__c); } catch (e) {} }
      });
    }

    function setData() {
      var rows = allRows(), cut = replayAt;
      var shown = function (r) { return cut === null || r[0] <= cut; };
      candles.setData(rows.map(function (r) { return shown(r) ? { time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] } : { time: r[0] }; }));
      indSlots.setData(rows.map(function (r) { return { time: r[0] }; }));
      volume.setData(rows.map(function (r) { return shown(r) ? { time: r[0], value: usdVolume(r), color: rgba(r[4] >= r[1] ? pal().upRgb : pal().downRgb, 0.5) } : { time: r[0] }; }));
      refreshLegend();
      emas.forEach(function (series, i) {
        series.setData(rows.filter(function (r) { return r[6 + i] != null && shown(r); }).map(function (r) { return { time: r[0], value: r[6 + i] }; }));
      });
      zones.set(zoneList, rows.map(function (r) { return r[0]; }));
      paintSessions();
      drawAvwap();
      drawForming();
      drawIndicators();
    }

    // The forming candle: faded colours, no EMA, replaced on every update until it closes.
    function drawForming() {
      if (!forming || replayAt !== null) return;
      var up = forming[4] >= forming[1], tone = rgba(up ? pal().upRgb : pal().downRgb, 0.38);
      indSlots.update({ time: forming[0] });
      candles.update({ time: forming[0], open: forming[1], high: forming[2], low: forming[3], close: forming[4], color: tone, wickColor: tone, borderColor: tone });
      volume.update({ time: forming[0], value: usdVolume(forming), color: rgba(up ? pal().upRgb : pal().downRgb, 0.25) });
      if (sessionList && sessionList.length && sessionShade.data && sessionShade.data.off.length === allRows().length) paintSessions();
      refreshLegend();
      drawIndicatorsSoon();
    }
    // Live ticks of the forming candle come several times a second; recomputing every indicator over thousands of
    // candles on each one is wasted work, so they are redrawn at most once a second (and once more after the last tick).
    var indLast = 0, indTimer = null;
    function drawIndicatorsSoon() {
      var wait = 1000 - (Date.now() - indLast);
      if (wait <= 0) { clearTimeout(indTimer); indTimer = null; indLast = Date.now(); drawIndicators(); return; }
      if (!indTimer) indTimer = setTimeout(function () { indTimer = null; if (destroyed) return; indLast = Date.now(); drawIndicators(); }, wait);
    }

    // A closed candle from Binance after the last known one: extend EMAs and draw it normally.
    function addClosed(row) {
      var rows = allRows(), last = rows[rows.length - 1];
      if (last && row[0] <= last[0]) return false;
      var full = withEma(last, row);
      state.tail.push(full);
      indSlots.update({ time: full[0] });
      if (replayAt !== null) { candles.update({ time: full[0] }); volume.update({ time: full[0] }); return true; }  // replay: an empty slot
      candles.update({ time: full[0], open: full[1], high: full[2], low: full[3], close: full[4] });
      volume.update({ time: full[0], value: usdVolume(full), color: rgba(full[4] >= full[1] ? pal().upRgb : pal().downRgb, 0.5) });
      refreshLegend();
      emas.forEach(function (series, i) { if (full[6 + i] != null) series.update({ time: full[0], value: full[6 + i] }); });
      zones.set(zoneList, times());
      return true;
    }

    // Tokenized stocks (README "Tokenized stocks", pairs …CUSDC) are not on Binance: no klines and no stream. Their
    // live price comes from the page (setLivePrice, the on-chain pool price every 30 s), drawn as the price line and as
    // the forming candle when it directly follows the last uploaded one. Their status is "onchain", never "live".
    function onchain() { return /^[A-Z]{1,6}CUSDC$/.test(state.pair); }
    function setLiveStatus(status) {
      if (status === "live" && onchain()) status = "onchain";
      if (status === liveStatus) return;
      liveStatus = status;
      // Live: the series' own last-price label is the live price, so the separate line goes away.
      candles.applyOptions({ priceLineVisible: status === "live" });
      if (status === "live" && liveLine) { candles.removePriceLine(liveLine); liveLine = null; }
      notify();
    }

    // Missing closed candles + the forming one, straight after the last known candle.
    function fillTail() {
      if (onchain()) return Promise.resolve();
      var step = STEP[state.tf] * 1000, requests = 0, epoch = generation;
      function next(startMs) {
        if (destroyed || epoch !== generation) return;
        requests++;
        var url = BINANCE_REST + "?symbol=" + state.pair + "&interval=" + state.tf + "&startTime=" + startMs + "&limit=" + KLINE_LIMIT;
        return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
          .then(function (klines) {
            if (destroyed || epoch !== generation || !Array.isArray(klines)) return;
            var now = Date.now();
            klines.forEach(function (k) {
              var row = klineRow(k[0], k[1], k[2], k[3], k[4], k[5]);
              if (Number(k[6]) < now) { addClosed(row); if (forming && forming[0] <= row[0]) forming = null; }
              else forming = row;
            });
            if (klines.length === KLINE_LIMIT && requests < TAIL_REQUESTS) return next(Number(klines[klines.length - 1][0]) + step);
          });
      }
      var rows = allRows();
      return next((rows[rows.length - 1][0] + STEP[state.tf]) * 1000).then(function () {
        if (destroyed || epoch !== generation) return;
        drawForming(); notify();
      });
    }

    function openStream() {
      if (destroyed || document.hidden || socket || onchain()) return;
      var ws, received = false;
      try { ws = socket = new WebSocket(BINANCE_WS + state.pair.toLowerCase() + "@kline_" + state.tf); }
      catch (error) { socket = null; setLiveStatus("unavailable"); return; }
      ws.onmessage = function (event) {
        var k;
        try { k = JSON.parse(event.data).k; } catch (error) { return; }
        if (!k || destroyed) return;
        received = true; socketFailures = 0;
        var row = klineRow(k.t, k.o, k.h, k.l, k.c, k.v);
        if (k.x) { addClosed(row); forming = null; notify(); }
        else { forming = row; drawForming(); }
        setLiveStatus("live");
      };
      ws.onclose = function () {
        if (socket !== ws) return;
        socket = null;
        if (destroyed || document.hidden) return;
        if (!received && ++socketFailures >= WS_GIVE_UP) { setLiveStatus("unavailable"); return; }
        retryTimer = setTimeout(resume, 5000);
      };
    }

    function closeStream() {
      clearTimeout(retryTimer);
      if (socket) { var ws = socket; socket = null; try { ws.close(); } catch (error) { /* already closed */ } }
    }

    function resume() {
      if (destroyed || document.hidden) return;
      fillTail().then(function () { setLiveStatus("live"); openStream(); })
        .catch(function () { setLiveStatus("unavailable"); });
    }

    function onVisibility() { if (document.hidden) closeStream(); else resume(); }

    // Theme switch (header toggle or the system setting): repaint the frame, the series and the overlays in the new palette.
    function repaint() {
      if (destroyed) return;
      var P = pal(), f = frameOptions();
      chart.applyOptions({ layout: f.layout, grid: f.grid, rightPriceScale: f.rightPriceScale, timeScale: f.timeScale });
      chart2.applyOptions({ layout: f.layout, grid: f.grid, rightPriceScale: f.rightPriceScale }); indWrap.style.borderTopColor = f.rightPriceScale.borderColor;
      candles.applyOptions({ upColor: P.up, downColor: P.down, wickUpColor: P.up, wickDownColor: P.down });
      emas.forEach(function (series, i) { series.applyOptions({ color: P.ema[i] }); });
      avwap.applyOptions({ color: P.avwap });
      if (liveLine) liveLine.applyOptions({ color: P.live });
      Object.keys(levelLines).forEach(function (code) { candles.removePriceLine(levelLines[code]); delete levelLines[code]; });
      setLevels(levelList);
      sessionNote.style.background = P.sessionNote; sessionNote.style.color = P.sessionText;
      [legend, cmpLabel, ratioLabel].forEach(function (el) { el.style.color = P.text; el.style.textShadow = "0 0 3px " + P.halo + ",0 0 3px " + P.halo; });
      tipStyle(); sizeWatermark(); setData(); layoutIndicators();
    }
    var themeObserver = window.MutationObserver ? new MutationObserver(repaint) : null;
    if (themeObserver) themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    var themeQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
    if (themeQuery && themeQuery.addEventListener) themeQuery.addEventListener("change", repaint);
    document.addEventListener("visibilitychange", onVisibility);

    function loadOlder(range) {
      if (loadingOlder || destroyed || !state.remaining.length || !range || range.from > 30) return;
      loadingOlder = true;
      var page = state.remaining.slice(-PAGE);
      state.remaining = state.remaining.slice(0, Math.max(0, state.remaining.length - PAGE));
      loadPeriods(state.pair, state.tf, page).then(function (files) {
        if (destroyed) return;
        var before = state.rows.length;
        state.rows = mergeRows(state.rows, files);
        var added = state.rows.length - before, view = chart.timeScale().getVisibleLogicalRange();
        setData();
        if (view && added > 0) chart.timeScale().setVisibleLogicalRange({ from: view.from + added, to: view.to + added });
      }).catch(function () { state.remaining = state.remaining.concat(page); })
        .then(function () { loadingOlder = false; });
    }

    applyPrecision();
    setData();
    // ~180 candles on desktop like the local chart, fewer on narrow screens so candles stay readable.
    // autoSize measures the container asynchronously, so the initial view is (re)applied once the
    // chart has a real size — but never after the user has started to interact with it.
    var touched = false;
    ["pointerdown", "wheel", "touchstart"].forEach(function (name) { container.addEventListener(name, function () { touched = true; }, { passive: true }); });
    function initialView() {
      if (touched || destroyed) return;
      var count = allRows().length + (forming ? 1 : 0), bars = Math.max(60, Math.min(180, Math.round((container.clientWidth || 800) / 5)));
      chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, count - bars), to: count - 1 + 12 });
    }
    initialView();
    // Live price pulse: a small beating dot on the last candle at the current price.
    var pulse = document.createElement("span"), pulseTimer;
    pulse.className = "lc-pulse"; pulse.hidden = true; pulse.setAttribute("aria-hidden", "true"); container.appendChild(pulse);
    function placePulse() {
      if (destroyed) return;
      var count = state.rows.length + state.tail.length, last = forming || state.tail[state.tail.length - 1] || state.rows[state.rows.length - 1];
      if (!last) { if (!pulse.hidden) pulse.hidden = true; return; }
      var price = liveLine && liveStatus !== "live" ? liveLine.options().price : last[4];
      var x = chart.timeScale().logicalToCoordinate(count - 1 + (forming ? 1 : 0)), y = candles.priceToCoordinate(price);
      if (x === null || y === null || x < 0 || x > chart.timeScale().width() || y < 0) { if (!pulse.hidden) pulse.hidden = true; return; }
      var t = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      if (pulse.hidden) pulse.hidden = false;
      if (pulse.style.transform !== t) pulse.style.transform = t;
    }
    // Placed from the chart's own paint, when the price axis has already rescaled for the new view: placed from the
    // range-change event it read the old scale, sat off the candle after a zoom and jumped there up to half a second
    // later (seen as a flicker after pinch-zooming on phones).
    candles.attachPrimitive({ paneViews: function () { return [{ renderer: function () { return { draw: function () { placePulse(); } }; } }]; } });
    // The paint above places it whenever the chart redraws; this is only a slow fallback, skipped in a hidden tab.
    pulseTimer = setInterval(function () { if (!document.hidden) placePulse(); }, 2000);
    var sized = 0, waitForSize = function () {
      if (touched || destroyed || sized++ > 20) return;
      if (chart.timeScale().width() > 0) { initialView(); return; }
      requestAnimationFrame(waitForSize);
    };
    requestAnimationFrame(waitForSize);
    chart.timeScale().subscribeVisibleLogicalRangeChange(loadOlder);
    var opened = generation;
    fillTail().then(function () {
      if (destroyed || opened !== generation) return;
      initialView(); setLiveStatus("live"); openStream();
    }).catch(function () { if (!destroyed && opened === generation) setLiveStatus("unavailable"); });

    // Key levels the page asks for (analysis page "Key levels" eye toggles): one dashed price line
    // each, labelled with its code on the price axis. Price lines do not change the price scale.
    var levelLines = {}, levelList = [];
    // A level's colour "ink" means the theme's ink blue (volume profile levels); other values are used as given.
    function levelColor(level) { return level.color === "ink" ? pal().level : level.color || pal().level; }
    function setLevels(list) {
      if (destroyed) return;
      levelList = list || [];
      var keep = {};
      (list || []).forEach(function (level) {
        var code = String(level.code), price = Number(level.price);
        if (!(price > 0)) return;
        keep[code] = true;
        // Volume profile levels bring their own colour (teal) and a solid POC; key levels stay dashed soft white.
        var style = level.color ? (level.solid ? LC.LineStyle.Solid : LC.LineStyle.Dashed) : LC.LineStyle.LargeDashed;
        if (!levelLines[code]) levelLines[code] = candles.createPriceLine({ price: price, color: levelColor(level), lineWidth: 1, lineStyle: style, axisLabelVisible: true, title: code });
        else if (levelLines[code].options().price !== price) levelLines[code].applyOptions({ price: price });
      });
      Object.keys(levelLines).forEach(function (code) { if (!keep[code]) { candles.removePriceLine(levelLines[code]); delete levelLines[code]; } });
    }

    return {
      setLevels: setLevels,
      // Closed candles with RSI 14, MACD 12/26/9, EMA 20/50/200 and Bollinger 20/2, for the indicator summary.
      // Indicator values over the closed candles; the page asks for them on every live tick and every few seconds, so
      // they are computed once per candle list (times() is rebuilt only when the candles change).
      indicatorData: function () {
        var key = times();
        if (indDataCache.key === key) return indDataCache.data;
        indDataCache = { key: key, data: indicatorDataNow() };
        return indDataCache.data;
      },
      // [{ kind: "rsi"|"macd", type: "bull"|"bear", t1, t2, p1, p2, v1, v2 }] and whether to draw them.
      setDivergences: function (list, shown) { divList = list || []; divShown = shown !== false; drawDivergences(); },
      // Bollinger, Supertrend, Parabolic SAR, Ichimoku and VWAP (price pane); RSI, Stochastic RSI, MACD and OBV
      // (panes under the volume, in that order): { bb, st, psar, ichi, vwap, rsi, srsi, macd, obv } booleans.
      // Quick comparison: another pair (null to remove), its live price for the forming candle, and what is shown.
      setCompare: function (pair) {
        pair = pair ? String(pair).toUpperCase() : null;
        if (destroyed || (cmp ? cmp.pair : null) === pair) return Promise.resolve();
        cmp = pair && pair !== state.pair ? { pair: pair, map: null, live: null } : null;
        return loadCompare();
      },
      setCompareLive: function (price) { if (cmp && Number(price) > 0) { cmp.live = Number(price); if (forming) drawIndicatorsSoon(); } },
      // Zone bands (report zones, FVG, structure, Fibonacci) shown or not; the page turns them off while comparing.
      setZonesVisible: function (on) { zones.hidden = on === false; if (zones.hidden) { hideZoneTip(); closeZoneCard(); } if (zones.requestUpdate) zones.requestUpdate(); },
      compareInfo: function () { return cmp ? { pair: cmp.pair, loaded: !!cmp.map } : null; },
      // US market session bands of the tokenized stocks on (default) or off.
      setSessions: function (on) { if (destroyed || showSessions === !!on) return; showSessions = !!on; paintSessions(); },
      setIndicators: function (prefs) {
        // EMA 20/50/200 stay on unless turned off explicitly.
        var showEma = !(prefs && prefs.ema === false);
        emas.forEach(function (s) { s.applyOptions({ visible: showEma }); });
        var next = {};
        Object.keys(indPrefs).forEach(function (k) { next[k] = !!(prefs && prefs[k]); });
        if (destroyed || Object.keys(next).every(function (k) { return next[k] === indPrefs[k]; })) return;
        var fpNow = next.fp && !indPrefs.fp;
        indPrefs = next; layoutIndicators();
        // Footprint needs room: turning it on zooms to the last MICRO_CANDLES / 1.5 candles (zoom in further for figures).
        if (fpNow) { var nRows = allRows().length; if (nRows) chart.timeScale().setVisibleLogicalRange({ from: nRows - MICRO_CANDLES / 1.5, to: nRows + 1 }); }
      },
      // What the drawing tools (assets/chart-draw.js) need: the chart, the candle series (drawings sit on the price
      // pane), the container, the candle times, the candle length and a key for the pair and timeframe shown.
      drawHost: function () {
        return { chart: chart, series: candles, container: container, times: times,
          step: function () { return STEP[state.tf]; }, key: function () { return state.pair + ":" + state.tf; },
          pair: function () { return state.pair; }, rows: allRows,
          alive: function () { return !destroyed; } };
      },
      // Economic events: [{ time (seconds), title, country, impact: VERY_HIGH|HIGH|MEDIUM, dateOnly }]; [] hides them.
      setEvents: function (list) { eventMarks.set(list); },
      // The chart as drawn now (zones, levels, watermark; no crosshair), at device resolution.
      // size { w, h } (CSS px): drawn at that size instead of the container's (a narrow phone chart gives a standard
      // image). Resized, captured and put back in the same task, so nothing changes on screen; the right edge and
      // the candle width are kept, so a wider image shows more candles to the left.
      // With indicators open, the indicator chart (all of its panes, not only the part scrolled into view) is added
      // under the price chart.
      screenshot: function (size) {
        function both() {
          var top = chart.takeScreenshot(true, false);
          if (indWrap.hidden) return top;
          var low = chart2.takeScreenshot(true, false), out = document.createElement("canvas");
          out.width = top.width; out.height = top.height + low.height;
          var g = out.getContext("2d"); g.drawImage(top, 0, 0); g.drawImage(low, 0, top.height, top.width, low.height);
          return out;
        }
        if (!size || !(size.w > 0) || !(size.h > 0)) return both();
        var w0 = container.clientWidth, h0 = container.clientHeight, h2 = indBox.clientHeight;
        chart.applyOptions({ autoSize: false }); chart.resize(size.w, size.h, true);
        if (!indWrap.hidden) { chart2.applyOptions({ autoSize: false }); chart2.resize(size.w, h2, true); }
        try { return both(); }
        finally {
          chart.resize(w0, h0, true); chart.applyOptions({ autoSize: true });
          if (!indWrap.hidden) { chart2.resize(container.clientWidth, h2, true); chart2.applyOptions({ autoSize: true }); }
        }
      },
      // The last closed candle as drawn (R2 or browser tail): open time (the chart's label) and close time.
      lastClosedCandle: function () {
        var rows = allRows(), last = rows[rows.length - 1];
        return { open: new Date(last[0] * 1000).toISOString(), close: new Date((last[0] + STEP[state.tf]) * 1000).toISOString(), timeframe: state.tf };
      },
      // Zone archive replay (README "Zone replay"): seconds = the replayed candle (later candles become empty slots,
      // the replayed one sits near the right edge, span = candles in view); null ends it and shows every candle.
      setReplay: function (seconds, span) {
        replayAt = seconds == null ? null : Number(seconds);
        setData();
        if (replayAt === null) return;
        var t = times(), last = 0;
        for (var i = 0; i < t.length; i++) if (t[i] <= replayAt) last = i; else break;
        var n = Math.max(60, Number(span) || 120);
        chart.timeScale().setVisibleLogicalRange({ from: last - n, to: last + 4 });
      },
      // The side of a Critical Zone now ("support" | "resistance"), as the chart draws it; price: the live price.
      zoneSide: function (zone, price) {
        var bars = candles.data(), p = Number(price);
        if (!(p > 0)) for (var b = bars.length - 1; b >= 0; b--) if (bars[b].close != null) { p = Number(bars[b].close); break; }
        return zoneSide(zone, bars, p) === "support" ? "support" : "resistance";
      },
      // Load older candles until the first one is at or before seconds (or none are left); resolves with the
      // first candle's time.
      loadBack: function (seconds) {
        function step() {
          var rows = allRows();
          if (destroyed || !rows.length || rows[0][0] <= seconds || !state.remaining.length) return Promise.resolve(rows.length ? rows[0][0] : null);
          var page = state.remaining.slice(-PAGE);
          state.remaining = state.remaining.slice(0, Math.max(0, state.remaining.length - PAGE));
          return loadPeriods(state.pair, state.tf, page).then(function (files) {
            if (destroyed) return null;
            state.rows = mergeRows(state.rows, files);
            setData();
            return step();
          });
        }
        return step();
      },
      candleTimes: function () { return times(); },
      closeAt: function (seconds) {  // the close of the candle at or before seconds
        var rows = allRows(), c = null;
        for (var i = 0; i < rows.length && rows[i][0] <= seconds; i++) c = rows[i][4];
        return c;
      },
      setZones: function (list, priceDecimals) {
        hideZoneTip();
        baseZones = (list || []).filter(function (z) { return z && z.drawn !== false && Number(z.low) > 0 && Number(z.high) > 0; });
        if (priceDecimals != null && priceDecimals !== decimals) { decimals = priceDecimals; applyPrecision(); }
        zoneList = baseZones.concat(fvgZones, structureZones, lastValidZones, fibZones, rangeZones);
        // An open zone card stays on the same zone (same id, or the same range) when the zones are set again (replay).
        if (zones.selected) {
          var was = zones.selected, same = baseZones.filter(function (z) { return was.id ? z.id === was.id : Number(z.low) === Number(was.low) && Number(z.high) === Number(was.high); })[0];
          if (same) zones.selected = same; else closeZoneCard();
        }
        zones.set(zoneList, times());
      },
      // Price Action report structure: BOS / CHoCH lines and sweep markers (README "Price Action view").
      setStructure: function (structure) {
        var events = (structure && structure.events) || [], sweeps = (structure && structure.sweeps) || [];
        structureZones = events.filter(function (e) { return Number(e.level) > 0; }).map(function (e) {
          return { line: true, layer: "PA_STRUCTURE", kind: e.type, low: Number(e.level), high: Number(e.level), formedAt: e.swingTime, endAt: e.breakTime,
            label: (e.type === "CHOCH" ? "CHoCH" : "BOS") + (e.direction === "bullish" ? " ↑" : " ↓") };
        });
        zoneList = baseZones.concat(fvgZones, structureZones, lastValidZones, fibZones, rangeZones);
        zones.set(zoneList, times());
        var curve = structure && structure.state !== "undetermined" && structure.avwap && Array.isArray(structure.avwap.points) ? structure.avwap.points : [];
        avwapPoints = curve.map(function (p) { return { time: Math.floor(Date.parse(p.time || "") / 1000), value: Number(p.value) }; })
          .filter(function (p) { return isFinite(p.time) && p.value > 0; });
        drawAvwap();
        structurePoints.points = structure && structure.state !== "undetermined" && structure.points ? structure.points : null;
        structurePoints.update();
        if (!sweepMarkers) return;
        var candleTimes = times();
        sweepMarkers.setMarkers(sweeps.map(function (s) {
          var seconds = Math.floor(Date.parse(s.time || "") / 1000), time = null;
          for (var i = 0; i < candleTimes.length; i++) if (candleTimes[i] >= seconds) { time = candleTimes[i]; break; }
          return time === null ? null : { time: time, position: s.band === "RH" ? "aboveBar" : "belowBar", color: pal().sweep, shape: "circle", text: "Sweep" };
        }).filter(Boolean).sort(function (a, b) { return a.time - b.time; }));
      },
      // Structure points: internal labels on / off, and the next-BOS line's caption in the page language.
      setInternalStructure: function (visible, nextLabel) {
        structurePoints.showInternal = visible !== false;
        if (nextLabel) structurePoints.nextLabel = nextLabel;
        structurePoints.update();
      },
      // PA main trend range (README "PA layers"): range = { start, bands: [[type, low, high, label]] } or null. The three
      // bands start together (at the older edge's candle) and run to the right edge; the Critical Zones fade while it
      // is on. Nothing here rescales the chart: an edge beyond the view is named in the range card.
      setPaRange: function (range) {
        rangeZones = range && Array.isArray(range.bands) ? range.bands.filter(function (b) { return Number(b[1]) > 0 && Number(b[2]) >= Number(b[1]); }).map(function (b) {
          return { layer: "PA_RANGE", type: b[0], low: Number(b[1]), high: Math.max(Number(b[2]), Number(b[1])), formedAt: range.start, label: b[3] || null };
        }) : [];
        zones.fade = rangeZones.length > 0;
        zoneList = baseZones.concat(fvgZones, structureZones, lastValidZones, fibZones, rangeZones);
        zones.set(zoneList, times());
      },
      // Price Action "no confirmed range": the last valid range (report noRange.lastValid), labelled on its high band.
      setLastValid: function (lastValid, label) {
        lastValidZones = lastValid && Array.isArray(lastValid.zones) ? lastValid.zones.filter(function (z) {
          return z && Number(z.low) > 0 && Number(z.high) >= Number(z.low);
        }).map(function (z) {
          return { layer: "PA_LAST_VALID", type: z.type, low: Number(z.low), high: Number(z.high), formedAt: lastValid.analyzedAt,
            label: z.type === "resistance" ? label : null };
        }) : [];
        zoneList = baseZones.concat(fvgZones, structureZones, lastValidZones, fibZones, rangeZones);
        zones.set(zoneList, times());
      },
      // Price Action report FVG boxes (remaining gap, from the candle that formed it to the right edge).
      setFvg: function (list) {
        fvgZones = (list || []).filter(function (f) { return f && Number(f.low) > 0 && Number(f.high) > Number(f.low); }).map(function (f) {
          return { type: "fvg", layer: "PA_FVG", low: Number(f.low), high: Number(f.high), formedAt: f.createdAt,
            filledPercent: Number(f.filledPercent || 0), label: String(f.direction).toLowerCase() === "bullish" ? "FVG \u2191" : "FVG \u2193" };
        });
        zoneList = baseZones.concat(fvgZones, structureZones, lastValidZones, fibZones, rangeZones);
        zones.set(zoneList, times());
      },
      // Price Action Fibonacci of the current leg (opt-in, off unless the page passes one): fib = { start, end,
      // startTime, labels: [band, half, zero, one] } with start = 1 (protected swing) and end = 0 (leg extreme).
      setFib: function (fib) {
        var a = fib && Number(fib.start), b = fib && Number(fib.end);
        fibZones = a > 0 && b > 0 && a !== b ? (function () {
          var at = function (r) { return b + (a - b) * r; }, L = fib.labels || [];
          return [
            { layer: "PA_FIB", type: "fib", low: Math.min(at(0.618), at(0.786)), high: Math.max(at(0.618), at(0.786)), formedAt: fib.startTime, label: L[0] || "0.618–0.786" },
            { fibLine: true, layer: "PA_FIB", low: at(0.5), high: at(0.5), formedAt: fib.startTime, label: L[1] || "0.5", dashed: true },
            { fibLine: true, layer: "PA_FIB", low: b, high: b, formedAt: fib.startTime, label: L[2] || "0" },
            { fibLine: true, layer: "PA_FIB", low: a, high: a, formedAt: fib.startTime, label: L[3] || "1" }
          ];
        })() : [];
        zoneList = baseZones.concat(fvgZones, structureZones, lastValidZones, fibZones, rangeZones);
        zones.set(zoneList, times());
      },
      liveStatus: function () { return liveStatus; },
      // Fallback only: while Binance candles are live the series' last price is already live.
      setLivePrice: function (price) {
        var p = Number(price);
        if (!(p > 0) || destroyed || liveStatus === "live") return;
        if (onchain()) {
          // The candle after the last uploaded one: opened at that close, high/low/close from the prices seen here.
          var rows = allRows(), last = rows[rows.length - 1], step = STEP[state.tf], t = Math.floor(Date.now() / 1000 / step) * step;
          if (last && t === last[0] + step) {
            if (!forming || forming[0] !== t) forming = [t, last[4], Math.max(last[4], p), Math.min(last[4], p), p, 0];
            else { forming[2] = Math.max(forming[2], p); forming[3] = Math.min(forming[3], p); forming[4] = p; }
            drawForming();
          }
        }
        if (!liveLine) liveLine = candles.createPriceLine({ price: p, color: pal().live, lineWidth: 1, lineStyle: LC.LineStyle.Dashed, axisLabelVisible: true, title: "" });
        else liveLine.applyOptions({ price: p });
      },
      setLocale: function () { if (!destroyed) { chart.applyOptions({ localization: localization() }); chart2.applyOptions({ localization: localization() }); refreshLegend(); if (cmp) drawIndicators(); if (!sessionNote.hidden) placeSessionNote(); } },
      // Change timeframe without tearing the chart down. 1H in particular is a lot of candles;
      // rebuilding the widget blanked the panel and redrew it.
      // Also another asset in the same chart (opts.pair, with opts.decimalsFor for its price-axis decimals): the analysis
      // page switches assets in place like it switches timeframes (README "Asset switch").
      reload: function (nextTf, opts) {
        hideZoneTip();
        opts = opts || {};
        nextTf = String(nextTf || "").toLowerCase();
        var nextPair = opts.pair ? String(opts.pair).toUpperCase() : state.pair, newPair = nextPair !== state.pair;
        if (destroyed || !STEP[nextTf]) return Promise.reject(new Error("unsupported timeframe " + nextTf));
        if (nextTf === state.tf && !newPair) return Promise.resolve();
        var epoch = ++generation;
        closeStream();
        forming = null;
        setLiveStatus("pending");
        return loadIndex().then(function (index) {
          if (destroyed || epoch !== generation) return;
          var entry = index.pairs && index.pairs[nextPair] && index.pairs[nextPair][nextTf];
          if (!entry) throw new Error("no candles for " + nextPair + " " + nextTf);
          var archives = (entry.archives || []).slice();
          var initial = MONTHLY[nextTf] ? archives.slice(-PAGE) : archives.slice();
          var remaining = MONTHLY[nextTf] ? archives.slice(0, Math.max(0, archives.length - PAGE)) : [];
          return loadPeriods(nextPair, nextTf, initial.concat(["latest"])).then(function (files) {
            if (destroyed || epoch !== generation) return;
            var rows = mergeRows([], files);
            if (!rows.length) throw new Error("no closed candles for " + nextPair + " " + nextTf);
            if (newPair) {
              // Nothing of the previous asset stays: its live price line, key-level lines, divergences and sweeps go;
              // the page sets the new asset's ones once the candles are in.
              state.pair = nextPair;
              if (liveLine) { candles.removePriceLine(liveLine); liveLine = null; }
              Object.keys(levelLines).forEach(function (code) { candles.removePriceLine(levelLines[code]); delete levelLines[code]; });
              divList = []; drawDivergences();
              structurePoints.points = null; structurePoints.update();
              if (sweepMarkers) sweepMarkers.setMarkers([]);
              var d = opts.decimalsFor ? opts.decimalsFor(rows[rows.length - 1][4]) : null;
              if (d != null && d !== decimals) { decimals = d; applyPrecision(); }
            }
            state.tf = nextTf;
            state.rows = rows;
            state.tail = [];
            state.remaining = remaining;
            baseZones = []; fvgZones = []; structureZones = []; lastValidZones = []; rangeZones = []; zones.fade = false; zoneList = []; avwapPoints = [];
            chart.applyOptions({ timeScale: { timeVisible: nextTf === "1h" || nextTf === "4h", secondsVisible: false, rightOffset: 12 } });
            touched = false;
            setData();
            // A price scale the viewer dragged or pinched is manual and would keep the previous range (the old asset's
            // prices after an asset switch); every load starts with all price scales fitting their data again.
            chart.panes().forEach(function (pane, i) { try { chart.priceScale("right", i).applyOptions({ autoScale: true }); } catch (e) {} });
            chart2.panes().forEach(function (pane, i) { try { chart2.priceScale("right", i).applyOptions({ autoScale: true }); } catch (e) {} });
            initialView();
            if (cmp) loadCompare();
            fillTail().then(function () {
              if (destroyed || epoch !== generation) return;
              initialView();
              setLiveStatus("live");
              openStream();
            }).catch(function () { if (!destroyed && epoch === generation) setLiveStatus("unavailable"); });
          });
        });
      },
      destroy: function () {
        destroyed = true; clearInterval(pulseTimer); closeStream(); document.removeEventListener("visibilitychange", onVisibility);
        if (themeObserver) themeObserver.disconnect();
        if (themeQuery && themeQuery.removeEventListener) themeQuery.removeEventListener("change", repaint);
        if (paneObserver) paneObserver.disconnect();
        if (shareObserver) shareObserver.disconnect();
        IND_UP.forEach(function (name) { window.removeEventListener(name, indUp); });
        window.removeEventListener("resize", onWindowResize);
        window.removeEventListener("orientationchange", scheduleFit);
        document.removeEventListener("fullscreenchange", onFullscreen);
        fitTimers.forEach(clearTimeout); fsTimers.forEach(clearTimeout);
        chart.remove(); chart2.remove(); indWrap.remove(); container.textContent = ""; container.style.height = ""; container.style.removeProperty("--lc-ind");
      }
    };
  }

  return { show: show, indicators: indicators, extraIndicators: extraIndicators, _test: { extraIndicators: extraIndicators, mergeRows: mergeRows, zoneStart: zoneStart, palette: palette, klineRow: klineRow, withEma: withEma } };
})();
