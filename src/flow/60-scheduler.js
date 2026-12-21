  // ─── Render scheduler ────────────────────────────────────────────────────
  // render() runs every 250 ms; each panel's jobs (PANEL) run at their own rate (ms) and only while its card is shown and on screen
  // (within 200 px of the viewport). `dirty` means "redraw every shown panel now": set by user actions, by loads that
  // arrive once (history, candles, options) and when a card scrolls into view, never by the live order-book and trade
  // messages, which arrive many times a second.
  var paused = false;
  var lastAt = {}, onScreen = {};
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    var back = false;
    es.forEach(function (e) { if (e.isIntersecting && onScreen[e.target.id] === false) back = true; onScreen[e.target.id] = e.isIntersecting; });
    if (back && ladder) { dirty = true; render(); drawHeat(); if (typeof drawLmap === "function") drawLmap(); }
  }, { rootMargin: "200px" }) : null;
  function watchCards() { if (io) PANEL_KEYS.forEach(function (k) { var c = $(PANEL[k].card); if (c && !c.dataset.io) { c.dataset.io = "1"; io.observe(c); } }); }
  function visible(k) { var c = PANEL[k] && $(PANEL[k].card); return !!c && !c.hidden && onScreen[c.id] !== false; }
  function render() {
    if (document.hidden || !ladder) return;
    var now = Date.now(), bs = bookState();
    if (bs && digits == null) digits = window.MarketUI ? MarketUI.digitsFor(bs.mid) : 2;
    renderContext(bs); renderStatus(); if (MARKET === "spot") renderPremium();
    PANEL_KEYS.forEach(function (k) {
      var jobs = PANEL[k].jobs; if (!jobs.length || !visible(k)) return;
      jobs.forEach(function (j, n) { var id = k + n; if (dirty || now - (lastAt[id] || 0) >= j[0] - 30) { lastAt[id] = now; j[1](bs); } });
    });
    dirty = false;
  }
