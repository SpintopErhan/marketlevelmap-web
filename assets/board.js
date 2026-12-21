/* Personal board (README "Personal board"): a member's own boards of tools from across the site.
   - Up to 5 boards; each carries the PC mark, the Mobile mark or both. Computers show the PC boards as tabs; phones
     and tablets (touch devices, also in "desktop site" mode) show only the one Mobile board, without tabs.
   - Only the open board is drawn; switching boards closes the tools of the one left.
   - The boards are kept with the account (/api/auth/board, D1) and a copy in this browser ("mlm-board-v1"): the
     newer copy wins, as the chart drawings do.
   - The same rules as functions/_shared/board-rules.js: 5 boards, the Mobile mark on one board, 24 tools a board,
     one market heat map a board, 3 live flows in the whole account (one asset and market is one flow; on several
     boards it is still one) and a flow once a board.
   - Live flows (stage 2): each flow runs once on the page, in a frame with the live flow page's panels only
     (flow.html?embed=board), from the page's opening on: its connections and history go on while another board is
     open. The frame lies over its card on the open board and is not drawn otherwise; on phones only the Mobile
     board's flows run. The flow page closes the connections a few minutes after the page goes to the background.
   Tools: TOOLS below, each { sizes, size, cfg, single, mount(card, item) → { destroy } }. Needs MarketUI, LiveChart,
   MLMQuotes (assets/quotes.js), HeatMap. */
