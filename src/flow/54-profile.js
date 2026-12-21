  // Session volume profile of the shown venues (Coinbase scaled like the book), up to 24 rows.
  function renderProfile(bs) {
    var t = w(), sel = selected(), pts = [];
    sel.forEach(function (id) {
      var vp = profile[id]; if (!vp) return;
      var k = 1; if (bs) bs.venues.forEach(function (o) { if (o.v.id === id) k = o.k; });
      vp.m.forEach(function (q, pr) { pts.push([pr * k, q]); });
    });
    var box = $("fl-vp"), poc = $("fl-vp-poc");
    if (!pts.length) { box.textContent = ""; poc.textContent = t.waiting; return; }
    var lo = Infinity, hi = 0; pts.forEach(function (x) { if (x[0] < lo) lo = x[0]; if (x[0] > hi) hi = x[0]; });
    // Rows that fit the box, measured on the rows already drawn (a row is taller than 14 px), and a bucket big enough
    // that every traded price gets a row: the POC is then always among the rows shown.
    var rowH = box.firstChild && box.firstChild.offsetHeight > 8 ? box.firstChild.offsetHeight : 14;
    var holder = box.closest(".board"), maxRows = holder && holder.classList.contains("one") ? 16 : Math.max(4, Math.min(30, Math.floor((box.clientHeight + 2) / (rowH + 2)) || 16));
    var bucket = Math.max(step || 0, niceStep(Math.max((hi - lo) / maxRows, lo * 0.00001)));
    function span(b) { return Math.round((Math.ceil(hi / b) * b - Math.floor(lo / b) * b) / b) + 1; }
    for (var g2 = 0; g2 < 12 && span(bucket) > maxRows; g2++) bucket = nextStep(bucket);
    var top = Math.ceil(hi / bucket) * bucket, n = Math.max(1, Math.min(maxRows, span(bucket))), rows = new Array(n).fill(0);
    pts.forEach(function (x) { var i = Math.round((top - x[0]) / bucket); if (i >= 0 && i < n) rows[i] += x[1]; });
    var max = Math.max.apply(null, rows) || 1, pi = rows.indexOf(max), d = Math.max(digits || 0, decimals(bucket)), cur = bs ? bs.mid : 0;
    box.textContent = "";
    rows.forEach(function (q, i) {
      var pr = top - i * bucket, z = zoneAt(pr - bucket / 2, pr + bucket / 2);
      var lab = document.createElement("span"); lab.className = "num" + (cur && Math.abs(cur - pr) <= bucket / 2 ? " cur" : "") + (z ? " z-" + z : ""); lab.textContent = fmtPrice(pr, d);
      var bar = document.createElement("i"); bar.style.width = (q / max * 100).toFixed(1) + "%"; bar.className = i === pi ? "poc" : "";
      box.appendChild(lab); box.appendChild(bar);
    });
    poc.textContent = fill(t.vpPoc, { p: fmtPrice(top - pi * bucket, d) });
  }

  panel("vp", { card: "c-vp", sizes: ["1x1", "1x2", "2x1"], jobs: [[1000, renderProfile]], help: "vp", lib: ["vp"] });
