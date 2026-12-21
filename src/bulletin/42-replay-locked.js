  /* Zone replay (README "Zone replay"): the program's zone archive of this chart, cut at its published analysis. The
     candles play from the chosen start; before the first evaluation its zones are shown (nothing earlier is known),
     then they change at every archived evaluation. Members only; nothing is evaluated. PA layers and indicators other
     than the EMAs are hidden meanwhile (they are of today). */
  var rp=null;
  function rpTable(a,ms){var cols=a.start.columns,rows=new Map(),put=function(r){var z={};cols.forEach(function(c,k){z[c]=r[k]});rows.set(z.lid,z)};
    if(ms<a.start.asOf)return rows;  // before the first published evaluation: no zones, only the candles (user 2026-12-16)
    a.start.rows.forEach(put);var ec=a.events.columns;
    for(var i=0;i<a.events.rows.length;i++){var r=a.events.rows[i],e={};ec.forEach(function(c,k){e[c]=r[k]});if(e.time>ms)break;
      if(e.kind==="start"){rows.clear();a.start.rows.forEach(put)}else if(e.kind==="born")rows.set(e.lid,{lid:e.lid,low:e.low,high:e.high,tier:e.tier,status:e.status,shown:e.shown});
      else if(e.kind==="ended")rows.delete(e.lid);else if(rows.has(e.lid)){var z=rows.get(e.lid);if(e.kind==="bounds"){z.low=e.low;z.high=e.high}else if(e.kind==="tier")z.tier=e.tier;else if(e.kind==="status")z.status=e.status;else if(e.kind==="shown")z.shown=e.shown}}
    return rows}
  function rpSync(){var btn=document.getElementById("rp-btn");btn.hidden=!(liveChart&&liveChart.setReplay&&isMember()&&!isLocked()&&!archived);if(btn.hidden&&rp)rpClose()}
  function rpClose(){if(!rp)return;clearInterval(rp.timer);rp=null;var bar=document.getElementById("rp-bar");bar.hidden=true;bar.innerHTML="";document.getElementById("rp-btn").setAttribute("aria-pressed","false");
    if(liveChart&&liveChart.setReplay){liveChart.setReplay(null);applyReportToChart()}}
  function rpLabel(){var w=words(),at=rp.times[rp.i];return w.rpAt.replace("{t}",MarketUI.dateTime(new Date(at*1000).toISOString()))+(at*1000<rp.a.start.asOf?' <span class="rp-note">· '+w.rpBefore+"</span>":"")}
  function rpDraw(){if(!rp||!rp.times.length)return;var at=rp.times[rp.i],close=liveChart.closeAt(at),list=[];
    rpTable(rp.a,at*1000).forEach(function(z){if(!z.shown)return;list.push({low:z.low,high:z.high,drawn:true,type:close!=null&&z.low>close?"resistance":"support"})});
    liveChart.setZones(list);liveChart.setReplay(at,rp.span);var s=document.getElementById("rp-slider");if(s)s.value=rp.i;var l=document.getElementById("rp-label");if(l)l.innerHTML=rpLabel()}
  function rpRender(msg){var bar=document.getElementById("rp-bar"),w=words();bar.hidden=false;
    if(msg){bar.innerHTML='<span class="rp-note">'+msg+"</span>";return}
    var opts=["arc","1w","1m","3m","6m"].map(function(k){return'<option value="'+k+'"'+(rp.from===k?" selected":"")+">"+w["rpFrom"+(k==="arc"?"Arc":k)]+"</option>"}).join("");
    bar.innerHTML='<button class="ghost-btn" id="rp-play" type="button">'+(rp.timer?"❚❚ "+w.rpPause:"▶ "+w.rpPlay)+'</button><label>'+w.rpStart+' <select id="rp-from">'+opts+'</select></label><input type="range" id="rp-slider" min="0" max="'+(rp.times.length-1)+'" step="1" value="'+rp.i+'"><span id="rp-label">'+rpLabel()+'</span><span class="rp-note">· '+w.rpSince.replace("{t}",MarketUI.dateTime(new Date(rp.a.start.asOf).toISOString()))+"</span>";
    document.getElementById("rp-from").onchange=function(e){clearInterval(rp.timer);rp.timer=null;rp.from=e.target.value;rpLoad()};
    document.getElementById("rp-slider").oninput=function(e){  // no rpRender here: rebuilding the bar would drop the slider being dragged
      if(rp.timer){clearInterval(rp.timer);rp.timer=null;document.getElementById("rp-play").textContent="▶ "+words().rpPlay}rp.i=+e.target.value;rpDraw()};
    document.getElementById("rp-play").onclick=function(){if(rp.timer){clearInterval(rp.timer);rp.timer=null;rpRender();return}
      if(rp.i>=rp.times.length-1)rp.i=0;var n=rp.times.length;rp.timer=setInterval(function(){if(!rp)return;if(rp.i>=n-1){clearInterval(rp.timer);rp.timer=null;rpRender();return}rp.i++;rpDraw()},n>300?40:90);rpRender()}}
  function rpLoad(){var key=asset+":"+MarketUI.timeframeOf(entry),a=rp.a,last=liveChart.candleTimes(),end=last[last.length-1],from=a.start.asOf/1000;
    if(rp.from!=="arc"){var d=new Date(end*1000);if(rp.from==="1w")d.setUTCDate(d.getUTCDate()-7);else d.setUTCMonth(d.getUTCMonth()-({"1m":1,"3m":3,"6m":6})[rp.from]);from=Math.min(from,d.getTime()/1000)}
    rpRender(words().rpLoading);
    liveChart.loadBack(from).then(function(){if(!rp||rp.key!==key)return;
      rp.times=liveChart.candleTimes().filter(function(t){return t>=from});rp.i=0;rp.span=Math.min(180,Math.max(60,rp.times.length));
      rpHide();rpRender();rpDraw()})}
  function rpHide(){  // today's PA layers and indicators would show the future: off while replaying
    if(liveChart.setFvg)liveChart.setFvg([]);if(liveChart.setStructure)liveChart.setStructure(null);if(liveChart.setPaRange)liveChart.setPaRange(null);if(liveChart.setLastValid)liveChart.setLastValid(null);
    if(liveChart.setIndicators)liveChart.setIndicators({ema:indPrefs.ema});if(liveChart.setDivergences)liveChart.setDivergences([],false)}
  function rpOpen(){if(rp){rpClose();return}var key=asset+":"+MarketUI.timeframeOf(entry);rp={key:key,from:"arc",i:0,times:[],timer:null};
    document.getElementById("rp-btn").setAttribute("aria-pressed","true");rpRender(words().rpLoading);
    fetch("/api/zone-archive?symbol="+encodeURIComponent(asset)+"&tf="+encodeURIComponent(MarketUI.timeframeOf(entry)),{credentials:"same-origin"}).then(function(r){return r.status===404?null:r.ok?r.json():Promise.reject(r)}).then(function(a){
      if(!rp||rp.key!==key)return;if(!a||!a.start){rpRender(words().rpNone);return}rp.a=a;rpLoad()}).catch(function(){if(rp&&rp.key===key)rpRender(words().rpFailed)})}
  document.getElementById("rp-btn").addEventListener("click",rpOpen);
  // Support or resistance now (user 2026-12-15: only where the price entered the zone): the chart reads its candles,
  // without a chart the report's side stands inside a zone (MarketUI.zoneSide).
  function sideOf(z,p){return liveChart&&liveChart.zoneSide?liveChart.zoneSide(z,p):MarketUI.zoneSide(z,p)}
  function applyReportToChart(){if(!liveChart)return;if(report&&report.locked)setTimeout(placeLockBand,60);applyIndicators();applyFib();liveChart.setZones(report&&Array.isArray(report.zones)?report.zones:[]);renderNoRange();applyPa();renderPaLayers();rpSync();if(rp&&rp.times&&rp.times.length){rpHide();rpDraw()}if(liveChart.setInternalStructure)liveChart.setInternalStructure(true,words().nextBosShort);czSync()}
  // Members-only timeframe (README "Accounts"): the server sent the key levels only (report.locked). The chart keeps
  // its candles and key levels; a blurred band and a side card say why and where to go.
  function viewerStatus(){var u=window.MLMAccount&&MLMAccount.user();return u?u.status:publication&&publication.viewer?publication.viewer.status:"guest"}
  function isMember(){return publication&&publication.viewer?!!publication.viewer.member:viewerStatus()==="approved"}
  function isLocked(){return !!(report&&report.locked)}
  function renderLock(){
    var locked=!!(report&&report.locked),w=words(),st=viewerStatus();
    var text=st==="suspended"?w.lockSuspended:st==="guest"?(MarketUI.isTokenized(asset)?w.lockGuestStock:w.lockGuest):w.lockFinish;
    var cta=st==="guest"?w.ctaSignIn:st==="suspended"?w.ctaAccount:w.ctaFinish;
    var href=st==="guest"?"/api/auth/google/start?return="+encodeURIComponent(location.pathname+location.search):"/account";
    // Access rule (README "Accounts", 28 Nov 2026): guests see the candles of every timeframe and the market data;
    // only the analysis is for members, so nothing covers the chart; the card says what is for members.
    document.getElementById("lock-band").hidden=true;
    var el=document.getElementById("lock-block");el.hidden=!locked;
    if(locked){el.querySelector(".lock-text").textContent=text;var a=el.querySelector(".lock-cta");a.textContent=cta;a.href=href}
  }
  // The band sits over the middle of the price pane (the first row of the chart's pane table), not over
  // the volume or indicator panes below it.
  function placeLockBand(){
    var band=document.getElementById("lock-band"),box=document.getElementById("live-chart"),row=box&&!box.hidden&&box.querySelector("table tr");
    if(!row){band.style.top="";band.style.height="";return}
    var top=row.getBoundingClientRect().top-chart.getBoundingClientRect().top,h=row.getBoundingClientRect().height;
    band.style.top=Math.round(top+h*0.22)+"px";band.style.height=Math.round(Math.max(170,h*0.56))+"px";
  }
  window.addEventListener("resize",function(){if(report&&report.locked)placeLockBand()});
  // account.js loads after this script and announces the signed-in user: redraw what depends on it.
  document.addEventListener("mlm-account",function(){renderLock();applyIndicators();syncDownload();if(document.getElementById("archive-block")&&!document.getElementById("archive-block").hidden)archive()});

