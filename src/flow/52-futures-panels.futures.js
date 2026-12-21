  // ─── Futures panels ──────────────────────────────────────────────────────
  function signPct(r, d) { var z = Math.abs(r) * 100 < 0.5 * Math.pow(10, -(d == null ? 2 : d)); return (z ? "" : r > 0 ? "+" : r < 0 ? "−" : "") + pctText(r, d); }
  function renderFutures(bs) {
    var t = w(), sel = selected().map(function (id) { return venues[id]; }), p = lastPrice(bs), now = Date.now();
    // Funding: open-interest weighted average of the shown venues; the nearest next funding.
    var fw = 0, fs = 0, next = Infinity, oi = 0, oi0 = 0, any0 = false;
    sel.forEach(function (v) {
      var d = v.d; if (d.fr != null) { var wgt = d.oi > 0 ? d.oi : 1; fw += wgt; fs += d.fr * wgt; }
      if (d.next > now && d.next < next) next = d.next;
      if (d.oi > 0) { oi += d.oi; if (v.oi0 > 0) { oi0 += v.oi0; any0 = true; } }
    });
    var fr = fw ? fs / fw : null, el = $("ff-fund");
    el.textContent = fr == null ? "—" : signPct(fr, 4); el.className = "num " + (fr > 0 ? "up" : fr < 0 ? "down" : "");
    if (next < Infinity) { var sec = Math.max(0, Math.round((next - now) / 1000)); $("ff-next").textContent = [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(function (x) { return String(x).padStart(2, "0"); }).join(":"); } else $("ff-next").textContent = "—";
    $("ff-oi").textContent = oi > 0 ? fmtSize(oi) + " " + base + (p ? " · " + compact(oi * p) + " $" : "") : "—";
    var ch = $("ff-oich"); if (any0 && oi0 > 0) { var dd = oi - oi0; ch.textContent = (dd >= 0 ? "+" : "−") + fmtSize(Math.abs(dd)) + " " + base + " (" + signPct(dd / oi0, 1) + ")"; ch.className = "num " + (dd > 0 ? "up" : dd < 0 ? "down" : ""); } else ch.textContent = "—";
    var idxV = ["binance", "bybit", "okx"].map(function (id) { return venues[id] && venues[id].d.index; }).filter(function (x) { return x > 0; })[0];
    $("ff-basis").textContent = idxV && bs ? (bs.mid - idxV >= 0 ? "+" : "−") + fmtPrice(Math.abs(bs.mid - idxV)) + " $ · " + signPct(bs.mid / idxV - 1, 3) : "—";
    // Per-venue table.
    var body = $("ff-rows"); body.textContent = "";
    sel.forEach(function (v) {
      var d = v.d, tr = document.createElement("tr"), hrs = d.hrs > 0 ? d.hrs : 8;
      function td(text, cls) { var c = document.createElement("td"); c.className = cls || ""; c.textContent = text; tr.appendChild(c); }
      td(NAME[v.id]); tr.firstChild.style.fontWeight = "700";
      td(d.fr != null ? signPct(d.fr, 4) : "—", "r num " + (d.fr > 0 ? "up" : d.fr < 0 ? "down" : ""));
      td(d.fr != null ? signPct(d.fr * 24 / hrs * 365, 1) : "—", "r num");
      td(d.oi > 0 ? fmtSize(d.oi) + " " + base : "—", "r num");
      var r = d.oi > 0 && v.oi0 > 0 ? d.oi / v.oi0 - 1 : null; td(r != null ? signPct(r, 1) : "—", "r num " + (r > 0 ? "up" : r < 0 ? "down" : ""));
      body.appendChild(tr);
    });
    if (sampleOi(p)) drawOi();
    var read = $("ff-read"), ids = selected();
    function tot(r) { var s2 = 0, ok = true; ids.forEach(function (id) { if (r.oi[id] > 0) s2 += r.oi[id]; else ok = false; }); return ok ? s2 : 0; }
    var a = oiS.filter(function (r) { return r.t <= now - 300000; }).pop(), b = oiS[oiS.length - 1];
    if (!a || !b || !tot(a) || !tot(b)) { read.textContent = t.fReadWait; return; }
    var dOi = tot(b) / tot(a) - 1, dP = b.p / a.p - 1, move = " (" + fill(t.fRead5, { o: signPct(dOi, 2), p: signPct(dP, 2) }) + ")";
    if (Math.abs(dOi) < 0.001) read.textContent = t.fFlat + move;
    else if (dOi > 0) read.textContent = (dP >= 0 ? t.fUpUp : t.fUpDn) + move;
    else read.textContent = (dP >= 0 ? t.fDnUp : t.fDnDn) + move;
  }
  // Session series: every 5 s, open interest per venue and the price.
  function sampleOi(p) {
    var now = Date.now(), lastS = oiS[oiS.length - 1];
    if (!p || (lastS && now - lastS.t < 5000)) return false;
    var rec = { t: now, p: p, oi: {} }; ORDER.forEach(function (id) { if (venues[id] && venues[id].d.oi > 0) rec.oi[id] = venues[id].d.oi; });
    oiS.push(rec); if (oiS.length > 1440) oiS.shift(); sampleBasis(p); return true;
  }
  function drawOi() {
    var c = $("ff-chart"); if (!c || document.hidden) return;
    var cv = sizeCanvas(c), g = cv.g, ids = selected(), pts = oiS.map(function (r) { var s2 = 0, ok = true; ids.forEach(function (id) { if (r.oi[id] > 0) s2 += r.oi[id]; else ok = false; }); return { oi: ok ? s2 : 0, p: r.p }; }).filter(function (x) { return x.oi > 0; });
    g.strokeStyle = cssVar("--line"); g.lineWidth = 1; for (var k = 1; k < 4; k++) { var y = Math.round(cv.h * k / 4) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(cv.w, y); g.stroke(); }
    if (pts.length < 2) { g.fillStyle = cssVar("--muted"); g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(w().waiting, cv.w / 2, cv.h / 2); return; }
    function plot(key, color, dash, wd) {
      var vals = pts.map(function (x) { return x[key]; }), mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), sp = mx - mn || 1;
      g.beginPath(); g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = wd;
      vals.forEach(function (v, i) { var x = i / (vals.length - 1) * cv.w, y = 6 + (1 - (v - mn) / sp) * (cv.h - 12); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
    }
    plot("p", cssVar("--fg"), [4, 3], 1.2); plot("oi", cssVar("--cz"), [], 2);
  }
  function renderLiq() {
    var t = w(), sel = selected(), now = Date.now(), L = 0, S = 0;
    var list = liqs.filter(function (x) { return sel.indexOf(x.v) > -1; });
    list.forEach(function (x) { if (x.t > now - 900000) { if (x.side === "long") L += x.p * x.q; else S += x.p * x.q; } });
    $("ff-lb").style.flex = String(L + S ? L / (L + S) : 0.5); $("ff-sb").style.flex = String(L + S ? S / (L + S) : 0.5);
    $("ff-lt").textContent = fill(t.liqLong, { v: compact(L) + " $" }); $("ff-st").textContent = fill(t.liqShort, { v: compact(S) + " $" });
    var box = $("ff-liq"); box.textContent = ""; $("ff-liq-wait").hidden = list.length > 0;
    list.slice(0, 25).forEach(function (x) {
      var row = document.createElement("div"), d = new Date(x.t), n = x.p * x.q; row.className = n >= 100000 ? "big" : "";
      [[String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0"), "num v"], [SHORT[x.v], "v"],
       [(x.side === "long" ? "LONG " : "SHORT ") + fmtPrice(x.p), "num " + (x.side === "long" ? "s" : "b")], [compact(n) + " $", "num r"]].forEach(function (c) { var sp = document.createElement("span"); sp.className = c[1]; sp.textContent = c[0]; row.appendChild(sp); });
      box.appendChild(row);
    });
  }

  panel("liq", { card: "c-liq", sizes: ["1x1", "1x2", "2x1"], jobs: [[500, renderLiq]], help: "liq", lib: ["liq"] });
  panel("fund", { card: "c-fund", sizes: ["2x1", "2x2", "4x1"], jobs: [[500, renderFutures], [2000, drawOi]], help: "fund", lib: ["funding", "oi"] });
