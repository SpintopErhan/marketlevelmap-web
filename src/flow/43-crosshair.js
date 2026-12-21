  // ─── Pointer crosshair ───────────────────────────────────────────────────
  // On the liquidity heatmap and the liquidation map (user 2026-12-16): a dashed line from the pointer to the price
  // axis, and the price under the pointer in a box on the axis. Redraws are folded into one per frame.
  var hover = {};
  function trackHover(c, redraw) {
    var queued = false;
    function again() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; redraw(); }); }
    c.addEventListener("mousemove", function (e) { var r = c.getBoundingClientRect(); hover[c.id] = { x: e.clientX - r.left, y: e.clientY - r.top }; again(); });
    c.addEventListener("mouseleave", function () { hover[c.id] = null; again(); });
  }
  function drawCross(g, id, axX, axW, H, priceAt, d) {
    var h = hover[id]; if (!h || h.y < 2 || h.y > H - 2 || h.x > axX + axW) return;
    var y = Math.round(h.y) + 0.5, x0 = Math.min(h.x, axX);
    g.save(); g.strokeStyle = cssVar("--fg"); g.globalAlpha = 0.75; g.lineWidth = 1; g.setLineDash([4, 3]);
    g.beginPath(); g.moveTo(x0, y); g.lineTo(axX, y); g.stroke(); g.restore();
    g.fillStyle = cssVar("--muted"); g.fillRect(axX, h.y - 8, axW, 16);
    g.fillStyle = cssVar("--bg"); g.font = "bold 11px ui-monospace, Menlo, monospace"; g.textAlign = "left"; g.textBaseline = "middle";
    g.fillText(fmtPrice(priceAt(h.y), d), axX + 4, h.y);
  }

