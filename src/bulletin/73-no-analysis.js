  // Assets without analysis (README "Assets without analysis"): one row per timeframe with candles, no report. The
  // page shows the chart, key levels, volume profile and indicators. Guests keep today's rules: tokenized stocks are
  // members only, crypto is open on 1D.
  var catalogMap=null,noneAnalysed=false;
  function chartOnlyRows(sym){
    var tfs=catalogMap&&catalogMap[sym];if(!tfs)return[];
    return tfs.map(function(tf){return{graphicKey:"CZ:"+sym+":"+tf,chartOnly:true}});
  }
  function start(rows){
    var gen0=assetGen;mtfRanges={};
    noneAnalysed=!rows.some(function(e){return!e.chartOnly});methodSwitch.hidden=true;
    czEntries=rows.filter(function(e){return MarketUI.methodOf(e)==="cz"}).sort(MarketUI.byTimeframe);
    paEntries=[];  // PA is published inside the Critical Zones reports (README "PA layers"); old PA: entries are not shown
    czEntries.forEach(function(e){if(e.report)loadReport(e).then(function(rep){if(gen0!==assetGen)return;mtfRanges[MarketUI.timeframeOf(e).toLowerCase()]=rep&&!rep.locked&&rep.pa&&rep.pa.range&&rep.pa.range.status==="READY"?rep.pa.range:null;renderRange()},function(){})});
    if(!czEntries.length){fail("notListed");return}
    // PA timeframes are listed with a confirmed range or with a "no confirmed range" notice (README "Price Action
    // view"), so their reports are read first; an empty report without the notice stays hidden.
    var gen=assetGen;
    var paLoaded=Promise.all(paEntries.map(function(e){return loadReport(e).catch(function(){return null})})).then(function(reps){
      if(gen!==assetGen)return null;
      // Price Action only with a PA analysis the viewer may see (guests never: it is analysis).
      paReady=paEntries.filter(function(e,i){return reps[i]&&!reps[i].locked&&(paRange(reps[i])||noRangeOf(reps[i]))});methodSwitch.hidden=!paReady.length;syncSwitch();return paReady;
    });
    showMethod("cz");
    archive();
  }
  if(at)loadArchive().then(function(items){
    archived=items.filter(function(item){return item.publicationId===at})[0]||null;
    if(!archived||!(archived.report||archived.image)){fail("archiveMissing");return}
    if(MarketUI.methodOf(archived)==="pa"){fail("archiveMissing");return}  // old Price Action analyses are not shown
    start([archived]);
  });
  else (early&&early.pub||fetch("/api/publication",{cache:"no-store"}).then(function(r){return r.ok?r.json():null})).then(function(body){
    if(!body){fail("unavailable");bootFeed();return}
    publication=body;
    MarketUI.catalog().then(function(c){catalogMap=c;bootFeed(body);start(rowsOf(asset))});
  }).catch(function(){fail("unavailable");bootFeed()});
  function loadReport(e){
    var key=e.publicationId||e.report.url;
    if(!paReports[key])paReports[key]=early&&early.reports[e.report.url]||fetch(e.report.url,{cache:"no-store"}).then(function(r){return r.ok?r.json():null});
    return paReports[key];
  }
  function syncSwitch(){
    methodSwitch.querySelectorAll("button").forEach(function(b){
      var m=b.dataset.method;b.setAttribute("aria-pressed",String(m===method));
      b.disabled=m==="cz"?!czEntries.length:!(paReady&&paReady.length);
      if(m==="cz"&&czEntries.length&&!czEntries.some(function(e){return!e.chartOnly}))b.dataset.none=words().noAnMethod;else delete b.dataset.none;
    });
    analysisBox.dataset.method=method;
  }
  function showMethod(next){
    var list=next==="pa"?(paReady||[]):czEntries;
    if(!list.length){if(next==="cz"&&!czEntries.length)fail("notListed");return}
    method=next;syncSwitch();tabs.textContent="";
    var wanted=(q.get("tf")||(entry?MarketUI.timeframeOf(entry):"")||(isMember()?"":"1d")).toLowerCase(),first=null;
    list.forEach(function(e){
      var b=document.createElement("button");b.type="button";b.className="tab"+(e.chartOnly?" noan":"");b.setAttribute("role","tab");b.textContent=MarketUI.timeframeOf(e).toUpperCase();
      if(e.chartOnly){b.dataset.none=words().noAnTab;b.title=words().noAnTabTitle}
      b.addEventListener("click",function(){select(e,b)});tabs.appendChild(b);
      if(!first||MarketUI.timeframeOf(e).toLowerCase()===wanted)first=first&&MarketUI.timeframeOf(first.e).toLowerCase()===wanted?first:{e:e,b:b};
    });
    page.dataset.state="live";select(first.e,first.b);
    // The side cards and the glance boxes fade in once, when the page opens. Afterwards a card that a
    // timeframe hides and shows again (e.g. a 1H report without zones) just appears, without replaying it.
    setTimeout(function(){document.getElementById("analysis").classList.add("settled")},1500);
  }
  methodSwitch.addEventListener("click",function(event){
    var b=event.target.closest("button[data-method]");if(!b||b.disabled||b.dataset.method===method)return;
    q.delete("tf");showMethod(b.dataset.method);
  });

  var band=document.getElementById("price-band"),bandRows={},feedBooted=false;
  function paintBand(sym,d){
    var rows=bandRows[sym];if(!rows)return;var p=Number(d.c);if(!(p>0))return;
    if(rows[0].digits==null)rows[0].digits=MarketUI.digitsFor(p);
    var change=Number(d.o)>0?p/Number(d.o)-1:NaN,price=MarketUI.price(p,rows[0].digits),pct=isFinite(change)?MarketUI.pct(change):"",cls="num chg "+MarketUI.signClass(change);
    rows.forEach(function(row){row.price.textContent=price;row.chg.textContent=pct;row.chg.className=cls});
  }
  function bootFeed(body){
    if(feedBooted)return;feedBooted=true;
    var seen={};((body&&body.entries)||[]).forEach(function(e){var a=MarketUI.assetOf(e);if(/^[A-Z0-9]{2,20}$/.test(a)&&(e.image||e.report))seen[a]=1});
    Object.keys(catalogMap||{}).forEach(function(a){seen[a]=1}); // assets without analysis too
    var list=Object.keys(seen).sort(MarketUI.byPopularity),rest=list.filter(function(s){return s!==asset});if(list.indexOf(asset)>-1)rest.push(asset);
    band.textContent="";
    var track=document.createElement("div");track.className="band-track";band.appendChild(track);
    [0,1].forEach(function(copy){rest.forEach(function(sym){
      var a=document.createElement("a");a.className="band-item";a.href="bulletin?asset="+encodeURIComponent(sym);if(sym===asset)a.setAttribute("aria-current","page");
      if(copy){a.setAttribute("aria-hidden","true");a.tabIndex=-1}
      a.innerHTML='<b></b><span class="num"></span><span class="num chg"></span>';a.firstChild.textContent=MarketUI.isTokenized(sym)?MarketUI.baseOf(sym):sym;track.appendChild(a);
      (bandRows[sym]||(bandRows[sym]=[])).push({price:a.children[1],chg:a.children[2],digits:null});
    })});
    band.hidden=!rest.length;
    var watch=rest.indexOf(asset)<0?rest.concat([asset]):rest;
    // Asset search and watchlist (README "Asset search and watchlist"): the same assets and live prices.
    if(window.MLMPicker)MLMPicker.init({assets:list.indexOf(asset)<0?list.concat([asset]):list,current:asset});
    // Crypto from the exchanges (MarketFeed), tokenized stocks from their pools on Base (OnchainFeed, every 30 s).
    var onData=function(sym,d){paintBand(sym,d);if(window.MLMPicker)MLMPicker.quote(sym,d);if(liveChart&&liveChart.setCompareLive&&sym===compareSym())liveChart.setCompareLive(d.c);if(sym!==asset)return;live=d;if(digits==null&&Number(d.c)>0)digits=MarketUI.digitsFor(d.c);if(reportDemo&&report&&!report._anchored){report=DemoData.report(asset,MarketUI.timeframeOf(entry),d.c);report._anchored=true;applyReportToChart()}if(liveChart)liveChart.setLivePrice(d.c);renderTick()};
    feedCtl=MarketFeed.start(watch.filter(function(s){return!MarketUI.isTokenized(s)}),{onData:onData});
    var stocks=watch.filter(MarketUI.isTokenized),stockQuotes={};if(stocks.length&&window.OnchainFeed)OnchainFeed.start(stocks,{onData:function(sym,d){stockQuotes[sym]=d;onData(sym,d)}});
    // feedCtl.get (asset switch, comparison) answers for both feeds.
    var cryptoGet=feedCtl&&feedCtl.get;if(feedCtl)feedCtl.get=function(sym){return MarketUI.isTokenized(sym)?stockQuotes[sym]||null:cryptoGet?cryptoGet(sym):null};
  }
  if(at)fetch("/api/publication",{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(bootFeed).catch(function(){bootFeed()});

