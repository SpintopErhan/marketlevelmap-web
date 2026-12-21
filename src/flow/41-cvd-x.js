  // ─── Spot against perpetual CVD ──────────────────────────────────────────
  // Whether the price is moved from the spot side or the perpetual side (user 2026-12-16): the CVD panel can draw
  // both CVDs. The page's own market comes from its venues (the ones shown); the other market's trades come from
  // trade-only streams of its usual three venues (spot: Binance, OKX, Coinbase; perpetual: Binance, OKX, Bybit),
  // open only while the comparison is on. The minutes before the page opened come from Binance candles on both sides.
  var cvdX = localStorage.getItem("mlm-flow-cvdx") !== "0", xsecs = [], xfeeds = [], xLive = {}, xGen = 0;
  var OTHER = MARKET === "futures" ? "spot" : "futures";
  function xTrade(id, q, buy) {
    if (!(q > 0)) return;
    var t = Math.floor(Date.now() / 1000), r = xsecs[xsecs.length - 1];
    if (!r || r.t !== t) { r = { t: t, bv: 0, sv: 0 }; xsecs.push(r); if (xsecs.length > KEEP_SECS) xsecs.shift(); }
    if (buy) r.bv += q; else r.sv += q; xLive[id] = 1;
  }
  function xFeed(id, urls, sub, read, ping) {
    var f = { retry: 0, stopped: false, ws: null, t: null, ping: null };
    function open() {
      if (f.stopped) return;
      var ws; try { ws = new WebSocket(urls[f.retry % urls.length]); } catch (e) { again(); return; }
      f.ws = ws;
      ws.onopen = function () { if (f.ws !== ws) return; if (sub) ws.send(JSON.stringify(sub)); if (ping) { clearInterval(f.ping); f.ping = setInterval(function () { try { ws.send(ping); } catch (e) {} }, 20000); } };
      ws.onmessage = function (e) { if (f.ws !== ws) return; var m; try { m = JSON.parse(e.data); } catch (_) { return; } read(m); f.retry = 0; };
      ws.onclose = function () { if (f.ws !== ws) return; f.ws = null; clearInterval(f.ping); delete xLive[id]; again(); };
      ws.onerror = function () {};
    }
    function again() { if (f.stopped) return; f.t = setTimeout(open, Math.min(30000, 1000 * Math.pow(2, f.retry++))); }
    f.stop = function () { f.stopped = true; clearTimeout(f.t); clearInterval(f.ping); var ws = f.ws; f.ws = null; if (ws) try { ws.close(); } catch (e) {} };
    open(); return f;
  }
  function xStart() {
    xStop(); xsecs = []; xLive = {}; var gen = ++xGen, sym = (base + "USDT").toLowerCase();
    function okx(inst, ct) {
      xfeeds.push(xFeed("okx", ["wss://ws.okx.com:8443/ws/v5/public"], { op: "subscribe", args: [{ channel: "trades", instId: inst }] }, function (m) {
        if (m.arg && m.arg.channel === "trades" && Array.isArray(m.data)) m.data.forEach(function (x) { xTrade("okx", +x.sz * ct, x.side === "buy"); });
      }, "ping"));
    }
    if (OTHER === "spot") {
      xfeeds.push(xFeed("binance", ["wss://stream.binance.com:9443/ws/" + sym + "@aggTrade", "wss://data-stream.binance.vision/ws/" + sym + "@aggTrade"], null, function (m) { if (m.e === "aggTrade") xTrade("binance", +m.q, !m.m); }));
      okx(base + "-USDT", 1);
      // Coinbase Exchange "matches": side is the maker's, so a sell maker means the buyer took it.
      xfeeds.push(xFeed("coinbase", ["wss://ws-feed.exchange.coinbase.com"], { type: "subscribe", product_ids: [base + "-USD"], channels: ["matches"] }, function (m) { if (m.type === "match") xTrade("coinbase", +m.size, m.side === "sell"); }));
    } else {
      xfeeds.push(xFeed("binance", ["wss://fstream.binance.com/ws/" + sym + "@aggTrade"], null, function (m) { if (m.e === "aggTrade") xTrade("binance", +m.q, !m.m); }));
      fetch("https://www.okx.com/api/v5/public/instruments?instType=SWAP&instId=" + base + "-USDT-SWAP", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
        var v = b && b.data && b.data[0] && Number(b.data[0].ctVal); if (v > 0 && gen === xGen && cvdX) okx(base + "-USDT-SWAP", v);
      }).catch(function () {});
      xfeeds.push(xFeed("bybit", ["wss://stream.bybit.com/v5/public/linear"], { op: "subscribe", args: ["publicTrade." + base + "USDT"] }, function (m) {
        if (m.topic && m.topic.indexOf("publicTrade.") === 0) (m.data || []).forEach(function (x) { xTrade("bybit", +x.v, x.S === "Buy"); });
      }, JSON.stringify({ op: "ping" })));
    }
    // The other market's minutes before the page opened (Binance candles carry the taker-buy volume).
    var lim = "&interval=1m&limit=" + (BACK_MIN + 1), urls = OTHER === "spot" ? ["https://api.binance.com/api/v3/klines?symbol=", "https://data-api.binance.vision/api/v3/klines?symbol="].map(function (u) { return u + base + "USDT" + lim; }) : [BF + "/fapi/v1/klines?symbol=" + base + "USDT" + lim];
    var bn = getJson(urls).then(function (res) { return res && res.data ? backParse("binance", res.data) : []; }).catch(function () { return []; });
    (OTHER === "futures" ? bn.then(function (bars) {
      if (bars.length) return bars;
      return Promise.all([getJson(["https://api.bybit.com/v5/market/kline?category=linear&symbol=" + base + "USDT&interval=1&limit=" + (BACK_MIN + 1)]), bitgetShare()]).then(function (x) {
        return x[0] && x[0].data ? applyShare(backParse("bybit", x[0].data), x[1]).filter(function (b) { return b.b != null; }) : [];
      });
    }) : bn).then(function (bars) {
      if (gen !== xGen || !bars.length) return;
      var recs = bars.map(function (b) { var bv = Math.min(Math.max(0, b.b || 0), b.v); return { t: b.t, bv: bv, sv: b.v - bv, back: true }; });
      xsecs = recs.concat(xsecs.filter(function (r) { return !r.back; })); xBack = recs.length; dirty = true;
    });
  }
  var xBack = 0;
  function xStop() { xGen++; xfeeds.forEach(function (f) { f.stop(); }); xfeeds = []; }
  // Spot and perpetual CVD on the panel's bars, plus each side's net share of its volume over the bars shown.
  function xSeries() {
    var sel = selected(), m = new Map(), key;
    function at(t) { key = Math.floor(t / cvdInt); var b = m.get(key); if (!b) { b = { k: key, a: 0, av: 0, x: 0, xv: 0, p: 0 }; m.set(key, b); } return b; }
    var primary = series().primary;
    secs.forEach(function (rec) { var b = at(rec.t); sel.forEach(function (id) { var r = rec.v[id]; if (r) { b.a += r.bv - r.sv; b.av += r.bv + r.sv; } }); if (primary && rec.v[primary]) b.p = rec.v[primary].p; });
    xsecs.forEach(function (r) { var b = at(r.t); b.x += r.bv - r.sv; b.xv += r.bv + r.sv; });
    var keys = Array.from(m.keys()).sort(function (a, b) { return a - b; }), ca = 0, cx = 0, lastP = 0, out = [];
    keys.forEach(function (k) { var b = m.get(k); ca += b.a; cx += b.x; if (b.p) lastP = b.p; out.push({ a: ca, x: cx, p: lastP, na: b.a, va: b.av, nx: b.x, vx: b.xv }); });
    out = out.filter(function (b) { return b.p > 0; }).slice(-120);
    var w = { na: 0, va: 0, nx: 0, vx: 0 }; out.forEach(function (b) { w.na += b.na; w.va += b.va; w.nx += b.nx; w.vx += b.vx; });
    // "spot" and "perp" whichever is the page's own market.
    var own = MARKET === "futures" ? "perp" : "spot", oth = own === "spot" ? "perp" : "spot", r = { bars: out };
    r[own] = { cvd: "a", net: w.na, vol: w.va }; r[oth] = { cvd: "x", net: w.nx, vol: w.vx };
    return r;
  }

