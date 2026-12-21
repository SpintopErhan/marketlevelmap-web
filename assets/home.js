/* Home page (index.html): header, market table and topic of the week; three scripts that were inline, in their order. */

/* Header: language and theme (same on every page). */
var copy={
  en:{mbMore:"What members get →",hcSub:"Critical Zones · live",hcOpen:"Open the analysis →",hcLockTitle:"The zones are for members",hcLockText:"Members see the Critical Zones of every asset and timeframe on this chart.",hcLockGo:"How to become a member",hcAt:"Analysis of {d} · candles and price live",hcNone:"No analysis for this timeframe yet · candles and price live",mbKicker:"Membership",mbTitle:"Zones and live tools for members",mbText:"The Critical Zones of every asset and timeframe, the live flow, the scanner panel, alarms and drawing tools. Membership is by application.",mbFlow:"Live flow",mbFlowText:"Binance, OKX and Coinbase spot, or Binance, OKX and Bybit futures, together: liquidity heatmap with absorption and pulled walls, order book, CVD, depth, volume profile, liquidations and funding, all drawn over the Critical Zones of every timeframe.",mbScan:"Scanner panel",mbScanText:"Inside the live flow: every asset against its zones in one table, inside a zone or how far from it. Zone alarms, big trades of all assets and the last 5 minutes' buy/sell share; on futures, funding, open interest and liquidations.",mbSum:"Flow summary",mbSumText:"On the analysis page, the live flow of the asset you are reading: buy/sell, CVD, funding, open interest and liquidations, with a link to the full flow.",mbSample:"Images: sample data.",mbCtaGuest:"Sign in with Google to apply",mbNoteGuest:"Applications are reviewed and approved by hand.",mbCtaPending:"Your profile",mbNotePending:"Your membership application is being reviewed.",mbCtaMember:"Open the live flow",mbNoteMember:"You have access to every live tool.",wkTitle:"Weekly outlook",etfTitle:"ETF flows",etfGo:"See the ETF flows →",etfDay:"US spot ETFs · {d}",etf5:"5 days {v}",etfOthers:"Other coins",wkOkxAll:"Source: OKX (the Binance candles are not uploaded yet).",wkOkxSome:"Source for {list}: OKX (the Binance candles are not uploaded yet).",wkLast:"Last week",wkMacro:"Macro and commodities",wkDxy:"DXY",wkUs10y:"US 10Y",wkSpx:"S&P 500",wkNdx:"Nasdaq 100",wkGold:"Gold",wkSilver:"Silver",wkGo:"See the weekly outlook →",title:"MarketLevelMap — Market table",search:"Search an asset",all:"All",fav:"Favorites",fCrypto:"Crypto",fAnalysed:"With analysis",noAnalysisTag:"No analysis",stockShort:"Tokenized stock prices are on-chain prices, not stock exchange prices.",fStocks:"Tokenized stocks",stockTag:"Tokenized stock",stockNote:"Tokenized stocks (NVDAc, AAPLc…) are tokens on the Base network; their price is the on-chain trading price of the token, not the stock exchange price, and can differ from it, most of all while the exchange is closed. In the ATH column they show LH, their highest price since listing (their data starts in August 2026); no yearly open.",lhTitle:"LH: highest since {since} · on {date}",priceCandle:"Last candle close · {t}",pricePool:"On-chain pool price · {t}",tickerLabel:"Live prices",heroKicker:"Data-driven market analysis",heroTitle:"A comprehensive map of financial markets",heroText:"Structural zones, key levels, price ranges and Price Action structure for every asset.",heroCta:"See the analyses",heroGuide:"How to read them",hero7d:"7 days · dashed: weekly open",tableTitle:"Market table",demo:"Sample data",colAsset:"Asset",colPrice:"Price",col24h:"24h %",colVolume:"24h volume",colDay:"Daily open",colWeek:"Weekly open",colMonth:"Monthly open",colYear:"Yearly open",colAnalysis:"Analysis",colType:"Type",typeCrypto:"CR",typeCryptoFull:"Crypto",typeStock:"TS",typeStockFull:"Tokenized stock",loading:"Loading live market…",unavailable:"No active analysis is available right now. Please check back later.",noMatch:"No assets match this filter.",tableNote:"The percentage under the opens and ATH is how far the current price is from that level. Click a row to open the asset's analysis.",eventsTitle:"This week's events",nextEvents:"Next events",utc:"times in UTC",fullWeek:"Full week →",colDayName:"Day",colTime:"Time",colEvent:"Event",colCountry:"Country",colLib:"Library",colCountry:"Country",colActual:"Actual",eventsLoading:"Loading events…",eventsFailed:"Events could not be loaded.",eventsNone:"No events are listed for the coming days.",allDay:"During the day",live:"Live price",lastAnalysis:"Last published",openAnalysis:"Open analysis",spark7d:"7 days",addFav:"Add to favorites",removeFav:"Remove from favorites",topicLabel:"Topic of the week",topicMore:"Read the page →",topicNext:"Next week:"},
  tr:{mbMore:"Üyelere neler açık →",hcSub:"Kritik Bölgeler · canlı",hcOpen:"Analizi aç →",hcLockTitle:"Bölgeler üyelere özel",hcLockText:"Üyeler bu grafikte her varlığın ve her zaman diliminin Kritik Bölgelerini görür.",hcLockGo:"Nasıl üye olunur",hcAt:"{d} analizi · mumlar ve fiyat canlı",hcNone:"Bu zaman dilimi için henüz analiz yok · mumlar ve fiyat canlı",mbKicker:"Üyelik",mbTitle:"Üyelere bölgeler ve canlı araçlar",mbText:"Her varlığın ve her zaman diliminin Kritik Bölgeleri, canlı akış, tarayıcı paneli, alarmlar ve çizim araçları. Üyelik başvuruyla alınır.",mbFlow:"Canlı akış",mbFlowText:"Binance, OKX ve Coinbase spot ya da Binance, OKX ve Bybit vadeli birlikte: emilim ve çekilen duvar işaretli likidite ısı haritası, emir defteri, CVD, derinlik, hacim profili, likidasyonlar ve fonlama; hepsi tüm zaman dilimlerinin Kritik Bölgeleri üzerine çizili.",mbScan:"Tarayıcı paneli",mbScanText:"Canlı akışın içinde: tüm varlıklar bölgelerine göre tek tabloda, bölgenin içinde mi, ne kadar uzakta. Bölge alarmları, tüm varlıkların büyük işlemleri ve son 5 dakikanın alış/satış payı; vadelide fonlama, açık pozisyon ve likidasyonlar.",mbSum:"Akış özeti",mbSumText:"Analiz sayfasında, incelediğiniz varlığın canlı akışı: alış/satış, CVD, fonlama, açık pozisyon ve likidasyonlar; tam akışa bağlantıyla.",mbSample:"Görseller: örnek veri.",mbCtaGuest:"Google ile giriş yapıp başvurun",mbNoteGuest:"Başvurular incelenip elle onaylanır.",mbCtaPending:"Profiliniz",mbNotePending:"Üyelik başvurunuz inceleniyor.",mbCtaMember:"Canlı akışı aç",mbNoteMember:"Tüm canlı araçlara erişiminiz var.",wkTitle:"Haftanın görünümü",etfTitle:"ETF akışları",etfGo:"ETF akışlarını gör →",etfDay:"ABD spot ETF'leri · {d}",etf5:"5 gün {v}",etfOthers:"Diğer coinler",wkOkxAll:"Kaynak: OKX (Binance mumları henüz yüklenmedi).",wkOkxSome:"{list} için kaynak: OKX (Binance mumları henüz yüklenmedi).",wkLast:"Geçen hafta",wkMacro:"Makro ve emtia",wkDxy:"DXY",wkUs10y:"ABD 10Y",wkSpx:"S&P 500",wkNdx:"Nasdaq 100",wkGold:"Altın",wkSilver:"Gümüş",wkGo:"Haftanın görünümü →",title:"MarketLevelMap — Piyasa tablosu",search:"Varlık ara",all:"Tümü",fav:"Favoriler",fCrypto:"Kripto",fAnalysed:"Analizli",noAnalysisTag:"Analiz yok",stockShort:"Tokenize hisse fiyatları zincir üstü fiyattır, borsa fiyatı değildir.",fStocks:"Tokenize hisseler",stockTag:"Tokenize hisse",stockNote:"Tokenize hisseler (NVDAc, AAPLc…) Base ağındaki tokenlardır; fiyatları tokenin zincir üstü işlem fiyatıdır, borsadaki hisse fiyatı değildir ve özellikle borsa kapalıyken ondan farklı olabilir. ATH sütununda bunlar için LH, yani listelendiğinden beri en yüksek fiyat yer alır (verileri Ağustos 2026\u2019da başlıyor); yıllık açılış gösterilmez.",lhTitle:"LH: {since} beri en yüksek · {date}",priceCandle:"Son mum kapanışı · {t}",pricePool:"Zincir üstü havuz fiyatı · {t}",tickerLabel:"Canlı fiyatlar",heroKicker:"Veri tabanlı piyasa analizi",heroTitle:"Finansal piyasalar için kapsamlı analiz haritası",heroText:"Her varlık için yapısal bölgeler, anahtar seviyeler, fiyat aralıkları ve Price Action yapısı.",heroCta:"Analizleri gör",heroGuide:"Nasıl okunur?",hero7d:"7 gün · kesikli: haftalık açılış",tableTitle:"Piyasa tablosu",demo:"Örnek veriler",colAsset:"Varlık",colPrice:"Fiyat",col24h:"24s %",colVolume:"24s hacim",colDay:"Günlük açılış",colWeek:"Haftalık açılış",colMonth:"Aylık açılış",colYear:"Yıllık açılış",colAnalysis:"Analiz",colType:"Tür",typeCrypto:"KR",typeCryptoFull:"Kripto",typeStock:"TH",typeStockFull:"Tokenize hisse",loading:"Canlı piyasa yükleniyor…",unavailable:"Şu anda yayında analiz yok. Lütfen daha sonra tekrar deneyin.",noMatch:"Bu filtreyle eşleşen varlık yok.",tableNote:"Açılış ve ATH sütunlarının altındaki yüzde, güncel fiyatın o seviyeye uzaklığıdır. Satıra tıklayınca varlığın analiz sayfası açılır.",eventsTitle:"Bu haftanın olayları",nextEvents:"Sıradaki olaylar",utc:"saatler UTC",fullWeek:"Tüm hafta →",colDayName:"Gün",colTime:"Saat",colEvent:"Olay",colCountry:"Ülke",colLib:"Kütüphane",colCountry:"Ülke",colActual:"Gerçekleşen",eventsLoading:"Olaylar yükleniyor…",eventsFailed:"Olaylar yüklenemedi.",eventsNone:"Önümüzdeki günler için listelenmiş olay yok.",allDay:"Gün içinde",live:"Canlı fiyat",lastAnalysis:"Son yayın",openAnalysis:"Analizi aç",spark7d:"7 gün",addFav:"Favorilere ekle",removeFav:"Favorilerden çıkar",topicLabel:"Haftanın konusu",topicMore:"Sayfayı oku →",topicNext:"Gelecek hafta:"}
};
function words(){return copy[document.getElementById("lang").value]||copy.en}
function applyLanguage(value){
  var t=copy[value]||copy.en;document.documentElement.lang=value;document.title=t.title;document.getElementById("search").placeholder=t.search;document.getElementById("search").setAttribute("aria-label",t.search);
  document.querySelectorAll("[data-i18n]").forEach(function(el){if(t[el.dataset.i18n])el.textContent=t[el.dataset.i18n]});
  document.querySelectorAll("[data-tr]").forEach(function(el){if(!el.dataset.en)el.dataset.en=el.textContent;el.textContent=value==="tr"?el.dataset.tr:el.dataset.en});
  document.querySelectorAll("[data-href-tr]").forEach(function(el){if(!el.dataset.hrefEn)el.dataset.hrefEn=el.getAttribute("href");el.setAttribute("href",value==="tr"?el.dataset.hrefTr:el.dataset.hrefEn)});
  try{localStorage.setItem("mlm-lang",value)}catch(e){}
  /* "For members" screenshots exist in both languages. */
  document.querySelectorAll("img[data-src-tr]").forEach(function(im){if(!im.dataset.srcEn)im.dataset.srcEn=im.getAttribute("src");var want=value==="tr"?im.dataset.srcTr:im.dataset.srcEn;if(im.getAttribute("src")!==want)im.setAttribute("src",want)});
  if(window.syncMembersCta)syncMembersCta();
  document.dispatchEvent(new Event("mlm-lang"));
}
/* "For members" call to action: guests sign in to apply, applicants see their profile, members open the tools. */
function syncMembersCta(){
  var a=document.getElementById("mb-cta"),n=document.getElementById("mb-cta-note");if(!a)return;
  var t=copy[(document.getElementById("lang")||{}).value]||copy.en,u=window.MLMAccount&&MLMAccount.user(),member=!!(u&&(u.status==="approved"||u.isAdmin));
  if(member){a.textContent=t.mbCtaMember;a.href="/flow";n.textContent=t.mbNoteMember}
  else if(u){a.textContent=t.mbCtaPending;a.href="/account";n.textContent=t.mbNotePending}
  else{a.textContent=t.mbCtaGuest;a.href="/api/auth/google/start?return="+encodeURIComponent("/account");n.textContent=t.mbNoteGuest}
}
document.addEventListener("mlm-account",syncMembersCta);
var lang=document.getElementById("lang"),savedLang;try{savedLang=localStorage.getItem("mlm-lang")}catch(e){}
lang.value=savedLang==="tr"?"tr":"en";applyLanguage(lang.value);lang.addEventListener("change",function(){applyLanguage(this.value)});
var toggle=document.getElementById("theme-toggle");
function isDark(){return document.documentElement.dataset.theme?document.documentElement.dataset.theme==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches}
function syncTheme(){var dark=isDark();toggle.setAttribute("aria-pressed",String(dark));toggle.setAttribute("aria-label",dark?"Switch to light theme":"Switch to dark theme")}
toggle.addEventListener("click",function(){document.documentElement.dataset.theme=isDark()?"light":"dark";try{localStorage.setItem("mlm-theme",document.documentElement.dataset.theme)}catch(e){}syncTheme()});syncTheme();
var marketRows=document.getElementById("market-rows");
if(marketRows&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
  marketRows.addEventListener("mouseover",function(e){
    var tr=e.target.closest("tr");
    if(!tr||tr.classList.contains("status-row")||!marketRows.contains(tr))return;
    if(e.relatedTarget&&tr.contains(e.relatedTarget))return;
    var icon=tr.querySelector(".asset-icon");
    if(!icon||icon.classList.contains("spin"))return;
    icon.classList.add("spin");
  });
  marketRows.addEventListener("animationend",function(e){
    if(e.animationName==="iconFlip")e.target.classList.remove("spin");
  });
}
;

