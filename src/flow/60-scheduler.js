  // ─── Render scheduler ────────────────────────────────────────────────────
  // render() runs every 250 ms; each panel redraws at its own rate (ms) and only while its card is shown and on screen
  // (within 200 px of the viewport). `dirty` means "redraw every shown panel now": set by user actions, by loads that
  // arrive once (history, candles, options) and when a card scrolls into view, never by the live order-book and trade
  // messages, which arrive many times a second.
  var paused = false;
  var RATE = { book: 250, tape: 250, zf: 500, fund: 500, liq: 500, cvd: 500, depth: 500, vp: 1000, fp: 1000, tpo: 2000, lsb: 2000, oi: 2000, opt: 4000 };
  var CARD = { book: "c-book", tape: "c-tape", zf: "c-zf", fund: "c-fund", liq: "c-liq", cvd: "c-cvd", depth: "c-depth", vp: "c-vp", fp: "c-fp", tpo: "c-tpo", lsb: "c-lsb", oi: "c-fund", opt: "c-opt", heat: "c-heat", lmap: "c-lmap" };
  var lastAt = {}, onScreen = {};
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    var back = false;
    es.forEach(function (e) { if (e.isIntersecting && onScreen[e.target.id] === false) back = true; onScreen[e.target.id] = e.isIntersecting; });
    if (back && ladder) { dirty = true; render(); drawHeat(); if (typeof drawLmap === "function") drawLmap(); }
  }, { rootMargin: "200px" }) : null;
  function watchCards() { if (io) Object.keys(CARD).forEach(function (k) { var c = $(CARD[k]); if (c && !c.dataset.io) { c.dataset.io = "1"; io.observe(c); } }); }
  function visible(k) { var c = $(CARD[k]); return !!c && !c.hidden && onScreen[CARD[k]] !== false; }
  function due(k, now) { if (!visible(k)) return false; if (dirty || now - (lastAt[k] || 0) >= RATE[k] - 30) { lastAt[k] = now; return true; } return false; }
  function render() {
    if (document.hidden || !ladder) return;
    var now = Date.now(), bs = bookState();
    if (bs && digits == null) digits = window.MarketUI ? MarketUI.digitsFor(bs.mid) : 2;
    if (due("book", now)) renderBook(bs);
    renderContext(bs); renderStatus();
    if (due("tape", now)) renderTape();
    if (due("zf", now)) renderZoneFlow(bs);
    if (MARKET === "futures") { if (due("fund", now)) renderFutures(bs); if (due("liq", now)) renderLiq(); if (due("lsb", now)) renderLsb(); if (due("oi", now)) drawOi(); } else renderPremium();
    if (due("cvd", now)) renderCvd(); if (due("depth", now)) renderDepth(bs); if (due("vp", now)) renderProfile(bs);
    if (due("fp", now)) renderFootprint(); if (due("tpo", now)) renderTpo(); if (due("opt", now)) renderOpt();
    dirty = false;
  }

