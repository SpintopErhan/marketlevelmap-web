  // ─── Custom layout ───────────────────────────────────────────────────────
  // Every panel is a card on a 4-column board (one unit = 360 px high). The visitor places, sizes (within the sizes
  // that suit the panel) and hides panels; the layout is kept in localStorage per market. On four columns every panel
  // has a place (x, y; assets/grid-place.js, as on the personal board): it can be dragged into any gap it fits, a panel
  // it lands on makes room, holes stay holes. Tablets use 2 columns, phones 1 (sizes ignored), in the same order.
  var DEFAULTS = {
    spot: [["heat", "3x2"], ["vp", "1x1"], ["cvd", "1x1"], ["depth", "1x1"], ["tape", "1x1"], ["book", "1x1"], ["zf", "2x1"], ["big", "2x1"], ["scan", "4x1"], ["fp", "3x1"], ["tpo", "1x1"], ["opt", "2x1"]],
    futures: [["heat", "3x2"], ["vp", "1x1"], ["cvd", "1x1"], ["depth", "1x1"], ["tape", "1x1"], ["book", "1x1"], ["liq", "1x1"], ["zf", "1x1"], ["fund", "2x1"], ["scan", "2x2"], ["big", "2x2"], ["lmap", "4x2"], ["fp", "3x1"], ["tpo", "1x1"], ["lsb", "2x1"], ["opt", "2x1"]]
  };
  var layout = null, LKEY = "mlm-flow-layout-" + MARKET;
  function panelKeys() { return PANEL_KEYS; }
  // v2: the heatmap is two rows high by default (its wide price range needs the height); a layout saved before that
  // with a one-row heatmap gets the second row once, and keeps whatever the visitor chooses after.
  var LAYOUT_V = 2;
  function defaultLayout() { return { v: LAYOUT_V, items: DEFAULTS[MARKET].map(function (x) { return { k: x[0], s: x[1] }; }), hidden: [] }; }
  function loadLayout() {
    var l = null; try { l = JSON.parse(localStorage.getItem(LKEY) || "null"); } catch (e) {}
    var keys = panelKeys(), seen = {}, out = { v: LAYOUT_V, items: [], hidden: [] };
    if (l && Array.isArray(l.items)) {
      l.items.forEach(function (x) {
        if (!x || keys.indexOf(x.k) < 0 || seen[x.k]) return; seen[x.k] = 1;
        var it = { k: x.k, s: PANEL[x.k].sizes.indexOf(x.s) > -1 ? x.s : defSize(x.k) };
        if (Number.isInteger(x.x) && Number.isInteger(x.y) && x.x >= 0 && x.x <= 3 && x.y >= 0 && x.y <= 500) { it.x = x.x; it.y = x.y; }
        out.items.push(it);
      });
      (l.hidden || []).forEach(function (k) { if (keys.indexOf(k) > -1 && !seen[k]) { seen[k] = 1; out.hidden.push(k); } });
    } else return defaultLayout();
    keys.forEach(function (k) { if (!seen[k]) out.items.push({ k: k, s: defSize(k) }); }); // panels added in a later version
    if ((l.v || 1) < 2) out.items.forEach(function (x) { if (x.k === "heat" && /x1$/.test(x.s)) x.s = x.s.replace(/x1$/, "x2"); });
    return out;
  }
  function defSize(k) { var d = DEFAULTS[MARKET].filter(function (x) { return x[0] === k; })[0]; return d ? d[1] : PANEL[k].sizes[0]; }
  function saveLayout() { try { localStorage.setItem(LKEY, JSON.stringify(layout)); } catch (e) {} }
  function boardCols() { return matchMedia("(min-width: 1101px)").matches ? 4 : matchMedia("(min-width: 641px)").matches ? 2 : 1; }
  var GPO = { cols: 4, size: function (it) { return it.s; }, key: function (it) { return it.k; } }, dragger = null;
  function GP() { return window.MLMGridPlace; }
  function editingOn() { var b = $("fl-board"); return !!b && b.classList.contains("editing"); }
  // Puts every panel on its place (four columns) or in order with its width (narrower); while editing on four columns
  // the empty cells show as dashed boxes, with one empty row under the last panel.
  function placeCards() {
    var board = $("fl-board"), cols = boardCols();
    layout.items.forEach(function (it) {
      var c = $(PANEL[it.k].card), wh = it.s.split("x"), wv = +wh[0], hv = +wh[1];
      if (cols === 4) { c.style.gridColumn = (it.x + 1) + " / span " + Math.min(wv, 4); c.style.gridRow = (it.y + 1) + " / span " + hv; }
      else { c.style.gridColumn = "span " + Math.min(wv, cols); c.style.gridRow = cols === 1 ? "auto" : "span " + hv; }
    });
    var d = dragger && dragger.current(), rows = editingOn() && cols === 4 && layout.items.length ? Math.max(GP().bottom(layout.items, GPO), d ? d.bottom : 0) + 1 : 0;
    GP().slots(board, layout.items, GPO, rows, "fl-slot");
  }
  function applyLayout() {
    var board = $("fl-board"), cols = boardCols();
    board.classList.toggle("one", cols === 1);
    GP().settle(layout.items, null, null, GPO);
    layout.items.forEach(function (it) {
      var c = $(PANEL[it.k].card);
      board.appendChild(c); c.hidden = false;
      var sel = c.querySelector(".ed select"); if (sel) sel.value = it.s;
    });
    placeCards();
    layout.hidden.forEach(function (k) { var c = $(PANEL[k].card); board.appendChild(c); c.hidden = true; });
    renderEditBar(); watchCards(); dirty = true;
    // Hidden panels listen to nothing: the scanner opens its feeds only for the panels shown.
    if (window.MLMScanner && MLMScanner.setActive) MLMScanner.setActive(layout.hidden.indexOf("scan") < 0, layout.hidden.indexOf("big") < 0);
    setTimeout(function () { render(); drawHeat(); if (MARKET === "futures") drawOi(); }, 30);
  }
  // ↑ ↓: the panel trades places with the one before or after it (by row, then column).
  function move(k, dir) {
    var i = layout.items.map(function (x) { return x.k; }).indexOf(k), j = i + dir; if (i < 0 || j < 0 || j >= layout.items.length) return;
    var a = layout.items[i], b = layout.items[j], p = [a.x, a.y]; a.x = b.x; a.y = b.y; b.x = p[0]; b.y = p[1];
    GP().settle(layout.items, a, null, GPO); saveLayout(); applyLayout();
  }
  function renderEditBar() {
    var t = w(), box = $("fl-hidden"); if (!box) return; box.textContent = "";
    if (!layout.hidden.length) { var n = document.createElement("span"); n.className = "muted"; n.textContent = t.editNone; box.appendChild(n); }
    layout.hidden.forEach(function (k) {
      var b = document.createElement("button"); b.type = "button"; b.className = "fs-btn"; b.textContent = "+ " + panelName(k);
      b.addEventListener("click", function () { layout.hidden = layout.hidden.filter(function (x) { return x !== k; }); layout.items.push({ k: k, s: defSize(k) }); saveLayout(); applyLayout(); });
      box.appendChild(b);
    });
  }
  function panelName(k) { var c = $(PANEL[k].card), sp = c && c.querySelector("h2>span:first-child"); return sp ? sp.textContent.trim() : k; }
  function setupBoard() {
    var board = document.createElement("div"); board.id = "fl-board"; board.className = "board";
    var anchor = $("c-heat"); anchor.parentNode.insertBefore(board, anchor);
    panelKeys().forEach(function (k) {
      var c = $(PANEL[k].card); c.dataset.panel = k;
      // Edit tools (shown only in edit mode): drag handle, size, earlier/later, hide.
      var ed = document.createElement("div"); ed.className = "ed";
      ed.innerHTML = '<span class="grip" draggable="true" title="⠿">⠿</span><select></select><button type="button" data-d="-1">↑</button><button type="button" data-d="1">↓</button><button type="button" data-x="1">×</button>';
      var sel = ed.querySelector("select");
      PANEL[k].sizes.forEach(function (sz) { var o = document.createElement("option"); o.value = sz; o.textContent = sz.replace("x", "×"); sel.appendChild(o); });
      // A new size keeps the panel's place; panels it now covers move down.
      sel.addEventListener("change", function () { var mine = null; layout.items.forEach(function (it) { if (it.k === k) { it.s = sel.value; mine = it; } }); GP().settle(layout.items, mine, null, GPO); saveLayout(); applyLayout(); });
      ed.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        if (b.dataset.d) move(k, +b.dataset.d);
        else if (b.dataset.x) { layout.items = layout.items.filter(function (x) { return x.k !== k; }); layout.hidden.push(k); saveLayout(); applyLayout(); }
      });
      var grip = ed.querySelector(".grip");
      // Four columns: dragged anywhere on the board (the board's dragover). Two columns: dropped on another panel,
      // the two trade places.
      grip.addEventListener("dragstart", function (e) {
        e.dataTransfer.setData("text/plain", k); e.dataTransfer.effectAllowed = "move";
        var it = layout.items.filter(function (x) { return x.k === k; })[0]; if (it) dragger.start(it, c, e);
      });
      grip.addEventListener("dragend", function () { dragger.end(); });
      c.addEventListener("dragover", function (e) { var d = dragger.current(); if (board.classList.contains("editing") && boardCols() !== 4 && d && d.it.k !== k) { e.preventDefault(); c.classList.add("drop"); } });
      c.addEventListener("dragleave", function () { c.classList.remove("drop"); });
      c.addEventListener("drop", function (e) {
        c.classList.remove("drop");
        var d = dragger.current(); if (!d || boardCols() === 4 || d.it.k === k) return; e.preventDefault();
        var it = layout.items.filter(function (x) { return x.k === k; })[0]; if (!it) return;
        var a = d.it, p = [a.x, a.y]; a.x = it.x; a.y = it.y; it.x = p[0]; it.y = p[1]; GP().settle(layout.items, a, null, GPO); dragger.dropped();
      });
      c.insertBefore(ed, c.firstChild);
    });
    dragger = GP().dragger(Object.assign({
      grid: function () { return board; }, items: function () { return layout.items; },
      on: function () { return editingOn() && boardCols() === 4; },
      show: placeCards, keep: function () { saveLayout(); applyLayout(); }
    }, GPO));
    board.addEventListener("dragover", dragger.over); board.addEventListener("drop", dragger.drop);
    layout = loadLayout(); applyLayout();
    // Every card is on the board now; the old containers are empty. Spot-only or futures-only cards that are not
    // panels of this market go with them.
    [".fl-grid", "#ff-panels"].forEach(function (q) { var e = document.querySelector(q); if (e) e.remove(); });
    var eb = $("fl-edit");
    eb.hidden = false;
    eb.addEventListener("click", function () { var on = !board.classList.contains("editing"); board.classList.toggle("editing", on); $("fl-editbar").hidden = !on; eb.setAttribute("aria-pressed", String(on)); placeCards(); });
    $("fl-edit-done").addEventListener("click", function () { board.classList.remove("editing"); $("fl-editbar").hidden = true; eb.setAttribute("aria-pressed", "false"); placeCards(); });
    $("fl-edit-reset").addEventListener("click", function () { try { localStorage.removeItem(LKEY); } catch (e) {} layout = defaultLayout(); applyLayout(); });
    var lastCols = boardCols();
    window.addEventListener("resize", function () { var c2 = boardCols(); if (c2 !== lastCols) { lastCols = c2; applyLayout(); } });
  }
  // ─── Inside a personal board ────────────────────────────────────────────
  // Every panel's card starts hidden; the board shows the ones it holds (showPanels) after moving them into its own cards.
  // Hidden cards run no jobs (render), while the connections and the history go on for the shown ones.
  var wantShown = [];
  function setupEmbed() {
    layout = { v: LAYOUT_V, items: [], hidden: panelKeys().slice() };
    panelKeys().forEach(function (k) { var c = $(PANEL[k].card); c.dataset.panel = k; c.hidden = true; });
    watchCards(); showPanels(wantShown);
  }
  function showPanels(keys) {
    wantShown = (keys || []).filter(function (k) { return !!PANEL[k]; });
    if (!layout) return; // before the flow has started: setupEmbed applies it
    panelKeys().forEach(function (k) { $(PANEL[k].card).hidden = wantShown.indexOf(k) < 0; });
    layout.hidden = panelKeys().filter(function (k) { return wantShown.indexOf(k) < 0; });
    setTimeout(redraw, 30);
  }
  function redraw() {
    if (!ladder || dead) return;
    dirty = true; render(); drawHeat();
    if (MARKET === "futures") { if (typeof drawOi === "function") drawOi(); if (typeof drawLmap === "function") drawLmap(); }
  }
  var api = {
    market: MARKET,
    keys: function () { return panelKeys().slice(); },
    card: function (k) { return PANEL[k] ? $(PANEL[k].card) : null; },
    show: showPanels, redraw: redraw,
    destroy: function () { if (dead) return; dead = true; stop(); TIMERS.forEach(function (t) { clearInterval(t); }); var h = $("fl-help"); if (EMBED && h) h.remove(); }
  };
  if (EMBED) { boot(); return api; }
  window.MLMFlow = { _state: function () { return { layout: layout, wallMarks: wallMarks, venues: venues, trades: trades, secs: secs, zones: zones, step: step, liqs: liqs, oiS: oiS, market: MARKET, heat: heat, heatW: heatW, heatStepW: heatStepW, reach: reach, bigs: bigs, heatStep: heatStep }; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  return api;
  };
  window.MLMFlowCreate = window.MLMFlowCreate || {};
  window.MLMFlowCreate["__FLOW_MARKET__"] = CREATE;
  // flow.html: the flow of its address. A personal board sets MLMFlowBoard first and makes its own.
  if (!window.MLMFlowBoard) CREATE({});
})();
