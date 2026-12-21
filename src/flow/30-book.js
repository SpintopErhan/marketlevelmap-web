  // The ladder is rebuilt from the venues' books every redraw, but the page is touched only where something changed:
  // each row remembers what it shows (class, bar width, texts, hidden), so a quiet book costs no DOM writes. The card
  // height (how many rows fit) is read before any write, from a ResizeObserver, so a redraw never forces a layout.
  // One pass over the books fills both the rows and the ±50 bp balance.
  var bookH = 0;
  function put(o, k, v, f) { if (o[k] !== v) { o[k] = v; f(v); } }
  function text(o, k, el, v) { put(o, k, v, function () { el.textContent = v; }); }
  function show(o, k, el, on) { put(o, k, on, function () { el.hidden = !on; }); }
  var bookUi = {}, tapeUi = {};
  function renderBook(bs) {
    var t = w(), u = bookUi;
    if (!bs) { ladder.forEach(function (r) { show(r, "on", r.el, false); }); show(u, "mid", $("fl-mid"), false); show(u, "wait", $("fl-book-wait"), true); return null; }
    var rowsBox = $("fl-book-rows"), board = rowsBox.closest(".board"); // the page's board or, in a personal board, the card holding it
    if (!bookH) bookH = rowsBox.clientHeight;
    var fit = board && board.classList.contains("one") ? 8 : Math.max(2, Math.min(ROWS, Math.floor((bookH - 36) / 40)));
    show(u, "wait", $("fl-book-wait"), false); show(u, "mid", $("fl-mid"), true);
    var deep = Math.min(0.5, Math.max.apply(null, bs.venues.map(function (o) { return Math.max(0, o.cover); }))); // Coinbase sends bids down to a cent
    if (!steps.length || deep > stepsReach * 1.25 + 0.001) setupSteps(bs.mid, deep);
    var d = stepDigits(), mid = bs.mid, bidTop = Math.floor(mid / step) * step, askLow = Math.ceil(mid / step) * step;
    if (askLow === bidTop) askLow += step;
    // Book balance within ±50 bp (narrower when the venues' books do not reach that far).
    var cover = Math.max.apply(null, bs.venues.map(function (o) { return o.cover; })), x = Math.min(0.005, Math.floor(cover * 1e4) / 1e4);
    var bLo = mid * (1 - x), aHi = mid * (1 + x), sb = 0, sa = 0, sn = 0;
    var bidB = new Array(ROWS).fill(0), askB = new Array(ROWS).fill(0), bidEnd = bidTop - ROWS * step, askEnd = askLow + ROWS * step;
    bs.venues.forEach(function (o) {
      var k = o.k, inBal = x > 0 && o.cover >= x * 0.98; if (inBal) sn++;
      o.v.bids.forEach(function (q, p) { p *= k; if (p > mid) return; if (inBal && p >= bLo) sb += q; if (p <= bidEnd) return; var i = p >= bidTop ? 0 : Math.ceil((bidTop - p) / step - 1e-9); if (i < ROWS) bidB[i] += q; });
      o.v.asks.forEach(function (q, p) { p *= k; if (p < mid) return; if (inBal && p <= aHi) sa += q; if (p >= askEnd) return; var i = p <= askLow ? 0 : Math.ceil((p - askLow) / step - 1e-9); if (i < ROWS) askB[i] += q; });
    });
    var all = bidB.concat(askB), nz = all.filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    var med = nz.length ? nz[Math.floor(nz.length / 2)] : 0, max = nz.length ? nz[nz.length - 1] : 1;
    function paint(row, price, q, lo, hi, side, on) {
      show(row, "on", row.el, on); if (!on) return;
      var wall = q > 0 && med > 0 && q >= med * 3 && q >= max * 0.5, z = zoneAt(lo, hi);
      put(row, "cls", "ob-row " + side + (wall ? " wall" : "") + (z ? " z-" + z : ""), function (v) { row.el.className = v; });
      put(row, "w", (q / max * 100).toFixed(1) + "%", function (v) { row.bar.style.width = v; });
      text(row, "pt", row.p, fmtPrice(price, d)); text(row, "qt", row.q, q > 0 ? fmtSize(q) : ""); text(row, "nt", row.n, q > 0 ? compact(price * q) : "");
    }
    // Rows per side that fit the card (its size is chosen by the visitor): the nearest ones stay.
    for (var i = 0; i < ROWS; i++) {
      var ap = askLow + (ROWS - 1 - i) * step; paint(ladder[i], ap, askB[ROWS - 1 - i], ap - step, ap, "ask", i >= ROWS - fit);
      var bp = bidTop - i * step; paint(ladder[ROWS + i], bp, bidB[i], bp, bp + step, "bid", i < fit);
    }
    var sp = bs.top.ask - bs.top.bid;
    text(u, "sp", $("fl-spread"), fmtPrice(sp, Math.min(8, Math.max(digits || 0, decimals(sp)))) + " · " + nf(sp / mid * 1e4, 2) + " bp");
    text(u, "midp", $("fl-midp"), fmtPrice(mid, digits));
    if (sn && sa + sb > 0) {
      var bShare = sb / (sa + sb);
      put(u, "bs", bShare.toFixed(3), function (v) { $("fl-bal-b").style.flex = v; $("fl-bal-a").style.flex = String(1 - v); });
      text(u, "bt", $("fl-bal-bt"), fill(t.bids, { p: pctText(bShare, 0) })); text(u, "at", $("fl-bal-at"), fill(t.asks, { p: pctText(1 - bShare, 0) }));
      text(u, "bl", $("fl-bal-l"), fill(t.balance, { bp: Math.round(x * 1e4) }));
    }
    // How far each venue's book reaches (beyond it a venue adds nothing to the rows).
    var br = $("fl-book-reach"); if (br) text(u, "reach", br, fill(t.bookReach, { v: bs.venues.slice().sort(function (a, b) { return b.cover - a.cover; }).map(function (o) { var r = Math.max(0, o.cover); return NAME[o.v.id] + " ±" + pctText(r, r < 0.01 ? 2 : 1); }).join(" · ") }));
    return bs;
  }

  panel("book", { card: "c-book", sizes: ["1x1", "1x2", "2x2"], jobs: [[250, renderBook]], help: "book", lib: ["order-book"] });