(function () {
  "use strict";
  var KEY = "mlm-board-v1", MAX_BOARDS = 5, MAX_ITEMS = 24, TFS = ["1h", "4h", "1d", "1w"];
  var WORDS = {
    en: {
      loading: "Loading…", gateGuest: "My board is for members. Sign in to apply.", gatePending: "My board opens once your membership is approved.",
      signIn: "Sign in", profile: "Your profile", newBoard: "New board", addTool: "Add tool", edit: "Edit", done: "Done", settings: "Board settings",
      boardN: "Board {n}", firstBoard: "My board", mobileMark: "Mobile", pcMark: "PC",
      chart: "Analysis chart", chartDesc: "Candles with the zones of the asset's Critical Zones analysis and the live price.",
      table: "Market table", tableDesc: "Live prices with the 24-hour, week and month changes and the distance to the all-time high.",
      heat: "Market heat map", heatDesc: "Every asset by size and change: live, yesterday, last week, last month.",
      heatThere: "This board already has the heat map.", full: "A board holds at most 24 tools.",
      flow: "Live flow", flowDesc: "Order book, CVD, trades and the other live flow panels of one asset, spot or futures.",
      market: "Market", spot: "Spot", futures: "Futures", panels: "Panels", flowNoPanels: "Choose at least one panel.",
      flowLimit: "Your account can run at most 3 live flows (now: {list}). The same flow can be added to other boards too.",
      flowDup: "This flow is already on this board.", flowUsed: "Live flows in your account: {n} of 3. A flow on several boards counts once.",
      flowOnlyCrypto: "Live flow is available for crypto assets only.", connecting: "Connecting…",
      later: "In the next stages", laterMore: "ETF flows, Fed, market context, weekly events, monthly returns, stablecoins",
      open: "Open on its page", toolSettings: "Tool settings", remove: "Remove", left: "Move left", right: "Move right", size: "Size", drag: "Drag to move",
      asset: "Asset", tf: "Timeframe", group: "Assets", groupCrypto: "Crypto", groupStocks: "Tokenized stocks", groupAll: "All", rows: "Rows", rowsAll: "All",
      noAnalysis: "no analysis", chartFail: "The chart could not be loaded.", noQuotes: "Waiting for live prices…",
      colAsset: "Asset", colPrice: "Price", col24h: "24h", colWeek: "Week", colMonth: "Month", colAth: "From ATH",
      name: "Name", pcLabel: "Show on computers (PC)", mobileLabel: "Show on phones and tablets (Mobile)",
      mobileNote: "Only this board is displayed on mobile devices. Live flow data requires a continuous connection and may increase battery consumption and mobile data usage. When the device is locked or the app moves to the background, connections are suspended shortly afterwards and restored automatically when you return to the page.",
      mobileMoved: "The Mobile mark moves to this board from \"{name}\".", needMark: "Choose PC, Mobile or both.", needName: "Enter a name.",
      deleteBoard: "Delete board", deleteConfirm: "Delete \"{name}\" and its tools?", lastBoard: "The last board cannot be deleted.", save: "Save", cancel: "Cancel",
      maxBoards: "You can have at most 5 boards.", chooseTitle: "Choose the board for this device", chooseText: "Phones and tablets show one board: the one with the Mobile mark. Choose which one.",
      chooseBtn: "Show on this device", syncFail: "Your board could not be saved to your account; it is kept in this browser and saved again later.",
      note: "Your boards are kept with your account, so every device shows the same boards. Computers show the boards marked PC; phones and tablets show the one marked Mobile."
    },
    tr: {
      loading: "Yükleniyor…", gateGuest: "Panom üyelere özeldir. Başvurmak için giriş yapın.", gatePending: "Panom, üyeliğiniz onaylandığında açılır.",
      signIn: "Giriş yap", profile: "Profiliniz", newBoard: "Yeni pano", addTool: "Araç ekle", edit: "Düzenle", done: "Bitti", settings: "Pano ayarları",
      boardN: "Pano {n}", firstBoard: "Panom", mobileMark: "Mobil", pcMark: "PC",
      chart: "Analiz grafiği", chartDesc: "Varlığın Kritik Bölgeler analizinin bölgeleriyle mumlar ve canlı fiyat.",
      table: "Piyasa tablosu", tableDesc: "Canlı fiyatlar; 24 saat, hafta ve ay değişimi, zirveye uzaklık.",
      heat: "Piyasa ısı haritası", heatDesc: "Tüm varlıklar büyüklük ve değişimle: canlı, dün, geçen hafta, geçen ay.",
      heatThere: "Bu panoda ısı haritası zaten var.", full: "Bir panoda en çok 24 araç olabilir.",
      flow: "Canlı akış", flowDesc: "Bir varlığın emir defteri, CVD, işlemler ve diğer canlı akış panelleri; spot ya da vadeli.",
      market: "Piyasa", spot: "Spot", futures: "Vadeli", panels: "Paneller", flowNoPanels: "En az bir panel seçin.",
      flowLimit: "Hesabınızda en çok 3 canlı akış çalışabilir (şu an: {list}). Aynı akışı başka panolara da ekleyebilirsiniz.",
      flowDup: "Bu akış bu panoda zaten var.", flowUsed: "Hesabınızdaki canlı akışlar: {n} / 3. Birden çok panodaki aynı akış bir kez sayılır.",
      flowOnlyCrypto: "Canlı akış yalnızca kripto varlıklar için vardır.", connecting: "Bağlanıyor…",
      later: "Sonraki aşamalarda", laterMore: "ETF akışları, Fed, piyasa bağlamı, haftalık olaylar, aylık getiriler, stablecoin'ler",
      open: "Kendi sayfasında aç", toolSettings: "Araç ayarları", remove: "Kaldır", left: "Sola taşı", right: "Sağa taşı", size: "Boyut", drag: "Taşımak için sürükleyin",
      asset: "Varlık", tf: "Zaman dilimi", group: "Varlıklar", groupCrypto: "Kripto", groupStocks: "Tokenize hisseler", groupAll: "Tümü", rows: "Satır", rowsAll: "Tümü",
      noAnalysis: "analiz yok", chartFail: "Grafik yüklenemedi.", noQuotes: "Canlı fiyatlar bekleniyor…",
      colAsset: "Varlık", colPrice: "Fiyat", col24h: "24s", colWeek: "Hafta", colMonth: "Ay", colAth: "Zirveden",
      name: "Ad", pcLabel: "Bilgisayarda göster (PC)", mobileLabel: "Telefon ve tablette göster (Mobil)",
      mobileNote: "Mobil cihazlarda yalnızca bu pano görüntülenir. Canlı akış verileri sürekli bağlantı gerektirdiğinden pil tüketimini ve mobil veri kullanımını artırabilir. Cihaz kilitlendiğinde veya uygulama arka plana alındığında bağlantılar kısa süre sonra askıya alınır; sayfaya dönüldüğünde otomatik olarak yeniden kurulur.",
      mobileMoved: "Mobil işareti \"{name}\" panosundan bu panoya geçer.", needMark: "PC, Mobil ya da ikisini seçin.", needName: "Bir ad yazın.",
      deleteBoard: "Panoyu sil", deleteConfirm: "\"{name}\" panosu ve araçları silinsin mi?", lastBoard: "Son pano silinemez.", save: "Kaydet", cancel: "Vazgeç",
      maxBoards: "En çok 5 pano kurabilirsiniz.", chooseTitle: "Bu cihazda gösterilecek panoyu seçin", chooseText: "Telefon ve tabletler tek bir pano gösterir: Mobil işaretli olanı. Hangisi olacağını seçin.",
      chooseBtn: "Bu cihazda göster", syncFail: "Panonuz hesabınıza kaydedilemedi; bu tarayıcıda saklanıyor ve daha sonra yeniden kaydedilecek.",
      note: "Panolarınız hesabınızda saklanır; her cihazda aynı panolar görünür. Bilgisayarlar PC işaretli panoları, telefon ve tabletler Mobil işaretli panoyu gösterir."
    }
  };
  function lang() { return document.documentElement.lang === "tr" ? "tr" : "en"; }
  function w() { return WORDS[lang()]; }
  function fill(s, o) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function uid() { return Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, "a").padEnd(8, "a"); }
  var ICON = {
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>'
  };

  // ---- Device: phones and tablets show the Mobile board only. A touch screen as the main input (no hover) holds even
  // when the browser asks for the desktop site; Chromium's userAgentData.mobile and the iPad's touch points add to it.
  // An app installed on a computer (PWA) is a computer.
  function isMobileDevice() {
    try {
      if (navigator.userAgentData && navigator.userAgentData.mobile) return true;
      if (matchMedia("(pointer: coarse) and (hover: none)").matches) return true;
      if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return true;
      return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    } catch (e) { return false; }
  }
  var MOBILE = isMobileDevice();

  // ---- Shared data: the publication (which assets have a Critical Zones analysis, and the report addresses) and the
  // asset list (every pair with candles).
  var pub = null, analysed = {}, assets = [], reports = {};
  var ready = Promise.all([
    fetch("/api/publication", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    MarketUI.catalog().catch(function () { return {}; })
  ]).then(function (res) {
    pub = res[0] || { entries: [] };
    var seen = {};
    (pub.entries || []).forEach(function (e) { var a = MarketUI.assetOf(e); if (MarketUI.methodOf(e) === "cz" && /^[A-Z0-9]{2,20}$/.test(a) && e.report) seen[a] = 1; });
    analysed = Object.assign({}, seen);
    Object.keys(res[1] || {}).forEach(function (a) { if (/^[A-Z0-9]{2,20}$/.test(a)) seen[a] = seen[a] || 2; });
    assets = Object.keys(seen).sort(MarketUI.byPopularity);
  });
  function entryOf(sym, tf) { return (pub.entries || []).filter(function (e) { return e.report && MarketUI.methodOf(e) === "cz" && MarketUI.assetOf(e) === sym && MarketUI.timeframeOf(e).toLowerCase() === tf; })[0] || null; }
  function reportOf(e) { if (!e || !e.report) return Promise.resolve(null); var u = e.report.url; if (!reports[u]) reports[u] = fetch(u, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return reports[u]; }
  // Live prices: one feed for the whole page (assets/quotes.js); tools listen to its "mlm-quotes" event.
  function quote(sym) { return window.MLMQuotes ? MLMQuotes.get(sym) : null; }

  // ---- Tools -----------------------------------------------------------------------------------------------------
  var TOOLS = {
    chart: { sizes: ["1x1", "2x1", "2x2", "3x2", "4x1", "4x2"], size: "2x2", cfg: function () { return { asset: "BTCUSDT", tf: "4h" }; }, mount: mountChart, href: function (c) { return "bulletin?asset=" + encodeURIComponent(c.asset) + "&tf=" + c.tf; } },
    table: { sizes: ["1x1", "1x2", "2x1", "2x2", "4x1"], size: "2x1", cfg: function () { return { group: "crypto", rows: 10 }; }, mount: mountTable, href: function () { return "index.html"; } },
    heat: { sizes: ["2x1", "2x2", "3x2", "4x1", "4x2"], size: "2x2", single: true, cfg: function () { return {}; }, mount: mountHeat, href: function () { return "market-map"; } },
    flow: { sizes: ["1x1", "1x2", "2x1", "2x2", "2x3", "3x2", "3x3", "4x1", "4x2", "4x3"], size: "2x2", cfg: function () { return { asset: "BTCUSDT", market: "spot", panels: ["cvd", "book", "tape"] }; }, mount: mountFlow, href: function (c) { return "flow?asset=" + encodeURIComponent(c.asset) + (c.market === "futures" ? "&market=futures" : ""); } }
  };
  var TOOL_ORDER = ["chart", "table", "heat", "flow"];
  // The live flow page's panels (src/flow, panel()): key → [en, tr]; the last four are futures only.
  var FLOW_PANELS = {
    cvd: ["CVD", "CVD"], book: ["Order book", "Emir defteri"], tape: ["Time & Sales", "Gerçekleşen işlemler"], depth: ["Depth", "Derinlik"],
    heat: ["Liquidity heatmap", "Likidite ısı haritası"], vp: ["Session volume profile", "Oturum hacim profili"], zf: ["Flow in the zone", "Bölgede akış"],
    fp: ["Footprint", "Footprint"], tpo: ["TPO profile", "TPO profili"], opt: ["Options", "Opsiyonlar"], big: ["Big trades", "Büyük işlemler"], scan: ["Scanner", "Tarayıcı"],
    liq: ["Liquidations", "Likidasyonlar"], fund: ["Funding and open interest", "Fonlama ve açık pozisyon"], lsb: ["Long/short and basis", "Long/short ve baz"], lmap: ["Liquidation map", "Likidasyon haritası"]
  };
  var FUTURES_ONLY = { liq: 1, fund: 1, lsb: 1, lmap: 1 };
  function flowPanels(market) { return Object.keys(FLOW_PANELS).filter(function (k) { return market === "futures" || !FUTURES_ONLY[k]; }); }
  function flowKey(c) { return c.asset + ":" + (c.market === "futures" ? "futures" : "spot"); }
  function flowLabel(key) { var p = key.split(":"); return MarketUI.baseOf(p[0]) + " " + w()[p[1]].toLowerCase(); }
  function isFlowAsset(a) { return /^[A-Z0-9]{2,15}USDT$/.test(a); }

  function mountChart(card, item) {
    var c = item.cfg, gen = 0, ctl = null, digits = null, body = card.body;
    var head = card.extra, price = el("span", "bd-price"), tfs = el("div", "bd-tfs");
    tfs.setAttribute("role", "group");
    TFS.forEach(function (tf) {
      var b = el("button", "", tf.toUpperCase()); b.type = "button"; b.dataset.tf = tf;
      b.addEventListener("click", function () { if (c.tf === tf) return; c.tf = tf; changed(); draw(); });
      tfs.appendChild(b);
    });
    head.appendChild(tfs); head.appendChild(price);
    var msg = el("div", "bd-msg"); body.appendChild(msg);
    function paint() {
      var d = quote(c.asset); price.textContent = ""; if (!d) return;
      if (digits == null) digits = MarketUI.digitsFor(d.price);
      price.textContent = MarketUI.price(d.price, digits);
      var ch = d.live ? d.price / d.live - 1 : NaN, s = el("small", MarketUI.signClass(ch), isFinite(ch) ? MarketUI.pct(ch) : ""); price.appendChild(s);
      if (ctl) ctl.setLivePrice(d.price);
    }
    function zones(my) { reportOf(entryOf(c.asset, c.tf)).then(function (rep) { if (my !== gen || !ctl) return; ctl.setZones(rep && !rep.locked && Array.isArray(rep.zones) ? rep.zones : []); }); }
    function draw() {
      var my = ++gen; digits = null;
      card.setPills([MarketUI.baseOf(c.asset)]); card.setHref(TOOLS.chart.href(c));
      tfs.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tf === c.tf)); });
      paint();
      if (ctl && ctl.reload) {
        ctl.reload(c.tf, { pair: c.asset, decimalsFor: MarketUI.digitsFor }).then(function () { if (my !== gen) return; msg.hidden = true; zones(my); paint(); })
          .catch(function () { if (my === gen) { msg.textContent = w().chartFail; msg.hidden = false; } });
        return;
      }
      msg.textContent = w().loading; msg.hidden = false;
      var slot = el("div", "bd-chart"); body.appendChild(slot);
      ready.then(function () { return LiveChart.show(slot, { pair: c.asset, timeframe: c.tf, decimalsFor: MarketUI.digitsFor }); }).then(function (x) {
        if (my !== gen || destroyed) { x.destroy(); slot.remove(); return; }
        ctl = x; msg.hidden = true; if (ctl.setIndicators) ctl.setIndicators({ ema: false }); zones(my); paint();
      }).catch(function () { if (my === gen) { slot.remove(); msg.textContent = w().chartFail; msg.hidden = false; } });
    }
    var destroyed = false;
    function onQuotes() { paint(); }
    document.addEventListener("mlm-quotes", onQuotes);
    var langObs = new MutationObserver(function () { if (ctl && ctl.setLocale) ctl.setLocale(); paint(); });
    langObs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    draw();
    return {
      update: function () { ctl && ctl.destroy(); ctl = null; body.querySelectorAll(".bd-chart").forEach(function (x) { x.remove(); }); draw(); },
      destroy: function () { destroyed = true; gen++; document.removeEventListener("mlm-quotes", onQuotes); langObs.disconnect(); if (ctl) ctl.destroy(); ctl = null; }
    };
  }

  function mountTable(card, item) {
    var c = item.cfg, wrap = el("div", "bd-table-wrap"), table = el("table", "bd-table"), thead = el("thead"), tbody = el("tbody");
    table.appendChild(thead); table.appendChild(tbody); wrap.appendChild(table); card.body.appendChild(wrap);
    var msg = el("div", "bd-msg"); card.body.appendChild(msg);
    var digits = {};
    function chg(p, ref) { return ref ? p / ref - 1 : NaN; }
    function cell(ratio) { var td = el("td", MarketUI.signClass(ratio), isFinite(ratio) ? MarketUI.pct(ratio) : "—"); return td; }
    function list() {
      var order = window.MLMQuotes ? MLMQuotes.order : [];
      var out = order.filter(function (s) { var st = MarketUI.isTokenized(s); return c.group === "all" || (c.group === "stocks" ? st : !st); });
      return c.rows ? out.slice(0, c.rows) : out;
    }
    function head() {
      var t = w(), tr = el("tr");
      [t.colAsset, t.colPrice, t.col24h, t.colWeek, t.colMonth, t.colAth].forEach(function (x) { tr.appendChild(el("th", "", x)); });
      thead.textContent = ""; thead.appendChild(tr);
    }
    function render() {
      var t = w(), rows = list(), any = false, frag = document.createDocumentFragment();
      card.setPills([c.group === "stocks" ? t.groupStocks : c.group === "all" ? t.groupAll : t.groupCrypto]);
      rows.forEach(function (s) {
        var d = quote(s); if (!d) return; any = true;
        if (digits[s] == null) digits[s] = MarketUI.digitsFor(d.price);
        var tr = el("tr"), name = el("td"); name.appendChild(el("b", "", MarketUI.baseOf(s))); name.appendChild(el("small", "", MarketUI.nameOf(s)));
        tr.appendChild(name); tr.appendChild(el("td", "", MarketUI.price(d.price, digits[s])));
        tr.appendChild(cell(chg(d.price, d.live))); tr.appendChild(cell(chg(d.price, d.week))); tr.appendChild(cell(chg(d.price, d.month))); tr.appendChild(cell(d.ath ? d.price / d.ath - 1 : NaN));
        tr.addEventListener("click", function () { location.href = "bulletin?asset=" + encodeURIComponent(s); });
        frag.appendChild(tr);
      });
      tbody.textContent = ""; tbody.appendChild(frag);
      msg.textContent = t.noQuotes; msg.hidden = any; wrap.hidden = !any;
    }
    head(); render();
    var langObs = new MutationObserver(function () { head(); render(); });
    langObs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    document.addEventListener("mlm-quotes", render);
    return {
      update: render,
      destroy: function () { document.removeEventListener("mlm-quotes", render); langObs.disconnect(); }
    };
  }

  // The heat map module draws one map per page (it uses fixed element ids): one element, mounted once, moved into the
  // card of the open board and parked when that board is left.
  var heatEl = null, heatPark = null;
  function mountHeat(card) {
    if (!heatEl) {
      heatPark = el("div"); heatPark.hidden = true; document.body.appendChild(heatPark);
      heatEl = el("section", "hm-card"); heatEl.setAttribute("data-heatmap", ""); heatEl.setAttribute("data-board", "");
      heatPark.appendChild(heatEl);
      if (window.HeatMap) HeatMap.mount(heatEl);
    }
    card.body.appendChild(heatEl); card.setPills([]);
    window.dispatchEvent(new Event("resize"));
    return { update: function () {}, destroy: function () { heatPark.appendChild(heatEl); } };
  }

  // ---- Live flows: one frame per flow (asset and market) for the whole page; the card of the open board that shows it
  // lends it its place. Frames live in one layer and never move in the page (a frame moved in the page loads again).
  var flowLayer = null, frames = {};
  function flowSrc(c) { return "/flow?asset=" + encodeURIComponent(c.asset) + (c.market === "futures" ? "&market=futures" : "") + "&embed=board&panels=" + c.panels.join(","); }
  function themeNow() { return document.documentElement.dataset.theme || ""; }
  function post(f, msg) { msg.type = "mlm-flow"; try { f.el.contentWindow.postMessage(msg, location.origin); } catch (e) {} }
  // Start the flows of the boards this device shows and close the ones no board holds any more.
  function syncFlows() {
    if (!flowLayer) { flowLayer = el("div", "bd-flows"); document.body.appendChild(flowLayer); }
    var want = {};
    visible().forEach(function (b) { b.items.forEach(function (it) { if (it.type === "flow" && !want[flowKey(it.cfg)]) want[flowKey(it.cfg)] = it.cfg; }); });
    Object.keys(frames).forEach(function (k) { if (!want[k]) { frames[k].el.remove(); delete frames[k]; } });
    Object.keys(want).forEach(function (k) {
      if (frames[k]) return;
      var f = frames[k] = { key: k, host: null, panels: want[k].panels.slice(), shown: null, el: document.createElement("iframe") };
      f.el.title = flowLabel(k); f.el.src = flowSrc(want[k]); f.el.style.display = "none"; f.css = "none";
      f.el.addEventListener("load", function () { f.loaded = true; f.shown = null; post(f, { panels: f.panels, lang: lang(), theme: themeNow() }); placeFlows(); });
      flowLayer.appendChild(f.el);
    });
    placeFlows();
  }
  function placeFlows() {
    var one = $("bd-grid") && $("bd-grid").classList.contains("one");
    if (flowLayer) flowLayer.classList.toggle("editing", editing);
    Object.keys(frames).forEach(function (k) {
      var f = frames[k], host = f.host, on = !!(host && document.body.contains(host) && host.offsetParent);
      if (on) {
        // On phones the card takes the panels' height (the frame is of this site: its page can be measured).
        if (one) { var h = 0; try { h = f.el.contentDocument.body.offsetHeight; } catch (e) {} host.style.height = Math.max(h, 360) + "px"; } else host.style.height = "";
        var r = host.getBoundingClientRect();
        var css = "display:block;left:" + (r.left + scrollX) + "px;top:" + (r.top + scrollY) + "px;width:" + r.width + "px;height:" + r.height + "px";
        if (f.css !== css) { f.css = css; f.el.style.cssText = css; }
      } else if (f.css !== "none") { f.css = "none"; f.el.style.cssText = "display:none"; }
      if (f.loaded && f.shown !== on) { f.shown = on; post(f, { shown: on }); }
    });
  }
  new MutationObserver(function () { Object.keys(frames).forEach(function (k) { if (frames[k].loaded) post(frames[k], { lang: lang(), theme: themeNow() }); }); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "data-theme"] });
  window.addEventListener("resize", function () { placeFlows(); });
  if (window.ResizeObserver) new ResizeObserver(function () { placeFlows(); }).observe(document.body);
  // Cards above a flow can change height without the page changing size (a chart or a table filling): a light check
  // twice a second keeps the frames on their cards.
  setInterval(function () { if (!document.hidden && Object.keys(frames).length) placeFlows(); }, 500);

  function mountFlow(card, item) {
    var c = item.cfg, key = null, msg = el("div", "bd-msg", w().connecting); card.body.appendChild(msg);
    function attach() {
      var k = flowKey(c), t = w();
      if (key && key !== k && frames[key] && frames[key].host === card.body) frames[key].host = null;
      key = k; syncFlows();
      card.setPills([MarketUI.baseOf(c.asset), c.market === "futures" ? t.futures : t.spot]); card.setHref(TOOLS.flow.href(c));
      var f = frames[k]; if (!f) return;
      f.host = card.body;
      if (f.panels.join() !== c.panels.join()) { f.panels = c.panels.slice(); if (f.loaded) post(f, { panels: f.panels }); }
      placeFlows();
    }
    attach();
    return {
      update: attach,
      destroy: function () { var f = frames[key]; if (f && f.host === card.body) f.host = null; placeFlows(); }
    };
  }

  // ---- Data and storage ------------------------------------------------------------------------------------------
  var data = null, active = null, editing = false, mounted = {}, saveTimer = null, member = false;
  function defaults() {
    var t = w();
    return { v: 1, boards: [{ id: uid(), name: t.firstBoard, pc: true, mobile: true, items: [
      { id: uid(), type: "chart", size: "2x2", cfg: { asset: "BTCUSDT", tf: "4h" } },
      { id: uid(), type: "table", size: "2x1", cfg: { group: "crypto", rows: 10 } },
      { id: uid(), type: "heat", size: "2x2", cfg: {} }
    ] }], updatedAt: new Date().toISOString() };
  }
  // The page's own check of the rules (the server checks them again): drops what does not fit instead of failing.
  function clean(d) {
    if (!d || d.v !== 1 || !Array.isArray(d.boards) || !d.boards.length) return null;
    var mobileSeen = false, boards = d.boards.slice(0, MAX_BOARDS).map(function (b) {
      var heat = false, flowSeen = {}, items = (Array.isArray(b.items) ? b.items : []).filter(function (it) {
        if (!it || !TOOLS[it.type]) return false;
        if (it.type === "heat") { if (heat) return false; heat = true; }
        if (it.type === "flow") {
          var fc = Object.assign(TOOLS.flow.cfg(), it.cfg || {});
          if (!isFlowAsset(String(fc.asset))) return false;
          fc.market = fc.market === "futures" ? "futures" : "spot";
          fc.panels = (Array.isArray(fc.panels) ? fc.panels : []).filter(function (k, i, a) { return flowPanels(fc.market).indexOf(k) > -1 && a.indexOf(k) === i; });
          if (!fc.panels.length) fc.panels = ["cvd"];
          if (flowSeen[flowKey(fc)]) return false; flowSeen[flowKey(fc)] = 1; it.cfg = fc;
        }
        if (TOOLS[it.type].sizes.indexOf(it.size) < 0) it.size = TOOLS[it.type].size;
        it.cfg = Object.assign(TOOLS[it.type].cfg(), it.cfg || {});
        if (!/^[a-z0-9]{4,16}$/.test(String(it.id))) it.id = uid();
        return true;
      }).slice(0, MAX_ITEMS);
      var mob = !!b.mobile && !mobileSeen; if (mob) mobileSeen = true;
      return { id: /^[a-z0-9]{4,16}$/.test(String(b.id)) ? b.id : uid(), name: String(b.name || "").slice(0, 40) || w().firstBoard, pc: !!b.pc || !mob, mobile: mob, items: items };
    });
    var keys = {}; // at most 3 flows in the account: later ones are dropped
    boards.forEach(function (b) { b.items = b.items.filter(function (it) { if (it.type !== "flow") return true; var k = flowKey(it.cfg); if (!keys[k] && Object.keys(keys).length >= 3) return false; keys[k] = 1; return true; }); });
    return { v: 1, boards: boards, updatedAt: d.updatedAt || new Date(0).toISOString() };
  }
  function local() { try { return clean(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (e) { return null; } }
  function keepLocal() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
  function payload() { return { v: 1, boards: data.boards }; }
  function changed() { data.updatedAt = new Date().toISOString(); keepLocal(); clearTimeout(saveTimer); saveTimer = setTimeout(push, 800); }
  function push() {
    fetch("/api/auth/board", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: payload(), updatedAt: data.updatedAt }) })
      .then(function (r) { return r.json().then(function (b) { return { status: r.status, body: b }; }); })
      .then(function (res) {
        if (res.status === 409 && res.body && res.body.data) { var d = clean(Object.assign({}, res.body.data, { updatedAt: res.body.updatedAt })); if (d) { data = d; keepLocal(); render(); } return; }
        $("bd-sync").hidden = res.status === 200;
      }).catch(function () { $("bd-sync").hidden = false; });
  }
  function pull() {
    return fetch("/api/auth/board", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      if (!b) return;
      var server = b.data ? clean(Object.assign({}, b.data, { updatedAt: b.updatedAt })) : null;
      if (server && (!data || server.updatedAt > data.updatedAt)) { data = server; keepLocal(); render(); }
      else if (data && (!server || data.updatedAt > server.updatedAt)) push();
    }).catch(function () {});
  }

  // ---- Which board is open
  function board() { return data.boards.filter(function (b) { return b.id === active; })[0] || null; }
  function visible() { return data.boards.filter(function (b) { return MOBILE ? b.mobile : true; }); }
  function pickActive() {
    if (MOBILE) { var m = data.boards.filter(function (b) { return b.mobile; })[0]; active = m ? m.id : null; return; }
    if (board()) return;
    var saved = null; try { saved = localStorage.getItem(KEY + "-tab"); } catch (e) {}
    var pcs = data.boards.filter(function (b) { return b.pc; });
    active = (pcs.filter(function (b) { return b.id === saved; })[0] || pcs[0] || data.boards[0]).id;
  }
  function open(id) { active = id; try { localStorage.setItem(KEY + "-tab", id); } catch (e) {} render(); }

  // ---- Drawing ---------------------------------------------------------------------------------------------------
  function render() {
    pickActive();
    var t = w();
    $("bd-bar").hidden = MOBILE; $("bd-mhead").hidden = !MOBILE;
    $("bd-choose").hidden = true; $("bd-grid").hidden = false;
    if (MOBILE && !active) { unmountAll(); syncFlows(); $("bd-mhead").hidden = true; editing = false; chooser(); return; }
    if (!MOBILE) tabs();
    else $("bd-mname").textContent = board().name;
    grid(); syncFlows();
    $("bd-edit").setAttribute("aria-pressed", String(editing)); $("bd-medit").setAttribute("aria-pressed", String(editing));
    $("bd-edit").textContent = editing ? t.done : t.edit; $("bd-medit").textContent = editing ? t.done : t.edit;
  }
  function tabs() {
    var t = w(), box = $("bd-tabs"); box.textContent = "";
    // Computers list the PC boards; a board marked Mobile only is listed last, with its mark, so it can be edited here.
    var list = data.boards.filter(function (b) { return b.pc; }).concat(data.boards.filter(function (b) { return !b.pc; }));
    list.forEach(function (b) {
      var tab = el("button", "bd-tab"); tab.type = "button"; tab.setAttribute("role", "tab"); tab.setAttribute("aria-selected", String(b.id === active));
      tab.appendChild(document.createTextNode(b.name));
      if (b.mobile) tab.appendChild(el("span", "bd-mk", t.mobileMark));
      tab.addEventListener("click", function () { if (b.id !== active) open(b.id); });
      box.appendChild(tab);
    });
    if (data.boards.length < MAX_BOARDS) {
      var nb = el("button", "bd-tab bd-new", "+ " + t.newBoard); nb.type = "button";
      nb.addEventListener("click", function () {
        var b = { id: uid(), name: fill(t.boardN, { n: data.boards.length + 1 }), pc: true, mobile: false, items: [] };
        data.boards.push(b); changed(); open(b.id); boardDialog();
      });
      box.appendChild(nb);
    }
  }
  function cols() { return MOBILE || matchMedia("(max-width: 640px)").matches ? 1 : matchMedia("(max-width: 1100px)").matches ? 2 : 4; }
  function unmount(id) { var m = mounted[id]; if (!m) return; try { m.inst.destroy(); } catch (e) {} m.card.root.remove(); delete mounted[id]; }
  function unmountAll() { Object.keys(mounted).forEach(unmount); }
  function grid() {
    var b = board(), g = $("bd-grid"), n = cols(), ids = {};
    g.classList.toggle("one", n === 1); g.classList.toggle("editing", editing);
    b.items.forEach(function (it) { ids[it.id] = 1; });
    Object.keys(mounted).forEach(function (id) { if (!ids[id]) unmount(id); });
    b.items.forEach(function (it, i) {
      var m = mounted[it.id];
      if (!m) { m = mounted[it.id] = { card: makeCard(it) }; g.appendChild(m.card.root); m.inst = TOOLS[it.type].mount(m.card, it); }
      g.appendChild(m.card.root); // order
      var wh = it.size.split("x");
      m.card.root.style.gridColumn = "span " + Math.min(+wh[0], n); m.card.root.style.gridRow = n === 1 ? "auto" : "span " + wh[1];
      m.card.sizeSel.value = it.size; m.card.left.disabled = i === 0; m.card.right.disabled = i === b.items.length - 1;
      m.card.title.textContent = w()[it.type];
    });
    var add = $("bd-add-card");
    if (editing || !b.items.length) { g.appendChild(add); add.hidden = false; add.textContent = "+ " + w().addTool; } else add.hidden = true;
    placeFlows();
  }
  function makeCard(it) {
    var t = w(), root = el("section", "bd-card"), headEl = el("div", "bd-head"), title = el("span", "bd-title"), pills = el("span"), extra = el("span");
    pills.style.display = extra.style.display = "contents";
    root.dataset.type = it.type; root.dataset.id = it.id;
    var icons = el("span", "bd-icons"), gear = el("button", "bd-icon"), link = el("a", "bd-icon");
    gear.type = "button"; gear.innerHTML = ICON.gear; gear.setAttribute("aria-label", t.toolSettings); gear.title = t.toolSettings;
    link.innerHTML = ICON.open; link.setAttribute("aria-label", t.open); link.title = t.open;
    if (it.type !== "heat") icons.appendChild(gear);
    icons.appendChild(link);
    headEl.appendChild(title); headEl.appendChild(pills); headEl.appendChild(extra); headEl.appendChild(icons);
    var body = el("div", "bd-body");
    // Edit controls: drag handle, move left/right, size, remove.
    var ed = el("div", "bd-ed"), grip = el("span", "grip", "⠿"), left = el("button", "", "←"), right = el("button", "", "→"), sizeSel = el("select"), rm = el("button", "", "✕");
    grip.title = t.drag; left.type = right.type = rm.type = "button"; left.title = t.left; right.title = t.right; rm.title = t.remove; sizeSel.title = t.size;
    TOOLS[it.type].sizes.forEach(function (s) { var o = el("option", "", s.replace("x", "×")); o.value = s; sizeSel.appendChild(o); });
    ed.appendChild(grip); ed.appendChild(left); ed.appendChild(right); ed.appendChild(sizeSel); ed.appendChild(rm);
    root.appendChild(headEl); root.appendChild(body); root.appendChild(ed);
    function move(d) { var items = board().items, i = items.indexOf(it), j = i + d; if (j < 0 || j >= items.length) return; items.splice(i, 1); items.splice(j, 0, it); changed(); grid(); }
    left.addEventListener("click", function () { move(-1); }); right.addEventListener("click", function () { move(1); });
    sizeSel.addEventListener("change", function () { it.size = sizeSel.value; changed(); grid(); window.dispatchEvent(new Event("resize")); });
    rm.addEventListener("click", function () { var items = board().items; items.splice(items.indexOf(it), 1); changed(); grid(); syncFlows(); });
    gear.addEventListener("click", function () { toolDialog(it); });
    // Drag and drop (computers): drop a card on another to take its place.
    grip.draggable = true;
    grip.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", it.id); e.dataTransfer.effectAllowed = "move"; });
    root.addEventListener("dragover", function (e) { if (!editing) return; e.preventDefault(); root.classList.add("drag-over"); });
    root.addEventListener("dragleave", function () { root.classList.remove("drag-over"); });
    root.addEventListener("drop", function (e) {
      e.preventDefault(); root.classList.remove("drag-over");
      var from = e.dataTransfer.getData("text/plain"), items = board().items, a = items.filter(function (x) { return x.id === from; })[0];
      if (!a || a === it) return; items.splice(items.indexOf(a), 1); items.splice(items.indexOf(it), 0, a); changed(); grid();
    });
    return {
      root: root, body: body, extra: extra, title: title, sizeSel: sizeSel, left: left, right: right,
      setPills: function (list) { pills.textContent = ""; list.forEach(function (p) { pills.appendChild(el("span", "bd-pill", p)); }); },
      setHref: function (h) { link.href = h; }
    };
  }

  // ---- Dialogs ---------------------------------------------------------------------------------------------------
  function dialog(build) {
    var d = $("bd-dlg"), f = el("form"); f.method = "dialog"; d.textContent = ""; d.appendChild(f); build(f, d);
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }
  function buttons(f, d, onSave, extra) {
    var t = w(), row = el("div", "row");
    if (extra) row.appendChild(extra);
    var cancel = el("button", "bd-btn", t.cancel); cancel.type = "button"; cancel.addEventListener("click", function () { d.close(); });
    var save = el("button", "bd-btn", t.save); save.type = "submit"; save.setAttribute("aria-pressed", "true");
    row.appendChild(cancel); row.appendChild(save); f.appendChild(row);
    f.addEventListener("submit", function (e) { e.preventDefault(); if (onSave() !== false) d.close(); });
  }
  function labelled(text, control) { var l = el("label", "", text); l.appendChild(control); return l; }
  function select(options, value) { var s = el("select"); options.forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; s.appendChild(x); }); s.value = String(value); return s; }

  // Flows in the account (asset:market → 1), leaving out one tool; and a flow a new card can start with.
  function flowsUsed(exceptId) {
    var used = {}; data.boards.forEach(function (b) { b.items.forEach(function (it) { if (it.type === "flow" && it.id !== exceptId) used[flowKey(it.cfg)] = 1; }); });
    return used;
  }
  function onBoard(b, key, exceptId) { return b.items.some(function (it) { return it.type === "flow" && it.id !== exceptId && flowKey(it.cfg) === key; }); }
  function firstFlow(b) {
    var used = flowsUsed(), reuse = Object.keys(used).filter(function (k) { return !onBoard(b, k); })[0];
    var pick = reuse || (Object.keys(used).length < 3 ? ["BTCUSDT"].concat(assets).filter(isFlowAsset).map(function (a) { return a + ":spot"; }).filter(function (k) { return !onBoard(b, k); })[0] : null);
    if (!pick) return null;
    var p = pick.split(":"), c = TOOLS.flow.cfg(); c.asset = p[0]; c.market = p[1]; return c;
  }
  function addDialog() {
    var t = w(), b = board();
    dialog(function (f, d) {
      f.appendChild(el("h2", "", t.addTool));
      var err = el("p", "bd-err"); err.hidden = true; f.appendChild(err);
      TOOL_ORDER.forEach(function (type) {
        var btn = el("button", "bd-tool"); btn.type = "button";
        var text = el("div"); text.appendChild(el("b", "", t[type])); text.appendChild(el("span", "", t[type + "Desc"]));
        btn.appendChild(text);
        var start = type === "flow" ? firstFlow(b) : null;
        var blocked = TOOLS[type].single && b.items.some(function (x) { return x.type === type; }) ? t.heatThere : b.items.length >= MAX_ITEMS ? t.full
          : type === "flow" && !start ? fill(t.flowLimit, { list: Object.keys(flowsUsed()).map(flowLabel).join(", ") }) : "";
        if (blocked) { btn.setAttribute("aria-disabled", "true"); btn.title = blocked; }
        btn.addEventListener("click", function () {
          if (blocked) { err.textContent = blocked; err.hidden = false; return; }
          var it = { id: uid(), type: type, size: TOOLS[type].size, cfg: start || TOOLS[type].cfg() };
          b.items.push(it); changed(); d.close(); grid();
          if (type !== "heat") toolDialog(it);
        });
        f.appendChild(btn);
      });
      f.appendChild(el("p", "bd-later", t.later));
      var ul = el("ul", "bd-later-list"); ul.appendChild(el("li", "", t.laterMore)); f.appendChild(ul);
      var row = el("div", "row"), close = el("button", "bd-btn", t.cancel); close.type = "button"; close.addEventListener("click", function () { d.close(); }); row.appendChild(close); f.appendChild(row);
    });
  }
  function toolDialog(it) {
    var t = w();
    ready.then(function () {
      dialog(function (f, d) {
        f.appendChild(el("h2", "", t[it.type] + " · " + t.toolSettings));
        var get;
        if (it.type === "chart") {
          var a = select(assets.map(function (s) { return [s, MarketUI.baseOf(s) + " · " + MarketUI.nameOf(s) + (analysed[s] ? "" : " · " + t.noAnalysis)]; }), it.cfg.asset);
          var tf = select(TFS.map(function (x) { return [x, x.toUpperCase()]; }), it.cfg.tf);
          f.appendChild(labelled(t.asset, a)); f.appendChild(labelled(t.tf, tf));
          get = function () { return { asset: a.value, tf: tf.value }; };
        } else if (it.type === "table") {
          var g = select([["crypto", t.groupCrypto], ["stocks", t.groupStocks], ["all", t.groupAll]], it.cfg.group);
          var r = select([["10", "10"], ["20", "20"], ["0", t.rowsAll]], it.cfg.rows);
          f.appendChild(labelled(t.group, g)); f.appendChild(labelled(t.rows, r));
          get = function () { return { group: g.value, rows: Number(r.value) }; };
        } else if (it.type === "flow") {
          var fa = select(assets.filter(isFlowAsset).map(function (s) { return [s, MarketUI.baseOf(s) + " · " + MarketUI.nameOf(s)]; }), it.cfg.asset);
          var fm = select([["spot", t.spot], ["futures", t.futures]], it.cfg.market);
          f.appendChild(labelled(t.asset, fa)); f.appendChild(labelled(t.market, fm));
          var box = el("fieldset", "bd-panels"); box.appendChild(el("legend", "", t.panels)); f.appendChild(box);
          var chosen = it.cfg.panels.slice();
          var drawPanels = function () {
            box.querySelectorAll("label").forEach(function (x) { x.remove(); });
            flowPanels(fm.value).forEach(function (k) {
              var l = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.checked = chosen.indexOf(k) > -1;
              cb.addEventListener("change", function () { chosen = chosen.filter(function (x) { return x !== k; }); if (cb.checked) chosen.push(k); });
              l.appendChild(cb); l.appendChild(document.createTextNode(FLOW_PANELS[k][lang() === "tr" ? 1 : 0])); box.appendChild(l);
            });
          };
          fm.addEventListener("change", drawPanels); drawPanels();
          f.appendChild(el("p", "bd-note bd-note-flat", fill(t.flowUsed, { n: Object.keys(flowsUsed()).length })));
          var ferr = el("p", "bd-err"); ferr.hidden = true; f.appendChild(ferr);
          get = function () {
            var c = { asset: fa.value, market: fm.value, panels: flowPanels(fm.value).filter(function (k) { return chosen.indexOf(k) > -1; }) }, k = flowKey(c), used = flowsUsed(it.id);
            var bad = !c.panels.length ? t.flowNoPanels : onBoard(board(), k, it.id) ? t.flowDup
              : !used[k] && Object.keys(used).length >= 3 ? fill(t.flowLimit, { list: Object.keys(used).map(flowLabel).join(", ") }) : "";
            if (bad) { ferr.textContent = bad; ferr.hidden = false; return null; }
            return c;
          };
        }
        buttons(f, d, function () {
          var next = get(); if (!next) return false;
          // In place: the tool on the board holds this object.
          Object.keys(it.cfg).forEach(function (k) { delete it.cfg[k]; }); Object.assign(it.cfg, next); changed();
          var m = mounted[it.id]; if (m && m.inst.update) m.inst.update();
        });
      });
    });
  }
  function boardDialog() {
    var t = w(), b = board();
    dialog(function (f, d) {
      f.appendChild(el("h2", "", t.settings));
      var err = el("p", "bd-err"); err.hidden = true;
      var name = el("input"); name.type = "text"; name.maxLength = 40; name.value = b.name;
      f.appendChild(labelled(t.name, name));
      function check(text, on) { var l = el("label", "chk"), c = el("input"); c.type = "checkbox"; c.checked = on; l.appendChild(c); l.appendChild(document.createTextNode(text)); f.appendChild(l); return c; }
      var pc = check(t.pcLabel, b.pc), mob = check(t.mobileLabel, b.mobile);
      var note = el("p", "bd-note", t.mobileNote); f.appendChild(note);
      var other = data.boards.filter(function (x) { return x !== b && x.mobile; })[0];
      var moved = el("p", "bd-note", other ? fill(t.mobileMoved, { name: other.name }) : ""); moved.hidden = true; f.appendChild(moved);
      mob.addEventListener("change", function () { moved.hidden = !(mob.checked && other); });
      f.appendChild(err);
      var del = el("button", "bd-btn danger left", t.deleteBoard); del.type = "button";
      del.addEventListener("click", function () {
        if (data.boards.length < 2) { err.textContent = t.lastBoard; err.hidden = false; return; }
        if (!confirm(fill(t.deleteConfirm, { name: b.name }))) return;
        data.boards.splice(data.boards.indexOf(b), 1); unmountAll(); active = null; changed(); d.close(); render();
      });
      buttons(f, d, function () {
        var n = name.value.trim();
        if (!n) { err.textContent = t.needName; err.hidden = false; return false; }
        if (!pc.checked && !mob.checked) { err.textContent = t.needMark; err.hidden = false; return false; }
        b.name = n; b.pc = pc.checked;
        if (mob.checked) data.boards.forEach(function (x) { x.mobile = x === b; }); else b.mobile = false;
        data.boards.forEach(function (x) { if (!x.pc && !x.mobile) x.pc = true; }); // a board that lost the Mobile mark stays on computers
        changed(); render();
      }, del);
    });
  }
  // Phones and tablets without a Mobile board: choose one.
  function chooser() {
    var t = w(), box = $("bd-choose"); box.hidden = false; $("bd-grid").hidden = true; box.textContent = "";
    box.appendChild(el("h2", "", t.chooseTitle)); box.appendChild(el("p", "", t.chooseText));
    data.boards.forEach(function (b) {
      var btn = el("button", "bd-tool"); btn.type = "button";
      btn.appendChild(el("b", "", b.name)); btn.appendChild(el("span", "", t.chooseBtn));
      btn.addEventListener("click", function () { data.boards.forEach(function (x) { x.mobile = x === b; }); changed(); render(); });
      box.appendChild(btn);
    });
    box.appendChild(el("p", "bd-note", t.mobileNote)).style.margin = "12px 0 0";
  }

  // ---- Start -----------------------------------------------------------------------------------------------------
  function words() {
    var t = w();
    document.querySelectorAll("[data-bd]").forEach(function (x) { x.textContent = t[x.dataset.bd]; });
  }
  function gate(user) {
    var t = w(), g = $("bd-gate"), m = $("bd-gate-msg"), a = $("bd-gate-link");
    g.hidden = false; $("bd-status").hidden = true; $("bd-app").hidden = true;
    if (!user) { m.textContent = t.gateGuest; a.textContent = t.signIn; a.href = "/api/auth/google/start?return=" + encodeURIComponent(location.pathname); }
    else { m.textContent = t.gatePending; a.textContent = t.profile; a.href = "/account"; }
  }
  function boot() {
    $("bd-status").hidden = true; $("bd-app").hidden = false;
    data = local() || defaults();
    render(); pull();
    $("bd-add").addEventListener("click", addDialog); $("bd-madd").addEventListener("click", addDialog);
    $("bd-add-card").addEventListener("click", addDialog);
    $("bd-set").addEventListener("click", boardDialog); $("bd-mset").addEventListener("click", boardDialog);
    function toggleEdit() { editing = !editing; render(); }
    $("bd-edit").addEventListener("click", toggleEdit); $("bd-medit").addEventListener("click", toggleEdit);
    var lastCols = cols();
    window.addEventListener("resize", function () { var n = cols(); if (n !== lastCols) { lastCols = n; grid(); } });
    // Another device or tab saved: take the newer copy when this page comes back to the front.
    document.addEventListener("visibilitychange", function () { if (!document.hidden) pull(); });
    window.addEventListener("storage", function (e) { if (e.key === KEY) { var d = local(); if (d && d.updatedAt > data.updatedAt) { data = d; render(); } } });
  }
  function start() {
    words();
    new MutationObserver(function () { words(); if (data) render(); else if (!$("bd-gate").hidden) gate(gateUser); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    (window.MLMAccount ? MLMAccount.ready : Promise.resolve(null)).then(function (user) {
      member = !!(user && (user.status === "approved" || user.isAdmin));
      if (!member) { gateUser = user; gate(user); return; }
      boot();
    });
  }
  var gateUser = null;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
