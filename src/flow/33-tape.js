  function renderTape() {
    var t = w(), sel = selected(), avg = {}, n = {};
    var list = trades.filter(function (x) { return sel.indexOf(x.v) > -1; });
    list.slice(-500).forEach(function (x) { avg[x.v] = (avg[x.v] || 0) + x.q; n[x.v] = (n[x.v] || 0) + 1; });
    Object.keys(avg).forEach(function (k) { avg[k] /= n[k]; });
    var recent = list.slice(-200), bv = 0, sv = 0;
    recent.forEach(function (x) { if (x.buy) bv += x.q; else sv += x.q; });
    var tot = bv + sv;
    var u = tapeUi;
    put(u, "split", tot ? (bv / tot).toFixed(3) : "0.5", function (v) { $("fl-split-b").style.flex = v; $("fl-split-s").style.flex = String(1 - v); });
    text(u, "bt", $("fl-split-bt"), fill(t.buys, { p: tot ? pctText(bv / tot, 0) : "—" })); text(u, "st", $("fl-split-st"), fill(t.sells, { p: tot ? pctText(sv / tot, 0) : "—" }));
    text(u, "n", $("fl-split-n"), fill(t.lastN, { n: recent.length }));
    var shown = [];
    for (var i = list.length - 1; i >= 0 && shown.length < TAPE_ROWS; i--) { var x = list[i], r = avg[x.v] ? x.q / avg[x.v] : 1; if (r >= tapeMin) shown.push({ x: x, r: r }); }
    // A row is rewritten only when it now shows another trade (or the same one crossed the 5× mark, or the language
    // changed the number format).
    var loc = locale();
    tapeRows.forEach(function (row, i) {
      var it = shown[i]; show(row, "on", row.el, !!it); if (!it) return;
      var x = it.x, big = it.r >= 5;
      if (row.x === x && row.big === big && row.loc === loc) return;
      row.x = x; row.big = big; row.loc = loc;
      var d = new Date(x.t), cls = x.buy ? "b" : "s";
      row.el.className = big ? "big" : "";
      row.t.textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0") + "." + String(d.getMilliseconds()).padStart(3, "0");
      row.p.textContent = fmtPrice(x.p); row.p.className = "num " + cls;
      row.q.textContent = fmtSize(x.q); row.q.className = "num r " + cls;
      row.v.textContent = SHORT[x.v];
    });
    show(u, "wait", $("fl-tape-wait"), shown.length === 0);
  }

  panel("tape", { card: "c-tape", sizes: ["1x1", "1x2", "2x1", "2x2"], jobs: [[250, renderTape]], help: "tape", lib: ["cvd"] });
