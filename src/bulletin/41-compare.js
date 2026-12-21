  // Quick comparison (README "Quick comparison"): another analysed asset on this chart (line, ratio pane, correlation).
  // The choice is kept in this browser (localStorage "mlm-compare-v1") and applies to every asset but itself.
  // The choice belongs to the asset it was made on ("mlm-compare-v2": { BTCUSDT: "ETHUSDT", … }): BTC compared with
  // ETH stays so on BTC; another asset shows no comparison until one is chosen there.
  var CMP_KEY="mlm-compare-v2",cmpWrap=document.getElementById("cmp-wrap"),cmpBtn=document.getElementById("cmp-btn"),cmpMenu=document.getElementById("cmp-menu"),cmpChoices={};
  try{var savedCmp=JSON.parse(localStorage.getItem(CMP_KEY)||"{}");if(savedCmp&&typeof savedCmp==="object")cmpChoices=savedCmp;localStorage.removeItem("mlm-compare-v1")}catch(e){}
  function compareSym(){var c=cmpChoices[asset];return c&&c!==asset&&/^[A-Z0-9]{2,20}$/.test(c)?c:null}
  // Multi view link (README "Multi view"): this asset and the compared one (else BTC, or ETH on BTC) on this timeframe.
  function syncMultiLink(){var l=document.getElementById("multi-link");if(!l)return;var other=compareSym()||(asset==="BTCUSDT"?"ETHUSDT":"BTCUSDT");
    l.href="multi.html?assets="+encodeURIComponent(asset+","+other)+"&tf="+encodeURIComponent(MarketUI.timeframeOf(entry||{})||"1d")}
  function compareAssets(){var seen={};((publication&&publication.entries)||[]).forEach(function(e){var a=MarketUI.assetOf(e);if(/^[A-Z0-9]{2,20}$/.test(a)&&e.report)seen[a]=1});return Object.keys(seen).sort(MarketUI.byPopularity).filter(function(a){return a!==asset})}
  function closeCmpMenu(){cmpMenu.hidden=true;cmpBtn.setAttribute("aria-expanded","false")}
  // Searchable list (it has to hold many assets): a search box, "Show zones" while comparing, then None and the assets.
  // Zones are off by default while comparing (the two price paths are easier to read), on again without a comparison.
  var zonesWhileCmp=false,cmpZonesFor=null;
  function chooseCompare(sym){
    if(sym!==compareSym())zonesWhileCmp=false;
    if(sym)cmpChoices[asset]=sym;else delete cmpChoices[asset];
    try{localStorage.setItem(CMP_KEY,JSON.stringify(cmpChoices))}catch(e){}
    applyCompare();closeCmpMenu();cmpBtn.focus();
  }
  function renderCmpMenu(){
    var w=words(),cur=compareSym();cmpMenu.textContent="";
    var search=document.createElement("input");search.type="search";search.className="cmp-search";search.placeholder=w.compareSearch;search.setAttribute("aria-label",w.compareSearch);search.autocomplete="off";
    cmpMenu.appendChild(search);
    if(cur){
      var z=document.createElement("label");z.className="cmp-zones";var zi=document.createElement("input");zi.type="checkbox";zi.checked=zonesWhileCmp;var zt=document.createElement("span");zt.textContent=w.compareZones;
      zi.addEventListener("change",function(){zonesWhileCmp=zi.checked;applyCompare()});z.appendChild(zi);z.appendChild(zt);cmpMenu.appendChild(z);
    }
    var list=document.createElement("div");list.className="cmp-list";list.setAttribute("role","listbox");cmpMenu.appendChild(list);
    var empty=document.createElement("div");empty.className="cmp-empty";empty.textContent=w.compareNoMatch;empty.hidden=true;cmpMenu.appendChild(empty);
    var rows=[null].concat(compareAssets()).map(function(sym){
      var bt=document.createElement("button");bt.type="button";bt.setAttribute("aria-pressed",String(sym===cur));
      var nm=document.createElement("span");nm.textContent=sym?MarketUI.baseOf(sym):w.compareNone;bt.appendChild(nm);
      if(sym){var sm=document.createElement("small");sm.textContent=MarketUI.nameOf(sym);nm.appendChild(document.createTextNode(" "));nm.appendChild(sm)}
      bt.addEventListener("click",function(){chooseCompare(sym)});list.appendChild(bt);
      return{sym:sym,el:bt,text:sym?(MarketUI.baseOf(sym)+" "+MarketUI.nameOf(sym)).toLocaleLowerCase(MarketUI.locale()):""};
    });
    function filter(){
      var q=search.value.trim().toLocaleLowerCase(MarketUI.locale()),shown=0;
      rows.forEach(function(r){var on=!q?true:!!r.sym&&r.text.indexOf(q)>-1;r.el.hidden=!on;if(on)shown++});empty.hidden=shown>0;
    }
    search.addEventListener("input",filter);
    search.addEventListener("keydown",function(e){
      var vis=rows.filter(function(r){return!r.el.hidden});
      if(e.key==="Enter"){e.preventDefault();var first=vis.filter(function(r){return r.sym})[0]||vis[0];if(first)chooseCompare(first.sym)}
      else if(e.key==="ArrowDown"&&vis.length){e.preventDefault();vis[0].el.focus()}
    });
    list.addEventListener("keydown",function(e){
      if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;e.preventDefault();
      var vis=rows.filter(function(r){return!r.el.hidden}).map(function(r){return r.el}),i=vis.indexOf(document.activeElement);
      if(e.key==="ArrowUp"&&i<=0){search.focus();return}var n=vis[Math.max(0,Math.min(vis.length-1,i+(e.key==="ArrowDown"?1:-1)))];if(n)n.focus();
    });
    var n=document.createElement("p");n.className="cmp-note";n.textContent=w.compareNote;cmpMenu.appendChild(n);
    setTimeout(function(){search.focus()},0);
  }
  function applyCompare(){
    var on=!!liveChart&&!!liveChart.setCompare&&!!publication&&compareAssets().length>0;cmpWrap.hidden=!on;
    if(!on){closeCmpMenu();if(liveChart&&liveChart.setCompare)liveChart.setCompare(null);if(liveChart&&liveChart.setZonesVisible)liveChart.setZonesVisible(czVisible());return}
    var sym=compareSym();document.getElementById("cmp-label").textContent=words().compare+(sym?": "+MarketUI.baseOf(sym):"");syncMultiLink();
    cmpBtn.setAttribute("aria-pressed",String(!!sym));
    liveChart.setCompare(sym);
    if(cmpZonesFor!==asset){cmpZonesFor=asset;zonesWhileCmp=false}
    if(liveChart.setZonesVisible)liveChart.setZonesVisible((sym?zonesWhileCmp:true)&&czVisible());
    if(sym&&feedCtl&&feedCtl.get){var d=feedCtl.get(sym);if(d&&Number(d.c)>0)liveChart.setCompareLive(d.c)}
  }
  cmpBtn.addEventListener("click",function(e){e.stopPropagation();var open=cmpMenu.hidden;if(open){renderCmpMenu();closeIndMenu()}cmpMenu.hidden=!open;cmpBtn.setAttribute("aria-expanded",String(open))});
  cmpMenu.addEventListener("click",function(e){e.stopPropagation()});
  document.addEventListener("click",function(){if(!cmpMenu.hidden)closeCmpMenu()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!cmpMenu.hidden){closeCmpMenu();cmpBtn.focus()}});
  indBtn.addEventListener("click",function(e){e.stopPropagation();var open=indMenu.hidden;if(open&&!cmpMenu.hidden)closeCmpMenu();if(open)closePaMenu();indMenu.hidden=!open;indBtn.setAttribute("aria-expanded",String(open))});
  indMenu.addEventListener("click",function(e){e.stopPropagation()});
  (function(){var btn=document.getElementById("pa-btn"),menu=document.getElementById("pa-menu");
    btn.addEventListener("click",function(e){e.stopPropagation();var open=menu.hidden;if(open){closeIndMenu();if(!cmpMenu.hidden)closeCmpMenu()}menu.hidden=!open;btn.setAttribute("aria-expanded",String(open))});
    menu.addEventListener("click",function(e){e.stopPropagation()});
    document.addEventListener("click",closePaMenu);
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!menu.hidden){closePaMenu();btn.focus()}});})();
  indMenu.querySelector("input[data-fib]").addEventListener("change",function(e){setFibOn(e.target.checked)});
  // A book icon after each indicator that has a library page (README "Library links from the chart"); it opens the page in the
  // visitor's language in a new tab, so the chart stays as it is.
  var IND_LIB={ema:["hareketli-ortalamalar","moving-averages"],bb:["bollinger-bantlari","bollinger-bands"],st:["supertrend","supertrend"],psar:["parabolic-sar","parabolic-sar"],ichi:["ichimoku","ichimoku"],vwap:["vwap","vwap"],rsi:["rsi","rsi"],srsi:["stokastik-rsi","stochastic-rsi"],macd:["macd","macd"],obv:["obv","obv"],cvd:["cvd-kumulatif-hacim-farki","cvd"],oi:["acik-pozisyon","open-interest"],fund:["fonlama-orani","funding-rate"],lsr:["long-short-orani","long-short-ratio"],basis:["spot-vadeli-fark","spot-perp-basis"],liq:["likidasyonlar","liquidations"],fp:["footprint-grafik","footprint-chart"],tpo:["tpo-profili","tpo-profile"]};
  function indLibHref(k){var tr=document.getElementById("lang").value==="tr";return(tr?"/tr/kutuphane/":"/en/library/")+IND_LIB[k][tr?0:1]+"/"}
  function indLibLinks(){indMenu.querySelectorAll("a.ind-lib").forEach(function(a){var tr=document.getElementById("lang").value==="tr";a.href=indLibHref(a.dataset.k);a.title=tr?"Kütüphanede aç":"Open in the library";a.setAttribute("aria-label",a.parentNode.textContent.trim()+" · "+a.title)})}
  indMenu.querySelectorAll("input[data-ind]").forEach(function(box){var k=box.dataset.ind;if(!IND_LIB[k])return;var a=document.createElement("a");a.className="ind-lib";a.dataset.k=k;a.target="_blank";a.rel="noopener";
    a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H19"></path><path d="M8 7h7"></path></svg>';
    a.addEventListener("click",function(e){e.stopPropagation();a.href=indLibHref(k)});box.parentNode.appendChild(a)});
  indLibLinks();document.getElementById("lang").addEventListener("change",indLibLinks);
  indMenu.querySelectorAll("input[data-ind]").forEach(function(box){box.addEventListener("change",function(){indPrefs[box.dataset.ind]=box.checked;try{localStorage.setItem(IND_KEY,JSON.stringify(indPrefs))}catch(e){}applyIndicators()})});
  document.addEventListener("click",function(){if(!indMenu.hidden)closeIndMenu()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!indMenu.hidden){closeIndMenu();indBtn.focus()}});
