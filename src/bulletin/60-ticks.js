  // Live ticks (several a second per asset): the header price follows every tick; the tables and cards measured
  // from the price are redrawn at most once a second (and once more after the last tick).
  var tickTimer=null,tickLast=0;
  function renderTick(){
    header();
    if(awaitingReport)return;
    var wait=1000-(Date.now()-tickLast);
    if(wait<=0){clearTimeout(tickTimer);tickTimer=null;tickLast=Date.now();renderAll(true)}
    else if(!tickTimer)tickTimer=setTimeout(function(){tickTimer=null;tickLast=Date.now();renderAll(true)},wait);
  }
  // soft: a live price tick. The indicator card depends on closed candles only, so it is recomputed when they change.
  function renderAll(soft){syncAlarmBtn();renderLock();renderSignals(!soft);header();renderGlance();renderArchiveStrip();renderNote();renderZones();renderRange();renderPaLayers();renderNoRange();renderFvg();renderStructure();renderLevels();renderVolumeProfile();renderChartTime();syncDownload();syncDraw()}
  new MutationObserver(function(){if(liveChart)liveChart.setLocale();renderAll();applyCompare()}).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});

  function select(chosen, button) {
    rpClose();entry=chosen;var request=++pending,tf=MarketUI.timeframeOf(chosen).toUpperCase();
    tabs.querySelectorAll(".tab").forEach(function(t){var on=t===button;t.setAttribute("aria-selected",String(on));t.tabIndex=on?0:-1});
    try{var next=new URL(location.href);next.searchParams.set("tf",MarketUI.timeframeOf(chosen));if(method==="pa")next.searchParams.set("method","pa");else next.searchParams.delete("method");next.hash="";history.replaceState(null,"",next.toString())}catch(e){}
    chartName.textContent=asset+" · "+tf;syncFsAsset();syncMultiLink();img.alt=asset+" "+tf+" chart";
    chartWhen=chosen.chartTime&&chosen.chartTime.at;chartKey=!chartWhen?"published":chosen.chartTime.source==="upload"?"chartUploaded":"chartAsOf";
    // Keep the boxes on screen and only replace their text once the next report is in.
    // The chart stays up too: the next timeframe is drawn out of sight, then swapped in.
    var chartReady=false,reportIn=false,chartIn=false;
    var done=function(){if(request===pending&&reportIn&&chartIn)endSwitch()};
    var paint=function(rep,demo){
      if(request!==pending)return;
      awaitingReport=false;
      var shown=liveChart;liveChart=null;
      report=rep;reportDemo=!!demo;commentText=null;renderAll();
      liveChart=shown;
      if(shown&&chartReady){applyReportToChart();applyLevelsToChart();if(priceNow())liveChart.setLivePrice(priceNow())}
      if(shown)renderChartTime();
    };
    // After an asset switch with no report to show, the tables are redrawn empty rather than left on the old asset.
    var reportDone=function(){if(request!==pending)return;if(awaitingReport){awaitingReport=false;renderAll()}reportIn=true;done()};
    // No analysis here: the whole asset ("not published yet") or this timeframe only.
    // Only for an asset without any analysis: a timeframe without one is marked on its tab instead ("yok").
    var na=document.getElementById("no-analysis");na.hidden=!(chosen.chartOnly&&noneAnalysed);na.firstChild.dataset.i18n=noneAnalysed?"noAnalysis":"noAnalysisTf";na.firstChild.textContent=words()[na.firstChild.dataset.i18n];
    if(chosen.report)loadReport(chosen).catch(function(){return null}).then(function(rep){whenLevels(function(){if(rep)paint(rep,false);sidePart("report");reportDone()})});
    else if(window.DemoData&&DemoData.enabled&&!chosen.chartOnly)whenLevels(function(){paint(DemoData.report(asset,MarketUI.timeframeOf(chosen),priceNow()),true);sidePart("report");reportDone()});
    else whenLevels(function(){awaitingReport=false;report=null;reportDemo=false;commentText=null;renderAll();sidePart("report");reportDone()});
    if(!chosen.report&&chosen.analysisComment)fetch(chosen.analysisComment.url,{cache:"no-store"}).then(function(r){return r.ok?r.text():""}).then(function(text){if(request===pending&&text){commentText=text;renderAll()}}).catch(function(){});
    if(!window.LiveChart){showPng(chosen);chartIn=true;done();return}
    // A chart is already on screen: swap its candles in place. Building a second one (1H is large)
    // blanked the panel and played the opening animation again.
    var reuse=liveChart||heldChart;
    if(reuse&&reuse.reload){
      reuse.reload(MarketUI.timeframeOf(chosen),{pair:asset,decimalsFor:MarketUI.digitsFor}).then(function(){
        if(request!==pending)return;
        liveChart=reuse;heldChart=null;
        chartReady=true;
        applyReportToChart();applyLevelsToChart();if(priceNow())liveChart.setLivePrice(priceNow());
        chart.dataset.state="live";expand.disabled=false;syncDownload();renderChartTime();syncDraw();renderSignals(true);
        chartIn=true;done();
      }).catch(function(){if(request===pending&&!liveChart){showPng(chosen);chartIn=true;done()}});
      return;
    }
    var slot=document.createElement("div");slot.className="live-chart";
    chart.appendChild(slot);chart.dataset.mode="live";if(!heldChart)chart.dataset.state="loading";
    LiveChart.show(slot,{pair:asset,timeframe:MarketUI.timeframeOf(chosen),decimalsFor:MarketUI.digitsFor,onChange:function(){if(request===pending)renderChartTime()}}).then(function(ctl){
      if(request!==pending){ctl.destroy();slot.remove();return}
      if(heldChart){try{heldChart.destroy()}catch(e){}heldChart=null}
      if(liveBox&&liveBox!==slot)liveBox.remove();
      slot.id="live-chart";slot.hidden=false;
      // chartReady here too: when the report arrives after the first chart is built, paint() must draw its zones.
      liveBox=slot;liveChart=ctl;chartReady=true;applyReportToChart();setTimeout(function(){renderSignals(true)},300);applyLevelsToChart();if(priceNow())liveChart.setLivePrice(priceNow());
      chart.dataset.state="live";expand.disabled=false;syncDownload();renderChartTime();syncDraw();
      chartIn=true;done();
    }).catch(function(){if(request!==pending)return;slot.remove();if(!liveChart)showPng(chosen);chartIn=true;done()});
  }
