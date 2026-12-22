/* Drawing tools on the analysis chart (README "Chart drawing tools"): trend line, horizontal line, box, arrow, text
   and the fixed range volume profile, with select / move, eraser, colour, hide, undo and clear. Members only and
   desktop only (the page decides and calls MLMDraw.attach / detach; phones and tablets show them read only, with a
   show / hide button). Drawings are kept in this browser
   (localStorage "mlm-draw:<PAIR>:<tf>") and with the member's account (/api/auth/drawings). Points are stored as (time in seconds, price), so they stay on their candles when the chart
   scrolls, zooms, loads older candles or gets new ones; past the last candle the time runs on in candle steps.
   They are drawn by a series primitive on the price pane, so the chart's own screenshot (download, share) carries them. */
(function () {
  "use strict";
  // Mid-tone colours that read on both paper themes (light and dark).
  var COLORS = ["#d0a03a", "#5b8db5", "#4f9a6e", "#c95a4a", "#8a8170"];
  function cssVar(name, fallback) { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fallback; }
  var WORDS = {
    en: { measure: "Measure (price, %, candles, time)", d: "d", h: "h", m: "m", bars: "candles", select: "Select and move",
      vp: "Volume profile of a range", vpTotal: "Volume", vpBuy: "buy", vpLoading: "Volume profile loading…", vpFail: "Volume data could not be loaded", vpApprox: "approx.", trend: "Trend line", hline: "Horizontal line", rect: "Box", arrow: "Arrow", text: "Text",
      share: "Share this analysis", move: "Drag to move the toolbar", erase: "Eraser", color: "Colour", hide: "Hide drawings", show: "Show drawings", undo: "Undo (Ctrl+Z)", clear: "Delete all drawings",
      clearAsk: "Delete all drawings on this chart?", textPh: "Text, then Enter", del: "Delete this drawing (Delete)" },
    tr: { measure: "Ölç (fiyat, %, mum, süre)", d: "g", h: "sa", m: "dk", bars: "mum", select: "Seç ve taşı",
      vp: "Aralığın hacim profili", vpTotal: "Hacim", vpBuy: "alış", vpLoading: "Hacim profili yükleniyor…", vpFail: "Hacim verisi alınamadı", vpApprox: "yaklaşık", trend: "Trend çizgisi", hline: "Yatay çizgi", rect: "Kutu", arrow: "Ok", text: "Yazı",
      share: "Bu analizi paylaş", move: "Araç çubuğunu taşımak için sürükle", erase: "Silgi", color: "Renk", hide: "Çizimleri gizle", show: "Çizimleri göster", undo: "Geri al (Ctrl+Z)", clear: "Tüm çizimleri sil",
      clearAsk: "Bu grafikteki tüm çizimler silinsin mi?", textPh: "Yazı, sonra Enter", del: "Bu çizimi sil (Delete)" }
  };
  var ICONS = {
    select: '<path d="M6 3l12 9-5 1 3 6-2.5 1-3-6-4.5 3z"/>',
    trend: '<path d="M4 19L20 5"/><circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="5" r="1.6"/>',
    hline: '<path d="M3 12h18"/><circle cx="12" cy="12" r="1.6"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
    arrow: '<path d="M5 19L19 5M19 5h-7M19 5v7"/>',
    text: '<path d="M5 6h14M12 6v13M9 19h6"/>',
    erase: '<path d="M8 20h12M5 15l8-9 6 6-8 8H8z"/>',
    measure: '<path d="M4 16L16 4l4 4L8 20zM8 12l2 2M11 9l2 2M14 6l2 2"/>',
    vp: '<path d="M4 3v18M4 6h7M4 9.5h11M4 13h16M4 16.5h9M4 20h5"/>',
    hide: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    undo: '<path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2"/>',
    clear: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>'
  };
  function lang() { return document.documentElement.lang === "tr" ? "tr" : "en"; }
  function w() { return WORDS[lang()]; }

  var host = null, prim = null, bar = null, float = null, input = null, list = [], key = null, hidden = false;
  var measured = null, tool = "select", color = COLORS[0], selected = null, pending = null, drag = null, undoStack = [], hover = null;

  // ---- storage ----
  function store(k) { return "mlm-draw:" + k; }
  function load(k) { try { var v = JSON.parse(localStorage.getItem(store(k)) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  // Fields starting with "_" are drawing-time scratch (text width, the first click) and are not stored.
  function plain(v) { return JSON.stringify(v, function (k, x) { return k.charAt(0) === "_" ? undefined : x; }); }
  // When the browser copy last changed ("mlm-draw-at:<key>", ISO, this device's clock).
  function localAt(k) { try { return localStorage.getItem("mlm-draw-at:" + k) || null; } catch (e) { return null; } }
  // The account copy's time the browser copy was last in step with ("mlm-draw-base:<key>", the server's time; missing:
  // never, or a copy from before this), and whether it changed here since ("mlm-draw-dirty:<key>").
  function baseOf(k) { try { return localStorage.getItem("mlm-draw-base:" + k); } catch (e) { return null; } }
  // A chart with no browser copy at all when opened (a new device) counts as "never had the account's copy", not as a
  // copy from before the base mark: the account's drawings win over drawings made before they came.
  var fresh = {};
  function baseFor(k) { var b = baseOf(k); return b === null && fresh[k] ? "" : b; }
  function setBase(k, at) { try { localStorage.setItem("mlm-draw-base:" + k, at); } catch (e) {} }
  function isDirty(k) { try { return localStorage.getItem("mlm-draw-dirty:" + k) === "1"; } catch (e) { return false; } }
  function setDirty(k, on) { try { if (on) localStorage.setItem("mlm-draw-dirty:" + k, "1"); else localStorage.removeItem("mlm-draw-dirty:" + k); } catch (e) {} }
  function keepLocal(k, items, at) {
    try {
      if (items.length) localStorage.setItem(store(k), plain(items)); else localStorage.removeItem(store(k));
      localStorage.setItem("mlm-draw-at:" + k, at);
    } catch (e) {}
  }
  function save() { if (!key) return; var at = new Date().toISOString(); keepLocal(key, list, at); setDirty(key, true); edits++; schedulePush(key); }
  // The browser copies belong to the member who made them ("mlm-draw-owner", their e-mail): when another member signs
  // in on this browser, the copies of the one before are removed (theirs are kept with their account). Copies from
  // before the mark belong to the member who opens them first.
  var PREFIXES = ["mlm-draw:", "mlm-draw-at:", "mlm-draw-base:", "mlm-draw-dirty:"];
  function checkOwner() {
    var u = window.MLMAccount && MLMAccount.user && MLMAccount.user(), me = u && u.email ? String(u.email) : "";
    if (!me) return;
    try {
      var was = localStorage.getItem("mlm-draw-owner");
      if (was !== null && was !== me) {
        for (var i = localStorage.length - 1; i >= 0; i--) { var n = localStorage.key(i); if (n && PREFIXES.some(function (p) { return n.indexOf(p) === 0; })) localStorage.removeItem(n); }
      }
      if (was !== me) localStorage.setItem("mlm-draw-owner", me);
    } catch (e) {}
  }

  // ---- account copy (README "Chart drawing tools"): /api/auth/drawings, members only ----
  // On opening a chart the browser copy shows at once. The account copy then replaces it unless the browser copy is in
  // step with it (same base); changes made here go up 1.5 s after the last one. A save names the account copy it
  // starts from (base) and the server, which stamps the time itself, refuses it when that copy changed meanwhile (on
  // another device): the account's copy is then taken. Saves of a chart go one at a time. A failed send leaves the
  // copy marked changed, so it goes up next time.
  var edits = 0, pushTimer = null, pushKey = null, sending = {}, again = {};
  function schedulePush(k) { if (pushKey && pushKey !== k) flush(); clearTimeout(pushTimer); pushKey = k; pushTimer = setTimeout(flush, 1500); }
  // Send a waiting change now (switching charts, leaving the page).
  function flush() { if (!pushKey) return; clearTimeout(pushTimer); var k = pushKey; pushTimer = null; pushKey = null; push(k); }
  function push(k) {
    if (sending[k]) { again[k] = true; return; }
    sending[k] = true; again[k] = false;
    var items = k === key ? JSON.parse(plain(list)) : load(k), at = localAt(k) || new Date().toISOString(), base = baseFor(k), seen = edits;
    var body = { key: k, list: items, updatedAt: at };
    if (base !== null) body.base = base === "" ? null : base;
    return fetch("/api/auth/drawings", { method: "POST", credentials: "same-origin", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (b) { return { status: r.status, body: b }; }); })
      .then(function (res) {
        if (res.status === 409 && res.body && Array.isArray(res.body.list)) { adopt(k, res.body.list, res.body.updatedAt); again[k] = false; }
        else if (res.status === 200 && res.body && res.body.updatedAt) { setBase(k, res.body.updatedAt); if (edits === seen || k !== key) setDirty(k, false); }
      })
      .catch(function () {})
      .then(function () { sending[k] = false; if (again[k]) push(k); });
  }
  function adopt(k, items, at) {
    keepLocal(k, items, at); setBase(k, at); setDirty(k, false);
    if (k === key) { list = items; selected = null; pending = null; undoStack = []; sync(); redraw(); }
  }
  function pull(k) {
    fetch("/api/auth/drawings?key=" + encodeURIComponent(k), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (b) {
        if (!b || k !== key || sending[k]) return;
        var base = baseFor(k), local = load(k);
        // null: nothing stored for this chart yet. Drawings made here go up (base "" stands for "none yet"); so do
        // copies from before the base mark (drawings made before the account copy existed).
        if (!b.list) { if (local.length && (isDirty(k) || base === null)) { setBase(k, ""); push(k); } return; }
        if (b.updatedAt === base) { if (isDirty(k)) push(k); return; } // in step: only this page's changes wait
        if (base === "") { adopt(k, b.list, b.updatedAt); return; } // never had it (a new device): the account wins
        // A copy from before the base mark that is newer by its old rule goes up once, as it would have then.
        var mine = localAt(k);
        if (base === null && mine && mine > b.updatedAt) { setBase(k, b.updatedAt); push(k); return; }
        // The account changed (another device), or this browser never had its copy (a new device): the account's
        // drawings win, also over drawings made here before they came. Deleted drawings come back as an empty list.
        adopt(k, b.list, b.updatedAt);
      })
      .catch(function () {});
  }
  function remember() { undoStack.push(plain(list)); if (undoStack.length > 60) undoStack.shift(); }
  function syncKey() {
    var k = host ? host.key() : null;
    if (k === key) return;
    flush();
    key = k; undoStack = []; selected = null; pending = null; drag = null; closeInput(false);
    // A shared analysis (README "Shared analyses") shows its own copy on its chart, read only, with no storage.
    if (shared) { list = shared.key === k ? JSON.parse(JSON.stringify(shared.list)) : []; sync(); return; }
    checkOwner();
    if (k && localAt(k) === null && baseOf(k) === null) fresh[k] = true;
    list = k ? load(k) : [];
    sync();
    if (k) pull(k);
  }
  function changed() { save(); redraw(); }

  // ---- coordinates: time in seconds <-> x (through the logical index), price <-> y ----
  function timeToX(t) { var l = timeToLogical(t); return l == null ? null : host.chart.timeScale().logicalToCoordinate(l); }
  function timeToLogical(t) {
    var T = host.times(), n = T.length, step = host.step(), logical;
    if (!n) return null;
    if (t <= T[0]) logical = (t - T[0]) / step;
    else if (t >= T[n - 1]) logical = n - 1 + (t - T[n - 1]) / step;
    else { var lo = 0, hi = n - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; } logical = lo + (t - T[lo]) / (T[hi] - T[lo]); }
    return logical;
  }
  function xToTime(x) {
    var T = host.times(), n = T.length, step = host.step(), logical = host.chart.timeScale().coordinateToLogical(x);
    if (!n || logical == null) return null;
    if (logical <= 0) return T[0] + logical * step;
    if (logical >= n - 1) return T[n - 1] + (logical - (n - 1)) * step;
    var i = Math.floor(logical); return T[i] + (logical - i) * (T[i + 1] - T[i]);
  }
  function toXY(pt) { var x = timeToX(pt.t), y = host.series.priceToCoordinate(pt.p); return x == null || y == null ? null : { x: x, y: y }; }
  function fromXY(x, y) { var t = xToTime(x), p = host.series.coordinateToPrice(y); return t == null || p == null ? null : { t: t, p: p }; }
  // Pointer position inside the price pane, or null below it (volume and indicator panes) or over the price axis.
  function local(ev) {
    var r = host.container.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    var paneH = host.chart.panes()[0].getHeight(), paneW = host.chart.timeScale().width();
    return x >= 0 && y >= 0 && x <= paneW && y <= paneH ? { x: x, y: y } : null;
  }

  // ---- drawing ----
  var nfCache = {};
  function numFormat(loc, d) { var k = loc + "|" + d; return nfCache[k] || (nfCache[k] = new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d })); }
  function fmt(p) { var d = p >= 1000 ? 1 : p >= 1 ? 2 : 5; return numFormat(lang() === "tr" ? "tr-TR" : "en-US", d).format(Number(p)); }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; }
  // Measure (not stored): a shaded box from A to B with the price change, the change in percent, the number of
  // candles and the time between them, green when B is above A and red when below.
  function duration(sec) {
    var t = w(), dd = Math.floor(sec / 86400), hh = Math.floor((sec % 86400) / 3600), mm = Math.round((sec % 3600) / 60);
    return dd ? dd + t.d + (hh ? " " + hh + t.h : "") : hh ? hh + t.h + (mm ? " " + mm + t.m : "") : mm + t.m;
  }
  function paintMeasure(ctx, d) {
    var a = toXY(d.a), b = toXY(d.b); if (!a || !b) return;
    var up = d.b.p >= d.a.p, col = up ? "111,176,138" : "224,120,106";
    var x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), rw = Math.abs(b.x - a.x), rh = Math.abs(b.y - a.y);
    ctx.fillStyle = "rgba(" + col + ",0.16)"; ctx.fillRect(x0, y0, rw, rh);
    ctx.strokeStyle = "rgba(" + col + ",0.9)"; ctx.lineWidth = 1.2;
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    ctx.beginPath(); ctx.moveTo(mx, a.y); ctx.lineTo(mx, b.y); ctx.moveTo(a.x, my); ctx.lineTo(b.x, my); ctx.stroke();
    // arrow heads toward B
    function head(x, y, dx, dy) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * 6 - dy * 4, y - dy * 6 + dx * 4); ctx.lineTo(x - dx * 6 + dy * 4, y - dy * 6 - dx * 4); ctx.closePath(); ctx.fillStyle = "rgba(" + col + ",0.95)"; ctx.fill(); }
    if (rh > 10) head(mx, b.y, 0, b.y > a.y ? 1 : -1);
    if (rw > 10) head(b.x, my, b.x > a.x ? 1 : -1, 0);
    var la = timeToLogical(d.a.t), lb = timeToLogical(d.b.t), bars = la == null || lb == null ? null : Math.round(Math.abs(lb - la));
    var diff = d.b.p - d.a.p, pct = d.a.p ? diff / d.a.p * 100 : 0, loc = lang() === "tr" ? "tr-TR" : "en-US";
    var sg = diff > 0 ? "+" : diff < 0 ? "−" : "", pctTxt = numFormat(loc, 2).format(Math.abs(pct));
    var line1 = sg + fmt(Math.abs(diff)) + "  (" + sg + (lang() === "tr" ? "%" + pctTxt : pctTxt + "%") + ")";
    var line2 = (bars != null ? bars + " " + w().bars + " · " : "") + duration(Math.abs(d.b.t - d.a.t));
    ctx.font = "600 12px Inter, system-ui, sans-serif";
    var tw = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 16, th = 38;
    var lx = Math.max(2, mx - tw / 2), ly = b.y > a.y ? b.y + 8 : b.y - th - 8;
    ctx.fillStyle = "rgba(" + col + ",0.92)"; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(lx, ly, tw, th, 6); else ctx.rect(lx, ly, tw, th); ctx.fill();
    ctx.fillStyle = "#0e131a"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(line1, lx + tw / 2, ly + 12); ctx.font = "500 11px Inter, system-ui, sans-serif"; ctx.fillText(line2, lx + tw / 2, ly + 27);
  }
  function paint(ctx, d, width, sel) {
    if (d.type === "measure") { paintMeasure(ctx, d); return; }
    if (d.type === "vp") { paintProfile(ctx, d, width, sel); return; }
    var a = toXY(d.a), b = d.b ? toXY(d.b) : null;
    if (!a || (d.b && !b)) return;
    ctx.strokeStyle = d.color; ctx.fillStyle = d.color; ctx.lineWidth = sel ? 2.5 : 2; ctx.setLineDash([]);
    if (d.type === "trend" || d.type === "arrow") {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (d.type === "arrow") {
        var ang = Math.atan2(b.y - a.y, b.x - a.x), len = 12;
        ctx.beginPath(); ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - len * Math.cos(ang - 0.45), b.y - len * Math.sin(ang - 0.45));
        ctx.lineTo(b.x - len * Math.cos(ang + 0.45), b.y - len * Math.sin(ang + 0.45));
        ctx.closePath(); ctx.fill();
      }
    } else if (d.type === "hline") {
      ctx.beginPath(); ctx.moveTo(0, a.y); ctx.lineTo(width, a.y); ctx.stroke();
      ctx.font = "600 11px Inter, system-ui, sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(fmt(d.a.p), width - 6, a.y - 3);
    } else if (d.type === "rect") {
      var x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), rw = Math.abs(b.x - a.x), rh = Math.abs(b.y - a.y);
      ctx.fillStyle = rgba(d.color, 0.14); ctx.fillRect(x, y, rw, rh); ctx.strokeRect(x, y, rw, rh);
    } else if (d.type === "text") {
      ctx.font = "600 14px Inter, system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      var tw = ctx.measureText(d.text || "").width;
      ctx.globalAlpha = 0.85; ctx.fillStyle = cssVar("--panel", "#23201b"); ctx.fillRect(a.x - 4, a.y - 11, tw + 8, 22); ctx.globalAlpha = 1;
      if (sel) { ctx.strokeStyle = d.color; ctx.lineWidth = 1; ctx.strokeRect(a.x - 4, a.y - 11, tw + 8, 22); }
      ctx.fillStyle = d.color; ctx.fillText(d.text || "", a.x, a.y + 1);
      d._w = tw;
    }
    if (sel && d.type !== "text") handles(d).forEach(function (h) {
      ctx.fillStyle = cssVar("--panel", "#23201b"); ctx.strokeStyle = d.color; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(h.x, h.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
  }
  function handles(d) {
    if (d.type === "vp") return profileHandles(d);
    var a = toXY(d.a), b = d.b ? toXY(d.b) : null;
    if (!a) return [];
    if (d.type === "hline") return [{ x: Math.max(30, Math.min(a.x, host.chart.timeScale().width() - 30)), y: a.y, which: "a" }];
    if (d.type === "rect" && b) return [{ x: a.x, y: a.y, which: "a" }, { x: b.x, y: b.y, which: "b" }, { x: a.x, y: b.y, which: "ab" }, { x: b.x, y: a.y, which: "ba" }];
    return b ? [{ x: a.x, y: a.y, which: "a" }, { x: b.x, y: b.y, which: "b" }] : [];
  }
  function Primitive() { this.requestUpdate = null; }
  Primitive.prototype.attached = function (p) { this.requestUpdate = p.requestUpdate; };
  Primitive.prototype.detached = function () { this.requestUpdate = null; };
  Primitive.prototype.updateAllViews = function () {};
  Primitive.prototype.paneViews = function () {
    return [{
      zOrder: function () { return "top"; },
      renderer: function () {
        return { draw: function (target) {
          if (!host || !host.alive()) return;
          syncKey();
          if (hidden) { placeFloat(0); return; }
          target.useMediaCoordinateSpace(function (scope) {
            var ctx = scope.context, width = scope.mediaSize.width;
            ctx.save();
            list.forEach(function (d) { paint(ctx, d, width, d === selected || d === hover); });
            if (measured) paintMeasure(ctx, measured);
            if (pending) paint(ctx, pending, width, true);
            ctx.restore();
            placeFloat(width);
          });
        } };
      }
    }];
  };
  function redraw() { if (prim && prim.requestUpdate) prim.requestUpdate(); }

  // ---- fixed range volume profile (README "Chart drawing tools") ----
  // A "vp" drawing keeps two points like a box, but only their times count: the range runs from the candle under A
  // to the candle under B. Its volume per price comes from smaller Binance candles of that range (1m for short ranges,
  // up to 1w for long ones, at most PROFILE_PAGES requests of 1000), fetched in this browser and kept in memory; each
  // candle's dollar volume (quote volume) is spread evenly over its low–high span, and its taker buy share splits every
  // row into buy and sell. If Binance cannot be reached, the chart's own candles are used (no buy/sell split; marked
  // "approx."). Nothing is stored except the two points.
  var PROFILE_ROWS = 40, PROFILE_PAGES = 3, PROFILE_REST = "https://data-api.binance.vision/api/v3/klines";
  var INTERVALS = [["1m", 60], ["3m", 180], ["5m", 300], ["15m", 900], ["30m", 1800], ["1h", 3600], ["2h", 7200], ["4h", 14400],
    ["6h", 21600], ["12h", 43200], ["1d", 86400], ["1w", 604800]];
  var profileCache = {};
  // The range in candle open times: [start, end) from the chart candle under the earlier point to the end of the
  // candle under the later one (logical indices are rounded, so a point between candles takes the nearer one).
  function profileRange(d) {
    var T = host.times(), n = T.length, step = host.step();
    if (!n) return null;
    var la = timeToLogical(Math.min(d.a.t, d.b.t)), lb = timeToLogical(Math.max(d.a.t, d.b.t));
    if (la == null || lb == null) return null;
    var i0 = Math.round(la), i1 = Math.round(lb);
    if (i1 < 0 || i0 > n - 1) return { i0: i0, i1: i1, empty: true };
    i0 = Math.max(0, i0); i1 = Math.min(n - 1, i1);
    return { i0: i0, i1: i1, start: T[i0], end: T[i1] + step };
  }
  function pickInterval(span) {
    for (var i = 0; i < INTERVALS.length; i++) if (span / INTERVALS[i][1] <= PROFILE_PAGES * 1000) return INTERVALS[i];
    return INTERVALS[INTERVALS.length - 1];
  }
  // Candles of the range as [low, high, dollar volume, taker buy dollar volume or null].
  function fetchCandles(pair, iv, start, end) {
    var out = [], pages = 0;
    function next(from) {
      pages++;
      var url = PROFILE_REST + "?symbol=" + pair + "&interval=" + iv[0] + "&startTime=" + from * 1000 + "&endTime=" + (end * 1000 - 1) + "&limit=1000";
      return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (k) {
        if (!Array.isArray(k)) throw new Error("bad answer");
        k.forEach(function (c) { var t = c[0] / 1000; if (t >= start && t < end) out.push([+c[3], +c[2], +c[7], +c[10]]); });
        if (k.length === 1000 && pages < PROFILE_PAGES) return next(k[k.length - 1][0] / 1000 + iv[1]);
        return out;
      });
    }
    return next(start);
  }
  // The chart's own candles of the range (when Binance cannot be reached): dollar volume = coin volume × close.
  // Candle list indices match host.times() (the forming candle, if any, comes after them).
  function chartCandles(range) {
    var rows = host.rows ? host.rows() : [], out = [];
    // Files that carry the dollar (quote) volume as field 9 (the tokenized stocks' USDC volume) give it exactly.
    for (var j = range.i0; j <= Math.min(range.i1, rows.length - 1); j++) { var r = rows[j]; out.push([r[3], r[2], r[9] != null ? +r[9] : r[5] * r[4], null]); }
    return out;
  }
  function binProfile(cs, approx) {
    if (!cs.length) return null;
    var lo = Infinity, hi = -Infinity;
    cs.forEach(function (c) { if (c[0] < lo) lo = c[0]; if (c[1] > hi) hi = c[1]; });
    var n = hi > lo ? PROFILE_ROWS : 1, size = hi > lo ? (hi - lo) / n : 1, vol = [], buy = [], total = 0, buyTotal = 0, split = cs.every(function (c) { return c[3] != null; });
    for (var i = 0; i < n; i++) { vol.push(0); buy.push(0); }
    cs.forEach(function (c) {
      var v = c[2], b = c[3] || 0; if (!(v > 0)) return;
      total += v; buyTotal += b;
      var r0 = Math.min(n - 1, Math.floor((c[0] - lo) / size)), r1 = Math.min(n - 1, Math.floor((c[1] - lo) / size));
      if (c[1] <= c[0] || r0 === r1) { vol[r0] += v; buy[r0] += b; return; }
      for (var r = r0; r <= r1; r++) {
        var a = Math.max(c[0], lo + r * size), z = Math.min(c[1], lo + (r + 1) * size), f = Math.max(0, z - a) / (c[1] - c[0]);
        vol[r] += v * f; buy[r] += b * f;
      }
    });
    if (!(total > 0)) return null;
    var poc = 0; for (i = 1; i < n; i++) if (vol[i] > vol[poc]) poc = i;
    // Value area: from the busiest row outwards, the larger neighbour first, until 70% of the volume.
    var vaLo = poc, vaHi = poc, inVa = vol[poc];
    while (inVa < total * 0.7 && (vaLo > 0 || vaHi < n - 1)) {
      var down = vaLo > 0 ? vol[vaLo - 1] : -1, up = vaHi < n - 1 ? vol[vaHi + 1] : -1;
      if (up >= down) { vaHi++; inVa += vol[vaHi]; } else { vaLo--; inVa += vol[vaLo]; }
    }
    return { lo: lo, size: size, n: n, vol: vol, buy: split ? buy : null, total: total, buyShare: split ? buyTotal / total : null,
      poc: poc, vaLo: vaLo, vaHi: vaHi, approx: !!approx };
  }
  // The profile of a drawing: from memory, or starts loading it (not while the drawing is being dragged).
  function profileOf(d, range) {
    var pair = host.pair ? host.pair() : null; if (!pair) return { state: "fail" };
    var iv = pickInterval(range.end - range.start), k = pair + "|" + iv[0] + "|" + range.start + "|" + range.end, c = profileCache[k];
    // A range that reaches the forming candle is refreshed after a minute.
    var live = range.end * 1000 > Date.now() - iv[1] * 1000;
    if (c && (c.state === "loading" || !live || Date.now() - c.at < 60000)) return c.prof ? c : (c.stale || c);
    if (drag && drag.d === d) return c || { state: "loading" };
    var keep = c && c.prof ? c : null;
    c = profileCache[k] = { state: "loading", at: Date.now(), stale: keep };
    var approx = false, onchain = /^[A-Z]{1,6}CUSDC$/.test(pair);
    // Tokenized stocks (README "Tokenized stocks") are not on Binance: their own candles, with the real USDC volume.
    (onchain ? Promise.resolve([]) : fetchCandles(pair, iv, range.start, range.end))
      .then(function (cs) { return cs; }, function () { return []; })
      .then(function (cs) {
        if (!cs.length) { var rs = host.rows ? host.rows() : []; approx = !(onchain && rs.length && rs[rs.length - 1][9] != null); cs = chartCandles(range); }
        var prof = binProfile(cs, approx);
        profileCache[k] = { state: prof ? "ok" : "fail", at: Date.now(), prof: prof }; redraw();
      });
    return keep || c;
  }
  function compactUsd(v) {
    var tr = lang() === "tr", units = tr ? [[1e9, " Mr"], [1e6, " Mn"], [1e3, " B"]] : [[1e9, "B"], [1e6, "M"], [1e3, "K"]];
    for (var i = 0; i < units.length; i++) if (v >= units[i][0]) { var s = numFormat(tr ? "tr-TR" : "en-US", v / units[i][0] >= 100 ? 0 : 1).format(v / units[i][0]) + units[i][1]; return tr ? s + " $" : "$" + s; }
    return tr ? numFormat("tr-TR", 0).format(v) + " $" : "$" + numFormat("en-US", 0).format(v);
  }
  // Screen box of a profile: range edges x0–x1, bars up to x2, rows from yTop to yBot (null when off the data).
  function profileBox(d) {
    var range = profileRange(d); if (!range || range.empty) return null;
    // Candle edges: the centre of the first and last candle, half a candle out (logicalToCoordinate takes whole
    // indices only; a half index came back as 0).
    var ts = host.chart.timeScale(), c0 = ts.logicalToCoordinate(range.i0), c1 = ts.logicalToCoordinate(range.i1);
    if (c0 == null || c1 == null) return null;
    var half = (ts.options().barSpacing || 6) / 2, x0 = c0 - half, x1 = c1 + half;
    var c = d === pending ? null : profileOf(d, range), prof = c && c.prof;
    var maxW = Math.max(70, Math.min(x1 - x0, 360)), yTop, yBot;
    if (prof) { yTop = host.series.priceToCoordinate(prof.lo + prof.n * prof.size); yBot = host.series.priceToCoordinate(prof.lo); }
    else {
      var rows = host.rows ? host.rows() : [], lo = Infinity, hi = -Infinity;
      for (var j = range.i0; j <= Math.min(range.i1, rows.length - 1); j++) { if (rows[j][3] < lo) lo = rows[j][3]; if (rows[j][2] > hi) hi = rows[j][2]; }
      if (hi < lo) return null;
      yTop = host.series.priceToCoordinate(hi); yBot = host.series.priceToCoordinate(lo);
    }
    if (yTop == null || yBot == null) return null;
    return { x0: x0, x1: x1, x2: Math.max(x1, x0 + maxW), maxW: maxW, yTop: Math.min(yTop, yBot), yBot: Math.max(yTop, yBot), entry: c, prof: prof };
  }
  function profileHandles(d) {
    var box = profileBox(d); if (!box) return [];
    var aLeft = d.a.t <= d.b.t;
    return [{ x: aLeft ? box.x0 : box.x1, y: aLeft ? box.yTop : box.yBot, which: "a" }, { x: aLeft ? box.x1 : box.x0, y: aLeft ? box.yBot : box.yTop, which: "b" }];
  }
  function paintProfile(ctx, d, width, sel) {
    var box = profileBox(d); if (!box) return;
    var x0 = box.x0, x1 = box.x1, prof = box.prof, t = w();
    ctx.fillStyle = rgba(d.color, sel ? 0.1 : 0.06); ctx.fillRect(x0, box.yTop, x1 - x0, box.yBot - box.yTop);
    ctx.font = "600 11px Inter, system-ui, sans-serif"; ctx.textBaseline = "top"; ctx.textAlign = "left";
    if (!prof) {
      var st = box.entry && box.entry.state;
      if (d !== pending) { ctx.fillStyle = cssVar("--muted", "#a39a8b"); ctx.fillText(st === "fail" ? t.vpFail : t.vpLoading, x0 + 4, box.yBot + 20 <= host.chart.panes()[0].getHeight() ? box.yBot + 4 : box.yTop - 18); }
    } else {
      var max = 0, i; for (i = 0; i < prof.n; i++) if (prof.vol[i] > max) max = prof.vol[i];
      for (i = 0; i < prof.n; i++) {
        var v = prof.vol[i]; if (!(v > 0)) continue;
        var yA = host.series.priceToCoordinate(prof.lo + (i + 1) * prof.size), yB = host.series.priceToCoordinate(prof.lo + i * prof.size);
        if (yA == null || yB == null) continue;
        var top = Math.min(yA, yB), h = Math.max(1, Math.abs(yB - yA) - 1), len = v / max * box.maxW, inVa = i >= prof.vaLo && i <= prof.vaHi, al = inVa ? 0.62 : 0.28;
        if (prof.buy) {
          var bl = len * Math.min(1, prof.buy[i] / v);
          ctx.fillStyle = "rgba(111,176,138," + al + ")"; ctx.fillRect(x0, top, bl, h);
          ctx.fillStyle = "rgba(224,120,106," + al + ")"; ctx.fillRect(x0 + bl, top, len - bl, h);
        } else { ctx.fillStyle = rgba(d.color, al); ctx.fillRect(x0, top, len, h); }
      }
      // Busiest price (POC), carried to the right edge with its price; value area edges as dotted lines over the range.
      var pocP = prof.lo + (prof.poc + 0.5) * prof.size, py = host.series.priceToCoordinate(pocP);
      if (py != null) {
        ctx.strokeStyle = d.color; ctx.lineWidth = sel ? 2 : 1.5; ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(width, py); ctx.stroke();
        ctx.fillStyle = d.color; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText("POC " + fmt(pocP), width - 6, py - 3);
      }
      ctx.setLineDash([2, 3]); ctx.lineWidth = 1; ctx.strokeStyle = rgba(d.color, 0.8);
      [prof.lo + (prof.vaHi + 1) * prof.size, prof.lo + prof.vaLo * prof.size].forEach(function (p) {
        var y = host.series.priceToCoordinate(p); if (y != null) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(box.x2, y); ctx.stroke(); }
      });
      ctx.setLineDash([]);
      var label = t.vpTotal + " " + compactUsd(prof.total) + (prof.buyShare != null ? " · " + t.vpBuy + " " + (lang() === "tr" ? "%" + Math.round(prof.buyShare * 100) : Math.round(prof.buyShare * 100) + "%") : "") + (prof.approx ? " · " + t.vpApprox : "");
      ctx.font = "600 11px Inter, system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
      // Under the profile, or above it when the price pane ends below.
      var lw = ctx.measureText(label).width, ly = box.yBot + 20 <= host.chart.panes()[0].getHeight() ? box.yBot + 3 : box.yTop - 20;
      var lx = Math.max(0, Math.min(x0, width - lw - 10));
      ctx.globalAlpha = 0.85; ctx.fillStyle = cssVar("--panel", "#23201b"); ctx.fillRect(lx, ly, lw + 8, 17); ctx.globalAlpha = 1;
      ctx.fillStyle = cssVar("--fg", "#ece6da"); ctx.fillText(label, lx + 4, ly + 3);
    }
    if (sel) profileHandles(d).forEach(function (hd) {
      ctx.fillStyle = cssVar("--panel", "#23201b"); ctx.strokeStyle = d.color; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(hd.x, hd.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
  }

  // ---- hit testing (pixels) ----
  function segDist(p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function hits(d, p) {
    if (d.type === "vp") { var box = profileBox(d); return !!box && p.x >= box.x0 - 5 && p.x <= box.x2 + 5 && p.y >= box.yTop - 5 && p.y <= box.yBot + 5; }
    var a = toXY(d.a), b = d.b ? toXY(d.b) : null;
    if (!a) return false;
    if (d.type === "hline") return Math.abs(p.y - a.y) <= 6;
    if (d.type === "text") return p.x >= a.x - 4 && p.x <= a.x + (d._w || 40) + 4 && Math.abs(p.y - a.y) <= 11;
    if (!b) return false;
    if (d.type === "rect") {
      var x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
      return p.x >= x0 - 5 && p.x <= x1 + 5 && p.y >= y0 - 5 && p.y <= y1 + 5;
    }
    return segDist(p, a, b) <= 6;
  }
  function pick(p) { for (var i = list.length - 1; i >= 0; i--) if (hits(list[i], p)) return list[i]; return null; }
  function pickHandle(p) {
    if (!selected) return null;
    var hs = handles(selected);
    for (var i = 0; i < hs.length; i++) if (Math.hypot(hs[i].x - p.x, hs[i].y - p.y) <= 7) return hs[i].which;
    return null;
  }

  // ---- pointer ----
  function swallow(ev) { ev.preventDefault(); ev.stopPropagation(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation(); }
  function onDown(ev) {
    if (!host || ev.button !== 0 || hidden) return;
    if (ev.target.closest && ev.target.closest(".cd-bar, .cd-input, .cd-float")) return;
    var p = local(ev); if (!p) return;
    syncKey();
    if (measured) { measured = null; redraw(); }
    if (tool === "select") {
      var which = pickHandle(p), d = which ? selected : pick(p);
      if (!d) { if (selected) { selected = null; redraw(); } return; } // empty space: the chart pans as usual
      swallow(ev); selected = d; remember();
      drag = { d: d, which: which, start: fromXY(p.x, p.y), a: { t: d.a.t, p: d.a.p }, b: d.b ? { t: d.b.t, p: d.b.p } : null, moved: false };
      redraw(); return;
    }
    swallow(ev);
    var pt = fromXY(p.x, p.y); if (!pt) return;
    if (tool === "erase") { var hit = pick(p); if (hit) { remember(); list.splice(list.indexOf(hit), 1); if (selected === hit) selected = null; changed(); } return; }
    if (tool === "hline") { remember(); var h = { type: "hline", a: pt, color: color }; list.push(h); selected = h; setTool("select"); changed(); return; }
    if (tool === "text") { openInput(p, pt, null); return; }
    // Two-point shapes: drag, or click and click again.
    if (pending) { pending.b = pt; finish(); return; }
    pending = { type: tool, a: pt, b: { t: pt.t, p: pt.p }, color: color, _x: p.x, _y: p.y };
    redraw();
  }
  function onMove(ev) {
    if (!host) return;
    if (drag) {
      swallow(ev);
      var p = local(ev) || clampLocal(ev), now = p && fromXY(p.x, p.y); if (!now || !drag.start) return;
      var dt = now.t - drag.start.t, dp = now.p - drag.start.p, d = drag.d; drag.moved = true;
      if (!drag.which) { d.a = { t: drag.a.t + dt, p: drag.a.p + dp }; if (d.b) d.b = { t: drag.b.t + dt, p: drag.b.p + dp }; }
      else if (drag.which === "a") d.a = d.type === "hline" ? { t: d.a.t, p: now.p } : now;
      else if (drag.which === "b") d.b = now;
      else if (drag.which === "ab") { d.a = { t: now.t, p: d.a.p }; d.b = { t: d.b.t, p: now.p }; }
      else if (drag.which === "ba") { d.b = { t: now.t, p: d.b.p }; d.a = { t: d.a.t, p: now.p }; }
      redraw(); return;
    }
    var q = local(ev);
    if (pending) { if (q) { var pt = fromXY(q.x, q.y); if (pt) { pending.b = pt; redraw(); } } return; }
    // Hover feedback in select and eraser modes.
    var over = q && (tool === "select" || tool === "erase") && !hidden ? (pickHandle(q) ? selected : pick(q)) : null;
    if (over !== hover) { hover = over; redraw(); }
    host.container.style.cursor = tool !== "select" ? (tool === "erase" && over ? "pointer" : "crosshair") : over ? (pickHandle(q) ? "grab" : "move") : "";
  }
  function clampLocal(ev) {
    var r = host.container.getBoundingClientRect();
    return { x: Math.max(0, Math.min(ev.clientX - r.left, host.chart.timeScale().width())), y: Math.max(0, Math.min(ev.clientY - r.top, host.chart.panes()[0].getHeight())) };
  }
  function onUp(ev) {
    if (!host) return;
    if (drag) { swallow(ev); if (!drag.moved) undoStack.pop(); drag = null; changed(); return; }
    if (pending) {
      var p = local(ev);
      // A drag of a few pixels or more ends the shape; a plain click waits for the second click.
      if (p && Math.hypot(p.x - pending._x, p.y - pending._y) > 4) { var pt = fromXY(p.x, p.y); if (pt) pending.b = pt; finish(); }
    }
  }
  function finish() {
    var d = pending; pending = null; delete d._x; delete d._y;
    var a = toXY(d.a), b = toXY(d.b);
    if (a && b && (d.type === "vp" ? Math.abs(a.x - b.x) : Math.hypot(a.x - b.x, a.y - b.y)) < 3) { redraw(); return; } // nothing drawn
    // A measurement stays on screen until the next press or Escape; it is not a drawing and is not stored.
    if (d.type === "measure") { measured = d; setTool("select"); redraw(); return; }
    remember(); list.push(d); selected = d; setTool("select"); changed();
  }
  function onDbl(ev) {
    if (!host || tool !== "select") return;
    var p = local(ev); if (!p) return;
    var d = pick(p); if (!d || d.type !== "text") return;
    swallow(ev); openInput(toXY(d.a), d.a, d);
  }
  function onKey(ev) {
    if (!host || (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName))) return;
    if (ev.key === "Escape" && (pending || selected || measured || tool !== "select")) { pending = null; selected = null; measured = null; setTool("select"); redraw(); return; }
    if ((ev.key === "Delete" || ev.key === "Backspace") && selected) { ev.preventDefault(); remember(); list.splice(list.indexOf(selected), 1); selected = null; changed(); return; }
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && (ev.key === "z" || ev.key === "Z") && undoStack.length && overChart) { ev.preventDefault(); undo(); }
  }
  var overChart = false;
  function onEnter() { overChart = true; }
  function onLeave() { overChart = false; if (hover) { hover = null; redraw(); } }

  // ---- text input ----
  function openInput(p, pt, editing) {
    closeInput(false);
    input = document.createElement("input");
    input.className = "cd-input"; input.type = "text"; input.maxLength = 80; input.placeholder = w().textPh;
    input.value = editing ? editing.text : "";
    input.style.cssText = "position:absolute;z-index:8;left:" + Math.max(0, p.x - 4) + "px;top:" + (p.y - 13) + "px;width:200px;padding:3px 6px;" +
      "border:1px solid " + (editing ? editing.color : color) + ";border-radius:5px;background:var(--panel);color:var(--fg);font:600 14px Inter,system-ui,sans-serif;outline:none";
    host.container.appendChild(input);
    input._pt = pt; input._edit = editing;
    input.addEventListener("keydown", function (ev) {
      ev.stopPropagation();
      if (ev.key === "Enter") closeInput(true); else if (ev.key === "Escape") closeInput(false);
    });
    input.addEventListener("blur", function () { closeInput(true); });
    setTimeout(function () { if (input) input.focus(); }, 0);
  }
  function closeInput(commit) {
    if (!input) return;
    var el = input, text = el.value.trim(); input = null;
    if (commit) {
      remember();
      if (el._edit) { if (text) el._edit.text = text; else { list.splice(list.indexOf(el._edit), 1); selected = null; } }
      else if (text) { var d = { type: "text", a: el._pt, text: text, color: color }; list.push(d); selected = d; }
      else undoStack.pop();
      setTool("select"); changed();
    }
    el.remove();
  }

  // ---- the selected drawing's own bar: colours and delete, next to its top-right corner ----
  function deleteSelected() { if (!selected) return; remember(); list.splice(list.indexOf(selected), 1); selected = null; changed(); }
  function buildFloat() {
    float = document.createElement("div"); float.className = "cd-float"; float.hidden = true;
    COLORS.forEach(function (c) {
      var s = document.createElement("button"); s.type = "button"; s.className = "cd-sw"; s.style.background = c; s.title = c; s.dataset.color = c;
      s.addEventListener("click", function () { if (!selected) return; remember(); selected.color = c; color = c; changed(); sync(); });
      float.appendChild(s);
    });
    var del = btn("clear", w().del, deleteSelected); del.dataset.cd = "del"; float.appendChild(del);
    ["mousedown", "pointerdown", "dblclick", "wheel"].forEach(function (t) { float.addEventListener(t, function (ev) { ev.stopPropagation(); }); });
    host.container.appendChild(float);
  }
  // Called after every paint: shows the bar beside the selected drawing (not while it is dragged), kept on the pane.
  function placeFloat(width) {
    if (!float) return;
    var d = selected, show = !!d && !drag && !hidden && list.indexOf(d) > -1, xs = [], ys = [];
    if (show) {
      if (d.type === "text") { var a = toXY(d.a); if (a) { xs.push(a.x + (d._w || 40) + 4); ys.push(a.y - 11); } }
      else if (d.type === "vp") { var bx = profileBox(d); if (bx) { xs.push(bx.x2); ys.push(bx.yTop); } }
      else handles(d).forEach(function (h) { xs.push(h.x); ys.push(h.y); });
      show = xs.length > 0;
    }
    if (!show) { if (!float.hidden) float.hidden = true; return; }
    var paneH = host.chart.panes()[0].getHeight(), fw = float.offsetWidth || 150;
    var x = Math.max(4, Math.min(Math.max.apply(null, xs) + 10, width - fw - 4)), y = Math.max(4, Math.min(Math.min.apply(null, ys) - 38, paneH - 34));
    float.style.left = x + "px"; float.style.top = y + "px";
    float.querySelectorAll(".cd-sw").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.color === d.color)); });
    var del = float.querySelector('[data-cd="del"]'); del.title = w().del; del.setAttribute("aria-label", w().del);
    if (float.hidden) float.hidden = false;
  }

  // ---- toolbar ----
  var TOOLS = ["select", "measure", "trend", "hline", "rect", "arrow", "text", "vp", "erase"];
  function btn(name, title, onClick) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "cd-btn"; b.dataset.cd = name; b.title = title; b.setAttribute("aria-label", title);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
    b.addEventListener("click", onClick);
    return b;
  }
  function buildBar() {
    bar = document.createElement("div");
    bar.className = "cd-bar"; bar.setAttribute("role", "toolbar");
    // A grip on top moves the toolbar anywhere on the chart (user 2026-12-15); not saved: it opens at the edge again.
    var grip = document.createElement("div"); grip.className = "cd-grip"; grip.title = w().move; grip.setAttribute("aria-hidden", "true");
    grip.innerHTML = "<i></i><i></i><i></i><i></i><i></i><i></i>"; bar.appendChild(grip);
    grip.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) return;
      ev.preventDefault(); ev.stopPropagation();
      var box = host.container, x0 = ev.clientX, y0 = ev.clientY, l0 = bar.offsetLeft, t0 = bar.offsetTop;
      try { grip.setPointerCapture(ev.pointerId); } catch (e) {}
      function move(e) {
        var l = Math.max(0, Math.min(l0 + e.clientX - x0, box.clientWidth - bar.offsetWidth));
        var t = Math.max(0, Math.min(t0 + e.clientY - y0, box.clientHeight - bar.offsetHeight));
        bar.style.left = l + "px"; bar.style.top = t + "px";
        pal.classList.toggle("cd-pal-left", l > box.clientWidth / 2);
      }
      function up() { grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up); }
      grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
    });
    TOOLS.forEach(function (t) { bar.appendChild(btn(t, w()[t], function () { setTool(tool === t && t !== "select" ? "select" : t); })); });
    var sep = document.createElement("i"); sep.className = "cd-sep"; bar.appendChild(sep);
    var cb = btn("color", w().color, function () { pal.style.top = cb.offsetTop + "px"; pal.hidden = !pal.hidden; });
    cb.innerHTML = '<span class="cd-dot"></span>'; bar.appendChild(cb);
    var pal = document.createElement("div"); pal.className = "cd-pal"; pal.hidden = true;
    COLORS.forEach(function (c) {
      var s = document.createElement("button"); s.type = "button"; s.style.background = c; s.title = c;
      s.addEventListener("click", function () {
        color = c; pal.hidden = true;
        if (selected) { remember(); selected.color = c; changed(); }
        sync();
      });
      pal.appendChild(s);
    });
    bar.appendChild(pal);
    bar.appendChild(btn("hide", w().hide, function () { hidden = !hidden; pending = null; selected = null; closeInput(false); sync(); redraw(); }));
    bar.appendChild(btn("undo", w().undo, undo));
    bar.appendChild(btn("clear", w().clear, function () {
      if (!list.length || !window.confirm(w().clearAsk)) return;
      remember(); list = []; selected = null; changed();
    }));
    if (onShare) bar.appendChild(btn("share", w().share, function () { onShare(key, JSON.parse(plain(list))); }));
    ["mousedown", "pointerdown", "dblclick", "wheel"].forEach(function (t) { bar.addEventListener(t, function (ev) { ev.stopPropagation(); }); });
    host.container.appendChild(bar);
    buildFloat();
    sync();
  }
  // Phones and tablets (read only, user 2026-12-15): a single show / hide button, there only while the chart has
  // drawings; the choice is kept in this browser ("mlm-draw-hidden").
  function buildReadOnlyBar() {
    bar = document.createElement("div");
    bar.className = "cd-bar cd-ro";
    bar.appendChild(btn("hide", w().hide, function () {
      hidden = !hidden;
      if (!shared) try { if (hidden) localStorage.setItem("mlm-draw-hidden", "1"); else localStorage.removeItem("mlm-draw-hidden"); } catch (e) {}
      sync(); redraw();
    }));
    ["mousedown", "pointerdown", "touchstart", "dblclick", "wheel"].forEach(function (t) { bar.addEventListener(t, function (ev) { ev.stopPropagation(); }); });
    host.container.appendChild(bar);
    // Under the chart's legend, which wraps to two or three lines on a phone.
    var legend = host.container.querySelector(".lc-legend");
    function place() { if (bar && legend) bar.style.top = (legend.offsetTop + legend.offsetHeight + 6) + "px"; }
    place();
    if (legend && window.ResizeObserver) { roWatch = new ResizeObserver(place); roWatch.observe(legend); }
    sync();
  }
  var roWatch = null;
  function sync() {
    if (!bar) return;
    if (readOnly) bar.hidden = !list.length;
    var t = w();
    bar.querySelectorAll(".cd-btn").forEach(function (b) {
      var n = b.dataset.cd, title = n === "hide" ? (hidden ? t.show : t.hide) : t[n];
      b.title = title; b.setAttribute("aria-label", title);
      if (TOOLS.indexOf(n) > -1) b.setAttribute("aria-pressed", String(n === tool));
      if (n === "hide") b.setAttribute("aria-pressed", String(hidden));
      if (n === "share") b.disabled = !list.length;
      if (TOOLS.indexOf(n) > -1 && n !== "select") b.disabled = hidden;
    });
    var dot = bar.querySelector(".cd-dot"); if (dot) dot.style.background = color;
  }
  function setTool(t) {
    tool = t; pending = null; if (t !== "select") selected = null;
    if (host) host.container.style.cursor = t === "select" ? "" : "crosshair";
    sync(); redraw();
  }
  function undo() { if (!undoStack.length) return; list = JSON.parse(undoStack.pop()); selected = null; pending = null; changed(); }

  // ---- attach / detach ----
  var CSS = ".cd-bar{position:absolute;left:6px;top:30px;z-index:7;display:flex;flex-direction:column;gap:2px;padding:4px;border:1px solid var(--line);border-radius:9px;background:color-mix(in srgb,var(--panel) 94%,transparent)}" +
    ".cd-btn{display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:6px;background:none;color:var(--muted);cursor:pointer}" +
    ".cd-btn:focus:not(:focus-visible){outline:none}.cd-btn:hover:not(:disabled){background:var(--panel-2);color:var(--fg)}.cd-btn[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)}.cd-btn:disabled{opacity:.35;cursor:default}" +
    ".cd-btn svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    ".cd-dot{width:14px;height:14px;border-radius:50%;border:1px solid color-mix(in srgb,var(--fg) 35%,transparent)}.cd-sep{height:1px;margin:3px 2px;background:var(--line)}" +
    ".cd-grip{display:grid;grid-template-columns:repeat(3,3px);gap:3px;justify-content:center;align-content:center;height:16px;margin-bottom:2px;border-bottom:1px solid var(--line);cursor:grab;touch-action:none;border-radius:4px 4px 0 0}.cd-grip:hover{background:var(--panel-2)}.cd-grip:active{cursor:grabbing}" +
    ".cd-grip i{width:3px;height:3px;border-radius:50%;background:var(--fg);opacity:.5}.cd-grip:hover i{opacity:.85}.cd-pal.cd-pal-left{left:auto;right:40px}" +
    ".cd-bar.cd-ro{top:34px;padding:2px}.cd-bar[hidden]{display:none}.cd-ro .cd-btn{width:32px;height:32px}" +
    ".cd-pal{position:absolute;left:40px;top:0;display:flex;gap:6px;padding:6px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}.cd-pal[hidden]{display:none}" +
    ".cd-pal button{width:18px;height:18px;padding:0;border:1px solid color-mix(in srgb,var(--fg) 30%,transparent);border-radius:50%;cursor:pointer}" +
    ".cd-float{position:absolute;z-index:7;display:flex;align-items:center;gap:5px;padding:4px 5px 4px 7px;border:1px solid var(--line);border-radius:9px;background:color-mix(in srgb,var(--panel) 96%,transparent)}.cd-float[hidden]{display:none}" +
    ".cd-sw{width:15px;height:15px;padding:0;border:1px solid color-mix(in srgb,var(--fg) 30%,transparent);border-radius:50%;cursor:pointer}.cd-sw[aria-pressed=true]{box-shadow:0 0 0 2px var(--panel),0 0 0 3px var(--fg)}" +
    ".cd-float .cd-btn{width:26px;height:26px;margin-left:2px}.cd-float .cd-btn:hover{color:var(--down)}";
  function css() { if (document.getElementById("cd-css")) return; var s = document.createElement("style"); s.id = "cd-css"; s.textContent = CSS; document.head.appendChild(s); }
  var EVENTS = [["mousedown", onDown], ["pointerdown", function (ev) { if (ev.pointerType === "mouse") onDownGuard(ev); }], ["dblclick", onDbl], ["mouseenter", onEnter], ["mouseleave", onLeave]];
  // pointerdown comes before mousedown: stop it too when a drawing takes the press, so the chart does not start a pan.
  function onDownGuard(ev) {
    if (!host || ev.button !== 0 || hidden || (ev.target.closest && ev.target.closest(".cd-bar, .cd-input, .cd-float"))) return;
    var p = local(ev); if (!p) return;
    if (tool !== "select" || pickHandle(p) || pick(p)) { ev.stopPropagation(); }
  }
  // options.readOnly: the drawings are shown but there are no tools and no editing (phones and tablets).
  // options.shared: { key, list } of a shared analysis, shown read only on its chart instead of the member's own.
  // options.onShare(key, list): the toolbar gets a share button (README "Shared analyses").
  var readOnly = false, shared = null, onShare = null;
  function attach(h, options) {
    if (!h) return detach();
    var ro = !!(options && (options.readOnly || options.shared)), sh = (options && options.shared) || null;
    if (host && host.container === h.container && host.series === h.series && ro === readOnly && sh === shared) { syncKey(); redraw(); return; }
    detach(); css();
    host = h; readOnly = ro; shared = sh; onShare = (options && options.onShare) || null; key = null; syncKey(); tool = "select"; hidden = false;
    prim = new Primitive(); host.series.attachPrimitive(prim);
    if (readOnly) {
      try { hidden = !shared && localStorage.getItem("mlm-draw-hidden") === "1"; } catch (e) {}
      buildReadOnlyBar(); redraw(); return;
    }
    buildBar();
    EVENTS.forEach(function (e) { host.container.addEventListener(e[0], e[1], true); });
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("mouseup", onUp, true);
    document.addEventListener("keydown", onKey);
  }
  function detach() {
    if (!host) return;
    flush();
    closeInput(false);
    try { host.series.detachPrimitive(prim); } catch (e) {}
    EVENTS.forEach(function (e) { host.container.removeEventListener(e[0], e[1], true); });
    window.removeEventListener("mousemove", onMove, true);
    window.removeEventListener("mouseup", onUp, true);
    document.removeEventListener("keydown", onKey);
    if (bar) bar.remove();
    if (roWatch) { roWatch.disconnect(); roWatch = null; }
    if (float) float.remove();
    host.container.style.cursor = "";
    host = prim = bar = float = null; key = null; readOnly = false; shared = null; onShare = null; list = []; selected = pending = drag = hover = null;
  }
  // Desktop: a mouse or trackpad (fine pointer that can hover) and room for the toolbar.
  function desktop() { return window.matchMedia && matchMedia("(hover: hover) and (pointer: fine) and (min-width: 900px)").matches; }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () { if (document.hidden) flush(); });
  new MutationObserver(function () { sync(); redraw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  window.MLMDraw = { attach: attach, detach: detach, desktop: desktop, _state: function () { return { key: key, list: list, tool: tool, hidden: hidden, readOnly: readOnly, profiles: profileCache }; } };
})();
