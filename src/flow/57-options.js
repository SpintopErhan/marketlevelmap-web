  // ─── Options (trial; README "Live order flow", panel `opt`) ──────────────
  // BTC and ETH options from Deribit and Bybit (each that the browser can reach; summed), polled every minute:
  // open interest by strike (puts left, calls right), max pain, put/call ratios, ATM implied volatility, call and
  // put walls. One expiry or all of them; max pain and ATM IV need one expiry (with "all": the nearest one ≥ 7 days).
  var opt = { at: 0, rows: [], src: [], spot: 0, exp: "", gen: 0 }, MON = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
  function optParse(name) {
    var m = /^[A-Z]+-(\d{1,2})([A-Z]{3})(\d{2})-(\d+(?:d\d+)?)-([CP])/.exec(name); if (!m || MON[m[2]] == null) return null;
    return { exp: Date.UTC(2000 + +m[3], MON[m[2]], +m[1], 8), k: +m[4].replace("d", "."), call: m[5] === "C" };
  }
  function optLoad() {
    if (base !== "BTC" && base !== "ETH") return;
    var gen = ++opt.gen; opt.at = Date.now();
    function within(pr, ms) { return Promise.race([pr, new Promise(function (r) { setTimeout(function () { r(null); }, ms || 6000); })]); }
    // Deribit through our function first (Deribit is blocked on some networks, Turkey among them), then directly.
    function derRows(list) { return list.map(function (x) { var p = optParse(x[0]); return p && { exp: p.exp, k: p.k, call: p.call, oi: x[1], vol: x[2], iv: x[3] / 100, u: x[4], v: "deribit" }; }).filter(Boolean); }
    var der = within(fetch("/api/options?currency=" + base).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d && Array.isArray(d.rows) && d.rows.length ? derRows(d.rows) : null; }).catch(function () { return null; }), 6000).then(function (rows) {
      return rows || within(fetch("https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=" + base + "&kind=option", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        return d && Array.isArray(d.result) ? derRows(d.result.map(function (x) { return [x.instrument_name, +x.open_interest || 0, +x.volume || 0, +x.mark_iv || 0, +x.underlying_price || 0]; })) : null;
      }).catch(function () { return null; }));
    });
    var byb = within(fetch("https://api.bybit.com/v5/market/tickers?category=option&baseCoin=" + base, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var l = d && d.result && d.result.list; return Array.isArray(l) ? l.map(function (x) { var p = optParse(x.symbol); return p && { exp: p.exp, k: p.k, call: p.call, oi: +x.openInterest || 0, vol: +x.volume24h || 0, iv: +x.markIv || 0, u: +x.underlyingPrice || 0, v: "bybit" }; }).filter(Boolean) : null;
    }).catch(function () { return null; }));
    Promise.all([der, byb]).then(function (res) {
      if (gen !== opt.gen) return;
      var rows = [], src = []; res.forEach(function (r, i) { if (r && r.length) { rows = rows.concat(r); src.push(i ? "Bybit" : "Deribit"); } });
      var now = Date.now(); opt.rows = rows.filter(function (x) { return x.exp > now; }); opt.src = src;
      var us = opt.rows.filter(function (x) { return x.u > 0 && x.v === (src[0] || "").toLowerCase(); }); opt.spot = us.length ? us[0].u : 0;
      var exps = {}; opt.rows.forEach(function (x) { exps[x.exp] = (exps[x.exp] || 0) + x.oi; });
      var sel = $("fl-opt-exp"), keep = sel.value, keys = Object.keys(exps).map(Number).sort(function (a, b) { return a - b; });
      sel.textContent = ""; var o = document.createElement("option"); o.value = "all"; o.textContent = w().optAll; sel.appendChild(o);
      keys.forEach(function (k) { var e = document.createElement("option"); e.value = String(k); e.textContent = new Date(k).toLocaleDateString(lang() === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" }); sel.appendChild(e); });
      // Default: the expiry with the most open interest within 45 days.
      var def = keys.filter(function (k) { return k - now < 45 * 86400000; }).sort(function (a, b) { return exps[b] - exps[a]; })[0];
      sel.value = keep && (keep === "all" || exps[keep] != null) ? keep : def ? String(def) : "all";
      var sb = $("fl-opt-src"); if (sb) sb.textContent = src.join(" + ") || w().optSub;
      dirty = true; renderOpt();
    });
  }
  function renderOpt() {
    if (!shown("c-opt")) return;
    var t = w(), cv = sizeCanvas($("fl-opt")), g = cv.g, muted = cssVar("--muted"), up = cssVar("--up"), down = cssVar("--down"), fg = cssVar("--fg"), gold = cssVar("--cz");
    function msg(s) { g.fillStyle = muted; g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(s, cv.w / 2, cv.h / 2); }
    if (base !== "BTC" && base !== "ETH") { msg(t.optOnly); $("fl-opt-note").textContent = ""; return; }
    if (Date.now() - opt.at > 60000) optLoad();
    if (!opt.rows.length) { msg(opt.at && Date.now() - opt.at > 8000 ? t.optNone : t.waiting); return; }
    var now = Date.now(), selV = $("fl-opt-exp").value, one = selV && selV !== "all" ? +selV : 0;
    var near = one || opt.rows.map(function (x) { return x.exp; }).filter(function (e) { return e - now >= 7 * 86400000; }).sort(function (a, b) { return a - b; })[0];
    var rows = opt.rows.filter(function (x) { return !one || x.exp === one; }), S = lastPrice(null) || opt.spot;
    var callOi = 0, putOi = 0, callV = 0, putV = 0; rows.forEach(function (x) { if (x.call) { callOi += x.oi; callV += x.vol; } else { putOi += x.oi; putV += x.vol; } });
    // Max pain and ATM IV of one expiry.
    var ex = opt.rows.filter(function (x) { return x.exp === near; }), ks = {}; ex.forEach(function (x) { var r = ks[x.k] || (ks[x.k] = { c: 0, p: 0, civ: [], piv: [] }); if (x.call) { r.c += x.oi; if (x.iv > 0) r.civ.push(x.iv); } else { r.p += x.oi; if (x.iv > 0) r.piv.push(x.iv); } });
    var kl = Object.keys(ks).map(Number).sort(function (a, b) { return a - b; }), mp = 0, best = Infinity;
    kl.forEach(function (s) { var pain = 0; kl.forEach(function (k) { pain += ks[k].c * Math.max(0, s - k) + ks[k].p * Math.max(0, k - s); }); if (pain < best) { best = pain; mp = s; } });
    var atm = kl.slice().sort(function (a, b) { return Math.abs(a - S) - Math.abs(b - S); })[0], ivs = atm != null ? ks[atm].civ.concat(ks[atm].piv) : [], iv = ivs.length ? ivs.reduce(function (a, b) { return a + b; }, 0) / ivs.length : 0;
    var d0 = digits == null ? 0 : Math.min(digits, 2), dl = new Date(near).toLocaleDateString(lang() === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    $("fl-opt-mp").textContent = mp ? fmtPrice(mp, 0) + (one ? "" : " · " + dl) : "—";
    $("fl-opt-pc").textContent = callOi > 0 ? nf(putOi / callOi, 2) : "—";
    $("fl-opt-pcv").textContent = callV > 0 ? nf(putV / callV, 2) : "—";
    $("fl-opt-iv").textContent = iv > 0 ? pctText(iv, 1) + (one ? "" : " · " + dl) : "—";
    // Open interest by strike within ±25 % of the price, merged into rows that fit.
    var lo = Math.min(S * 0.75, mp ? mp * 0.98 : Infinity), hi = Math.max(S * 1.25, mp * 1.02), byK = {}; rows.forEach(function (x) { if (x.k < lo || x.k > hi) return; var r = byK[x.k] || (byK[x.k] = [0, 0]); if (x.call) r[1] += x.oi; else r[0] += x.oi; });
    var strikes = Object.keys(byK).map(Number); if (!strikes.length) { msg(t.optNone); return; }
    var axW = 70, H = cv.h - 6, maxRows = Math.max(8, Math.floor(H / 9)), kmin = Math.min.apply(null, strikes), kmax = Math.max.apply(null, strikes), bucket = 0;
    var gaps = strikes.sort(function (a, b) { return a - b; }).slice(1).map(function (k, i) { return k - strikes[i]; }); bucket = Math.max(Math.min.apply(null, gaps.length ? gaps : [1]), niceStep((kmax - kmin) / maxRows));
    var R = {}; strikes.forEach(function (k) { var b = Math.round(k / bucket); var r = R[b] || (R[b] = [0, 0]); r[0] += byK[k][0]; r[1] += byK[k][1]; });
    var bks = Object.keys(R).map(Number), b0 = Math.min.apply(null, bks), b1 = Math.max.apply(null, bks), n = b1 - b0 + 1, rh = H / n, mx = 0;
    bks.forEach(function (b) { mx = Math.max(mx, R[b][0], R[b][1]); });
    var cw = null, pw = null; bks.forEach(function (b) { if (b * bucket >= S && (!cw || R[b][1] > R[cw][1])) cw = b; if (b * bucket <= S && (!pw || R[b][0] > R[pw][0])) pw = b; });
    var xm = (cv.w - axW) / 2, half = xm - 4;
    function Y(b) { return 3 + (b1 - b) * rh; }
    g.font = "10.5px Inter, system-ui, sans-serif"; g.textBaseline = "middle"; var every = Math.max(1, Math.ceil(13 / rh));
    for (var b = b0; b <= b1; b++) {
      var r = R[b], y = Y(b), h = Math.max(1, rh - 1);
      var z = zoneAt((b - 0.5) * bucket, (b + 0.5) * bucket); if (z) { g.fillStyle = z === "support" ? up : z === "resistance" ? down : gold; g.globalAlpha = 0.35; g.fillRect(cv.w - axW + 2, y, 3, h); g.globalAlpha = 1; }
      if (r) { g.fillStyle = down; g.globalAlpha = b === pw ? 0.95 : 0.6; g.fillRect(xm - r[0] / mx * half, y, r[0] / mx * half, h); g.fillStyle = up; g.globalAlpha = b === cw ? 0.95 : 0.6; g.fillRect(xm, y, r[1] / mx * half, h); g.globalAlpha = 1; }
      if ((b1 - b) % every === 0) { g.fillStyle = muted; g.textAlign = "left"; g.fillText(fmtPrice(b * bucket, 0), cv.w - axW + 8, y + h / 2); }
    }
    function hline(p, color, dash, label) { if (!(p >= (b0 - 0.5) * bucket && p <= (b1 + 0.5) * bucket)) return; var y = 3 + (b1 + 0.5 - p / bucket) * rh; g.strokeStyle = color; g.setLineDash(dash); g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, y); g.lineTo(cv.w - axW, y); g.stroke(); g.setLineDash([]); g.fillStyle = color; g.textAlign = "left"; g.fillText(label, 4, y < 14 ? y + 8 : y - 7); }
    g.strokeStyle = cssVar("--line"); g.beginPath(); g.moveTo(xm + 0.5, 0); g.lineTo(xm + 0.5, H); g.stroke();
    if (S) hline(S, fg, [3, 3], t.optPrice);
    if (mp) hline(mp, gold, [6, 3], t.optMp + (one ? "" : " (" + dl + ")"));
    g.textAlign = "start"; g.textBaseline = "alphabetic";
    $("fl-opt-note").textContent = fill(t.optNote, { cw: cw != null ? fmtPrice(cw * bucket, 0) : "—", pw: pw != null ? fmtPrice(pw * bucket, 0) : "—", oi: compact((callOi + putOi) * S) + " $", src: opt.src.join(" + ") });
  }

  function renderStatus() {
    var t = w(), box = $("fl-venues"); box.textContent = "";
    var any = false, wait = false;
    (mode === "all" ? ORDER : [mode]).forEach(function (id) {
      var v = venues[id]; if (!v) return;
      var s = document.createElement("span"); s.className = "vs " + v.status; s.title = NAME[id] + " · " + (t.status[v.status] || v.status);
      s.innerHTML = "<i></i>"; s.appendChild(document.createTextNode(NAME[id])); box.appendChild(s);
      if (v.status === "live") any = true; else if (v.status === "connecting") wait = true;
    });
    var live = $("fl-live"); live.className = "live " + (paused ? "paused" : any ? "on" : "wait");
    live.lastChild.textContent = paused ? t.paused : any ? t.live : t.connecting;
  }

  panel("opt", { card: "c-opt", sizes: ["1x1", "1x2", "2x1", "2x2"], jobs: [[4000, renderOpt]], help: "opt", lib: ["options"] });