/* Market table. Live price, 24h change/volume and the daily/weekly opens come from MarketFeed (Binance, or
   Coinbase where Binance is blocked). Monthly/yearly opens and ATH come from the engine's report JSON
   (monthly falls back to the live monthly candle until the report exists). On preview hosts DemoData fills
   the engine's figures and the table shows a "Sample data" badge. */
(function(){
  var body=document.getElementById("market-rows"),search=document.getElementById("search");
  var rows={},order=[],filter="all",feed=null;
  var favorites=[];try{favorites=JSON.parse(localStorage.getItem("mlm-favorites")||"[]");if(!Array.isArray(favorites))favorites=[]}catch(e){favorites=[]}
  function saveFavorites(){try{localStorage.setItem("mlm-favorites",JSON.stringify(favorites))}catch(e){}}
  function status(key){body.innerHTML='<tr class="status-row"><td colspan="11"></td></tr>';body.firstChild.firstChild.dataset.i18n=key;body.firstChild.firstChild.textContent=words()[key]}
  function labels(){var w=words();
    order.forEach(function(sym){var r=rows[sym];paintType(r,sym);r.star.setAttribute("aria-label",favorites.indexOf(sym)>-1?w.removeFav:w.addFav);r.link.setAttribute("aria-label",w.openAnalysis+" — "+sym+(r.sparkChange!=null?" · "+w.spark7d+" "+MarketUI.pct(r.sparkChange):""));r.link.title=w.openAnalysis;paint(sym)})}
  new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});

  function levelCell(td,level,price,digits){
    var lv=Number(level),p=Number(price);
    if(!(lv>0)){td.innerHTML='<b>—</b>';return}
    var r=p>0?p/lv-1:NaN;
    td.innerHTML='<b></b><small></small>';td.firstChild.textContent=MarketUI.price(lv,digits);td.lastChild.textContent=p>0?MarketUI.pct(r):"";td.lastChild.className=MarketUI.signClass(r);
  }
  function paint(sym){
    var r=rows[sym],d=r.data,lv=r.levels||{};if(!d)return;if(!r.fitted){r.fitted=true;fitSoon()}
    if(r.digits==null&&Number(d.c)>0)r.digits=MarketUI.digitsFor(d.c);
    var price=Number(d.c),change=Number(d.o)>0?price/Number(d.o)-1:NaN;
    if(r.last&&price!==r.last){var cls=price>r.last?"tick-up":"tick-down";r.price.classList.remove("tick-up","tick-down");void r.price.offsetWidth;r.price.classList.add(cls);setTimeout(function(){r.price.classList.remove(cls)},900)}
    r.last=price;r.price.textContent=MarketUI.price(price,r.digits);
    if(r.closes&&Date.now()-r.sparkAt>5000)drawSpark(sym);
    r.change.textContent=MarketUI.pct(change);r.change.className="chg "+MarketUI.signClass(change);
    r.volume.textContent=Number(d.q)>0?MarketUI.compact(d.q)+" $":"—";
    // Opens: live feed first (always current), the published report's value as fallback.
    // YO and ATH come from keyLevels in candles/<SYMBOL>/levels.json (uploaded with the candles, the real ATH);
    // until an asset's file has them, from the report (whose OATH stands in for ATH).
    var key=r.key||{};
    levelCell(r.day,Number(d.day)>0?d.day:key.DO||lv.DO,price,r.digits);levelCell(r.week,Number(d.week)>0?d.week:key.WO||lv.WO,price,r.digits);
    levelCell(r.month,Number(d.month)>0?d.month:key.MO||lv.MO,price,r.digits);
    // Tokenized stocks: their data starts in August 2026, so no yearly open and no meaningful ATH yet.
    // Their highest is LH (levels.json: highest since listing, Aug 2026), labelled so, in the ATH column.
    if(r.stock){levelCell(r.year,null,price,r.digits);levelCell(r.ath,key.LH,price,r.digits);
      if(key.LH&&r.lh){var lw=words();r.ath.firstChild.insertAdjacentHTML("afterbegin",'<span class="lh-tag">LH</span> ');r.ath.title=lw.lhTitle.replace("{since}",MarketUI.since(r.lh.since)).replace("{date}",r.lh.time?MarketUI.date(String(r.lh.time).slice(0,10)+"T00:00:00Z"):"")}else r.ath.removeAttribute("title");
      var w=words(),t=Number(d.priceAt)>0?MarketUI.dateTime(new Date(Number(d.priceAt)).toISOString(),false):"";r.price.title=(d.source==="pool"?w.pricePool:w.priceCandle).replace("{t}",t)}
    else{levelCell(r.year,r.key?key.YO:lv.YO,price,r.digits);levelCell(r.ath,r.key?key.ATH:lv.ATH||lv.OATH,price,r.digits)}
  }
  // Sparkline (desktop only): 7 days of 2h closes per asset.
  var DESKTOP=window.matchMedia("(min-width:701px)");
  function drawSpark(sym){
    var r=rows[sym];if(!r||!r.closes||!window.Sparkline)return;
    if(!r.sparkShown){r.sparkShown=true;var host=r.spark;host.classList.add("first");setTimeout(function(){host.classList.remove("first")},1700)}
    r.sparkChange=Sparkline.draw(r.spark,r.closes,{live:r.last});r.sparkAt=Date.now();
    r.sparkLink.classList.add("has-spark");
    var w=words();r.link.setAttribute("aria-label",w.openAnalysis+" — "+sym+" · "+w.spark7d+" "+MarketUI.pct(r.sparkChange));
  }
  function loadSpark(sym){
    if(!window.Sparkline||!DESKTOP.matches||rows[sym].sparkLoading)return;
    rows[sym].sparkLoading=true;
    Sparkline.load(sym).then(function(closes){rows[sym].closes=closes;drawSpark(sym)}).catch(function(){/* no data: the icon stays */});
  }
  // The table lists a handful of assets, so every row loads at once on a desktop-wide window;
  // widening a phone-width window later loads them then.
  function watchSpark(sym){if(DESKTOP.matches)loadSpark(sym)}
  (DESKTOP.addEventListener?DESKTOP.addEventListener.bind(DESKTOP,"change"):DESKTOP.addListener.bind(DESKTOP))(function(){
    if(DESKTOP.matches)order.forEach(loadSpark);
  });
  function applyFilter(){
    var q=search.value.trim().toUpperCase(),shown=0;
    order.forEach(function(sym){var ok=sym.indexOf(q)>-1||MarketUI.nameOf(sym).toUpperCase().indexOf(q)>-1||MarketUI.baseOf(sym).toUpperCase().indexOf(q)>-1;if(filter==="favorites"&&favorites.indexOf(sym)<0)ok=false;if((filter==="crypto"||filter==="stock")&&MarketUI.category(sym)!==filter)ok=false;if(filter==="analysed"&&rows[sym].noAnalysis)ok=false;rows[sym].tr.hidden=!ok;if(ok)shown++});
    var msg=body.querySelector(".status-row.filter");if(msg)msg.remove();
    if(order.length)fitHeight();
    if(order.length&&!shown){var tr=document.createElement("tr");tr.className="status-row filter";tr.innerHTML='<td colspan="11" data-i18n="noMatch"></td>';tr.firstChild.textContent=words().noMatch;body.appendChild(tr)}
  }
  search.addEventListener("input",applyFilter);
  // Box height: header + the first ten visible rows; no limit with ten rows or fewer.
  var wrapBox=document.getElementById("market-wrap"),ROWS_IN_VIEW=10;
  function fitHeight(){
    var vis=order.map(function(sym){return rows[sym].tr}).filter(function(tr){return!tr.hidden});
    if(vis.length<=ROWS_IN_VIEW){wrapBox.style.maxHeight="";return}
    var h=wrapBox.querySelector("thead").getBoundingClientRect().height;
    for(var i=0;i<ROWS_IN_VIEW;i++)h+=vis[i].getBoundingClientRect().height;
    wrapBox.style.maxHeight=Math.ceil(h)+1+"px";
  }
  window.addEventListener("resize",function(){if(order.length)fitHeight()});
  // Rows grow a little once their figures arrive (two-line level cells): measured again shortly after.
  var fitTimer=null;function fitSoon(){if(!fitTimer)fitTimer=setTimeout(function(){fitTimer=null;fitHeight()},400)}
  document.querySelectorAll("[data-filter]").forEach(function(b){b.addEventListener("click",function(){filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(function(x){x.classList.toggle("active",x===b)});applyFilter()})});

  // Type column: KR / TH (CR / TS) with the full name as its title (README "Assets without analysis").
  function paintType(r,sym){var w=words(),st=MarketUI.isTokenized(sym);r.type.textContent=st?w.typeStock:w.typeCrypto;r.type.title=st?w.typeStockFull:w.typeCryptoFull}
  function build(sym,href){
    var tr=document.createElement("tr");tr.dataset.symbol=sym;
    tr.innerHTML='<td class="asset"><div class="asset-cell"><button class="star" type="button"></button><abbr class="type-abbr"></abbr><span class="asset-icon" aria-hidden="true"></span><span class="asset-name"><strong></strong><span class="asset-tags"></span></span></div></td><td class="num"><span class="price">—</span></td><td class="num"><span class="chg">—</span></td><td class="num">—</td><td class="num lvl"><b>—</b></td><td class="num lvl"><b>—</b></td><td class="num lvl"><b>—</b></td><td class="num lvl"><b>—</b></td><td class="num lvl"><b>—</b></td><td class="spark-col"><a class="spark-link" tabindex="-1" aria-hidden="true"><span class="spark"></span></a></td><td class="analysis-col"><a class="analysis-link"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/></svg></a></td>';
    var c=tr.children,r={tr:tr,star:c[0].querySelector(".star"),price:c[1].firstChild,change:c[2].firstChild,volume:c[3],day:c[4],week:c[5],month:c[6],year:c[7],ath:c[8],link:c[10].firstChild,spark:c[9].querySelector(".spark"),sparkLink:c[9].firstChild,type:c[0].querySelector(".type-abbr"),data:null,levels:null,digits:null,last:null,closes:null,sparkChange:null,sparkAt:0};
    c[0].querySelector("strong").textContent=MarketUI.nameOf(sym)||sym;r.link.href=href;r.sparkLink.href=href;
    // V2: a coloured badge with the asset's ticker (BTC, XRP, DOGE…) and its name instead of the pair.
    var icon=c[0].querySelector(".asset-icon"),base=MarketUI.baseOf(sym)||sym,hue=0;r.stock=MarketUI.isTokenized(sym);
    paintType(r,sym);for(var i=0;i<base.length;i++)hue=(hue*31+base.charCodeAt(i))%360;
    icon.textContent=base;icon.className="asset-icon"+(base.length>3?" long":"");icon.style.background="hsl("+hue+" 62% 64%)";
    function paintStar(){var on=favorites.indexOf(sym)>-1;r.star.classList.toggle("active",on);r.star.textContent=on?"★":"☆";r.star.setAttribute("aria-pressed",String(on))}
    r.star.addEventListener("click",function(e){e.stopPropagation();var i=favorites.indexOf(sym);if(i>-1)favorites.splice(i,1);else favorites.push(sym);saveFavorites();paintStar();labels();applyFilter()});
    tr.addEventListener("click",function(e){if(e.target.closest("a,button"))return;location.href=href});
    paintStar();rows[sym]=r;watchSpark(sym);return tr;
  }
  function useLevels(sym,list,demo){var map={};(list||[]).forEach(function(l){if(l&&l.code&&Number(l.price)>0)map[String(l.code).toUpperCase()]=Number(l.price)});rows[sym].levels=map;if(demo)document.getElementById("table-demo").hidden=false;paint(sym)}

  // Every asset with candles is listed (README "Assets without analysis"); the published analyses mark which have one.
  Promise.all([window.MLMEarly&&MLMEarly.pub||fetch("/api/publication",{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}),MarketUI.catalog()]).then(function(res){
    var publication=res[0],cat=res[1]||{};
    var byAsset={};((publication&&publication.entries)||[]).forEach(function(e){var a=MarketUI.assetOf(e);if(/^[A-Z0-9]{2,20}$/.test(a)&&(e.image||e.report))(byAsset[a]||(byAsset[a]=[])).push(e)});
    Object.keys(cat).forEach(function(a){if(!byAsset[a])byAsset[a]=[]});
    order=Object.keys(byAsset).sort(MarketUI.byPopularity);if(!order.length){status("unavailable");return}
    body.innerHTML="";
    order.forEach(function(sym){
      var entries=byAsset[sym].sort(MarketUI.byTimeframe),main=entries.filter(function(e){return MarketUI.methodOf(e)==="cz"})[0]||entries[0];
      body.appendChild(build(sym,"bulletin.html?asset="+encodeURIComponent(sym)+(main?"&method="+MarketUI.methodOf(main):"")));
      // Marked only when the list of analyses was read (a failed request must not mark every asset).
      if(!main&&publication){rows[sym].noAnalysis=true;rows[sym].tr.classList.add("no-analysis")}
      // YO and ATH are the same on every timeframe: read them from a report this visitor may open (1D for guests;
      // members-only timeframes come back without levels, README "Accounts").
      var open=entries.filter(function(e){return e.report&&!e.locked}),levelsFrom=open.filter(function(e){return MarketUI.methodOf(e)==="cz"})[0]||open[0]||main||{};
      fetch("https://data.marketlevelmap.com/candles/"+encodeURIComponent(sym)+"/levels.json").then(function(r){return r.ok?r.json():null}).then(function(f){
        if(!f||f.pair!==sym||!f.keyLevels||!Array.isArray(f.keyLevels.levels))return;var m={};
        f.keyLevels.levels.forEach(function(l){if(l&&l.code&&Number(l.price)>0){m[String(l.code).toUpperCase()]=Number(l.price);if(String(l.code).toUpperCase()==="LH")rows[sym].lh={since:l.since,time:l.time}}});rows[sym].key=m;paint(sym);
      }).catch(function(){});
      if(levelsFrom.report)fetch(levelsFrom.report.url,{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(rep){if(rep&&Array.isArray(rep.levels))useLevels(sym,rep.levels,false)}).catch(function(){});
      if(main&&!levelsFrom.report&&window.DemoData&&DemoData.enabled)rows[sym].demo=true;
    });
    labels();applyFilter();
    function onData(sym,d){var r=rows[sym];if(!r)return;r.data=d;if(r.demo&&!r.levels&&Number(d.c)>0)useLevels(sym,DemoData.levels(sym,d.c),true);paint(sym);document.dispatchEvent(new Event("mlm-quotes"))}
    // The heat map above reads the same live figures: price, 24h volume and today's open (feed, else DO).
    // The opens: the feed's, else the key levels (DO, WO, MO). live: 24 hours ago.
    window.MLMQuotes={order:order,get:function(sym){var r=rows[sym];if(!r||!r.data||!(Number(r.data.c)>0))return null;var d=r.data,key=r.key||{},lv=r.levels||{};
      function open(f,code){var v=Number(d[f])>0?Number(d[f]):Number(key[code]||lv[code]);return v>0?v:null}
      return{price:Number(d.c),volume:Number(d.q)>0?Number(d.q):0,live:Number(d.o)>0?Number(d.o):null,day:open("day","DO"),week:open("week","WO"),month:open("month","MO"),ath:Number(key.ATH||lv.ATH||lv.OATH)>0?Number(key.ATH||lv.ATH||lv.OATH):null}}};
    document.dispatchEvent(new Event("mlm-quotes"));
    // Crypto from the exchanges (MarketFeed), tokenized stocks from their pools on Base (OnchainFeed).
    var crypto=order.filter(function(s){return!MarketUI.isTokenized(s)}),stocks=order.filter(MarketUI.isTokenized);
    document.getElementById("stock-note").hidden=document.getElementById("stock-short").hidden=!stocks.length;
    feed=MarketFeed.start(crypto,{onData:onData});
    if(stocks.length&&window.OnchainFeed)OnchainFeed.start(stocks,{onData:onData});
  }).catch(function(){status("unavailable")});
})();
;

