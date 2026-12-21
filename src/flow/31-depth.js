  function sizeCanvas(c) {
    var r = c.getBoundingClientRect(), k = window.devicePixelRatio || 1, wpx = Math.max(1, Math.round(r.width * k)), hpx = Math.max(1, Math.round(r.height * k));
    if (c.width !== wpx || c.height !== hpx) { c.width = wpx; c.height = hpx; }
    var g = c.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, r.width, r.height);
    return { g: g, w: r.width, h: r.height };
  }

  function renderDepth(bs) {
    var cv = sizeCanvas($("fl-depth")), g = cv.g, up = cssVar("--up"), down = cssVar("--down"), muted = cssVar("--muted");
    if (!bs) return;
    var R = Math.min(0.01, Math.min.apply(null, bs.venues.map(function (o) { return o.cover; })));
    if (!(R > 0)) return;
    var N = 60, bc = new Array(N).fill(0), ac = new Array(N).fill(0);
    bs.venues.forEach(function (o) {
      o.v.bids.forEach(function (q, p) { p *= o.k; var dd = (bs.mid - p) / bs.mid; if (dd >= 0 && dd <= R) bc[Math.min(N - 1, Math.floor(dd / R * N))] += q; });
      o.v.asks.forEach(function (q, p) { p *= o.k; var dd = (p - bs.mid) / bs.mid; if (dd >= 0 && dd <= R) ac[Math.min(N - 1, Math.floor(dd / R * N))] += q; });
    });
    for (var i = 1; i < N; i++) { bc[i] += bc[i - 1]; ac[i] += ac[i - 1]; }
    var mx = Math.max(bc[N - 1], ac[N - 1]) || 1, cx = cv.w / 2, top = 8, hh = cv.h - top - 4;
    // Analysis zones inside the range, as faint bands.
    zones.forEach(function (z) {
      var a = (z.low - bs.mid) / bs.mid, b = (z.high - bs.mid) / bs.mid; a = Math.max(a, -R); b = Math.min(b, R); if (b <= a) return;
      g.globalAlpha = 0.09; g.fillStyle = z.type === "support" ? up : down; g.fillRect(cx + a / R * cx, top, (b - a) / R * cx, hh); g.globalAlpha = 1;
    });
    function area(arr, dir, color) {
      g.beginPath(); g.moveTo(cx, top + hh);
      for (var i = 0; i < N; i++) g.lineTo(cx + dir * (i + 1) / N * cx, top + hh - arr[i] / mx * hh);
      g.lineTo(cx + dir * cx, top + hh); g.closePath();
      g.globalAlpha = 0.18; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = 1.5; g.stroke();
    }
    area(bc, -1, up); area(ac, 1, down);
    g.setLineDash([3, 4]); g.strokeStyle = muted; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, cv.h); g.stroke(); g.setLineDash([]);
    $("fl-depth-sub").textContent = fill(w().depthSub, { r: R >= 0.001 ? pctText(R, R >= 0.01 ? 0 : 1) : Math.round(R * 1e4) + " bp" });
    [[0.001, "fl-r10"], [0.0025, "fl-r25"]].forEach(function (x) { var s = sideSums(bs, x[0]); $(x[1]).textContent = s && s.a > 0 ? nf(s.b / s.a, 2) + "×" : "—"; });
  }

  panel("depth", { card: "c-depth", sizes: ["1x1", "1x2", "2x1", "2x2"], jobs: [[500, renderDepth]], help: "depth", lib: ["order-book"] });
