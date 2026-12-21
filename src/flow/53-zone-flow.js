  // Flow in the zone: from the moment the price enters a band, buys and sells of the shown venues inside it.
  function zoneOf(p) { var best = null; zones.forEach(function (z) { if (p >= z.low && p <= z.high && (!best || z.high - z.low < best.high - best.low)) best = z; }); return best; }
  function updateZone(bs) {
    var last = trades.length ? trades[trades.length - 1] : null, p = bs ? bs.mid : last ? last.p : 0, now = Date.now();
    if (!p) return;
    var z = zoneOf(p);
    if (z && !(zs && zs.active && zs.z === z)) zs = { z: z, since: now, p0: p, p1: p, v: {}, active: true };
    else if (!z && zs && zs.active) { zs.active = false; zs.end = now; }
    if (zs && zs.active) zs.p1 = p;
  }
  function renderZoneFlow(bs) {
    var t = w(), now = Date.now();
    updateZone(bs);
    var head = $("fl-zf-head"), body = $("fl-zf-body"), msg = $("fl-zf-msg");
    if (!zs) { body.hidden = true; msg.hidden = false; msg.textContent = zones.length ? t.zfNone : t.zfNoZones; head.textContent = ""; return; }
    var sup = zs.z.type === "support", typ = sup ? t.support : t.resistance, range = (zs.z.tf ? tfTag(zs.z) + " · " : "") + fmtPrice(zs.z.low) + " – " + fmtPrice(zs.z.high);
    typ = typ.charAt(0).toUpperCase() + typ.slice(1);
    head.textContent = zs.active ? fill(t.zfSince, { type: typ, range: range, min: Math.floor((now - zs.since) / 60000) }) : fill(t.zfLast, { type: typ, range: range, min: Math.floor((now - zs.end) / 60000) });
    msg.hidden = zs.active; msg.textContent = zs.active ? "" : t.zfNone;
    body.hidden = false;
    var bv = 0, sv = 0; selected().forEach(function (id) { var x = zs.v[id]; if (x) { bv += x.bv; sv += x.sv; } });
    var dc = bv - sv, tot = bv + sv;
    $("fl-zf-b").textContent = fmtSize(bv) + " " + base; $("fl-zf-s").textContent = fmtSize(sv) + " " + base;
    var c = $("fl-zf-c"); c.textContent = (dc < 0 ? "−" : dc > 0 ? "+" : "") + fmtSize(Math.abs(dc)) + " " + base; c.className = "num " + (dc > 0 ? "up" : dc < 0 ? "down" : "");
    $("fl-zf-bar-b").style.flex = String(tot ? bv / tot : 0.5); $("fl-zf-bar-s").style.flex = String(tot ? sv / tot : 0.5);
    $("fl-zf-bt").textContent = fill(t.bids, { p: tot ? pctText(bv / tot, 1) : "—" }); $("fl-zf-st").textContent = fill(t.asks, { p: tot ? pctText(sv / tot, 1) : "—" });
    // Resting orders inside the band on the zone's side (only as far as the books reach).
    $("fl-zf-rl").textContent = sup ? t.zfRestBid : t.zfRestAsk;
    var rest = 0;
    if (bs) bs.venues.forEach(function (o) { (sup ? o.v.bids : o.v.asks).forEach(function (q, pr) { pr *= o.k; if (pr >= zs.z.low && pr <= zs.z.high) rest += q; }); });
    $("fl-zf-r").textContent = bs ? fmtSize(rest) + " " + base : "—";
    var read = $("fl-zf-read"), dp = zs.p0 ? zs.p1 / zs.p0 - 1 : 0;
    if (!zs.active) { read.hidden = true; return; }
    read.hidden = false;
    if (now - zs.since < 30000 || !tot) { read.textContent = t.zfWait; return; }
    var move = " (" + fill(t.zfMove, { p: (dp >= 0 ? "+" : "−") + pctText(dp), c: dc >= 0 ? "+" : "−" }) + ")";
    if (Math.abs(dc) < tot * 0.05) read.textContent = t.zfBal + move;
    else if (dc > 0) read.textContent = (dp > 0.0003 ? t.zfUpUp : t.zfUpFlat) + move;
    else read.textContent = (dp < -0.0003 ? t.zfDnDn : t.zfDnFlat) + move;
  }

  panel("zf", { card: "c-zf", sizes: ["1x1", "1x2", "2x1"], jobs: [[500, renderZoneFlow]], help: "zf" });
