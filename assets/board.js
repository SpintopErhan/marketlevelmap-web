/* Personal board (README "Personal board"): a member's own page, built from the site's tools as independent cards.
   - Up to 5 boards; each carries the PC mark, the Mobile mark or both. Computers show the PC boards as tabs; phones
     and tablets (touch devices, also in "desktop site" mode) show only the one Mobile board, without tabs.
   - Only the open board is drawn; switching boards closes the tools of the one left.
   - The boards are kept with the account (/api/auth/board, D1) and a copy in this browser ("mlm-board-v1"), as the
     chart drawings are. The server stamps the time; a save names the account copy it starts from and is refused
     when that copy changed meanwhile, and the account's copy is taken. A browser without a copy (another device)
     starts from the example board and takes the account's boards when they come; the example board is never sent
     until it is changed.
   - The same rules as functions/_shared/board-rules.js: 5 boards, the Mobile mark on one board, 24 cards a board,
     one market heat map a board, 3 live flows in the whole account (one asset and market is one flow, whatever its
     panels and boards) and a flow's panel once a board.
   - Tools panel ("Tools"): opens beside the board (a sheet from the bottom on phones); "+" adds a tool and the card
     appears at once. While it is open the cards can be moved, sized and removed.
   - Live flows: every panel of the live flow page is a card of its own. Each flow (asset and market) runs once on the
     page, from the page's opening on, as one MLMFlowCreate (src/flow) with its own copy of the live flow page's
     markup; its connections and history go on while another board is open, and its panels' cards are moved into the
     cards of the open board. On phones only the Mobile board's flows run. The connections close a few minutes after
     the page goes to the background and open again on coming back.
   Tools: TOOLS below, each { sizes, size, cfg, single, mount(card, item) → { update, destroy } }. Needs MarketUI,
   LiveChart, MLMQuotes (assets/quotes.js), HeatMap; the flows load assets/flow-spot.js / flow-futures.js
   (MLMFlowSrc in board.html). */
