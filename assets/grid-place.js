/* Card places on a column grid (README "Card layout"), shared by the personal board (assets/board.js) and the live
   flow page (src/flow/62-board.js). Every card has a place, x (column) and y (row); empty cells stay empty, so a card
   can be dragged into a gap. A card that is moved or resized keeps the place it is given; a card it lands on goes to
   the place the dragged card left when it fits there, else down until it is free, and those below follow. Cards with
   no place yet (new ones, layouts saved before places) go in order, each after the one before, as the browser's
   own grid placement did.

   o (options of every call): { cols: columns of the grid, size: it → "WxH", key: it → unique id }.
   MLMGridPlace.settle(items, first, home, o)  places all; first keeps its place; home [x, y] = where first came from
   MLMGridPlace.dragger(o2)                    pointer dragging over the grid element (see below)
   MLMGridPlace.slots(grid, items, o, rows, cls)  dashed boxes in the empty cells of the first rows rows
   Items are sorted by place (row, then column) after each change, so narrower screens show the same order. */
(function () {
  "use strict";
  function span(it, o) { var p = String(o.size(it)).split("x"); return { w: Math.min(+p[0] || 1, o.cols), h: +p[1] || 1 }; }
  function placed(it) { return typeof it.x === "number" && typeof it.y === "number" && it.x >= 0 && it.y >= 0 && it.x % 1 === 0 && it.y % 1 === 0; }
  function overlap(a, b, o) { var A = span(a, o), B = span(b, o); return a.x < b.x + B.w && b.x < a.x + A.w && a.y < b.y + B.h && b.y < a.y + A.h; }
  function byPlace(a, b) { return a.y - b.y || a.x - b.x; }
  function bottom(items, o, skip) { var n = 0; items.forEach(function (it) { if (it !== skip && placed(it)) n = Math.max(n, it.y + span(it, o).h); }); return n; }
  function settle(items, first, home, o) {
    var done = [], free = function (it) { return done.every(function (x) { return !overlap(it, x, o); }); };
    function clampX(it) { it.x = Math.max(0, Math.min(it.x, o.cols - span(it, o).w)); }
    if (first && placed(first)) { clampX(first); done.push(first); }
    items.filter(function (it) { return it !== first && placed(it); }).sort(byPlace).forEach(function (it) {
      clampX(it);
      if (!free(it) && home && first && overlap(it, first, o)) {
        var was = [it.x, it.y]; it.x = Math.min(home[0], o.cols - span(it, o).w); it.y = home[1];
        if (!free(it)) { it.x = was[0]; it.y = was[1]; }
      }
      while (!free(it)) it.y++;
      done.push(it);
    });
    // Cards with no place go in order, each from where the one before went (as the browser's own grid placement did,
    // so a layout saved before places looks as it did); a single new card takes the first gap it fits.
    var cy = 0, cx = 0;
    items.filter(function (it) { return !placed(it); }).forEach(function (it) {
      var w = span(it, o).w;
      for (var y = cy; ; y++) for (var x = y === cy ? cx : 0; x + w <= o.cols; x++) { it.x = x; it.y = y; if (free(it)) { done.push(it); cy = y; cx = x + w; return; } }
    });
    items.sort(byPlace);
  }
  function places(items, o) { var s = {}; items.forEach(function (it) { s[o.key(it)] = [it.x, it.y]; }); return s; }
  function putPlaces(items, s, o) { items.forEach(function (it) { var p = s[o.key(it)]; if (p) { it.x = p[0]; it.y = p[1]; } }); items.sort(byPlace); }
  // Grid cells as drawn: column and row steps in pixels.
  function cellSize(grid, o) {
    var cs = getComputedStyle(grid), gap = parseFloat(cs.columnGap) || 0, rgap = parseFloat(cs.rowGap) || 0;
    return { col: (grid.clientWidth + gap) / o.cols, row: (parseFloat(cs.gridAutoRows) || 300) + rgap };
  }
  function slots(grid, items, o, rows, cls) {
    grid.querySelectorAll("." + cls).forEach(function (x) { x.remove(); });
    if (!rows) return;
    var used = {};
    items.forEach(function (it) { var sp = span(it, o); for (var y = it.y; y < it.y + sp.h; y++) for (var x = it.x; x < it.x + sp.w; x++) used[x + ":" + y] = 1; });
    for (var y = 0; y < rows; y++) for (var x = 0; x < o.cols; x++) {
      if (used[x + ":" + y]) continue;
      var s = document.createElement("div"); s.className = cls; s.setAttribute("aria-hidden", "true");
      s.style.gridColumn = (x + 1) + " / span 1"; s.style.gridRow = (y + 1) + " / span 1"; grid.insertBefore(s, grid.firstChild);
    }
  }
  // Dragging: the card follows the pointer cell by cell and the others make room at once; a drop keeps it, a drag
  // that ends anywhere else (Escape, outside) puts everything back.
  // o2 = o + { grid: () → element, items: () → list, on: () → whether places are used now (wide screen, editing),
  //            show: () → draw the places, keep: () → store them }.
  function dragger(o2) {
    var d = null;
    return {
      current: function () { return d; },
      start: function (it, card, e) {
        var rc = card.getBoundingClientRect(), c = cellSize(o2.grid(), o2), items = o2.items();
        d = { it: it, card: card, before: places(items, o2), bottom: bottom(items, o2), dx: Math.floor((e.clientX - rc.left) / c.col), dy: Math.floor((e.clientY - rc.top) / c.row), at: "", dropped: false };
        card.classList.add("dragging");
      },
      over: function (e) {
        if (!d || !o2.on()) return;
        e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        var g = o2.grid(), r = g.getBoundingClientRect(), c = cellSize(g, o2), items = o2.items(), sp = span(d.it, o2), low = 0;
        items.forEach(function (it) { var p = d.before[o2.key(it)]; if (it !== d.it && p) low = Math.max(low, p[1] + span(it, o2).h); });
        var x = Math.max(0, Math.min(o2.cols - sp.w, Math.floor((e.clientX - r.left) / c.col) - d.dx));
        var y = Math.max(0, Math.min(low, Math.floor((e.clientY - r.top) / c.row) - d.dy)), at = x + ":" + y;
        if (at === d.at) return;
        d.at = at; putPlaces(items, d.before, o2); d.it.x = x; d.it.y = y;
        settle(items, d.it, d.before[o2.key(d.it)], o2); o2.show();
      },
      drop: function (e) { if (d && o2.on()) { e.preventDefault(); d.dropped = true; } },
      // A drop elsewhere (two columns: on another card) that the page handled itself.
      dropped: function () { if (d) d.dropped = true; },
      end: function () {
        if (!d) return; var x = d; d = null; x.card.classList.remove("dragging");
        if (x.dropped) { o2.keep(); return; }
        putPlaces(o2.items(), x.before, o2); o2.show();
      }
    };
  }
  window.MLMGridPlace = { span: span, placed: placed, settle: settle, bottom: bottom, slots: slots, dragger: dragger, byPlace: byPlace };
})();
