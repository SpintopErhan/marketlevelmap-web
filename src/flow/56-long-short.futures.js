  // ─── Long/short and basis (futures; README "Live order flow", panel `lsb`) ──
  // Account long/short ratios as the exchanges publish them (every 5 minutes; Binance global accounts, Bybit), the
  // last 4 hours, polled every 5 minutes; and the basis (perpetual mid against the venues' index price) sampled with
  // the open interest every 5 s, the hour before the page opened from Binance's 1-minute premium index (dashed).
  var lsr = {}, lsrAt = 0, basisS = [], basisBack = [];
  function lsrLoad() {
    if (MARKET !== "futures" || Date.now() - lsrAt < 300000) return; lsrAt = Date.now();
    var gen = back.gen;
    getJson([BF + "/futures/data/globalLongShortAccountRatio?symbol=" + base + "USDT&period=5m&limit=48"]).then(function (r) {
      var d = r && r.data; if (gen !== back.gen || !Array.isArray(d)) return;
      lsr.binance = d.map(function (x) { return { t: +x.timestamp, l: +x.longAccount }; }).filter(function (x) { return x.l > 0 && x.l < 1; }).sort(function (a, b) { return a.t - b.t; }); dirty = true;
    });
    getJson(["https://api.bybit.com/v5/market/account-ratio?category=linear&symbol=" + base + "USDT&period=5min&limit=48"]).then(function (r) {
      var d = r && r.data && r.data.result && r.data.result.list; if (gen !== back.gen || !Array.isArray(d)) return;
      lsr.bybit = d.map(function (x) { return { t: +x.timestamp, l: +x.buyRatio }; }).filter(function (x) { return x.l > 0 && x.l < 1; }).sort(function (a, b) { return a.t - b.t; }); dirty = true;
    });
  }
  function basisLoad() {
    var gen = back.gen;
    getJson([BF + "/fapi/v1/premiumIndexKlines?symbol=" + base + "USDT&interval=1m&limit=" + (BACK_MIN + 1)]).then(function (r) {
      var d = r && r.data; if (gen !== back.gen || !Array.isArray(d)) return;
      basisBack = d.map(function (x) { return { t: +x[0] + 60000, b: +x[4] }; }).filter(function (x) { return isFinite(x.b) && x.t <= started; });
      dirty = true;
    });
  }
  function sampleBasis(p) {
    var idx = ["binance", "bybit", "okx"].map(function (id) { return venues[id] && venues[id].d.index; }).filter(function (x) { return x > 0; })[0];
    if (p > 0 && idx > 0) { basisS.push({ t: Date.now(), b: p / idx - 1 }); if (basisS.length > 1440) basisS.shift(); }
  }
  function renderLsb() {
    if (MARKET !== "futures" || !shown("c-lsb")) return;
    lsrLoad();
    var t = w(), body = $("fl-lsr-rows"); body.textContent = "";
    ["binance", "bybit"].forEach(function (id) {
      var a = lsr[id], tr = document.createElement("tr");
      function td(text, cls) { var c = document.createElement("td"); c.className = cls || ""; c.textContent = text; tr.appendChild(c); return c; }
      td(NAME[id]).style.fontWeight = "700";
      if (!a || !a.length) { td("—", "r num"); td("—", "r num"); td("—", "r num"); td(""); body.appendChild(tr); return; }
      var L = a[a.length - 1].l, d4 = L - a[0].l;
      td(pctText(L, 1) + " / " + pctText(1 - L, 1), "r num"); td(nf(L / (1 - L), 2), "r num");
      td((d4 > 0 ? "+" : d4 < 0 ? "−" : "") + nf(Math.abs(d4) * 100, 1) + " pp", "r num " + (d4 > 0 ? "up" : d4 < 0 ? "down" : ""));
      var cell = td(""), c = document.createElement("canvas"); c.className = "spark"; cell.appendChild(c); body.appendChild(tr);
      var cv = sizeCanvas(c), g = cv.g, mn = Math.min.apply(null, a.map(function (x) { return x.l; })), mx = Math.max.apply(null, a.map(function (x) { return x.l; })), sp = mx - mn || 0.001;
      g.strokeStyle = cssVar("--accent"); g.lineWidth = 1.5; g.beginPath();
      a.forEach(function (x, i) { var X = i / Math.max(1, a.length - 1) * cv.w, Y = 2 + (1 - (x.l - mn) / sp) * (cv.h - 4); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke();
    });
    // Basis chart, in basis points with the zero line.
    var cv = sizeCanvas($("fl-basis")), g = cv.g, pts = basisBack.concat(basisS), muted = cssVar("--muted");
    if (pts.length < 2) { g.fillStyle = muted; g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, cv.w / 2, cv.h / 2); $("fl-basis-now").textContent = "—"; return; }
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t, vals = pts.map(function (x) { return x.b * 1e4; }), mn = Math.min(0, Math.min.apply(null, vals)), mx = Math.max(0, Math.max.apply(null, vals)), sp = mx - mn || 1, axW = 44;
    function X(tm) { return (tm - t0) / Math.max(1, t1 - t0) * (cv.w - axW); }
    function Y(v) { return 8 + (1 - (v - mn) / sp) * (cv.h - 16); }
    g.strokeStyle = cssVar("--line"); g.lineWidth = 1; g.beginPath(); g.moveTo(0, Math.round(Y(0)) + 0.5); g.lineTo(cv.w - axW, Math.round(Y(0)) + 0.5); g.stroke();
    g.fillStyle = muted; g.font = "10.5px Inter, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    [mx, 0, mn].forEach(function (v, i) { if (i !== 1 && Math.abs(v) < 0.05) return; g.fillText((v > 0 ? "+" : v < 0 ? "−" : "") + nf(Math.abs(v), 1), cv.w - axW + 6, Y(v)); });
    g.textBaseline = "alphabetic";
    function line(arr, dash) { if (arr.length < 2) return; g.beginPath(); g.setLineDash(dash); g.strokeStyle = cssVar("--accent"); g.lineWidth = 1.6; arr.forEach(function (x, i) { var px = X(x.t), py = Y(x.b * 1e4); if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); g.setLineDash([]); }
    line(basisBack, [4, 3]); line(basisBack.length ? [basisBack[basisBack.length - 1]].concat(basisS) : basisS, []);
    var last = pts[pts.length - 1].b, el = $("fl-basis-now");
    el.textContent = (last > 0 ? "+" : last < 0 ? "−" : "") + nf(Math.abs(last) * 1e4, 1) + " bp"; el.className = "num " + (last > 0 ? "up" : last < 0 ? "down" : "");
  }

  panel("lsb", { card: "c-lsb", sizes: ["1x1", "1x2", "2x1", "2x2"], jobs: [[2000, renderLsb]], help: "lsb", lib: ["lsr", "basis"] });
