  // ---- Asset switch in place (README "Asset switch") ----
  // Another asset from the band, the watchlist or the search window is shown without loading the page again: the
  // publication list and the live prices are already here, so only its report, levels and chart are fetched. The
  // address changes (back / forward move between assets). Anything unexpected falls back to loading the page.
  // An asset's rows: its analyses plus a chart-only row for every timeframe with candles but no Critical Zones analysis
  // (every asset shows the candles of every timeframe).
  // Tokenized stock check (README "Tokenized stocks", share check): a token that was more than 1% off its real share at
  // the close on one of the last 20 trading days gets a warning under the stock note.
  var shareCheck=null;
  function shareWarn(){
    var el=document.getElementById("share-warn");if(!el)return;
    var c=shareCheck&&MarketUI.isTokenized(asset)&&shareCheck[MarketUI.baseOf(asset).replace(/c$/,"")];
    if(!c||!c.flagged){el.hidden=true;return}
    var w=words(),p=Math.abs(c.maxAbs)*100,n=p.toLocaleString(MarketUI.locale(),{maximumFractionDigits:1});
    el.textContent=w.shareWarn.replace("{p}",MarketUI.lang()==="tr"?"%"+n:n+"%").replace("{d}",MarketUI.date(c.maxDate+"T00:00:00Z"));el.hidden=false;
  }
  fetch("/api/share-check").then(function(r){return r.ok?r.json():null}).then(function(d){if(d&&d.stocks){shareCheck=d.stocks;shareWarn()}}).catch(function(){});
  new MutationObserver(shareWarn).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  function rowsOf(sym){
    var rows=((publication&&publication.entries)||[]).filter(function(e){return(e.image||e.report)&&MarketUI.assetOf(e)===sym});
    var cz={};rows.forEach(function(e){if(MarketUI.methodOf(e)==="cz")cz[MarketUI.timeframeOf(e).toLowerCase()]=1});
    return rows.concat(chartOnlyRows(sym).filter(function(e){return!cz[MarketUI.timeframeOf(e)]}));
  }
  function endSwitch(){
    clearTimeout(switchTimer);switchTimer=null;
    // The indicator card waited for the report; now both the report and the candles are the new asset's.
    if(liveChart&&!awaitingReport)renderSignals(true);
    document.documentElement.classList.remove("mlm-leaving","mlm-switching");
    [].forEach.call(document.querySelectorAll(".mlm-going"),function(x){x.classList.remove("mlm-going")});
  }
  function switchAsset(sym,push,from){
    sym=String(sym||"").toUpperCase();
    if(sym===asset)return true;
    if(at||!publication||!/^[A-Z0-9]{2,20}$/.test(sym)||!rowsOf(sym).length)return false;
    try{
      var url=new URL(location.href);url.searchParams.set("asset",sym);url.searchParams.delete("at");url.searchParams.delete("share");url.hash="";sh=null;
      if(push!==false)history.pushState({asset:sym},"",url.toString());
      q=new URLSearchParams(url.search);
      assetGen++;asset=sym;early=null;
      // Feedback until the new asset is drawn: a thin bar along the top (the page itself is not dimmed: the tables and
      // the chart change in place, as on a timeframe change).
      document.documentElement.classList.add("mlm-switching");
      clearTimeout(switchTimer);switchTimer=setTimeout(endSwitch,15000);
      // The chart on screen loads the next asset's candles in place (select → reload); until then the page leaves it
      // alone, so the new price, levels or indicators never land on the previous asset's candles.
      if(window.MLMDraw)MLMDraw.detach();
      if(liveChart){heldChart=liveChart;liveChart=null}
      // Per-asset state: the tables keep the previous report on screen until the new one is in.
      awaitingReport=true;entry=null;report=null;reportDemo=false;commentText=null;
      live=feedCtl&&feedCtl.get?feedCtl.get(sym):null;digits=live&&Number(live.c)>0?MarketUI.digitsFor(live.c):null;lastHeadPrice=null;
      vpFile=null;levelMap={};vpMap={};tfStates=null;archiveList=null;archived=null;shareFile=null;paReady=null;
      sigKey="";
      paintAssetHead();header();
      [].forEach.call(band.querySelectorAll(".band-item"),function(a){if(a.firstChild&&a.firstChild.textContent===sym)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
      if(window.MLMPicker&&MLMPicker.setCurrent)MLMPicker.setCurrent(sym);
      if(window.MLMFlowMini&&MLMFlowMini.setAsset)MLMFlowMini.setAsset(sym);
      levelsIn=false;levelsWaiting=null;clearTimeout(levelsTimer);levelsTimer=setTimeout(levelsReady,2500);
      loadLevels(false);
      start(rowsOf(sym));
      return true;
    }catch(e){
      // Something went wrong half way: load the asset's page the usual way.
      try{var u=new URL(location.href);u.searchParams.set("asset",sym);location.href=u.toString()}catch(x){location.reload()}
      return true;
    }
  }
  window.MLMSwitchAsset=function(sym){return switchAsset(sym,true)};
  // Links to another asset (band, tables, archive) switch in place; a new tab, an archived analysis or another page
  // load as usual. Capture phase: before the page's other click handlers.
  document.addEventListener("click",function(e){
    if(e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    var a=e.target.closest&&e.target.closest("a[href]");if(!a||(a.target&&a.target!=="_self")||a.hasAttribute("download"))return;
    var u;try{u=new URL(a.href,location.href)}catch(x){return}
    if(u.origin!==location.origin||!/^\/bulletin(\.html)?$/.test(u.pathname)||u.searchParams.get("at")||u.searchParams.get("embed"))return;
    var sym=(u.searchParams.get("asset")||"BTCUSDT").toUpperCase();if(sym===asset)return;
    if(switchAsset(sym,true,a))e.preventDefault();
  },true);
  // Back / forward between assets.
  addEventListener("popstate",function(){
    var p=new URLSearchParams(location.search),sym=(p.get("asset")||"BTCUSDT").toUpperCase();
    if(p.get("at")){location.reload();return}
    if(sym!==asset&&!switchAsset(sym,false))location.reload();
  });
  // A pointer resting on another asset's link fetches its reports ahead of the click.
  var hoverTimer=null;
  document.addEventListener("pointerover",function(e){
    var a=e.target.closest&&e.target.closest("a.band-item[href],a.ap-row[href]");clearTimeout(hoverTimer);if(!a||!publication)return;
    hoverTimer=setTimeout(function(){
      var sym;try{sym=(new URL(a.href,location.href).searchParams.get("asset")||"").toUpperCase()}catch(x){return}
      if(sym&&sym!==asset)rowsOf(sym).forEach(function(e){if(e.report)loadReport(e).catch(function(){})});
    },150);
  });
})();
