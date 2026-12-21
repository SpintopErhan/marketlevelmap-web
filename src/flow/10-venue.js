  // ─── Venues ──────────────────────────────────────────────────────────────
  function Venue(id, base) { this.id = id; this.base = base; this.d = {}; this.bids = new Map(); this.asks = new Map(); this.status = "connecting"; this.ws = null; this.timers = []; this.retry = 0; this.stopped = false; this.ready = false; this.fb = new Set(); this.fa = new Set(); }
  Venue.prototype.setStatus = function (s) { if (this.status !== s) { this.status = s; dirty = true; } };
  Venue.prototype.later = function (fn, ms) { var t = setTimeout(fn, ms); this.timers.push(t); };
  Venue.prototype.set = function (side, p, q) { p = +p; q = +q; if (!(p > 0)) return; (side === "b" ? this.fb : this.fa).delete(p); var m = side === "b" ? this.bids : this.asks; if (q > 0) m.set(p, q); else m.delete(p); this.top = null; };
  Venue.prototype.clear = function () { this.bids.clear(); this.asks.clear(); this.fb.clear(); this.fa.clear(); this.ready = false; this.top = null; };
  // OKX streams 400 levels a side (about ±0.1–0.3%); its REST book has 5000 (about ±1.7% on the perpetual, ±3% on
  // spot). Every 30 s the REST levels beyond the stream's edge go into the book (fb/fa remember them): the stream owns
  // every price it sends, and the far levels are replaced on each pull, so they are at most 30 s old.
  function okxDeep(v, ct) {
    var gen = v.deepGen = (v.deepGen || 0) + 1;
    function pull() {
      if (v.stopped || gen !== v.deepGen) return;
      fetch("https://www.okx.com/api/v5/market/books-full?instId=" + v.inst + "&sz=5000", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
        var d = b && b.data && b.data[0];
        if (!d || v.stopped || gen !== v.deepGen || !v.ready) return;
        v.fb.forEach(function (p) { v.bids.delete(p); }); v.fa.forEach(function (p) { v.asks.delete(p); }); v.fb.clear(); v.fa.clear();
        var lo = Infinity, hi = 0; v.bids.forEach(function (q, p) { if (p < lo) lo = p; }); v.asks.forEach(function (q, p) { if (p > hi) hi = p; });
        (d.bids || []).forEach(function (l) { var p = +l[0], q = +l[1] * ct; if (p > 0 && p < lo && q > 0) { v.bids.set(p, q); v.fb.add(p); } });
        if (hi > 0) (d.asks || []).forEach(function (l) { var p = +l[0], q = +l[1] * ct; if (p > hi && q > 0) { v.asks.set(p, q); v.fa.add(p); } });
        v.top = null; dirty = true;
      }).catch(function () {}).then(function () { if (gen === v.deepGen && !v.stopped) v.later(pull, 30000); });
    }
    v.later(pull, 1500);
  }
  Venue.prototype.best = function () {
    if (this.top) return this.top;
    var bb = 0, ba = Infinity, lb = Infinity, ha = 0;
    this.bids.forEach(function (q, p) { if (p > bb) bb = p; if (p < lb) lb = p; });
    this.asks.forEach(function (q, p) { if (p < ba) ba = p; if (p > ha) ha = p; });
    this.top = bb > 0 && ba < Infinity && ba > bb ? { bid: bb, ask: ba, mid: (bb + ba) / 2, low: lb, high: ha } : null;
    return this.top;
  };
  Venue.prototype.open = function (url) {
    var self = this, ws;
    try { ws = new WebSocket(url); } catch (e) { this.retryLater(); return; }
    this.ws = ws;
    ws.onopen = function () { if (self.ws === ws) { self.retry = 0; self.onopen(ws); } };
    ws.onmessage = function (e) { if (self.ws !== ws) return; var m; try { m = JSON.parse(e.data); } catch (_) { return; } self.onmsg(m); pulse(); };
    ws.onclose = function () { if (self.ws !== ws) return; self.ws = null; clearInterval(self.ping); self.retryLater(); };
    ws.onerror = function () {};
  };
  Venue.prototype.retryLater = function () {
    if (this.stopped || this.status === "unavailable") return;
    this.clear(); this.setStatus("connecting");
    var self = this; this.later(function () { self.connect(); }, Math.min(30000, 1000 * Math.pow(2, this.retry++)));
  };
  Venue.prototype.stop = function () {
    this.stopped = true; this.timers.forEach(clearTimeout); this.timers = []; clearInterval(this.ping);
    var ws = this.ws; this.ws = null; if (ws) try { ws.close(); } catch (e) {}
  };
  Venue.prototype.unavailable = function () { this.clear(); this.setStatus("unavailable"); this.stop(); };

  function getJson(urls) {
    var i = 0;
    function next() {
      if (i >= urls.length) return Promise.resolve({});
      var u = urls[i++];
      return fetch(u, { cache: "no-store" }).then(function (r) {
        if (r.status === 400) return { bad: true };
        return r.ok ? r.json().then(function (d) { return { data: d }; }) : next();
      }).catch(next);
    }
    return next();
  }

  // Binance: diff-depth stream kept in sync with a REST snapshot (the documented "local order book" procedure).
  // Binance futures REST host: the futures venue, and the perpetual side of the CVD, history and TPO.
  var BF = "https://fapi.binance.com";
