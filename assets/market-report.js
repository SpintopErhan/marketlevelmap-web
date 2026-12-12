/* Market map report (README "Market map page"): three sections of the market map page drawn in the browser from the
   site's daily candles (data.marketlevelmap.com/candles/<PAIR>/1d/, this year's file and last year's; rows
   [openSec, open, high, low, close, volume, EMA20, EMA50, EMA200]):
   - #ozet     week summary: plain sentences with context: last week and the month so far (/api/closed-changes and the
               candles), how much of the market is above its 200-day average now and a month ago, which coins did
               better or worse than BTC, how much BTC swings, the BTC/ETH ETF flows with their streak and size
               (/api/etf-flows?asset=BTC|ETH) and what the market prices for the next Fed meeting (/api/fed).
   - #rotasyon relative strength map: each crypto asset against BTC, x = 30-day change vs BTC, y = 7-day change vs BTC
               ((1 + asset) / (1 + BTC) − 1). One chosen coin's path over the last three weeks is drawn with arrows,
               week by week, and told in words under the map.
   - #oynaklik volatility: annualised standard deviation of daily log returns over 30 and 90 days (×√365, stocks ×√252),
               the typical daily move, and where today's 30-day figure stands in the asset's own last year.
   Descriptions only. All figures use closed daily candles; the date of the last one is shown. Needs MarketUI; the
   sections get "Download image" through data-png. */
