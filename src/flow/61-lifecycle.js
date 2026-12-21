  // ─── Lifecycle ───────────────────────────────────────────────────────────
  function start() {
    trades = []; secs = []; profile = {}; fpData = {}; tpo = { day: 0, src: null, periods: [], loading: false }; opt = { at: 0, rows: [], src: [], spot: 0, exp: "", gen: opt.gen + 1 }; zs = null; liqs = []; oiS = []; heat = []; heatW = []; wideLast = {}; reach = {}; bigs = []; avgQ = {}; curTrades = {}; tradeRing = []; venueK = {}; wallMarks = []; lastMark = {}; started = Date.now(); paused = false;
    if (MARKET === "futures") { lsr = {}; lsrAt = 0; basisS = []; basisBack = []; }
    venues = MARKET === "futures" ? { binance: new BinanceF(base), okx: new OkxF(base), bybit: new BybitF(base) } : { binance: new Binance(base), okx: new Okx(base), coinbase: new Coinbase(base) };
    ORDER.forEach(function (id) { venues[id].connect(); });
    backfill(); if (MARKET === "futures") basisLoad();
    if (cvdX) xStart();
  }
  function stop() { ORDER.forEach(function (id) { if (venues[id]) venues[id].stop(); }); xStop(); }
  // The flow keeps running in a background tab (no pause): coming back just redraws. Inside a personal board the
  // connections close after SUSPEND_MS in the background (a phone locked, the app in the background) and open again,
  // with the history loaded anew, on coming back; a page the system froze meanwhile is restarted the same way.
  var SUSPEND_MS = 3 * 60000, hiddenAt = 0, hideTimer = null, suspended = false;
  document.addEventListener("visibilitychange", function () {
    if (dead || !ladder) return;
    if (document.hidden) {
      hiddenAt = Date.now();
      if (EMBED && !hideTimer) hideTimer = setTimeout(function () { hideTimer = null; stop(); suspended = true; }, SUSPEND_MS);
      return;
    }
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (EMBED && (suspended || (hiddenAt && Date.now() - hiddenAt > SUSPEND_MS))) { suspended = false; stop(); start(); }
    dirty = true; render(); drawHeat();
  });
  window.addEventListener("pagehide", stop);

  function buildDom() {
    var book = $("fl-book-rows"), mid = $("fl-mid");
    ladder = [];
    for (var i = 0; i < ROWS * 2; i++) {
      var el = document.createElement("div"); el.className = "ob-row"; el.hidden = true;
      el.innerHTML = '<i></i><span class="num"></span><span class="num r"></span><span class="num r m"></span>';
      var row = { el: el, bar: el.children[0], p: el.children[1], q: el.children[2], n: el.children[3] };
      ladder.push(row);
      if (i < ROWS) book.insertBefore(el, mid); else book.appendChild(el);
    }
    if (window.ResizeObserver) new ResizeObserver(function () { bookH = book.clientHeight; }).observe(book);
    var tape = $("fl-tape"); tapeRows = [];
    for (var j = 0; j < TAPE_ROWS; j++) {
      var r = document.createElement("div"); r.hidden = true;
      r.innerHTML = '<span class="num v"></span><span class="num"></span><span class="num r"></span><span class="v"></span>';
      tape.appendChild(r); tapeRows.push({ el: r, t: r.children[0], p: r.children[1], q: r.children[2], v: r.children[3] });
    }
    $("fl-group").addEventListener("change", function () { stepIdx = +this.value; step = steps[stepIdx]; render(); });
    var xb = $("fl-cvdx"); xb.setAttribute("aria-pressed", String(cvdX));
    xb.addEventListener("click", function () {
      cvdX = !cvdX; this.setAttribute("aria-pressed", String(cvdX)); try { localStorage.setItem("mlm-flow-cvdx", cvdX ? "1" : "0"); } catch (e) {}
      if (cvdX) xStart(); else { xStop(); xsecs = []; } dirty = true; render();
    });
    $("fl-venue").addEventListener("change", function () { mode = this.value; render(); });
    $("fl-int").addEventListener("click", function (e) { var b = e.target.closest("button[data-s]"); if (!b) return; cvdInt = +b.dataset.s; seg(this, b); render(); });
    $("fl-fp-int").addEventListener("click", function (e) { var b = e.target.closest("button[data-m]"); if (!b) return; fpMin = +b.dataset.m; seg(this, b); dirty = true; render(); });
    $("fl-opt-exp").addEventListener("change", function () { dirty = true; renderOpt(); });
    $("fl-big").addEventListener("click", function (e) { var b = e.target.closest("button[data-x]"); if (!b) return; tapeMin = +b.dataset.x; seg(this, b); render(); });
    function seg(box, b) { box.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); }
    window.addEventListener("resize", function () { dirty = true; render(); });
    new MutationObserver(function () { dirty = true; render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  function applyWords() {
    QA("#fl-heat-vpd button").forEach(function (b) { b.textContent = fill(w().vpD, { d: b.dataset.d }); });
    var vdl = $("fl-heat-vpd"); if (vdl) vdl.setAttribute("aria-label", w().vpDays);
    var t = w();
    QA("[data-fl]").forEach(function (el) { var v = t[el.dataset.fl]; if (typeof v === "string") el.textContent = v; });
    var all = Q1('#fl-venue option[value="all"]'); if (all) all.textContent = MARKET === "futures" ? t.venueAllF : t.venueAll;
    if (MARKET === "futures") { var sb = Q1('[data-fl="sub"]'); if (sb) sb.textContent = t.subF; var nt = Q1('.fl-foot'); if (nt) nt.textContent = t.noteF; }
    var pr = $("fl-prem"); if (pr) pr.title = t.premTitle;
    var hb = $("fl-help-btn"); if (hb) hb.textContent = HELP_BTN[lang()];
    QA(".ed").forEach(function (ed) { ed.querySelector("select").title = t.editSize; ed.querySelector('[data-d="-1"]').title = t.editUp; ed.querySelector('[data-d="1"]').title = t.editDown; ed.querySelector("[data-x]").title = t.editHide; });
    if (layout) renderEditBar();
    QA(".heat-legend .fut").forEach(function (e) { e.hidden = MARKET !== "futures"; });
    var hn = $("fl-heat-note"); if (hn) hn.textContent = fill(t.heatNote, { liq: MARKET === "futures" ? t.heatLiq : "" });
    var hf = $("fl-heat-fs"), hc = $("c-heat"); if (hf) hf.textContent = hc && hc.classList.contains("fs") ? t.heatExit : t.heatFull;
    if (!EMBED) document.title = "MarketLevelMap — " + (base ? base + " · " : "") + t.title;
    if (ladder) { dirty = true; render(); }
  }

  // Zones of the latest Critical Zones analysis of this asset (timeframe chosen on the page; 1D first).
  // Zones of the latest Critical Zones analyses of this asset: all timeframes together (default) or one. Each zone
  // carries its timeframe; zones of different timeframes that overlap get the list of them (conf) and are drawn
  // stronger. The choice is remembered in this browser.
  function loadZones(entries) {
    var sel = $("fl-ztf"), cz = entries.filter(function (e) { return MarketUI.methodOf(e) === "cz" && e.report; }).sort(MarketUI.byTimeframe);
    sel.textContent = "";
    if (!cz.length) { $("fl-zsrc").textContent = w().noZones; $("fl-zsrc").dataset.fl = "noZones"; sel.hidden = true; return; }
    var all = document.createElement("option"); all.value = "all"; all.dataset.fl = "zoneAll"; all.textContent = w().zoneAll; sel.appendChild(all);
    cz.forEach(function (e) { var o = document.createElement("option"); o.value = e.publicationId; o.textContent = MarketUI.timeframeOf(e).toUpperCase(); sel.appendChild(o); });
    var saved = null; try { saved = localStorage.getItem("mlm-flow-ztf"); } catch (e) {}
    var pickTf = saved || "all", pick = pickTf === "all" ? null : cz.filter(function (e) { return MarketUI.timeframeOf(e).toLowerCase() === pickTf; })[0];
    sel.value = pick ? pick.publicationId : "all";
    var reports = {}, my = 0;
    function get(e) { return reports[e.publicationId] || (reports[e.publicationId] = fetch(e.report.url, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })); }
    function norm(rep, tf) {
      return (rep && !rep.locked && Array.isArray(rep.zones) ? rep.zones : []).map(function (z) { var a = Number(z.low), b = Number(z.high); return { low: Math.min(a, b), high: Math.max(a, b), type: z.type === "support" ? "support" : "resistance", tf: tf }; })
        .filter(function (z) { return z.low > 0 && z.high > 0; });
    }
    function apply(list, reps) {
      list.forEach(function (z) { var tfs = {}; list.forEach(function (o) { if (o.high >= z.low && o.low <= z.high) tfs[o.tf] = 1; }); z.conf = Object.keys(tfs).sort(function (a, b) { return MarketUI.tfRank(a.toLowerCase()) - MarketUI.tfRank(b.toLowerCase()); }); });
      list.forEach(function (z) { z.reportType = z.type; });
      zones = list; zs = null;
      var src = $("fl-zsrc"); delete src.dataset.fl;
      var last = reps.map(function (r) { return r && r.analyzedAt; }).filter(Boolean).sort().pop();
      src.textContent = fill(w().zonesFrom, { date: last ? MarketUI.date(last) : "—" });
      dirty = true; render(); if (typeof drawHeat === "function") drawHeat();
    }
    function load() {
      var id = ++my, list = sel.value === "all" ? cz : cz.filter(function (e) { return e.publicationId === sel.value; });
      zoneTf = sel.value === "all" || !list[0] ? "all" : MarketUI.timeframeOf(list[0]).toLowerCase(); if (typeof drawHeat === "function") drawHeat();
      Promise.all(list.map(get)).then(function (reps) {
        if (id !== my) return;
        var zs2 = []; reps.forEach(function (rep, k) { zs2 = zs2.concat(norm(rep, MarketUI.timeframeOf(list[k]).toUpperCase())); });
        apply(zs2, reps);
      });
    }
    sel.onchange = function () { var e = cz.filter(function (x) { return x.publicationId === sel.value; })[0]; try { localStorage.setItem("mlm-flow-ztf", e ? MarketUI.timeframeOf(e).toLowerCase() : "all"); } catch (_) {} load(); };
    load();
  }

  function gate(user) {
    var t = w(), box = $("fl-gate"), msg = $("fl-gate-msg"), link = $("fl-gate-link");
    box.hidden = false;
    if (!user) { msg.dataset.fl = "gateGuest"; link.dataset.fl = "signIn"; link.href = "/api/auth/google/start?return=" + encodeURIComponent(location.pathname + location.search); }
    else { msg.dataset.fl = "gateMember"; link.dataset.fl = "profile"; link.href = "/account"; }
    msg.textContent = t[msg.dataset.fl]; link.textContent = t[link.dataset.fl];
  }

  // Images (README "Section images"): the heatmap's "Download image" draws the heatmap, the volume profile and the
  // CVD together, in their places on the board (hidden ones left out), with the asset, market, exchanges and time as
  // the title; the scanner has its own button. The depth, the trades, the order book, the flow in the zone and the big
  // trades are not in any image (replaced the 1600×900 "Save PNG", 29 Nov 2026).
  function stamp() { var d = new Date(); return d.toISOString().slice(0, 10) + " " + d.toISOString().slice(11, 16) + " UTC"; }
  function shootFlow(btn) {
    if (!window.SectionPng) return;
    var t = w(), vsel = $("fl-venue"), venues = vsel && vsel.options[vsel.selectedIndex] ? vsel.options[vsel.selectedIndex].textContent : "";
    btn.innerHTML = '<span></span>'; // the module writes its "Preparing…" into the last child
    SectionPng.shootMany({ elements: [$("c-heat"), $("c-vp"), $("c-cvd")], name: "live-flow-" + (base || "asset").toLowerCase() + "-" + MARKET, button: btn,
      title: (base || "") + " · " + t.title + " · " + (MARKET === "futures" ? t.futures : t.spot) + (venues ? " · " + venues : "") + " · " + stamp() })
      .catch(function () {}).then(function () { setTimeout(function () { btn.textContent = w().pngBtn; }, 2600); });
  }
  function setupImages() {
    if (!window.SectionPng) return;
    $("c-lmap").pngTitle = function () {
      var t = w(), d = Q1("#fl-lmap-d button[aria-pressed=true]");
      return (base || "") + " · " + t.lmap + " · " + t.futures + (d ? " · " + d.textContent.trim() : "") + (lm.src.length ? " · " + lm.src.join(" + ") : "") + " · " + stamp();
    };
    $("c-scan").pngTitle = function () {
      var t = w(), tf = Q1("#sc-tf button[aria-pressed=true]"), name = Q1("#c-scan h2>span:first-child");
      return (name ? name.textContent.trim() : "") + " · " + (MARKET === "futures" ? t.futures : t.spot) + (tf ? " · " + tf.textContent.trim() : "") + " · " + stamp();
    };
  }
  function boot() {
    var q = new URLSearchParams(location.search), asset = String(OPTS.asset || q.get("asset") || "BTCUSDT").toUpperCase().replace(/[^A-Z0-9]/g, "");
    var m = /^([A-Z0-9]{2,15})USDT$/.exec(asset);
    base = m ? m[1] : "";
    if (base && !EMBED) try { localStorage.setItem("mlm-flow-last", JSON.stringify({ asset: asset, market: MARKET })); } catch (e) {}
    $("fl-asset").textContent = base || asset;
    $("lang").addEventListener("change", function () { setTimeout(applyWords, 0); });
    applyWords();
    var ready = window.MLMAccount ? MLMAccount.ready : Promise.resolve(null);
    ready.then(function (user) {
      var member = !!(user && (user.status === "approved" || user.isAdmin));
      if (!member) { gate(user); return; }
      if (!base) { $("fl-gate").hidden = false; $("fl-gate-msg").dataset.fl = "notCrypto"; $("fl-gate-msg").textContent = w().notCrypto; $("fl-gate-link").hidden = true; return; }
      $("fl-app").hidden = false; $("fl-ctl").hidden = false;
      setupImages();
      setupMarket(asset);
      if (dead) return;
      buildDom(); start(); setInterval(render, 250); setupHeat(); if (MARKET === "futures") setupLmap(); setupHelp();
      fetch("/api/publication", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (body) {
        var entries = (body && body.entries) || [], assets = {};
        entries.forEach(function (e) { var a = MarketUI.assetOf(e); if (/^[A-Z0-9]{2,15}USDT$/.test(a)) assets[a] = 1; });
        assets[asset] = 1;
        // Every crypto pair with candles too, with or without analysis (README "Assets without analysis"); tokenized
        // stocks have no exchange stream and stay out.
        MarketUI.catalog().then(function (cat) {
          Object.keys(cat || {}).forEach(function (a) { if (/^[A-Z0-9]{2,15}USDT$/.test(a)) assets[a] = 1; });
          fillAssets();
        });
        var sel = $("fl-asset-sel");
        function fillAssets() {
          sel.textContent = "";
          Object.keys(assets).sort(MarketUI.byPopularity).forEach(function (a) { var o = document.createElement("option"); o.value = a; o.textContent = a; if (a === asset) o.selected = true; sel.appendChild(o); });
        }
        fillAssets();
        sel.onchange = function () { location.search = "?asset=" + encodeURIComponent(sel.value) + (MARKET === "futures" ? "&market=futures" : ""); };
        loadZones(entries.filter(function (e) { return MarketUI.assetOf(e) === asset; }));
      }).catch(function () {});
    });
  }
  // Spot | Futures switch (a new session: the page reloads with ?market=futures), venue list and futures panels.
  function setupMarket(asset) {
    var fut = MARKET === "futures";
    if (!EMBED) document.documentElement.dataset.market = MARKET;
    $("fl-market").querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.m === MARKET));
      b.addEventListener("click", function () { if (b.dataset.m !== MARKET) location.search = "?asset=" + encodeURIComponent(asset) + (b.dataset.m === "futures" ? "&market=futures" : ""); });
    });
    var sel = $("fl-venue"); sel.textContent = "";
    ["all"].concat(ORDER).forEach(function (id) { var o = document.createElement("option"); o.value = id; o.textContent = id === "all" ? (fut ? w().venueAllF : w().venueAll) : NAME[id]; sel.appendChild(o); });
    $("ff-ctx").hidden = !fut; $("ff-panels").hidden = !fut;
    if (EMBED) setupEmbed(); else setupBoard();
    applyWords();
  }
  // Library pages for each help section (content/library/concepts, category "Order flow").
  var LIB = {
    "order-book": { tr: "emir-defteri-ve-likidite", en: "order-book-and-liquidity", ntr: "Emir defteri ve likidite", nen: "Order book and liquidity" },
    "cvd": { tr: "cvd-kumulatif-hacim-farki", en: "cvd", ntr: "CVD", nen: "CVD" },
    "heatmap": { tr: "likidite-isi-haritasi", en: "liquidity-heatmap", ntr: "Likidite ısı haritası", nen: "Liquidity heatmap" },
    "funding": { tr: "fonlama-orani", en: "funding-rate", ntr: "Fonlama oranı", nen: "Funding rate" },
    "oi": { tr: "acik-pozisyon", en: "open-interest", ntr: "Açık pozisyon", nen: "Open interest" },
    "liq": { tr: "likidasyonlar", en: "liquidations", ntr: "Likidasyonlar", nen: "Liquidations" },
    "lmap": { tr: "likidasyon-haritasi", en: "liquidation-map", ntr: "Likidasyon haritası", nen: "Liquidation map" },
    "vp": { tr: "hacim-profili", en: "volume-profile", ntr: "Hacim profili", nen: "Volume profile" },
    "footprint": { tr: "footprint-grafik", en: "footprint-chart", ntr: "Footprint", nen: "Footprint" },
    "tpo": { tr: "tpo-profili", en: "tpo-profile", ntr: "TPO profili", nen: "TPO profile" },
    "lsr": { tr: "long-short-orani", en: "long-short-ratio", ntr: "Long/short oranı", nen: "Long/short ratio" },
    "basis": { tr: "spot-vadeli-fark", en: "spot-perp-basis", ntr: "Spot–vadeli fark", nen: "Spot–perp basis" },
    "options": { tr: "opsiyon-verisi", en: "options-data", ntr: "Opsiyon verisi", nen: "Options data" },
    "premium": { tr: "coinbase-primi", en: "coinbase-premium", ntr: "Coinbase primi", nen: "Coinbase premium" },
    "guide": { tr: "canli-akisi-okumak", en: "reading-the-live-flow", ntr: "Canlı akışı okumak (rehber)", nen: "Reading the live flow (guide)" }
  };
  // Help sections and their library links come from the panels (PANEL: help, lib); the intro (linked to the
  // "Reading the live flow" guide page) and the Coinbase premium (spot, above the board) are not panels.
  function helpLib(key) { if (key === "intro") return ["guide"]; if (key === "prem") return ["premium"]; for (var k in PANEL) if (PANEL[k].help === key) return PANEL[k].lib || []; return []; }
  function helpShown(key) { if (key === "intro") return true; if (key === "prem") return MARKET === "spot"; for (var k in PANEL) if (PANEL[k].help === key) return true; return false; }
  var helpLoading = null;
  function loadHelp() {
    if (HELP) return Promise.resolve(HELP);
    return helpLoading || (helpLoading = fetch(HELP_URL).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (h) { HELP = h; return h; }, function (e) { helpLoading = null; throw e; }));
  }
  function openHelp(key) { loadHelp().then(function () { showHelp(key); }, function () {}); }
  function showHelp(key) {
    var h = HELP[lang()], dlg = $("fl-help"), body = $("fl-help-body");
    $("fl-help-title").textContent = h.title; $("fl-help-close").textContent = h.close; $("fl-help-foot").textContent = h.foot;
    body.textContent = "";
    h.s.forEach(function (x) {
      if (!helpShown(x[0])) return;
      var sec = document.createElement("section"); sec.id = "help-" + x[0];
      var t = document.createElement("h3"); t.textContent = x[1]; var p = document.createElement("p"); p.textContent = x[2];
      sec.appendChild(t); sec.appendChild(p);
      helpLib(x[0]).forEach(function (id) {
        var lib = LIB[id]; if (!lib) return;
        var a = document.createElement("a"); a.className = "help-lib"; a.href = (lang() === "tr" ? "/tr/kutuphane/" : "/en/library/") + lib[lang()] + "/"; a.target = "_blank"; a.rel = "noopener";
        a.textContent = (lang() === "tr" ? "Kütüphanede: " : "In the library: ") + lib["n" + lang()] + " →"; sec.appendChild(a);
      });
      body.appendChild(sec);
    });
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute("open", "");
    var target = key && body.querySelector("#help-" + key);
    body.querySelectorAll("section").forEach(function (x) { x.classList.toggle("hl", x === target); });
    if (target) target.scrollIntoView({ block: "start" }); else body.scrollTop = 0;
  }
  function setupHelp() {
    // Inside a board the dialog lives in the page (the markup copy is never shown).
    if (EMBED) document.body.appendChild($("fl-help"));
    var btn = $("fl-help-btn"); btn.hidden = false;
    btn.addEventListener("click", function () { openHelp(); });
    PANEL_KEYS.forEach(function (k) {
      var p = PANEL[k]; if (!p.help) return;
      var card = $(p.card), span = card && card.querySelector("h2>span:first-child"); if (!span) return;
      var q = document.createElement("button"); q.type = "button"; q.className = "q"; q.textContent = "?"; q.setAttribute("aria-label", HELP_BTN[lang()]);
      q.addEventListener("click", function () { openHelp(p.help); }); span.parentNode.insertBefore(q, span.nextSibling);
    });
    var pr = $("fl-prem"); if (pr) { var q = document.createElement("button"); q.type = "button"; q.className = "q"; q.textContent = "?"; q.addEventListener("click", function () { openHelp("prem"); }); pr.appendChild(q); }
    $("fl-help-close").addEventListener("click", function () { var d = $("fl-help"); if (d.close) d.close(); else d.removeAttribute("open"); });
    $("fl-help").addEventListener("click", function (e) { if (e.target === this && this.close) this.close(); });
  }