/* Topic of the week: assets/weekly-topics.json from scripts/build-library.mjs (content/library/weekly-topics.json).
   Weeks start Monday 00:00 UTC at the anchor; before it the first topic is shown, after the last the list repeats. */
(function(){
  var box=document.getElementById("weekly-topic"),data=null,DAY=86400000;
  function render(){
    if(!data){box.hidden=true;return}
    var lang=document.documentElement.lang==="tr"?"tr":"en",n=data.topics.length,now=new Date();
    var start=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())-((now.getUTCDay()+6)%7)*DAY;
    var i=Math.max(0,Math.floor((start-Date.parse(data.anchorWeekStartUtc))/(7*DAY)))%n,t=data.topics[i][lang];
    document.getElementById("topic-track").textContent=t.track;
    var link=document.getElementById("topic-link");link.textContent=t.name;link.href=t.url;
    document.getElementById("topic-more").href=t.url;
    document.getElementById("topic-summary").textContent=t.summary;
    document.getElementById("topic-next").textContent=data.topics[(i+1)%n][lang].name;
    box.hidden=false;
    // The drawing is the same in both languages; it is fetched once per week shown.
    var thumb=document.getElementById("topic-thumb"),src=data.topics[i].thumb;
    if(src&&thumb.dataset.src!==src){thumb.dataset.src=src;thumb.textContent="";
      fetch(src).then(function(r){return r.ok?r.text():""}).then(function(svg){if(thumb.dataset.src===src&&/^<svg[\s>]/.test(svg))thumb.innerHTML=svg}).catch(function(){})}
  }
  fetch("/assets/weekly-topics.json").then(function(r){return r.ok?r.json():null})
    .then(function(d){data=d&&Array.isArray(d.topics)&&d.topics.length?d:null;render()}).catch(function(){});
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
})();
/* This week's events (Monday–Sunday, UTC) from /api/events — the R2 file site-events/events.json. */
(function(){
  var body=document.getElementById("event-rows"),events=null,failed=false,DAY=86400000,MAX=2;
  function fmtDay(ms){var d=new Date(ms),o={timeZone:"UTC"};return d.toLocaleDateString(MarketUI.locale(),Object.assign({weekday:"short"},o))+" "+d.toLocaleDateString(MarketUI.locale(),Object.assign({day:"numeric",month:"short"},o))}
  function status(text){body.innerHTML='<li class="ne-status"></li>';body.firstChild.textContent=text}
  function render(){
    var w=words(),lang=MarketUI.lang();
    if(events===null){if(failed)status(w.eventsFailed);return}
    // The next MAX upcoming events, this week or the next; a date-only event stays upcoming until its day ends.
    var now=Date.now(),shown=events.filter(function(e){var t=Date.parse(e.startAt),until=e.datePrecision==="DAY"?t+DAY:t;return until>now&&t<now+14*DAY})
      .sort(function(a,b){return Date.parse(a.startAt)-Date.parse(b.startAt)}).slice(0,MAX);
    if(!shown.length){status(w.eventsNone);return}
    body.innerHTML="";
    shown.forEach(function(e){
      var t=Date.parse(e.startAt),li=document.createElement("li");
      li.innerHTML='<span class="ne-when"><b></b><span></span></span><span class="ne-c"></span><span class="ne-lib"></span><span class="ne-title"></span>';
      var c=li.children;c[0].firstChild.textContent=fmtDay(t);c[0].lastChild.textContent=e.datePrecision==="DAY"?w.allDay:new Date(t).toISOString().slice(11,16);
      c[3].textContent=(e.title&&(e.title[lang]||e.title.en))||"";
      if(e.country){var flag=document.createElement("span");flag.className="ev-country";flag.textContent=e.country;c[1].appendChild(flag)}
      if(window.EventLinks)EventLinks.decorate(c[2],e,lang);
      body.appendChild(li);
    });
  }
  // Events are per language (the Turkish list can include Turkey-only events), so a language
  // switch fetches that language's list; an answer for a language no longer shown is ignored.
  new MutationObserver(function(){load();render()}).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  function useDemo(){if(window.DemoData&&DemoData.enabled){events=DemoData.events().events;document.getElementById("events-demo").hidden=false;return true}return false}
  var loadedLang=null;
  function load(){
    var lang=MarketUI.lang();if(lang===loadedLang)return;loadedLang=lang;
    fetch("/api/events?lang="+encodeURIComponent(lang),{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(data){
      if(lang!==loadedLang)return;failed=false;
      if(data&&Array.isArray(data.events)&&data.events.length)events=data.events;else if(!useDemo()){if(data&&!data.error)events=[];else failed=true}
      render();
    }).catch(function(){if(lang!==loadedLang)return;if(!useDemo())failed=true;render()});
  }
  load();
  render();
  // Links from events to library pages arrive separately; draw again once they are known.
  if(window.EventLinks)EventLinks.load().then(render);
})();
