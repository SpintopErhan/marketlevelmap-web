/* Live order flow (README "Live order flow"). Members-only page (flow.html) that reads Binance, OKX and Coinbase spot
   straight from the exchanges' public WebSockets in the visitor's browser. Nothing is stored or sent to our server:
   the session starts when the page opens and ends when it closes (no history, no recording).
   Panels: order book (walls, analysis zones, book balance), CVD with price and a divergence flag, depth (±10/25 bp
   ratios) and Time & Sales (big prints). Venues are combined by default; one venue can be picked instead.
   One live flow is one call of CREATE below, with its own connections, state and timers: flow.html makes one for its
   address; a personal board (board.html, README "Personal board") makes one per flow it shows with
   MLMFlowCreate[market]({ root, asset }). There `root` holds a copy of this page's markup: the elements are found by
   the ids they have in that copy, so the board can move each panel's card into a card of its own. */
(function () {
  "use strict";
  var CREATE = function (OPTS) {
  var W = {
    en: {
      title: "Live flow", sub: "Spot · members only", venueAll: "Combined: Binance · OKX · Coinbase", live: "Live", connecting: "Connecting…", paused: "Paused",
      book: "Order book", grouping: "Grouping", spread: "Spread", balance: "Book balance (±{bp} bp)", bids: "Bids {p}", asks: "Asks {p}",
      bookReach: "Books reach {v}.", bookNote: "Stripe: price levels inside an analysis zone. Bold row: a large resting order (wall).",
      cvdSpot: "Spot CVD", cvdPerp: "Perpetual CVD", cvdXBtn: "Spot vs perp", cvdXSrc: "(spot: {s}; perpetual: {f})",
      cvdXWait: "Spot vs perpetual: waiting for both sides' trades.", cvdXNums: "net spot {s}, perpetual {f} of their own volume",
      cvdXFlat: "Price flat over the chart; {n}.", cvdXUp: "Price +{p} over the chart; {n}.", cvdXDown: "Price −{p} over the chart; {n}.",
      cvdXSpotLead: "Both sides {dir}, spot more: spot-led.", cvdXPerpLead: "Both sides {dir}, perpetuals more: perp-led.",
      cvdXSpotOnly: "Only spot {dir}: spot-led.", cvdXPerpOnly: "Only perpetuals {dir}: perp-led.", cvdXNone: "Neither CVD goes with the move.",
      cvdXBuying: "buying", cvdXSelling: "selling",
      cvdLegend: "CVD (session)", priceLegend: "Price", divUp: "Last 1 min: price ↑ {p}, CVD ↓ (divergence)", divDown: "Last 1 min: price ↓ {p}, CVD ↑ (divergence)",
      divNone: "Last 1 min: price and CVD agree", divWait: "The divergence check starts after the first minute",
      cvdSession: "CVD (session)", bs5: "Last 5 min buy/sell", bs15: "Last 15 min buy/sell",
      depth: "Depth", depthSub: "±{r} · cumulative", r10: "±10 bp bid/ask", r25: "±25 bp bid/ask",
      tape: "Time & Sales", all: "All", buys: "Buys {p}", sells: "Sells {p}", lastN: "last {n} trades",
      price: "Price", inside: "Inside the {type} zone", support: "support", resistance: "resistance", nearestRes: "Nearest resistance", nearestSup: "Nearest support",
      zonesFrom: "Zones: Critical Zones · analysed {date}", noZones: "No Critical Zones analysis for this asset yet.", zoneTf: "Zone timeframe",
      gateGuest: "Live flow is for members. Sign in with Google to apply for membership.", signIn: "Sign in with Google",
      gateMember: "Live flow is for members. It opens once your membership is approved.", profile: "Your profile",
      notCrypto: "Live flow is available for crypto assets only.", waiting: "Waiting for data…",
      status: { live: "live", connecting: "connecting", unavailable: "not listed" },
      zf: "Flow in the zone", zfSince: "{type} {range} · {min} min since entry", zfLast: "Last zone: {type} {range} · left {min} min ago",
      zfNone: "The price is not inside a zone. The count starts when it enters one.", zfNoZones: "No zones loaded.",
      zfBuy: "Buys in the zone", zfSell: "Sells in the zone", zfCvd: "CVD in the zone", zfRestBid: "Resting bids in the zone", zfRestAsk: "Resting asks in the zone",
      zfBook: "where the books reach", zfWait: "Reading after 30 s in the zone", zfBal: "Buying and selling are balanced",
      zfUpUp: "Buying is lifting the price", zfUpFlat: "Buying is being absorbed: the price is not rising", zfDnDn: "Selling is pushing the price down", zfDnFlat: "Selling is being absorbed: the price is not falling",
      zfMove: "price {p}, CVD {c}", zoneAll: "All", zfNote: "The count resets when the price leaves the zone and starts again in the next one.",
      opt: "Options", optSub: "Deribit · Bybit", optAll: "All expiries", optMp: "Max pain", optPc: "Put/call (OI)", optPcv: "Put/call (24 h volume)", optIv: "ATM implied volatility", optPrice: "Price", optOnly: "Options data: BTC and ETH only.", optNone: "No options data could be read.", optNote: "Open interest by strike (±25 %): puts left, calls right. Call wall {cw} · put wall {pw} · total open interest {oi} · {src}. Max pain: the expiry price at which option buyers would lose the most.",
      lsb: "Long/short and basis", lsbSub: "futures", lsVenue: "Venue", lsLong: "Long / short accounts", lsRatio: "L/S", ls4h: "4 h Δ", ls4hSpark: "last 4 h", lsBasis: "Basis (perp − index), bp", lsbNote: "Account ratios as the exchanges publish them, every 5 minutes (Binance: all accounts; Bybit). Basis: the perpetual against the venues' index price; dashed: the hour before the page opened (Binance premium index).",
      fp: "Footprint", fpSub: "buying and selling by price · USD", fpNote: "Left: sold with market orders, right: bought; gold frame: the busiest row (POC); under each candle its delta (UTC times). Rows of {s}. Exact since the page opened; earlier minutes are spread from the exchanges' 1-minute data.",
      tpo: "TPO profile", tpoSub: "today (UTC) · 30-minute periods", tpoNote: "POC {poc} · value area {lo}–{hi} · {n} periods ({src}). Each letter is a 30-minute period that traded at that price.",
      vp: "Session volume profile", vpSub: "since the page opened", vpSubBack: "last {m} min + since the page opened", vpPoc: "Busiest level (POC) {p}", vpZone: "stripe: levels inside an analysis zone",
      prem: "Coinbase premium", premTitle: "Coinbase USD mid against Binance USDT mid (OKX when Binance is not reachable)",
      mctx: "Market context", hiddenNote: "Hidden panels receive no data and do not run: for example, with the Scanner panel hidden, zone alarms do not ring.", edit: "Edit layout", editDone: "Done", editReset: "Reset to default", editHidden: "Hidden panels:", editNone: "none",
      editHint: "Drag a panel by ⠿ (or use ↑ ↓), pick its size, or hide it (×). Hidden panels receive no data. The layout is saved in this browser, separately for spot and futures.",
      editSize: "Size", editUp: "Move earlier", editDown: "Move later", editHide: "Hide",
      spot: "Spot", futures: "Futures", subF: "Futures · members only", venueAllF: "Combined: Binance · OKX · Bybit",
      fFund: "Funding (avg.)", fNext: "Next funding", fOi: "Open interest", fOiCh: "OI change (session)", fBasis: "Basis (perp − index)",
      fPanel: "Funding and open interest", fPerVenue: "per venue", fVenue: "Venue", fRate: "Funding", fYear: "Annual", fOiS: "Open interest", fSess: "Session Δ",
      fOiLeg: "Open interest (session)", fPriceLeg: "Price", fReadWait: "Reading after 5 minutes of data",
      fUpUp: "OI rising with the price: new positions on the buy side", fUpDn: "OI rising, price falling: new positions on the sell side",
      fDnUp: "OI falling, price rising: shorts closing", fDnDn: "OI falling with the price: longs closing", fFlat: "No clear change in open interest",
      fRead5: "last 5 min: OI {o}, price {p}",
      lmap: "Liquidation map", lmapSub: "estimate", lmLong: "Long liquidations (below the price)", lmShort: "Short liquidations (above)", lmMany: "more positions", lmNow: "now",
      lmNone: "No open-interest history could be read.", lmNote: "Estimate: an algorithm works out from {src} open-interest changes where liquidations are likely; exchanges do not publish these levels.", lmAbove: "Largest above: {p} (≈{q}).", lmBelow: "Largest below: {p} (≈{q}).",
      liq: "Liquidations", liqLong: "Long liquidations {v}", liqShort: "Short {v}", liq15: "last 15 min", liqWait: "No liquidations yet.",
      liqNote: "Long liquidation = forced sell (red); short liquidation = forced buy (green). Exchanges publish only part of them (Binance at most one per second per symbol), so totals are a floor.",
      noteF: "Live data from Binance, OKX and Bybit USDT perpetuals, read directly by your browser. Nothing is recorded; the flow stops when you leave the page. Prices are perpetual prices; zones come from the spot analysis. For information only, not a signal.",
      heat: "Liquidity heatmap", heatSub: "resting orders by price over time · since the page opened", heatFull: "Full screen", heatExit: "Close",
      heatNote: "Brighter = more resting orders at that price. Line: price; circles: big trades (≥5× average){liq}; bands: analysis zones. The map fills while the page is open.",
      heatLiq: "; squares: liquidations", backNote: " Before the page opened ({m} min): price, CVD and volume from the exchanges' 1-minute data (dashed line){x}.", backNoSplit: "; {v} without the buy/sell split, so not in the CVD", backEst: "; the buy/sell split of {v} estimated from Bitget's 5-minute perpetual taker volume", pngBtn: "Download image", lgAbs: "Absorption", lgPull: "Pulled wall", lgBuy: "Big buy", lgSell: "Big sell", lgLiq: "Liquidation", lgZone: "Analysis zone", lgBg: "Analysis chart", bgNote: "Behind: {c} candles since {from} (dates on top).", lgFew: "few", lgMany: "many resting orders", heatNow: "now", heatMin: "−{m} min", heatZoom: "Price range ±{r}", heatReach: "Books reach: {v}", heatWideMarks: "Marks and big trades show up to ±1%.", vpSess: "Right strip: volume traded at each price since the page opened.", vpHist: "Right strip: volume of the last {d} days by price (Binance spot 1-hour candles; each hour's volume spread evenly between its low and high, an approximation).", vpNone: "Right strip: no candle file for this asset.", vpLoad: "Right strip: loading candles…", vpDays: "Volume profile", vpD: "{d}d", heatWide: "wide range: sampled every 10 s, price step {s}",
      note: "Live data from Binance, OKX and Coinbase spot, read directly by your browser. Nothing is recorded; the flow stops when you leave the page. In the combined book, Coinbase (USD) prices are aligned to USDT. For information only, not a signal."
    },
    tr: {
      title: "Canlı akış", sub: "Spot · üyelere özel", venueAll: "Birleşik: Binance · OKX · Coinbase", live: "Canlı", connecting: "Bağlanıyor…", paused: "Duraklatıldı",
      book: "Emir defteri", grouping: "Gruplama", spread: "Spread", balance: "Defter dengesi (±{bp} bp)", bids: "Alış {p}", asks: "Satış {p}",
      bookReach: "Defterlerin uzandığı yer: {v}.", bookNote: "Şerit: analiz bölgesinin içine düşen fiyat seviyeleri. Kalın satır: büyük bekleyen emir (duvar).",
      cvdSpot: "Spot CVD", cvdPerp: "Vadeli CVD", cvdXBtn: "Spot / vadeli", cvdXSrc: "(spot: {s}; vadeli: {f})",
      cvdXWait: "Spot / vadeli: iki tarafın işlemleri bekleniyor.", cvdXNums: "net spot {s}, vadeli {f} (kendi hacminin payı)",
      cvdXFlat: "Grafikte fiyat yatay; {n}.", cvdXUp: "Grafikte fiyat +{p}; {n}.", cvdXDown: "Grafikte fiyat −{p}; {n}.",
      cvdXSpotLead: "İki taraf da {dir}, spot daha çok: hareketi spot sürüklüyor.", cvdXPerpLead: "İki taraf da {dir}, vadeli daha çok: hareketi vadeli sürüklüyor.",
      cvdXSpotOnly: "Yalnız spot {dir}: hareketi spot sürüklüyor.", cvdXPerpOnly: "Yalnız vadeli {dir}: hareketi vadeli sürüklüyor.", cvdXNone: "İki CVD de hareketin yönünde değil.",
      cvdXBuying: "alıyor", cvdXSelling: "satıyor",
      cvdLegend: "CVD (oturum)", priceLegend: "Fiyat", divUp: "Son 1 dk: fiyat ↑ {p}, CVD ↓ (uyumsuzluk)", divDown: "Son 1 dk: fiyat ↓ {p}, CVD ↑ (uyumsuzluk)",
      divNone: "Son 1 dk: fiyat ve CVD aynı yönde", divWait: "Uyumsuzluk kontrolü ilk dakikadan sonra başlar",
      cvdSession: "CVD (oturum)", bs5: "Son 5 dk alış/satış", bs15: "Son 15 dk alış/satış",
      depth: "Derinlik", depthSub: "±{r} · kümülatif", r10: "±10 bp alış/satış", r25: "±25 bp alış/satış",
      tape: "Gerçekleşen işlemler", all: "Tümü", buys: "Alış {p}", sells: "Satış {p}", lastN: "son {n} işlem",
      price: "Fiyat", inside: "{type} bölgesinin içinde", support: "Destek", resistance: "Direnç", nearestRes: "En yakın direnç", nearestSup: "En yakın destek",
      zonesFrom: "Bölgeler: Kritik Bölgeler · analiz {date}", noZones: "Bu varlık için henüz Kritik Bölgeler analizi yok.", zoneTf: "Bölge zaman dilimi",
      gateGuest: "Canlı akış üyelere özeldir. Üyelik başvurusu için Google ile giriş yapın.", signIn: "Google ile giriş yap",
      gateMember: "Canlı akış üyelere özeldir. Üyeliğiniz onaylandığında açılır.", profile: "Profiliniz",
      notCrypto: "Canlı akış yalnızca kripto varlıklar için kullanılabilir.", waiting: "Veri bekleniyor…",
      status: { live: "canlı", connecting: "bağlanıyor", unavailable: "listelenmiyor" },
      zf: "Bölgede akış", zfSince: "{type} {range} · girişten beri {min} dk", zfLast: "Son bölge: {type} {range} · {min} dk önce çıktı",
      zfNone: "Fiyat şu an bir bölgenin içinde değil. Bir bölgeye girdiğinde sayaç başlar.", zfNoZones: "Bölge yüklenmedi.",
      zfBuy: "Bölge içi alış", zfSell: "Bölge içi satış", zfCvd: "Bölge içi CVD", zfRestBid: "Bölgedeki bekleyen alış", zfRestAsk: "Bölgedeki bekleyen satış",
      zfBook: "defterin ulaştığı kısım", zfWait: "Okuma bölgede 30 sn sonra başlar", zfBal: "Alış ve satış dengede",
      zfUpUp: "Alışlar fiyatı yukarı taşıyor", zfUpFlat: "Alışlar karşılanıyor: fiyat yükselmiyor", zfDnDn: "Satışlar fiyatı aşağı itiyor", zfDnFlat: "Satışlar karşılanıyor: fiyat düşmüyor",
      zfMove: "fiyat {p}, CVD {c}", zoneAll: "Tümü", zfNote: "Fiyat bölgeden çıkınca sayaç sıfırlanır; sonraki bölgede yeniden başlar.",
      opt: "Opsiyonlar", optSub: "Deribit · Bybit", optAll: "Tüm vadeler", optMp: "Max pain", optPc: "Put/call (AP)", optPcv: "Put/call (24 sa hacim)", optIv: "ATM örtük oynaklık", optPrice: "Fiyat", optOnly: "Opsiyon verisi yalnız BTC ve ETH için.", optNone: "Opsiyon verisi okunamadı.", optNote: "Kullanım fiyatına göre açık pozisyon (±%25): solda put, sağda call. Call duvarı {cw} · put duvarı {pw} · toplam açık pozisyon {oi} · {src}. Max pain: opsiyon alıcılarının en çok kaybedeceği vade fiyatı.",
      lsb: "Long/short ve baz", lsbSub: "vadeli", lsVenue: "Borsa", lsLong: "Long / short hesap", lsRatio: "L/S", ls4h: "4 sa Δ", ls4hSpark: "son 4 sa", lsBasis: "Baz (perp − endeks), bp", lsbNote: "Hesap oranları borsaların yayınladığı gibi, 5 dakikada bir (Binance: tüm hesaplar; Bybit). Baz: vadeli fiyatın borsaların endeks fiyatına farkı; kesikli kısım sayfa açılmadan önceki saat (Binance prim endeksi).",
      fp: "Footprint", fpSub: "fiyata göre alış ve satış · USD", fpNote: "Sol: piyasa emriyle satılan, sağ: alınan; altın çerçeve: en yoğun satır (POC); her mumun altında deltası (saatler UTC). Satır adımı {s}. Sayfa açıldığından beri kesin; önceki dakikalar borsaların 1 dakikalık verisinden yayılarak hesaplanır.",
      tpo: "TPO profili", tpoSub: "bugün (UTC) · 30 dakikalık dönemler", tpoNote: "POC {poc} · değer alanı {lo}–{hi} · {n} dönem ({src}). Her harf, o fiyatta işlem gören 30 dakikalık bir dönemdir.",
      vp: "Oturum hacim profili", vpSub: "sayfa açıldığından beri", vpSubBack: "son {m} dk + sayfa açıldığından beri", vpPoc: "En yoğun seviye (POC) {p}", vpZone: "şerit: analiz bölgesinin içindeki seviyeler",
      prem: "Coinbase primi", premTitle: "Coinbase USD orta fiyatı ile Binance USDT orta fiyatı arasındaki fark (Binance'e ulaşılamazsa OKX)",
      mctx: "Piyasa geneli", hiddenNote: "Gizlenen paneller veri almaz ve çalışmaz: örneğin Tarayıcı paneli gizliyse bölge alarmları da çalmaz.", edit: "Düzeni düzenle", editDone: "Bitti", editReset: "Varsayılana dön", editHidden: "Gizli paneller:", editNone: "yok",
      editHint: "Paneli ⠿ ile sürükleyin (ya da ↑ ↓), boyutunu seçin ya da gizleyin (×). Gizlenen paneller veri almaz. Düzen bu tarayıcıda, spot ve vadeli için ayrı kaydedilir.",
      editSize: "Boyut", editUp: "Öne al", editDown: "Geri al", editHide: "Gizle",
      spot: "Spot", futures: "Vadeli", subF: "Vadeli · üyelere özel", venueAllF: "Birleşik: Binance · OKX · Bybit",
      fFund: "Fonlama (ort.)", fNext: "Sonraki fonlama", fOi: "Açık pozisyon", fOiCh: "AP değişimi (oturum)", fBasis: "Baz (perp − endeks)",
      fPanel: "Fonlama ve açık pozisyon", fPerVenue: "borsa bazında", fVenue: "Borsa", fRate: "Fonlama", fYear: "Yıllık", fOiS: "Açık pozisyon", fSess: "Oturum Δ",
      fOiLeg: "Açık pozisyon (oturum)", fPriceLeg: "Fiyat", fReadWait: "Okuma 5 dakikalık veriden sonra başlar",
      fUpUp: "AP fiyatla birlikte artıyor: yeni pozisyonlar alış yönünde", fUpDn: "AP artıyor, fiyat düşüyor: yeni pozisyonlar satış yönünde",
      fDnUp: "AP azalıyor, fiyat yükseliyor: short pozisyonlar kapanıyor", fDnDn: "AP fiyatla birlikte azalıyor: long pozisyonlar kapanıyor", fFlat: "Açık pozisyonda belirgin değişim yok",
      fRead5: "son 5 dk: AP {o}, fiyat {p}",
      lmap: "Likidasyon haritası", lmapSub: "tahmin", lmLong: "Long likidasyonları (fiyatın altında)", lmShort: "Short likidasyonları (üstünde)", lmMany: "daha çok pozisyon", lmNow: "şimdi",
      lmNone: "Açık pozisyon geçmişi okunamadı.", lmNote: "Tahmin: likidasyonların olası yerleri, {src} açık pozisyon değişimlerinden bir algoritmayla olasılık olarak hesaplanır; borsalar bu seviyeleri yayınlamaz.", lmAbove: "Üstte en büyük: {p} (≈{q}).", lmBelow: "Altta en büyük: {p} (≈{q}).",
      liq: "Likidasyonlar", liqLong: "Long likidasyon {v}", liqShort: "Short {v}", liq15: "son 15 dk", liqWait: "Henüz likidasyon yok.",
      liqNote: "Long likidasyon = zorla satış (kırmızı); short likidasyon = zorla alış (yeşil). Borsalar likidasyonların yalnızca bir kısmını yayınlar (Binance sembol başına saniyede en fazla bir), bu yüzden toplamlar alt sınırdır.",
      noteF: "Canlı veri: Binance, OKX ve Bybit USDT sürekli vadeli; doğrudan tarayıcınız okur. Hiçbir veri kaydedilmez; sayfadan çıkınca akış durur. Fiyatlar vadeli fiyatlarıdır; bölgeler spot analizinden gelir. Bilgi amaçlıdır, sinyal değildir.",
      heat: "Likidite ısı haritası", heatSub: "fiyata göre bekleyen emirler, zaman içinde · sayfa açıldığından beri", heatFull: "Tam ekran", heatExit: "Kapat",
      heatNote: "Daha parlak = o fiyatta daha çok bekleyen emir. Çizgi: fiyat; daireler: büyük işlemler (ortalamanın ≥5 katı){liq}; bantlar: analiz bölgeleri. Harita sayfa açık kaldıkça dolar.",
      heatLiq: "; kareler: likidasyonlar", backNote: " Sayfa açılmadan önceki {m} dk: fiyat, CVD ve hacim borsaların 1 dakikalık verisinden (kesikli çizgi){x}.", backNoSplit: "; {v} alış/satış ayrımı vermediği için CVD'ye girmez", backEst: "; {v} alış/satış ayrımı Bitget'in 5 dakikalık vadeli alıcı/satıcı hacminden tahmin", pngBtn: "Görseli indir", lgAbs: "Emilim", lgPull: "Çekilen duvar", lgBuy: "Büyük alış", lgSell: "Büyük satış", lgLiq: "Likidasyon", lgZone: "Analiz bölgesi", lgBg: "Analiz grafiği", bgNote: "Arkada: {from} tarihinden bu yana {c} mumları (tarihler üstte).", lgFew: "az", lgMany: "çok bekleyen emir", heatNow: "şimdi", heatMin: "−{m} dk", heatZoom: "Fiyat aralığı ±{r}", heatReach: "Defterlerin ulaştığı uzaklık: {v}", heatWideMarks: "İşaretler ve büyük işlemler ±%1'e kadar gösterilir.", vpSess: "Sağ şerit: sayfa açıldığından beri her fiyatta dönen işlem hacmi.", vpHist: "Sağ şerit: son {d} günün fiyata göre işlem hacmi (Binance spot 1 saatlik mumlar; her saatin hacmi o saatin en düşük ve en yüksek fiyatı arasına eşit dağıtılır, yaklaşık bir hesaptır).", vpNone: "Sağ şerit: bu varlığın mum dosyası yok.", vpLoad: "Sağ şerit: mumlar yükleniyor…", vpDays: "Hacim profili", vpD: "{d} gün", heatWide: "geniş aralık: 10 sn'de bir ölçülür, fiyat adımı {s}",
      note: "Canlı veri: Binance, OKX ve Coinbase spot; doğrudan tarayıcınız okur. Hiçbir veri kaydedilmez; sayfadan çıkınca akış durur. Birleşik defterde Coinbase (USD) fiyatları USDT'ye hizalanır. Bilgi amaçlıdır, sinyal değildir."
    }
  };
  // "How to read" texts, opened from the header button or a panel's "?" (section per panel).
  // The help dialog's texts are in src/flow/help.json, served as assets/flow-help.json and fetched the first time the
  // dialog opens (HELP_URL is filled in by the build); only the button label is needed before that.
  var HELP_BTN = {"tr": "Nasıl okunur?", "en": "How to read"}, HELP_URL = "__FLOW_HELP__", HELP = null;
  function lang() { var s = document.getElementById("lang"); return s && s.value === "tr" ? "tr" : "en"; }
  function w() { return W[lang()]; }
  function fill(t, o) { return String(t).replace(/\{(\w+)\}/g, function (_, k) { return o[k] == null ? "" : o[k]; }); }
  // Elements: inside a board, by the ids of the markup copy (a panel's card may have moved into the board, and two
  // flows on one board have the same ids); the page's own elements (the language select) are looked up in the page.
  var ROOT = OPTS.root || null, IDS = {};
  if (ROOT) Array.prototype.forEach.call(ROOT.querySelectorAll("[id]"), function (e) { IDS[e.id] = e; });
  function $(id) { return (ROOT && IDS[id]) || document.getElementById(id); }
  // querySelectorAll over this flow's elements: the page, or inside a board the copy and the panels' cards.
  function QA(sel) {
    if (!ROOT) return Array.prototype.slice.call(document.querySelectorAll(sel));
    var out = [];
    function add(e) { if (out.indexOf(e) < 0) out.push(e); }
    [ROOT].concat(Object.keys(IDS).filter(function (k) { return /^c-/.test(k); }).map(function (k) { return IDS[k]; })).forEach(function (h) {
      if (h !== ROOT && h.matches(sel)) add(h);
      Array.prototype.forEach.call(h.querySelectorAll(sel), add);
    });
    return out;
  }
  function Q1(sel) { return QA(sel)[0] || null; }
  // Every repeating timer of this flow, so that a board can end it (destroy) without leaving one running.
  var TIMERS = [];
  function setInterval(fn, ms) { var id = window.setInterval(fn, ms); TIMERS.push(id); return id; }
  function locale() { return window.MarketUI ? MarketUI.locale() : "en-US"; }
  function nf(v, d) { return Number(v).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pctText(r, d) { var s = nf(Math.abs(r) * 100, d == null ? 2 : d); return lang() === "tr" ? "%" + s : s + "%"; }

  // The menu links to /flow without an asset: open the asset and market looked at last in this browser.
  (function () {
    if (ROOT || /[?&]asset=/.test(location.search)) return;
    var last = null; try { last = JSON.parse(localStorage.getItem("mlm-flow-last") || "null"); } catch (e) {}
    if (!last || !/^[A-Z0-9]{2,15}USDT$/.test(last.asset)) return;
    try { history.replaceState(null, "", location.pathname + "?asset=" + encodeURIComponent(last.asset) + (last.market === "futures" ? "&market=futures" : "") + location.hash); } catch (e) {}
  })();
  var MARKET = "__FLOW_MARKET__"; // filled in by the build: flow-spot.js or flow-futures.js; flow.html loads the one its address asks for
  // Inside a personal board: only the panels the board shows are drawn (the others' cards stay hidden), no layout and
  // no last asset are kept in this browser, and the connections close when the page has been in the background for a
  // few minutes. `dead`: the board has ended this flow.
  var EMBED = !!ROOT, offStage = false, dead = false;
  function idle() { return dead || document.hidden || offStage; }
  var ORDER = MARKET === "futures" ? ["binance", "okx", "bybit"] : ["binance", "okx", "coinbase"];
  var NAME = { binance: "Binance", okx: "OKX", coinbase: "Coinbase", bybit: "Bybit" }, SHORT = { binance: "BIN", okx: "OKX", coinbase: "CB", bybit: "BYB" };
  var KEEP_SECS = 7200, KEEP_TRADES = 1500, ROWS = 12, TAPE_ROWS = 30;
  var dirty = true;

