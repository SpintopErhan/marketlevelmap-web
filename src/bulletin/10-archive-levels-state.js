  // Archive view (README "Archive JSON"): &at=<publicationId> opens one earlier analysis of this pair, drawn on
  // today's candles exactly as it was published; nothing is recomputed.
  var at=q.get("at"),archived=null,archiveList=null;if(at&&!/^[A-Za-z0-9_-]{1,100}$/.test(at))at=null;
  function loadArchive(){
    if(!archiveList)archiveList=fetch("/api/archive?symbol="+encodeURIComponent(asset),{cache:"no-store"}).then(function(r){return r.ok?r.json():null})
      .then(function(d){return d&&Array.isArray(d.items)?d.items:[]}).catch(function(){return []});
    return archiveList;
  }
  function analysisUrl(item,withAt){var m=MarketUI.methodOf(item);return "bulletin?asset="+encodeURIComponent(asset)+(m==="pa"?"&method=pa":"")+"&tf="+encodeURIComponent(MarketUI.timeframeOf(item))+(withAt?"&at="+encodeURIComponent(item.publicationId):"")}
  function renderArchiveStrip(){
    var strip=document.getElementById("archive-strip");strip.hidden=!archived;if(!archived)return;
    var w=words();
    document.getElementById("archive-strip-text").textContent=w.archiveStrip.replace("{date}",MarketUI.dateTime(archived.analyzedAt))
      +(archived.liveFrom?" "+w.archiveLive.replace("{from}",MarketUI.dateTime(archived.liveFrom)).replace("{until}",MarketUI.dateTime(archived.liveUntil)):"");
    var back=document.getElementById("archive-strip-back");back.textContent=w.archiveBack;back.href=analysisUrl(archived,false);
  }
  var publication=null,entry=null,report=null,reportDemo=false,commentText=null,live=null,digits=null,showAll=false,pending=0;
  // Asset switch in place (README "Asset switch"): assetGen counts the assets shown, so an answer that arrives for an
  // earlier one is dropped; heldChart is the chart on screen, kept out of the page's hands while it loads the next asset's
  // candles in place (like a timeframe change);
  // awaitingReport holds the tables (only the header follows the live price) until the new report is in.
  var assetGen=0,heldChart=null,awaitingReport=false,switchTimer=null,feedCtl=null;
  // levelsIn: the asset's levels file is in (or failed). During a switch the new report is drawn only together with it,
  // so the key-level and volume-profile cards do not disappear for a moment and come back.
  var levelsIn=true,levelsWaiting=null,levelsTimer=null;
  function whenLevels(fn){if(levelsIn)fn();else levelsWaiting=fn}
  function levelsReady(){if(levelsIn)return;levelsIn=true;clearTimeout(levelsTimer);var fn=levelsWaiting;levelsWaiting=null;if(fn)fn()}
