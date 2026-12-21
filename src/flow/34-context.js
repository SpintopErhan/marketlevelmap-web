  function renderContext(bs) {
    var t = w(), box = $("fl-ctx-zones"), last = trades.length ? trades[trades.length - 1] : null;
    var p = bs ? bs.mid : last ? last.p : 0;
    retype(p);
    $("fl-ctx-price").textContent = p ? fmtPrice(p) : "—";
    box.textContent = "";
    if (!p || !zones.length) return;
    function add(label, z, cls, dist) {
      var s = document.createElement("span"); s.className = cls || "";
      if (z.tf) { var tg = document.createElement("i"); tg.className = "tftag" + (z.conf && z.conf.length > 1 ? " conf" : ""); tg.textContent = tfTag(z); label = label; s.appendChild(tg); }
      var b = document.createElement("b"); b.className = "num"; b.textContent = fmtPrice(z.low) + " – " + fmtPrice(z.high);
      s.appendChild(document.createTextNode(label + " ")); s.appendChild(b);
      if (dist != null) { var m = document.createElement("span"); m.className = "muted"; m.textContent = " " + (dist > 0 ? "+" : "−") + pctText(dist, Math.abs(dist) < 0.001 ? 2 : 1); s.appendChild(m); }
      box.appendChild(s);
    }
    var inside = zones.filter(function (z) { return p >= z.low && p <= z.high; });
    inside.forEach(function (z) { add("● " + fill(t.inside, { type: z.type === "support" ? t.support : t.resistance }), z, z.type === "support" ? "in up" : "in down"); });
    var above = zones.filter(function (z) { return z.low > p; }).sort(function (a, b) { return a.low - b.low; })[0];
    var below = zones.filter(function (z) { return z.high < p; }).sort(function (a, b) { return b.high - a.high; })[0];
    if (above) add(t.nearestRes, above, "", above.low / p - 1);
    if (below) add(t.nearestSup, below, "", below.high / p - 1);
  }

