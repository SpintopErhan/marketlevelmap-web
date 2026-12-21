  // Coinbase premium: Coinbase USD mid over Binance USDT mid (OKX when Binance is not reachable), whatever venue is shown.
  function renderPremium() {
    var el = $("fl-prem"), cb = venues.coinbase, ref = venues.binance && venues.binance.ready && venues.binance.best() ? venues.binance : venues.okx;
    var a = cb && cb.ready && cb.best(), b = ref && ref.ready && ref.best();
    el.hidden = !(a && b); if (el.hidden) return;
    var r = a.mid / b.mid - 1, d = a.mid - b.mid, v = $("fl-prem-v");
    v.textContent = (r >= 0 ? "+" : "−") + pctText(r, 3); v.className = "num " + (r > 0 ? "up" : r < 0 ? "down" : "");
    $("fl-prem-d").textContent = "(" + (d >= 0 ? "+" : "−") + fmtPrice(Math.abs(d)) + " $" + (ref.id === "okx" ? " · OKX" : "") + ")";
  }

