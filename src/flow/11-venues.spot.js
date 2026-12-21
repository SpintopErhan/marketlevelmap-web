  function Binance(base) { Venue.call(this, "binance", base); this.sym = base + "USDT"; this.snapId = 0; }
  Binance.prototype = Object.create(Venue.prototype);
  Binance.prototype.connect = function () { var s = this.sym.toLowerCase(); this.buf = []; this.open("wss://stream.binance.com:9443/stream?streams=" + s + "@depth@100ms/" + s + "@aggTrade"); };
  Binance.prototype.onopen = function () { this.snapshot(); };
  Binance.prototype.snapshot = function () {
    var self = this, ws = this.ws, id = ++this.snapId;
    this.ready = false; this.buf = []; this.prevU = null;
    getJson(["https://api.binance.com/api/v3/depth?symbol=", "https://data-api.binance.vision/api/v3/depth?symbol="].map(function (u) { return u + self.sym + "&limit=5000"; })).then(function (r) {
      if (self.ws !== ws || id !== self.snapId) return;
      if (r.bad) { self.unavailable(); return; }
      if (!r.data || !r.data.bids) { try { ws.close(); } catch (e) {} return; }
      self.bids.clear(); self.asks.clear(); self.top = null;
      r.data.bids.forEach(function (l) { self.set("b", l[0], l[1]); });
      r.data.asks.forEach(function (l) { self.set("a", l[0], l[1]); });
      self.lastId = r.data.lastUpdateId; self.ready = true; self.setStatus("live");
      var buf = self.buf; self.buf = []; buf.forEach(function (d) { if (self.ready) self.depth(d); });
      dirty = true;
    });
  };
  Binance.prototype.onmsg = function (m) {
    var d = m && m.data; if (!d) return;
    if (d.e === "aggTrade") trade(this, +d.p, +d.q, !d.m);
    else if (d.e === "depthUpdate") { if (!this.ready) { this.buf.push(d); if (this.buf.length > 3000) this.buf.shift(); } else this.depth(d); }
  };
  Binance.prototype.depth = function (d) {
    if (d.u <= this.lastId) return;
    if (this.prevU == null ? d.U > this.lastId + 1 : d.U !== this.prevU + 1) { this.resync(); return; }
    var self = this;
    d.b.forEach(function (l) { self.set("b", l[0], l[1]); });
    d.a.forEach(function (l) { self.set("a", l[0], l[1]); });
    this.prevU = d.u;
  };
  Binance.prototype.resync = function () {
    var now = Date.now();
    if (this.lastResync && now - this.lastResync < 5000) { var ws = this.ws; if (ws) try { ws.close(); } catch (e) {} return; }
    this.lastResync = now; this.snapshot();
  };

  // OKX: "books" (400 levels, snapshot then updates) and "trades".
  function Okx(base) { Venue.call(this, "okx", base); this.inst = base + "-USDT"; }
  Okx.prototype = Object.create(Venue.prototype);
  Okx.prototype.connect = function () { this.open("wss://ws.okx.com:8443/ws/v5/public"); };
  Okx.prototype.onopen = function (ws) {
    ws.send(JSON.stringify({ op: "subscribe", args: [{ channel: "books", instId: this.inst }, { channel: "trades", instId: this.inst }] }));
    clearInterval(this.ping); this.ping = setInterval(function () { try { ws.send("ping"); } catch (e) {} }, 20000);
  };
  Okx.prototype.onmsg = function (m) {
    var self = this;
    if (m.event === "error") { if (!this.ready) this.unavailable(); return; }
    if (!m.arg || !Array.isArray(m.data)) return;
    if (m.arg.channel === "books") {
      if (m.action === "snapshot") { this.clear(); okxDeep(this, 1); }
      m.data.forEach(function (d) { (d.bids || []).forEach(function (l) { self.set("b", l[0], l[1]); }); (d.asks || []).forEach(function (l) { self.set("a", l[0], l[1]); }); });
      if (!this.ready) dirty = true; this.ready = true; this.setStatus("live");
    } else if (m.arg.channel === "trades") {
      m.data.forEach(function (t) { trade(self, +t.px, +t.sz, t.side === "buy"); });
    }
  };

  // Coinbase Advanced Trade: "level2" (full book), "market_trades", "heartbeats" (keeps quiet products open).
  // The trade side is checked against Coinbase's own book (at or above the ask = buyer took it), so the CVD sign
  // does not depend on how the feed labels the side.
  function Coinbase(base) { Venue.call(this, "coinbase", base); this.pid = base + "-USD"; this.agree = 0; this.seen = 0; }
  Coinbase.prototype = Object.create(Venue.prototype);
  Coinbase.prototype.connect = function () { this.open("wss://advanced-trade-ws.coinbase.com"); };
  Coinbase.prototype.onopen = function (ws) {
    var pid = this.pid;
    ["level2", "market_trades", "heartbeats"].forEach(function (ch) { ws.send(JSON.stringify({ type: "subscribe", product_ids: [pid], channel: ch })); });
  };
  Coinbase.prototype.onmsg = function (m) {
    var self = this;
    if (m.type === "error") { if (!this.ready) this.unavailable(); return; }
    if (m.channel === "l2_data") {
      (m.events || []).forEach(function (ev) {
        if (ev.type === "snapshot") { self.bids.clear(); self.asks.clear(); self.top = null; }
        (ev.updates || []).forEach(function (u) { self.set(u.side === "bid" ? "b" : "a", u.price_level, u.new_quantity); });
      });
      if (!this.ready) dirty = true; this.ready = true; this.setStatus("live");
    } else if (m.channel === "market_trades") {
      (m.events || []).forEach(function (ev) {
        if (ev.type !== "update") return; // the snapshot is past trades: this page has no history
        var top = self.best();
        (ev.trades || []).slice().sort(function (a, b) { return Date.parse(a.time) - Date.parse(b.time); }).forEach(function (t) {
          var p = +t.price, field = String(t.side).toUpperCase() === "BUY", byBook = top ? (p >= top.ask ? true : p <= top.bid ? false : null) : null;
          if (byBook !== null) { self.seen++; if (byBook === field) self.agree++; }
          var flip = self.seen >= 20 && self.agree / self.seen < 0.5;
          trade(self, p, +t.size, byBook !== null ? byBook : flip ? !field : field);
        });
      });
    }
  };