(function () {
  "use strict";
  var KEY = "mlm-board-v1", NEVER = new Date(0).toISOString(), owner = "", sending = false, again = false, MAX_BOARDS = 5, MAX_ITEMS = 24, TFS = ["1h", "4h", "1d", "1w"];
  var WORDS = {
    en: {
      loading: "Loading…", gateGuest: "My board is for members. Sign in to apply.", gatePending: "My board opens once your membership is approved.",
      signIn: "Sign in", profile: "Your profile", newBoard: "New board", addTool: "Add tool", tools: "Tools", done: "Done", settings: "Board settings",
      toolsHint: "Press + to add a tool to this board: it appears at once. Move a card by ⠿ (or ← →) and choose its size on the card.", toolsHintOne: "Press + to add a tool to this board: it appears at once. Move a card up or down with ↑ ↓ on the card.",
      siteTools: "Site tools", flowTools: "Live flow panels", addThis: "Add to the board", onBoardRemove: "On the board: press to remove", panel: "Panel",
      boardN: "Board {n}", firstBoard: "My board", mobileMark: "Mobile", pcMark: "PC", onPc: "Shown on computers", onPhone: "Shown on phones",
      chart: "Analysis chart", chartDesc: "Candles with the zones of the asset's Critical Zones analysis and the live price.",
      table: "Market table", tableDesc: "Live prices with the 24-hour, week and month changes and the distance to the all-time high.",
      heat: "Market heat map", heatDesc: "Every asset by size and change: live, yesterday, last week, last month.",
      heatThere: "This board already has the heat map.", full: "A board holds at most 24 tools.",
      flow: "Live flow panel", flowDesc: "One panel of an asset's live flow, spot or futures.",
      market: "Market", spot: "Spot", futures: "Futures",
      flowLimit: "Your account can run at most 3 live flows (now: {list}). Add as many panels of these flows as you like.",
      flowDup: "This panel of this flow is already on this board.", flowUsed: "Live flows in your account: {n} of 3. One asset and market is one flow, whatever its panels and boards.",
      flowOnlyCrypto: "Live flow is available for crypto assets only.", connecting: "Connecting…", flowFail: "This flow could not be loaded.",
      mctx: "Market context", mctxDesc: "Dominance, total market cap, DXY, yields, index futures, gold and silver, BTC correlation.",
      etf: "ETF flows", etfDesc: "Net flows of the US spot ETFs: the latest trading day and the last five.",
      stable: "Stablecoins", stableDesc: "Total stablecoin value, the daily net inflow and the coins.",
      rot: "Relative strength map", rotDesc: "Each crypto asset against BTC over 30 and 7 days, with one coin followed week by week.", vol: "Volatility", volDesc: "A usual day and the roughest day of each asset, and where today stands in its own year.",
      fed: "Fed and inflation", fedDesc: "The coming FOMC meetings with the probabilities the market prices, the target range and inflation.",
      events: "Weekly events", eventsDesc: "This week's and next week's economic events (UTC).",
      returns: "Monthly returns", returnsDesc: "Every month's change, year by year: a crypto asset, an index or a commodity.",
      widgetFail: "This tool could not be loaded.",
      presets: "Templates", presetHint: "A template adds its tools to this board; tools already on it are kept.",
      pOverview: "Market overview", pOverviewDesc: "Market table, heat map, market context and ETF flows.",
      pMacro: "Macro and calendar", pMacroDesc: "Weekly events, Fed and inflation, stablecoins, ETF flows and market context.",
      pAsset: "One asset", pAssetDesc: "Analysis chart, CVD, order book, Time & Sales and monthly returns of one asset.",
      presetDone: "Added: {n}.", presetSkip: "Already on the board: {n}.", presetFlow: "The live flow panels were left out: {why}", presetNone: "Every tool of this template is already on the board.",
      addTitle: "Add to my board", addTo: "Board", addBtn: "Add", addThere: "This board already has this tool.", addBad: "This link does not name a tool that can be added.",
      open: "Open on its page", toolSettings: "Tool settings", remove: "Remove", left: "Move left", right: "Move right", up: "Move up", down: "Move down", size: "Size", drag: "Drag to move",
      asset: "Asset", tf: "Timeframe", group: "Assets", groupCrypto: "Crypto", groupStocks: "Tokenized stocks", groupAll: "All", segStocks: "Stocks",
      noAnalysis: "no analysis", chartFail: "The chart could not be loaded.", indicators: "Indicators", czBtn: "Critical zones", saveView: "Save what is shown", viewSaved: "What is shown is saved", rCand: "candidate",
      paNames: { structure: "BOS / CHoCH", swings: "Highs and lows (HH / LL)", avwap: "AVWAP", fvg: "FVG", range: "Range (RH / EQ / RL)" },
      indNote: "Up to half of the card; more panes scroll. On the chart itself: footprint and TPO.",
      indNames: { srsi: "Stochastic RSI", oi: "Open interest", fund: "Funding rate", lsr: "Long/short ratio", basis: "Spot–perp basis" }, noQuotes: "Waiting for live prices…",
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
      signIn: "Giriş yap", profile: "Profiliniz", newBoard: "Yeni pano", addTool: "Araç ekle", tools: "Araçlar", done: "Bitti", settings: "Pano ayarları",
      toolsHint: "+ ile aracı bu panoya ekleyin; hemen görünür. Kartı ⠿ ile (ya da ← →) taşıyın, boyutunu kartın üstünden seçin.", toolsHintOne: "+ ile aracı bu panoya ekleyin; hemen görünür. Kartı üstündeki ↑ ↓ ile yukarı ya da aşağı taşıyın.",
      siteTools: "Site araçları", flowTools: "Canlı akış panelleri", addThis: "Panoya ekle", onBoardRemove: "Panoda: kaldırmak için basın", panel: "Panel",
      boardN: "Pano {n}", firstBoard: "Panom", mobileMark: "Mobil", pcMark: "PC", onPc: "Bilgisayarda görünür", onPhone: "Telefonda görünür",
      chart: "Analiz grafiği", chartDesc: "Varlığın Kritik Bölgeler analizinin bölgeleriyle mumlar ve canlı fiyat.",
      table: "Piyasa tablosu", tableDesc: "Canlı fiyatlar; 24 saat, hafta ve ay değişimi, zirveye uzaklık.",
      heat: "Piyasa ısı haritası", heatDesc: "Tüm varlıklar büyüklük ve değişimle: canlı, dün, geçen hafta, geçen ay.",
      heatThere: "Bu panoda ısı haritası zaten var.", full: "Bir panoda en çok 24 araç olabilir.",
      flow: "Canlı akış paneli", flowDesc: "Bir varlığın canlı akışından tek bir panel; spot ya da vadeli.",
      market: "Piyasa", spot: "Spot", futures: "Vadeli",
      flowLimit: "Hesabınızda en çok 3 canlı akış çalışabilir (şu an: {list}). Bu akışların panellerini dilediğiniz kadar ekleyebilirsiniz.",
      flowDup: "Bu akışın bu paneli bu panoda zaten var.", flowUsed: "Hesabınızdaki canlı akışlar: {n} / 3. Bir varlık ve piyasa, paneli ve panosu ne olursa olsun bir akıştır.",
      flowOnlyCrypto: "Canlı akış yalnızca kripto varlıklar için vardır.", connecting: "Bağlanıyor…", flowFail: "Bu akış yüklenemedi.",
      mctx: "Piyasa bağlamı", mctxDesc: "Dominans, toplam piyasa değeri, DXY, tahvil faizi, endeks vadelileri, altın ve gümüş, BTC korelasyonu.",
      etf: "ETF akışları", etfDesc: "ABD spot ETF'lerinin net akışı: son işlem günü ve son beş gün.",
      stable: "Stabilcoinler", stableDesc: "Stabilcoinlerin toplam değeri, günlük net giriş ve coinler.",
      rot: "Göreli güç haritası", rotDesc: "Her kripto varlık BTC'ye göre 30 ve 7 günde; seçilen coin hafta hafta izlenir.", vol: "Oynaklık", volDesc: "Her varlığın olağan günü, en sert günü ve bugünün kendi yılı içindeki yeri.",
      fed: "Fed ve enflasyon", fedDesc: "Gelecek FOMC toplantıları ve piyasanın fiyatladığı olasılıklar, hedef faiz ve enflasyon.",
      events: "Haftalık olaylar", eventsDesc: "Bu haftanın ve gelecek haftanın ekonomik olayları (UTC).",
      returns: "Aylık getiriler", returnsDesc: "Her ayın değişimi, yıl yıl: bir kripto varlık, endeks ya da emtia.",
      widgetFail: "Bu araç yüklenemedi.",
      presets: "Şablonlar", presetHint: "Şablon, araçlarını bu panoya ekler; panoda olan araçlar yerinde kalır.",
      pOverview: "Piyasa özeti", pOverviewDesc: "Piyasa tablosu, ısı haritası, piyasa bağlamı ve ETF akışları.",
      pMacro: "Makro ve takvim", pMacroDesc: "Haftalık olaylar, Fed ve enflasyon, stabilcoinler, ETF akışları ve piyasa bağlamı.",
      pAsset: "Tek varlık", pAssetDesc: "Bir varlığın analiz grafiği, CVD, emir defteri, gerçekleşen işlemler ve aylık getirileri.",
      presetDone: "Eklendi: {n}.", presetSkip: "Zaten panoda: {n}.", presetFlow: "Canlı akış panelleri eklenmedi: {why}", presetNone: "Bu şablonun bütün araçları zaten panoda.",
      addTitle: "Panoma ekle", addTo: "Pano", addBtn: "Ekle", addThere: "Bu panoda bu araç zaten var.", addBad: "Bu bağlantı eklenebilecek bir araç göstermiyor.",
      open: "Kendi sayfasında aç", toolSettings: "Araç ayarları", remove: "Kaldır", left: "Sola taşı", right: "Sağa taşı", up: "Yukarı taşı", down: "Aşağı taşı", size: "Boyut", drag: "Taşımak için sürükleyin",
      asset: "Varlık", tf: "Zaman dilimi", group: "Varlıklar", groupCrypto: "Kripto", groupStocks: "Tokenize hisseler", groupAll: "Tümü", segStocks: "Hisseler",
      noAnalysis: "analiz yok", chartFail: "Grafik yüklenemedi.", indicators: "Göstergeler", czBtn: "Kritik bölgeler", saveView: "Görüneni kaydet", viewSaved: "Görünen kayıtlı", rCand: "aday",
      paNames: { structure: "BOS / CHoCH", swings: "Tepe ve dipler (HH / LL)", avwap: "AVWAP", fvg: "FVG", range: "Aralık (RH / EQ / RL)" },
      indNote: "Kartın en çok yarısını kaplar; fazlası kaydırılır. Footprint ve TPO grafiğin kendi sayfasında.",
      indNames: { srsi: "Stokastik RSI", oi: "Açık pozisyon", fund: "Fonlama oranı", lsr: "Long/short oranı", basis: "Spot-vadeli fark" }, noQuotes: "Canlı fiyatlar bekleniyor…",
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
    pc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg>',
    open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    ind: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
    pa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l5-6 4 3 5-8 4 5"/><path d="M3 21h18"/></svg>',
    cz: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="4" rx="1"/><rect x="3" y="15" width="18" height="4" rx="1"/><path class="cz-slash" d="M4 2l16 20"/></svg>',
    save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/></svg>'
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
    table: { sizes: ["1x1", "1x2", "2x1", "2x2", "4x1"], size: "2x1", single: true, cfg: function () { return { group: "crypto" }; }, mount: mountTable, href: function () { return "index.html"; } },
    heat: { sizes: ["2x1", "2x2", "3x2", "4x1", "4x2"], size: "2x2", single: true, cfg: function () { return {}; }, mount: mountHeat, href: function () { return "market-map"; } },
    flow: { sizes: ["1x1", "1x2", "1x3", "2x1", "2x2", "2x3", "3x1", "3x2", "3x3", "4x1", "4x2", "4x3"], size: "2x1", cfg: function () { return { asset: "BTCUSDT", market: "spot", panel: "cvd" }; }, mount: mountFlow, href: function (c) { return "flow?asset=" + encodeURIComponent(c.asset) + (c.market === "futures" ? "&market=futures" : ""); } }
  };
  // Site sections: one module each (MLMWidgets, see mountWidget), the same one its own page uses.
  function widget(name, sizes, size, href, more) {
    TOOLS[name] = Object.assign({ sizes: sizes, size: size, single: true, cfg: function () { return {}; }, mount: mountWidget(name), href: href }, more || {});
  }
  widget("mctx", ["1x2", "2x1", "2x2", "3x1", "4x1"], "2x2", function () { return "market-map#genel"; });
  widget("etf", ["1x2", "2x1", "2x2", "3x1", "4x1"], "3x1", function () { return "etf"; });
  widget("stable", ["2x2", "2x3", "3x2", "4x2", "4x3"], "3x2", function () { return "market-map#stabil"; });
  widget("rot", ["2x2", "3x2", "4x2", "4x3"], "3x2", function () { return "market-map#rotasyon"; });
  widget("vol", ["2x2", "3x2", "4x2", "4x3"], "3x2", function () { return "market-map#oynaklik"; });
  widget("fed", ["2x2", "2x3", "3x2", "4x2", "4x3"], "3x2", function () { return "market-map#fed"; });
  widget("events", ["1x2", "2x1", "2x2", "2x3", "3x2", "4x2"], "2x2", function () { return "weekly-events"; });
  widget("returns", ["2x1", "2x2", "3x2", "4x1", "4x2"], "4x2", function (c) { return "returns?asset=" + encodeURIComponent(c.asset); },
    { single: false, gear: true, cfg: function () { return { asset: "BTCUSDT" }; } });
  TOOLS.chart.gear = TOOLS.flow.gear = true;
  // Indicators of the chart card (cfg.ind, keys of the analysis chart's Indicators menu; footprint and TPO stay on the
  // analysis page, they need a wide chart). Nothing by default.
  var CHART_IND = ["ema", "bb", "st", "psar", "ichi", "vwap", "rsi", "srsi", "macd", "obv", "cvd", "oi", "fund", "lsr", "basis"];
  var IND_FIXED = { ema: "EMA 20/50/200", bb: "Bollinger 20/2", st: "Supertrend 10/3", psar: "Parabolic SAR", ichi: "Ichimoku", vwap: "VWAP", rsi: "RSI 14", macd: "MACD 12/26/9", obv: "OBV", cvd: "Delta / CVD" };
  function indName(k) { return IND_FIXED[k] || w().indNames[k] || k; }
  function chartInd(c) { return (Array.isArray(c.ind) ? c.ind : []).filter(function (k) { return CHART_IND.indexOf(k) > -1; }); }
  function indPrefsOf(c) { var on = chartInd(c), p = {}; CHART_IND.forEach(function (k) { p[k] = on.indexOf(k) > -1; }); return p; }
  var TOOL_ORDER = ["chart", "table", "heat", "mctx", "etf", "stable", "rot", "vol", "fed", "events", "returns"];
  // The live flow page's panels (src/flow, panel()) a board can hold: key → [en, tr, size]; the last four are futures
  // only. The scanner and big trades are left out (assets/scanner.js draws them, one per page).
  var FLOW_PANELS = {
    cvd: ["CVD", "CVD", "2x1"], book: ["Order book", "Emir defteri", "1x2"], tape: ["Time & Sales", "Gerçekleşen işlemler", "1x2"], depth: ["Depth", "Derinlik", "1x1"],
    heat: ["Liquidity heatmap", "Likidite ısı haritası", "3x2"], vp: ["Session volume profile", "Oturum hacim profili", "1x2"], zf: ["Flow in the zone", "Bölgede akış", "2x1"],
    fp: ["Footprint", "Footprint", "3x2"], tpo: ["TPO profile", "TPO profili", "1x2"], opt: ["Options", "Opsiyonlar", "2x1"],
    liq: ["Liquidations", "Likidasyonlar", "1x2"], fund: ["Funding and open interest", "Fonlama ve açık pozisyon", "2x1"], lsb: ["Long/short and basis", "Long/short ve baz", "2x1"], lmap: ["Liquidation map", "Likidasyon haritası", "4x2"]
  };
  var FUTURES_ONLY = { liq: 1, fund: 1, lsb: 1, lmap: 1 };
  function flowPanels(market) { return Object.keys(FLOW_PANELS).filter(function (k) { return market === "futures" || !FUTURES_ONLY[k]; }); }
  function panelName(k) { return FLOW_PANELS[k] ? FLOW_PANELS[k][lang() === "tr" ? 1 : 0] : k; }
  function flowKey(c) { return c.asset + ":" + (c.market === "futures" ? "futures" : "spot"); }
  function toolTitle(it) { return it.type === "flow" ? panelName(it.cfg.panel) : w()[it.type]; }
  function flowLabel(key) { var p = key.split(":"); return MarketUI.baseOf(p[0]) + " " + w()[p[1]].toLowerCase(); }
  function isFlowAsset(a) { return /^[A-Z0-9]{2,15}USDT$/.test(a); }

  // Analysis chart card. What it shows (indicators, PA layers, Critical Zones) is switched on the card itself, at
  // once; the save icon (lit while the screen differs from what is saved) keeps it in the board (cfg.ind, cfg.pa,
  // cfg.cz false = zones hidden). Unsaved switches stay on screen until the page is loaded again.
  var PA_LAYERS = ["structure", "swings", "avwap", "fvg", "range"];
  var PA_SW = { structure: "#e27bd0", swings: "var(--up,#3c7a57)", avwap: "var(--fg)", fvg: "var(--muted)", range: "#2f5d7c" };
  function viewOf(c) { return { ind: chartInd(c), pa: (Array.isArray(c.pa) ? c.pa : []).filter(function (k) { return PA_LAYERS.indexOf(k) > -1; }), cz: c.cz !== false }; }
  function sameView(a, b) { return a.cz === b.cz && a.ind.slice().sort().join() === b.ind.slice().sort().join() && a.pa.slice().sort().join() === b.pa.slice().sort().join(); }
  function putView(c, v) { delete c.ind; delete c.pa; delete c.cz; if (v.ind.length) c.ind = v.ind.slice(); if (v.pa.length) c.pa = v.pa.slice(); if (!v.cz) c.cz = false; }
  function mountChart(card, item) {
    var c = item.cfg, gen = 0, ctl = null, digits = null, body = card.body, rep = null, view = viewOf(c);
    var head = card.extra, price = el("span", "bd-price"), tfs = el("div", "bd-tfs");
    tfs.setAttribute("role", "group");
    TFS.forEach(function (tf) {
      var b = el("button", "", tf.toUpperCase()); b.type = "button"; b.dataset.tf = tf;
      b.addEventListener("click", function () { if (c.tf === tf) return; c.tf = tf; changed(); draw(); });
      tfs.appendChild(b);
    });
    // The switches: Indicators and PA open a list; Critical Zones turns the zones on and off.
    var sw = el("span", "bd-sw"), indB = el("button", "bd-icon"), paB = el("button", "bd-icon"), czB = el("button", "bd-icon"), pop = null;
    indB.type = paB.type = czB.type = "button"; indB.innerHTML = ICON.ind; paB.innerHTML = ICON.pa; czB.innerHTML = ICON.cz;
    indB.setAttribute("aria-haspopup", "true"); paB.setAttribute("aria-haspopup", "true");
    sw.appendChild(indB); sw.appendChild(paB); sw.appendChild(czB);
    head.appendChild(tfs); head.appendChild(price); head.appendChild(sw);
    var saveB = card.addIcon(ICON.save, function () { putView(c, view); changed(); syncSw(); });
    var msg = el("div", "bd-msg"); body.appendChild(msg);
    function syncSw() {
      var t = w(), hasPa = !!paOf(), hasZones = !!(rep && !rep.locked && Array.isArray(rep.zones) && rep.zones.length);
      indB.title = t.indicators + (view.ind.length ? " (" + view.ind.length + ")" : ""); indB.setAttribute("aria-label", indB.title); indB.dataset.n = view.ind.length || "";
      paB.title = "PA" + (view.pa.length ? " (" + view.pa.length + ")" : ""); paB.setAttribute("aria-label", paB.title); paB.dataset.n = view.pa.length || ""; paB.hidden = !hasPa;
      czB.title = t.czBtn; czB.setAttribute("aria-label", t.czBtn); czB.setAttribute("aria-pressed", String(view.cz)); czB.hidden = !hasZones;
      var dirty = !sameView(view, viewOf(c));
      saveB.disabled = !dirty; saveB.classList.toggle("on", dirty); saveB.title = dirty ? t.saveView : t.viewSaved; saveB.setAttribute("aria-label", saveB.title);
    }
    function paOf() { return rep && !rep.locked && rep.pa && typeof rep.pa === "object" ? rep.pa : null; }
    // The nearest open FVG to the live price and the newest one (as on the analysis page).
    function fvgPick(list) {
      var pa = paOf(), q = quote(c.asset), p = (q && q.price) || (pa && Number(pa.close)), open = (list || []).filter(function (f) { return Number(f.low) > 0 && Number(f.high) > Number(f.low); });
      if (!open.length) return []; if (!(p > 0)) return open.slice(0, 1);
      var gap = function (f) { return p > f.high ? p - f.high : p < f.low ? f.low - p : 0; }, near = open[0], newest = open[0];
      open.forEach(function (f) { if (gap(f) < gap(near)) near = f; if (Date.parse(f.createdAt) > Date.parse(newest.createdAt)) newest = f; });
      return near === newest ? [near] : [near, newest];
    }
    function applyView() {
      if (!ctl) return syncSw();
      if (ctl.setIndicators) ctl.setIndicators(indPrefsOf({ ind: view.ind }));
      // Only the report's zones go (the chart's own "zones visible" would take the PA layers with them).
      ctl.setZones(view.cz && rep && !rep.locked && Array.isArray(rep.zones) ? rep.zones : [], rep && rep.priceDecimals);
      var pa = paOf(), on = {}, st = pa && pa.structure, rg = pa && pa.range && pa.range.status === "READY" ? pa.range : null;
      view.pa.forEach(function (k) { on[k] = true; });
      if (ctl.setFvg) ctl.setFvg(pa && on.fvg ? fvgPick(pa.fvg) : []);
      if (ctl.setStructure) ctl.setStructure(st && (on.structure || on.avwap || on.swings) ? { state: st.state, events: on.structure ? st.events || [] : [], sweeps: [],
        avwap: on.avwap && st.avwap ? { points: (st.avwap.points || []).map(function (x) { return { time: x[0], value: x[1] }; }) } : null,
        points: on.swings ? { main: (pa.swings || []).map(function (x) { return { label: x[3], time: x[1], price: x[2] }; }) } : null } : null);
      if (ctl.setPaRange) {
        var d = rep && rep.priceDecimals != null ? rep.priceDecimals : digits, lbl = function (name, e) { return name + " " + MarketUI.price(Number(e.price), d) + (e.confirmed === false ? " · " + w().rCand : ""); };
        var start = rg ? (Date.parse(rg.rh.time) < Date.parse(rg.rl.time) ? rg.rh.time : rg.rl.time) : null;
        ctl.setPaRange(rg && on.range ? { start: start, bands: [["resistance", rg.rh.band[0], rg.rh.band[1], lbl("RH", rg.rh)], ["equilibrium", rg.eq.band[0], rg.eq.band[1], lbl("EQ", rg.eq)], ["support", rg.rl.band[0], rg.rl.band[1], lbl("RL", rg.rl)]] } : null);
      }
      syncSw();
    }
    function setView(next) { view = next; applyView(); }
    function closePop() { if (!pop) return; pop.remove(); pop = null; indB.setAttribute("aria-expanded", "false"); paB.setAttribute("aria-expanded", "false"); document.removeEventListener("click", outside, true); document.removeEventListener("keydown", onKey); }
    function outside(e) { if (pop && !pop.contains(e.target) && e.target !== indB && e.target !== paB && !indB.contains(e.target) && !paB.contains(e.target)) closePop(); }
    function onKey(e) { if (e.key === "Escape") closePop(); }
    function openPop(btn, keys, name, swatch, key) {
      var again = pop && pop.dataset.key === key; closePop(); if (again) return;
      pop = el("div", "bd-pop"); pop.dataset.key = key;
      keys.forEach(function (k) {
        var l = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.checked = view[key].indexOf(k) > -1;
        cb.addEventListener("change", function () {
          var list = view[key].filter(function (x) { return x !== k; }); if (cb.checked) list.push(k);
          var next = { ind: view.ind, pa: view.pa, cz: view.cz }; next[key] = list; setView(next);
        });
        l.appendChild(cb); if (swatch) { var i = el("i", "bd-swatch"); i.style.background = swatch[k]; l.appendChild(i); } l.appendChild(document.createTextNode(name(k))); pop.appendChild(l);
      });
      card.root.appendChild(pop);
      var r = btn.getBoundingClientRect(), base = card.root.getBoundingClientRect();
      pop.style.top = (r.bottom - base.top + 4) + "px"; pop.style.left = Math.max(6, Math.min(r.left - base.left, base.width - pop.offsetWidth - 6)) + "px";
      btn.setAttribute("aria-expanded", "true");
      setTimeout(function () { document.addEventListener("click", outside, true); document.addEventListener("keydown", onKey); }, 0);
    }
    indB.addEventListener("click", function () { openPop(indB, CHART_IND, indName, null, "ind"); });
    paB.addEventListener("click", function () { openPop(paB, PA_LAYERS, function (k) { return w().paNames[k]; }, PA_SW, "pa"); });
    czB.addEventListener("click", function () { setView({ ind: view.ind, pa: view.pa, cz: !view.cz }); });
    function paint() {
      var d = quote(c.asset); price.textContent = ""; if (!d) return;
      if (digits == null) digits = MarketUI.digitsFor(d.price);
      price.textContent = MarketUI.price(d.price, digits);
      var ch = d.live ? d.price / d.live - 1 : NaN, s = el("small", MarketUI.signClass(ch), isFinite(ch) ? MarketUI.pct(ch) : ""); price.appendChild(s);
      if (ctl) ctl.setLivePrice(d.price);
    }
    // The candles and the zones' report load side by side; the zones go on as soon as both are in (as on the home
    // page), not after the candles.
    function report() { return ready.then(function () { return reportOf(entryOf(c.asset, c.tf)); }); }
    function setZones(r) { rep = r; applyView(); }
    function draw() {
      var my = ++gen, repP = report(); digits = null; rep = null; closePop();
      card.setPills([MarketUI.baseOf(c.asset)]); card.setHref(TOOLS.chart.href(c));
      tfs.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tf === c.tf)); });
      paint(); syncSw();
      if (ctl && ctl.reload) {
        Promise.all([ctl.reload(c.tf, { pair: c.asset, decimalsFor: MarketUI.digitsFor }), repP]).then(function (got) { if (my !== gen) return; msg.hidden = true; setZones(got[1]); paint(); })
          .catch(function () { if (my === gen) { msg.textContent = w().chartFail; msg.hidden = false; } });
        return;
      }
      msg.textContent = w().loading; msg.hidden = false;
      // The chart sits in a column: the price chart above, the indicator box (when indicators are on) below it.
      var slot = el("div", "bd-chart"), host = el("div", "bd-chart-host"); slot.appendChild(host); body.appendChild(slot);
      Promise.all([LiveChart.show(host, { pair: c.asset, timeframe: c.tf, decimalsFor: MarketUI.digitsFor, indPane: 90, indShare: 0.5 }), repP]).then(function (got) {
        var x = got[0];
        if (my !== gen || destroyed) { x.destroy(); slot.remove(); return; }
        ctl = x; msg.hidden = true; setZones(got[1]); paint();
      }).catch(function () { if (my === gen) { slot.remove(); msg.textContent = w().chartFail; msg.hidden = false; } });
    }
    var destroyed = false;
    function onQuotes() { paint(); }
    document.addEventListener("mlm-quotes", onQuotes);
    var langObs = new MutationObserver(function () { if (ctl && ctl.setLocale) ctl.setLocale(); paint(); applyView(); });
    langObs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    draw();
    return {
      // After the gear dialog: a new asset or timeframe redraws; the shown switches are those just saved.
      update: function () { view = viewOf(c); ctl && ctl.destroy(); ctl = null; body.querySelectorAll(".bd-chart").forEach(function (x) { x.remove(); }); draw(); },
      // The dialog's indicator boxes act on the screen at once (not saved until Save).
      view: function () { return view; },
      setView: setView,
      saved: function () { syncSw(); },
      destroy: function () { destroyed = true; gen++; closePop(); document.removeEventListener("mlm-quotes", onQuotes); langObs.disconnect(); if (ctl) ctl.destroy(); ctl = null; }
    };
  }
  // Market table: the asset group is chosen on the card (Crypto / Stocks / All, as the chart's timeframes); "All" lists
  // both groups under their own heading. Every asset of the group is listed (no row limit, no settings): the card
  // scrolls inside.
  function mountTable(card, item) {
    var c = item.cfg, wrap = el("div", "bd-table-wrap"), table = el("table", "bd-table"), thead = el("thead"), tbody = el("tbody");
    table.appendChild(thead); table.appendChild(tbody); wrap.appendChild(table); card.body.appendChild(wrap);
    var msg = el("div", "bd-msg"); card.body.appendChild(msg);
    var digits = {}, seg = el("div", "bd-tfs"); seg.setAttribute("role", "group"); card.extra.appendChild(seg);
    function chg(p, ref) { return ref ? p / ref - 1 : NaN; }
    function cell(ratio) { var td = el("td", MarketUI.signClass(ratio), isFinite(ratio) ? MarketUI.pct(ratio) : "—"); return td; }
    function list(group) {
      var order = window.MLMQuotes ? MLMQuotes.order : [];
      var out = order.filter(function (s) { return (group === "stocks") === MarketUI.isTokenized(s) && quote(s); });
      return out;
    }
    function segment() {
      var t = w(); seg.textContent = "";
      [["crypto", t.groupCrypto], ["stocks", t.segStocks], ["all", t.groupAll]].forEach(function (g) {
        var b = el("button", "", g[1]); b.type = "button"; b.setAttribute("aria-pressed", String(c.group === g[0]));
        if (g[0] === "stocks") b.title = t.groupStocks;
        b.addEventListener("click", function () { if (c.group === g[0]) return; c.group = g[0]; changed(); segment(); render(); wrap.scrollTop = 0; });
        seg.appendChild(b);
      });
    }
    function head() {
      var t = w(), tr = el("tr");
      [t.colAsset, t.colPrice, t.col24h, t.colWeek, t.colMonth, t.colAth].forEach(function (x) { tr.appendChild(el("th", "", x)); });
      thead.textContent = ""; thead.appendChild(tr);
    }
    function render() {
      var t = w(), any = false, frag = document.createDocumentFragment();
      card.setPills([]);
      var groups = c.group === "all" ? [["crypto", t.groupCrypto], ["stocks", t.groupStocks]] : [[c.group === "stocks" ? "stocks" : "crypto", ""]];
      groups.forEach(function (g) {
        var rows = list(g[0]); if (!rows.length) return;
        if (g[1]) { var gh = el("tr", "bd-gh"), td = el("td", "", g[1]); td.colSpan = 6; gh.appendChild(td); frag.appendChild(gh); }
        rows.forEach(function (s) {
          var d = quote(s); any = true;
          if (digits[s] == null) digits[s] = MarketUI.digitsFor(d.price);
          var tr = el("tr"), name = el("td"); name.appendChild(el("b", "", MarketUI.baseOf(s))); name.appendChild(el("small", "", MarketUI.nameOf(s)));
          tr.appendChild(name); tr.appendChild(el("td", "", MarketUI.price(d.price, digits[s])));
          tr.appendChild(cell(chg(d.price, d.live))); tr.appendChild(cell(chg(d.price, d.week))); tr.appendChild(cell(chg(d.price, d.month))); tr.appendChild(cell(d.ath ? d.price / d.ath - 1 : NaN));
          tr.addEventListener("click", function () { location.href = "bulletin?asset=" + encodeURIComponent(s); });
          frag.appendChild(tr);
        });
      });
      tbody.textContent = ""; tbody.appendChild(frag);
      msg.textContent = t.noQuotes; msg.hidden = any; wrap.hidden = !any;
    }
    segment(); head(); render();
    var langObs = new MutationObserver(function () { segment(); head(); render(); });
    langObs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    document.addEventListener("mlm-quotes", render);
    return {
      update: function () { segment(); render(); },
      destroy: function () { document.removeEventListener("mlm-quotes", render); langObs.disconnect(); }
    };
  }


  // ---- Site sections: each is a module of its own (assets/etf-card.js, fed-card.js, market-context.js,
  // stable-card.js, returns-table.js, events-table.js) that its page and the board both use, through
  // MLMWidgets[name].mount(el, cfg) → { update(cfg), destroy() }. The board loads a module's script (MLMWidgetSrc in
  // board.html) the first time one of its cards is shown; its requests are made once per page.
  var widgetJs = {};
  function widgetScript(name) {
    var src = window.MLMWidgetSrc && window.MLMWidgetSrc[name];
    if (!src) return Promise.reject(new Error("no script"));
    return widgetJs[src] || (widgetJs[src] = loadScript(src).catch(function (e) { widgetJs[src] = null; throw e; })); // one load per file (rot and vol share one)
  }
  function mountWidget(name) {
    return function (card, item) {
      var host = el("div", "bd-wg"), msg = el("div", "bd-msg", w().loading), inst = null, dead = false;
      card.body.appendChild(host); card.body.appendChild(msg);
      function head() {
        var c = item.cfg;
        card.setHref(TOOLS[name].href(c));
        card.setPills(name === "returns" ? [window.MLMReturnsTable ? MLMReturnsTable.label(c.asset) : MarketUI.baseOf(c.asset)] : []);
      }
      head();
      widgetScript(name).then(function () {
        if (dead) return;
        msg.remove(); head(); inst = window.MLMWidgets[name].mount(host, item.cfg);
      }).catch(function () { if (!dead) msg.textContent = w().widgetFail; });
      return {
        update: function () { head(); if (inst) inst.update(item.cfg); },
        destroy: function () { dead = true; if (inst) inst.destroy(); host.remove(); msg.remove(); }
      };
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

  // ---- Live flows: each flow (asset and market) runs once on the page, as MLMFlowCreate[market]({ root, asset }) with
  // its own copy of the live flow page's markup (parked, never shown). A flow card of the open board borrows that
  // flow's panel card and gives it back when it closes. A flow no shown board holds any more is ended.
  var flows = {}, flowTpl = null, flowJs = {}, flowPark = null;
  function loadScript(src) {
    return new Promise(function (ok, fail) { var x = document.createElement("script"); x.src = src; x.onload = ok; x.onerror = fail; document.head.appendChild(x); });
  }
  function flowTemplate() {
    return flowTpl || (flowTpl = fetch("/flow", { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (html) {
      var main = new DOMParser().parseFromString(html, "text/html").querySelector("main");
      if (!main) throw new Error("no flow markup");
      main.querySelectorAll("script").forEach(function (x) { x.remove(); });
      return main;
    }).catch(function (e) { flowTpl = null; throw e; }));
  }
  function flowScript(market) {
    return flowJs[market] || (flowJs[market] = loadScript(window.MLMFlowSrc[market]).catch(function (e) { flowJs[market] = null; throw e; }));
  }
  // Start the flows of the boards this device shows and end the ones no board holds any more.
  function syncFlows() {
    if (!flowPark) { flowPark = el("div", "bd-park"); flowPark.hidden = true; document.body.appendChild(flowPark); }
    var want = {};
    visible().forEach(function (b) { b.items.forEach(function (it) { if (it.type === "flow" && !want[flowKey(it.cfg)]) want[flowKey(it.cfg)] = it.cfg; }); });
    Object.keys(flows).forEach(function (k) {
      if (want[k]) return;
      var f = flows[k]; f.dead = true; if (f.inst) f.inst.destroy(); if (f.root) f.root.remove(); delete flows[k];
    });
    Object.keys(want).forEach(function (k) {
      if (flows[k]) return;
      var c = want[k], f = flows[k] = { key: k, inst: null, root: null, dead: false };
      f.ready = Promise.all([flowTemplate(), flowScript(c.market)]).then(function (got) {
        if (f.dead) return f;
        f.root = document.importNode(got[0], true); f.root.className = "bd-flow-src"; flowPark.appendChild(f.root);
        f.inst = window.MLMFlowCreate[c.market]({ root: f.root, asset: c.asset });
        showFlows(); return f;
      });
    });
    showFlows();
  }
  // Each flow draws only the panels the open board shows.
  function showFlows() {
    var b = data && board(), on = {};
    if (b) b.items.forEach(function (it) { if (it.type === "flow") (on[flowKey(it.cfg)] = on[flowKey(it.cfg)] || []).push(it.cfg.panel); });
    Object.keys(flows).forEach(function (k) { if (flows[k].inst) flows[k].inst.show(on[k] || []); });
  }
  // The flows of the account, in the order they were first added: their colour on the cards and in the tools panel.
  function flowOrder() { return Object.keys(flowsUsed()); }
  function flowColor(key) { var i = flowOrder().indexOf(key); return i < 0 ? 0 : i % 3; }
  function flowPill(c) { var t = w(); return MarketUI.baseOf(c.asset) + " " + (c.market === "futures" ? t.futures : t.spot).toLowerCase(); }

  function mountFlow(card, item) {
    var c = item.cfg, gen = 0, key = null, sec = null, destroyed = false;
    var msg = el("div", "bd-msg", w().connecting), host = el("div", "board bd-fp");
    host.classList.toggle("one", $("bd-grid").classList.contains("one"));
    card.body.appendChild(msg); card.body.appendChild(host);
    function release() { var f = flows[key]; if (sec && f && f.root && sec.parentNode === host) { sec.hidden = true; f.root.appendChild(sec); } sec = null; }
    function attach() {
      var my = ++gen; release(); key = flowKey(c);
      card.setPills([flowPill(c)], "fc" + flowColor(key)); card.setHref(TOOLS.flow.href(c)); card.title.textContent = toolTitle(item);
      msg.textContent = w().connecting; msg.hidden = false;
      syncFlows();
      var f = flows[key]; if (!f) return;
      f.ready.then(function () {
        if (my !== gen || destroyed || !f.inst) return;
        sec = f.inst.card(c.panel); if (!sec) return;
        host.appendChild(sec); msg.hidden = true; showFlows();
      }, function () { if (my === gen) msg.textContent = w().flowFail; });
    }
    attach();
    return {
      update: attach,
      destroy: function () { destroyed = true; gen++; release(); }
    };
  }

  // ---- Data and storage ------------------------------------------------------------------------------------------
  var data = null, active = null, editing = false, mounted = {}, saveTimer = null, member = false, fresh = null;
  function defaults() {
    var t = w();
    return { v: 1, boards: [{ id: uid(), name: t.firstBoard, pc: true, mobile: true, items: [
      { id: uid(), type: "chart", size: "2x2", cfg: { asset: "BTCUSDT", tf: "4h" } },
      { id: uid(), type: "table", size: "2x1", cfg: { group: "crypto" } },
      { id: uid(), type: "heat", size: "2x2", cfg: {} }
    ] }], updatedAt: NEVER, base: null, dirty: false }; // never saved: the account's copy wins over it; not sent until changed
  }
  // The page's own check of the rules (the server checks them again): drops what does not fit instead of failing.
  function clean(d) {
    if (!d || d.v !== 1 || !Array.isArray(d.boards) || !d.boards.length) return null;
    var mobileSeen = false, boards = d.boards.slice(0, MAX_BOARDS).map(function (b) {
      var once = {}, seen = {}, list = [];
      (Array.isArray(b.items) ? b.items : []).forEach(function (it) {
        // Stage 2 boards: one flow card with a list of panels → one card per panel.
        if (it && it.type === "flow" && it.cfg && Array.isArray(it.cfg.panels) && !it.cfg.panel) {
          it.cfg.panels.forEach(function (k, i) { list.push({ id: i ? uid() : it.id, type: "flow", size: FLOW_PANELS[k] ? FLOW_PANELS[k][2] : "", cfg: { asset: it.cfg.asset, market: it.cfg.market, panel: k } }); });
        } else list.push(it);
      });
      var items = list.filter(function (it) {
        if (!it || !TOOLS[it.type]) return false;
        if (TOOLS[it.type].single) { if (once[it.type]) return false; once[it.type] = true; }
        if (it.type === "table" && it.cfg) delete it.cfg.rows; // the row setting was removed: every asset is listed
        if (it.type === "returns" && !/^[A-Za-z0-9]{2,20}$/.test(String((it.cfg || {}).asset))) it.cfg = {};
        if (it.type === "flow") {
          var fc = it.cfg || {}, market = fc.market === "futures" ? "futures" : "spot";
          if (!isFlowAsset(String(fc.asset)) || flowPanels(market).indexOf(fc.panel) < 0) return false;
          var k = flowKey(fc) + ":" + fc.panel; if (seen[k]) return false; seen[k] = 1;
          it.cfg = { asset: String(fc.asset), market: market, panel: fc.panel };
          if (TOOLS.flow.sizes.indexOf(it.size) < 0) it.size = FLOW_PANELS[fc.panel][2];
        }
        if (TOOLS[it.type].sizes.indexOf(it.size) < 0) it.size = TOOLS[it.type].size;
        it.cfg = Object.assign(TOOLS[it.type].cfg(), it.cfg || {});
        if (!/^[a-z0-9]{4,16}$/.test(String(it.id))) it.id = uid();
        return true;
      }).slice(0, MAX_ITEMS);
      var mob = !!b.mobile && !mobileSeen; if (mob) mobileSeen = true;
      return { id: /^[a-z0-9]{4,16}$/.test(String(b.id)) ? b.id : uid(), name: String(b.name || "").slice(0, 40) || w().firstBoard, pc: !!b.pc || !mob, mobile: mob, items: items };
    });
    var keys = {}; // at most 3 flows in the account: cards of later ones are dropped
    boards.forEach(function (b) { b.items = b.items.filter(function (it) { if (it.type !== "flow") return true; var k = flowKey(it.cfg); if (!keys[k] && Object.keys(keys).length >= 3) return false; keys[k] = 1; return true; }); });
    return { v: 1, boards: boards, updatedAt: d.updatedAt || new Date(0).toISOString() };
  }
  // The browser's copy belongs to the member who saved it: another member signing in on this browser does not get it.
  // Besides the boards it keeps base (the account copy's time it was last in step with, null: none yet; missing in
  // copies from before this) and dirty (changed here and not yet saved with the account).
  function local() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!d || !(d.owner === owner || d.owner === undefined)) return null; // copies from before the owner mark are taken
      var c = clean(d); if (!c) return null;
      c.base = typeof d.base === "string" || d.base === null ? d.base : undefined; c.dirty = !!d.dirty;
      return c;
    } catch (e) { return null; }
  }
  function keepLocal() { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({ owner: owner }, data))); } catch (e) {} }
  function payload() { return { v: 1, boards: data.boards }; }
  function changed() { data.updatedAt = new Date().toISOString(); data.dirty = true; keepLocal(); clearTimeout(saveTimer); saveTimer = setTimeout(push, 800); }
  // The account's copy as this page's: in step with it, nothing waiting.
  function take(raw, at) { var d = clean(Object.assign({}, raw, { updatedAt: at })); if (!d) return false; d.base = at; d.dirty = false; data = d; keepLocal(); render(); return true; }
  // Saves go one at a time: each sends the account time it starts from (base), and the server refuses it (409, with
  // its copy, which this page then takes) when its copy is not that one: changed meanwhile on another device. The
  // time is the server's, never this device's clock.
  function push() {
    if (sending) { again = true; return; }
    sending = true; again = false;
    var sentAt = data.updatedAt, body = { data: payload(), updatedAt: data.updatedAt };
    if (data.base !== undefined) body.base = data.base;
    fetch("/api/auth/board", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (b) { return { status: r.status, body: b }; }); })
      .then(function (res) {
        if (res.status === 409 && res.body && res.body.data) { take(res.body.data, res.body.updatedAt); again = false; return; }
        if (res.status === 200 && res.body && res.body.updatedAt) { data.base = res.body.updatedAt; if (data.updatedAt === sentAt) data.dirty = false; keepLocal(); }
        $("bd-sync").hidden = res.status === 200;
      }).catch(function () { $("bd-sync").hidden = false; })
      .then(function () { sending = false; if (again) push(); });
  }
  function pull() {
    return fetch("/api/auth/board", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      if (!b || sending) return; // a save on its way settles it
      if (!b.data) { // nothing with the account yet: this browser's boards go up once changed here (the example board does not)
        if (data.dirty || (data.base === undefined && data.updatedAt > NEVER)) { data.base = null; push(); }
        return;
      }
      if (b.updatedAt === data.base) { if (data.dirty) push(); return; } // in step: only this page's own changes are waiting
      // A copy from before the base mark that is newer by its old rule goes up once, as it would have then.
      if (data.base === undefined && data.updatedAt > NEVER && data.updatedAt > b.updatedAt) { data.base = b.updatedAt; push(); return; }
      // The account changed (another device) or this page never had its copy (a new device, the example board): the
      // account's boards win, also over changes made here before they came.
      take(b.data, b.updatedAt);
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
    if (MOBILE && !active) { unmountAll(); syncFlows(); $("bd-mhead").hidden = true; setTools(false); chooser(); return; }
    if (!MOBILE) tabs();
    else $("bd-mname").textContent = board().name;
    grid(); syncFlows();
    [$("bd-add"), $("bd-madd")].forEach(function (b) { b.setAttribute("aria-pressed", String(editing)); b.textContent = editing ? t.done : t.tools; });
  }
  function tabs() {
    var t = w(), box = $("bd-tabs"); box.textContent = "";
    // Computers list the PC boards; a board marked Mobile only is listed last, with its mark, so it can be edited here.
    var list = data.boards.filter(function (b) { return b.pc; }).concat(data.boards.filter(function (b) { return !b.pc; }));
    list.forEach(function (b) {
      var tab = el("button", "bd-tab"); tab.type = "button"; tab.setAttribute("role", "tab"); tab.setAttribute("aria-selected", String(b.id === active));
      tab.appendChild(document.createTextNode(b.name));
      // Where the board is shown: a computer and/or a phone icon.
      var mk = el("span", "bd-mk"), on = [];
      if (b.pc) { mk.insertAdjacentHTML("beforeend", ICON.pc); on.push(t.onPc); }
      if (b.mobile) { mk.insertAdjacentHTML("beforeend", ICON.phone); on.push(t.onPhone); }
      mk.title = on.join(" · "); tab.setAttribute("aria-label", b.name + " · " + on.join(", "));
      tab.appendChild(mk);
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
  // ---- Layout (README "Personal board", layout; the places: assets/grid-place.js). On a four-column screen every
  // card has a place, it.x (column 0–3) and it.y (row); empty cells stay empty, so a card can be dragged into a gap.
  // Narrower screens show the cards in the same order (by row, then column), as before.
  var GRID_COLS = 4, GP = window.MLMGridPlace;
  var GPO = { cols: GRID_COLS, size: function (it) { return it.size; }, key: function (it) { return it.id; } };
  function span(it) { return GP.span(it, GPO); }
  function settle(items, first) { GP.settle(items, first, null, GPO); }
  var dragger = GP.dragger(Object.assign({
    grid: function () { return $("bd-grid"); }, items: function () { return board().items; },
    on: function () { return editing && cols() === GRID_COLS; },
    show: layoutCards, keep: function () { changed(); grid(); }
  }, GPO));
  function dragging() { return dragger.current(); }
  // Moves a card by the arrow buttons: a column left or right on four columns; elsewhere it trades places with the card
  // before or after it.
  function nudge(it, d) {
    var items = board().items;
    if (cols() === GRID_COLS) { var x = it.x + d; if (x < 0 || x + span(it).w > GRID_COLS) return; it.x = x; settle(items, it); }
    else {
      var i = items.indexOf(it), o = items[i + d]; if (!o) return;
      var p = [it.x, it.y]; it.x = o.x; it.y = o.y; o.x = p[0]; o.y = p[1]; settle(items, it);
    }
    changed(); grid();
  }
  // Puts every card on its place (four columns) or in order with its width (narrower). While editing on four columns
  // the empty cells show as dashed boxes, with one empty row under the last card, so a card can go below everything.
  function layoutCards() {
    var b = board(), g = $("bd-grid"), n = cols();
    b.items.forEach(function (it, i) {
      var m = mounted[it.id]; if (!m) return; var sp = span(it);
      if (n === GRID_COLS) { m.card.root.style.gridColumn = (it.x + 1) + " / span " + sp.w; m.card.root.style.gridRow = (it.y + 1) + " / span " + sp.h; m.card.left.disabled = it.x === 0; m.card.right.disabled = it.x + sp.w >= GRID_COLS; }
      else { m.card.root.style.gridColumn = "span " + Math.min(sp.w, n); m.card.root.style.gridRow = n === 1 ? "auto" : "span " + sp.h; m.card.left.disabled = i === 0; m.card.right.disabled = i === b.items.length - 1; }
    });
    var d = dragging(), rows = editing && n === GRID_COLS && b.items.length ? Math.max(GP.bottom(b.items, GPO), d ? d.bottom : 0) + 1 : 0;
    GP.slots(g, b.items, GPO, rows, "bd-slot");
  }
  function grid() {
    var b = board(), g = $("bd-grid"), n = cols(), ids = {};
    settle(b.items, null);
    g.classList.toggle("one", n === 1); g.classList.toggle("editing", editing);
    b.items.forEach(function (it) { ids[it.id] = 1; });
    Object.keys(mounted).forEach(function (id) { if (!ids[id]) unmount(id); });
    b.items.forEach(function (it, i) {
      var m = mounted[it.id];
      if (!m) { m = mounted[it.id] = { card: makeCard(it) }; g.appendChild(m.card.root); m.inst = TOOLS[it.type].mount(m.card, it); }
      g.appendChild(m.card.root); // order
      m.card.sizeSel.value = it.size;
      // One column (phones): the cards move up and down.
      m.card.left.textContent = n === 1 ? "↑" : "←"; m.card.right.textContent = n === 1 ? "↓" : "→";
      m.card.left.title = n === 1 ? w().up : w().left; m.card.right.title = n === 1 ? w().down : w().right;
      m.card.title.textContent = toolTitle(it);
    });
    layoutCards();
    g.querySelectorAll(".bd-fp").forEach(function (h) { h.classList.toggle("one", n === 1); });
    var add = $("bd-add-card");
    if (!editing && !b.items.length) { g.appendChild(add); add.hidden = false; add.textContent = "+ " + w().addTool; } else add.hidden = true;
    if (fresh && mounted[fresh]) { var nc = mounted[fresh].card.root; nc.classList.add("bd-fresh"); nc.scrollIntoView({ block: n === 1 ? "start" : "nearest", behavior: "smooth" }); setTimeout(function () { nc.classList.remove("bd-fresh"); }, 1600); }
    fresh = null;
    if (editing) drawTools();
  }
  function makeCard(it) {
    var t = w(), root = el("section", "bd-card"), headEl = el("div", "bd-head"), title = el("span", "bd-title"), pills = el("span"), extra = el("span");
    pills.style.display = extra.style.display = "contents";
    root.dataset.type = it.type; root.dataset.id = it.id;
    var icons = el("span", "bd-icons"), gear = el("button", "bd-icon"), link = el("a", "bd-icon");
    gear.type = "button"; gear.innerHTML = ICON.gear; gear.setAttribute("aria-label", t.toolSettings); gear.title = t.toolSettings;
    link.innerHTML = ICON.open; link.target = "_blank"; link.rel = "noopener"; link.setAttribute("aria-label", t.open); link.title = t.open;
    if (TOOLS[it.type].gear) icons.appendChild(gear);
    icons.appendChild(link);
    headEl.appendChild(title); headEl.appendChild(pills); headEl.appendChild(extra); headEl.appendChild(icons);
    var body = el("div", "bd-body");
    // Edit controls: drag handle, move left/right, size, remove.
    var ed = el("div", "bd-ed"), grip = el("span", "grip", "⠿"), left = el("button", "", "←"), right = el("button", "", "→"), sizeSel = el("select"), rm = el("button", "", "✕");
    grip.title = t.drag; left.type = right.type = rm.type = "button"; left.title = t.left; right.title = t.right; rm.title = t.remove; sizeSel.title = t.size;
    TOOLS[it.type].sizes.forEach(function (s) { var o = el("option", "", s.replace("x", "×")); o.value = s; sizeSel.appendChild(o); });
    ed.appendChild(grip); ed.appendChild(left); ed.appendChild(right); ed.appendChild(sizeSel); ed.appendChild(rm);
    root.appendChild(headEl); root.appendChild(body); root.appendChild(ed);
    left.addEventListener("click", function () { nudge(it, -1); }); right.addEventListener("click", function () { nudge(it, 1); });
    // A new size keeps the card's place; cards it now covers move down.
    sizeSel.addEventListener("change", function () { it.size = sizeSel.value; settle(board().items, it); changed(); grid(); window.dispatchEvent(new Event("resize")); });
    rm.addEventListener("click", function () { removeItem(it); });
    gear.addEventListener("click", function () { toolDialog(it); });
    // Drag and drop (computers). Four columns: anywhere on the grid (dragOver, on the grid). Two columns: dropped on
    // another card, the two trade places.
    grip.draggable = true;
    grip.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", it.id); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setDragImage(root, 20, 20); } catch (x) {} dragger.start(it, root, e); });
    grip.addEventListener("dragend", dragger.end);
    root.addEventListener("dragover", function (e) { var d = dragging(); if (!editing || !d || cols() === GRID_COLS || d.it === it) return; e.preventDefault(); root.classList.add("drag-over"); });
    root.addEventListener("dragleave", function () { root.classList.remove("drag-over"); });
    root.addEventListener("drop", function (e) {
      root.classList.remove("drag-over");
      var d = dragging(); if (!d || cols() === GRID_COLS || d.it === it) return; e.preventDefault();
      var a = d.it, p = [a.x, a.y]; a.x = it.x; a.y = it.y; it.x = p[0]; it.y = p[1]; settle(board().items, a); dragger.dropped();
    });
    return {
      root: root, body: body, extra: extra, title: title, sizeSel: sizeSel, left: left, right: right,
      setPills: function (list, cls) { pills.textContent = ""; list.forEach(function (p) { pills.appendChild(el("span", "bd-pill" + (cls ? " " + cls : ""), p)); }); },
      setHref: function (h) { link.href = h; },
      // A tool's own icon, before the gear.
      addIcon: function (svg, onClick) { var b = el("button", "bd-icon"); b.type = "button"; b.innerHTML = svg; b.addEventListener("click", onClick); icons.insertBefore(b, icons.firstChild); return b; }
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
  function onBoard(b, key, panel, exceptId) { return b.items.filter(function (it) { return it.type === "flow" && it.id !== exceptId && flowKey(it.cfg) === key && it.cfg.panel === panel; })[0] || null; }
  function limitText(used) { return fill(w().flowLimit, { list: Object.keys(used).map(flowLabel).join(", ") }); }

  // ---- Tools panel: beside the board (a sheet from the bottom on phones). "+" adds the tool to the open board and
  // the card appears at once; "✓" marks what the board already holds (pressed again, it removes it). While the panel
  // is open the cards show their edit controls.
  var toolAsset = null, toolMarket = "spot", toolErr = "";
  function setTools(on) {
    editing = !!on; toolErr = ""; toolInfo = "";
    $("bd-tools").hidden = !editing; $("bd-wrap").classList.toggle("tools-open", editing);
  }
  function addItem(it) { board().items.push(it); fresh = it.id; toolErr = toolInfo = ""; changed(); grid(); syncFlows(); }
  function removeItem(it) { var items = board().items, i = items.indexOf(it); if (i < 0) return; items.splice(i, 1); toolErr = toolInfo = ""; changed(); grid(); syncFlows(); }
  // ---- Templates: ready sets of tools a member starts from and changes freely. Applying one adds its tools to the
  // open board with the same checks as "+" (24 cards, tools held once, a flow's panel once, 3 flows in the account);
  // what is already there or does not fit is named, not added.
  var PRESETS = [
    { key: "pOverview", items: function () { return [["table", "2x2", { group: "crypto" }], ["heat", "2x2"], ["mctx", "2x2"], ["etf", "2x1"]]; } },
    { key: "pMacro", items: function () { return [["events", "2x2"], ["fed", "2x2"], ["stable", "2x2"], ["etf", "2x1"], ["mctx", "2x1"]]; } },
    { key: "pAsset", asset: true, items: function (a) { return [["chart", "2x2", { asset: a, tf: "4h" }], ["flow", "2x1", { asset: a, market: "spot", panel: "cvd" }], ["flow", "1x2", { asset: a, market: "spot", panel: "book" }], ["flow", "1x2", { asset: a, market: "spot", panel: "tape" }], ["returns", "2x2", { asset: a }]]; } }
  ];
  var presetAsset = "BTCUSDT", toolInfo = "";
  // Why item it cannot go on board b ("" when it can): the rules of the "+" buttons, for templates and links.
  function blockedOn(b, it) {
    var t = w();
    if (b.items.length >= MAX_ITEMS) return t.full;
    if (TOOLS[it.type].single && b.items.some(function (x) { return x.type === it.type; })) return t.addThere;
    if (it.type === "flow") {
      var key = flowKey(it.cfg), used = flowsUsed();
      if (onBoard(b, key, it.cfg.panel)) return t.flowDup;
      if (!used[key] && Object.keys(used).length >= 3) return limitText(used);
    }
    return "";
  }
  function applyPreset(p) {
    var t = w(), b = board(), added = [], skipped = [], flowWhy = "";
    p.items(presetAsset).forEach(function (x) {
      var it = { id: uid(), type: x[0], size: x[1], cfg: Object.assign(TOOLS[x[0]].cfg(), x[2] || {}) }, why = blockedOn(b, it), name = toolTitle(it);
      if (!why) { b.items.push(it); added.push(it); return; }
      if (it.type === "flow" && why !== t.flowDup) flowWhy = why; else skipped.push(name);
    });
    toolErr = flowWhy ? fill(t.presetFlow, { why: flowWhy }) : "";
    toolInfo = added.length ? fill(t.presetDone, { n: added.map(toolTitle).join(", ") }) + (skipped.length ? " " + fill(t.presetSkip, { n: skipped.join(", ") }) : "") : t.presetNone;
    if (!added.length) { drawTools(); return; }
    fresh = added[0].id; changed(); grid(); syncFlows();
  }
  function drawPresets(box) {
    var t = w();
    box.appendChild(el("h3", "", t.presets));
    box.appendChild(el("p", "bd-thint", t.presetHint));
    PRESETS.forEach(function (p) {
      var row = toolRow(t[p.key], t[p.key + "Desc"], "add", function () { applyPreset(p); });
      if (p.asset) {
        var a = select(assets.filter(isFlowAsset).map(function (x) { return [x, MarketUI.baseOf(x)]; }), presetAsset);
        if (!a.options.length) { var o = el("option", "", MarketUI.baseOf(presetAsset)); o.value = presetAsset; a.appendChild(o); }
        a.value = presetAsset; a.className = "bd-passet"; a.setAttribute("aria-label", t.asset);
        a.addEventListener("change", function () { presetAsset = a.value; });
        row.insertBefore(a, row.lastChild);
      }
      box.appendChild(row);
    });
    if (toolInfo) box.appendChild(el("p", "bd-tinfo", toolInfo));
  }
  function toolRow(name, desc, state, onClick, cls) {
    var t = w(), row = el("div", "bd-trow"), text = el("div", "bd-ttext"), btn = el("button", "bd-plus" + (state === "on" ? " on" : ""));
    text.appendChild(el("b", "", name)); if (desc) text.appendChild(el("span", "", desc));
    if (cls) row.appendChild(el("i", "bd-dot " + cls));
    btn.type = "button"; btn.textContent = state === "on" ? "✓" : "+";
    var label = state === "on" ? t.onBoardRemove : t.addThis; btn.title = label; btn.setAttribute("aria-label", name + ": " + label);
    if (state === "off") btn.setAttribute("aria-disabled", "true");
    btn.addEventListener("click", onClick);
    row.appendChild(text); row.appendChild(btn); return row;
  }
  function drawTools() {
    var t = w(), b = board(), box = $("bd-tools"); if (!b || box.hidden) return;
    var keep = box.scrollTop; box.textContent = "";
    var head = el("div", "bd-thead"), close = el("button", "bd-btn", t.done); close.type = "button";
    close.addEventListener("click", function () { setTools(false); render(); });
    head.appendChild(el("h2", "", t.addTool)); head.appendChild(close); box.appendChild(head);
    box.appendChild(el("p", "bd-thint", cols() === 1 ? t.toolsHintOne : t.toolsHint));
    var full = b.items.length >= MAX_ITEMS;
    if (toolErr) box.appendChild(el("p", "bd-err", toolErr));
    drawPresets(box);
    function blocked(text) { toolErr = text; drawTools(); }
    box.appendChild(el("h3", "", t.siteTools));
    TOOL_ORDER.forEach(function (type) {
      var there = TOOLS[type].single ? b.items.filter(function (x) { return x.type === type; })[0] : null;
      box.appendChild(toolRow(t[type], t[type + "Desc"], there ? "on" : full ? "off" : "add", function () {
        if (there) { removeItem(there); return; }
        if (full) { blocked(t.full); return; }
        addItem({ id: uid(), type: type, size: TOOLS[type].size, cfg: TOOLS[type].cfg() });
      }));
    });
    box.appendChild(el("h3", "", t.flowTools));
    var used = flowsUsed();
    if (!toolAsset) { var first = b.items.filter(function (x) { return x.type === "flow"; })[0]; toolAsset = first ? first.cfg.asset : "BTCUSDT"; toolMarket = first ? first.cfg.market : "spot"; }
    var pick = el("div", "bd-tpick"), a = select(assets.filter(isFlowAsset).map(function (x) { return [x, MarketUI.baseOf(x) + " · " + MarketUI.nameOf(x)]; }), toolAsset);
    if (!a.options.length) a.appendChild(el("option", "", MarketUI.baseOf(toolAsset))).value = toolAsset;
    a.value = toolAsset; a.setAttribute("aria-label", t.asset);
    a.addEventListener("change", function () { toolAsset = a.value; toolErr = ""; drawTools(); });
    var seg = el("span", "bd-seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", t.market);
    ["spot", "futures"].forEach(function (m) {
      var x = el("button", "", t[m]); x.type = "button"; x.setAttribute("aria-pressed", String(toolMarket === m));
      x.addEventListener("click", function () { toolMarket = m; toolErr = ""; drawTools(); }); seg.appendChild(x);
    });
    pick.appendChild(a); pick.appendChild(seg); box.appendChild(pick);
    var c = { asset: toolAsset, market: toolMarket }, key = flowKey(c), canNew = !!used[key] || Object.keys(used).length < 3;
    var cls = used[key] ? "fc" + flowColor(key) : "";
    flowPanels(toolMarket).forEach(function (k) {
      var there = onBoard(b, key, k);
      box.appendChild(toolRow(panelName(k), "", there ? "on" : canNew && !full ? "add" : "off", function () {
        if (there) { removeItem(there); return; }
        if (full) { blocked(t.full); return; }
        if (!canNew) { blocked(limitText(used)); return; }
        addItem({ id: uid(), type: "flow", size: FLOW_PANELS[k][2], cfg: { asset: toolAsset, market: toolMarket, panel: k } });
      }, cls));
    });
    var note = el("p", "bd-tnote", fill(t.flowUsed, { n: Object.keys(used).length }) + " ");
    flowOrder().forEach(function (k) { note.appendChild(el("span", "bd-pill fc" + flowColor(k), flowLabel(k))); note.appendChild(document.createTextNode(" ")); });
    box.appendChild(note);
    box.scrollTop = keep;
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
          // The boxes start from what the card shows and act on it at once; Cancel leaves them on screen unsaved,
          // Save keeps everything shown (indicators, PA, zones) with the asset and timeframe.
          var inst = mounted[it.id] && mounted[it.id].inst, shown = inst && inst.view ? inst.view() : viewOf(it.cfg);
          var box = el("fieldset", "bd-inds"), boxes = [];
          box.appendChild(el("legend", "", t.indicators));
          CHART_IND.forEach(function (k) {
            var l = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.value = k; cb.checked = shown.ind.indexOf(k) > -1;
            cb.addEventListener("change", function () {
              if (!inst || !inst.setView) return; var v = inst.view();
              inst.setView({ ind: boxes.filter(function (x) { return x.checked; }).map(function (x) { return x.value; }), pa: v.pa, cz: v.cz });
            });
            l.appendChild(cb); l.appendChild(document.createTextNode(indName(k))); box.appendChild(l); boxes.push(cb);
          });
          box.appendChild(el("p", "bd-note bd-note-flat", t.indNote));
          f.appendChild(box);
          get = function () {
            var v = inst && inst.view ? inst.view() : { ind: boxes.filter(function (x) { return x.checked; }).map(function (x) { return x.value; }), pa: shown.pa, cz: shown.cz };
            var next = { asset: a.value, tf: tf.value }; putView(next, v);
            // Same chart: kept as it is, only saved (no reload).
            if (next.asset === it.cfg.asset && next.tf === it.cfg.tf) { Object.keys(it.cfg).forEach(function (k) { delete it.cfg[k]; }); Object.assign(it.cfg, next); changed(); if (inst && inst.saved) inst.saved(); return "kept"; }
            return next;
          };
        } else if (it.type === "returns") {
          var RT = window.MLMReturnsTable, ra = el("select"), grp = function (label, list) { var g = el("optgroup"); g.label = label; list.forEach(function (x) { var o = el("option", "", x[1]); o.value = x[0]; g.appendChild(o); }); ra.appendChild(g); };
          grp(t.groupCrypto, assets.filter(function (s) { return !MarketUI.isTokenized(s); }).map(function (s) { return [s, MarketUI.baseOf(s) + " · " + MarketUI.nameOf(s)]; }));
          if (RT) grp(RT.words[lang()].gMacro, RT.MACRO.map(function (s) { return [s, RT.label(s)]; }));
          ra.value = it.cfg.asset; if (ra.value !== it.cfg.asset) { var o0 = el("option", "", it.cfg.asset); o0.value = it.cfg.asset; ra.insertBefore(o0, ra.firstChild); ra.value = it.cfg.asset; }
          f.appendChild(labelled(t.asset, ra));
          get = function () { return { asset: ra.value }; };
        } else if (it.type === "flow") {
          var fa = select(assets.filter(isFlowAsset).map(function (s) { return [s, MarketUI.baseOf(s) + " · " + MarketUI.nameOf(s)]; }), it.cfg.asset);
          var fm = select([["spot", t.spot], ["futures", t.futures]], it.cfg.market), fp = el("select");
          var drawPanels = function () {
            var was = fp.value || it.cfg.panel; fp.textContent = "";
            flowPanels(fm.value).forEach(function (k) { var o = el("option", "", panelName(k)); o.value = k; fp.appendChild(o); });
            fp.value = flowPanels(fm.value).indexOf(was) > -1 ? was : "cvd";
          };
          fm.addEventListener("change", drawPanels); drawPanels();
          f.appendChild(labelled(t.asset, fa)); f.appendChild(labelled(t.market, fm)); f.appendChild(labelled(t.panel, fp));
          f.appendChild(el("p", "bd-note bd-note-flat", fill(t.flowUsed, { n: Object.keys(flowsUsed()).length })));
          var ferr = el("p", "bd-err"); ferr.hidden = true; f.appendChild(ferr);
          get = function () {
            var c = { asset: fa.value, market: fm.value, panel: fp.value }, k = flowKey(c), used = flowsUsed(it.id);
            var bad = onBoard(board(), k, c.panel, it.id) ? t.flowDup : !used[k] && Object.keys(used).length >= 3 ? limitText(used) : "";
            if (bad) { ferr.textContent = bad; ferr.hidden = false; return null; }
            return c;
          };
        }
        buttons(f, d, function () {
          var next = get(); if (!next) return false; if (next === "kept") return;
          // In place: the tool on the board holds this object.
          Object.keys(it.cfg).forEach(function (k) { delete it.cfg[k]; }); Object.assign(it.cfg, next); changed();
          var m = mounted[it.id]; if (m && m.inst.update) m.inst.update();
          if (it.type === "flow") { syncFlows(); grid(); }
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
  // ---- Adding from an address (no page links to it now): /board?add=<tool>&asset=&tf=&market=&panel=.
  // After the account's boards are in, a dialog asks which board (and, for a live flow without a panel, which
  // panels); the card is added with the rules of "+" and that board opens with the card outlined.
  function linkAdd() {
    var q = new URLSearchParams(location.search), type = q.get("add"); if (!type) return;
    try { var u = new URL(location.href); ["add", "asset", "tf", "market", "panel"].forEach(function (k) { u.searchParams.delete(k); }); history.replaceState(history.state, "", u.toString()); } catch (e) {}
    var t = w(), cfg = {};
    ["asset", "tf", "market", "panel"].forEach(function (k) { var v = q.get(k); if (v) cfg[k] = v; });
    if (cfg.asset && type !== "returns") cfg.asset = cfg.asset.toUpperCase();
    if (cfg.tf && TFS.indexOf(cfg.tf) < 0) delete cfg.tf;
    if (type === "table") cfg = { group: "crypto" };
    var panels = type === "flow" ? (cfg.panel ? [cfg.panel] : null) : [null];
    // The page's own rule check: an item that clean() keeps is a valid card.
    function make(panel) {
      if (!TOOLS[type]) return null;
      var c = Object.assign({}, cfg); if (type === "flow") c.panel = panel || "cvd";
      var it = { id: uid(), type: type, size: type === "flow" ? (FLOW_PANELS[c.panel] || [0, 0, ""])[2] : TOOLS[type].size, cfg: c };
      var d = clean({ v: 1, boards: [{ id: "chk0", name: "x", pc: true, items: [it] }] });
      return d && d.boards[0].items[0] || null;
    }
    var probe = make(panels && panels[0]);
    dialog(function (f, d) {
      f.appendChild(el("h2", "", t.addTitle));
      if (!probe) { f.appendChild(el("p", "bd-err", t.addBad)); var ok = el("div", "row"), c0 = el("button", "bd-btn", t.done); c0.type = "button"; c0.addEventListener("click", function () { d.close(); }); ok.appendChild(c0); f.appendChild(ok); return; }
      var what = toolTitle(probe) + (probe.cfg.asset ? " · " + (type === "flow" ? flowPill(probe.cfg) : type === "returns" && window.MLMReturnsTable ? MLMReturnsTable.label(probe.cfg.asset) : MarketUI.baseOf(probe.cfg.asset)) : "") + (probe.cfg.tf ? " · " + probe.cfg.tf.toUpperCase() : "");
      f.appendChild(el("p", "bd-tnote", type === "flow" ? t.flow + " · " + flowPill(probe.cfg) : what));
      var list = MOBILE ? data.boards.filter(function (b) { return b.mobile; }).concat(data.boards.filter(function (b) { return !b.mobile; })) : data.boards;
      var bs = select(list.map(function (b) { return [b.id, b.name + (b.mobile ? " · " + t.mobileMark : "")]; }), (board() || list[0]).id);
      f.appendChild(labelled(t.addTo, bs));
      var checks = [];
      if (type === "flow" && !panels) {
        var fs = el("div", "bd-checks");
        flowPanels(probe.cfg.market).forEach(function (k) {
          var l = el("label", "chk"), c = el("input"); c.type = "checkbox"; c.value = k; c.checked = k === "cvd";
          l.appendChild(c); l.appendChild(document.createTextNode(panelName(k))); fs.appendChild(l); checks.push(c);
        });
        f.appendChild(labelled(t.panel, fs));
      }
      var err = el("p", "bd-err"); err.hidden = true; f.appendChild(err);
      buttons(f, d, function () {
        var b = data.boards.filter(function (x) { return x.id === bs.value; })[0], want = checks.length ? checks.filter(function (c) { return c.checked; }).map(function (c) { return c.value; }) : panels;
        if (!b || !want.length) return false;
        var items = want.map(make).filter(Boolean), added = [], why = "";
        items.forEach(function (it) { var no = blockedOn(b, it); if (no) { why = why || no; return; } b.items.push(it); added.push(it); });
        if (!added.length) { err.textContent = why || t.addBad; err.hidden = false; b.items = b.items.filter(function (x) { return added.indexOf(x) < 0; }); return false; }
        fresh = added[0].id; changed();
        if (b.id !== active) open(b.id); else { grid(); syncFlows(); }
        if (why) setTimeout(function () { alert(why); }, 0);
      });
      f.querySelector('button[type=submit]').textContent = t.addBtn;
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
    render(); pull().then(function () { ready.then(linkAdd); });
    function toggleTools() { setTools(!editing); render(); }
    $("bd-add").addEventListener("click", toggleTools); $("bd-madd").addEventListener("click", toggleTools);
    $("bd-add-card").addEventListener("click", function () { setTools(true); render(); });
    $("bd-set").addEventListener("click", boardDialog); $("bd-mset").addEventListener("click", boardDialog);
    $("bd-grid").addEventListener("dragover", dragger.over);
    $("bd-grid").addEventListener("drop", dragger.drop);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && editing && !$("bd-dlg").open) { setTools(false); render(); } });
    ready.then(function () { if (editing) drawTools(); });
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
      owner = String(user.email || "");
      boot();
    });
  }
  var gateUser = null;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
