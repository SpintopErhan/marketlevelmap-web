/* Live order flow (README "Live order flow"). Members-only page (flow.html) that reads Binance, OKX and Coinbase spot
   straight from the exchanges' public WebSockets in the visitor's browser. Nothing is stored or sent to our server:
   the session starts when the page opens and ends when it closes (no history, no recording).
   Panels: order book (walls, analysis zones, book balance), CVD with price and a divergence flag, depth (±10/25 bp
   ratios) and Time & Sales (big prints). Venues are combined by default; one venue can be picked instead. */
(function () {
  "use strict";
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
  var HELP = {"tr": {"title": "Canlı akış nasıl okunur?", "btn": "Nasıl okunur?", "close": "Kapat", "foot": "Bu paneller birlikte okunduğunda anlam kazanır. Tek bir göstergeye dayanarak karar vermeyin. İçerik bilgilendirme amaçlıdır; al-sat önerisi ya da yatırım tavsiyesi değildir.", "s": [["intro", "Bu sayfa nedir?", "Canlı akış, borsalardaki bekleyen emirleri ve gerçekleşen işlemleri anlık gösterir. Amaç, fiyatın analizdeki Kritik Bölgelere geldiğinde nasıl karşılandığını görmektir: alıcılar mı, satıcılar mı baskın; büyük emirler nerede bekliyor. Hiçbir veri kaydedilmez. Isı haritası, defter ve işlemler sayfayı açtığınız andan itibaren birikir; fiyat, CVD ve hacim profili ise açılışta borsaların son 60 dakikalık 1 dakikalık verisiyle doldurulur (ısı haritasında kesikli fiyat çizgisi). Alış/satış ayrımını yalnız Binance verdiği için bu ilk 60 dakikanın CVD'si yalnız Binance'ten gelir; diğer borsaların o dakikaları fiyat ve hacme girer. Vadelide OKX ve Bybit dakikalarına Bitget'in 5 dakikalık vadeli alıcı/satıcı hacminden tahmin edilen alış/satış ayrımı uygulanır; böylece Binance'e erişilemeyen yerde de CVD dolar."], ["heat", "Likidite ısı haritası", "Dikey eksen fiyat, yatay eksen zamandır. Her hücre, o anda o fiyatta bekleyen (henüz işlem görmemiş) emir miktarını gösterir: renk ne kadar parlaksa o kadar çok emir vardır. Uzun, parlak yatay şeritler büyük bekleyen emirlerdir (duvar). Fiyat bir duvara geldiğinde iki şey olabilir: duvar yavaş yavaş eriyorsa emirler işlem görüyordur; aniden kayboluyorsa emir geri çekilmiş olabilir. Haritadaki ◆ işareti emilimi gösterir: fiyat bir duvara dayanmış, duvara epey işlem girmiş ama duvar küçülmemiş, yani yeniden dolduruluyor ya da göründüğünden büyük. × işareti çekilen duvarı gösterir: fiyat yaklaşırken büyük bir emir işlem görmeden kaybolmuş, büyük olasılıkla iptal edilmiştir. Daireler büyük işlemleri (yeşil alış, kırmızı satış), kareler likidasyonları (vadeli) gösterir. Renkli bantlar analizdeki Kritik Bölgelerdir; sol kenarlarında zaman dilimi yazar. Haritanın üstündeki «Analiz bölgesi» kutusuyla gizlenebilirler. Birden çok zaman diliminin bölgesinin üst üste geldiği yerler (örneğin 1D+1W) daha belirgin, düz çizgiyle çizilir. Bir bölgenin içinde duvar varsa bölge defterde de destekleniyor demektir. Fiyat aralığı −/+ düğmeleriyle ±%0,1 ile ±%35 arasında değiştirilir. ±%1'in ötesi geniş aralıktır: 10 saniyede bir, fiyatın yaklaşık binde biri büyüklüğünde adımlarla ölçülür; böylece fiyattan uzaktaki birikimler de görülür. Uzak seviyeleri yalnız defterinin tamamını ya da büyük kısmını gönderen borsalar gösterir (spotta Coinbase, kısmen Binance); haritanın altında her borsanın defterinin fiyattan ne kadar uzağa ulaştığı yazar. Vadeli borsaların defterleri sığdır. Uzaktaki büyük emirler kolayca taşınır ya da iptal edilir: harita o anda orada bekleyen emri gösterir, fiyatın orada duracağını söylemez. Haritanın sağındaki şerit hacim profilidir ve haritayla aynı fiyat eksenini kullanır: ±%1 ve altında sayfa açıldığından beri dönen işlem hacmini, geniş aralıkta son 7, 30 ya da 90 günün işlem hacmini gösterir (sitenin Binance spot 1 saatlik mumlarından; her saatin hacmi o saatin en düşük ve en yüksek fiyatı arasına eşit dağıtılır, yani yaklaşık bir hesaptır). Isı haritası şu an nerede emir beklediğini, şerit geçmişte nerede çok işlem döndüğünü gösterir; ikisi yan yana okunur. En parlak çubuk en çok işlem gören seviyedir. «Analiz grafiği» kutusu işaretlenirse haritanın arkasına, aynı fiyat ekseninde, seçili bölge zaman diliminin mumları soluk olarak çizilir: 1H'de son 7 günün, 4H'de son 30 günün, 1D'de son 180 günün, 1W'de son 3 yılın mumları. «Tümü» seçiliyse şeritteki 7, 30 ya da 90 günün mumları çizilir (sırasıyla 1 saatlik, 4 saatlik ve 12 saatlik). Mumların zaman ekseni haritanınki değildir: tarihleri haritanın üst kenarında yazar. Bölgelerle birlikte, fiyatın bu seviyelere geçmişte nasıl geldiğini canlı emirlerle yan yana görmeyi sağlar."], ["book", "Emir defteri", "Fiyatın üstünde satış (kırmızı), altında alış (yeşil) için bekleyen emirler, seçilen aralıklarla gruplanmış olarak gösterilir. Kalın satırlar büyük emirlerdir (duvar). Soldaki renkli şerit, o seviyenin bir analiz bölgesine denk geldiğini gösterir. Defter dengesi, orta fiyatın ±50 bp yakınındaki alış ve satış emirlerinin payıdır. Bekleyen emirler kolayca iptal edilebildiği için defter tek başına yön göstermez. Gruplama listesi, satırları ekrandaki en derin deftere uzanan adımlara kadar gider; notun üstündeki satır her borsanın defterinin nereye uzandığını yazar (Coinbase defterin tamamını gönderir; OKX'in derin kademeleri 30 sn'de bir yenilenir)."], ["tape", "Gerçekleşen işlemler (Time & Sales)", "Gerçekleşen her işlemdir. Yeşil satır, alıcının piyasa emriyle aldığını (agresif alış); kırmızı satır, satıcının piyasa emriyle sattığını (agresif satış) gösterir. Vurgulu satırlar, o borsanın ortalama işleminin çok üstündeki büyük işlemlerdir. Üstteki çubuk son 200 işlemdeki alış ve satış payıdır."], ["cvd", "CVD (kümülatif hacim farkı)", "Agresif alış hacminden agresif satış hacminin çıkarılıp sayfa açıldığından beri toplanmasıdır. Fiyat ve CVD birlikte yükseliyorsa hareket agresif alışlarla destekleniyordur. Uyumsuzlukta ikisi ters yöne gider: fiyat yükselirken CVD düşüyorsa yükseliş satışlara rağmen oluyordur, yani pasif alıcılar satışları karşılıyordur; tersi de olabilir. Uyumsuzluk tek başına dönüş sinyali değildir. Spot / vadeli düğmesi spot CVD ile vadeli CVD'yi, her biri kendi ölçeğinde, birlikte çizer; fiyatı hangi tarafın taşıdığını gösterir. Grafiğin altındaki cümle, gösterilen çubuklar boyunca her tarafın net alış ya da satışını kendi hacminin payı olarak karşılaştırır: fiyat spot alışla yükseliyorsa yükselişin arkasında gerçek alım vardır; yalnız vadeli alışla yükseliyorsa kaldıraçlı pozisyonlara dayanır ve daha çabuk geri sarabilir. Spot Binance, OKX ve Coinbase'ten, vadeli Binance, OKX ve Bybit'ten gelir (sayfanın kendi piyasası gösterilen borsalardan)."], ["depth", "Derinlik", "Orta fiyattan uzaklaştıkça biriken alış (sol, yeşil) ve satış (sağ, kırmızı) emirleridir. ±10 bp ve ±25 bp oranları, o mesafedeki alış emirlerinin satış emirlerine oranıdır: 1'den büyükse yakın mesafede alış tarafı daha kalındır."], ["vp", "Oturum hacim profili", "Sayfa açıldığından beri hangi fiyatta ne kadar işlem döndüğünü gösterir. POC en çok işlem gören seviyedir; fiyat sık sık bu seviyeye döner. Hacmin az olduğu fiyatlardan fiyat genellikle hızlı geçer."], ["zf", "Bölgede akış", "Fiyat bir Kritik Bölge bandına girdiği andan itibaren bant içindeki alış, satış, CVD ve bekleyen emirleri sayar. Örneğin bir destek bandında satışlar baskın olduğu halde fiyat düşmüyorsa, satışlar bant içinde karşılanıyordur. Bu, bölgenin tuttuğunu düşündürür ama garanti değildir. Fiyat banttan çıkınca sayaç sıfırlanır."], ["prem", "Coinbase primi (spot)", "ABD ağırlıklı Coinbase'deki fiyat ile Binance'teki fiyat arasındaki farktır. Pozitif prim, ABD tarafında talebin daha güçlü olduğuna işaret edebilir; negatif prim bunun tersine."], ["fund", "Fonlama, açık pozisyon ve baz (vadeli)", "Fonlama, sürekli vadelide long ve short pozisyonlar arasında belli aralıklarla yapılan ödemedir. Pozitifse long'lar short'lara öder (piyasa long ağırlıklıdır), negatifse tersi. Aşırı yüksek ya da düşük değerler pozisyonların bir tarafta kalabalıklaştığına işaret eder. Açık pozisyon (AP), açık kontratların toplamıdır. AP artarken fiyat yükseliyorsa yeni long'lar, AP artarken fiyat düşüyorsa yeni short'lar açılıyordur. AP azalırken fiyat yükseliyorsa short'lar kapanıyor, AP azalırken fiyat düşüyorsa long'lar kapanıyordur. Baz, vadeli fiyatın endeks (spot) fiyatından farkıdır; pozitif baz vadelinin primli işlem gördüğünü gösterir."], ["liq", "Likidasyonlar (vadeli)", "Teminatı yetmeyen pozisyonların borsa tarafından zorla kapatılmasıdır. Long likidasyonu zorla satış, short likidasyonu zorla alış demektir. Ardı ardına gelen likidasyonlar hareketi hızlandırabilir (zincirleme likidasyon). Borsalar likidasyonların yalnızca bir kısmını yayınladığı için toplamlar alt sınırdır."], ["lmap", "Likidasyon haritası (vadeli, tahmin)", "Açık pozisyonların zorla kapatılabileceği yerlerin tahmini: hiçbir borsa pozisyonları ve kaldıraçlarını yayınlamaz. Bir algoritma, açık pozisyon ve fiyat değişimlerinden pozisyonların hangi fiyatlarda açılmış olabileceğini ve nerede likide olabileceğini hesaplar; bant ne kadar parlaksa orada likide olabilecek pozisyon o kadar fazladır. Bir bant fiyat ona ulaşana kadar kalır. Fiyata yakın parlak bantlar fiyatın çekilebileceği seviyelerdir: ulaşıldığında zorunlu satış (long, fiyatın altında) ya da zorunlu alış (short, üstünde) başlar. Sağdaki çubuklar şu an hâlâ açık olanlardır. Bu bir olasılık hesabıdır, borsa verisi değildir: kesin seviyeler değil kaba bir resim olarak okuyun."], ["fp", "Footprint", "Her sütun bir mumdur (1, 5 ya da 15 dakika). Mumun içinde her fiyat satırında, solda piyasa emriyle satılan, sağda piyasa emriyle alınan dolar hacmi yer alır. Altın çerçeveli satır o mumun en yoğun fiyatıdır (POC); mumun altındaki sayı deltadır (alış − satış). Bir satırda bir tarafın diğerinden çok büyük olması (dengesizlik), o fiyatta agresif alıcı ya da satıcının baskın olduğunu gösterir. Mumun dibinde büyük satış olup fiyat düşmüyorsa satışlar emiliyor olabilir. Sayfa açıldığından beri gelen işlemlerden kesin olarak hesaplanır. Önceki 60 dakika, borsaların 1 dakikalık verisindeki alış/satış ayrımının dakikanın en düşük ve en yüksek fiyatı arasına eşit yayılmasıyla yaklaşık olarak doldurulur."], ["tpo", "TPO profili", "Bugünün (UTC) her 30 dakikalık dönemine bir harf verilir (A, B, C, …) ve o dönemde işlem gören her fiyat satırına o harf yazılır. Satır ne kadar uzunsa fiyat orada o kadar çok zaman geçirmiştir. En uzun satır POC'tur (altın), dönemlerin %70'inin geçtiği aralık değer alanıdır (vurgulu). Fiyatın değer alanının dışına çıkıp kabul görmesi ya da geri dönmesi gün içi okumada kullanılır. Veri Binance 30 dakikalık mumlarından gelir (erişilemezse OKX); içinde bulunulan dönem canlı işlemlerle güncellenir."], ["lsb", "Long/short ve baz (vadeli)", "Long/short oranı, borsada long pozisyonu olan hesapların short olanlara oranıdır; pozisyon büyüklüğünü değil hesap sayısını ölçer. Borsalar bu veriyi 5 dakikada bir yayınlar; tabloda son değer, son 4 saatteki değişim (yüzde puan) ve küçük bir seyir çizgisi vardır. Çok tek yönlü bir kalabalık, ters yönde sert hareketlerde likidasyon yakıtı olabilir. Baz, vadeli fiyatın spot borsaların ortalamasından oluşan endeks fiyatına farkıdır (baz puan). Pozitif ve büyüyen baz vadelide istekli alımı, negatif baz vadelide satış baskısını gösterir; hareketi spotun mu vadelinin mi sürüklediğini CVD panelindeki spot ve vadeli karşılaştırmasıyla birlikte okuyun."], ["opt", "Opsiyonlar (BTC, ETH)", "Deribit ve Bybit'in BTC ve ETH opsiyonları, dakikada bir. Grafik, her kullanım fiyatındaki açık pozisyonu gösterir: solda put (düşüşe karşı), sağda call (yükselişe karşı). Fiyatın üstündeki en büyük call yığını call duvarı, altındaki en büyük put yığını put duvarıdır; bu seviyelerde opsiyon satıcılarının riskten korunma işlemleri fiyatı yavaşlatabilir. Max pain, vadede opsiyon alıcılarının toplamda en çok kaybedeceği fiyattır; vade yaklaştıkça fiyatın buraya çekildiği sık söylenir, ama kesin değildir. Put/call oranı 1'in üstündeyse düşüşe karşı korunma ağır basıyordur. ATM örtük oynaklık, piyasanın o vade için beklediği yıllık oynaklıktır. Bir vade seçilebilir; 'Tüm vadeler'de max pain ve oynaklık en yakın 7 gün ve üstü vadeden hesaplanır."]]}, "en": {"title": "How to read the live flow", "btn": "How to read", "close": "Close", "foot": "These panels make sense together; do not decide on a single one. For information only; not a buy or sell recommendation or investment advice.", "s": [["intro", "What is this page?", "The live flow shows resting orders and executed trades on the exchanges as they happen. The aim is to see how the price is met when it reaches the Critical Zones of the analysis: whether buyers or sellers dominate and where large orders wait. Nothing is recorded. The heatmap, the book and the trades build up from the moment you open the page; the price, the CVD and the volume profile are filled at once with the exchanges' last 60 one-minute candles (the dashed price line on the heatmap). Only Binance gives the buy/sell split, so the CVD of those first 60 minutes comes from Binance alone; the other venues' minutes go into the price and the volume. On futures, the OKX and Bybit minutes get the buy/sell split of Bitget's 5-minute perpetual taker volume (an estimate), so the CVD fills even where Binance cannot be reached."], ["heat", "Liquidity heatmap", "Price is on the vertical axis, time on the horizontal. Each cell shows how much is resting (not yet traded) at that price at that moment: the brighter, the more orders. Long bright horizontal lines are large resting orders (walls). When the price reaches a wall, either the wall melts away slowly (orders are being traded) or it vanishes at once (the order may have been pulled). A ◆ marks absorption: the price leans on a wall, plenty trades into it, yet it does not shrink — it is being refilled or is bigger than it shows. A × marks a pulled wall: a large order vanished without trading as the price came near, most likely cancelled. Circles are big trades (green buy, red sell), squares are liquidations (futures). The coloured bands are the analysis's Critical Zones, with their timeframe at the left edge; the “Analysis zone” box above the map hides them. Where zones of several timeframes overlap (e.g. 1D+1W) the band is drawn stronger, with solid lines. A wall inside a zone means the book backs that zone too. The −/+ buttons set the price range from ±0.1% to ±35%. Beyond ±1% is the wide range: sampled every 10 seconds in steps of about a thousandth of the price, so resting orders far from the price show too. Far levels come only from venues that send all or much of their book (on spot Coinbase, partly Binance); under the map it says how far each venue's book reaches. Futures books are shallow. Large far orders are easily moved or cancelled: the map shows what rests there now, not that the price will stop there. The strip at the map's right is a volume profile on the same price axis: up to ±1% the volume traded since the page opened, on the wide range the volume of the last 7, 30 or 90 days (from the site's Binance spot 1-hour candles; each hour's volume is spread evenly between its low and high, so it is an approximation). The heatmap shows where orders rest now, the strip where much traded before; read them side by side. The brightest bar is the busiest level. With the “Analysis chart” box ticked, the candles of the chosen zone timeframe are drawn faintly behind the map on the same price axis: 1H over the last 7 days, 4H over 30 days, 1D over 180 days, 1W over 3 years. With “All” chosen, the strip's 7, 30 or 90 days are drawn (1-hour, 4-hour and 12-hour candles). Their time axis is not the map's: their dates are written along the top edge. With the zones, they show how the price came to these levels before, next to the live orders."], ["book", "Order book", "Resting sell orders above the price (red) and buy orders below it (green), grouped by the chosen step. Bold rows are large orders (walls). The coloured stripe on the left marks levels inside an analysis zone. Book balance is the share of bids and asks within ±50 bp of the mid. Resting orders are easy to cancel, so the book alone does not show direction. The grouping list goes up to steps whose rows reach the deepest book on show; the line above the note says how far each venue's book reaches (Coinbase sends its whole book; OKX's deep levels are refreshed every 30 s)."], ["tape", "Time & Sales", "Every executed trade. A green row means the buyer took the offer with a market order (aggressive buy); a red row means the seller hit the bid (aggressive sell). Highlighted rows are trades far above the venue's average size. The bar on top is the buy and sell share of the last 200 trades."], ["cvd", "CVD (cumulative volume delta)", "Aggressive buy volume minus aggressive sell volume, added up since the page opened. When price and CVD rise together, the move is backed by aggressive buying. In a divergence they go opposite ways: if the price rises while the CVD falls, the rise happens despite selling (passive buyers absorb it), or the other way round. A divergence alone is not a reversal signal. Spot vs perp draws the spot CVD and the perpetual CVD together, each on its own scale, to show which side moves the price. The sentence under the chart compares each side's net buying or selling as a share of its own volume over the bars shown: when the price rises with spot buying, the rise is backed by real purchases; when it rises on perpetual buying alone, it rests on leveraged positions and can unwind faster. Spot comes from Binance, OKX and Coinbase, the perpetual from Binance, OKX and Bybit (the page's own market from the venues shown)."], ["depth", "Depth", "Bids (left, green) and asks (right, red) added up as you move away from the mid. The ±10 bp and ±25 bp figures are bids divided by asks within that distance: above 1, the bid side is thicker nearby."], ["vp", "Session volume profile", "How much traded at each price since the page opened. The POC is the busiest level; the price often returns to it. Prices with little volume tend to be crossed quickly."], ["zf", "Flow in the zone", "From the moment the price enters a Critical Zones band, it counts buys, sells, CVD and resting orders inside the band. For example, if selling dominates in a support band but the price does not fall, the selling is being absorbed inside the band: this suggests the zone holds, but it is no guarantee. The count resets when the price leaves the band."], ["prem", "Coinbase premium (spot)", "The difference between the price on US-heavy Coinbase and on Binance. A positive premium can point to stronger US demand; a negative one to the opposite."], ["fund", "Funding, open interest and basis (futures)", "Funding is a periodic payment between longs and shorts on perpetual futures. When positive, longs pay shorts (the market leans long); when negative, the other way. Extreme values point to crowded positioning. Open interest (OI) is the total of open contracts. OI rising with the price means new longs; OI rising while the price falls means new shorts. OI falling while the price rises means shorts closing; OI falling with the price means longs closing. Basis is the futures price minus the index (spot) price; a positive basis means futures trade at a premium."], ["liq", "Liquidations (futures)", "Positions closed by the exchange because their margin ran out. A long liquidation is a forced sell, a short liquidation a forced buy. Liquidations in a row can speed a move up (a cascade). Exchanges publish only part of them, so totals are a floor."], ["lmap", "Liquidation map (futures, estimate)", "Where open positions would be forced out, estimated: no exchange publishes positions or their leverage. An algorithm works out, from changes in open interest and price, at which prices positions were probably opened and where they would probably be liquidated; the brighter a band, the more positions are likely to be liquidated there. A band stays until the price reaches it. Bright bands near the price are levels the price can be drawn to: reaching them sets off forced selling (longs, below the price) or forced buying (shorts, above). The bars on the right are what is still open now. This is a probability estimate, not exchange data: read it as a rough picture, not as exact levels."], ["fp", "Footprint", "Each column is a candle (1, 5 or 15 minutes). Inside it, each price row shows the dollar volume sold with market orders on the left and bought on the right. The gold-framed row is the candle's busiest price (POC); the figure under the candle is its delta (buys − sells). A row where one side is far larger than the other (an imbalance) shows aggressive buyers or sellers in control at that price. Heavy selling at the bottom of a candle without the price falling may mean the selling is being absorbed. Exact from the trades since the page opened. The 60 minutes before are filled approximately: each exchange minute's buy/sell split is spread evenly between its low and high."], ["tpo", "TPO profile", "Each 30-minute period of today (UTC) gets a letter (A, B, C, …), written on every price row it traded at. The longer the row, the more time the price spent there. The longest row is the POC (gold); the range covering 70 % of the periods is the value area (highlighted). Whether the price is accepted outside the value area or returns into it is a common intraday reading. Data from Binance 30-minute candles (OKX when Binance cannot be reached); the current period is kept up to date from live trades."], ["lsb", "Long/short and basis (futures)", "The long/short ratio is the number of accounts holding longs against those holding shorts; it counts accounts, not position size. Exchanges publish it every 5 minutes; the table shows the latest value, its change over the last 4 hours (percentage points) and a small sparkline. A very one-sided crowd can fuel liquidations on a sharp move the other way. The basis is the perpetual price against the index price built from spot venues (in basis points). A positive, widening basis shows eager buying in futures; a negative one, selling pressure there. Read it with the spot vs perp comparison in the CVD panel to see which side drives the move."], ["opt", "Options (BTC, ETH)", "BTC and ETH options from Deribit and Bybit, every minute. The chart shows the open interest at each strike: puts (protection against a fall) on the left, calls on the right. The largest call pile above the price is the call wall, the largest put pile below it the put wall; option sellers' hedging can slow the price there. Max pain is the expiry price at which option buyers would lose the most in total; the price is often said to drift towards it near expiry, but that is not a rule. A put/call ratio above 1 means protection against a fall dominates. ATM implied volatility is the yearly volatility the market prices for that expiry. Pick one expiry, or 'All expiries', where max pain and volatility come from the nearest expiry at least 7 days out."]]}};
  function lang() { var s = document.getElementById("lang"); return s && s.value === "tr" ? "tr" : "en"; }
  function w() { return W[lang()]; }
  function fill(t, o) { return String(t).replace(/\{(\w+)\}/g, function (_, k) { return o[k] == null ? "" : o[k]; }); }
  function $(id) { return document.getElementById(id); }
  function locale() { return window.MarketUI ? MarketUI.locale() : "en-US"; }
  function nf(v, d) { return Number(v).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pctText(r, d) { var s = nf(Math.abs(r) * 100, d == null ? 2 : d); return lang() === "tr" ? "%" + s : s + "%"; }

  // The menu links to /flow without an asset: open the asset and market looked at last in this browser.
  (function () {
    if (/[?&]asset=/.test(location.search)) return;
    var last = null; try { last = JSON.parse(localStorage.getItem("mlm-flow-last") || "null"); } catch (e) {}
    if (!last || !/^[A-Z0-9]{2,15}USDT$/.test(last.asset)) return;
    try { history.replaceState(null, "", location.pathname + "?asset=" + encodeURIComponent(last.asset) + (last.market === "futures" ? "&market=futures" : "") + location.hash); } catch (e) {}
  })();
  var MARKET = /[?&]market=futures(&|$)/.test(location.search) ? "futures" : "spot";
  var ORDER = MARKET === "futures" ? ["binance", "okx", "bybit"] : ["binance", "okx", "coinbase"];
  var NAME = { binance: "Binance", okx: "OKX", coinbase: "Coinbase", bybit: "Bybit" }, SHORT = { binance: "BIN", okx: "OKX", coinbase: "CB", bybit: "BYB" };
  var KEEP_SECS = 7200, KEEP_TRADES = 1500, ROWS = 12, TAPE_ROWS = 30;
  var dirty = true;

  // ─── Venues ──────────────────────────────────────────────────────────────
  function Venue(id, base) { this.id = id; this.base = base; this.d = {}; this.bids = new Map(); this.asks = new Map(); this.status = "connecting"; this.ws = null; this.timers = []; this.retry = 0; this.stopped = false; this.ready = false; this.fb = new Set(); this.fa = new Set(); }
  Venue.prototype.setStatus = function (s) { if (this.status !== s) { this.status = s; dirty = true; } };
  Venue.prototype.later = function (fn, ms) { var t = setTimeout(fn, ms); this.timers.push(t); };
  Venue.prototype.set = function (side, p, q) { p = +p; q = +q; if (!(p > 0)) return; (side === "b" ? this.fb : this.fa).delete(p); var m = side === "b" ? this.bids : this.asks; if (q > 0) m.set(p, q); else m.delete(p); this.top = null; };
  Venue.prototype.clear = function () { this.bids.clear(); this.asks.clear(); this.fb.clear(); this.fa.clear(); this.ready = false; this.top = null; };
  // OKX streams 400 levels a side (about ±0.1–0.3%); its REST book has 5000 (about ±1.7% on the perpetual, ±3% on
  // spot). Every 30 s the REST levels beyond the stream's edge go into the book (fb/fa remember them): the stream owns
  // every price it sends, and the far levels are replaced on each pull, so they are at most 30 s old.
  function okxDeep(v, ct) {
    var gen = v.deepGen = (v.deepGen || 0) + 1;
    function pull() {
      if (v.stopped || gen !== v.deepGen) return;
      fetch("https://www.okx.com/api/v5/market/books-full?instId=" + v.inst + "&sz=5000", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
        var d = b && b.data && b.data[0];
        if (!d || v.stopped || gen !== v.deepGen || !v.ready) return;
        v.fb.forEach(function (p) { v.bids.delete(p); }); v.fa.forEach(function (p) { v.asks.delete(p); }); v.fb.clear(); v.fa.clear();
        var lo = Infinity, hi = 0; v.bids.forEach(function (q, p) { if (p < lo) lo = p; }); v.asks.forEach(function (q, p) { if (p > hi) hi = p; });
        (d.bids || []).forEach(function (l) { var p = +l[0], q = +l[1] * ct; if (p > 0 && p < lo && q > 0) { v.bids.set(p, q); v.fb.add(p); } });
        if (hi > 0) (d.asks || []).forEach(function (l) { var p = +l[0], q = +l[1] * ct; if (p > hi && q > 0) { v.asks.set(p, q); v.fa.add(p); } });
        v.top = null; dirty = true;
      }).catch(function () {}).then(function () { if (gen === v.deepGen && !v.stopped) v.later(pull, 30000); });
    }
    v.later(pull, 1500);
  }
  Venue.prototype.best = function () {
    if (this.top) return this.top;
    var bb = 0, ba = Infinity, lb = Infinity, ha = 0;
    this.bids.forEach(function (q, p) { if (p > bb) bb = p; if (p < lb) lb = p; });
    this.asks.forEach(function (q, p) { if (p < ba) ba = p; if (p > ha) ha = p; });
    this.top = bb > 0 && ba < Infinity && ba > bb ? { bid: bb, ask: ba, mid: (bb + ba) / 2, low: lb, high: ha } : null;
    return this.top;
  };
  Venue.prototype.open = function (url) {
    var self = this, ws;
    try { ws = new WebSocket(url); } catch (e) { this.retryLater(); return; }
    this.ws = ws;
    ws.onopen = function () { if (self.ws === ws) { self.retry = 0; self.onopen(ws); } };
    ws.onmessage = function (e) { if (self.ws !== ws) return; var m; try { m = JSON.parse(e.data); } catch (_) { return; } self.onmsg(m); pulse(); };
    ws.onclose = function () { if (self.ws !== ws) return; self.ws = null; clearInterval(self.ping); self.retryLater(); };
    ws.onerror = function () {};
  };
  Venue.prototype.retryLater = function () {
    if (this.stopped || this.status === "unavailable") return;
    this.clear(); this.setStatus("connecting");
    var self = this; this.later(function () { self.connect(); }, Math.min(30000, 1000 * Math.pow(2, this.retry++)));
  };
  Venue.prototype.stop = function () {
    this.stopped = true; this.timers.forEach(clearTimeout); this.timers = []; clearInterval(this.ping);
    var ws = this.ws; this.ws = null; if (ws) try { ws.close(); } catch (e) {}
  };
  Venue.prototype.unavailable = function () { this.clear(); this.setStatus("unavailable"); this.stop(); };

  function getJson(urls) {
    var i = 0;
    function next() {
      if (i >= urls.length) return Promise.resolve({});
      var u = urls[i++];
      return fetch(u, { cache: "no-store" }).then(function (r) {
        if (r.status === 400) return { bad: true };
        return r.ok ? r.json().then(function (d) { return { data: d }; }) : next();
      }).catch(next);
    }
    return next();
  }

  // Binance: diff-depth stream kept in sync with a REST snapshot (the documented "local order book" procedure).
  function Binance(base) { Venue.call(this, "binance", base); this.sym = base + "USDT"; this.snapId = 0; }
  Binance.prototype = Object.create(Venue.prototype);
  Binance.prototype.connect = function () { var s = this.sym.toLowerCase(); this.buf = []; this.open("wss://stream.binance.com:9443/stream?streams=" + s + "@depth@100ms/" + s + "@aggTrade"); };
  Binance.prototype.onopen = function () { this.snapshot(); };
  Binance.prototype.snapshot = function () {
    var self = this, ws = this.ws, id = ++this.snapId;
    this.ready = false; this.buf = []; this.prevU = null;
    getJson(["https://api.binance.com/api/v3/depth?symbol=", "https://data-api.binance.vision/api/v3/depth?symbol="].map(function (u) { return u + self.sym + "&limit=5000"; })).then(function (r) {
      if (self.ws !== ws || id !== self.snapId) return;
      if (r.bad) { self.unavailable(); return; }
      if (!r.data || !r.data.bids) { try { ws.close(); } catch (e) {} return; }
      self.bids.clear(); self.asks.clear(); self.top = null;
      r.data.bids.forEach(function (l) { self.set("b", l[0], l[1]); });
      r.data.asks.forEach(function (l) { self.set("a", l[0], l[1]); });
      self.lastId = r.data.lastUpdateId; self.ready = true; self.setStatus("live");
      var buf = self.buf; self.buf = []; buf.forEach(function (d) { if (self.ready) self.depth(d); });
      dirty = true;
    });
  };
  Binance.prototype.onmsg = function (m) {
    var d = m && m.data; if (!d) return;
    if (d.e === "aggTrade") trade(this, +d.p, +d.q, !d.m);
    else if (d.e === "depthUpdate") { if (!this.ready) { this.buf.push(d); if (this.buf.length > 3000) this.buf.shift(); } else this.depth(d); }
  };
  Binance.prototype.depth = function (d) {
    if (d.u <= this.lastId) return;
    if (this.prevU == null ? d.U > this.lastId + 1 : d.U !== this.prevU + 1) { this.resync(); return; }
    var self = this;
    d.b.forEach(function (l) { self.set("b", l[0], l[1]); });
    d.a.forEach(function (l) { self.set("a", l[0], l[1]); });
    this.prevU = d.u;
  };
  Binance.prototype.resync = function () {
    var now = Date.now();
    if (this.lastResync && now - this.lastResync < 5000) { var ws = this.ws; if (ws) try { ws.close(); } catch (e) {} return; }
    this.lastResync = now; this.snapshot();
  };

  // OKX: "books" (400 levels, snapshot then updates) and "trades".
  function Okx(base) { Venue.call(this, "okx", base); this.inst = base + "-USDT"; }
  Okx.prototype = Object.create(Venue.prototype);
  Okx.prototype.connect = function () { this.open("wss://ws.okx.com:8443/ws/v5/public"); };
  Okx.prototype.onopen = function (ws) {
    ws.send(JSON.stringify({ op: "subscribe", args: [{ channel: "books", instId: this.inst }, { channel: "trades", instId: this.inst }] }));
    clearInterval(this.ping); this.ping = setInterval(function () { try { ws.send("ping"); } catch (e) {} }, 20000);
  };
  Okx.prototype.onmsg = function (m) {
    var self = this;
    if (m.event === "error") { if (!this.ready) this.unavailable(); return; }
    if (!m.arg || !Array.isArray(m.data)) return;
    if (m.arg.channel === "books") {
      if (m.action === "snapshot") { this.clear(); okxDeep(this, 1); }
      m.data.forEach(function (d) { (d.bids || []).forEach(function (l) { self.set("b", l[0], l[1]); }); (d.asks || []).forEach(function (l) { self.set("a", l[0], l[1]); }); });
      if (!this.ready) dirty = true; this.ready = true; this.setStatus("live");
    } else if (m.arg.channel === "trades") {
      m.data.forEach(function (t) { trade(self, +t.px, +t.sz, t.side === "buy"); });
    }
  };

  // Coinbase Advanced Trade: "level2" (full book), "market_trades", "heartbeats" (keeps quiet products open).
  // The trade side is checked against Coinbase's own book (at or above the ask = buyer took it), so the CVD sign
  // does not depend on how the feed labels the side.
  function Coinbase(base) { Venue.call(this, "coinbase", base); this.pid = base + "-USD"; this.agree = 0; this.seen = 0; }
  Coinbase.prototype = Object.create(Venue.prototype);
  Coinbase.prototype.connect = function () { this.open("wss://advanced-trade-ws.coinbase.com"); };
  Coinbase.prototype.onopen = function (ws) {
    var pid = this.pid;
    ["level2", "market_trades", "heartbeats"].forEach(function (ch) { ws.send(JSON.stringify({ type: "subscribe", product_ids: [pid], channel: ch })); });
  };
  Coinbase.prototype.onmsg = function (m) {
    var self = this;
    if (m.type === "error") { if (!this.ready) this.unavailable(); return; }
    if (m.channel === "l2_data") {
      (m.events || []).forEach(function (ev) {
        if (ev.type === "snapshot") { self.bids.clear(); self.asks.clear(); self.top = null; }
        (ev.updates || []).forEach(function (u) { self.set(u.side === "bid" ? "b" : "a", u.price_level, u.new_quantity); });
      });
      if (!this.ready) dirty = true; this.ready = true; this.setStatus("live");
    } else if (m.channel === "market_trades") {
      (m.events || []).forEach(function (ev) {
        if (ev.type !== "update") return; // the snapshot is past trades: this page has no history
        var top = self.best();
        (ev.trades || []).slice().sort(function (a, b) { return Date.parse(a.time) - Date.parse(b.time); }).forEach(function (t) {
          var p = +t.price, field = String(t.side).toUpperCase() === "BUY", byBook = top ? (p >= top.ask ? true : p <= top.bid ? false : null) : null;
          if (byBook !== null) { self.seen++; if (byBook === field) self.agree++; }
          var flip = self.seen >= 20 && self.agree / self.seen < 0.5;
          trade(self, p, +t.size, byBook !== null ? byBook : flip ? !field : field);
        });
      });
    }
  };

  // ─── Futures venues (USDT perpetuals) ────────────────────────────────────
  // Derivatives figures go to venue.d: oi (open interest, base coin), fr (funding rate), next (next funding, ms),
  // hrs (funding interval), index (index price). Liquidations go to liq().
  function num(x) { var n = Number(x); return isFinite(n) ? n : undefined; }
  function setD(v, o) { Object.keys(o).forEach(function (k) { if (o[k] !== undefined && !(k !== "fr" && !(o[k] > 0))) v.d[k] = o[k]; }); if (v.d.oi > 0 && v.oi0 == null) v.oi0 = v.d.oi; }

  // Binance USD-M: aggTrade, markPrice@1s (funding, index) and forceOrder on /market; top-20 depth on /public,
  // with a 1000-level REST snapshot every 5 s beyond it; open interest polled every 10 s.
  var BF = "https://fapi.binance.com";
  function BinanceF(base) { Venue.call(this, "binance", base); this.sym = base + "USDT"; this.live = { b: new Map(), a: new Map() }; this.deep = { b: new Map(), a: new Map() }; }
  BinanceF.prototype = Object.create(Venue.prototype);
  BinanceF.prototype.connect = function () {
    var self = this, s = this.sym.toLowerCase();
    this.open("wss://fstream.binance.com/market/ws");
    if (!this.dws) this.openDepth();
    if (!this.polling) {
      this.polling = true;
      var poll = function () {
        if (self.stopped) return;
        fetch(BF + "/fapi/v1/openInterest?symbol=" + self.sym, { cache: "no-store" }).then(function (r) {
          if (r.status === 400) { self.unavailable(); return null; } return r.ok ? r.json() : null;
        }).then(function (b) { if (b) setD(self, { oi: num(b.openInterest) }); }).catch(function () {});
        fetch(BF + "/fapi/v1/depth?symbol=" + self.sym + "&limit=1000", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
          if (!b || !b.bids) return; self.deep.b = new Map(); self.deep.a = new Map();
          b.bids.forEach(function (l) { if (+l[1] > 0) self.deep.b.set(+l[0], +l[1]); }); b.asks.forEach(function (l) { if (+l[1] > 0) self.deep.a.set(+l[0], +l[1]); });
          self.merge();
        }).catch(function () {});
      };
      poll(); this.lastPoll = Date.now(); this.pollT = setInterval(function () { self.lastPoll = Date.now(); poll(); }, 5000); this.poll = poll;
      fetch(BF + "/fapi/v1/fundingInfo", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (list) {
        var it = (list || []).filter(function (x) { return x.symbol === self.sym; })[0]; self.d.hrs = it && it.fundingIntervalHours > 0 ? it.fundingIntervalHours : 8;
      }).catch(function () { self.d.hrs = 8; });
    }
    this.subs = [s + "@aggTrade", s + "@markPrice@1s", s + "@forceOrder"];
    // Restricted from here (no book and no funding after 20 s): mark it unavailable, so the combined view runs on OKX
    // and Bybit and the venue list says so.
    if (!this.watch) { this.watch = true; this.later(function () { if (!self.ready && self.d.fr == null) self.unavailable(); }, 20000); }
  };
  BinanceF.prototype.onopen = function (ws) { ws.send(JSON.stringify({ method: "SUBSCRIBE", params: this.subs, id: 1 })); };
  BinanceF.prototype.openDepth = function () {
    var self = this, ws; if (this.stopped) return;
    try { ws = new WebSocket("wss://fstream.binance.com/public/ws"); } catch (e) { return; }
    this.dws = ws;
    ws.onopen = function () { self.dretry = 0; ws.send(JSON.stringify({ method: "SUBSCRIBE", params: [self.sym.toLowerCase() + "@depth20@100ms"], id: 2 })); };
    ws.onmessage = function (e) { if (self.dws !== ws) return; var m; try { m = JSON.parse(e.data); } catch (_) { return; } if (m && (m.e === "depthUpdate" || m.lastUpdateId)) self.depth(m.b || m.bids, m.a || m.asks); pulse(); };
    ws.onclose = function () { if (self.dws !== ws || self.stopped) return; self.dws = null; self.later(function () { self.openDepth(); }, Math.min(30000, 1000 * Math.pow(2, self.dretry = (self.dretry || 0) + 1))); };
  };
  BinanceF.prototype.depth = function (b, a) {
    var lb = new Map(), la = new Map();
    (b || []).forEach(function (l) { if (+l[1] > 0) lb.set(+l[0], +l[1]); }); (a || []).forEach(function (l) { if (+l[1] > 0) la.set(+l[0], +l[1]); });
    this.live = { b: lb, a: la }; this.merge(); this.ready = true; this.setStatus("live");
  };
  // The live top 20 inside its own range, the REST snapshot beyond it.
  BinanceF.prototype.merge = function () {
    function side(live, deep, isBid) {
      if (!live.size) return new Map(deep);
      var edge = isBid ? Infinity : 0; live.forEach(function (q, p) { edge = isBid ? Math.min(edge, p) : Math.max(edge, p); });
      var out = new Map(live); deep.forEach(function (q, p) { if (isBid ? p < edge : p > edge) out.set(p, q); }); return out;
    }
    this.bids = side(this.live.b, this.deep.b, true); this.asks = side(this.live.a, this.deep.a, false); this.top = null;
  };
  BinanceF.prototype.onmsg = function (m) {
    // Timers of a background tab are slowed to once a minute; the stream keeps arriving, so it also drives the polls.
    if (this.poll && Date.now() - this.lastPoll >= 5000) { this.lastPoll = Date.now(); this.poll(); }
    if (m.e === "aggTrade") trade(this, +m.p, +m.q, !m.m);
    else if (m.e === "markPriceUpdate") setD(this, { fr: num(m.r), next: num(m.T), index: num(m.i) });
    else if (m.e === "forceOrder" && m.o) { var o = m.o; liq(this, o.S === "SELL" ? "long" : "short", num(o.ap) || num(o.p), num(o.z) || num(o.q)); }
  };
  BinanceF.prototype.stop = function () {
    Venue.prototype.stop.call(this); clearInterval(this.pollT); this.polling = false;
    var d = this.dws; this.dws = null; if (d) try { d.close(); } catch (e) {}
  };

  // OKX USDT swaps: sizes are in contracts, so the contract value (ctVal) is read first.
  function OkxF(base) { Venue.call(this, "okx", base); this.inst = base + "-USDT-SWAP"; this.ct = 0; }
  OkxF.prototype = Object.create(Venue.prototype);
  OkxF.prototype.connect = function () {
    var self = this;
    if (this.ct) { this.open("wss://ws.okx.com:8443/ws/v5/public"); return; }
    fetch("https://www.okx.com/api/v5/public/instruments?instType=SWAP&instId=" + this.inst, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      if (self.stopped) return;
      if (b && Array.isArray(b.data) && !b.data.length) { self.unavailable(); return; }
      var v = b && b.data && b.data[0] && Number(b.data[0].ctVal);
      if (!(v > 0)) { self.retryLater(); return; }
      self.ct = v; self.connect();
    }).catch(function () { self.retryLater(); });
  };
  OkxF.prototype.onopen = function (ws) {
    var i = this.inst;
    ws.send(JSON.stringify({ op: "subscribe", args: [{ channel: "trades", instId: i }, { channel: "books", instId: i }, { channel: "open-interest", instId: i }, { channel: "funding-rate", instId: i }, { channel: "index-tickers", instId: i.replace(/-SWAP$/, "") }, { channel: "liquidation-orders", instType: "SWAP" }] }));
    clearInterval(this.ping); this.ping = setInterval(function () { try { ws.send("ping"); } catch (e) {} }, 20000);
  };
  OkxF.prototype.onmsg = function (m) {
    var self = this, ct = this.ct;
    if (m.event === "error") { if (!this.ready) this.unavailable(); return; }
    if (!m.arg || !Array.isArray(m.data)) return;
    var ch = m.arg.channel;
    if (ch === "books") {
      if (m.action === "snapshot") { this.clear(); okxDeep(this, ct); }
      m.data.forEach(function (d) { (d.bids || []).forEach(function (l) { self.set("b", l[0], l[1] * ct); }); (d.asks || []).forEach(function (l) { self.set("a", l[0], l[1] * ct); }); });
      if (!this.ready) dirty = true; this.ready = true; this.setStatus("live");
    } else if (ch === "trades") m.data.forEach(function (t) { trade(self, +t.px, +t.sz * ct, t.side === "buy"); });
    else if (ch === "open-interest") m.data.forEach(function (d) { setD(self, { oi: num(d.oiCcy) }); });
    else if (ch === "funding-rate") m.data.forEach(function (d) { var a = num(d.fundingTime), b = num(d.nextFundingTime); setD(self, { fr: num(d.fundingRate), next: a, hrs: a && b && b > a ? (b - a) / 3600000 : undefined }); });
    else if (ch === "index-tickers") m.data.forEach(function (d) { setD(self, { index: num(d.idxPx) }); });
    else if (ch === "liquidation-orders") m.data.forEach(function (it) {
      if (it.instId !== self.inst) return;
      (it.details || []).forEach(function (d) { liq(self, d.posSide === "long" || (d.posSide !== "short" && d.side === "sell") ? "long" : "short", +d.bkPx, +d.sz * ct); });
    });
  };

  // Bybit linear: publicTrade, orderbook.1000 (snapshot + deltas), tickers (snapshot + changed fields), allLiquidation.
  function BybitF(base) { Venue.call(this, "bybit", base); this.sym = base + "USDT"; }
  BybitF.prototype = Object.create(Venue.prototype);
  BybitF.prototype.connect = function () { this.open("wss://stream.bybit.com/v5/public/linear"); };
  BybitF.prototype.onopen = function (ws) {
    var s = this.sym; this.seq = 0;
    ws.send(JSON.stringify({ op: "subscribe", args: ["publicTrade." + s, "orderbook.1000." + s, "tickers." + s, "allLiquidation." + s] }));
    clearInterval(this.ping); this.ping = setInterval(function () { try { ws.send(JSON.stringify({ op: "ping" })); } catch (e) {} }, 20000);
  };
  BybitF.prototype.onmsg = function (m) {
    var self = this;
    if (m.op === "subscribe" && m.success === false) { if (!this.ready) this.unavailable(); return; }
    if (!m.topic) return;
    if (m.topic.indexOf("publicTrade.") === 0) (m.data || []).forEach(function (t) { trade(self, +t.p, +t.v, t.S === "Buy"); });
    else if (m.topic.indexOf("orderbook.") === 0) {
      var d = m.data || {};
      if (m.type === "snapshot") { this.bids.clear(); this.asks.clear(); this.top = null; }
      else if (this.seq && d.u > this.seq + 1) { this.clear(); var ws = this.ws, t = "orderbook.1000." + this.sym; if (ws) { ws.send(JSON.stringify({ op: "unsubscribe", args: [t] })); ws.send(JSON.stringify({ op: "subscribe", args: [t] })); } this.seq = 0; return; }
      (d.b || []).forEach(function (l) { self.set("b", l[0], l[1]); }); (d.a || []).forEach(function (l) { self.set("a", l[0], l[1]); });
      this.seq = d.u; if (!this.ready) dirty = true; this.ready = true; this.setStatus("live");
    } else if (m.topic.indexOf("tickers.") === 0) {
      var x = m.data || {};
      setD(this, { oi: num(x.openInterest), fr: x.fundingRate != null && x.fundingRate !== "" ? num(x.fundingRate) : undefined, next: num(x.nextFundingTime), hrs: num(x.fundingIntervalHour), index: num(x.indexPrice) });
    } else if (m.topic.indexOf("allLiquidation.") === 0) (m.data || []).forEach(function (l) { liq(self, l.S === "Buy" ? "long" : "short", +l.p, +l.v); });
  };

  // ─── Session data ────────────────────────────────────────────────────────
  var venues = {}, trades = [], secs = [], mode = "all", base = "", started = 0, profile = {}, zs = null, liqs = [], oiS = [], heat = [], bigs = [], avgQ = {}, curTrades = {}, tradeRing = [], venueK = {}, wallMarks = [], lastMark = {};
  function liq(v, side, p, q) { if (!(p > 0 && q > 0)) return; liqs.unshift({ v: v.id, side: side, p: p, q: q, t: Date.now() }); if (liqs.length > 500) liqs.pop(); }
  function trade(v, p, q, buy) {
    if (!(p > 0 && q > 0)) return;
    var now = Date.now();
    trades.push({ v: v.id, p: p, q: q, buy: buy, t: now });
    if (trades.length > KEEP_TRADES) trades.splice(0, trades.length - KEEP_TRADES);
    var s = Math.floor(now / 1000), rec = secs[secs.length - 1];
    if (!rec || rec.t !== s) { rec = { t: s, v: {} }; secs.push(rec); if (secs.length > KEEP_SECS) secs.shift(); }
    var r = rec.v[v.id] || (rec.v[v.id] = { bv: 0, sv: 0, p: 0 });
    if (buy) r.bv += q; else r.sv += q;
    r.p = p;
    // Volume profile: per venue, at a fine price step fixed by the venue's first trade (0.1 bp, rounded 1-2-5).
    var vp = profile[v.id] || (profile[v.id] = { fine: niceStep(p * 0.00001), m: new Map() }), key = Math.round(p / vp.fine) * vp.fine;
    vp.m.set(key, (vp.m.get(key) || 0) + q);
    fpTrade(v.id, p, q, buy, vp.fine, now);
    if (zs && zs.active) { var zv = zs.v[v.id] || (zs.v[v.id] = { bv: 0, sv: 0 }); if (buy) zv.bv += q; else zv.sv += q; }
    // Traded size per heatmap bucket in the current second (for the wall marks).
    if (heatStep) { var tm = curTrades[v.id] || (curTrades[v.id] = new Map()), bk = Math.floor(p * (venueK[v.id] || 1) / heatStep); tm.set(bk, (tm.get(bk) || 0) + q); }
    // Big prints for the heatmap: at least 5× the venue's running average trade (after 50 trades).
    var av = avgQ[v.id] || (avgQ[v.id] = { n: 0, m: 0 });
    if (av.n >= 50 && q >= av.m * 5) { bigs.push({ t: now, p: p, q: q, buy: buy, v: v.id }); if (bigs.length > 3000) bigs.shift(); }
    av.n++; av.m += (q - av.m) / Math.min(av.n, 500);
  }
  function selected() { return (mode === "all" ? ORDER : [mode]).filter(function (id) { return venues[id] && venues[id].status !== "unavailable"; }); }
  function bookVenues() { return selected().filter(function (id) { return venues[id].ready && venues[id].best(); }).map(function (id) { return venues[id]; }); }

  // ─── Page state ──────────────────────────────────────────────────────────
  var zones = [], step = 0, stepIdx = 1, steps = [], cvdInt = 5, tapeMin = 0, digits = null, ladder = null, tapeRows = null;

  function niceStep(x) { var e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; }
  function nextStep(s) { var e = Math.pow(10, Math.floor(Math.log10(s) + 1e-9)), f = Math.round(s / e); return (f === 1 ? 2 : f === 2 ? 5 : 10) * e; }
  function decimals(x) { return Math.max(0, -Math.floor(Math.log10(x) + 1e-9)); }
  function stepDigits() { return Math.max(digits || 0, decimals(step)); }
  function fmtPrice(p, d) { return nf(p, d == null ? (digits == null ? 2 : digits) : d); }
  function fmtSize(q) { var a = Math.abs(q); return nf(q, a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 3 : 4); }
  function compact(v) { return Number(v).toLocaleString(locale(), { notation: "compact", maximumFractionDigits: v >= 1e6 ? 2 : 0 }); }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888"; }

  // Grouping steps from 0.005% of the price up to one whose rows reach the deepest book on show (user 2026-12-16:
  // as far as the exchanges give); each option says how far its rows reach. Rebuilt when a book grows deeper.
  var stepsReach = 0;
  function setupSteps(mid, reach) {
    var s = niceStep(mid * 0.00005); steps = [s];
    while (steps.length < 4 || (steps[steps.length - 1] * ROWS < reach * mid && steps.length < 16)) steps.push(nextStep(steps[steps.length - 1]));
    stepsReach = reach; stepIdx = Math.min(stepIdx, steps.length - 1); step = steps[stepIdx];
    var sel = $("fl-group"); sel.textContent = "";
    steps.forEach(function (v, i) { var o = document.createElement("option"), r = v * ROWS / mid; o.value = i; o.textContent = nf(v, decimals(v)) + "  ·  ±" + pctText(r, r < 0.01 ? 2 : r < 0.1 ? 1 : 0); if (i === stepIdx) o.selected = true; sel.appendChild(o); });
  }

  // Combined book: each venue's levels are scaled by primaryMid/venueMid (so USD and USDT books line up), then bucketed.
  function bookState() {
    var vs = bookVenues(); if (!vs.length) return null;
    var pm = vs[0].best().mid, out = { mid: pm, top: vs[0].best(), venues: [] };
    vs.forEach(function (v) { var b = v.best(), k = pm / b.mid; out.venues.push({ v: v, k: k, cover: Math.min((pm - b.low * k) / pm, (b.high * k - pm) / pm) }); });
    return out;
  }
  function sideSums(bs, x) {
    var b = 0, a = 0, n = 0;
    bs.venues.forEach(function (o) {
      if (o.cover < x * 0.98) return; n++;
      var lo = bs.mid * (1 - x), hi = bs.mid * (1 + x);
      o.v.bids.forEach(function (q, p) { p *= o.k; if (p >= lo && p <= bs.mid) b += q; });
      o.v.asks.forEach(function (q, p) { p *= o.k; if (p <= hi && p >= bs.mid) a += q; });
    });
    return n ? { b: b, a: a } : null;
  }

  // The zone type at a price range ("support"/"resistance"), plus " conf" when zones of two or more timeframes overlap there.
  function zoneAt(lo, hi) { var type = "", tfs = {}; for (var i = 0; i < zones.length; i++) { var z = zones[i]; if (hi >= z.low && lo <= z.high) { if (!type) type = z.type; tfs[z.tf] = 1; } } return type ? type + (Object.keys(tfs).length > 1 ? " conf" : "") : ""; }
  // Support or resistance at the price (user 2026-12-15: only where the price entered the zone): below it support,
  // above it resistance, inside it the side the report gives (the side it entered from).
  function retype(p) { if (p > 0) zones.forEach(function (z) { z.type = MarketUI.zoneSide({ low: z.low, high: z.high, type: z.reportType || z.type }, p); }); }
  function tfTag(z) { return z && z.tf ? (z.conf && z.conf.length > 1 ? z.conf.join("+") : z.tf) : ""; }

  // The ladder is rebuilt from the venues' books every redraw, but the page is touched only where something changed:
  // each row remembers what it shows (class, bar width, texts, hidden), so a quiet book costs no DOM writes. The card
  // height (how many rows fit) is read before any write, from a ResizeObserver, so a redraw never forces a layout.
  // One pass over the books fills both the rows and the ±50 bp balance.
  var bookH = 0;
  function put(o, k, v, f) { if (o[k] !== v) { o[k] = v; f(v); } }
  function text(o, k, el, v) { put(o, k, v, function () { el.textContent = v; }); }
  function show(o, k, el, on) { put(o, k, on, function () { el.hidden = !on; }); }
  var bookUi = {}, tapeUi = {};
  function renderBook(bs) {
    var t = w(), u = bookUi;
    if (!bs) { ladder.forEach(function (r) { show(r, "on", r.el, false); }); show(u, "mid", $("fl-mid"), false); show(u, "wait", $("fl-book-wait"), true); return null; }
    var rowsBox = $("fl-book-rows"), board = $("fl-board");
    if (!bookH) bookH = rowsBox.clientHeight;
    var fit = board && board.classList.contains("one") ? 8 : Math.max(2, Math.min(ROWS, Math.floor((bookH - 36) / 40)));
    show(u, "wait", $("fl-book-wait"), false); show(u, "mid", $("fl-mid"), true);
    var deep = Math.min(0.5, Math.max.apply(null, bs.venues.map(function (o) { return Math.max(0, o.cover); }))); // Coinbase sends bids down to a cent
    if (!steps.length || deep > stepsReach * 1.25 + 0.001) setupSteps(bs.mid, deep);
    var d = stepDigits(), mid = bs.mid, bidTop = Math.floor(mid / step) * step, askLow = Math.ceil(mid / step) * step;
    if (askLow === bidTop) askLow += step;
    // Book balance within ±50 bp (narrower when the venues' books do not reach that far).
    var cover = Math.max.apply(null, bs.venues.map(function (o) { return o.cover; })), x = Math.min(0.005, Math.floor(cover * 1e4) / 1e4);
    var bLo = mid * (1 - x), aHi = mid * (1 + x), sb = 0, sa = 0, sn = 0;
    var bidB = new Array(ROWS).fill(0), askB = new Array(ROWS).fill(0), bidEnd = bidTop - ROWS * step, askEnd = askLow + ROWS * step;
    bs.venues.forEach(function (o) {
      var k = o.k, inBal = x > 0 && o.cover >= x * 0.98; if (inBal) sn++;
      o.v.bids.forEach(function (q, p) { p *= k; if (p > mid) return; if (inBal && p >= bLo) sb += q; if (p <= bidEnd) return; var i = p >= bidTop ? 0 : Math.ceil((bidTop - p) / step - 1e-9); if (i < ROWS) bidB[i] += q; });
      o.v.asks.forEach(function (q, p) { p *= k; if (p < mid) return; if (inBal && p <= aHi) sa += q; if (p >= askEnd) return; var i = p <= askLow ? 0 : Math.ceil((p - askLow) / step - 1e-9); if (i < ROWS) askB[i] += q; });
    });
    var all = bidB.concat(askB), nz = all.filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    var med = nz.length ? nz[Math.floor(nz.length / 2)] : 0, max = nz.length ? nz[nz.length - 1] : 1;
    function paint(row, price, q, lo, hi, side, on) {
      show(row, "on", row.el, on); if (!on) return;
      var wall = q > 0 && med > 0 && q >= med * 3 && q >= max * 0.5, z = zoneAt(lo, hi);
      put(row, "cls", "ob-row " + side + (wall ? " wall" : "") + (z ? " z-" + z : ""), function (v) { row.el.className = v; });
      put(row, "w", (q / max * 100).toFixed(1) + "%", function (v) { row.bar.style.width = v; });
      text(row, "pt", row.p, fmtPrice(price, d)); text(row, "qt", row.q, q > 0 ? fmtSize(q) : ""); text(row, "nt", row.n, q > 0 ? compact(price * q) : "");
    }
    // Rows per side that fit the card (its size is chosen by the visitor): the nearest ones stay.
    for (var i = 0; i < ROWS; i++) {
      var ap = askLow + (ROWS - 1 - i) * step; paint(ladder[i], ap, askB[ROWS - 1 - i], ap - step, ap, "ask", i >= ROWS - fit);
      var bp = bidTop - i * step; paint(ladder[ROWS + i], bp, bidB[i], bp, bp + step, "bid", i < fit);
    }
    var sp = bs.top.ask - bs.top.bid;
    text(u, "sp", $("fl-spread"), fmtPrice(sp, Math.min(8, Math.max(digits || 0, decimals(sp)))) + " · " + nf(sp / mid * 1e4, 2) + " bp");
    text(u, "midp", $("fl-midp"), fmtPrice(mid, digits));
    if (sn && sa + sb > 0) {
      var bShare = sb / (sa + sb);
      put(u, "bs", bShare.toFixed(3), function (v) { $("fl-bal-b").style.flex = v; $("fl-bal-a").style.flex = String(1 - v); });
      text(u, "bt", $("fl-bal-bt"), fill(t.bids, { p: pctText(bShare, 0) })); text(u, "at", $("fl-bal-at"), fill(t.asks, { p: pctText(1 - bShare, 0) }));
      text(u, "bl", $("fl-bal-l"), fill(t.balance, { bp: Math.round(x * 1e4) }));
    }
    // How far each venue's book reaches (beyond it a venue adds nothing to the rows).
    var br = $("fl-book-reach"); if (br) text(u, "reach", br, fill(t.bookReach, { v: bs.venues.slice().sort(function (a, b) { return b.cover - a.cover; }).map(function (o) { var r = Math.max(0, o.cover); return NAME[o.v.id] + " ±" + pctText(r, r < 0.01 ? 2 : 1); }).join(" · ") }));
    return bs;
  }

  function sizeCanvas(c) {
    var r = c.getBoundingClientRect(), k = window.devicePixelRatio || 1, wpx = Math.max(1, Math.round(r.width * k)), hpx = Math.max(1, Math.round(r.height * k));
    if (c.width !== wpx || c.height !== hpx) { c.width = wpx; c.height = hpx; }
    var g = c.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, r.width, r.height);
    return { g: g, w: r.width, h: r.height };
  }

  function renderDepth(bs) {
    var cv = sizeCanvas($("fl-depth")), g = cv.g, up = cssVar("--up"), down = cssVar("--down"), muted = cssVar("--muted");
    if (!bs) return;
    var R = Math.min(0.01, Math.min.apply(null, bs.venues.map(function (o) { return o.cover; })));
    if (!(R > 0)) return;
    var N = 60, bc = new Array(N).fill(0), ac = new Array(N).fill(0);
    bs.venues.forEach(function (o) {
      o.v.bids.forEach(function (q, p) { p *= o.k; var dd = (bs.mid - p) / bs.mid; if (dd >= 0 && dd <= R) bc[Math.min(N - 1, Math.floor(dd / R * N))] += q; });
      o.v.asks.forEach(function (q, p) { p *= o.k; var dd = (p - bs.mid) / bs.mid; if (dd >= 0 && dd <= R) ac[Math.min(N - 1, Math.floor(dd / R * N))] += q; });
    });
    for (var i = 1; i < N; i++) { bc[i] += bc[i - 1]; ac[i] += ac[i - 1]; }
    var mx = Math.max(bc[N - 1], ac[N - 1]) || 1, cx = cv.w / 2, top = 8, hh = cv.h - top - 4;
    // Analysis zones inside the range, as faint bands.
    zones.forEach(function (z) {
      var a = (z.low - bs.mid) / bs.mid, b = (z.high - bs.mid) / bs.mid; a = Math.max(a, -R); b = Math.min(b, R); if (b <= a) return;
      g.globalAlpha = 0.09; g.fillStyle = z.type === "support" ? up : down; g.fillRect(cx + a / R * cx, top, (b - a) / R * cx, hh); g.globalAlpha = 1;
    });
    function area(arr, dir, color) {
      g.beginPath(); g.moveTo(cx, top + hh);
      for (var i = 0; i < N; i++) g.lineTo(cx + dir * (i + 1) / N * cx, top + hh - arr[i] / mx * hh);
      g.lineTo(cx + dir * cx, top + hh); g.closePath();
      g.globalAlpha = 0.18; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = 1.5; g.stroke();
    }
    area(bc, -1, up); area(ac, 1, down);
    g.setLineDash([3, 4]); g.strokeStyle = muted; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, cv.h); g.stroke(); g.setLineDash([]);
    $("fl-depth-sub").textContent = fill(w().depthSub, { r: R >= 0.001 ? pctText(R, R >= 0.01 ? 0 : 1) : Math.round(R * 1e4) + " bp" });
    [[0.001, "fl-r10"], [0.0025, "fl-r25"]].forEach(function (x) { var s = sideSums(bs, x[0]); $(x[1]).textContent = s && s.a > 0 ? nf(s.b / s.a, 2) + "×" : "—"; });
  }

  // CVD and price per bar (cvdInt seconds), from the 1-second records of the selected venues.
  function series() {
    var sel = selected(), primary = null, cvd = 0, out = [], cur = null, lastP = 0;
    for (var i = 0; i < secs.length && !primary; i++) for (var j = 0; j < sel.length; j++) if (secs[i].v[sel[j]]) { primary = sel[j]; break; }
    secs.forEach(function (rec) {
      var key = Math.floor(rec.t / cvdInt);
      sel.forEach(function (id) { var r = rec.v[id]; if (r) cvd += r.bv - r.sv; });
      if (primary && rec.v[primary]) lastP = rec.v[primary].p;
      if (!cur || cur.k !== key) { cur = { k: key, cvd: cvd, p: lastP }; out.push(cur); } else { cur.cvd = cvd; cur.p = lastP; }
    });
    return { bars: out.slice(-120), cvd: cvd, primary: primary };
  }
  function windowStats(sec) {
    var sel = selected(), now = Math.floor(Date.now() / 1000), bv = 0, sv = 0;
    for (var i = secs.length - 1; i >= 0 && secs[i].t > now - sec; i--) sel.forEach(function (id) { var r = secs[i].v[id]; if (r) { bv += r.bv; sv += r.sv; } });
    return { bv: bv, sv: sv };
  }
  function renderCvd() {
    var t = w(), s = series(), cv = sizeCanvas($("fl-cvd")), g = cv.g, accent = cssVar("--accent"), fg = cssVar("--fg"), line = cssVar("--line");
    g.strokeStyle = line; g.lineWidth = 1; for (var k = 1; k < 4; k++) { var y = Math.round(cv.h * k / 4) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(cv.w, y); g.stroke(); }
    var bars = s.bars.filter(function (b) { return b.p > 0; });
    function plot(get, color, dash, width) {
      if (bars.length < 2) return;
      var vals = bars.map(get), mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), span = mx - mn || 1;
      g.beginPath(); g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = width;
      vals.forEach(function (v, i) { var x = i / Math.max(vals.length - 1, 1) * cv.w, y = 8 + (1 - (v - mn) / span) * (cv.h - 16); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke(); g.setLineDash([]);
    }
    var xs = cvdX ? xSeries() : null, spotC = cssVar("--pa");
    if (xs) bars = xs.bars;
    if (bars.length < 2) { g.fillStyle = cssVar("--muted"); g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, cv.w / 2, cv.h / 2); }
    plot(function (b) { return b.p; }, fg, [4, 3], 1.2);
    // Each CVD on its own scale: the perpetual's volume is usually several times the spot's.
    if (xs) { plot(function (b) { return b[xs.spot.cvd]; }, spotC, [], 2); plot(function (b) { return b[xs.perp.cvd]; }, accent, [], 2); }
    else plot(function (b) { return b.cvd; }, accent, [], 2);
    renderCvdX(xs, t, spotC, accent);
    var cvdEl = $("fl-k-cvd"); cvdEl.textContent = (s.cvd < 0 ? "−" : s.cvd > 0 ? "+" : "") + fmtSize(Math.abs(s.cvd)) + " " + base; cvdEl.className = "num " + (s.cvd > 0 ? "up" : s.cvd < 0 ? "down" : "");
    [[300, "fl-k-5"], [900, "fl-k-15"]].forEach(function (x) { var st = windowStats(x[0]), tot = st.bv + st.sv; $(x[1]).textContent = tot > 0 ? pctText(st.bv / tot, 0) + " / " + pctText(st.sv / tot, 0) : "—"; });
    // Divergence: over the last 60 s the price moved at least 3 bp one way while the CVD moved the other way by a real share of the volume.
    var flag = $("fl-div"), now = Math.floor(Date.now() / 1000), sel = selected();
    if (!s.primary || Date.now() - started < 60000) { flag.className = "flag muted"; flag.textContent = t.divWait; return; }
    var p0 = 0, p1 = 0, dc = 0, vol = 0;
    secs.forEach(function (rec) {
      var r = rec.v[s.primary];
      if (r && rec.t <= now - 60) p0 = r.p;
      if (r) p1 = r.p;
      if (rec.t > now - 60) sel.forEach(function (id) { var x = rec.v[id]; if (x) { dc += x.bv - x.sv; vol += x.bv + x.sv; } });
    });
    var dp = p0 > 0 ? p1 / p0 - 1 : 0;
    if (Math.abs(dp) >= 0.0003 && vol > 0 && Math.abs(dc) >= vol * 0.1 && (dp > 0) !== (dc > 0)) { flag.className = "flag on"; flag.textContent = "⚠ " + fill(dp > 0 ? t.divUp : t.divDown, { p: pctText(dp) }); }
    else { flag.className = "flag muted"; flag.textContent = t.divNone; }
  }

  // The legend and the reading of the comparison: over the bars shown, which side's net buying or selling (as a share
  // of its own volume) goes with the price move.
  var cvdLegKey = "";
  function renderCvdX(xs, t, spotC, perpC) {
    var lg = $("fl-cvd-legend"), key = (xs ? "x" : "s") + lang();
    if (lg && key !== cvdLegKey) {
      cvdLegKey = key; lg.textContent = "";
      (xs ? [[spotC, t.cvdSpot], [perpC, t.cvdPerp], [null, t.priceLegend]] : [[perpC, t.cvdLegend], [null, t.priceLegend]]).forEach(function (x) {
        var sp = document.createElement("span"), i = document.createElement("i"), tx = document.createElement("span");
        if (x[0]) i.style.background = x[0]; else i.className = "p"; tx.textContent = x[1]; sp.appendChild(i); sp.appendChild(tx); lg.appendChild(sp);
      });
    }
    var el = $("fl-lead"); if (!el) return;
    el.hidden = !xs; if (!xs) return;
    var b = xs.bars, sh = function (o) { return o.vol > 0 ? o.net / o.vol : null; }, s = sh(xs.spot), f = sh(xs.perp);
    var src = fill(t.cvdXSrc, { s: (MARKET === "futures" ? Object.keys(xLive) : selected()).map(function (id) { return NAME[id]; }).join(", ") || "—", f: (MARKET === "futures" ? selected() : Object.keys(xLive)).map(function (id) { return NAME[id]; }).join(", ") || "—" });
    if (b.length < 2 || s == null || f == null) { el.textContent = t.cvdXWait + " " + src; return; }
    var dp = b[0].p > 0 ? b[b.length - 1].p / b[0].p - 1 : 0, txt;
    function pc(x) { return (x > 0 ? "+" : x < 0 ? "−" : "") + pctText(Math.abs(x), 0); }
    var nums = fill(t.cvdXNums, { s: pc(s), f: pc(f) });
    if (Math.abs(dp) < 0.001) txt = fill(t.cvdXFlat, { n: nums });
    else {
      var up = dp > 0, sOk = up ? s > 0.02 : s < -0.02, fOk = up ? f > 0.02 : f < -0.02, lead;
      if (sOk && fOk) lead = Math.abs(s) >= Math.abs(f) ? t.cvdXSpotLead : t.cvdXPerpLead;
      else if (sOk) lead = t.cvdXSpotOnly; else if (fOk) lead = t.cvdXPerpOnly; else lead = t.cvdXNone;
      txt = fill(up ? t.cvdXUp : t.cvdXDown, { p: pctText(Math.abs(dp)), n: nums }) + " " + fill(lead, { dir: up ? t.cvdXBuying : t.cvdXSelling });
    }
    el.textContent = txt + " " + src;
  }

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

  function renderContext(bs) {
    var t = w(), box = $("fl-ctx-zones"), last = trades.length ? trades[trades.length - 1] : null;
    var p = bs ? bs.mid : last ? last.p : 0;
    retype(p);
    $("fl-ctx-price").textContent = p ? fmtPrice(p) : "—";
    box.textContent = "";
    if (!p || !zones.length) return;
    function add(label, z, cls, dist) {
      var s = document.createElement("span"); s.className = cls || "";
      if (z.tf) { var tg = document.createElement("i"); tg.className = "tftag" + (z.conf && z.conf.length > 1 ? " conf" : ""); tg.textContent = tfTag(z); label = label; s.appendChild(tg); }
      var b = document.createElement("b"); b.className = "num"; b.textContent = fmtPrice(z.low) + " – " + fmtPrice(z.high);
      s.appendChild(document.createTextNode(label + " ")); s.appendChild(b);
      if (dist != null) { var m = document.createElement("span"); m.className = "muted"; m.textContent = " " + (dist > 0 ? "+" : "−") + pctText(dist, Math.abs(dist) < 0.001 ? 2 : 1); s.appendChild(m); }
      box.appendChild(s);
    }
    var inside = zones.filter(function (z) { return p >= z.low && p <= z.high; });
    inside.forEach(function (z) { add("● " + fill(t.inside, { type: z.type === "support" ? t.support : t.resistance }), z, z.type === "support" ? "in up" : "in down"); });
    var above = zones.filter(function (z) { return z.low > p; }).sort(function (a, b) { return a.low - b.low; })[0];
    var below = zones.filter(function (z) { return z.high < p; }).sort(function (a, b) { return b.high - a.high; })[0];
    if (above) add(t.nearestRes, above, "", above.low / p - 1);
    if (below) add(t.nearestSup, below, "", below.high / p - 1);
  }

  // Coinbase premium: Coinbase USD mid over Binance USDT mid (OKX when Binance is not reachable), whatever venue is shown.
  function renderPremium() {
    var el = $("fl-prem"), cb = venues.coinbase, ref = venues.binance && venues.binance.ready && venues.binance.best() ? venues.binance : venues.okx;
    var a = cb && cb.ready && cb.best(), b = ref && ref.ready && ref.best();
    el.hidden = !(a && b); if (el.hidden) return;
    var r = a.mid / b.mid - 1, d = a.mid - b.mid, v = $("fl-prem-v");
    v.textContent = (r >= 0 ? "+" : "−") + pctText(r, 3); v.className = "num " + (r > 0 ? "up" : r < 0 ? "down" : "");
    $("fl-prem-d").textContent = "(" + (d >= 0 ? "+" : "−") + fmtPrice(Math.abs(d)) + " $" + (ref.id === "okx" ? " · OKX" : "") + ")";
  }

  // ─── Background-safe tick ────────────────────────────────────────────────
  // Browsers slow the timers of a background tab (Chrome and Opera: to once a minute after a while) but keep delivering
  // WebSocket messages. Each message calls pulse(); once a second it samples what must not have gaps: the heatmap
  // column, the zone the price is in and the open-interest series. The 1 s timer does the same while the tab is shown.
  var lastTick = 0;
  function pulse() { var now = Date.now(); if (now - lastTick >= 1000) { lastTick = now; tick(); } }
  function tick() {
    var bs = bookState(); sampleHeat(bs);
    if (bs) bs.venues.forEach(function (o) { venueK[o.v.id] = o.k; });
    tradeRing.push(curTrades); curTrades = {}; if (tradeRing.length > 20) tradeRing.shift();
    detectWalls(); updateZone(bs); if (MARKET === "futures") sampleOi(bs ? bs.mid : trades.length ? trades[trades.length - 1].p : 0); }

  // ─── Wall marks on the heatmap ───────────────────────────────────────────
  // A wall is a bucket with at least 5× the median resting size within ±0.5% of the price.
  // Pulled (×): a wall within ±0.15% of the price shrinks by 70% or more in 3 s while less than 30% of the drop traded
  //   there and the price has not reached it — the order was most likely cancelled.
  // Absorption (◆): the price is at a wall (within 2 buckets); over 10 s at least half the wall's size traded into it,
  //   yet it still holds 70% of its size — it is being refilled or is bigger than it shows.
  // One mark per bucket and kind every 30 s. Descriptions, not signals.
  function detectWalls() {
    var n = heat.length; if (n < 12 || !heatStep) return;
    var cur = heat[n - 1], prev = heat[n - 4], old = heat[n - 11], p = cur.l, sel = selected(), now = cur.t;
    function val(col, b) { var i = b - col.b0; return i >= 0 && i < col.a.length ? col.a[i] : 0; }
    function traded(b, k) { var s2 = 0; for (var i = Math.max(0, tradeRing.length - k); i < tradeRing.length; i++) sel.forEach(function (id) { var m = tradeRing[i][id]; if (m) s2 += m.get(b) || 0; }); return s2; }
    var lo = Math.floor(p * 0.995 / heatStep), hi = Math.ceil(p * 1.005 / heatStep), xs = [];
    for (var b = lo; b <= hi; b++) { var v = val(cur, b); if (v > 0) xs.push(v); }
    if (xs.length < 10) return;
    xs.sort(function (a, c) { return a - c; });
    var thr = xs[Math.floor(xs.length / 2)] * 5;
    function mark(b, kind) { var key = kind + b; if (lastMark[key] && now - lastMark[key] < 30000) return; lastMark[key] = now; wallMarks.push({ t: now, p: (b + 0.5) * heatStep, kind: kind }); if (wallMarks.length > 600) wallMarks.shift(); dirty = true; }
    var near = Math.ceil(p * 0.0015 / heatStep), pb = Math.floor(p / heatStep);
    for (b = pb - near; b <= pb + near; b++) {
      var was = val(prev, b), is = val(cur, b), lvl = (b + 0.5) * heatStep;
      if (was >= thr && is <= was * 0.3 && Math.abs(b - pb) >= 2 && (lvl < p) === (lvl < prev.l) && traded(b, 3) < (was - is) * 0.3) mark(b, "pull");
      var w0 = val(old, b);
      if (Math.abs(b - pb) <= 2 && w0 >= thr && is >= w0 * 0.7 && traded(b, 10) >= w0 * 0.5) mark(b, "abs");
    }
  }

  // ─── Spot against perpetual CVD ──────────────────────────────────────────
  // Whether the price is moved from the spot side or the perpetual side (user 2026-12-16): the CVD panel can draw
  // both CVDs. The page's own market comes from its venues (the ones shown); the other market's trades come from
  // trade-only streams of its usual three venues (spot: Binance, OKX, Coinbase; perpetual: Binance, OKX, Bybit),
  // open only while the comparison is on. The minutes before the page opened come from Binance candles on both sides.
  var cvdX = localStorage.getItem("mlm-flow-cvdx") !== "0", xsecs = [], xfeeds = [], xLive = {}, xGen = 0;
  var OTHER = MARKET === "futures" ? "spot" : "futures";
  function xTrade(id, q, buy) {
    if (!(q > 0)) return;
    var t = Math.floor(Date.now() / 1000), r = xsecs[xsecs.length - 1];
    if (!r || r.t !== t) { r = { t: t, bv: 0, sv: 0 }; xsecs.push(r); if (xsecs.length > KEEP_SECS) xsecs.shift(); }
    if (buy) r.bv += q; else r.sv += q; xLive[id] = 1;
  }
  function xFeed(id, urls, sub, read, ping) {
    var f = { retry: 0, stopped: false, ws: null, t: null, ping: null };
    function open() {
      if (f.stopped) return;
      var ws; try { ws = new WebSocket(urls[f.retry % urls.length]); } catch (e) { again(); return; }
      f.ws = ws;
      ws.onopen = function () { if (f.ws !== ws) return; if (sub) ws.send(JSON.stringify(sub)); if (ping) { clearInterval(f.ping); f.ping = setInterval(function () { try { ws.send(ping); } catch (e) {} }, 20000); } };
      ws.onmessage = function (e) { if (f.ws !== ws) return; var m; try { m = JSON.parse(e.data); } catch (_) { return; } read(m); f.retry = 0; };
      ws.onclose = function () { if (f.ws !== ws) return; f.ws = null; clearInterval(f.ping); delete xLive[id]; again(); };
      ws.onerror = function () {};
    }
    function again() { if (f.stopped) return; f.t = setTimeout(open, Math.min(30000, 1000 * Math.pow(2, f.retry++))); }
    f.stop = function () { f.stopped = true; clearTimeout(f.t); clearInterval(f.ping); var ws = f.ws; f.ws = null; if (ws) try { ws.close(); } catch (e) {} };
    open(); return f;
  }
  function xStart() {
    xStop(); xsecs = []; xLive = {}; var gen = ++xGen, sym = (base + "USDT").toLowerCase();
    function okx(inst, ct) {
      xfeeds.push(xFeed("okx", ["wss://ws.okx.com:8443/ws/v5/public"], { op: "subscribe", args: [{ channel: "trades", instId: inst }] }, function (m) {
        if (m.arg && m.arg.channel === "trades" && Array.isArray(m.data)) m.data.forEach(function (x) { xTrade("okx", +x.sz * ct, x.side === "buy"); });
      }, "ping"));
    }
    if (OTHER === "spot") {
      xfeeds.push(xFeed("binance", ["wss://stream.binance.com:9443/ws/" + sym + "@aggTrade", "wss://data-stream.binance.vision/ws/" + sym + "@aggTrade"], null, function (m) { if (m.e === "aggTrade") xTrade("binance", +m.q, !m.m); }));
      okx(base + "-USDT", 1);
      // Coinbase Exchange "matches": side is the maker's, so a sell maker means the buyer took it.
      xfeeds.push(xFeed("coinbase", ["wss://ws-feed.exchange.coinbase.com"], { type: "subscribe", product_ids: [base + "-USD"], channels: ["matches"] }, function (m) { if (m.type === "match") xTrade("coinbase", +m.size, m.side === "sell"); }));
    } else {
      xfeeds.push(xFeed("binance", ["wss://fstream.binance.com/ws/" + sym + "@aggTrade"], null, function (m) { if (m.e === "aggTrade") xTrade("binance", +m.q, !m.m); }));
      fetch("https://www.okx.com/api/v5/public/instruments?instType=SWAP&instId=" + base + "-USDT-SWAP", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
        var v = b && b.data && b.data[0] && Number(b.data[0].ctVal); if (v > 0 && gen === xGen && cvdX) okx(base + "-USDT-SWAP", v);
      }).catch(function () {});
      xfeeds.push(xFeed("bybit", ["wss://stream.bybit.com/v5/public/linear"], { op: "subscribe", args: ["publicTrade." + base + "USDT"] }, function (m) {
        if (m.topic && m.topic.indexOf("publicTrade.") === 0) (m.data || []).forEach(function (x) { xTrade("bybit", +x.v, x.S === "Buy"); });
      }, JSON.stringify({ op: "ping" })));
    }
    // The other market's minutes before the page opened (Binance candles carry the taker-buy volume).
    var lim = "&interval=1m&limit=" + (BACK_MIN + 1), urls = OTHER === "spot" ? ["https://api.binance.com/api/v3/klines?symbol=", "https://data-api.binance.vision/api/v3/klines?symbol="].map(function (u) { return u + base + "USDT" + lim; }) : [BF + "/fapi/v1/klines?symbol=" + base + "USDT" + lim];
    var bn = getJson(urls).then(function (res) { return res && res.data ? backParse("binance", res.data) : []; }).catch(function () { return []; });
    (OTHER === "futures" ? bn.then(function (bars) {
      if (bars.length) return bars;
      return Promise.all([getJson(["https://api.bybit.com/v5/market/kline?category=linear&symbol=" + base + "USDT&interval=1&limit=" + (BACK_MIN + 1)]), bitgetShare()]).then(function (x) {
        return x[0] && x[0].data ? applyShare(backParse("bybit", x[0].data), x[1]).filter(function (b) { return b.b != null; }) : [];
      });
    }) : bn).then(function (bars) {
      if (gen !== xGen || !bars.length) return;
      var recs = bars.map(function (b) { var bv = Math.min(Math.max(0, b.b || 0), b.v); return { t: b.t, bv: bv, sv: b.v - bv, back: true }; });
      xsecs = recs.concat(xsecs.filter(function (r) { return !r.back; })); xBack = recs.length; dirty = true;
    });
  }
  var xBack = 0;
  function xStop() { xGen++; xfeeds.forEach(function (f) { f.stop(); }); xfeeds = []; }
  // Spot and perpetual CVD on the panel's bars, plus each side's net share of its volume over the bars shown.
  function xSeries() {
    var sel = selected(), m = new Map(), key;
    function at(t) { key = Math.floor(t / cvdInt); var b = m.get(key); if (!b) { b = { k: key, a: 0, av: 0, x: 0, xv: 0, p: 0 }; m.set(key, b); } return b; }
    var primary = series().primary;
    secs.forEach(function (rec) { var b = at(rec.t); sel.forEach(function (id) { var r = rec.v[id]; if (r) { b.a += r.bv - r.sv; b.av += r.bv + r.sv; } }); if (primary && rec.v[primary]) b.p = rec.v[primary].p; });
    xsecs.forEach(function (r) { var b = at(r.t); b.x += r.bv - r.sv; b.xv += r.bv + r.sv; });
    var keys = Array.from(m.keys()).sort(function (a, b) { return a - b; }), ca = 0, cx = 0, lastP = 0, out = [];
    keys.forEach(function (k) { var b = m.get(k); ca += b.a; cx += b.x; if (b.p) lastP = b.p; out.push({ a: ca, x: cx, p: lastP, na: b.a, va: b.av, nx: b.x, vx: b.xv }); });
    out = out.filter(function (b) { return b.p > 0; }).slice(-120);
    var w = { na: 0, va: 0, nx: 0, vx: 0 }; out.forEach(function (b) { w.na += b.na; w.va += b.va; w.nx += b.nx; w.vx += b.vx; });
    // "spot" and "perp" whichever is the page's own market.
    var own = MARKET === "futures" ? "perp" : "spot", oth = own === "spot" ? "perp" : "spot", r = { bars: out };
    r[own] = { cvd: "a", net: w.na, vol: w.va }; r[oth] = { cvd: "x", net: w.nx, vol: w.vx };
    return r;
  }

  // ─── History before the page opened ──────────────────────────────────────
  // The order book has no history on any exchange, so the heatmap still fills while the page is open; the price, the
  // CVD and the volume do (user 2026-12-16): each venue's last 60 one-minute candles are put in front of the live data.
  // The buy/sell split: only Binance candles carry the taker-buy volume (OKX's taker statistics refuse browser
  // requests); OKX, Coinbase and Bybit minutes add price and volume but nothing to the CVD. Minutes are only those
  // closed before the page opened.
  var BACK_MIN = 60, back = { gen: 0, bars: {}, n: 0 };
  function backUrls(id) {
    var lim = "&limit=" + (BACK_MIN + 1);
    if (MARKET === "futures") return {
      binance: { c: [BF + "/fapi/v1/klines?symbol=" + base + "USDT&interval=1m" + lim] },
      okx: { c: ["https://www.okx.com/api/v5/market/candles?instId=" + base + "-USDT-SWAP&bar=1m" + lim] },
      bybit: { c: ["https://api.bybit.com/v5/market/kline?category=linear&symbol=" + base + "USDT&interval=1" + lim] } }[id];
    return {
      binance: { c: ["https://api.binance.com/api/v3/klines?symbol=", "https://data-api.binance.vision/api/v3/klines?symbol="].map(function (u) { return u + base + "USDT&interval=1m" + lim; }) },
      okx: { c: ["https://www.okx.com/api/v5/market/candles?instId=" + base + "-USDT&bar=1m" + lim] },
      coinbase: { c: ["https://api.exchange.coinbase.com/products/" + base + "-USD/candles?granularity=60"] } }[id];
  }
  // One minute: { t (s, open), o, h, l, c, v (base), b (taker-buy base or null) }.
  function backParse(id, d) {
    var rows = [];
    function put(t, o, h, l, c, v, b) { if (t > 0 && h > 0 && l > 0 && c > 0 && v >= 0) rows.push({ t: t, o: o, h: h, l: l, c: c, v: v, b: b }); }
    if (id === "binance" && Array.isArray(d)) d.forEach(function (r) { put(Math.floor(+r[0] / 1000), +r[1], +r[2], +r[3], +r[4], +r[5], +r[9]); });
    else if (id === "okx" && d && Array.isArray(d.data)) d.data.forEach(function (r) { put(Math.floor(+r[0] / 1000), +r[1], +r[2], +r[3], +r[4], MARKET === "futures" ? +r[6] : +r[5], null); });
    else if (id === "bybit" && d && d.result && Array.isArray(d.result.list)) d.result.list.forEach(function (r) { put(Math.floor(+r[0] / 1000), +r[1], +r[2], +r[3], +r[4], +r[5], null); });
    else if (id === "coinbase" && Array.isArray(d)) d.forEach(function (r) { put(+r[0], +r[3], +r[2], +r[1], +r[4], +r[5], null); });
    var cut = Math.floor(started / 1000);
    return rows.filter(function (r) { return r.t + 60 <= cut; }).sort(function (a, b) { return a.t - b.t; }).slice(-BACK_MIN);
  }
  // Perpetuals: Binance futures is unreachable on some networks, so the OKX and Bybit minutes get the buy/sell split
  // of Bitget's 5-minute perpetual taker statistics (which, unlike OKX's, allow browser requests): an estimate, said
  // so in the note. { bucket start (s): buy share }.
  function bitgetShare() {
    return fetch("https://api.bitget.com/api/v2/mix/market/taker-buy-sell?symbol=" + base + "USDT&period=5m", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var sh = {}; if (d && Array.isArray(d.data)) d.data.forEach(function (x) { var b = +x.buyVolume, v = b + +x.sellVolume; if (v > 0) sh[Math.floor(+x.ts / 1000)] = b / v; }); return sh;
    }).catch(function () { return {}; });
  }
  function applyShare(bars, sh) { bars.forEach(function (b) { var x = sh[Math.floor(b.t / 300) * 300]; if (b.b == null && x != null) { b.b = b.v * x; b.est = true; } }); return bars; }
  function backfill() {
    var gen = ++back.gen, share = MARKET === "futures" ? bitgetShare() : null; back.bars = {}; back.n = 0;
    ORDER.forEach(function (id) {
      var u = backUrls(id); if (!u) return;
      getJson(u.c).then(function (res) {
        if (gen !== back.gen || !res || !res.data) return;
        var bars = backParse(id, res.data); if (!bars.length) return;
        (share && id !== "binance" ? share : Promise.resolve(null)).then(function (sh) { if (gen === back.gen) backPut(id, sh ? applyShare(bars, sh) : bars); });
      });
    });
  }
  function backPut(id, bars) {
    back.bars[id] = bars; back.n = Math.max(back.n, bars.length);
    // CVD and the buy/sell shares: one record per minute, in front of the live seconds.
    var recs = new Map(); secs.forEach(function (r) { if (r.back) recs.set(r.t, r); });
    bars.forEach(function (b) {
      var r = recs.get(b.t); if (!r) { r = { t: b.t, v: {}, back: true }; recs.set(b.t, r); }
      var bv = b.b != null && b.b >= 0 ? Math.min(b.b, b.v) : 0, sv = b.b != null && b.b >= 0 ? b.v - bv : 0;
      r.v[id] = { bv: bv, sv: sv, p: b.c };
    });
    var live = secs.filter(function (r) { return !r.back; });
    secs = Array.from(recs.values()).sort(function (a, b) { return a.t - b.t; }).concat(live);
    // Volume profile: each minute's volume spread evenly between its low and high (an approximation).
    var vp = profile[id] || (profile[id] = { fine: niceStep(bars[bars.length - 1].c * 0.00001), m: new Map() }), f = vp.fine;
    bars.forEach(function (b) {
      var k0 = Math.round(b.l / f), k1 = Math.round(b.h / f), n = k1 - k0 + 1, stepK = Math.max(1, Math.ceil(n / 400)), parts = Math.ceil(n / stepK);
      for (var k = k0; k <= k1; k += stepK) { var key = k * f; vp.m.set(key, (vp.m.get(key) || 0) + b.v / parts); }
    });
    fpBack(id, bars, f);
    dirty = true;
  }
  // The price line before the page opened: the closes of the first shown venue that has minutes.
  function backLine() {
    var sel = selected();
    for (var i = 0; i < sel.length; i++) { var bars = back.bars[sel[i]]; if (bars && bars.length) return bars.map(function (b) { return { t: (b.t + 60) * 1000, l: b.c }; }); }
    return [];
  }
  function backEst() { return selected().filter(function (id) { var bars = back.bars[id]; return bars && bars.some(function (b) { return b.est; }); }).map(function (id) { return NAME[id]; }); }
  function backNoSplit() { return selected().filter(function (id) { var bars = back.bars[id]; return bars && bars.length && !bars.some(function (b) { return b.b != null; }); }).map(function (id) { return NAME[id]; }); }

  // ─── Pointer crosshair ───────────────────────────────────────────────────
  // On the liquidity heatmap and the liquidation map (user 2026-12-16): a dashed line from the pointer to the price
  // axis, and the price under the pointer in a box on the axis. Redraws are folded into one per frame.
  var hover = {};
  function trackHover(c, redraw) {
    var queued = false;
    function again() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; redraw(); }); }
    c.addEventListener("mousemove", function (e) { var r = c.getBoundingClientRect(); hover[c.id] = { x: e.clientX - r.left, y: e.clientY - r.top }; again(); });
    c.addEventListener("mouseleave", function () { hover[c.id] = null; again(); });
  }
  function drawCross(g, id, axX, axW, H, priceAt, d) {
    var h = hover[id]; if (!h || h.y < 2 || h.y > H - 2 || h.x > axX + axW) return;
    var y = Math.round(h.y) + 0.5, x0 = Math.min(h.x, axX);
    g.save(); g.strokeStyle = cssVar("--fg"); g.globalAlpha = 0.75; g.lineWidth = 1; g.setLineDash([4, 3]);
    g.beginPath(); g.moveTo(x0, y); g.lineTo(axX, y); g.stroke(); g.restore();
    g.fillStyle = cssVar("--muted"); g.fillRect(axX, h.y - 8, axW, 16);
    g.fillStyle = cssVar("--bg"); g.font = "bold 11px ui-monospace, Menlo, monospace"; g.textAlign = "left"; g.textBaseline = "middle";
    g.fillText(fmtPrice(priceAt(h.y), d), axX + 4, h.y);
  }

  // ─── Liquidation map (estimate) ──────────────────────────────────────────
  // Where open positions would be liquidated (user 2026-12-16), estimated the way the usual liquidation heatmaps are:
  // no exchange publishes positions. A rise in open interest over a bar is new positions, as many long as short,
  // opened at the bar's average price and spread over an assumed leverage mix; each part's liquidation price is
  // entry × (1 ∓ 1/leverage ± maintenance margin). A level lives until a later bar trades through it (it is then
  // liquidated); a fall in open interest shrinks every open level in proportion (positions closed). Sources: Bybit's
  // and Gate's open-interest history, plus Binance's where it is reachable (OKX's refuses browser requests; Bitget gives
  // only the current value).
  var LM_LEV = [[5, 0.1], [10, 0.3], [25, 0.3], [50, 0.2], [100, 0.1]], LM_MM = 0.005;
  var LM_RANGE = { 1: { sec: 300, by: "5min", bk: "5", bn: "5m" }, 7: { sec: 1800, by: "30min", bk: "30", bn: "30m" }, 30: { sec: 3600, by: "1h", bk: "60", bn: "1h" } }; // bn: Binance and Gate
  // Zoom (user 2026-12-16): the share of the price range shown, around the price; the grid is rebuilt for it.
  var LM_ZOOM = [1, 0.7, 0.5, 0.35, 0.25, 0.15];
  var lm = { days: 7, gen: 0, res: null, at: 0, busy: false, src: [], zoom: 1 };
  try { var lmz = +localStorage.getItem("mlm-flow-lmapz"); if (LM_ZOOM.indexOf(lmz) >= 0) lm.zoom = lmz; } catch (e) {}
  try { var lmd = +localStorage.getItem("mlm-flow-lmap"); if (LM_RANGE[lmd]) lm.days = lmd; } catch (e) {}
  function lmJson(u) { return fetch(u, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  // Bars with the open interest at their start and its change over them: [{ t (ms), h, l, c, oi, d }], oldest first.
  function lmJoin(k, oi) {
    var m = new Map(); oi.forEach(function (x) { if (x[1] > 0) m.set(x[0], x[1]); });
    k = k.filter(function (r) { return r[1] > 0 && r[2] > 0 && r[3] > 0; }).sort(function (a, b) { return a[0] - b[0]; });
    var st = k.length > 1 ? k[1][0] - k[0][0] : 0, out = [];
    k.forEach(function (r) { var a = m.get(r[0]), b = m.get(r[0] + st); if (a > 0) out.push({ t: r[0], h: r[1], l: r[2], c: r[3], oi: a, d: b > 0 ? b - a : 0 }); });
    return out.length > 10 ? out : null;
  }
  function lmBybit(R, n) {
    var sym = base + "USDT", oi = [];
    function page(cur, left) {
      return lmJson("https://api.bybit.com/v5/market/open-interest?category=linear&symbol=" + sym + "&intervalTime=" + R.by + "&limit=200" + (cur ? "&cursor=" + encodeURIComponent(cur) : "")).then(function (d) {
        var r = d && d.result; if (!r || !Array.isArray(r.list)) return;
        r.list.forEach(function (x) { oi.push([+x.timestamp, +x.openInterest]); });
        if (left > 1 && r.nextPageCursor && r.list.length) return page(r.nextPageCursor, left - 1);
      });
    }
    return Promise.all([page("", Math.ceil((n + 1) / 200)), lmJson("https://api.bybit.com/v5/market/kline?category=linear&symbol=" + sym + "&interval=" + R.bk + "&limit=" + Math.min(1000, n))]).then(function (x) {
      var k = x[1] && x[1].result && x[1].result.list; if (!Array.isArray(k)) return null;
      return lmJoin(k.map(function (r) { return [+r[0], +r[2], +r[3], +r[4]]; }), oi);
    });
  }
  function lmBinance(R, n) {
    var sym = base + "USDT", from = Date.now() - n * R.sec * 1000 + 60000, oi = [];
    function page(st, left) {
      return lmJson(BF + "/futures/data/openInterestHist?symbol=" + sym + "&period=" + R.bn + "&limit=500&startTime=" + st).then(function (d) {
        if (!Array.isArray(d) || !d.length) return;
        d.forEach(function (x) { oi.push([+x.timestamp, +x.sumOpenInterest]); });
        if (left > 1 && d.length === 500) return page(+d[d.length - 1].timestamp + 1, left - 1);
      });
    }
    return Promise.all([page(from, Math.ceil(n / 500) + 1), lmJson(BF + "/fapi/v1/klines?symbol=" + sym + "&interval=" + R.bn + "&limit=" + Math.min(1500, n) + "&startTime=" + from)]).then(function (x) {
      return Array.isArray(x[1]) ? lmJoin(x[1].map(function (r) { return [+r[0], +r[2], +r[3], +r[4]]; }), oi) : null;
    });
  }
  // Gate: open interest in contracts (× the contract's quanto multiplier, in base), times in seconds.
  function lmGate(R, n) {
    var c = base + "_USDT", G = "https://api.gateio.ws/api/v4/futures/usdt/";
    return Promise.all([lmJson(G + "contracts/" + c), lmJson(G + "contract_stats?contract=" + c + "&interval=" + R.bn + "&limit=" + (n + 1)), lmJson(G + "candlesticks?contract=" + c + "&interval=" + R.bn + "&limit=" + n)]).then(function (x) {
      var mult = x[0] && +x[0].quanto_multiplier; if (!(mult > 0) || !Array.isArray(x[1]) || !Array.isArray(x[2])) return null;
      return lmJoin(x[2].map(function (r) { return [+r.t * 1000, +r.h, +r.l, +r.c]; }), x[1].map(function (r) { return [+r.time * 1000, +r.open_interest * mult]; }));
    });
  }
  // The model over a common column grid: levels { p, q, s (1 long, −1 short), b, e (−1 while open), v } and, per
  // venue, the factor by which falls in open interest have shrunk its levels at each column.
  function lmModel(sets, sec) {
    var ms = sec * 1000, t0 = Infinity, t1 = 0;
    sets.forEach(function (bars) { t0 = Math.min(t0, bars[0].t); t1 = Math.max(t1, bars[bars.length - 1].t); });
    var N = Math.round((t1 - t0) / ms) + 1, levels = [], F = [], px = new Array(N).fill(0), lo = Infinity, hi = 0;
    sets.forEach(function (bars, v) {
      var f = 1, open = [], Fv = new Float64Array(N);
      bars.forEach(function (b) {
        var c = Math.round((b.t - t0) / ms); if (c < 0 || c >= N) return;
        if (!px[c]) px[c] = b.c; if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h;
        open = open.filter(function (L) { var hit = L.s > 0 ? b.l <= L.p : b.h >= L.p; if (hit) L.e = c; return !hit; });
        if (b.d > 0) {
          var e = (b.h + b.l + b.c) / 3;
          LM_LEV.forEach(function (x) { [1, -1].forEach(function (s) { var L = { p: e * (1 - s / x[0] + s * LM_MM), q: b.d * x[1] / f, s: s, b: c, e: -1, v: v }; open.push(L); levels.push(L); }); });
        } else if (b.d < 0) f *= Math.max(0, (b.oi + b.d) / b.oi);
        Fv[c] = f;
      });
      for (var j = 0, last = 1; j < N; j++) { if (Fv[j]) last = Fv[j]; else Fv[j] = last; }
      F.push(Fv);
    });
    for (var j = 1; j < N; j++) if (!px[j]) px[j] = px[j - 1];
    return { N: N, t0: t0, sec: sec, levels: levels, F: F, px: px, lo: lo, hi: hi };
  }
  function lmLoad() {
    var R = LM_RANGE[lm.days], n = Math.round(lm.days * 86400 / R.sec), gen = ++lm.gen;
    lm.busy = true; lm.at = Date.now(); drawLmap();
    Promise.all([lmBybit(R, n), lmBinance(R, n), lmGate(R, n)].map(function (p) { return p.catch(function () { return null; }); })).then(function (x) {
      if (gen !== lm.gen) return;
      var sets = [], src = [];
      ["Bybit", "Binance", "Gate"].forEach(function (name, i) { if (x[i]) { sets.push(x[i]); src.push(name); } });
      lm.busy = false; lm.src = src; lm.res = sets.length ? lmModel(sets, R.sec) : null; lm.grid = null; drawLmap();
    });
  }
  function drawLmap() {
    var c = $("fl-lmap"), card = $("c-lmap"); if (!c || !card || document.hidden || !visible("lmap")) return;
    var t = w(), cv = sizeCanvas(c), g = cv.g, note = $("fl-lmap-note"), m = lm.res;
    $("fl-lmap-src").textContent = lm.src.length ? lm.src.join(" · ") : "";
    if (!m) {
      g.fillStyle = cssVar("--muted"); g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(lm.busy ? t.waiting : t.lmNone, cv.w / 2, cv.h / 2);
      note.textContent = lm.busy ? "" : t.lmNone; return;
    }
    rampSet = lightTheme() ? RAMP_L : RAMP;
    var AX = 62, PW = Math.min(90, Math.max(40, cv.w * 0.1)), W = Math.max(50, cv.w - AX - PW - 4), H = Math.max(40, cv.h - 16), N = m.N;
    var cur = m.px[N - 1], span = m.hi - m.lo, pad = Math.max(span * 0.25, cur * 0.03), top = m.hi + pad, bot = Math.max(0, m.lo - pad);
    if (lm.zoom < 1) { var half = Math.max(top - cur, cur - bot) * lm.zoom; top = cur + half; bot = Math.max(0, cur - half); }
    var Rr = Math.max(40, Math.min(260, Math.round(H / 2)));
    // The grid (columns × price rows) is rebuilt only when the data or the row count changes.
    if (!lm.grid || lm.grid.R !== Rr || lm.grid.z !== lm.zoom) {
      var grid = new Float32Array(N * Rr), prof = { l: new Float64Array(Rr), s: new Float64Array(Rr) };
      m.levels.forEach(function (L) {
        var r = Math.floor((top - L.p) / (top - bot) * Rr); if (r < 0 || r >= Rr) return;
        var end = L.e < 0 ? N - 1 : L.e, Fv = m.F[L.v], o = r * N;
        for (var j = L.b; j <= end; j++) grid[o + j] += L.q * Fv[j];
        if (L.e < 0) (L.s > 0 ? prof.l : prof.s)[r] += L.q * Fv[N - 1];
      });
      var nz = []; for (var i = 0; i < grid.length; i += 3) if (grid[i] > 0) nz.push(grid[i]);
      nz.sort(function (a, b) { return a - b; });
      var mx = nz.length ? nz[Math.floor(nz.length * 0.985)] : 1, img = document.createElement("canvas"); img.width = N; img.height = Rr;
      var ig = img.getContext("2d"), id = ig.createImageData(N, Rr);
      for (var k = 0; k < grid.length; k++) { if (!(grid[k] > 0)) continue; var col = ramp(Math.pow(Math.min(1, grid[k] / mx), 0.75)); id.data[k * 4] = col[0]; id.data[k * 4 + 1] = col[1]; id.data[k * 4 + 2] = col[2]; id.data[k * 4 + 3] = col[3]; }
      ig.putImageData(id, 0, 0);
      lm.grid = { R: Rr, img: img, prof: prof, top: top, bot: bot, theme: rampSet, z: lm.zoom };
    }
    var G = lm.grid; top = G.top; bot = G.bot;
    // The live price (the page's last trade, else its book) carries the line to the right edge and sits on the axis.
    var bsL = heat.length ? null : bookState(), live = heat.length ? heat[heat.length - 1].l : bsL ? bsL.mid : 0;
    if (live > 0) cur = live;
    function Y(p) { return (top - p) / (top - bot) * H; }
    g.fillStyle = cssVar("--panel-2"); g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true; g.drawImage(G.img, 0, 0, W, H);
    // Price (clipped to the map when zoomed in).
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.beginPath(); g.strokeStyle = cssVar("--fg"); g.lineWidth = 1.4;
    m.px.forEach(function (p, j) { var x = (j + 0.5) / N * W, y = Y(p); if (j) g.lineTo(x, y); else g.moveTo(x, y); });
    if (live > 0) g.lineTo(W, Y(live)); g.stroke(); g.restore();
    // Profile of what is still open: long liquidations (below the price) and short ones (above).
    var pm = 0, rh = H / G.R; for (var r = 0; r < G.R; r++) pm = Math.max(pm, G.prof.l[r], G.prof.s[r]);
    var best = { l: [0, 0], s: [0, 0] };
    for (r = 0; r < G.R; r++) {
      var pr = top - (r + 0.5) / G.R * (top - bot);
      [["l", cssVar("--down")], ["s", cssVar("--up")]].forEach(function (x) {
        var q = G.prof[x[0]][r]; if (!(q > 0) || !(pm > 0)) return;
        g.fillStyle = x[1]; g.globalAlpha = 0.75; g.fillRect(W + 2, r * rh, Math.max(1, q / pm * (PW - 4)), Math.max(1, rh - 0.5)); g.globalAlpha = 1;
        if (x[0] === "l" && pr < cur && q > best.l[1]) best.l = [pr, q]; if (x[0] === "s" && pr > cur && q > best.s[1]) best.s = [pr, q];
      });
    }
    // Price axis and the current price.
    var ax = W + PW + 4, st = niceStep((top - bot) / Math.max(3, Math.floor(H / 48))), d = decimals(st);
    g.font = "11px Inter, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    var yc = Y(cur);
    for (var p = Math.ceil(bot / st) * st; p <= top; p += st) { var y = Y(p); if (Math.abs(y - yc) < 14 || y < 6 || y > H - 6) continue; g.fillStyle = cssVar("--muted"); g.fillText(fmtPrice(p, d), ax + 4, y); g.fillStyle = cssVar("--line"); g.fillRect(ax, Math.round(y), 3, 1); }
    if (yc >= 0 && yc <= H) { g.fillStyle = cssVar("--fg"); g.fillRect(ax, yc - 8, AX, 16); g.fillStyle = cssVar("--panel"); g.font = "bold 11px Inter, system-ui, sans-serif"; g.fillText(fmtPrice(cur, d), ax + 4, yc); }
    // Time.
    g.textBaseline = "alphabetic"; g.font = "11px Inter, system-ui, sans-serif"; g.fillStyle = cssVar("--muted");
    var span2 = N * m.sec; g.textAlign = "left"; g.fillText(bgDate(m.t0 / 1000, span2), 2, cv.h - 3);
    g.textAlign = "center"; g.fillText(bgDate((m.t0 + N / 2 * m.sec * 1000) / 1000, span2), W / 2, cv.h - 3);
    g.textAlign = "right"; g.fillText(t.lmNow, W, cv.h - 3);
    drawCross(g, "fl-lmap", ax, AX, H, function (y) { return top - y / H * (top - bot); }, d);
    note.textContent = fill(t.lmNote, { src: lm.src.join(" + ") }) +
      (best.s[1] > 0 ? " " + fill(t.lmAbove, { p: fmtPrice(best.s[0], d), q: fmtSize(best.s[1]) + " " + base }) : "") +
      (best.l[1] > 0 ? " " + fill(t.lmBelow, { p: fmtPrice(best.l[0], d), q: fmtSize(best.l[1]) + " " + base }) : "");
  }
  function setupLmap() {
    var seg = $("fl-lmap-d"); if (!seg || MARKET !== "futures") return;
    seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(+x.dataset.d === lm.days)); });
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-d]"); if (!b) return; lm.days = +b.dataset.d;
      try { localStorage.setItem("mlm-flow-lmap", String(lm.days)); } catch (_) {}
      this.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); lm.res = null; lmLoad();
    });
    function zoom(dir) {
      var i = Math.max(0, Math.min(LM_ZOOM.length - 1, LM_ZOOM.indexOf(lm.zoom) + dir)); lm.zoom = LM_ZOOM[i];
      try { localStorage.setItem("mlm-flow-lmapz", String(lm.zoom)); } catch (_) {}
      $("fl-lmap-in").disabled = i === LM_ZOOM.length - 1; $("fl-lmap-out").disabled = i === 0; drawLmap();
    }
    $("fl-lmap-in").addEventListener("click", function () { zoom(1); });
    $("fl-lmap-out").addEventListener("click", function () { zoom(-1); });
    zoom(0);
    lmLoad(); trackHover($("fl-lmap"), drawLmap);
    // New bars every five minutes; redraws on resize and theme changes come from the shared timer.
    setInterval(function () { if (!document.hidden && Date.now() - lm.at > 300000) lmLoad(); }, 30000);
    setInterval(function () { if (lm.grid && lm.grid.theme !== (lightTheme() ? RAMP_L : RAMP)) lm.grid = null; drawLmap(); }, 1000);
  }

  // ─── Liquidity heatmap ───────────────────────────────────────────────────
  // Every second: resting size of the shown venues per price bucket (1 bp of the price, rounded 1-2-5) within ±1%
  // (or as far as the books reach), kept for 60 minutes in memory only. Drawn as an image (one pixel per second and
  // bucket) scaled to the canvas, with the price line, big prints, liquidations and the analysis zones on top.
  var HEAT_KEEP = 3600, heatStep = 0, heatWin = 30, heatRange = 0.05, heatLast = {}, heatRef = 0, heatRefRange = 0;
  function sampleHeat(bs) {
    if (!bs) return;
    if (!heatStep) heatStep = niceStep(bs.mid * 0.0001);
    var R = Math.min(0.01, Math.max.apply(null, bs.venues.map(function (o) { return o.cover; })));
    if (!(R > 0)) return;
    var lo = Math.floor(bs.mid * (1 - R) / heatStep), hi = Math.ceil(bs.mid * (1 + R) / heatStep), a = new Float32Array(hi - lo + 1), now = Date.now(), seen = {};
    bs.venues.forEach(function (o) {
      var va = new Float32Array(a.length);
      function add(q, pr) { pr *= o.k; var i = Math.floor(pr / heatStep) - lo; if (i >= 0 && i < va.length) va[i] += q; }
      o.v.bids.forEach(add); o.v.asks.forEach(add);
      for (var i = 0; i < a.length; i++) a[i] += va[i];
      heatLast[o.v.id] = { t: now, lo: lo, a: va }; seen[o.v.id] = 1;
    });
    // A venue whose book is briefly unusable (resync, reconnect) keeps its last column for up to 15 s, so the map does
    // not flash darker and brighter.
    selected().forEach(function (id) {
      var L = heatLast[id]; if (seen[id] || !L || now - L.t > 15000) return;
      for (var i = 0; i < L.a.length; i++) { var j = i + L.lo - lo; if (j >= 0 && j < a.length) a[j] += L.a[i]; }
    });
    var l = trades.length ? trades[trades.length - 1].p : bs.mid;
    heat.push({ t: Date.now(), b0: lo, a: a, p: bs.mid, l: l });
    if (heat.length > HEAT_KEEP) heat.shift();
    if (!heatW.length || now - heatW[heatW.length - 1].t >= WIDE_EVERY) sampleWide(bs, now, l);
  }
  // Wide range (zoom beyond ±1%): every 10 s, buckets of 0.1% of the price (rounded 1-2-5), as far as the books reach
  // (at most ±35%), kept for 60 minutes. Spot books reach far only where a venue sends its whole book (Coinbase) or a
  // deep snapshot (Binance, 5000 levels); futures books are shallow. `reach` keeps each venue's distance for the note.
  var WIDE_EVERY = 10000, WIDE_KEEP = 360, WIDE_MAX = 0.35, heatW = [], heatStepW = 0, wideLast = {}, reach = {};
  function sampleWide(bs, now, l) {
    if (!heatStepW) heatStepW = niceStep(bs.mid * 0.001);
    var R = Math.min(WIDE_MAX, Math.max.apply(null, bs.venues.map(function (o) { return o.cover; })));
    if (!(R > 0)) return;
    var lo = Math.floor(bs.mid * (1 - R) / heatStepW), hi = Math.ceil(bs.mid * (1 + R) / heatStepW), a = new Float32Array(hi - lo + 1), seen = {};
    reach = {};
    bs.venues.forEach(function (o) {
      var va = new Float32Array(a.length);
      function add(q, pr) { pr *= o.k; var i = Math.floor(pr / heatStepW) - lo; if (i >= 0 && i < va.length) va[i] += q; }
      o.v.bids.forEach(add); o.v.asks.forEach(add);
      for (var i = 0; i < a.length; i++) a[i] += va[i];
      wideLast[o.v.id] = { t: now, lo: lo, a: va }; seen[o.v.id] = 1; reach[o.v.id] = Math.max(0, o.cover);
    });
    // A venue briefly without a usable book keeps its last column for up to 25 s (as on the fine map).
    selected().forEach(function (id) {
      var L = wideLast[id]; if (seen[id] || !L || now - L.t > 25000) return;
      for (var i = 0; i < L.a.length; i++) { var j = i + L.lo - lo; if (j >= 0 && j < a.length) a[j] += L.a[i]; }
    });
    heatW.push({ t: now, b0: lo, a: a, p: bs.mid, l: l });
    if (heatW.length > WIDE_KEEP) heatW.shift();
  }
  // ─── Volume profile strip on the heatmap ─────────────────────────────────
  // At the map's right edge, on its price axis. Up to ±1%: the session's traded volume (the profile panel's data). On the
  // wide range: the last 7/30/90 days from the site's 1-hour candles (Binance spot, data.marketlevelmap.com), each hour's
  // volume spread evenly between its low and high in buckets of the wide layer's step: an approximation.
  var vpDays = 30, hist = { pair: "", state: "", rows: [] }, histVp = { key: "", m: null, max: 0 };
  try { var vd0 = +localStorage.getItem("mlm-flow-vpdays"); if ([7, 30, 90].indexOf(vd0) > -1) vpDays = vd0; } catch (e) {}
  var CANDLES = "https://data.marketlevelmap.com/candles/";
  function loadHist() {
    var pair = base + "USDT";
    if (!base || (hist.pair === pair && hist.state)) return;
    hist = { pair: pair, state: "loading", rows: [] };
    function get(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
    get(CANDLES + "index.json").then(function (idx) {
      var tf = idx && idx.pairs && idx.pairs[pair] && idx.pairs[pair]["1h"];
      if (!tf) { hist.state = "none"; return; }
      // The current month's file and the archives of the last three months (enough for 90 days).
      var d = new Date(), months = [];
      for (var i = 1; i <= 3; i++) { var m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)); months.push(m.toISOString().slice(0, 7)); }
      var urls = [CANDLES + encodeURIComponent(pair) + "/1h/latest.json"].concat(months.filter(function (m) { return (tf.archives || []).indexOf(m) > -1 && m !== String(tf.latest); }).map(function (m) { return CANDLES + encodeURIComponent(pair) + "/1h/" + m + ".json"; }));
      return Promise.all(urls.map(get)).then(function (files) {
        var rows = [];
        files.forEach(function (f) { ((f && f.candles) || []).forEach(function (r) { if (Array.isArray(r) && Number(r[2]) > 0 && Number(r[3]) > 0 && Number(r[5]) > 0) rows.push([Number(r[0]), Number(r[2]), Number(r[3]), Number(r[5]), Number(r[1]), Number(r[4])]); }); });
        rows.sort(function (a, b) { return a[0] - b[0]; });
        hist.rows = rows; hist.state = rows.length ? "ok" : "none"; histVp.key = ""; dirty = true;
      });
    }).catch(function () { hist.state = "none"; });
  }
  function histProfile(st) {
    var key = hist.pair + vpDays + ":" + st + ":" + hist.rows.length;
    if (histVp.key === key) return histVp;
    var from = Date.now() / 1000 - vpDays * 86400, m = new Map(), max = 0;
    hist.rows.forEach(function (r) {
      if (r[0] < from) return;
      var lo = r[2], hi = r[1], b0 = Math.floor(lo / st), b1 = Math.floor(hi / st);
      if (b1 === b0 || hi <= lo) { m.set(b0, (m.get(b0) || 0) + r[3]); return; }
      for (var b = b0; b <= b1; b++) { var part = (Math.min(hi, (b + 1) * st) - Math.max(lo, b * st)) / (hi - lo); if (part > 0) m.set(b, (m.get(b) || 0) + r[3] * part); }
    });
    m.forEach(function (v) { if (v > max) max = v; });
    histVp = { key: key, m: m, max: max };
    return histVp;
  }
  // The session's traded volume of the shown venues per bucket of `st` (venue prices scaled like the book).
  function sessionProfile(st) {
    var m = new Map(), max = 0;
    selected().forEach(function (id) { var vp = profile[id], k = venueK[id] || 1; if (vp) vp.m.forEach(function (q, p) { var b = Math.floor(p * k / st); m.set(b, (m.get(b) || 0) + q); }); });
    m.forEach(function (v) { if (v > max) max = v; });
    return { m: m, max: max };
  }
  // "Coinbase ±35% · Binance ±4.2% · OKX ±0.3%": how far each shown venue's book reached at the last wide sample.
  function reachText() {
    return selected().filter(function (id) { return reach[id] != null; }).sort(function (a, b) { return reach[b] - reach[a]; })
      .map(function (id) { var r = Math.min(WIDE_MAX, reach[id]); return NAME[id] + " ±" + pctText(r, r < 0.01 ? 2 : 1) + (r >= WIDE_MAX ? "+" : ""); }).join(" · ");
  }
  var RAMP = [[0, 0, 0, 0], [20, 70, 110, 120], [30, 150, 160, 200], [90, 210, 170, 235], [245, 210, 100, 250], [255, 250, 230, 255]];
  // On the light theme a dark ramp (light teal to navy) reads better than the glow.
  var RAMP_L = [[0, 0, 0, 0], [170, 215, 210, 110], [70, 175, 165, 190], [25, 115, 125, 230], [30, 55, 95, 250], [12, 22, 45, 255]];
  function lightTheme() { var m = /#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(cssVar("--bg")); return m ? parseInt(m[1], 16) + parseInt(m[2], 16) + parseInt(m[3], 16) > 384 : false; }
  var rampSet = RAMP;
  function ramp(x) {
    var RAMP = rampSet, f = Math.max(0, Math.min(1, x)) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(f)), r = f - i, A = RAMP[i], B = RAMP[i + 1];
    return [A[0] + (B[0] - A[0]) * r, A[1] + (B[1] - A[1]) * r, A[2] + (B[2] - A[2]) * r, A[3] + (B[3] - A[3]) * r];
  }
  var heatImg = document.createElement("canvas"), showZones = true, showBg = false;
  try { showBg = localStorage.getItem("mlm-flow-heatbg") === "1"; } catch (e) {}
  // Analysis chart behind the map (user 2026-12-15: faint, with its own time axis, on the map's price axis). With one
  // zone timeframe chosen ("Zone timeframe"), the candles of that timeframe (the site's candle files): 1H over 7 days,
  // 4H over 30, 1D over 180, 1W over 3 years, about 160-180 bars. With "All": the last 7/30/90 days of the strip's
  // choice, 1H / 4H / 12H bars built from the 1-hour candles. The time axis is not the map's: dates along the top edge.
  var zoneTf = "all", TF_SEC = { "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800 }, TF_SPAN = { "1h": 7, "4h": 30, "1d": 180, "1w": 1095 };
  var bgBars = { key: "", per: 0, bars: [] }, bgTf = { key: "", state: "", bars: [] };
  function bgCandles() {
    var per = vpDays <= 7 ? 3600 : vpDays <= 30 ? 14400 : 43200, key = hist.pair + ":" + per + ":" + hist.rows.length;
    if (bgBars.key === key) return bgBars;
    var bars = [], cur = null;
    hist.rows.forEach(function (r) {
      if (!(r[4] > 0) || !(r[5] > 0)) return;
      var b = Math.floor(r[0] / per) * per;
      if (!cur || cur.t !== b) { cur = { t: b, o: r[4], h: r[1], l: r[2], c: r[5] }; bars.push(cur); }
      else { cur.h = Math.max(cur.h, r[1]); cur.l = Math.min(cur.l, r[2]); cur.c = r[5]; }
    });
    bgBars = { key: key, per: per, bars: bars };
    return bgBars;
  }
  // The candle file of one timeframe: the current file and the last three archives (months for 1H/4H, years for 1D/1W).
  function loadBgTf(tf) {
    var pair = base + "USDT", key = pair + ":" + tf;
    if (!base || bgTf.key === key) return;
    bgTf = { key: key, state: "loading", bars: [] };
    function get(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
    get(CANDLES + "index.json").then(function (idx) {
      var e = idx && idx.pairs && idx.pairs[pair] && idx.pairs[pair][tf];
      if (!e) { if (bgTf.key === key) bgTf.state = "none"; return; }
      var arch = (e.archives || []).filter(function (m) { return m !== String(e.latest); }).slice(-3);
      var urls = [CANDLES + encodeURIComponent(pair) + "/" + tf + "/latest.json"].concat(arch.map(function (m) { return CANDLES + encodeURIComponent(pair) + "/" + tf + "/" + m + ".json"; }));
      return Promise.all(urls.map(get)).then(function (files) {
        if (bgTf.key !== key) return;
        var m = new Map();
        files.forEach(function (f) { ((f && f.candles) || []).forEach(function (r) { if (Array.isArray(r) && Number(r[1]) > 0 && Number(r[4]) > 0) m.set(Number(r[0]), { t: Number(r[0]), o: Number(r[1]), h: Number(r[2]), l: Number(r[3]), c: Number(r[4]) }); }); });
        bgTf.bars = Array.from(m.values()).sort(function (x, y) { return x.t - y.t; }); bgTf.state = bgTf.bars.length ? "ok" : "none"; dirty = true;
      });
    }).catch(function () { if (bgTf.key === key) bgTf.state = "none"; });
  }
  // What is drawn behind: { per, span (s), bars, tf } or null while loading / without candles.
  function bgSource() {
    if (zoneTf === "all" || !TF_SEC[zoneTf]) { if (hist.state !== "ok") return null; var cs = bgCandles(); return { per: cs.per, span: vpDays * 86400, bars: cs.bars, tf: cs.per === 3600 ? "1H" : cs.per === 14400 ? "4H" : "12H" }; }
    loadBgTf(zoneTf);
    return bgTf.state === "ok" ? { per: TF_SEC[zoneTf], span: TF_SPAN[zoneTf] * 86400, bars: bgTf.bars, tf: zoneTf.toUpperCase() } : null;
  }
  function bgDate(sec, span) { return new Date(sec * 1000).toLocaleDateString(lang() === "tr" ? "tr-TR" : "en-GB", span > 400 * 86400 ? { month: "short", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" }); }
  function drawBg(g, W, H, Y, top, bot, now, src) {
    var span = src.span, end = now / 1000, per = src.per;
    var bw = Math.max(1, W * per / span * 0.7), up = cssVar("--up"), down = cssVar("--down");
    g.globalAlpha = 0.5;
    src.bars.forEach(function (b) {
      if (b.t + per < end - span || b.h < bot || b.l > top) return;
      var xc = W * (1 - (end - (b.t + per / 2)) / span); if (xc < 0 || xc > W) return;
      var col = b.c >= b.o ? up : down; g.fillStyle = col;
      g.fillRect(Math.round(xc) - 0.5, Y(b.h), 1, Math.max(1, Y(b.l) - Y(b.h)));
      var y1 = Y(Math.max(b.o, b.c)), y2 = Y(Math.min(b.o, b.c)); g.fillRect(xc - bw / 2, y1, bw, Math.max(1, y2 - y1));
    });
    g.globalAlpha = 0.75; g.fillStyle = cssVar("--muted"); g.font = "10px Inter, system-ui, sans-serif"; g.textBaseline = "top";
    [0.25, 0.5, 0.75].forEach(function (k) {
      var x = W * k; g.fillRect(x, 0, 1, 5); g.textAlign = "center"; g.fillText(bgDate(end - span * (1 - k), span), x, 6);
    });
    g.globalAlpha = 1; g.textBaseline = "alphabetic";
  }
  try { showZones = localStorage.getItem("mlm-flow-heatzones") !== "0"; } catch (e) {}
  function drawHeat() {
    var c = $("fl-heat"); if (!c || document.hidden || !visible("heat")) return;
    var cv = sizeCanvas(c), g = cv.g, t = w(), now = Date.now(), win = heatWin * 60000;
    // A young session fills the width: the window is the session's age (at least 30 s) up to the chosen one.
    var bline = backLine(), first = bline.length ? bline[0].t : heat.length ? heat[0].t : 0;
    if (first) win = Math.min(win, Math.max(30000, now - first));
    // Beyond ±1% the wide layer is drawn (coarser in price and time); the price line always comes from the 1 s samples.
    var wide = heatRange > 0.01, src = wide ? heatW : heat, st = wide ? heatStepW : heatStep;
    var cols = src.filter(function (x) { return x.t >= now - win; }), line = heat.filter(function (x) { return x.t >= now - win; });
    // The volume profile has its own column between the map and the price axis, so it never covers the newest columns.
    var axisW = 64, SW = Math.round(Math.max(48, Math.min(110, cv.w * 0.09))), W = cv.w - axisW - SW, AX = W + SW, H = cv.h - 16;
    g.fillStyle = cssVar("--bg"); g.fillRect(0, 0, W, H);
    $("fl-heat-zoom").textContent = fill(t.heatZoom, { r: pctText(heatRange, heatRange < 0.01 ? 1 : 0) }) +
      (wide && heatStepW ? " (" + fill(t.heatWide, { s: fmtPrice(heatStepW, decimals(heatStepW)) }) + ")" : "");
    var rt = $("fl-heat-reach"); if (rt) { var rx = reachText(); rt.hidden = !wide || !rx; rt.textContent = rx ? fill(t.heatReach, { v: rx }) + ". " + t.heatWideMarks : ""; }
    if (wide || (showBg && zoneTf === "all")) loadHist();
    var bgs = showBg ? bgSource() : null;
    var vn = $("fl-heat-vpnote"), vc = $("fl-heat-vpd");
    if (vc) vc.hidden = !wide && !(showBg && zoneTf === "all");
    if (vn) vn.textContent = (!wide ? t.vpSess : hist.state === "ok" ? fill(t.vpHist, { d: vpDays }) : hist.state === "none" ? t.vpNone : t.vpLoad) +
      (bgs ? " " + fill(t.bgNote, { c: bgs.tf, from: bgDate(now / 1000 - bgs.span, bgs.span) }) : "");
    // The history note (see "History before the page opened") and the session profile's subtitle.
    var hn = $("fl-heat-note"), ns = backNoSplit();
    var es = backEst();
    if (hn) hn.textContent = fill(t.heatNote, { liq: MARKET === "futures" ? t.heatLiq : "" }) + (back.n ? fill(t.backNote, { m: back.n, x: (ns.length ? fill(t.backNoSplit, { v: ns.join(", ") }) : "") + (es.length ? fill(t.backEst, { v: es.join(", ") }) : "") }) : "");
    var vs = document.querySelector('#c-vp [data-fl="vpSub"]'); if (vs) vs.textContent = back.n ? fill(t.vpSubBack, { m: back.n }) : t.vpSub;
    if (cols.length < 2 || !st) { g.fillStyle = cssVar("--muted"); g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, W / 2, H / 2); return; }
    var center = cols[cols.length - 1].p, top = center * (1 + heatRange), bot = center * (1 - heatRange);
    var r0 = Math.floor(bot / st), r1 = Math.ceil(top / st), rows = r1 - r0 + 1;
    // Scale: the 98th percentile of the visible non-empty cells is full brightness (square-root curve).
    var vals = [];
    cols.forEach(function (col, ci) { if (ci % 3) return; for (var r = r0; r <= r1; r += 2) { var v = col.a[r - col.b0]; if (v > 0) vals.push(v); } });
    vals.sort(function (x, y) { return x - y; });
    // The reference moves slowly toward the current 99th percentile, so the colours do not jump between frames.
    var target = vals.length ? vals[Math.floor(vals.length * 0.99)] : 1;
    heatRef = heatRef > 0 && heatRefRange === heatRange ? heatRef + (target - heatRef) * 0.08 : target; heatRefRange = heatRange;
    var ref = heatRef;
    rampSet = lightTheme() ? RAMP_L : RAMP;
    // On the wide range the orders next to the price outweigh far ones many times over: a softer curve lets far walls show.
    var gam = wide ? 0.6 : 0.9;
    heatImg.width = cols.length; heatImg.height = rows;
    var hg = heatImg.getContext("2d"), img = hg.createImageData(cols.length, rows), d = img.data;
    cols.forEach(function (col, x) {
      for (var r = r0; r <= r1; r++) {
        var v = col.a[r - col.b0]; if (!(v > 0)) continue;
        var px = ramp(Math.pow(v / ref, gam)), o = ((r1 - r) * cols.length + x) * 4;
        d[o] = px[0]; d[o + 1] = px[1]; d[o + 2] = px[2]; d[o + 3] = px[3];
      }
    });
    hg.putImageData(img, 0, 0);
    var x0 = W * (1 - (now - cols[0].t) / win);
    function X(tm) { return W * (1 - (now - tm) / win); }
    function Y(pr) { return (top - pr) / (top - bot) * H; }
    if (bgs) drawBg(g, W, H, Y, top, bot, now, bgs);
    g.imageSmoothingEnabled = false;
    if (showBg) g.globalAlpha = 0.7;
    g.drawImage(heatImg, 0, 0, cols.length, rows, x0, Y((r1 + 1) * st), W - x0, Y(r0 * st) - Y((r1 + 1) * st));
    g.globalAlpha = 1;
    // Zones (one timeframe label per 16 px, drawn last, so nearby bands do not print over each other).
    var labelsDrawn = [];
    // The visitor can turn the bands off (the checkbox in the legend, kept in mlm-flow-heatzones); the order book's
    // zone stripes and the zone flow panel are not affected.
    (showZones ? zones : []).forEach(function (z) {
      if (z.high < bot || z.low > top) return;
      var col2 = z.type === "support" ? cssVar("--up") : cssVar("--down"), y1 = Y(Math.min(z.high, top)), y2 = Y(Math.max(z.low, bot)), conf = z.conf && z.conf.length > 1;
      g.globalAlpha = conf ? 0.14 : 0.08; g.fillStyle = col2; g.fillRect(0, y1, W, y2 - y1); g.globalAlpha = conf ? 0.95 : 0.7; g.strokeStyle = col2; g.setLineDash(conf ? [] : [5, 4]); g.lineWidth = conf ? 1.5 : 1;
      [z.high, z.low].forEach(function (v2) { if (v2 <= top && v2 >= bot) { var yy = Math.round(Y(v2)) + 0.5; g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); } });
      g.setLineDash([]); g.globalAlpha = 1;
      // Timeframe label at the left edge (several timeframes joined with "+" where they overlap).
      var lyTry = Math.max(y1, 0) + 1;
      // Drawn after the bands, the price line and the marks, so a later band or the line does not cover it.
      if (z.tf && y2 - y1 >= 0 && !labelsDrawn.some(function (q) { return Math.abs(q.y - lyTry) < 16; })) labelsDrawn.push({ y: lyTry, lab: tfTag(z), col: col2, conf: conf });
    });
    // Volume profile strip at the right edge (see "Volume profile strip"): a dimmed backing, bars from the right,
    // the busiest bucket (POC) brighter.
    var vpf = wide ? (hist.state === "ok" ? histProfile(st) : null) : sessionProfile(st), pocP = null;
    if (vpf && vpf.max > 0) {
      var vmax = 0, pocB = null;
      vpf.m.forEach(function (v, b) { if ((b + 1) * st >= bot && b * st <= top && v > vmax) { vmax = v; pocB = b; } });
      if (vmax > 0) {
        pocP = (pocB + 0.5) * st;
        g.fillStyle = cssVar("--bg"); g.fillRect(W, 0, SW, H); g.fillStyle = cssVar("--line"); g.fillRect(W, 0, 1, H);
        var acc = cssVar("--accent");
        vpf.m.forEach(function (v, b) {
          if ((b + 1) * st < bot || b * st > top) return;
          var ya = Y((b + 1) * st), yb = Y(b * st), hh = Math.max(1, yb - ya - (yb - ya > 3 ? 1 : 0)), bw = v / vmax * (SW - 6);
          g.globalAlpha = b === pocB ? 0.95 : 0.55; g.fillStyle = acc; g.fillRect(AX - bw, ya, bw, hh);
        });
        g.globalAlpha = 1;
      }
    }
    // Price before the page opened (1-minute closes, dashed), joined to the live line.
    var bl = bline.filter(function (x) { return x.t >= now - win; });
    if (bl.length) { g.beginPath(); g.strokeStyle = cssVar("--fg"); g.lineWidth = 1.2; g.setLineDash([4, 3]); g.globalAlpha = 0.8; bl.forEach(function (x, i) { var xx = X(x.t), yy = Y(x.l); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); }); if (line.length) g.lineTo(X(line[0].t), Y(line[0].l)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    // Price line.
    g.beginPath(); g.strokeStyle = cssVar("--fg"); g.lineWidth = 1.5;
    line.forEach(function (col, i) { var xx = X(col.t), yy = Y(col.l); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); }); g.stroke();
    // Wall marks: absorption ◆ (amber), pulled wall × (text colour).
    // On the wide range (beyond ±1%) the marks, big trades and liquidations are left out: at that scale they pile up on
    // the price line and hide the far walls; they describe what happens next to the price, shown on the near ranges.
    var cz = cssVar("--cz"), fgc = cssVar("--fg");
    if (!wide) wallMarks.forEach(function (m2) {
      if (m2.t <= now - win || m2.p > top || m2.p < bot) return;
      var mx = X(m2.t), my = Y(m2.p);
      if (m2.kind === "abs") { g.beginPath(); g.moveTo(mx, my - 6); g.lineTo(mx + 6, my); g.lineTo(mx, my + 6); g.lineTo(mx - 6, my); g.closePath(); g.fillStyle = cz; g.fill(); g.strokeStyle = cssVar("--bg"); g.lineWidth = 1; g.stroke(); }
      else { g.strokeStyle = fgc; g.lineWidth = 2; g.beginPath(); g.moveTo(mx - 5, my - 5); g.lineTo(mx + 5, my + 5); g.moveTo(mx + 5, my - 5); g.lineTo(mx - 5, my + 5); g.stroke(); }
    });
    // Big prints of the shown venues and, on futures, liquidations.
    var sel = selected(), up = cssVar("--up"), down = cssVar("--down"), maxN = 1;
    var bp = wide ? [] : bigs.filter(function (b) { return b.t > now - win && sel.indexOf(b.v) > -1 && b.p <= top && b.p >= bot; });
    bp.forEach(function (b) { maxN = Math.max(maxN, b.q); });
    bp.forEach(function (b) { g.beginPath(); g.arc(X(b.t), Y(b.p), 2 + 5 * Math.sqrt(b.q / maxN), 0, Math.PI * 2); g.globalAlpha = 0.45; g.fillStyle = b.buy ? up : down; g.fill(); g.globalAlpha = 1; g.strokeStyle = b.buy ? up : down; g.stroke(); });
    if (MARKET === "futures" && !wide) liqs.forEach(function (l) {
      if (l.t <= now - win || sel.indexOf(l.v) < 0 || l.p > top || l.p < bot) return;
      var s2 = 3 + Math.min(8, Math.sqrt(l.p * l.q / 20000)); g.fillStyle = l.side === "long" ? down : up; g.fillRect(X(l.t) - s2 / 2, Y(l.p) - s2 / 2, s2, s2);
    });
    labelsDrawn.forEach(function (q) { g.font = (q.conf ? "700 " : "600 ") + "10px Inter, system-ui, sans-serif"; var lw = g.measureText(q.lab).width + 8; g.globalAlpha = 0.9; g.fillStyle = q.col; g.fillRect(4, q.y, lw, 13); g.globalAlpha = 1; g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "top"; g.fillText(q.lab, 8, q.y + 1.5); g.textBaseline = "alphabetic"; });
    // Price axis and time labels (a tick next to the current price's box is left out so the two do not overlap).
    g.fillStyle = cssVar("--panel"); g.fillRect(AX, 0, axisW, cv.h); g.fillRect(0, H, AX, 16);
    g.fillStyle = cssVar("--muted"); g.font = "11px ui-monospace, Menlo, monospace"; g.textAlign = "left"; g.textBaseline = "middle";
    var tickStep = niceStep((top - bot) / 6), d2 = Math.max(digits || 0, decimals(tickStep));
    var last = line.length ? line[line.length - 1].l : cols[cols.length - 1].l, yLast = Y(last);
    // The strip's busiest level (POC) gets its price on the axis too (user 2026-12-15), unless it sits on the price box.
    var yPoc = pocP != null && pocP <= top && pocP >= bot && Math.abs(Y(pocP) - yLast) >= 16 ? Y(pocP) : null;
    for (var v3 = Math.ceil(bot / tickStep) * tickStep; v3 <= top; v3 += tickStep) { var yy2 = Y(v3); if (yy2 < 7 || yy2 > H - 7 || Math.abs(yy2 - yLast) < 15 || (yPoc != null && Math.abs(yy2 - yPoc) < 15)) continue; g.fillRect(AX, yy2, 4, 1); g.fillText(fmtPrice(v3, d2), AX + 7, yy2); }
    if (yPoc != null) { g.fillStyle = cssVar("--accent"); g.fillRect(AX, yPoc - 8, axisW, 16); g.fillStyle = "#fff"; g.font = "bold 11px ui-monospace, Menlo, monospace"; g.fillText(fmtPrice(pocP, d2), AX + 4, yPoc); }
    g.fillStyle = cssVar("--fg"); g.fillRect(AX, Y(last) - 8, axisW, 16); g.fillStyle = cssVar("--bg"); g.font = "bold 11px ui-monospace, Menlo, monospace"; g.fillText(fmtPrice(last), AX + 4, Y(last));
    g.fillStyle = cssVar("--muted"); g.font = "11px Inter, system-ui, sans-serif"; g.textBaseline = "alphabetic";
    g.textAlign = "left"; var wm = win / 60000, mt = function (m) { return fill(t.heatMin, { m: m >= 10 ? Math.round(m) : nf(m, 1) }); };
    g.fillText(mt(wm), 2, cv.h - 3); g.textAlign = "center"; g.fillText(mt(wm / 2), W / 2, cv.h - 3); g.textAlign = "right"; g.fillText(t.heatNow, W - 2, cv.h - 3);
    drawCross(g, "fl-heat", AX, axisW, H, function (y) { return top - y / H * (top - bot); }, d2);
  }
  function setupHeat() {
    var card = $("c-heat");
    $("fl-heat-win").addEventListener("click", function (e) { var b = e.target.closest("button[data-w]"); if (!b) return; heatWin = +b.dataset.w; this.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); drawHeat(); });
    var RANGES = [0.001, 0.0025, 0.005, 0.01, 0.05, 0.1, 0.2, 0.35];
    var zc = $("fl-heat-zones");
    var bgc = $("fl-heat-bg");
    if (bgc) { bgc.checked = showBg; bgc.addEventListener("change", function () { showBg = bgc.checked; try { localStorage.setItem("mlm-flow-heatbg", showBg ? "1" : "0"); } catch (_) {} drawHeat(); }); }
    if (zc) { zc.checked = showZones; zc.addEventListener("change", function () { showZones = zc.checked; try { localStorage.setItem("mlm-flow-heatzones", showZones ? "1" : "0"); } catch (_) {} drawHeat(); }); }
    var vd = $("fl-heat-vpd");
    if (vd) {
      vd.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(+x.dataset.d === vpDays)); });
      vd.addEventListener("click", function (e) { var b = e.target.closest("button[data-d]"); if (!b) return; vpDays = +b.dataset.d; try { localStorage.setItem("mlm-flow-vpdays", String(vpDays)); } catch (_) {} this.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); drawHeat(); });
    }
    function zoom(dir) { var i = RANGES.indexOf(heatRange) + dir; heatRange = RANGES[Math.max(0, Math.min(RANGES.length - 1, i))]; drawHeat(); }
    $("fl-heat-in").addEventListener("click", function () { zoom(-1); });
    $("fl-png").addEventListener("click", function () { drawHeat(); shootFlow(this); });
    $("fl-heat-out").addEventListener("click", function () { zoom(1); });
    $("fl-heat").addEventListener("wheel", function (e) { if (!card.classList.contains("fs") && !document.fullscreenElement) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1 : -1); }, { passive: false });
    function setFull(on) { card.classList.toggle("fs", on); $("fl-heat-fs").textContent = on ? w().heatExit : w().heatFull; setTimeout(drawHeat, 50); }
    $("fl-heat-fs").addEventListener("click", function () {
      var on = !(card.classList.contains("fs"));
      if (on && card.requestFullscreen) card.requestFullscreen().then(function () { setFull(true); }).catch(function () { setFull(true); });
      else if (!on && document.fullscreenElement) document.exitFullscreen().catch(function () {}); else setFull(on);
    });
    document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && card.classList.contains("fs")) setFull(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && card.classList.contains("fs") && !document.fullscreenElement) setFull(false); });
    setInterval(function () { pulse(); drawHeat(); }, 1000);
    trackHover($("fl-heat"), drawHeat);
  }


  // ─── Futures panels ──────────────────────────────────────────────────────
  function signPct(r, d) { var z = Math.abs(r) * 100 < 0.5 * Math.pow(10, -(d == null ? 2 : d)); return (z ? "" : r > 0 ? "+" : r < 0 ? "−" : "") + pctText(r, d); }
  function lastPrice(bs) { var l = trades.length ? trades[trades.length - 1] : null; return bs ? bs.mid : l ? l.p : 0; }
  function renderFutures(bs) {
    var t = w(), sel = selected().map(function (id) { return venues[id]; }), p = lastPrice(bs), now = Date.now();
    // Funding: open-interest weighted average of the shown venues; the nearest next funding.
    var fw = 0, fs = 0, next = Infinity, oi = 0, oi0 = 0, any0 = false;
    sel.forEach(function (v) {
      var d = v.d; if (d.fr != null) { var wgt = d.oi > 0 ? d.oi : 1; fw += wgt; fs += d.fr * wgt; }
      if (d.next > now && d.next < next) next = d.next;
      if (d.oi > 0) { oi += d.oi; if (v.oi0 > 0) { oi0 += v.oi0; any0 = true; } }
    });
    var fr = fw ? fs / fw : null, el = $("ff-fund");
    el.textContent = fr == null ? "—" : signPct(fr, 4); el.className = "num " + (fr > 0 ? "up" : fr < 0 ? "down" : "");
    if (next < Infinity) { var sec = Math.max(0, Math.round((next - now) / 1000)); $("ff-next").textContent = [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(function (x) { return String(x).padStart(2, "0"); }).join(":"); } else $("ff-next").textContent = "—";
    $("ff-oi").textContent = oi > 0 ? fmtSize(oi) + " " + base + (p ? " · " + compact(oi * p) + " $" : "") : "—";
    var ch = $("ff-oich"); if (any0 && oi0 > 0) { var dd = oi - oi0; ch.textContent = (dd >= 0 ? "+" : "−") + fmtSize(Math.abs(dd)) + " " + base + " (" + signPct(dd / oi0, 1) + ")"; ch.className = "num " + (dd > 0 ? "up" : dd < 0 ? "down" : ""); } else ch.textContent = "—";
    var idxV = ["binance", "bybit", "okx"].map(function (id) { return venues[id] && venues[id].d.index; }).filter(function (x) { return x > 0; })[0];
    $("ff-basis").textContent = idxV && bs ? (bs.mid - idxV >= 0 ? "+" : "−") + fmtPrice(Math.abs(bs.mid - idxV)) + " $ · " + signPct(bs.mid / idxV - 1, 3) : "—";
    // Per-venue table.
    var body = $("ff-rows"); body.textContent = "";
    sel.forEach(function (v) {
      var d = v.d, tr = document.createElement("tr"), hrs = d.hrs > 0 ? d.hrs : 8;
      function td(text, cls) { var c = document.createElement("td"); c.className = cls || ""; c.textContent = text; tr.appendChild(c); }
      td(NAME[v.id]); tr.firstChild.style.fontWeight = "700";
      td(d.fr != null ? signPct(d.fr, 4) : "—", "r num " + (d.fr > 0 ? "up" : d.fr < 0 ? "down" : ""));
      td(d.fr != null ? signPct(d.fr * 24 / hrs * 365, 1) : "—", "r num");
      td(d.oi > 0 ? fmtSize(d.oi) + " " + base : "—", "r num");
      var r = d.oi > 0 && v.oi0 > 0 ? d.oi / v.oi0 - 1 : null; td(r != null ? signPct(r, 1) : "—", "r num " + (r > 0 ? "up" : r < 0 ? "down" : ""));
      body.appendChild(tr);
    });
    if (sampleOi(p)) drawOi();
    var read = $("ff-read"), ids = selected();
    function tot(r) { var s2 = 0, ok = true; ids.forEach(function (id) { if (r.oi[id] > 0) s2 += r.oi[id]; else ok = false; }); return ok ? s2 : 0; }
    var a = oiS.filter(function (r) { return r.t <= now - 300000; }).pop(), b = oiS[oiS.length - 1];
    if (!a || !b || !tot(a) || !tot(b)) { read.textContent = t.fReadWait; return; }
    var dOi = tot(b) / tot(a) - 1, dP = b.p / a.p - 1, move = " (" + fill(t.fRead5, { o: signPct(dOi, 2), p: signPct(dP, 2) }) + ")";
    if (Math.abs(dOi) < 0.001) read.textContent = t.fFlat + move;
    else if (dOi > 0) read.textContent = (dP >= 0 ? t.fUpUp : t.fUpDn) + move;
    else read.textContent = (dP >= 0 ? t.fDnUp : t.fDnDn) + move;
  }
  // Session series: every 5 s, open interest per venue and the price.
  function sampleOi(p) {
    var now = Date.now(), lastS = oiS[oiS.length - 1];
    if (!p || (lastS && now - lastS.t < 5000)) return false;
    var rec = { t: now, p: p, oi: {} }; ORDER.forEach(function (id) { if (venues[id] && venues[id].d.oi > 0) rec.oi[id] = venues[id].d.oi; });
    oiS.push(rec); if (oiS.length > 1440) oiS.shift(); sampleBasis(p); return true;
  }
  function drawOi() {
    var c = $("ff-chart"); if (!c || document.hidden) return;
    var cv = sizeCanvas(c), g = cv.g, ids = selected(), pts = oiS.map(function (r) { var s2 = 0, ok = true; ids.forEach(function (id) { if (r.oi[id] > 0) s2 += r.oi[id]; else ok = false; }); return { oi: ok ? s2 : 0, p: r.p }; }).filter(function (x) { return x.oi > 0; });
    g.strokeStyle = cssVar("--line"); g.lineWidth = 1; for (var k = 1; k < 4; k++) { var y = Math.round(cv.h * k / 4) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(cv.w, y); g.stroke(); }
    if (pts.length < 2) { g.fillStyle = cssVar("--muted"); g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(w().waiting, cv.w / 2, cv.h / 2); return; }
    function plot(key, color, dash, wd) {
      var vals = pts.map(function (x) { return x[key]; }), mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), sp = mx - mn || 1;
      g.beginPath(); g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = wd;
      vals.forEach(function (v, i) { var x = i / (vals.length - 1) * cv.w, y = 6 + (1 - (v - mn) / sp) * (cv.h - 12); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
    }
    plot("p", cssVar("--fg"), [4, 3], 1.2); plot("oi", cssVar("--cz"), [], 2);
  }
  function renderLiq() {
    var t = w(), sel = selected(), now = Date.now(), L = 0, S = 0;
    var list = liqs.filter(function (x) { return sel.indexOf(x.v) > -1; });
    list.forEach(function (x) { if (x.t > now - 900000) { if (x.side === "long") L += x.p * x.q; else S += x.p * x.q; } });
    $("ff-lb").style.flex = String(L + S ? L / (L + S) : 0.5); $("ff-sb").style.flex = String(L + S ? S / (L + S) : 0.5);
    $("ff-lt").textContent = fill(t.liqLong, { v: compact(L) + " $" }); $("ff-st").textContent = fill(t.liqShort, { v: compact(S) + " $" });
    var box = $("ff-liq"); box.textContent = ""; $("ff-liq-wait").hidden = list.length > 0;
    list.slice(0, 25).forEach(function (x) {
      var row = document.createElement("div"), d = new Date(x.t), n = x.p * x.q; row.className = n >= 100000 ? "big" : "";
      [[String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0"), "num v"], [SHORT[x.v], "v"],
       [(x.side === "long" ? "LONG " : "SHORT ") + fmtPrice(x.p), "num " + (x.side === "long" ? "s" : "b")], [compact(n) + " $", "num r"]].forEach(function (c) { var sp = document.createElement("span"); sp.className = c[1]; sp.textContent = c[0]; row.appendChild(sp); });
      box.appendChild(row);
    });
  }

  // Flow in the zone: from the moment the price enters a band, buys and sells of the shown venues inside it.
  function zoneOf(p) { var best = null; zones.forEach(function (z) { if (p >= z.low && p <= z.high && (!best || z.high - z.low < best.high - best.low)) best = z; }); return best; }
  function updateZone(bs) {
    var last = trades.length ? trades[trades.length - 1] : null, p = bs ? bs.mid : last ? last.p : 0, now = Date.now();
    if (!p) return;
    var z = zoneOf(p);
    if (z && !(zs && zs.active && zs.z === z)) zs = { z: z, since: now, p0: p, p1: p, v: {}, active: true };
    else if (!z && zs && zs.active) { zs.active = false; zs.end = now; }
    if (zs && zs.active) zs.p1 = p;
  }
  function renderZoneFlow(bs) {
    var t = w(), now = Date.now();
    updateZone(bs);
    var head = $("fl-zf-head"), body = $("fl-zf-body"), msg = $("fl-zf-msg");
    if (!zs) { body.hidden = true; msg.hidden = false; msg.textContent = zones.length ? t.zfNone : t.zfNoZones; head.textContent = ""; return; }
    var sup = zs.z.type === "support", typ = sup ? t.support : t.resistance, range = (zs.z.tf ? tfTag(zs.z) + " · " : "") + fmtPrice(zs.z.low) + " – " + fmtPrice(zs.z.high);
    typ = typ.charAt(0).toUpperCase() + typ.slice(1);
    head.textContent = zs.active ? fill(t.zfSince, { type: typ, range: range, min: Math.floor((now - zs.since) / 60000) }) : fill(t.zfLast, { type: typ, range: range, min: Math.floor((now - zs.end) / 60000) });
    msg.hidden = zs.active; msg.textContent = zs.active ? "" : t.zfNone;
    body.hidden = false;
    var bv = 0, sv = 0; selected().forEach(function (id) { var x = zs.v[id]; if (x) { bv += x.bv; sv += x.sv; } });
    var dc = bv - sv, tot = bv + sv;
    $("fl-zf-b").textContent = fmtSize(bv) + " " + base; $("fl-zf-s").textContent = fmtSize(sv) + " " + base;
    var c = $("fl-zf-c"); c.textContent = (dc < 0 ? "−" : dc > 0 ? "+" : "") + fmtSize(Math.abs(dc)) + " " + base; c.className = "num " + (dc > 0 ? "up" : dc < 0 ? "down" : "");
    $("fl-zf-bar-b").style.flex = String(tot ? bv / tot : 0.5); $("fl-zf-bar-s").style.flex = String(tot ? sv / tot : 0.5);
    $("fl-zf-bt").textContent = fill(t.bids, { p: tot ? pctText(bv / tot, 1) : "—" }); $("fl-zf-st").textContent = fill(t.asks, { p: tot ? pctText(sv / tot, 1) : "—" });
    // Resting orders inside the band on the zone's side (only as far as the books reach).
    $("fl-zf-rl").textContent = sup ? t.zfRestBid : t.zfRestAsk;
    var rest = 0;
    if (bs) bs.venues.forEach(function (o) { (sup ? o.v.bids : o.v.asks).forEach(function (q, pr) { pr *= o.k; if (pr >= zs.z.low && pr <= zs.z.high) rest += q; }); });
    $("fl-zf-r").textContent = bs ? fmtSize(rest) + " " + base : "—";
    var read = $("fl-zf-read"), dp = zs.p0 ? zs.p1 / zs.p0 - 1 : 0;
    if (!zs.active) { read.hidden = true; return; }
    read.hidden = false;
    if (now - zs.since < 30000 || !tot) { read.textContent = t.zfWait; return; }
    var move = " (" + fill(t.zfMove, { p: (dp >= 0 ? "+" : "−") + pctText(dp), c: dc >= 0 ? "+" : "−" }) + ")";
    if (Math.abs(dc) < tot * 0.05) read.textContent = t.zfBal + move;
    else if (dc > 0) read.textContent = (dp > 0.0003 ? t.zfUpUp : t.zfUpFlat) + move;
    else read.textContent = (dp < -0.0003 ? t.zfDnDn : t.zfDnFlat) + move;
  }

  // Session volume profile of the shown venues (Coinbase scaled like the book), up to 24 rows.
  function renderProfile(bs) {
    var t = w(), sel = selected(), pts = [];
    sel.forEach(function (id) {
      var vp = profile[id]; if (!vp) return;
      var k = 1; if (bs) bs.venues.forEach(function (o) { if (o.v.id === id) k = o.k; });
      vp.m.forEach(function (q, pr) { pts.push([pr * k, q]); });
    });
    var box = $("fl-vp"), poc = $("fl-vp-poc");
    if (!pts.length) { box.textContent = ""; poc.textContent = t.waiting; return; }
    var lo = Infinity, hi = 0; pts.forEach(function (x) { if (x[0] < lo) lo = x[0]; if (x[0] > hi) hi = x[0]; });
    // Rows that fit the box, measured on the rows already drawn (a row is taller than 14 px), and a bucket big enough
    // that every traded price gets a row: the POC is then always among the rows shown.
    var rowH = box.firstChild && box.firstChild.offsetHeight > 8 ? box.firstChild.offsetHeight : 14;
    var maxRows = $("fl-board") && $("fl-board").classList.contains("one") ? 16 : Math.max(4, Math.min(30, Math.floor((box.clientHeight + 2) / (rowH + 2)) || 16));
    var bucket = Math.max(step || 0, niceStep(Math.max((hi - lo) / maxRows, lo * 0.00001)));
    function span(b) { return Math.round((Math.ceil(hi / b) * b - Math.floor(lo / b) * b) / b) + 1; }
    for (var g2 = 0; g2 < 12 && span(bucket) > maxRows; g2++) bucket = nextStep(bucket);
    var top = Math.ceil(hi / bucket) * bucket, n = Math.max(1, Math.min(maxRows, span(bucket))), rows = new Array(n).fill(0);
    pts.forEach(function (x) { var i = Math.round((top - x[0]) / bucket); if (i >= 0 && i < n) rows[i] += x[1]; });
    var max = Math.max.apply(null, rows) || 1, pi = rows.indexOf(max), d = Math.max(digits || 0, decimals(bucket)), cur = bs ? bs.mid : 0;
    box.textContent = "";
    rows.forEach(function (q, i) {
      var pr = top - i * bucket, z = zoneAt(pr - bucket / 2, pr + bucket / 2);
      var lab = document.createElement("span"); lab.className = "num" + (cur && Math.abs(cur - pr) <= bucket / 2 ? " cur" : "") + (z ? " z-" + z : ""); lab.textContent = fmtPrice(pr, d);
      var bar = document.createElement("i"); bar.style.width = (q / max * 100).toFixed(1) + "%"; bar.className = i === pi ? "poc" : "";
      box.appendChild(lab); box.appendChild(bar);
    });
    poc.textContent = fill(t.vpPoc, { p: fmtPrice(top - pi * bucket, d) });
  }

  // ─── Footprint and TPO (README "Live flow: footprint and TPO") ───────────
  // Footprint: the shown venues' trades of each candle (1, 5 or 15 minutes) by price, sold with market orders on the
  // left and bought on the right, in USD, from the live trades since the page opened (exact) and, before that, from
  // the exchanges' 1-minute data (each minute's buying and selling spread evenly between its low and high: an
  // approximation; minutes without a buy/sell split are left out). Kept per venue and minute at the venue's fine
  // price step; FP_KEEP minutes. TPO: today's UTC session from Binance 30-minute candles (OKX when Binance cannot be
  // reached), the current period kept up to date from that venue's trades: how many periods traded at each price,
  // the POC and the 70 % value area, letters A, B, … one per period.
  var FP_KEEP = 240, fpMin = 5, fpData = {}, tpo = { day: 0, src: null, periods: [], loading: false };
  function fpAdd(id, mn, key, sell, buy) {
    var V = fpData[id] || (fpData[id] = new Map()), M = V.get(mn);
    if (!M) { M = new Map(); V.set(mn, M); V.forEach(function (_, k) { if (k < mn - FP_KEEP * 60) V.delete(k); }); }
    var r = M.get(key) || [0, 0]; r[0] += sell; r[1] += buy; M.set(key, r);
  }
  function fpTrade(id, p, q, buy, fine, now) {
    fpAdd(id, Math.floor(now / 60000) * 60, Math.round(p / fine), buy ? 0 : p * q, buy ? p * q : 0);
    if (tpo.src === id) { var pt = Math.floor(now / 1800000) * 1800, last = tpo.periods[tpo.periods.length - 1];
      if (!last || last.t < pt) { if (Math.floor(pt / 86400) === tpo.day) tpo.periods.push({ t: pt, h: p, l: p }); }
      else if (last.t === pt) { if (p > last.h) last.h = p; if (p < last.l) last.l = p; } }
  }
  function fpBack(id, bars, fine) {
    var live = fpData[id]; var firstLive = Infinity; if (live) live.forEach(function (_, k) { if (k < firstLive) firstLive = k; });
    bars.forEach(function (b) {
      if (b.b == null || !(b.b >= 0) || b.t >= firstLive) return;
      var bv = Math.min(b.b, b.v), k0 = Math.round(b.l / fine), k1 = Math.round(b.h / fine), n = k1 - k0 + 1, st = Math.max(1, Math.ceil(n / 400)), parts = Math.ceil(n / st);
      for (var k = k0; k <= k1; k += st) fpAdd(id, b.t, k, (b.v - bv) * b.c / parts, bv * b.c / parts);
    });
  }
  function tpoLoad() {
    var day = Math.floor(Date.now() / 86400000); if (tpo.loading || (tpo.day === day && tpo.src)) return;
    tpo.loading = true; tpo.day = day;
    var from = day * 86400000, bin = MARKET === "futures" ? [BF + "/fapi/v1/klines?symbol=" + base + "USDT&interval=30m&limit=48&startTime=" + from]
      : ["https://api.binance.com/api/v3/klines?symbol=", "https://data-api.binance.vision/api/v3/klines?symbol="].map(function (u) { return u + base + "USDT&interval=30m&limit=48&startTime=" + from; });
    var okx = ["https://www.okx.com/api/v5/market/candles?instId=" + base + (MARKET === "futures" ? "-USDT-SWAP" : "-USDT") + "&bar=30m&limit=48"];
    function take(src, rows) { tpo.src = src; tpo.periods = rows.filter(function (r) { return r.t >= day * 86400; }).sort(function (a, b) { return a.t - b.t; }); tpo.loading = false; dirty = true; }
    getJson(bin).then(function (res) {
      var d = res && res.data; if (Array.isArray(d) && d.length) return take("binance", d.map(function (r) { return { t: Math.floor(+r[0] / 1000), h: +r[2], l: +r[3] }; }));
      return getJson(okx).then(function (r2) { var d2 = r2 && r2.data && r2.data.data; if (Array.isArray(d2)) take("okx", d2.map(function (r) { return { t: Math.floor(+r[0] / 1000), h: +r[2], l: +r[3] }; })); else tpo.loading = false; });
    }).catch(function () { tpo.loading = false; });
  }
  function shown(id) { var c = $(id); return c && !c.hidden; }
  function fpCompact(v) { var a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(1) + "B" : a >= 1e6 ? (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M" : a >= 1e3 ? (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K" : v.toFixed(0); }
  function renderFootprint() {
    if (!shown("c-fp")) return;
    var t = w(), cv = sizeCanvas($("fl-fp")), g = cv.g, up = cssVar("--up"), down = cssVar("--down"), muted = cssVar("--muted"), fg = cssVar("--fg"), line = cssVar("--line"), gold = cssVar("--cz");
    var sel = selected(), axW = 64, W2 = cv.w - axW, H = cv.h - 34, iv = fpMin * 60, colW = Math.max(84, Math.min(150, W2 / 6)), n = Math.max(2, Math.floor(W2 / colW));
    colW = W2 / n;
    var nowC = Math.floor(Date.now() / 1000 / iv) * iv, cols = [], lo = Infinity, hi = 0;
    for (var i = n - 1; i >= 0; i--) cols.push({ t: nowC - i * iv, m: new Map(), s: 0, b: 0 });
    sel.forEach(function (id) {
      var V = fpData[id], vp = profile[id]; if (!V || !vp) return; var k = venueK[id] || 1, f = vp.fine;
      V.forEach(function (M, mn) { var c = cols[cols.length - 1 - Math.round((nowC - Math.floor(mn / iv) * iv) / iv)]; if (!c) return;
        M.forEach(function (r, key) { var p = key * f * k; c.m.set(p, (c.m.get(p) || [0, 0])); var x = c.m.get(p); x[0] += r[0]; x[1] += r[1]; c.s += r[0]; c.b += r[1]; if (p < lo) lo = p; if (p > hi) hi = p; }); });
    });
    if (!(hi > 0)) { g.fillStyle = muted; g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, cv.w / 2, cv.h / 2); $("fl-fp-note").textContent = ""; return; }
    var maxRows = Math.max(6, Math.floor(H / 15)), bucket = niceStep(Math.max((hi - lo) / maxRows, lo * 0.00002));
    for (var g2 = 0; g2 < 12 && (Math.floor(hi / bucket) - Math.floor(lo / bucket) + 1) > maxRows; g2++) bucket = nextStep(bucket);
    var b0 = Math.floor(lo / bucket), b1 = Math.floor(hi / bucket), rows = b1 - b0 + 1, rh = H / rows, d = Math.max(digits || 0, decimals(bucket));
    function Y(b) { return 4 + (b1 - b) * rh; }
    // Rows inside an analysis zone: a stripe on the price axis.
    g.font = "10.5px Inter, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    var every = Math.max(1, Math.ceil(13 / rh));
    for (var b = b0; b <= b1; b++) {
      var z = zoneAt(b * bucket, (b + 1) * bucket); if (z) { g.fillStyle = z === "support" ? up : z === "resistance" ? down : gold; g.globalAlpha = 0.35; g.fillRect(W2 + 2, Y(b), 3, rh - 1); g.globalAlpha = 1; }
      if ((b1 - b) % every === 0) { g.fillStyle = muted; g.fillText(fmtPrice(b * bucket, d), W2 + 8, Y(b) + rh / 2); }
    }
    var cur = lastPrice(null); if (cur > 0) { var cy = Y(Math.floor(cur / bucket)) + rh / 2; g.strokeStyle = fg; g.globalAlpha = 0.5; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, cy); g.lineTo(W2, cy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    var figs = colW >= 84 && rh >= 11, fs = Math.max(8, Math.min(11, Math.floor(rh - 2)));
    cols.forEach(function (c, ci) {
      var x0 = ci * colW, xm = x0 + colW / 2, half = colW / 2 - 6, R = new Map(), max = 0, poc = null, best = -1;
      g.strokeStyle = line; g.beginPath(); g.moveTo(x0 + 0.5, 0); g.lineTo(x0 + 0.5, H + 4); g.stroke();
      c.m.forEach(function (r, p) { var bb = Math.floor(p / bucket), x = R.get(bb) || [0, 0]; x[0] += r[0]; x[1] += r[1]; R.set(bb, x); });
      R.forEach(function (x, bb) { max = Math.max(max, x[0], x[1]); if (x[0] + x[1] > best) { best = x[0] + x[1]; poc = bb; } });
      R.forEach(function (x, bb) {
        var y = Y(bb), h = Math.max(1, rh - 1);
        g.fillStyle = down; g.globalAlpha = figs ? 0.3 : 0.6; g.fillRect(xm - x[0] / max * half, y, x[0] / max * half, h);
        g.fillStyle = up; g.fillRect(xm, y, x[1] / max * half, h); g.globalAlpha = 1;
        if (figs) { g.font = fs + "px Inter, system-ui, sans-serif"; g.fillStyle = fg; g.textAlign = "right"; g.fillText(fpCompact(x[0]), xm - 3, y + h / 2); g.textAlign = "left"; g.fillText(fpCompact(x[1]), xm + 3, y + h / 2); }
      });
      if (poc !== null) { g.strokeStyle = gold; g.lineWidth = 1.2; g.strokeRect(xm - half, Y(poc) + 0.5, 2 * half, Math.max(1, rh - 1)); g.lineWidth = 1; }
      var dl = c.b - c.s; g.textAlign = "center"; g.font = "10.5px Inter, system-ui, sans-serif";
      g.fillStyle = dl > 0 ? up : dl < 0 ? down : muted; g.fillText(c.b + c.s > 0 ? (dl > 0 ? "+" : dl < 0 ? "−" : "") + fpCompact(Math.abs(dl)) : "", xm, H + 14);
      g.fillStyle = muted; var tm = new Date(c.t * 1000); g.fillText(String(tm.getUTCHours()).padStart(2, "0") + ":" + String(tm.getUTCMinutes()).padStart(2, "0"), xm, H + 27);
    });
    g.textAlign = "start"; g.textBaseline = "alphabetic";
    $("fl-fp-note").textContent = fill(t.fpNote, { s: fmtPrice(bucket, d) });
  }
  var TPO_L = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  function renderTpo() {
    if (!shown("c-tpo")) return;
    tpoLoad();
    var t = w(), cv = sizeCanvas($("fl-tpo")), g = cv.g, muted = cssVar("--muted"), fg = cssVar("--fg"), gold = cssVar("--cz"), ink = cssVar("--accent"), up = cssVar("--up"), down = cssVar("--down");
    var P = tpo.periods, axW = 64, H = cv.h - 8;
    if (!P.length) { g.fillStyle = muted; g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, cv.w / 2, cv.h / 2); $("fl-tpo-note").textContent = ""; return; }
    var lo = Infinity, hi = 0; P.forEach(function (p) { if (p.l < lo) lo = p.l; if (p.h > hi) hi = p.h; });
    var maxRows = Math.max(8, Math.floor(H / 13)), bucket = niceStep(Math.max((hi - lo) / maxRows, lo * 0.00002));
    for (var g2 = 0; g2 < 12 && (Math.floor(hi / bucket) - Math.floor(lo / bucket) + 1) > maxRows; g2++) bucket = nextStep(bucket);
    var b0 = Math.floor(lo / bucket), b1 = Math.floor(hi / bucket), rows = b1 - b0 + 1, rh = H / rows, d = Math.max(digits || 0, decimals(bucket));
    var L = {}, cnt = {}, total = 0;
    P.forEach(function (p, i) { for (var b = Math.floor(p.l / bucket); b <= Math.floor(p.h / bucket); b++) { (L[b] || (L[b] = [])).push(i); cnt[b] = (cnt[b] || 0) + 1; total++; } });
    var poc = b0; for (var b = b0; b <= b1; b++) if ((cnt[b] || 0) > (cnt[poc] || 0) || ((cnt[b] || 0) === (cnt[poc] || 0) && Math.abs(b - (b0 + b1) / 2) < Math.abs(poc - (b0 + b1) / 2))) poc = b;
    var vl = poc, vh = poc, sum = cnt[poc] || 0;
    while (sum < total * 0.7 && (vl > b0 || vh < b1)) { var u = vh < b1 ? (cnt[vh + 1] || 0) : -1, dn = vl > b0 ? (cnt[vl - 1] || 0) : -1; if (u >= dn) { vh++; sum += Math.max(u, 0); } else { vl--; sum += Math.max(dn, 0); } }
    var maxC = 0; Object.keys(cnt).forEach(function (k) { maxC = Math.max(maxC, cnt[k]); });
    var uw = Math.min(14, (cv.w - axW - 8) / Math.max(maxC, 1)), letters = uw >= 7 && rh >= 9, fs = Math.max(8, Math.min(12, Math.floor(rh - 1)));
    function Y(b) { return 4 + (b1 - b) * rh; }
    g.textBaseline = "middle"; var every = Math.max(1, Math.ceil(13 / rh));
    for (var r = b0; r <= b1; r++) {
      var y = Y(r), inVa = r >= vl && r <= vh, col = r === poc ? gold : inVa ? ink : muted;
      var z = zoneAt(r * bucket, (r + 1) * bucket); if (z) { g.fillStyle = z === "support" ? up : z === "resistance" ? down : gold; g.globalAlpha = 0.35; g.fillRect(axW - 6, y, 3, rh - 1); g.globalAlpha = 1; }
      if ((b1 - r) % every === 0 || r === poc) { g.font = "10.5px Inter, system-ui, sans-serif"; g.textAlign = "right"; g.fillStyle = r === poc ? gold : muted; g.fillText(fmtPrice(r * bucket, d), axW - 10, y + rh / 2); }
      (L[r] || []).forEach(function (pi, j) {
        if (letters) { g.font = fs + "px ui-monospace, Menlo, Consolas, monospace"; g.textAlign = "left"; g.fillStyle = col; g.globalAlpha = r === poc || inVa ? 0.95 : 0.6; g.fillText(TPO_L.charAt(pi % TPO_L.length), axW + j * uw, y + rh / 2); }
        else { g.fillStyle = col; g.globalAlpha = r === poc ? 0.75 : inVa ? 0.5 : 0.28; g.fillRect(axW + j * uw, y, Math.max(1, uw - 1), Math.max(1, rh - 1)); }
        g.globalAlpha = 1;
      });
    }
    var cur = lastPrice(null); if (cur > 0 && cur >= b0 * bucket && cur <= (b1 + 1) * bucket) { var cy = Y(Math.floor(cur / bucket)) + rh / 2; g.strokeStyle = fg; g.globalAlpha = 0.6; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(axW, cy); g.lineTo(cv.w, cy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    g.textAlign = "start"; g.textBaseline = "alphabetic";
    $("fl-tpo-note").textContent = fill(t.tpoNote, { poc: fmtPrice((poc + 0.5) * bucket, d), lo: fmtPrice(vl * bucket, d), hi: fmtPrice((vh + 1) * bucket, d), n: P.length, src: tpo.src === "okx" ? "OKX" : "Binance" });
  }

  // ─── Long/short and basis (futures; README "Live order flow", panel `lsb`) ──
  // Account long/short ratios as the exchanges publish them (every 5 minutes; Binance global accounts, Bybit), the
  // last 4 hours, polled every 5 minutes; and the basis (perpetual mid against the venues' index price) sampled with
  // the open interest every 5 s, the hour before the page opened from Binance's 1-minute premium index (dashed).
  var lsr = {}, lsrAt = 0, basisS = [], basisBack = [];
  function lsrLoad() {
    if (MARKET !== "futures" || Date.now() - lsrAt < 300000) return; lsrAt = Date.now();
    var gen = back.gen;
    getJson([BF + "/futures/data/globalLongShortAccountRatio?symbol=" + base + "USDT&period=5m&limit=48"]).then(function (r) {
      var d = r && r.data; if (gen !== back.gen || !Array.isArray(d)) return;
      lsr.binance = d.map(function (x) { return { t: +x.timestamp, l: +x.longAccount }; }).filter(function (x) { return x.l > 0 && x.l < 1; }).sort(function (a, b) { return a.t - b.t; }); dirty = true;
    });
    getJson(["https://api.bybit.com/v5/market/account-ratio?category=linear&symbol=" + base + "USDT&period=5min&limit=48"]).then(function (r) {
      var d = r && r.data && r.data.result && r.data.result.list; if (gen !== back.gen || !Array.isArray(d)) return;
      lsr.bybit = d.map(function (x) { return { t: +x.timestamp, l: +x.buyRatio }; }).filter(function (x) { return x.l > 0 && x.l < 1; }).sort(function (a, b) { return a.t - b.t; }); dirty = true;
    });
  }
  function basisLoad() {
    var gen = back.gen;
    getJson([BF + "/fapi/v1/premiumIndexKlines?symbol=" + base + "USDT&interval=1m&limit=" + (BACK_MIN + 1)]).then(function (r) {
      var d = r && r.data; if (gen !== back.gen || !Array.isArray(d)) return;
      basisBack = d.map(function (x) { return { t: +x[0] + 60000, b: +x[4] }; }).filter(function (x) { return isFinite(x.b) && x.t <= started; });
      dirty = true;
    });
  }
  function sampleBasis(p) {
    var idx = ["binance", "bybit", "okx"].map(function (id) { return venues[id] && venues[id].d.index; }).filter(function (x) { return x > 0; })[0];
    if (p > 0 && idx > 0) { basisS.push({ t: Date.now(), b: p / idx - 1 }); if (basisS.length > 1440) basisS.shift(); }
  }
  function renderLsb() {
    if (MARKET !== "futures" || !shown("c-lsb")) return;
    lsrLoad();
    var t = w(), body = $("fl-lsr-rows"); body.textContent = "";
    ["binance", "bybit"].forEach(function (id) {
      var a = lsr[id], tr = document.createElement("tr");
      function td(text, cls) { var c = document.createElement("td"); c.className = cls || ""; c.textContent = text; tr.appendChild(c); return c; }
      td(NAME[id]).style.fontWeight = "700";
      if (!a || !a.length) { td("—", "r num"); td("—", "r num"); td("—", "r num"); td(""); body.appendChild(tr); return; }
      var L = a[a.length - 1].l, d4 = L - a[0].l;
      td(pctText(L, 1) + " / " + pctText(1 - L, 1), "r num"); td(nf(L / (1 - L), 2), "r num");
      td((d4 > 0 ? "+" : d4 < 0 ? "−" : "") + nf(Math.abs(d4) * 100, 1) + " pp", "r num " + (d4 > 0 ? "up" : d4 < 0 ? "down" : ""));
      var cell = td(""), c = document.createElement("canvas"); c.className = "spark"; cell.appendChild(c); body.appendChild(tr);
      var cv = sizeCanvas(c), g = cv.g, mn = Math.min.apply(null, a.map(function (x) { return x.l; })), mx = Math.max.apply(null, a.map(function (x) { return x.l; })), sp = mx - mn || 0.001;
      g.strokeStyle = cssVar("--accent"); g.lineWidth = 1.5; g.beginPath();
      a.forEach(function (x, i) { var X = i / Math.max(1, a.length - 1) * cv.w, Y = 2 + (1 - (x.l - mn) / sp) * (cv.h - 4); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke();
    });
    // Basis chart, in basis points with the zero line.
    var cv = sizeCanvas($("fl-basis")), g = cv.g, pts = basisBack.concat(basisS), muted = cssVar("--muted");
    if (pts.length < 2) { g.fillStyle = muted; g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(t.waiting, cv.w / 2, cv.h / 2); $("fl-basis-now").textContent = "—"; return; }
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t, vals = pts.map(function (x) { return x.b * 1e4; }), mn = Math.min(0, Math.min.apply(null, vals)), mx = Math.max(0, Math.max.apply(null, vals)), sp = mx - mn || 1, axW = 44;
    function X(tm) { return (tm - t0) / Math.max(1, t1 - t0) * (cv.w - axW); }
    function Y(v) { return 8 + (1 - (v - mn) / sp) * (cv.h - 16); }
    g.strokeStyle = cssVar("--line"); g.lineWidth = 1; g.beginPath(); g.moveTo(0, Math.round(Y(0)) + 0.5); g.lineTo(cv.w - axW, Math.round(Y(0)) + 0.5); g.stroke();
    g.fillStyle = muted; g.font = "10.5px Inter, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    [mx, 0, mn].forEach(function (v, i) { if (i !== 1 && Math.abs(v) < 0.05) return; g.fillText((v > 0 ? "+" : v < 0 ? "−" : "") + nf(Math.abs(v), 1), cv.w - axW + 6, Y(v)); });
    g.textBaseline = "alphabetic";
    function line(arr, dash) { if (arr.length < 2) return; g.beginPath(); g.setLineDash(dash); g.strokeStyle = cssVar("--accent"); g.lineWidth = 1.6; arr.forEach(function (x, i) { var px = X(x.t), py = Y(x.b * 1e4); if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); g.setLineDash([]); }
    line(basisBack, [4, 3]); line(basisBack.length ? [basisBack[basisBack.length - 1]].concat(basisS) : basisS, []);
    var last = pts[pts.length - 1].b, el = $("fl-basis-now");
    el.textContent = (last > 0 ? "+" : last < 0 ? "−" : "") + nf(Math.abs(last) * 1e4, 1) + " bp"; el.className = "num " + (last > 0 ? "up" : last < 0 ? "down" : "");
  }

  // ─── Options (trial; README "Live order flow", panel `opt`) ──────────────
  // BTC and ETH options from Deribit and Bybit (each that the browser can reach; summed), polled every minute:
  // open interest by strike (puts left, calls right), max pain, put/call ratios, ATM implied volatility, call and
  // put walls. One expiry or all of them; max pain and ATM IV need one expiry (with "all": the nearest one ≥ 7 days).
  var opt = { at: 0, rows: [], src: [], spot: 0, exp: "", gen: 0 }, MON = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
  function optParse(name) {
    var m = /^[A-Z]+-(\d{1,2})([A-Z]{3})(\d{2})-(\d+(?:d\d+)?)-([CP])/.exec(name); if (!m || MON[m[2]] == null) return null;
    return { exp: Date.UTC(2000 + +m[3], MON[m[2]], +m[1], 8), k: +m[4].replace("d", "."), call: m[5] === "C" };
  }
  function optLoad() {
    if (base !== "BTC" && base !== "ETH") return;
    var gen = ++opt.gen; opt.at = Date.now();
    function within(pr, ms) { return Promise.race([pr, new Promise(function (r) { setTimeout(function () { r(null); }, ms || 6000); })]); }
    // Deribit through our function first (Deribit is blocked on some networks, Turkey among them), then directly.
    function derRows(list) { return list.map(function (x) { var p = optParse(x[0]); return p && { exp: p.exp, k: p.k, call: p.call, oi: x[1], vol: x[2], iv: x[3] / 100, u: x[4], v: "deribit" }; }).filter(Boolean); }
    var der = within(fetch("/api/options?currency=" + base).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d && Array.isArray(d.rows) && d.rows.length ? derRows(d.rows) : null; }).catch(function () { return null; }), 6000).then(function (rows) {
      return rows || within(fetch("https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=" + base + "&kind=option", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        return d && Array.isArray(d.result) ? derRows(d.result.map(function (x) { return [x.instrument_name, +x.open_interest || 0, +x.volume || 0, +x.mark_iv || 0, +x.underlying_price || 0]; })) : null;
      }).catch(function () { return null; }));
    });
    var byb = within(fetch("https://api.bybit.com/v5/market/tickers?category=option&baseCoin=" + base, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var l = d && d.result && d.result.list; return Array.isArray(l) ? l.map(function (x) { var p = optParse(x.symbol); return p && { exp: p.exp, k: p.k, call: p.call, oi: +x.openInterest || 0, vol: +x.volume24h || 0, iv: +x.markIv || 0, u: +x.underlyingPrice || 0, v: "bybit" }; }).filter(Boolean) : null;
    }).catch(function () { return null; }));
    Promise.all([der, byb]).then(function (res) {
      if (gen !== opt.gen) return;
      var rows = [], src = []; res.forEach(function (r, i) { if (r && r.length) { rows = rows.concat(r); src.push(i ? "Bybit" : "Deribit"); } });
      var now = Date.now(); opt.rows = rows.filter(function (x) { return x.exp > now; }); opt.src = src;
      var us = opt.rows.filter(function (x) { return x.u > 0 && x.v === (src[0] || "").toLowerCase(); }); opt.spot = us.length ? us[0].u : 0;
      var exps = {}; opt.rows.forEach(function (x) { exps[x.exp] = (exps[x.exp] || 0) + x.oi; });
      var sel = $("fl-opt-exp"), keep = sel.value, keys = Object.keys(exps).map(Number).sort(function (a, b) { return a - b; });
      sel.textContent = ""; var o = document.createElement("option"); o.value = "all"; o.textContent = w().optAll; sel.appendChild(o);
      keys.forEach(function (k) { var e = document.createElement("option"); e.value = String(k); e.textContent = new Date(k).toLocaleDateString(lang() === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" }); sel.appendChild(e); });
      // Default: the expiry with the most open interest within 45 days.
      var def = keys.filter(function (k) { return k - now < 45 * 86400000; }).sort(function (a, b) { return exps[b] - exps[a]; })[0];
      sel.value = keep && (keep === "all" || exps[keep] != null) ? keep : def ? String(def) : "all";
      var sb = $("fl-opt-src"); if (sb) sb.textContent = src.join(" + ") || w().optSub;
      dirty = true; renderOpt();
    });
  }
  function renderOpt() {
    if (!shown("c-opt")) return;
    var t = w(), cv = sizeCanvas($("fl-opt")), g = cv.g, muted = cssVar("--muted"), up = cssVar("--up"), down = cssVar("--down"), fg = cssVar("--fg"), gold = cssVar("--cz");
    function msg(s) { g.fillStyle = muted; g.font = "12px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(s, cv.w / 2, cv.h / 2); }
    if (base !== "BTC" && base !== "ETH") { msg(t.optOnly); $("fl-opt-note").textContent = ""; return; }
    if (Date.now() - opt.at > 60000) optLoad();
    if (!opt.rows.length) { msg(opt.at && Date.now() - opt.at > 8000 ? t.optNone : t.waiting); return; }
    var now = Date.now(), selV = $("fl-opt-exp").value, one = selV && selV !== "all" ? +selV : 0;
    var near = one || opt.rows.map(function (x) { return x.exp; }).filter(function (e) { return e - now >= 7 * 86400000; }).sort(function (a, b) { return a - b; })[0];
    var rows = opt.rows.filter(function (x) { return !one || x.exp === one; }), S = lastPrice(null) || opt.spot;
    var callOi = 0, putOi = 0, callV = 0, putV = 0; rows.forEach(function (x) { if (x.call) { callOi += x.oi; callV += x.vol; } else { putOi += x.oi; putV += x.vol; } });
    // Max pain and ATM IV of one expiry.
    var ex = opt.rows.filter(function (x) { return x.exp === near; }), ks = {}; ex.forEach(function (x) { var r = ks[x.k] || (ks[x.k] = { c: 0, p: 0, civ: [], piv: [] }); if (x.call) { r.c += x.oi; if (x.iv > 0) r.civ.push(x.iv); } else { r.p += x.oi; if (x.iv > 0) r.piv.push(x.iv); } });
    var kl = Object.keys(ks).map(Number).sort(function (a, b) { return a - b; }), mp = 0, best = Infinity;
    kl.forEach(function (s) { var pain = 0; kl.forEach(function (k) { pain += ks[k].c * Math.max(0, s - k) + ks[k].p * Math.max(0, k - s); }); if (pain < best) { best = pain; mp = s; } });
    var atm = kl.slice().sort(function (a, b) { return Math.abs(a - S) - Math.abs(b - S); })[0], ivs = atm != null ? ks[atm].civ.concat(ks[atm].piv) : [], iv = ivs.length ? ivs.reduce(function (a, b) { return a + b; }, 0) / ivs.length : 0;
    var d0 = digits == null ? 0 : Math.min(digits, 2), dl = new Date(near).toLocaleDateString(lang() === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    $("fl-opt-mp").textContent = mp ? fmtPrice(mp, 0) + (one ? "" : " · " + dl) : "—";
    $("fl-opt-pc").textContent = callOi > 0 ? nf(putOi / callOi, 2) : "—";
    $("fl-opt-pcv").textContent = callV > 0 ? nf(putV / callV, 2) : "—";
    $("fl-opt-iv").textContent = iv > 0 ? pctText(iv, 1) + (one ? "" : " · " + dl) : "—";
    // Open interest by strike within ±25 % of the price, merged into rows that fit.
    var lo = Math.min(S * 0.75, mp ? mp * 0.98 : Infinity), hi = Math.max(S * 1.25, mp * 1.02), byK = {}; rows.forEach(function (x) { if (x.k < lo || x.k > hi) return; var r = byK[x.k] || (byK[x.k] = [0, 0]); if (x.call) r[1] += x.oi; else r[0] += x.oi; });
    var strikes = Object.keys(byK).map(Number); if (!strikes.length) { msg(t.optNone); return; }
    var axW = 70, H = cv.h - 6, maxRows = Math.max(8, Math.floor(H / 9)), kmin = Math.min.apply(null, strikes), kmax = Math.max.apply(null, strikes), bucket = 0;
    var gaps = strikes.sort(function (a, b) { return a - b; }).slice(1).map(function (k, i) { return k - strikes[i]; }); bucket = Math.max(Math.min.apply(null, gaps.length ? gaps : [1]), niceStep((kmax - kmin) / maxRows));
    var R = {}; strikes.forEach(function (k) { var b = Math.round(k / bucket); var r = R[b] || (R[b] = [0, 0]); r[0] += byK[k][0]; r[1] += byK[k][1]; });
    var bks = Object.keys(R).map(Number), b0 = Math.min.apply(null, bks), b1 = Math.max.apply(null, bks), n = b1 - b0 + 1, rh = H / n, mx = 0;
    bks.forEach(function (b) { mx = Math.max(mx, R[b][0], R[b][1]); });
    var cw = null, pw = null; bks.forEach(function (b) { if (b * bucket >= S && (!cw || R[b][1] > R[cw][1])) cw = b; if (b * bucket <= S && (!pw || R[b][0] > R[pw][0])) pw = b; });
    var xm = (cv.w - axW) / 2, half = xm - 4;
    function Y(b) { return 3 + (b1 - b) * rh; }
    g.font = "10.5px Inter, system-ui, sans-serif"; g.textBaseline = "middle"; var every = Math.max(1, Math.ceil(13 / rh));
    for (var b = b0; b <= b1; b++) {
      var r = R[b], y = Y(b), h = Math.max(1, rh - 1);
      var z = zoneAt((b - 0.5) * bucket, (b + 0.5) * bucket); if (z) { g.fillStyle = z === "support" ? up : z === "resistance" ? down : gold; g.globalAlpha = 0.35; g.fillRect(cv.w - axW + 2, y, 3, h); g.globalAlpha = 1; }
      if (r) { g.fillStyle = down; g.globalAlpha = b === pw ? 0.95 : 0.6; g.fillRect(xm - r[0] / mx * half, y, r[0] / mx * half, h); g.fillStyle = up; g.globalAlpha = b === cw ? 0.95 : 0.6; g.fillRect(xm, y, r[1] / mx * half, h); g.globalAlpha = 1; }
      if ((b1 - b) % every === 0) { g.fillStyle = muted; g.textAlign = "left"; g.fillText(fmtPrice(b * bucket, 0), cv.w - axW + 8, y + h / 2); }
    }
    function hline(p, color, dash, label) { if (!(p >= (b0 - 0.5) * bucket && p <= (b1 + 0.5) * bucket)) return; var y = 3 + (b1 + 0.5 - p / bucket) * rh; g.strokeStyle = color; g.setLineDash(dash); g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, y); g.lineTo(cv.w - axW, y); g.stroke(); g.setLineDash([]); g.fillStyle = color; g.textAlign = "left"; g.fillText(label, 4, y < 14 ? y + 8 : y - 7); }
    g.strokeStyle = cssVar("--line"); g.beginPath(); g.moveTo(xm + 0.5, 0); g.lineTo(xm + 0.5, H); g.stroke();
    if (S) hline(S, fg, [3, 3], t.optPrice);
    if (mp) hline(mp, gold, [6, 3], t.optMp + (one ? "" : " (" + dl + ")"));
    g.textAlign = "start"; g.textBaseline = "alphabetic";
    $("fl-opt-note").textContent = fill(t.optNote, { cw: cw != null ? fmtPrice(cw * bucket, 0) : "—", pw: pw != null ? fmtPrice(pw * bucket, 0) : "—", oi: compact((callOi + putOi) * S) + " $", src: opt.src.join(" + ") });
  }

  function renderStatus() {
    var t = w(), box = $("fl-venues"); box.textContent = "";
    var any = false, wait = false;
    (mode === "all" ? ORDER : [mode]).forEach(function (id) {
      var v = venues[id]; if (!v) return;
      var s = document.createElement("span"); s.className = "vs " + v.status; s.title = NAME[id] + " · " + (t.status[v.status] || v.status);
      s.innerHTML = "<i></i>"; s.appendChild(document.createTextNode(NAME[id])); box.appendChild(s);
      if (v.status === "live") any = true; else if (v.status === "connecting") wait = true;
    });
    var live = $("fl-live"); live.className = "live " + (paused ? "paused" : any ? "on" : "wait");
    live.lastChild.textContent = paused ? t.paused : any ? t.live : t.connecting;
  }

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

  // ─── Lifecycle ───────────────────────────────────────────────────────────
  function start() {
    trades = []; secs = []; profile = {}; fpData = {}; tpo = { day: 0, src: null, periods: [], loading: false }; lsr = {}; lsrAt = 0; basisS = []; basisBack = []; opt = { at: 0, rows: [], src: [], spot: 0, exp: "", gen: opt.gen + 1 }; zs = null; liqs = []; oiS = []; heat = []; heatW = []; wideLast = {}; reach = {}; bigs = []; avgQ = {}; curTrades = {}; tradeRing = []; venueK = {}; wallMarks = []; lastMark = {}; started = Date.now(); paused = false;
    venues = MARKET === "futures" ? { binance: new BinanceF(base), okx: new OkxF(base), bybit: new BybitF(base) } : { binance: new Binance(base), okx: new Okx(base), coinbase: new Coinbase(base) };
    ORDER.forEach(function (id) { venues[id].connect(); });
    backfill(); if (MARKET === "futures") basisLoad();
    if (cvdX) xStart();
  }
  function stop() { ORDER.forEach(function (id) { if (venues[id]) venues[id].stop(); }); xStop(); }
  var hideTimer = null;
  // The flow keeps running in a background tab (no pause): coming back just redraws.
  document.addEventListener("visibilitychange", function () {
    if (!ladder || document.hidden) return;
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
    document.querySelectorAll("#fl-heat-vpd button").forEach(function (b) { b.textContent = fill(w().vpD, { d: b.dataset.d }); });
    var vdl = $("fl-heat-vpd"); if (vdl) vdl.setAttribute("aria-label", w().vpDays);
    var t = w();
    document.querySelectorAll("[data-fl]").forEach(function (el) { var v = t[el.dataset.fl]; if (typeof v === "string") el.textContent = v; });
    var all = document.querySelector('#fl-venue option[value="all"]'); if (all) all.textContent = MARKET === "futures" ? t.venueAllF : t.venueAll;
    if (MARKET === "futures") { var sb = document.querySelector('[data-fl="sub"]'); if (sb) sb.textContent = t.subF; var nt = document.querySelector('.fl-foot'); if (nt) nt.textContent = t.noteF; }
    var pr = $("fl-prem"); if (pr) pr.title = t.premTitle;
    var hb = $("fl-help-btn"); if (hb) hb.textContent = HELP[lang()].btn;
    document.querySelectorAll(".ed").forEach(function (ed) { ed.querySelector("select").title = t.editSize; ed.querySelector('[data-d="-1"]').title = t.editUp; ed.querySelector('[data-d="1"]').title = t.editDown; ed.querySelector("[data-x]").title = t.editHide; });
    if (layout) renderEditBar();
    document.querySelectorAll(".heat-legend .fut").forEach(function (e) { e.hidden = MARKET !== "futures"; });
    var hn = $("fl-heat-note"); if (hn) hn.textContent = fill(t.heatNote, { liq: MARKET === "futures" ? t.heatLiq : "" });
    var hf = $("fl-heat-fs"), hc = $("c-heat"); if (hf) hf.textContent = hc && hc.classList.contains("fs") ? t.heatExit : t.heatFull;
    document.title = "MarketLevelMap — " + (base ? base + " · " : "") + t.title;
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
      var t = w(), d = document.querySelector("#fl-lmap-d button[aria-pressed=true]");
      return (base || "") + " · " + t.lmap + " · " + t.futures + (d ? " · " + d.textContent.trim() : "") + (lm.src.length ? " · " + lm.src.join(" + ") : "") + " · " + stamp();
    };
    $("c-scan").pngTitle = function () {
      var t = w(), tf = document.querySelector("#sc-tf button[aria-pressed=true]"), name = document.querySelector("#c-scan h2>span:first-child");
      return (name ? name.textContent.trim() : "") + " · " + (MARKET === "futures" ? t.futures : t.spot) + (tf ? " · " + tf.textContent.trim() : "") + " · " + stamp();
    };
  }
  function boot() {
    var q = new URLSearchParams(location.search), asset = String(q.get("asset") || "BTCUSDT").toUpperCase().replace(/[^A-Z0-9]/g, "");
    var m = /^([A-Z0-9]{2,15})USDT$/.exec(asset);
    base = m ? m[1] : "";
    if (base) try { localStorage.setItem("mlm-flow-last", JSON.stringify({ asset: asset, market: MARKET })); } catch (e) {}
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
      buildDom(); start(); setInterval(render, 250); setupHeat(); setupLmap(); setupHelp();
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
    document.documentElement.dataset.market = MARKET;
    $("fl-market").querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.m === MARKET));
      b.addEventListener("click", function () { if (b.dataset.m !== MARKET) location.search = "?asset=" + encodeURIComponent(asset) + (b.dataset.m === "futures" ? "&market=futures" : ""); });
    });
    var sel = $("fl-venue"); sel.textContent = "";
    ["all"].concat(ORDER).forEach(function (id) { var o = document.createElement("option"); o.value = id; o.textContent = id === "all" ? (fut ? w().venueAllF : w().venueAll) : NAME[id]; sel.appendChild(o); });
    $("ff-ctx").hidden = !fut; $("ff-panels").hidden = !fut;
    setupBoard();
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
    "vp": { tr: "hacim-profili", en: "volume-profile", ntr: "Hacim profili", nen: "Volume profile" }
  };
  var HELP_LIB = { heat: ["heatmap"], book: ["order-book"], tape: ["cvd"], cvd: ["cvd"], depth: ["order-book"], vp: ["vp"], fund: ["funding", "oi"], liq: ["liq"], lmap: ["lmap", "liq"] };
  var HELP_OF = { "c-heat": "heat", "c-book": "book", "c-tape": "tape", "c-cvd": "cvd", "c-depth": "depth", "c-vp": "vp", "c-zf": "zf", "c-fund": "fund", "c-liq": "liq", "c-lmap": "lmap", "c-fp": "fp", "c-tpo": "tpo", "c-lsb": "lsb", "c-opt": "opt" };
  function openHelp(key) {
    var h = HELP[lang()], dlg = $("fl-help"), body = $("fl-help-body");
    $("fl-help-title").textContent = h.title; $("fl-help-close").textContent = h.close; $("fl-help-foot").textContent = h.foot;
    body.textContent = "";
    h.s.forEach(function (x) {
      if (MARKET === "futures" ? x[0] === "prem" : x[0] === "fund" || x[0] === "liq" || x[0] === "lmap") return;
      var sec = document.createElement("section"); sec.id = "help-" + x[0];
      var t = document.createElement("h3"); t.textContent = x[1]; var p = document.createElement("p"); p.textContent = x[2];
      sec.appendChild(t); sec.appendChild(p);
      (HELP_LIB[x[0]] || []).forEach(function (id) {
        var lib = LIB[id]; if (!lib) return;
        var a = document.createElement("a"); a.className = "help-lib"; a.href = (lang() === "tr" ? "/tr/kutuphane/" : "/en/library/") + lib[lang()] + "/"; a.target = "_blank"; a.rel = "noopener";
        a.textContent = (lang() === "tr" ? "Kütüphanede: " : "In the library: ") + lib["n" + lang()] + " →"; sec.appendChild(a);
      });
      body.appendChild(sec);
    });
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute("open", "");
    var target = key && $("help-" + key);
    body.querySelectorAll("section").forEach(function (x) { x.classList.toggle("hl", x === target); });
    if (target) target.scrollIntoView({ block: "start" }); else body.scrollTop = 0;
  }
  function setupHelp() {
    var btn = $("fl-help-btn"); btn.hidden = false;
    btn.addEventListener("click", function () { openHelp(); });
    Object.keys(HELP_OF).forEach(function (id) {
      var card = $(id), span = card && card.querySelector("h2>span:first-child"); if (!span) return;
      var q = document.createElement("button"); q.type = "button"; q.className = "q"; q.textContent = "?"; q.setAttribute("aria-label", HELP[lang()].btn);
      q.addEventListener("click", function () { openHelp(HELP_OF[id]); }); span.parentNode.insertBefore(q, span.nextSibling);
    });
    var pr = $("fl-prem"); if (pr) { var q = document.createElement("button"); q.type = "button"; q.className = "q"; q.textContent = "?"; q.addEventListener("click", function () { openHelp("prem"); }); pr.appendChild(q); }
    $("fl-help-close").addEventListener("click", function () { var d = $("fl-help"); if (d.close) d.close(); else d.removeAttribute("open"); });
    $("fl-help").addEventListener("click", function (e) { if (e.target === this && this.close) this.close(); });
  }
  // ─── Custom layout ───────────────────────────────────────────────────────
  // Every panel is a card on a 4-column board (one unit = 360 px high). The visitor orders, sizes (within the sizes
  // that suit the panel) and hides panels; the layout is kept in localStorage per market. Holes stay holes (no
  // automatic packing), so the order is always the visitor's. Tablets use 2 columns, phones 1 (sizes ignored).
  var PANELS = {
    heat: { id: "c-heat", sizes: ["2x1", "3x1", "4x1", "2x2", "3x2", "4x2"] },
    depth: { id: "c-depth", sizes: ["1x1", "1x2", "2x1", "2x2"] },
    cvd: { id: "c-cvd", sizes: ["1x1", "1x2", "2x1", "2x2"] },
    vp: { id: "c-vp", sizes: ["1x1", "1x2", "2x1"] },
    liq: { id: "c-liq", sizes: ["1x1", "1x2", "2x1"], fut: true },
    lmap: { id: "c-lmap", sizes: ["2x1", "3x1", "4x1", "2x2", "3x2", "4x2"], fut: true },
    book: { id: "c-book", sizes: ["1x1", "1x2", "2x2"] },
    tape: { id: "c-tape", sizes: ["1x1", "1x2", "2x1", "2x2"] },
    zf: { id: "c-zf", sizes: ["1x1", "1x2", "2x1"] },
    fund: { id: "c-fund", sizes: ["2x1", "2x2", "4x1"], fut: true },
    scan: { id: "c-scan", sizes: ["2x1", "3x1", "4x1", "2x2", "3x2", "4x2"] },
    big: { id: "c-big", sizes: ["1x1", "1x2", "2x1", "2x2"] },
    fp: { id: "c-fp", sizes: ["2x1", "3x1", "4x1", "2x2", "3x2", "4x2", "1x1", "1x2"] },
    tpo: { id: "c-tpo", sizes: ["1x1", "1x2", "2x1", "2x2"] },
    lsb: { id: "c-lsb", sizes: ["1x1", "1x2", "2x1", "2x2"], fut: true },
    opt: { id: "c-opt", sizes: ["1x1", "1x2", "2x1", "2x2"] }
  };
  var DEFAULTS = {
    spot: [["heat", "3x2"], ["vp", "1x1"], ["cvd", "1x1"], ["depth", "1x1"], ["tape", "1x1"], ["book", "1x1"], ["zf", "2x1"], ["big", "2x1"], ["scan", "4x1"], ["fp", "3x1"], ["tpo", "1x1"], ["opt", "2x1"]],
    futures: [["heat", "3x2"], ["vp", "1x1"], ["cvd", "1x1"], ["depth", "1x1"], ["tape", "1x1"], ["book", "1x1"], ["liq", "1x1"], ["zf", "1x1"], ["fund", "2x1"], ["scan", "2x2"], ["big", "2x2"], ["lmap", "4x2"], ["fp", "3x1"], ["tpo", "1x1"], ["lsb", "2x1"], ["opt", "2x1"]]
  };
  var layout = null, LKEY = "mlm-flow-layout-" + MARKET;
  function panelKeys() { return Object.keys(PANELS).filter(function (k) { return !PANELS[k].fut || MARKET === "futures"; }); }
  // v2: the heatmap is two rows high by default (its wide price range needs the height); a layout saved before that
  // with a one-row heatmap gets the second row once, and keeps whatever the visitor chooses after.
  var LAYOUT_V = 2;
  function defaultLayout() { return { v: LAYOUT_V, items: DEFAULTS[MARKET].map(function (x) { return { k: x[0], s: x[1] }; }), hidden: [] }; }
  function loadLayout() {
    var l = null; try { l = JSON.parse(localStorage.getItem(LKEY) || "null"); } catch (e) {}
    var keys = panelKeys(), seen = {}, out = { v: LAYOUT_V, items: [], hidden: [] };
    if (l && Array.isArray(l.items)) {
      l.items.forEach(function (x) { if (x && keys.indexOf(x.k) > -1 && !seen[x.k]) { seen[x.k] = 1; out.items.push({ k: x.k, s: PANELS[x.k].sizes.indexOf(x.s) > -1 ? x.s : defSize(x.k) }); } });
      (l.hidden || []).forEach(function (k) { if (keys.indexOf(k) > -1 && !seen[k]) { seen[k] = 1; out.hidden.push(k); } });
    } else return defaultLayout();
    keys.forEach(function (k) { if (!seen[k]) out.items.push({ k: k, s: defSize(k) }); }); // panels added in a later version
    if ((l.v || 1) < 2) out.items.forEach(function (x) { if (x.k === "heat" && /x1$/.test(x.s)) x.s = x.s.replace(/x1$/, "x2"); });
    return out;
  }
  function defSize(k) { var d = DEFAULTS[MARKET].filter(function (x) { return x[0] === k; })[0]; return d ? d[1] : PANELS[k].sizes[0]; }
  function saveLayout() { try { localStorage.setItem(LKEY, JSON.stringify(layout)); } catch (e) {} }
  function boardCols() { return matchMedia("(min-width: 1101px)").matches ? 4 : matchMedia("(min-width: 641px)").matches ? 2 : 1; }
  function applyLayout() {
    var board = $("fl-board"), cols = boardCols();
    board.classList.toggle("one", cols === 1);
    layout.items.forEach(function (it) {
      var c = $(PANELS[it.k].id), wh = it.s.split("x"), wv = +wh[0], hv = +wh[1];
      board.appendChild(c); c.hidden = false;
      c.style.gridColumn = "span " + Math.min(wv, cols); c.style.gridRow = cols === 1 ? "auto" : "span " + hv;
      var sel = c.querySelector(".ed select"); if (sel) sel.value = it.s;
    });
    layout.hidden.forEach(function (k) { var c = $(PANELS[k].id); board.appendChild(c); c.hidden = true; });
    renderEditBar(); watchCards(); dirty = true;
    // Hidden panels listen to nothing: the scanner opens its feeds only for the panels shown.
    if (window.MLMScanner && MLMScanner.setActive) MLMScanner.setActive(layout.hidden.indexOf("scan") < 0, layout.hidden.indexOf("big") < 0);
    setTimeout(function () { render(); drawHeat(); if (MARKET === "futures") drawOi(); }, 30);
  }
  function move(k, dir) {
    var i = layout.items.map(function (x) { return x.k; }).indexOf(k), j = i + dir; if (i < 0 || j < 0 || j >= layout.items.length) return;
    var x = layout.items[i]; layout.items[i] = layout.items[j]; layout.items[j] = x; saveLayout(); applyLayout();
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
  function panelName(k) { var c = $(PANELS[k].id), sp = c && c.querySelector("h2>span:first-child"); return sp ? sp.textContent.trim() : k; }
  function setupBoard() {
    var board = document.createElement("div"); board.id = "fl-board"; board.className = "board";
    var anchor = $("c-heat"); anchor.parentNode.insertBefore(board, anchor);
    panelKeys().forEach(function (k) {
      var c = $(PANELS[k].id); c.dataset.panel = k;
      // Edit tools (shown only in edit mode): drag handle, size, earlier/later, hide.
      var ed = document.createElement("div"); ed.className = "ed";
      ed.innerHTML = '<span class="grip" draggable="true" title="⠿">⠿</span><select></select><button type="button" data-d="-1">↑</button><button type="button" data-d="1">↓</button><button type="button" data-x="1">×</button>';
      var sel = ed.querySelector("select");
      PANELS[k].sizes.forEach(function (sz) { var o = document.createElement("option"); o.value = sz; o.textContent = sz.replace("x", "×"); sel.appendChild(o); });
      sel.addEventListener("change", function () { layout.items.forEach(function (it) { if (it.k === k) it.s = sel.value; }); saveLayout(); applyLayout(); });
      ed.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        if (b.dataset.d) move(k, +b.dataset.d);
        else if (b.dataset.x) { layout.items = layout.items.filter(function (x) { return x.k !== k; }); layout.hidden.push(k); saveLayout(); applyLayout(); }
      });
      var grip = ed.querySelector(".grip");
      grip.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", k); e.dataTransfer.effectAllowed = "move"; c.classList.add("dragging"); });
      grip.addEventListener("dragend", function () { c.classList.remove("dragging"); });
      c.addEventListener("dragover", function (e) { if (board.classList.contains("editing")) { e.preventDefault(); c.classList.add("drop"); } });
      c.addEventListener("dragleave", function () { c.classList.remove("drop"); });
      c.addEventListener("drop", function (e) {
        e.preventDefault(); c.classList.remove("drop");
        var from = e.dataTransfer.getData("text/plain"); if (!from || from === k) return;
        var keys = layout.items.map(function (x) { return x.k; }), it = layout.items[keys.indexOf(from)]; if (!it) return;
        layout.items.splice(keys.indexOf(from), 1); layout.items.splice(layout.items.map(function (x) { return x.k; }).indexOf(k), 0, it);
        saveLayout(); applyLayout();
      });
      c.insertBefore(ed, c.firstChild);
    });
    layout = loadLayout(); applyLayout();
    // Every card is on the board now; the old containers are empty. Spot-only or futures-only cards that are not
    // panels of this market go with them.
    [".fl-grid", "#ff-panels"].forEach(function (q) { var e = document.querySelector(q); if (e) e.remove(); });
    var eb = $("fl-edit");
    eb.hidden = false;
    eb.addEventListener("click", function () { var on = !board.classList.contains("editing"); board.classList.toggle("editing", on); $("fl-editbar").hidden = !on; eb.setAttribute("aria-pressed", String(on)); });
    $("fl-edit-done").addEventListener("click", function () { board.classList.remove("editing"); $("fl-editbar").hidden = true; eb.setAttribute("aria-pressed", "false"); });
    $("fl-edit-reset").addEventListener("click", function () { try { localStorage.removeItem(LKEY); } catch (e) {} layout = defaultLayout(); applyLayout(); });
    var lastCols = boardCols();
    window.addEventListener("resize", function () { var c2 = boardCols(); if (c2 !== lastCols) { lastCols = c2; applyLayout(); } });
  }
  window.MLMFlow = { _state: function () { return { layout: layout, wallMarks: wallMarks, venues: venues, trades: trades, secs: secs, zones: zones, step: step, liqs: liqs, oiS: oiS, market: MARKET, heat: heat, heatW: heatW, heatStepW: heatStepW, reach: reach, bigs: bigs, heatStep: heatStep }; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
