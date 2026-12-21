  // ─── Futures venues (USDT perpetuals) ────────────────────────────────────
  // Derivatives figures go to venue.d: oi (open interest, base coin), fr (funding rate), next (next funding, ms),
  // hrs (funding interval), index (index price). Liquidations go to liq().
  function num(x) { var n = Number(x); return isFinite(n) ? n : undefined; }
  function setD(v, o) { Object.keys(o).forEach(function (k) { if (o[k] !== undefined && !(k !== "fr" && !(o[k] > 0))) v.d[k] = o[k]; }); if (v.d.oi > 0 && v.oi0 == null) v.oi0 = v.d.oi; }

  // Binance USD-M: aggTrade, markPrice@1s (funding, index) and forceOrder on /market; top-20 depth on /public,
  // with a 1000-level REST snapshot every 5 s beyond it; open interest polled every 10 s.
  function BinanceF(base) { Venue.call(this, "binance", base); this.sym = base + "USDT"; this.live = { b: new Map(), a: new Map() }; this.deep = { b: new Map(), a: new Map() }; }
  BinanceF.prototype = Object.create(Venue.prototype);
  BinanceF.prototype.connect = function () {
    var self = this, s = this.sym.toLowerCase();
    this.open("wss://fstream.binance.com/market/ws");
    if (!this.dws) this.openDepth();
    if (!this.polling) {
      this.polling = true;
      var poll = function () {
        if (self.stopped) return;
        fetch(BF + "/fapi/v1/openInterest?symbol=" + self.sym, { cache: "no-store" }).then(function (r) {
          if (r.status === 400) { self.unavailable(); return null; } return r.ok ? r.json() : null;
        }).then(function (b) { if (b) setD(self, { oi: num(b.openInterest) }); }).catch(function () {});
        fetch(BF + "/fapi/v1/depth?symbol=" + self.sym + "&limit=1000", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
          if (!b || !b.bids) return; self.deep.b = new Map(); self.deep.a = new Map();
          b.bids.forEach(function (l) { if (+l[1] > 0) self.deep.b.set(+l[0], +l[1]); }); b.asks.forEach(function (l) { if (+l[1] > 0) self.deep.a.set(+l[0], +l[1]); });
          self.merge();
        }).catch(function () {});
      };
      poll(); this.lastPoll = Date.now(); this.pollT = setInterval(function () { self.lastPoll = Date.now(); poll(); }, 5000); this.poll = poll;
      fetch(BF + "/fapi/v1/fundingInfo", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (list) {
        var it = (list || []).filter(function (x) { return x.symbol === self.sym; })[0]; self.d.hrs = it && it.fundingIntervalHours > 0 ? it.fundingIntervalHours : 8;
      }).catch(function () { self.d.hrs = 8; });
    }
    this.subs = [s + "@aggTrade", s + "@markPrice@1s", s + "@forceOrder"];
    // Restricted from here (no book and no funding after 20 s): mark it unavailable, so the combined view runs on OKX
    // and Bybit and the venue list says so.
    if (!this.watch) { this.watch = true; this.later(function () { if (!self.ready && self.d.fr == null) self.unavailable(); }, 20000); }
  };
  BinanceF.prototype.onopen = function (ws) { ws.send(JSON.stringify({ method: "SUBSCRIBE", params: this.subs, id: 1 })); };
  BinanceF.prototype.openDepth = function () {
    var self = this, ws; if (this.stopped) return;
    try { ws = new WebSocket("wss://fstream.binance.com/public/ws"); } catch (e) { return; }
    this.dws = ws;
    ws.onopen = function () { self.dretry = 0; ws.send(JSON.stringify({ method: "SUBSCRIBE", params: [self.sym.toLowerCase() + "@depth20@100ms"], id: 2 })); };
    ws.onmessage = function (e) { if (self.dws !== ws) return; var m; try { m = JSON.parse(e.data); } catch (_) { return; } if (m && (m.e === "depthUpdate" || m.lastUpdateId)) self.depth(m.b || m.bids, m.a || m.asks); pulse(); };
    ws.onclose = function () { if (self.dws !== ws || self.stopped) return; self.dws = null; self.later(function () { self.openDepth(); }, Math.min(30000, 1000 * Math.pow(2, self.dretry = (self.dretry || 0) + 1))); };
  };
  BinanceF.prototype.depth = function (b, a) {
    var lb = new Map(), la = new Map();
    (b || []).forEach(function (l) { if (+l[1] > 0) lb.set(+l[0], +l[1]); }); (a || []).forEach(function (l) { if (+l[1] > 0) la.set(+l[0], +l[1]); });
    this.live = { b: lb, a: la }; this.merge(); this.ready = true; this.setStatus("live");
  };
  // The live top 20 inside its own range, the REST snapshot beyond it.
  BinanceF.prototype.merge = function () {
    function side(live, deep, isBid) {
      if (!live.size) return new Map(deep);
      var edge = isBid ? Infinity : 0; live.forEach(function (q, p) { edge = isBid ? Math.min(edge, p) : Math.max(edge, p); });
      var out = new Map(live); deep.forEach(function (q, p) { if (isBid ? p < edge : p > edge) out.set(p, q); }); return out;
    }
    this.bids = side(this.live.b, this.deep.b, true); this.asks = side(this.live.a, this.deep.a, false); this.top = null;
  };
  BinanceF.prototype.onmsg = function (m) {
    // Timers of a background tab are slowed to once a minute; the stream keeps arriving, so it also drives the polls.
    if (this.poll && Date.now() - this.lastPoll >= 5000) { this.lastPoll = Date.now(); this.poll(); }
    if (m.e === "aggTrade") trade(this, +m.p, +m.q, !m.m);
    else if (m.e === "markPriceUpdate") setD(this, { fr: num(m.r), next: num(m.T), index: num(m.i) });
    else if (m.e === "forceOrder" && m.o) { var o = m.o; liq(this, o.S === "SELL" ? "long" : "short", num(o.ap) || num(o.p), num(o.z) || num(o.q)); }
  };
  BinanceF.prototype.stop = function () {
    Venue.prototype.stop.call(this); clearInterval(this.pollT); this.polling = false;
    var d = this.dws; this.dws = null; if (d) try { d.close(); } catch (e) {}
  };

  // OKX USDT swaps: sizes are in contracts, so the contract value (ctVal) is read first.
  function OkxF(base) { Venue.call(this, "okx", base); this.inst = base + "-USDT-SWAP"; this.ct = 0; }
  OkxF.prototype = Object.create(Venue.prototype);
  OkxF.prototype.connect = function () {
    var self = this;
    if (this.ct) { this.open("wss://ws.okx.com:8443/ws/v5/public"); return; }
    fetch("https://www.okx.com/api/v5/public/instruments?instType=SWAP&instId=" + this.inst, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      if (self.stopped) return;
      if (b && Array.isArray(b.data) && !b.data.length) { self.unavailable(); return; }
      var v = b && b.data && b.data[0] && Number(b.data[0].ctVal);
      if (!(v > 0)) { self.retryLater(); return; }
      self.ct = v; self.connect();
    }).catch(function () { self.retryLater(); });
  };
  OkxF.prototype.onopen = function (ws) {
    var i = this.inst;
    ws.send(JSON.stringify({ op: "subscribe", args: [{ channel: "trades", instId: i }, { channel: "books", instId: i }, { channel: "open-interest", instId: i }, { channel: "funding-rate", instId: i }, { channel: "index-tickers", instId: i.replace(/-SWAP$/, "") }, { channel: "liquidation-orders", instType: "SWAP" }] }));
    clearInterval(this.ping); this.ping = setInterval(function () { try { ws.send("ping"); } catch (e) {} }, 20000);
  };
  OkxF.prototype.onmsg = function (m) {
    var self = this, ct = this.ct;
    if (m.event === "error") { if (!this.ready) this.unavailable(); return; }
    if (!m.arg || !Array.isArray(m.data)) return;
    var ch = m.arg.channel;
    if (ch === "books") {
      if (m.action === "snapshot") { this.clear(); okxDeep(this, ct); }
      m.data.forEach(function (d) { (d.bids || []).forEach(function (l) { self.set("b", l[0], l[1] * ct); }); (d.asks || []).forEach(function (l) { self.set("a", l[0], l[1] * ct); }); });
      if (!this.ready) dirty = true; this.ready = true; this.setStatus("live");
    } else if (ch === "trades") m.data.forEach(function (t) { trade(self, +t.px, +t.sz * ct, t.side === "buy"); });
    else if (ch === "open-interest") m.data.forEach(function (d) { setD(self, { oi: num(d.oiCcy) }); });
    else if (ch === "funding-rate") m.data.forEach(function (d) { var a = num(d.fundingTime), b = num(d.nextFundingTime); setD(self, { fr: num(d.fundingRate), next: a, hrs: a && b && b > a ? (b - a) / 3600000 : undefined }); });
    else if (ch === "index-tickers") m.data.forEach(function (d) { setD(self, { index: num(d.idxPx) }); });
    else if (ch === "liquidation-orders") m.data.forEach(function (it) {
      if (it.instId !== self.inst) return;
      (it.details || []).forEach(function (d) { liq(self, d.posSide === "long" || (d.posSide !== "short" && d.side === "sell") ? "long" : "short", +d.bkPx, +d.sz * ct); });
    });
  };

  // Bybit linear: publicTrade, orderbook.1000 (snapshot + deltas), tickers (snapshot + changed fields), allLiquidation.
  function BybitF(base) { Venue.call(this, "bybit", base); this.sym = base + "USDT"; }
  BybitF.prototype = Object.create(Venue.prototype);
  BybitF.prototype.connect = function () { this.open("wss://stream.bybit.com/v5/public/linear"); };
  BybitF.prototype.onopen = function (ws) {
    var s = this.sym; this.seq = 0;
    ws.send(JSON.stringify({ op: "subscribe", args: ["publicTrade." + s, "orderbook.1000." + s, "tickers." + s, "allLiquidation." + s] }));
    clearInterval(this.ping); this.ping = setInterval(function () { try { ws.send(JSON.stringify({ op: "ping" })); } catch (e) {} }, 20000);
  };
  BybitF.prototype.onmsg = function (m) {
    var self = this;
    if (m.op === "subscribe" && m.success === false) { if (!this.ready) this.unavailable(); return; }
    if (!m.topic) return;
    if (m.topic.indexOf("publicTrade.") === 0) (m.data || []).forEach(function (t) { trade(self, +t.p, +t.v, t.S === "Buy"); });
    else if (m.topic.indexOf("orderbook.") === 0) {
      var d = m.data || {};
      if (m.type === "snapshot") { this.bids.clear(); this.asks.clear(); this.top = null; }
      else if (this.seq && d.u > this.seq + 1) { this.clear(); var ws = this.ws, t = "orderbook.1000." + this.sym; if (ws) { ws.send(JSON.stringify({ op: "unsubscribe", args: [t] })); ws.send(JSON.stringify({ op: "subscribe", args: [t] })); } this.seq = 0; return; }
      (d.b || []).forEach(function (l) { self.set("b", l[0], l[1]); }); (d.a || []).forEach(function (l) { self.set("a", l[0], l[1]); });
      this.seq = d.u; if (!this.ready) dirty = true; this.ready = true; this.setStatus("live");
    } else if (m.topic.indexOf("tickers.") === 0) {
      var x = m.data || {};
      setD(this, { oi: num(x.openInterest), fr: x.fundingRate != null && x.fundingRate !== "" ? num(x.fundingRate) : undefined, next: num(x.nextFundingTime), hrs: num(x.fundingIntervalHour), index: num(x.indexPrice) });
    } else if (m.topic.indexOf("allLiquidation.") === 0) (m.data || []).forEach(function (l) { liq(self, l.S === "Buy" ? "long" : "short", +l.p, +l.v); });
  };