(function () {
  "use strict";
  var CANDLES = "https://data.marketlevelmap.com/candles/", DAY = 86400;
  var WORDS = {
    en: {
      sumTitle: "Week summary", sumSub: "Written from the figures on this page · daily candles up to {d}",
      wkSame: "Last week ({r}) BTC {verb} {b} and ETH {e}.", wkMixed: "Last week ({r}) BTC {vb} {b}, while ETH {ve} {e}.",
      gain: "gained", lose: "lost",
      wkMostDown: "Most of the market fell with them: {d} of {m} crypto assets ended the week lower.",
      wkMostUp: "Most of the market rose: {u} of {m} crypto assets ended the week higher.",
      wkSplit: "The market was split: {u} of {m} crypto assets rose and {d} fell.",
      mtd: "Since the start of {mo}, BTC is {v} {dir}.", mtdDown: "down", mtdUp: "up",
      brWeak: "The weakness is broad, not limited to a few coins: only {n} of {m} crypto assets close above their long-term (200-day) average{names}. A month ago it was {n0}.",
      brNone: "The weakness is broad, not limited to a few coins: none of the {m} crypto assets closes above its long-term (200-day) average. A month ago {n0} did.", brStrong: "Most of the market is in an uptrend: {n} of {m} crypto assets close above their 200-day average (a month ago: {n0}).",
      brMixed: "The market is mixed: {n} of {m} crypto assets close above their 200-day average (a month ago: {n0}).",
      rot: "Over the past month {k} of {m} coins did worse than BTC.", rotUp: "Best against BTC: {up}.", rotDown: "Furthest behind: {down}.",
      rotBetter: "{v} better", rotWorse: "{v} worse",
      volHigh: "Prices are swinging harder than usual: BTC moved about ±{d} a day over the last 30 days, one of its most volatile stretches of the past year.",
      volMid: "BTC's swings are at a usual level: about ±{d} a day over the last 30 days.",
      volLow: "Prices are calm: BTC moved only about ±{d} a day over the last 30 days, among its quietest stretches of the past year.",
      etfOutRun: "Money has left the US spot BTC ETFs for {k} trading days in a row.", etfInRun: "Money has flowed into the US spot BTC ETFs for {k} trading days in a row.",
      etfOutOne: "On the last trading day ({d}) {v} left the US spot BTC ETFs.", etfInOne: "On the last trading day ({d}) {v} went into the US spot BTC ETFs.",
      etf5Out: "Over five days {v} was taken out, about {p} of what the funds hold.", etf5In: "Over five days {v} came in, about {p} of what the funds hold.",
      etfMaxOut: "That is the largest five-day outflow of the past three months.", etfMaxIn: "That is the largest five-day inflow of the past three months.",
      etfTypical: "For comparison, a typical five days in the past three months moved {v}.",
      ethSame: "The ETH ETFs went the same way: {v} {dir} over five days.", ethOther: "The ETH ETFs went the other way: {v} {dir} over five days.",
      dirOut: "out", dirIn: "in",
      fedHold: "The market prices the Fed holding rates at {r} at its {d} meeting{sure} ({p}).",
      fedMove: "The market prices the Fed {verb} rates by {bp} to {r} at its {d} meeting{sure} ({p}).",
      raising: "raising", cutting: "cutting", sure90: " as almost certain", sure65: " as likely", sureLow: " as the most likely outcome, though far from certain",
      sumNote: "A description of what happened, not a forecast or advice.", copyText: "Copy text", copied: "Copied", copyFail: "Could not copy", arcLink: "Archive", copyHead: "Week summary · {r}",
      rotTitle: "Relative strength map", rotSub: "Crypto against BTC · 30 days and 7 days",
      rotX: "Last 30 days vs BTC", rotY: "Last 7 days vs BTC", qLead: "Leading", qWeak: "Weakening", qLag: "Lagging", qImp: "Improving",
      rotPick: "Coin to follow", rotPath: "{c} week by week: {q}",
      wAgo: "{n} weeks ago", wAgo1: "1 week ago", today: "Today",
      pLead: "better than BTC both over the month and in that week", pWeak: "ahead of BTC over the month but behind in that week",
      pLag: "behind BTC both over the month and in that week", pImp: "behind BTC over the month but ahead in that week",
      nLead: "better than BTC both over the month and this week", nWeak: "ahead of BTC over the month but behind this week",
      nLag: "behind BTC both over the month and this week", nImp: "behind BTC over the month but ahead this week",
      rowVals: "month {x} · week {y}",
      rotNote: "Each dot is a coin. Right of the centre line: did better than BTC over the last 30 days; above it: did better over the last 7 days. The arrows show where the chosen coin stood 3, 2 and 1 weeks ago and where it is today; click a dot or pick a coin to follow it. It describes the past, not what comes next.",
      shareWarn: "In the last 20 trading days this token was {p} off its real share at the close ({d}): it trades little and can lag or drift.",
      voTitle: "Volatility", voSub: "How far prices move in a day",
      voLo: "L", voHi: "H", voAsset: "Asset", voDay: "Daily (30 days)", vo90: "Daily (3 months)", voMax: "Roughest day (30 days)", voRange: "L–H close (30 days)", voRank: "Vs its last year",
      voLow: "calm", voMid: "usual", voHigh: "rough",
      voNote: "Daily: how far the price typically moves up or down in one day (the standard deviation of daily changes). ZEC at ±6% means an ordinary ZEC day moves about 6% up or down; BTC at ±2.4% about 2.4%. 3 months: the same over 90 days, to see whether the swings grew or calmed. Roughest day: the largest single daily change of the last 30 days, with the close before and after. L–H close: how far apart the lowest (L) and highest (H) daily close of the last 30 days are, with their days. The bar compares each asset with itself: where today's usual day stands among its own past year (left = its calmest, right = its roughest), so a coin that always swings hard can read usual. Tokenized stocks (weekdays only) are the on-chain token prices; they follow the real shares closely (checked daily against the official close, SoSoValue); ⚠ marks a token that was more than 1% off its share on one of the last 20 trading days.",
      scTitle: "Stablecoins", scSub: "Dollars waiting on the crypto side · SoSoValue · last day {d}",
      scTotal: "Total value", sc7: "7 days", sc30: "30 days", sc365: "1 year", scFlow7: "Fiat-backed net inflow, 7 days", scFlow30: "30 days",
      scChart: "Total stablecoin value", scFlows: "Daily net inflow into fiat-backed stablecoins (last 90 days)",
      scCoin: "Coin", scCap: "Value", scShare: "Share", scCh30: "30-day change",
      scNote: "Stablecoins are tokens pegged to the dollar (USDT, USDC …). Their total value is read as the dollars standing ready on the crypto side: when it grows, new money is coming in; when it shrinks, money is leaving or being turned back into dollars. Net inflow: new fiat-backed stablecoins issued minus those redeemed in a day (USD-pegged coins worth over $100M). Data: SoSoValue.",
      scUnavailable: "Stablecoin data could not be loaded.",
      sumSc: "Stablecoins are worth {t} in total; over the last 30 days that is {dir} {v} ({p}).", scUp: "up", scDown: "down",
      sumScFlow: "Fiat-backed stablecoins saw a net {dir} of {v} over the last 7 days.", scIn: "inflow", scOut: "outflow",
      loading: "Loading candles…", none: "Not enough candle data.", gold: "Gold", stocks: "Tokenized stocks", crypto: "Crypto",
      last: "Last close {d}"
    },
    tr: {
      sumTitle: "Haftanın özeti", sumSub: "Bu sayfadaki verilerden yazıldı · {d} tarihine kadarki günlük mumlar",
      wkSame: "Geçen hafta ({r}) BTC {b}, ETH {e} değer {verb}.", wkMixed: "Geçen hafta ({r}) BTC {b} değer {vb}, ETH ise {e} değer {ve}.",
      gain: "kazandı", lose: "kaybetti",
      wkMostDown: "Piyasanın çoğu da düştü: {m} kripto varlıktan {d} tanesi haftayı düşüşle kapattı.",
      wkMostUp: "Piyasanın çoğu yükseldi: {m} kripto varlıktan {u} tanesi haftayı yükselişle kapattı.",
      wkSplit: "Piyasa ikiye bölündü: {m} kripto varlıktan {u} tanesi yükseldi, {d} tanesi düştü.",
      mtd: "{mo} başından bu yana BTC'nin {dir} {v}.", mtdDown: "kaybı", mtdUp: "kazancı",
      brWeak: "Zayıflık tek tük coinlerde değil, piyasanın genelinde: {m} kripto varlıktan yalnız {n} tanesi uzun vadeli (200 günlük) ortalamasının üstünde kapanıyor{names}. Bir ay önce bu sayı {n0} idi.",
      brNone: "Zayıflık tek tük coinlerde değil, piyasanın genelinde: {m} kripto varlıktan hiçbiri uzun vadeli (200 günlük) ortalamasının üstünde kapanmıyor. Bir ay önce {n0} tanesi üstündeydi.", brStrong: "Piyasanın büyük kısmı yükseliş eğiliminde: {m} kripto varlıktan {n} tanesi 200 günlük ortalamasının üstünde kapanıyor (bir ay önce {n0}).",
      brMixed: "Piyasa karışık: {m} kripto varlıktan {n} tanesi 200 günlük ortalamasının üstünde kapanıyor (bir ay önce {n0}).",
      rot: "Son bir ayda {m} coinden {k} tanesi BTC'den daha kötü gitti.", rotUp: "BTC'ye göre en iyi gidenler: {up}.", rotDown: "En geride kalanlar: {down}.",
      rotBetter: "BTC'den {v} daha iyi", rotWorse: "BTC'den {v} daha kötü",
      volHigh: "Fiyatlar alışılandan sert dalgalanıyor: BTC son 30 günde günde ortalama ±{d} hareket etti; bu, son bir yılın en oynak dönemlerinden biri.",
      volMid: "BTC'nin dalgalanması olağan düzeyde: son 30 günde günde ortalama ±{d} hareket etti.",
      volLow: "Fiyatlar sakin: BTC son 30 günde günde ortalama yalnız ±{d} hareket etti; son bir yılın en durgun dönemlerinden biri.",
      etfOutRun: "ABD'deki spot BTC ETF'lerinden {k} işlem günüdür üst üste para çıkıyor.", etfInRun: "ABD'deki spot BTC ETF'lerine {k} işlem günüdür üst üste para giriyor.",
      etfOutOne: "Son işlem gününde ({d}) ABD'deki spot BTC ETF'lerinden {v} çıktı.", etfInOne: "Son işlem gününde ({d}) ABD'deki spot BTC ETF'lerine {v} girdi.",
      etf5Out: "Son beş günde toplam {v} çekildi; bu, fonlardaki varlığın yaklaşık {p} kadarı.", etf5In: "Son beş günde toplam {v} girdi; bu, fonlardaki varlığın yaklaşık {p} kadarı.",
      etfMaxOut: "Bu, son üç ayın en büyük beş günlük çıkışı.", etfMaxIn: "Bu, son üç ayın en büyük beş günlük girişi.",
      etfTypical: "Karşılaştırma için: son üç ayda sıradan bir beş günlük dönemde akış {v} civarındaydı.",
      ethSame: "ETH ETF'lerinde de yön aynı: beş günde {v} {dir}.", ethOther: "ETH ETF'lerinde ise yön ters: beş günde {v} {dir}.",
      dirOut: "çıkış", dirIn: "giriş",
      fedHold: "Piyasa, Fed'in {d} toplantısında faizi {r} aralığında sabit tutmasını{sure} ({p}).",
      fedMove: "Piyasa, Fed'in {d} toplantısında faizi {bp} {verb} {r} aralığına çekmesini{sure} ({p}).",
      raising: "artırarak", cutting: "indirerek", sure90: " neredeyse kesin görüyor", sure65: " güçlü bir olasılık olarak görüyor", sureLow: " en olası sonuç olarak görüyor ama emin değil",
      sumNote: "Olanların tarifidir; tahmin ya da tavsiye değildir.", copyText: "Yazıyı kopyala", copied: "Kopyalandı", copyFail: "Kopyalanamadı", arcLink: "Arşiv", copyHead: "Haftanın özeti · {r}",
      rotTitle: "Göreli güç haritası", rotSub: "Kripto varlıklar BTC'ye göre · 30 gün ve 7 gün",
      rotX: "Son 30 günde BTC'ye göre", rotY: "Son 7 günde BTC'ye göre", qLead: "Önde", qWeak: "Zayıflıyor", qLag: "Geride", qImp: "Toparlanıyor",
      rotPick: "İzlenecek coin", rotPath: "{c} hafta hafta: {q}",
      wAgo: "{n} hafta önce", wAgo1: "1 hafta önce", today: "Bugün",
      pLead: "hem son ayda hem o hafta BTC'den iyiydi", pWeak: "son ayda BTC'den iyiydi ama o hafta geride kaldı",
      pLag: "hem son ayda hem o hafta BTC'nin gerisindeydi", pImp: "son ayda BTC'nin gerisindeydi ama o hafta BTC'den iyi gitti",
      nLead: "hem son ayda hem bu hafta BTC'den iyi", nWeak: "son ayda BTC'den iyi ama bu hafta geride",
      nLag: "hem son ayda hem bu hafta BTC'nin gerisinde", nImp: "son ayda BTC'nin gerisinde ama bu hafta BTC'den iyi",
      rowVals: "ay {x} · hafta {y}",
      rotNote: "Her nokta bir coin. Orta çizginin sağı: son 30 günde BTC'den iyi gitmiş; üstü: son 7 günde BTC'den iyi gitmiş. Oklar, seçilen coinin 3, 2 ve 1 hafta önce nerede olduğunu ve bugün nerede olduğunu gösterir; bir noktaya tıklayarak ya da listeden seçerek başka bir coini izleyebilirsiniz. Geçmişi tarif eder; sonrası için bir şey söylemez.",
      shareWarn: "Bu token son 20 işlem gününde borsa kapanışında gerçek hisseden {p} ayrıştı ({d}): az işlem görüyor, gecikebilir ya da sapabilir.",
      voTitle: "Oynaklık", voSub: "Fiyatların bir günde ne kadar hareket ettiği",
      voLo: "ED", voHi: "EY", voAsset: "Varlık", voDay: "Günlük (30 gün)", vo90: "Günlük (3 ay)", voMax: "En sert gün (30 gün)", voRange: "ED–EY kapanış (30 gün)", voRank: "Son bir yıla göre",
      voLow: "sakin", voMid: "olağan", voHigh: "sert",
      voNote: "Günlük: fiyatın bir günde tipik olarak ne kadar yukarı ya da aşağı gittiği (günlük değişimlerin standart sapması). ZEC için ±%6, sıradan bir ZEC gününde fiyatın yaklaşık %6 yukarı ya da aşağı gittiği anlamına gelir; BTC için ±%2,4 yaklaşık %2,4. 3 ay: aynı ölçü 90 gün için; dalgalanmanın arttığını mı azaldığını mı görmek için. En sert gün: son 30 gündeki en büyük tek günlük değişim, önceki ve sonraki kapanışla. ED–EY kapanış: son 30 gündeki en düşük (ED) ve en yüksek (EY) günlük kapanışın birbirinden ne kadar uzak olduğu, tarihleriyle. Çubuk her varlığı kendisiyle karşılaştırır: bugünkü sıradan günün, o varlığın son bir yılı içindeki yeri (sol = en sakin dönemi, sağ = en sert dönemi); bu yüzden hep sert dalgalanan bir coin «olağan» görünebilir. Tokenize hisselerde (yalnız hafta içi) zincir üstü token fiyatı kullanılır; gerçek hisseyi yakından izler (her gün resmi kapanışla karşılaştırılır, SoSoValue). ⚠ işareti, son 20 işlem gününden birinde gerçek hisseden %1'den fazla ayrışan tokeni gösterir.",
      scTitle: "Stabilcoinler", scSub: "Kripto tarafında bekleyen dolar · SoSoValue · son gün {d}",
      scTotal: "Toplam değer", sc7: "7 gün", sc30: "30 gün", sc365: "1 yıl", scFlow7: "Fiat destekli net giriş, 7 gün", scFlow30: "30 gün",
      scChart: "Stabilcoinlerin toplam değeri", scFlows: "Fiat destekli stabilcoinlere günlük net giriş (son 90 gün)",
      scCoin: "Coin", scCap: "Değer", scShare: "Pay", scCh30: "30 günlük değişim",
      scNote: "Stabilcoinler dolara sabitlenmiş tokenlardır (USDT, USDC …). Toplam değerleri, kripto tarafında harcanmaya hazır bekleyen dolar gibi okunur: artıyorsa piyasaya yeni para giriyor, azalıyorsa para çıkıyor ya da dolara geri çevriliyor demektir. Net giriş: bir günde yeni basılan fiat destekli stabilcoinlerden geri ödenenlerin çıkarılmasıyla bulunur (değeri 100 milyon $'ın üstündeki dolar sabitli coinler). Veri: SoSoValue.",
      scUnavailable: "Stabilcoin verisi yüklenemedi.",
      sumSc: "Stabilcoinlerin toplam değeri {t}; son 30 günde {v} {dir} ({p}).", scUp: "arttı", scDown: "azaldı",
      sumScFlow: "Fiat destekli stabilcoinlerde son 7 günde net {v} {dir} oldu.", scIn: "giriş", scOut: "çıkış",
      loading: "Mumlar yükleniyor…", none: "Yeterli mum verisi yok.", gold: "Altın", stocks: "Tokenize hisseler", crypto: "Kripto",
      last: "Son kapanış {d}"
    }
  };
  var CSS = ".mr-box{padding:18px 20px;border:1px solid var(--line);border-radius:16px;background:var(--panel)}" +
    ".mr-sum p{margin:0 0 10px;line-height:1.65;font-size:15px}.mr-sum p:last-child{margin:0}.mr-sum .mr-fine{color:var(--muted);font-size:12.5px;margin-top:12px}" +
    ".mr-tools a.png-btn{text-decoration:none}.mr-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.mr-tools label{display:inline-flex;align-items:center;gap:8px;color:var(--muted);font-size:12.5px}" +
    ".mr-tools select{height:32px;padding:0 8px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--fg);font:600 13px Inter,system-ui,sans-serif}" +
    ".mr-svg{display:block;width:100%;overflow:visible}.mr-svg text{font:11px Inter,system-ui,sans-serif;fill:var(--muted)}.mr-svg .lab{fill:var(--fg);font-weight:600}.mr-svg .q{font-weight:700;font-size:12px;opacity:.7}.mr-svg .dot{cursor:pointer}.mr-svg .wk{font-size:10.5px;font-weight:700}" +
    ".mr-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 16px}.mr-kpi{padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--bg)}.mr-kpi small{display:block;color:var(--muted);font-size:11.5px;font-weight:600}.mr-kpi b{display:block;margin-top:2px;font-size:18px;font-variant-numeric:tabular-nums}.mr-kpi em{display:block;color:var(--muted);font-size:11.5px;font-style:normal;font-variant-numeric:tabular-nums}.mr-kpi .up,.mr-sc .up{color:var(--up)}.mr-kpi .down,.mr-sc .down{color:var(--down)}" +
    ".mr-warn{color:var(--cz);cursor:help}" +
    ".mr-h3{margin:14px 0 6px;font-size:13.5px;font-weight:600;color:var(--fg)}.mr-sc{margin-top:14px}.mr-sc small{color:var(--muted)}" +
    ".mr-note{margin:10px 0 0;color:var(--muted);font-size:12.5px;line-height:1.5}" +
    ".mr-path{margin:14px 0 0;padding:12px 0 0;border-top:1px solid var(--line)}.mr-path h3{margin:0 0 8px;font-size:14px}.mr-path ol{margin:0;padding:0;list-style:none;display:grid;gap:6px}" +
    ".mr-path li{display:grid;grid-template-columns:170px 112px minmax(0,1fr);gap:10px;align-items:baseline;font-size:13.5px;line-height:1.45}.mr-path li b{font-weight:600}.mr-path li small{color:var(--muted);font-size:12px;white-space:nowrap}" +
    ".mr-chip{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11.5px;font-weight:700;text-align:center}" +
    ".mr-scroll{overflow-x:auto}.mr-vscroll{max-height:520px;overflow:auto;overscroll-behavior:contain}" +
    ".mr-vscroll thead th{position:sticky;top:0;z-index:2;background:var(--panel)}.mr-vscroll td:first-child,.mr-vscroll th:first-child{position:sticky;left:0;z-index:1;background:var(--panel)}.mr-vscroll thead th:first-child{z-index:3}" +
    ".mr-vol{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.mr-vol th{color:var(--muted);font-weight:600;text-align:center;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}.mr-vol th:first-child,.mr-vol td:first-child{text-align:left}.mr-vol td{padding:6px 8px;text-align:center;white-space:nowrap;line-height:1.35;border-bottom:1px solid color-mix(in srgb,var(--line) 60%,transparent)}" +
    ".mr-vol .up{color:var(--up)}.mr-vol .down{color:var(--down)}.mr-vol small{color:var(--muted);font-size:11.5px}.mr-vol tr.gh td{padding:14px 8px 6px;color:var(--muted);font-size:11.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;text-align:left;border-bottom:1px solid var(--line)}.mr-vol .dm{font-weight:600}" +
    ".mr-pc{display:flex;align-items:center;gap:8px;justify-content:center}.mr-pc span{position:relative;width:120px;height:6px;border-radius:3px;background:linear-gradient(90deg,color-mix(in srgb,var(--up) 45%,transparent),color-mix(in srgb,var(--muted) 30%,transparent),color-mix(in srgb,var(--down) 55%,transparent))}.mr-pc span i{position:absolute;top:-4px;width:3px;height:14px;margin-left:-1px;border-radius:2px;background:var(--fg)}.mr-pc em{font-style:normal;min-width:52px;text-align:left;color:var(--muted);font-size:12px}" +
    "@media(max-width:640px){.mr-box{padding:14px}.mr-pc span{width:64px}.mr-vol .h90{display:none}.mr-path li{grid-template-columns:1fr auto;}.mr-path li span:last-child{grid-column:1/-1}}";

  var forceLang = null; // set while the summary is written in both languages for the archive
  function lang() { return forceLang || (document.documentElement.lang === "tr" ? "tr" : "en"); }
  function w() { return WORDS[lang()]; }
  function fill(s, o) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return o[k] != null ? o[k] : ""; }); }
  function esc(s) { return MarketUI.escape(String(s)); }
  function loc() { return lang() === "tr" ? "tr-TR" : "en-US"; }
  function nf(v, d) { return v.toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pct(v, d, signed) { // v as a fraction
    if (v == null || !isFinite(v)) return "–";
    var s = signed ? (v > 0.00005 ? "+" : v < -0.00005 ? "−" : "") : "", n = nf(Math.abs(v) * 100, d == null ? 1 : d);
    return lang() === "tr" ? s + "%" + n : s + n + "%";
  }
  function day(t, o) { return new Date(t * 1000).toLocaleDateString(loc(), Object.assign({ timeZone: "UTC", day: "numeric", month: "short" }, o || {})); }
  function cssVar(n, f) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f; }
  function base(s) { return MarketUI.baseOf(s); }
  // "2.3 billion $" / "2,3 milyar $", without a sign.
  function money(v) {
    var a = Math.abs(v), tr = lang() === "tr", u = tr ? [[1e9, " milyar"], [1e6, " milyon"]] : [[1e9, " billion"], [1e6, " million"]];
    for (var i = 0; i < u.length; i++) if (a >= u[i][0]) { var x = (a / u[i][0]).toLocaleString(loc(), { maximumFractionDigits: 1 }); return tr ? x + u[i][1] + " $" : "$" + x + u[i][1]; }
    return tr ? a.toLocaleString(loc(), { maximumFractionDigits: 0 }) + " $" : "$" + a.toLocaleString(loc(), { maximumFractionDigits: 0 });
  }

  // ─── Data ────────────────────────────────────────────────────────────────
  var S = { state: "loading", series: {}, crypto: [], stocks: [], gold: null, last: 0 };
  function getJson(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function load() {
    return getJson(CANDLES + "index.json").then(function (ix) {
      var pairs = (ix && ix.pairs) || {}, list = Object.keys(pairs).filter(function (p) { return /^[A-Z0-9]{2,20}$/.test(p) && pairs[p]["1d"]; });
      return Promise.all(list.map(function (p) {
        var tf = pairs[p]["1d"], b = CANDLES + encodeURIComponent(p) + "/1d/", prev = String(Number(tf.latest) - 1);
        var files = [getJson(b + "latest.json")];
        if ((tf.archives || []).indexOf(prev) > -1) files.push(getJson(b + prev + ".json"));
        return Promise.all(files).then(function (fs) {
          var m = new Map();
          fs.forEach(function (f) { ((f && f.candles) || []).forEach(function (r) { if (Array.isArray(r) && Number(r[4]) > 0) m.set(Number(r[0]), { c: Number(r[4]), e200: Number(r[8]) || 0 }); }); });
          var days = Array.from(m.keys()).sort(function (a, c) { return a - c; });
          if (days.length > 30) S.series[p] = { m: m, days: days };
        });
      }));
    }).then(function () {
      var syms = Object.keys(S.series).sort(MarketUI.byPopularity);
      S.crypto = syms.filter(function (s) { return !MarketUI.isTokenized(s) && s !== "PAXGUSDT"; });
      S.stocks = syms.filter(MarketUI.isTokenized);
      S.gold = S.series.PAXGUSDT ? "PAXGUSDT" : null;
      var b = S.series.BTCUSDT; S.last = b ? b.days[b.days.length - 1] : 0;
      S.state = S.last ? "ok" : "none";
    }).catch(function () { S.state = "none"; });
  }
  // The close on day t, or (stocks, gaps) the last one within 4 days before.
  function closeOn(s, t) { var x = S.series[s]; if (!x) return null; for (var i = 0; i <= 4; i++) { var r = x.m.get(t - i * DAY); if (r) return r.c; } return null; }
  function change(s, t, n) { var a = closeOn(s, t), b = closeOn(s, t - n * DAY); return a && b ? a / b - 1 : null; }
  function vsBtc(s, t, n) { var a = change(s, t, n), b = change("BTCUSDT", t, n); return a == null || b == null ? null : (1 + a) / (1 + b) - 1; }
  function isWeekend(t) { var d = new Date(t * 1000).getUTCDay(); return d === 0 || d === 6; }
  function stdev(arr) { var n = arr.length; if (n < 2) return null; var m = 0; arr.forEach(function (v) { m += v; }); m /= n; var s = 0; arr.forEach(function (v) { s += (v - m) * (v - m); }); return Math.sqrt(s / (n - 1)); }
  // Annualised volatility of daily log returns over the n days ending at t (tokenized stocks: weekdays only).
  function vol(s, t, n) {
    var x = S.series[s], st = MarketUI.isTokenized(s), v = []; if (!x) return null;
    for (var d = t - (n - 1) * DAY; d <= t; d += DAY) { if (st && isWeekend(d)) continue; var a = x.m.get(d), b = x.m.get(d - DAY); if (a && b) v.push(Math.log(a.c / b.c)); }
    if (v.length < (st ? n * 5 / 7 : n) * 0.8) return null;
    var sd = stdev(v); return sd == null ? null : sd * Math.sqrt(st ? 252 : 365);
  }
  function perDay(s, annual) { return annual / Math.sqrt(MarketUI.isTokenized(s) ? 252 : 365); }
  // Crypto assets above their EMA200 on day t: { n, m, names }.
  function above200(t) {
    var n = 0, m = 0, names = [];
    S.crypto.forEach(function (s) { var r = S.series[s].m.get(t); if (!r || !(r.e200 > 0)) return; m++; if (r.c > r.e200) { n++; names.push(base(s)); } });
    return { n: n, m: m, names: names };
  }

  // ─── Relative strength map ──────────────────────────────────────────────
  var WEEKS = [3, 2, 1, 0], rotSel = null; // null: the coin whose path moved most (until the visitor picks one)
  try { var rs0 = localStorage.getItem("mlm-rot-coin"); if (rs0) rotSel = rs0; } catch (e) {}
  function rotPoint(s, t) { var x = vsBtc(s, t, 30), y = vsBtc(s, t, 7); return x == null || y == null ? null : { x: x, y: y, t: t }; }
  function rotation() {
    return S.crypto.filter(function (s) { return s !== "BTCUSDT"; }).map(function (s) {
      var path = WEEKS.map(function (k) { return rotPoint(s, S.last - 7 * k * DAY); });
      return path[path.length - 1] ? { s: s, p: path[path.length - 1], path: path } : null;
    }).filter(Boolean);
  }
  function quadrant(p) { return p.x >= 0 ? (p.y >= 0 ? "lead" : "weak") : (p.y >= 0 ? "imp" : "lag"); }
  var QK = { lead: "qLead", weak: "qWeak", lag: "qLag", imp: "qImp" };
  function qColors() { return { lead: cssVar("--up", "#3ccf91"), weak: cssVar("--cz", "#f0b45a"), lag: cssVar("--down", "#ef6b73"), imp: cssVar("--pa", "#8fb3cf") }; }
  function travel(a) { var d = 0, ps = a.path.filter(Boolean); for (var i = 1; i < ps.length; i++) d += Math.sqrt(Math.pow(ps[i].x - ps[i - 1].x, 2) + Math.pow(ps[i].y - ps[i - 1].y, 2)); return d; }
  function chosen(list) {
    var c = rotSel && list.filter(function (a) { return a.s === rotSel; })[0];
    return c || list.slice().sort(function (a, b) { return travel(b) - travel(a); })[0];
  }
  // Round tick values (2, 5, 10, 20 … %) on both sides of zero.
  function ticks(m) { var steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5], st = steps[steps.length - 1]; for (var i = 0; i < steps.length; i++) if (m / steps[i] <= 3) { st = steps[i]; break; } var out = []; for (var v = st; v < m * 0.98; v += st) { out.push(v, -v); } return out; }
  function drawRotation(box) {
    var t = w(), list = rotation(); if (!list.length) { box.textContent = t.none; return; }
    var sel = chosen(list), qc = qColors();
    var Wd = Math.max(300, box.clientWidth), H = Math.min(480, Math.max(340, Wd * 0.55)), L = 46, R = 14, T = 22, B = 34;
    var mx = 0.05, my = 0.03;
    list.forEach(function (a) { mx = Math.max(mx, Math.abs(a.p.x)); my = Math.max(my, Math.abs(a.p.y)); });
    sel.path.forEach(function (p) { if (p) { mx = Math.max(mx, Math.abs(p.x)); my = Math.max(my, Math.abs(p.y)); } });
    mx *= 1.12; my *= 1.18;
    var X = function (v) { return L + (Wd - L - R) * (v + mx) / (2 * mx); }, Y = function (v) { return T + (H - T - B) * (1 - (v + my) / (2 * my)); };
    var g = "";
    g += '<rect x="' + X(0) + '" y="' + T + '" width="' + (X(mx) - X(0)) + '" height="' + (Y(0) - T) + '" fill="' + qc.lead + '" opacity=".07"/>';
    g += '<rect x="' + L + '" y="' + Y(0) + '" width="' + (X(0) - L) + '" height="' + (Y(-my) - Y(0)) + '" fill="' + qc.lag + '" opacity=".07"/>';
    g += '<line x1="' + X(0) + '" x2="' + X(0) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--line)" stroke-width="1.5"/><line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="var(--line)" stroke-width="1.5"/>';
    [["lead", Wd - R - 6, T + 16, "end"], ["weak", Wd - R - 6, H - B - 8, "end"], ["lag", L + 6, H - B - 8, "start"], ["imp", L + 6, T + 16, "start"]].forEach(function (q) {
      g += '<text class="q" x="' + q[1] + '" y="' + q[2] + '" text-anchor="' + q[3] + '" style="fill:' + qc[q[0]] + '">' + esc(t[QK[q[0]]]) + "</text>";
    });
    ticks(mx).forEach(function (v) { g += '<text x="' + X(v) + '" y="' + (H - B + 15) + '" text-anchor="middle">' + esc(pct(v, 0, true)) + "</text>"; });
    ticks(my).forEach(function (v) { g += '<text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + esc(pct(v, 0, true)) + "</text>"; });
    g += '<text x="' + (Wd - R) + '" y="' + (H - 4) + '" text-anchor="end">' + esc(t.rotX) + " →</text>";
    g += '<text x="' + L + '" y="' + (T - 8) + '">↑ ' + esc(t.rotY) + "</text>";
    // The other coins, lighter while one is followed.
    var boxes = [];
    function free(r) { return r[0] >= L && r[2] <= Wd - R && r[1] >= T && r[3] <= H - B && !boxes.some(function (b) { return r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]; }); }
    function label(name, cx, cy, cls) {
      var lw = name.length * 6.6 + 2, tries = [[cx + 8, cy - 7, "start"], [cx - 8 - lw, cy - 7, "end"], [cx - lw / 2, cy - 22, "middle"], [cx - lw / 2, cy + 8, "middle"]];
      for (var i = 0; i < tries.length; i++) {
        var r = [tries[i][0], tries[i][1], tries[i][0] + lw, tries[i][1] + 14];
        if (free(r)) { boxes.push(r); var tx = tries[i][2] === "start" ? r[0] : tries[i][2] === "end" ? r[2] : r[0] + lw / 2; return '<text class="' + cls + '" x="' + tx + '" y="' + (r[1] + 11) + '" text-anchor="' + tries[i][2] + '">' + esc(name) + "</text>"; }
      }
      return "";
    }
    // The followed coin's path first (its points and week labels claim their room), drawn on top at the end.
    var pathSvg = "", pts = sel.path.map(function (p, i) { return p ? { p: p, k: WEEKS[i], cx: X(p.x), cy: Y(p.y) } : null; }).filter(Boolean);
    pts.forEach(function (q) { boxes.push([q.cx - 7, q.cy - 7, q.cx + 7, q.cy + 7]); });
    list.forEach(function (a) { if (a !== sel) boxes.push([X(a.p.x) - 6, Y(a.p.y) - 6, X(a.p.x) + 6, Y(a.p.y) + 6]); });
    var fg = cssVar("--fg", "#edf2f4");
    for (var i = 1; i < pts.length; i++) {
      var a0 = pts[i - 1], a1 = pts[i], dx = a1.cx - a0.cx, dy = a1.cy - a0.cy, len = Math.sqrt(dx * dx + dy * dy);
      if (len < 2) continue;
      var ux = dx / len, uy = dy / len, ex = a1.cx - ux * 9, ey = a1.cy - uy * 9;
      pathSvg += '<line x1="' + (a0.cx + ux * 6).toFixed(1) + '" y1="' + (a0.cy + uy * 6).toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="' + fg + '" stroke-width="2" opacity=".85"/>';
      pathSvg += '<path d="M' + (ex + ux * 2).toFixed(1) + " " + (ey + uy * 2).toFixed(1) + "L" + (ex - ux * 7 - uy * 5).toFixed(1) + " " + (ey - uy * 7 + ux * 5).toFixed(1) + "L" + (ex - ux * 7 + uy * 5).toFixed(1) + " " + (ey - uy * 7 - ux * 5).toFixed(1) + 'Z" fill="' + fg + '" opacity=".9"/>';
    }
    pts.forEach(function (q) {
      var c = qc[quadrant(q.p)], last = q.k === 0;
      pathSvg += '<circle cx="' + q.cx + '" cy="' + q.cy + '" r="' + (last ? 7.5 : 5) + '" fill="' + c + '" stroke="' + fg + '" stroke-width="' + (last ? 2 : 1.2) + '"/>';
      var lab = last ? base(sel.s) : q.k === 1 ? t.wAgo1 : fill(t.wAgo, { n: q.k });
      pathSvg += label(lab, q.cx, q.cy, last ? "lab" : "wk");
    });
    list.forEach(function (a) {
      if (a === sel) return;
      var c = qc[quadrant(a.p)], cx = X(a.p.x), cy = Y(a.p.y), name = base(a.s);
      g += '<g class="dot" data-coin="' + esc(a.s) + '" opacity=".55"><title>' + esc(name + " · " + t.rotX + " " + pct(a.p.x, 1, true) + " · " + t.rotY + " " + pct(a.p.y, 1, true)) + '</title><circle cx="' + cx + '" cy="' + cy + '" r="5.5" fill="' + c + '" stroke="var(--panel)" stroke-width="1.5"/>' + label(name, cx, cy, "lab") + "</g>";
    });
    g += pathSvg;
    // Under the map: the followed coin week by week, in words.
    var rows = sel.path.map(function (p, i) {
      if (!p) return "";
      var k = WEEKS[i], q = quadrant(p), when = k === 0 ? t.today : k === 1 ? t.wAgo1 : fill(t.wAgo, { n: k });
      var phrase = t[(k === 0 ? "n" : "p") + q.charAt(0).toUpperCase() + q.slice(1)];
      return '<li><span><b>' + esc(when) + "</b> <small>" + esc(day(p.t)) + '</small></span><span><span class="mr-chip" style="background:color-mix(in srgb,' + qc[q] + ' 22%,transparent);color:' + qc[q] + '">' + esc(t[QK[q]]) + "</span></span><span>" +
        esc(phrase) + ' <small>(' + esc(fill(t.rowVals, { x: pct(p.x, 1, true), y: pct(p.y, 1, true) })) + ")</small></span></li>";
    }).join("");
    var trail = sel.path.filter(Boolean).map(function (p) { return t[QK[quadrant(p)]]; }).join(" → ");
    box.innerHTML = '<svg class="mr-svg" viewBox="0 0 ' + Wd + " " + H + '" height="' + H + '">' + g + "</svg>" +
      '<div class="mr-path"><h3>' + esc(fill(t.rotPath, { c: base(sel.s), q: trail })) + "</h3><ol>" + rows + "</ol></div>";
  }
  function rotTools() {
    var list = S.state === "ok" ? rotation() : []; if (!list.length) return "";
    var sel = chosen(list).s;
    return '<label>' + esc(w().rotPick) + ' <select id="mr-rot-pick">' + list.map(function (a) { return '<option value="' + esc(a.s) + '"' + (a.s === sel ? " selected" : "") + ">" + esc(base(a.s) + " · " + MarketUI.nameOf(a.s)) + "</option>"; }).join("") + "</select></label>";
  }
  function follow(s) { rotSel = s; try { localStorage.setItem("mlm-rot-coin", s); } catch (e) {} render("rotasyon"); }

  // ─── Volatility ─────────────────────────────────────────────────────────
  function volRank(s) {
    var now = vol(s, S.last, 30); if (now == null) return null;
    var hist = [];
    for (var d = S.last - 365 * DAY; d < S.last; d += DAY) { var v = vol(s, d, 30); if (v != null) hist.push(v); }
    if (hist.length < 120) return { now: now, pc: null };
    var below = hist.filter(function (v) { return v < now; }).length;
    return { now: now, pc: below / hist.length };
  }
  // The largest single daily change of the last 30 days (with its day) and the distance from the lowest to the highest
  // daily close in that time.
  function extremes(s) {
    var x = S.series[s], st = MarketUI.isTokenized(s), big = null, lo = null, hi = null;
    for (var d = S.last - 29 * DAY; d <= S.last; d += DAY) {
      var a = x.m.get(d), b = x.m.get(d - DAY);
      if (a) { if (!lo || a.c < lo.c) lo = { c: a.c, t: d }; if (!hi || a.c > hi.c) hi = { c: a.c, t: d }; }
      if (a && b && !(st && isWeekend(d))) { var r = a.c / b.c - 1; if (!big || Math.abs(r) > Math.abs(big.r)) big = { r: r, t: d, from: b.c, to: a.c }; }
    }
    return { big: big, lo: lo, hi: hi, range: lo && hi ? hi.c / lo.c - 1 : null };
  }
  var volCache = null, shareCheck = null;
  function volRows() {
    if (volCache && volCache.last === S.last) return volCache.rows;
    // Tokenized stocks back since 1 Dec 2026: compared with the real shares their tokens follow closely; one that drifted
    // from its share lately is marked (/api/share-check).
    var rows = S.crypto.concat(S.gold ? [S.gold] : [], S.stocks).map(function (s) { var r = volRank(s); return r ? Object.assign({ s: s, v30: r.now, v90: vol(s, S.last, 90), pc: r.pc }, extremes(s)) : null; }).filter(Boolean);
    var grp = function (s) { return s === S.gold ? 1 : MarketUI.isTokenized(s) ? 2 : 0; };
    rows.sort(function (a, b) { return grp(a.s) - grp(b.s) || b.v30 - a.v30; });
    volCache = { last: S.last, rows: rows };
    return rows;
  }
  function level(pc) { var t = w(); return pc == null ? "" : pc < 0.25 ? t.voLow : pc > 0.75 ? t.voHigh : t.voMid; }
  function drawVol(box) {
    var t = w(), rows = volRows(); if (!rows.length) { box.textContent = t.none; return; }
    box.innerHTML = '<div class="mr-scroll mr-vscroll"><table class="mr-vol"><thead><tr><th>' + esc(t.voAsset) + "</th><th>" + esc(t.voDay) + '</th><th class="h90">' + esc(t.vo90) + "</th><th>" + esc(t.voMax) + '</th><th class="h90">' + esc(t.voRange) + "</th><th>" + esc(t.voRank) + "</th></tr></thead><tbody>" +
      rows.map(function (r, i) {
        var cat = r.s === S.gold ? t.gold : MarketUI.isTokenized(r.s) ? t.stocks : t.crypto, prev = i ? rows[i - 1].s : null;
        var prevCat = prev == null ? null : prev === S.gold ? t.gold : MarketUI.isTokenized(prev) ? t.stocks : t.crypto;
        var chk = shareCheck && shareCheck[base(r.s).replace(/c$/, "")], warn = MarketUI.isTokenized(r.s) && chk && chk.flagged ? ' <span class="mr-warn" title="' + esc(fill(t.shareWarn, { p: pct(Math.abs(chk.maxAbs), 1), d: day(Date.parse(chk.maxDate + "T00:00:00Z") / 1000, { year: "numeric" }) })) + '">⚠</span>' : "";
        return (cat !== prevCat ? '<tr class="gh"><td colspan="6">' + esc(cat) + "</td></tr>" : "") + "<tr><td><b>" + esc(base(r.s)) + "</b>" + warn + '</td><td class="dm">±' + esc(pct(perDay(r.s, r.v30), 1)) + '</td><td class="h90">' + (r.v90 == null ? "–" : "±" + esc(pct(perDay(r.s, r.v90), 1))) + "</td><td>" +
          (r.big ? '<span class="' + (r.big.r >= 0 ? "up" : "down") + '">' + esc(pct(r.big.r, 1, true)) + "</span> <small>" + esc(day(r.big.t)) + "</small><br><small>" + esc(MarketUI.price(r.big.from) + " → " + MarketUI.price(r.big.to)) + "</small>" : "–") + '</td><td class="h90">' +
          (r.range == null ? "–" : esc(pct(r.range, 0)) + "<br><small>" + esc(t.voLo + " " + MarketUI.price(r.lo.c) + " (" + day(r.lo.t) + ") · " + t.voHi + " " + MarketUI.price(r.hi.c) + " (" + day(r.hi.t) + ")") + "</small>") + "</td><td>" +
          (r.pc == null ? "–" : '<div class="mr-pc"><span><i style="left:' + (r.pc * 100).toFixed(1) + '%"></i></span><em>' + esc(level(r.pc)) + "</em></div>") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  // ─── Week summary ───────────────────────────────────────────────────────
  var extra = { closed: null, btc: null, eth: null, fed: null };
  function monthName(t) { return new Date(t * 1000).toLocaleDateString(loc(), { timeZone: "UTC", month: "long" }); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function weekSentences(t) {
    var c = extra.closed, out = [];
    if (!(c && c.assets && c.periods && c.assets.BTCUSDT && c.assets.BTCUSDT.week != null)) return out;
    var p = c.periods.week, from = Date.parse(p.from) / 1000, to = Date.parse(p.to) / 1000 - DAY;
    var b = c.assets.BTCUSDT.week / 100, e = c.assets.ETHUSDT && c.assets.ETHUSDT.week != null ? c.assets.ETHUSDT.week / 100 : null;
    var r = day(from) + " – " + day(to), vb = b >= 0 ? t.gain : t.lose;
    if (e == null) out.push(fill(t.wkSame, { r: r, verb: vb, b: pct(Math.abs(b), 1), e: "–" }).replace(/,? ?ETH –/, ""));
    else if ((b >= 0) === (e >= 0)) out.push(fill(t.wkSame, { r: r, verb: vb, b: pct(Math.abs(b), 1), e: pct(Math.abs(e), 1) }));
    else out.push(fill(t.wkMixed, { r: r, vb: vb, b: pct(Math.abs(b), 1), ve: e >= 0 ? t.gain : t.lose, e: pct(Math.abs(e), 1) }));
    var cr = Object.keys(c.assets).filter(function (s) { return !MarketUI.isTokenized(s) && s !== "PAXGUSDT" && c.assets[s].week != null; });
    var u = cr.filter(function (s) { return c.assets[s].week > 0; }).length, m = cr.length, d = m - u;
    if (m >= 5) out[0] += " " + fill(u / m < 0.4 ? t.wkMostDown : u / m > 0.6 ? t.wkMostUp : t.wkSplit, { u: u, d: d, m: m });
    if (S.state === "ok") {
      var d0 = new Date(S.last * 1000), m0 = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), 1) / 1000, a = closeOn("BTCUSDT", S.last), z = closeOn("BTCUSDT", m0 - DAY);
      if (a && z && S.last > m0) { var v = a / z - 1; out[0] += " " + fill(t.mtd, { mo: cap(monthName(S.last)), v: pct(Math.abs(v), 1), dir: v >= 0 ? t.mtdUp : t.mtdDown }); }
    }
    return out;
  }
  var etfBefore = null; // "YYYY-MM-DD": only days before it (the archive's closed week)
  function etfStats(d) {
    var days = d && Array.isArray(d.days) ? d.days.filter(function (x) { return x && isFinite(x.netInflow) && (!etfBefore || x.date < etfBefore); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }) : [];
    if (days.length < 6) return null;
    var lastV = days[days.length - 1].netInflow, sign = lastV > 0 ? 1 : lastV < 0 ? -1 : 0, run = 0;
    for (var i = days.length - 1; i >= 0 && sign; i--) { var s = days[i].netInflow > 0 ? 1 : days[i].netInflow < 0 ? -1 : 0; if (s !== sign) break; run++; }
    var sum5 = days.slice(-5).reduce(function (a, x) { return a + x.netInflow; }, 0);
    var sums = []; for (var j = Math.max(5, days.length - 63); j <= days.length; j++) sums.push(days.slice(j - 5, j).reduce(function (a, x) { return a + x.netInflow; }, 0));
    var typical = sums.slice().sort(function (a, b) { return Math.abs(a) - Math.abs(b); })[Math.floor(sums.length / 2)];
    var assets = null; for (var k = days.length - 1; k >= 0; k--) if (days[k].netAssets > 0) { assets = days[k].netAssets; break; }
    return { last: days[days.length - 1], sign: sign, run: run, sum5: sum5, isMax: sum5 < 0 ? sum5 <= Math.min.apply(null, sums) : sum5 >= Math.max.apply(null, sums), typical: typical, share: assets ? Math.abs(sum5) / assets : null };
  }
  function etfSentence(t) {
    var b = etfStats(extra.btc); if (!b) return null;
    var dLast = day(Date.parse(b.last.date + "T00:00:00Z") / 1000), out = b.run >= 2 ? fill(b.sign < 0 ? t.etfOutRun : t.etfInRun, { k: b.run }) : fill(b.sign < 0 ? t.etfOutOne : t.etfInOne, { d: dLast, v: money(b.last.netInflow) });
    out += " " + fill(b.sum5 < 0 ? t.etf5Out : t.etf5In, { v: money(b.sum5), p: b.share != null ? pct(b.share, 1) : "–" });
    out += " " + (b.isMax ? (b.sum5 < 0 ? t.etfMaxOut : t.etfMaxIn) : fill(t.etfTypical, { v: (b.typical < 0 ? "−" : "+") + money(b.typical) }));
    var e = etfStats(extra.eth);
    if (e) out += " " + fill((e.sum5 < 0) === (b.sum5 < 0) ? t.ethSame : t.ethOther, { v: money(e.sum5), dir: e.sum5 < 0 ? t.dirOut : t.dirIn });
    return out;
  }
  function fedSentence(t) {
    var fd = extra.fed;
    if (!(fd && Array.isArray(fd.meetings) && fd.meetings.length && Array.isArray(fd.target) && fd.target.length)) return null;
    var m = fd.meetings[0], cur = fd.target[fd.target.length - 1], k = 0;
    m.probs.forEach(function (p, i) { if (p > m.probs[k]) k = i; });
    var lo = cur.lower + 0.25 * k, rng = lang() === "tr" ? "%" + nf(lo, 2) + "–" + nf(lo + 0.25, 2) : nf(lo, 2) + "–" + nf(lo + 0.25, 2) + "%";
    var p = m.probs[k], sure = p >= 90 ? t.sure90 : p >= 65 ? t.sure65 : t.sureLow, d = day(Date.parse(m.date + "T00:00:00Z") / 1000, { month: "long" });
    var bp = lang() === "tr" ? nf(0.25 * Math.abs(k), 2) + " puan" : nf(0.25 * Math.abs(k), 2) + " points";
    return k === 0 ? fill(t.fedHold, { d: d, r: rng, sure: sure, p: pct(p / 100, 1) }) : fill(t.fedMove, { d: d, r: rng, bp: bp, verb: k > 0 ? t.raising : t.cutting, sure: sure, p: pct(p / 100, 1) });
  }
  function sentences() {
    var t = w(), out = weekSentences(t);
    if (S.state === "ok") {
      var now = above200(S.last), old = above200(S.last - 30 * DAY);
      if (now.m >= 5) {
        var share = now.n / now.m, names = share < 0.35 && now.n && now.n <= 3 ? " (" + now.names.join(", ") + ")" : "";
        out.push(fill(now.n === 0 ? t.brNone : share < 0.35 ? t.brWeak : share > 0.65 ? t.brStrong : t.brMixed, { n: now.n, m: now.m, n0: old.n, names: names }));
      }
      var rot = S.crypto.filter(function (s) { return s !== "BTCUSDT"; }).map(function (s) { return { s: s, v: vsBtc(s, S.last, 30) }; }).filter(function (a) { return a.v != null; }).sort(function (a, b) { return b.v - a.v; });
      if (rot.length >= 6) {
        var f = function (a) { return base(a.s) + " (" + fill(a.v >= 0 ? t.rotBetter : t.rotWorse, { v: pct(Math.abs(a.v), 1) }) + ")"; };
        // Only coins that did better than BTC are "best", only those that did worse are "furthest behind" (with fewer than
        // three on a side, that list is shorter or left out).
        var better = rot.filter(function (a) { return a.v > 0; }).slice(0, 3), worse = rot.filter(function (a) { return a.v < 0; }).slice(-3).reverse();
        out.push([fill(t.rot, { k: rot.filter(function (a) { return a.v < 0; }).length, m: rot.length }), better.length ? fill(t.rotUp, { up: better.map(f).join(", ") }) : "", worse.length ? fill(t.rotDown, { down: worse.map(f).join(", ") }) : ""].filter(Boolean).join(" "));
      }
      var vr = volRows().filter(function (r) { return r.s === "BTCUSDT"; })[0];
      if (vr && vr.pc != null) out.push(fill(vr.pc > 0.75 ? t.volHigh : vr.pc < 0.25 ? t.volLow : t.volMid, { d: pct(perDay("BTCUSDT", vr.v30), 1) }));
    }
    var stb = stableSentence(t); if (stb) out.push(stb);
    var etf = etfSentence(t); if (etf) out.push(etf);
    var fed = fedSentence(t); if (fed) out.push(fed);
    return out;
  }

  // ─── Stablecoins ────────────────────────────────────────────────────────
  // /api/stablecoins (SoSoValue): the total value line (all days kept, about 400), headline changes, the daily net
  // inflow into fiat-backed stablecoins (last 90 days) and the coins with their share and 30-day change.
  var SC_NAMES = { usdt: "USDT", usdc: "USDC", usde: "USDe", dai: "DAI", usds: "USDS", rlusd: "RLUSD", usd1: "USD1", usdg: "USDG", pyusd: "PYUSD", u: "U" };
  var sc = { state: "loading", days: [], flows: [] };
  function scUpTo() { var lim = S.asOfDay || null; return { days: lim ? sc.days.filter(function (r) { return r[0] <= lim; }) : sc.days, flows: lim ? sc.flows.filter(function (r) { return r[0] <= lim; }) : sc.flows }; }
  function scAgo(days, n) { var last = days[days.length - 1], want = new Date(Date.parse(last[0] + "T00:00:00Z") - n * DAY * 1000).toISOString().slice(0, 10), best = null; days.forEach(function (r) { if (r[0] <= want) best = r; }); return best; }
  function sumFlows(flows, n) { var f = flows.slice(-n); return f.length ? f.reduce(function (a, r) { return a + r[1]; }, 0) : null; }
  function signedMoney(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + money(v); }
  function drawStable(box) {
    var t = w();
    if (sc.state !== "ok") { box.textContent = sc.state === "loading" ? t.loading : t.scUnavailable; return; }
    var days = sc.days, last = days[days.length - 1], up = cssVar("--up", "#3ccf91"), down = cssVar("--down", "#ef6b73"), acc = cssVar("--accent", "#4fd6c3");
    var chg = function (n) { var o = scAgo(days, n); return o ? last[1] / o[1] - 1 : null; };
    var kpi = function (label, val, sub, cls) { return '<div class="mr-kpi"><small>' + esc(label) + '</small><b class="' + (cls || "") + '">' + esc(val) + "</b>" + (sub ? "<em>" + esc(sub) + "</em>" : "") + "</div>"; };
    var cl = function (v) { return v == null ? "" : v >= 0 ? "up" : "down"; };
    var f7 = sumFlows(sc.flows, 7), f30 = sumFlows(sc.flows, 30);
    var h = '<div class="mr-kpis">' + kpi(t.scTotal, money(last[1])) +
      [[7, t.sc7], [30, t.sc30], [365, t.sc365]].map(function (x) { var v = chg(x[0]), o = scAgo(days, x[0]); return kpi(x[1], pct(v, 1, true), o ? signedMoney(last[1] - o[1]) : "", cl(v)); }).join("") +
      kpi(t.scFlow7, f7 == null ? "–" : signedMoney(f7), f30 == null ? "" : t.scFlow30 + ": " + signedMoney(f30), cl(f7)) + "</div>";
    // Total value line with a hover row.
    var Wd = Math.max(300, box.clientWidth - 40), H = 220, L = 58, R = 8, T = 10, B = 22, vals = days.map(function (r) { return r[1]; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * 0.08 || hi * 0.01; lo -= pad; hi += pad;
    var X = function (i) { return L + (Wd - L - R) * i / Math.max(1, days.length - 1); }, Y = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
    var g = "";
    for (var k = 0; k <= 4; k++) { var v = lo + (hi - lo) * k / 4; g += '<line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--line)" stroke-dasharray="2 4"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + esc(money(v).replace(lang() === "tr" ? " milyar $" : " billion", lang() === "tr" ? " Mr" : "B")) + "</text>"; }
    var lastM = "", lastX = -99; days.forEach(function (r, i) { var m = r[0].slice(0, 7); if (m !== lastM && r[0].slice(8) <= "03") { lastM = m; if (i > 4 && X(i) - lastX >= 36) { lastX = X(i); g += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(new Date(r[0] + "T00:00:00Z").toLocaleDateString(loc(), { timeZone: "UTC", month: "short" })) + "</text>"; } } });
    g += '<path d="' + days.map(function (r, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(r[1]).toFixed(1); }).join("") + '" fill="none" stroke="' + acc + '" stroke-width="2"/>';
    g += '<line class="hv" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--fg)" stroke-dasharray="3 3" opacity="0"/>';
    h += '<h3 class="mr-h3">' + esc(t.scChart) + '</h3><div class="mr-row" id="mr-sc-row"></div><svg class="mr-svg" id="mr-sc-line" viewBox="0 0 ' + Wd + " " + H + '" height="' + H + '">' + g + "</svg>";
    // Daily net inflow bars, last 90 days.
    var fl = sc.flows.slice(-90);
    if (fl.length) {
      var FH = 120, fmax = Math.max.apply(null, fl.map(function (r) { return Math.abs(r[1]); })) || 1, bw = (Wd - L - R) / fl.length, mid = 8 + (FH - 26) / 2, fg2 = "";
      fl.forEach(function (r, i) { var hgt = Math.abs(r[1]) / fmax * (FH - 26) / 2, x = L + i * bw; fg2 += '<rect x="' + (x + bw * 0.15).toFixed(1) + '" y="' + (r[1] >= 0 ? mid - hgt : mid).toFixed(1) + '" width="' + Math.max(1, bw * 0.7).toFixed(1) + '" height="' + Math.max(0.5, hgt).toFixed(1) + '" fill="' + (r[1] >= 0 ? up : down) + '"><title>' + esc(day(Date.parse(r[0] + "T00:00:00Z") / 1000, { year: "numeric" }) + " · " + signedMoney(r[1])) + "</title></rect>"; });
      fg2 += '<line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + mid + '" y2="' + mid + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (8 + 8) + '" text-anchor="end">+' + esc(money(fmax).replace(" milyon $", " Mn").replace(" million", "M")) + '</text><text x="' + (L - 6) + '" y="' + (FH - 18) + '" text-anchor="end">−' + esc(money(fmax).replace(" milyon $", " Mn").replace(" million", "M")) + "</text>";
      fg2 += '<text x="' + L + '" y="' + (FH - 4) + '">' + esc(day(Date.parse(fl[0][0] + "T00:00:00Z") / 1000)) + '</text><text x="' + (Wd - R) + '" y="' + (FH - 4) + '" text-anchor="end">' + esc(day(Date.parse(fl[fl.length - 1][0] + "T00:00:00Z") / 1000)) + "</text>";
      h += '<h3 class="mr-h3">' + esc(t.scFlows) + '</h3><svg class="mr-svg" viewBox="0 0 ' + Wd + " " + FH + '" height="' + FH + '">' + fg2 + "</svg>";
    }
    // Coins.
    var o30 = scAgo(days, 30), coins = Object.keys(last[2]).sort(function (a, b) { return last[2][b] - last[2][a]; });
    h += '<div class="mr-scroll"><table class="mr-vol mr-sc"><thead><tr><th>' + esc(t.scCoin) + "</th><th>" + esc(t.scCap) + "</th><th>" + esc(t.scShare) + "</th><th>" + esc(t.scCh30) + "</th></tr></thead><tbody>" +
      coins.map(function (c) { var v = last[2][c], ov = o30 && o30[2][c], ch = ov ? v / ov - 1 : null;
        return "<tr><td><b>" + esc(SC_NAMES[c] || c.toUpperCase()) + "</b></td><td>" + esc(money(v)) + "</td><td>" + esc(pct(v / last[1], 1)) + '</td><td><span class="' + cl(ch) + '">' + esc(pct(ch, 1, true)) + "</span>" + (ov ? " <small>" + esc(signedMoney(v - ov)) + "</small>" : "") + "</td></tr>"; }).join("") + "</tbody></table></div>";
    box.innerHTML = h;
    var svg = box.querySelector("#mr-sc-line"), row = box.querySelector("#mr-sc-row"), hv = svg.querySelector(".hv");
    function show(i) { var r = days[i]; hv.setAttribute("x1", X(i)); hv.setAttribute("x2", X(i)); hv.setAttribute("opacity", i === days.length - 1 ? 0 : 0.6); row.innerHTML = "<b>" + esc(day(Date.parse(r[0] + "T00:00:00Z") / 1000, { year: "numeric" })) + "</b> · " + esc(t.scTotal) + " <b>" + esc(money(r[1])) + "</b>"; }
    svg.addEventListener("mousemove", function (ev) { var rc = svg.getBoundingClientRect(), x = (ev.clientX - rc.left) * Wd / rc.width; show(Math.max(0, Math.min(days.length - 1, Math.round((x - L) / (Wd - L - R) * (days.length - 1))))); });
    svg.addEventListener("mouseleave", function () { show(days.length - 1); });
    show(days.length - 1);
  }
  function stableSentence(t) {
    if (sc.state !== "ok") return null;
    var u = scUpTo(), days = u.days; if (days.length < 31) return null;
    var last = days[days.length - 1], o = scAgo(days, 30), out = "";
    if (o) { var d = last[1] - o[1]; out = fill(t.sumSc, { t: money(last[1]), v: money(d), dir: d >= 0 ? t.scUp : t.scDown, p: pct(last[1] / o[1] - 1, 1, true) }); }
    var f7 = sumFlows(u.flows, 7);
    if (f7 != null) out += (out ? " " : "") + fill(t.sumScFlow, { v: money(f7), dir: f7 >= 0 ? t.scIn : t.scOut });
    return out || null;
  }

  // ─── Week summary archive ───────────────────────────────────────────────
  // An admin's browser saves the last closed week's summary once (POST /api/week-summary), both languages, when the
  // candles reach that week's Sunday and are at most three days past it: the candle figures are then worked out as
  // of that Sunday and the ETF flows up to it. Everyone can pick a saved week from the list.
  var arc = { weeks: [], admin: false, tried: false };
  // The summary as plain text (the "Copy text" button; the admin social desk uses it too).
  function summaryText() {
    var t = w(), c = extra.closed, r = "";
    if (c && c.periods && c.periods.week) { var f = Date.parse(c.periods.week.from + "T00:00:00Z") / 1000; r = day(f) + " – " + day(f + 6 * DAY); }
    return fill(t.copyHead, { r: r }) + "\n\n" + sentences().join("\n\n") + "\n\n" + t.sumNote + "\nmarketlevelmap.com/market-map";
  }
  function copy(btn) {
    var t = w(), text = summaryText(), done = function (ok) { btn.textContent = ok ? t.copied : t.copyFail; setTimeout(function () { btn.textContent = w().copyText; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallback(text)); });
    else done(fallback(text));
  }
  function fallback(text) { var a = document.createElement("textarea"); a.value = text; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove(); return ok; }
  function sumTools() { var t = w(); return '<button type="button" class="png-btn mr-copy">' + esc(t.copyText) + '</button><a class="png-btn" href="archive?view=summaries">' + esc(t.arcLink) + "</a>"; }
  function loadWeeks() { return getJson("/api/week-summary").then(function (d) { arc.weeks = d && Array.isArray(d.weeks) ? d.weeks : []; }); }
  function trySave() {
    if (arc.tried || !arc.admin || S.state !== "ok" || sc.state === "loading" || !extra.closed || !extra.closed.periods || !extra.btc || !extra.eth || !extra.fed) return;
    var p = extra.closed.periods.week, end = Date.parse(p.to + "T00:00:00Z") / 1000 - DAY;
    if (S.last < end || S.last > end + 3 * DAY) return;
    if (arc.weeks.some(function (x) { return x.from === p.from; })) { arc.tried = true; return; }
    arc.tried = true;
    var keep = S.last; S.last = end; S.asOfDay = new Date(end * 1000).toISOString().slice(0, 10); volCache = null; etfBefore = p.to;
    var body = { from: p.from, to: p.to, isoWeek: p.isoWeek, asOf: new Date(end * 1000).toISOString().slice(0, 10) };
    try { forceLang = "tr"; body.tr = sentences(); forceLang = "en"; body.en = sentences(); } finally { forceLang = null; S.last = keep; S.asOfDay = null; volCache = null; etfBefore = null; }
    fetch("/api/week-summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.ok ? loadWeeks() : null; }).catch(function () {});
  }
  function drawSummary(b) {
    var t = w(), s = sentences();
    b.className = "mr-box mr-sum";
    b.innerHTML = s.map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") + '<p class="mr-fine">' + esc(t.sumNote) + "</p>";
  }

  // ─── Sections ───────────────────────────────────────────────────────────
  var SECS = [
    { id: "ozet", title: "sumTitle", sub: "sumSub", tools: sumTools, draw: drawSummary },
    { id: "rotasyon", title: "rotTitle", sub: "rotSub", note: "rotNote", tools: rotTools, draw: drawRotation },
    { id: "oynaklik", title: "voTitle", sub: "voSub", note: "voNote", draw: drawVol },
    { id: "stabil", title: "scTitle", sub: "scSub", note: "scNote", draw: drawStable, own: true }
  ];
  function render(only) {
    var t = w();
    SECS.forEach(function (c) {
      if (only && only !== c.id) return;
      var sec = document.getElementById(c.id); if (!sec) return;
      var sub = c.id === "stabil" ? fill(t.scSub, { d: sc.days.length ? day(Date.parse(sc.days[sc.days.length - 1][0] + "T00:00:00Z") / 1000, { year: "numeric" }) : "…" }) : fill(t[c.sub], { d: S.last ? day(S.last, { year: "numeric" }) : "…" });
      if (c.id !== "ozet" && !c.own && S.last) sub += " · " + fill(t.last, { d: day(S.last, { year: "numeric" }) });
      sec.innerHTML = '<div class="page-head"><div><h2 class="mm-h2">' + esc(t[c.title]) + '</h2><p class="meta">' + esc(sub) + '</p></div><div class="mr-tools">' + (c.tools && (S.state === "ok" || c.id === "ozet") ? c.tools() : "") + "</div></div>" +
        '<div class="mr-box"></div>' + (c.note ? '<p class="mr-note">' + esc(t[c.note]) + "</p>" : "");
      var box = sec.querySelector(".mr-box");
      sec.hidden = false;
      if (c.id !== "ozet" && !c.own && S.state !== "ok") { box.textContent = S.state === "loading" ? t.loading : t.none; return; }
      try { c.draw(box); } catch (e) { box.textContent = t.none; }
    });
  }
  function start() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    document.addEventListener("click", function (e) {
      var d = e.target.closest && e.target.closest("#rotasyon .dot[data-coin]"); if (d) follow(d.getAttribute("data-coin"));
      var c = e.target.closest && e.target.closest("#ozet .mr-copy"); if (c) copy(c);
    });
    document.addEventListener("change", function (e) {
      if (e.target && e.target.id === "mr-rot-pick") follow(e.target.value);
    });
    render();
    load().then(function () { render(); trySave(); });
    loadWeeks();
    getJson("/api/auth/me").then(function (d) { arc.admin = !!(d && d.user && d.user.isAdmin); trySave(); });
    // BTC and ETH sit in different parts of the closed changes; the summary needs all three for the "n of m" count.
    Promise.all(["0", "1", "2"].map(function (p) { return getJson("/api/closed-changes?part=" + p + "&v=4"); })).then(function (parts) {
      var all = { assets: {}, periods: null };
      parts.forEach(function (m) { if (m && m.assets) { all.periods = all.periods || m.periods; Object.keys(m.assets).forEach(function (k) { all.assets[k] = m.assets[k]; }); } });
      extra.closed = all; render("ozet"); trySave();
    });
    getJson("/api/etf-flows?asset=BTC").then(function (d) { extra.btc = d || {}; render("ozet"); trySave(); });
    getJson("/api/etf-flows?asset=ETH").then(function (d) { extra.eth = d || {}; render("ozet"); trySave(); });
    getJson("/api/fed").then(function (d) { extra.fed = d || {}; render("ozet"); trySave(); });
    getJson("/api/share-check").then(function (d) { if (d && d.stocks) { shareCheck = d.stocks; render("oynaklik"); } });
    getJson("/api/stablecoins").then(function (d) {
      if (d && Array.isArray(d.days) && d.days.length) { sc.days = d.days; sc.flows = Array.isArray(d.flows) ? d.flows : []; sc.state = "ok"; } else sc.state = "none";
      render("stabil"); render("ozet"); trySave();
    });
    new MutationObserver(function () { render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "data-theme"] });
    var rt = null, lastW = window.innerWidth;
    window.addEventListener("resize", function () { if (Math.abs(window.innerWidth - lastW) < 40) return; lastW = window.innerWidth; clearTimeout(rt); rt = setTimeout(function () { render("rotasyon"); render("stabil"); }, 250); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
