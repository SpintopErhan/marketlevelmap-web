/* Analysis page. The chart PNG, note and timeframes come from the active publication (/api/publication).
   Zones, key levels (MO, YO, PWO, ATH) and the note come from the engine's report JSON when the entry has
   one (README "Report JSON"); the daily and weekly opens and the live price come from MarketFeed.
   The chart itself is interactive (assets/live-chart.js): closed candles from R2 with the report's
   zones on top and the live price as a line; the published PNG is the fallback.
   Earlier analyses come from /api/archive. On preview hosts DemoData fills what the engine does not
   publish yet, with a "Sample data" badge. A switch chooses the discipline (README "Price Action view"):
   Critical Zones (CZ and CZ Short entries) or Price Action (PA entries with a confirmed range). */
(function(){
  var page=document.querySelector("main"),status=document.getElementById("page-status"),tabs=document.getElementById("tf-tabs");
  var chart=document.getElementById("chart"),img=document.getElementById("chart-img"),expand=document.getElementById("expand"),download=document.getElementById("download"),share=document.getElementById("share"),shareWrap=document.getElementById("share-wrap"),chartName=document.getElementById("chart-name"),chartTime=document.getElementById("chart-time");
  var noteBox=document.getElementById("note"),noteText=document.getElementById("note-text"),noteBy=document.getElementById("note-by");
  var zonesBlock=document.getElementById("zones-block"),zoneRows=document.getElementById("zone-rows");
  var levelsBlock=document.getElementById("levels-block"),levelRows=document.getElementById("level-rows");
  // The level tables are rebuilt on every price tick. While a pointer is pressed in one of them its rows
  // are left alone, so a click on an eye is not lost to a row swapped in between press and release.
  var pressedIn=null;
  [levelRows,document.getElementById("vp-rows"),document.getElementById("structure-rows"),zoneRows].forEach(function(t){t.addEventListener("pointerdown",function(){pressedIn=t})});
  ["pointerup","pointercancel"].forEach(function(n){document.addEventListener(n,function(){setTimeout(function(){pressedIn=null},0)},true)});
  var analysisBox=document.getElementById("analysis"),methodSwitch=document.getElementById("method-switch");
  var rangeBlock=document.getElementById("range-block"),rangeRows=document.getElementById("range-rows"),rangeSummary=document.getElementById("range-summary");
  var fvgBlock=document.getElementById("fvg-block"),fvgRows=document.getElementById("fvg-rows");
  var structureBlock=document.getElementById("structure-block"),structureRows=document.getElementById("structure-rows");
  var method="cz",czEntries=[],paEntries=[],paReady=null,paReports={};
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
  // Interactive chart (assets/live-chart.js): closed candles from R2 + report zones + live price line.
  // The published PNG is only loaded if the interactive chart cannot be built.
  var liveBox=document.getElementById("live-chart"),liveChart=null,chartWhen=null,chartKey="published";
  var LEVEL_ORDER=["DO","MH","MM","ML","WO","PWO","MO","YO","OATH","ATH","LH","PDH","PDL","PWH","PWL","PMH","PML"];
  // Levels the local program writes to levels.json keyLevels (the report's OATH, the previous ATH, is not shown then).
  var KEY_CODES=["DO","WO","PWO","MO","YO","MH","MM","ML","ATH","LH"];
  // LH (Listed High, tokenized stocks, README "Tokenized stocks"): { time, since } of the levels.json entry.
  var lhInfo=null;
  // Key levels shown on the chart: the visitor's choice (eye in the Key levels table), kept in this browser
  // for every asset and timeframe. None by default.
  var LEVELS_KEY="mlm-chart-levels-v1",levelMap={},chartLevels=[];
  try{var savedLevels=JSON.parse(localStorage.getItem(LEVELS_KEY)||"[]");if(Array.isArray(savedLevels))chartLevels=savedLevels.map(String)}catch(e){}
  // Volume profile levels (report levels PD… / PW… / PM…): own table and teal lines, POC solid, VAH / VAL dashed.
  // The visitor's choice is kept separately; without one only the POCs are shown.
  var VP_GROUPS=[["PD","vpDay"],["PW","vpWeek"],["PM","vpMonth"]],VP_PARTS=["VAH","POC","VAL"],VP_KEY="mlm-chart-vp-v1",vpMap={},vpLevels=["PDPOC","PWPOC","PMPOC"];
  try{var savedVp=JSON.parse(localStorage.getItem(VP_KEY)||"null");if(Array.isArray(savedVp))vpLevels=savedVp.map(String)}catch(e){}
  function applyLevelsToChart(){if(liveChart)liveChart.setLevels(chartLevels.filter(function(code){return levelMap[code]>0}).map(function(code){return{code:code,price:levelMap[code]}}).concat(
    vpLevels.filter(function(code){return vpMap[code]>0}).map(function(code){return{code:code,price:vpMap[code],color:"ink",solid:/POC$/.test(code)}})))}
  function setVpLevels(codes){vpLevels=codes;try{localStorage.setItem(VP_KEY,JSON.stringify(vpLevels))}catch(e){}applyLevelsToChart();renderVolumeProfile()}
  function toggleChartLevel(code,on){
    chartLevels=chartLevels.filter(function(c){return c!==code});if(on)chartLevels.push(code);
    try{localStorage.setItem(LEVELS_KEY,JSON.stringify(chartLevels))}catch(e){}
    applyLevelsToChart();
  }
  function paintAssetHead(){
    document.getElementById("title").textContent=MarketUI.nameOf(asset);
    var base=MarketUI.baseOf(asset)||asset,hue=0,icon=document.getElementById("asset-icon");
    // Tokenized stocks (README "Tokenized stocks"): what their price is, and what the grey bands on the chart mean.
    document.getElementById("stock-note").hidden=document.getElementById("stock-short").hidden=!MarketUI.isTokenized(asset);shareWarn();for(var i=0;i<base.length;i++)hue=(hue*31+base.charCodeAt(i))%360;icon.textContent=base;icon.style.background="hsl("+hue+" 62% 64%)";
    document.getElementById("archive-title").textContent=words().archiveTitle.replace("{asset}",asset);
    document.title=asset+" · "+(copy[document.getElementById("lang").value]||copy.en).title;
    var f=document.getElementById("flow-link");if(f){f.hidden=!/USDT$/.test(asset);if(!f.hidden)f.href="flow?asset="+encodeURIComponent(asset)}
  }
  paintAssetHead();

  // Side cards (README "Analysis page card order"): they fill as their data arrives (levels file, report, chart), and a
  // card that arrived late used to drop in above the others. The column now opens once the report and the levels file
  // are in (or failed), so every card appears at once in the saved order; at most 3 s after the page starts.
  var sideCol=document.querySelector(".side-col"),sideWait={report:false,levels:!!at};
  function sideOpen(){if(sideCol)sideCol.classList.remove("so-wait")}
  function sidePart(k){sideWait[k]=true;if(sideWait.report&&sideWait.levels)sideOpen()}
  setTimeout(sideOpen,3000);
  function fail(key){sideOpen();page.dataset.state="unavailable";status.dataset.i18n=key;status.textContent=words()[key]}
  function badge(block,on){block.querySelector(".demo-badge").hidden=!on}
  var lastHeadPrice=null;
  function priceNow(){return live&&Number(live.c)>0?Number(live.c):null}

  function header(){
    var w=words(),p=priceNow();document.getElementById("archive-title").textContent=w.archiveTitle.replace("{asset}",asset);
    var lp=document.getElementById("live-price");
    if(p&&lastHeadPrice&&p!==lastHeadPrice){
      // Restart the flash without reading the layout (offsetWidth forced a full page layout on every tick).
      var cls=p>lastHeadPrice?"tick-up":"tick-down",other=cls==="tick-up"?"tick-down":"tick-up";lp.classList.remove(other);
      if(lp.classList.contains(cls)&&lp.getAnimations)lp.getAnimations().forEach(function(a){a.cancel();a.play()});
      else if(lp.classList.contains(cls)){lp.classList.remove(cls);void lp.offsetWidth;lp.classList.add(cls)}
      else lp.classList.add(cls)}
    if(p)lastHeadPrice=p;lp.textContent=p?MarketUI.price(p,digits):"—";
    var c=document.getElementById("live-change"),r=p&&Number(live.o)>0?p/Number(live.o)-1:NaN;c.textContent=isFinite(r)?MarketUI.pct(r):"";c.className="num chg "+MarketUI.signClass(r);
    chart.dataset.loading=w.chartLoading;chart.dataset.unavailable=w.chartUnavailable;
  }

  // A "ladder": rows sorted by price, highest first, with the current price inserted where it falls.
  function nowRow(cols,p){var tr=document.createElement("tr");tr.className="now";tr.innerHTML='<td colspan="'+cols+'"></td>';tr.firstChild.textContent=words().current;var b=document.createElement("b");b.textContent=MarketUI.price(p,digits);tr.firstChild.appendChild(b);return tr}
  function distanceCell(td,ratio){td.textContent=isFinite(ratio)?MarketUI.pct(ratio):"—";td.className="r num "+MarketUI.signClass(ratio)}
  // Price Action: the confirmed range (RH = resistance, EQ = equilibrium, RL = support zone of the report).
  // PA layers (README "PA layers", user 2026-12-14): the Critical Zones report carries `pa` (structure, labelled highs
  // and lows, AVWAP, open FVGs, the main trend range), drawn as five switchable layers like the local program (all off
  // at first, kept in this browser). Not in the archive view: an old evaluation would mislead.
  var PA_KEY="mlm-pa-layers-v1",PA_LAYERS=["structure","swings","avwap","fvg","range"],paOn={},mtfRanges={};
  try{var keptOn=JSON.parse(localStorage.getItem(PA_KEY)||"{}");PA_LAYERS.forEach(function(k){paOn[k]=keptOn[k]===true})}catch(e){PA_LAYERS.forEach(function(k){paOn[k]=false})}
  function paOf(){return report&&!report.locked&&!archived&&report.pa&&typeof report.pa==="object"?report.pa:null}
  function paRangeOf(){var pa=paOf();return pa&&pa.range&&pa.range.status==="READY"?pa.range:null}
  function paPosition(rg,p){
    var hi=Number(rg.rh.price),lo=Number(rg.rl.price),b=rg.balancePct||[45,55];if(!(hi>lo)||!p)return null;
    var pct=(p-lo)/(hi-lo)*100,edge=Math.round(pct*1e6)/1e6;
    return{pct:pct,zone:edge>b[1]?"premium":edge<b[0]?"discount":"balance"};
  }
  function paStructure(){  // the shape the Structure table reads, from pa.structure
    var pa=paOf(),st=pa&&pa.structure;if(!st||!(paOn.structure||paOn.swings||paOn.avwap))return null;
    return{state:st.state,protectedLevel:st.protectedLevel,avwap:paOn.avwap&&st.avwap?{value:st.avwap.value,anchorTime:st.avwap.anchorTime}:null,
      events:paOn.structure?st.events||[]:[],sweeps:[],points:null,asOf:pa.asOf||report.analyzedAt};
  }
  // FVG shown (user 2026-12-15): the open gap nearest the price and the newest one (one when they are the same)
  function paFvgPick(list){
    var pa=paOf(),p=priceNow()||(pa&&Number(pa.close)),open=(list||[]).filter(function(f){return Number(f.low)>0&&Number(f.high)>Number(f.low)});
    if(!open.length)return[];if(!(p>0))return open.slice(0,1);
    var gap=function(f){return p>f.high?p-f.high:p<f.low?f.low-p:0},near=open[0],newest=open[0];
    open.forEach(function(f){if(gap(f)<gap(near))near=f;if(Date.parse(f.createdAt)>Date.parse(newest.createdAt))newest=f});
    return near===newest?[near]:[near,newest];
  }
  function renderPaLayers(){  // the PA menu above the chart, like Indicators (user 2026-12-14)
    var wrap=document.getElementById("pa-wrap"),menu=document.getElementById("pa-menu"),pa=paOf(),w=words();wrap.hidden=!pa;if(!pa){closePaMenu();return}
    var sw={structure:"#e27bd0",swings:"var(--up,#3c7a57)",avwap:"var(--fg)",fvg:"var(--muted)",range:"#2f5d7c"},n=0;
    menu.textContent="";
    PA_LAYERS.forEach(function(k){
      var l=document.createElement("label"),c=document.createElement("input"),i=document.createElement("i"),t=document.createElement("span");
      c.type="checkbox";c.checked=!!paOn[k];if(paOn[k])n++;i.className="pa-sw";i.style.background=sw[k];t.textContent=w["l"+k.charAt(0).toUpperCase()+k.slice(1)];
      c.addEventListener("change",function(){paOn[k]=c.checked;try{localStorage.setItem(PA_KEY,JSON.stringify(paOn))}catch(e){}applyPa();renderFvg();renderStructure();paCount()});
      l.appendChild(c);l.appendChild(i);l.appendChild(t);menu.appendChild(l);
    });
    paCount();
  }
  function paCount(){var n=PA_LAYERS.filter(function(k){return paOn[k]}).length;document.getElementById("pa-label").textContent=n?"PA ("+n+")":"PA"}
  function closePaMenu(){var m=document.getElementById("pa-menu");if(m&&!m.hidden){m.hidden=true;document.getElementById("pa-btn").setAttribute("aria-expanded","false")}}
  function applyPa(){  // the chart follows the switches and the report's pa
    if(!liveChart)return;var pa=paOf(),st=pa&&pa.structure,rg=paRangeOf(),d=digits;
    if(liveChart.setFvg)liveChart.setFvg(pa&&paOn.fvg?paFvgPick(pa.fvg):[]);
    if(liveChart.setStructure)liveChart.setStructure(st&&(paOn.structure||paOn.avwap||paOn.swings)?{state:st.state,events:paOn.structure?st.events||[]:[],sweeps:[],
      avwap:paOn.avwap&&st.avwap?{points:(st.avwap.points||[]).map(function(x){return{time:x[0],value:x[1]}})}:null,
      points:paOn.swings?{main:(pa.swings||[]).map(function(x){return{label:x[3],time:x[1],price:x[2]}})}:null}:null);
    if(liveChart.setPaRange){
      var w=words(),lbl=function(name,e){return name+" "+MarketUI.price(Number(e.price),d)+(e.confirmed===false?" · "+w.rCand:"")};
      var start=rg?(Date.parse(rg.rh.time)<Date.parse(rg.rl.time)?rg.rh.time:rg.rl.time):null;
      liveChart.setPaRange(rg&&paOn.range?{start:start,bands:[["resistance",rg.rh.band[0],rg.rh.band[1],lbl("RH",rg.rh)],["equilibrium",rg.eq.band[0],rg.eq.band[1],lbl("EQ",rg.eq)],["support",rg.rl.band[0],rg.rl.band[1],lbl("RL",rg.rl)]]}:null);
    }
  }
  function paRange(rep){
    var zones=rep&&Array.isArray(rep.zones)?rep.zones:[],one=function(type){var list=zones.filter(function(z){return z&&z.type===type&&Number(z.low)>0&&Number(z.high)>0});return list.length===1?list[0]:null};
    var rh=one("resistance"),eq=one("equilibrium"),rl=one("support");
    return rh&&eq&&rl?{RH:rh,EQ:eq,RL:rl}:null;
  }
  function bounds(z){return{low:Math.min(Number(z.low),Number(z.high)),high:Math.max(Number(z.low),Number(z.high))}}
  function zoneRatio(p,low,high){return !p?NaN:p<low?low/p-1:p>high?high/p-1:0}
  // Where the price sits: 0 % at the range low, 100 % at the range high; read against the EQ band.
  function rangeReading(range,p){
    var top=bounds(range.RH).high,bottom=bounds(range.RL).low,eq=bounds(range.EQ),width=top-bottom;
    if(!(width>0)||!p)return{width:width,pct:NaN,where:""};
    var where=p>top?"aboveRange":p<bottom?"belowRange":p>eq.high?"premium":p<eq.low?"discount":"equilibrium";
    return{width:width,pct:(p-bottom)/width,where:where};
  }
  function percentText(value){return MarketUI.lang()==="tr"?"%"+value:value+"%"}
  // V2 "at a glance": direction, place in the range and AVWAP (Price Action), then the nearest zone above
  // and below the live price (both methods). Built from the report already shown in the tables.
  // Timeframe alignment (library "timeframe triples": structure → bias → detail): the three timeframes looked at
  // for the open chart, from the directions in "Structure by timeframe". Shown only once all of them are known.
  var tfStates=null,TF_TRIPLES={"1h":["1d","4h","1h"],"4h":["1w","1d","4h"],"1d":["1w","1d","4h"],"1w":["1w","1d","4h"]};
  function tfAlignment(w){
    var triple=TF_TRIPLES[MarketUI.timeframeOf(entry||{})];if(!tfStates||!triple||!isMember())return null;
    var arrow=function(s){return s==="bullish"?"↑":s==="bearish"?"↓":"–"},states=triple.map(function(tf){return tfStates[tf]||null});
    var value=triple.map(function(tf,i){return tf.toUpperCase()+" "+arrow(states[i])}).join("  ");
    var known=states.every(function(x){return x==="bullish"||x==="bearish"});
    if(!known)return[w.glanceTf,value,""];
    if(states[0]===states[1]&&states[1]===states[2])return[w.glanceTfAligned,value,states[0]==="bullish"?"up":"down"];
    if(states[0]===states[1])return[w.glanceTfMain.replace("{dir}",arrow(states[0])).replace("{tf}",triple[2].toUpperCase()),value,""];
    return[w.glanceTfConflict,value,""];
  }
  // Fibonacci of the current leg (library page): 1 at the protected swing, 0 at the leg extreme. Opt-in on the chart.
  var FIB_KEY="mlm-chart-fib-v1",fibOn=false;try{fibOn=localStorage.getItem(FIB_KEY)==="1"}catch(e){}
  function fibOf(st){
    if(!st||st.state==="undetermined"||!st.protectedLevel||!st.points||!Array.isArray(st.points.main))return null;
    var leg=st.points.main.filter(function(x){return x.role==="LEG_EXTREME"})[0],a=Number(st.protectedLevel.price),b=leg&&Number(leg.price);
    if(!(a>0)||!(b>0)||a===b)return null;
    return{start:a,end:b,startTime:st.protectedLevel.time,band:[b+(a-b)*0.618,b+(a-b)*0.786]};
  }
  function setFibOn(on){
    fibOn=!!on;try{localStorage.setItem(FIB_KEY,fibOn?"1":"0")}catch(e){}
    var box=document.querySelector("#ind-menu input[data-fib]");if(box)box.checked=fibOn;
    document.querySelectorAll("#structure-rows input.eye").forEach(function(e){e.checked=fibOn});
    applyFib();
  }
  function applyFib(){
    if(!liveChart||!liveChart.setFib)return;
    var fib=method==="pa"&&fibOn&&report?fibOf(report.structure):null,tr=MarketUI.lang()==="tr",n=function(x){return tr?x.replace(".",","):x};
    liveChart.setFib(fib?{start:fib.start,end:fib.end,startTime:fib.startTime,labels:["Fib "+n("0.618")+"–"+n("0.786"),n("0.5"),"0","1"]}:null);
  }
  function renderGlance(){
    var box=document.getElementById("glance"),w=words(),p=priceNow(),items=[];
    if(!report){box.hidden=true;return}
    if(method==="pa"){
      var st=report.structure&&typeof report.structure==="object"?report.structure:null;
      if(st&&st.state)items.push([w.structureState,w["state_"+st.state]||st.state,st.state==="bullish"?"up":st.state==="bearish"?"down":""]);
      var align=tfAlignment(w);if(align)items.push(align);
      var range=paRange(report),reading=range&&rangeReading(range,p);
      if(reading&&isFinite(reading.pct))items.push([w.glanceRange,reading.where==="aboveRange"||reading.where==="belowRange"?w[reading.where]:percentText(Math.round(reading.pct*100))+" · "+w[reading.where],""]);
      var av=st&&st.state!=="undetermined"&&st.avwap&&Number(st.avwap.value)>0?Number(st.avwap.value):null;
      if(av&&p)items.push(["AVWAP",p>=av?w.glanceAbove:w.glanceBelow,p>=av?"up":"down"]);
    }
    if(p){
      var above=null,below=null;
      (Array.isArray(report.zones)?report.zones:[]).forEach(function(z){if(!z||z.drawn===false||!(Number(z.low)>0)||!(Number(z.high)>0))return;var b=bounds(z);if(b.low>p&&(!above||b.low<above))above=b.low;if(b.high<p&&(!below||b.high>below))below=b.high});
      if(above)items.push([w.glanceAboveZone,MarketUI.pct(above/p-1),"up"]);
      if(below)items.push([w.glanceBelowZone,MarketUI.pct(below/p-1),"down"]);
    }
    items=items.slice(0,4);box.hidden=!items.length;
    // Live prices re-render the page often: the boxes are rebuilt (and animate in) only when their set
    // changes; otherwise only their values are updated in place.
    var shape=items.map(function(it){return it[0]}).join("|");
    if(box.dataset.shape!==shape){
      box.dataset.shape=shape;box.textContent="";
      items.forEach(function(){var d=document.createElement("div");d.appendChild(document.createElement("span"));d.appendChild(document.createElement("b"));box.appendChild(d)});
    }
    items.forEach(function(it,i){var d=box.children[i],numeric=it[0]===w.glanceAboveZone||it[0]===w.glanceBelowZone;d.firstChild.textContent=it[0];d.lastChild.textContent=it[1];d.lastChild.className=(it[2]||"")+(numeric?" num":"")});
  }
  function renderRange(){  // the main trend range card (always, when the report has one): direction, position, edges, timeframes
    var rg=paRangeOf();rangeBlock.hidden=!rg;if(!rg)return;
    var p=priceNow(),w=words(),d=digits,here=paPosition(rg,p);
    rangeSummary.textContent="";
    var line=document.createElement("span");line.textContent=w.rDir+" ";var b=document.createElement("b");b.textContent=rg.direction==="bullish"?w.rUp:w.rDown;line.appendChild(b);
    line.appendChild(document.createTextNode(" · "+w.rSince+" "+MarketUI.date(rg.startTime)+(rg.asOf?" · "+w.rAsOf.replace("{date}",MarketUI.dateTime(rg.asOf)):"")));rangeSummary.appendChild(line);
    if(here){var pos=document.createElement("span");pos.className="pos";var parts=w.rPos.split(/(\{z\}|\{p\})/);
      parts.forEach(function(x){if(x==="{z}"){var z=document.createElement("b");z.textContent=w["z"+here.zone];pos.appendChild(z)}else if(x==="{p}")pos.appendChild(document.createTextNode(percentText(Math.round(here.pct))));else pos.appendChild(document.createTextNode(x))});
      rangeSummary.appendChild(pos)}
    var rows=document.createDocumentFragment(),placed=!p;
    [["RH","resistance",rg.rh],["EQ","equilibrium",rg.eq],["RL","support",rg.rl]].forEach(function(item){
      var lo=Math.min(item[2].band[0],item[2].band[1]),hi=Math.max(item[2].band[0],item[2].band[1]);
      if(!placed&&hi<p){rows.appendChild(nowRow(3,p));placed=true}
      var tr=document.createElement("tr");tr.innerHTML='<td><span class="badge"></span></td><td class="num"></td><td></td>';
      var c=tr.children;c[0].firstChild.className="badge "+item[1];c[0].firstChild.textContent=item[0]+" "+MarketUI.price(Number(item[2].price),d);
      if(item[2].time){var sm=document.createElement("small");sm.className="badge-date";sm.textContent=" "+MarketUI.date(item[2].time)+(item[2].confirmed===false?" · "+w.rCand:"");c[0].appendChild(sm)}
      c[1].textContent=MarketUI.price(lo,d)+" – "+MarketUI.price(hi,d);
      var ratio=zoneRatio(p,lo,hi);distanceCell(c[2],ratio);if(ratio===0&&p)c[2].textContent=w.inside;
      rows.appendChild(tr);
    });
    if(!placed)rows.appendChild(nowRow(3,p));
    rangeRows.textContent="";rangeRows.appendChild(rows);
    // every published timeframe of this asset, 1W first; "aligned" when the ones outside balance agree
    var tfs=document.getElementById("range-tfs"),cur=MarketUI.timeframeOf(entry||{}).toLowerCase(),list=[];
    ["1w","1d","4h","1h"].forEach(function(tf){var r=tf===cur?rg:mtfRanges[tf],at_=r&&paPosition(r,p);if(at_)list.push([tf,at_])});
    tfs.hidden=list.length<2;
    if(list.length>1){var zs={};list.forEach(function(x){if(x[1].zone!=="balance")zs[x[1].zone]=1});
      tfs.textContent=w.rTfs+": "+list.map(function(x){return x[0].toUpperCase()+" "+w["z"+x[1].zone]+" "+percentText(Math.round(x[1].pct))}).join(" · ")+" — "+(Object.keys(zs).length<=1?w.rAligned:w.rMixed)}
  }
  function renderFvg(){
    var pa=paOf(),list=pa&&paOn.fvg&&Array.isArray(pa.fvg)?paFvgPick(pa.fvg):[];
    fvgBlock.hidden=!list.length;if(!list.length)return;
    var fvgNote=document.getElementById("fvg-note"),fvgAt=pa.asOf||report.analyzedAt;fvgNote.hidden=!fvgAt;  // the layers follow every candle
    if(fvgAt)fvgNote.textContent=words().fvgAsOf.replace("{date}",MarketUI.dateTime(fvgAt));
    var p=priceNow(),w=words(),rows=document.createDocumentFragment(),placed=!p;
    list.slice().sort(function(a,b){return Number(b.high)-Number(a.high)}).forEach(function(f){
      if(!placed&&Number(f.high)<p){rows.appendChild(nowRow(4,p));placed=true}
      var tr=document.createElement("tr");tr.innerHTML='<td><span class="badge fvg"></span></td><td class="num"></td><td class="r num"></td><td></td>';
      var c=tr.children;c[0].firstChild.textContent=String(f.direction).toLowerCase()==="bullish"?w.fvgUp:w.fvgDown;
      c[1].textContent=MarketUI.price(Number(f.low),digits)+" – "+MarketUI.price(Number(f.high),digits);
      c[2].textContent=percentText(Math.round(Number(f.filledPercent)||0));
      var ratio=zoneRatio(p,Number(f.low),Number(f.high));distanceCell(c[3],ratio);if(ratio===0&&p)c[3].textContent=w.inside;
      rows.appendChild(tr);
    });
    if(!placed)rows.appendChild(nowRow(4,p));
    fvgRows.textContent="";fvgRows.appendChild(rows);
  }
  // The explanation above the Structure table, with BOS, CHoCH, Sweep and AVWAP as library links (README "Library links").
  var structureLib={
    BOS:{en:["/en/library/break-of-structure-bos/","What is a BOS? (library)"],tr:["/tr/kutuphane/yapi-kirilimi-bos/","BOS nedir? (kütüphane)"]},
    CHoCH:{en:["/en/library/change-of-character-choch/","What is a CHoCH? (library)"],tr:["/tr/kutuphane/karakter-degisimi-choch/","CHoCH nedir? (kütüphane)"]},
    Sweep:{en:["/en/library/sweep/","What is a sweep? (library)"],tr:["/tr/kutuphane/sweep/","Sweep nedir? (kütüphane)"]},
    AVWAP:{en:["/en/library/anchored-vwap-avwap/","What is an AVWAP? (library)"],tr:["/tr/kutuphane/avwap-sabitlenmis-vwap/","AVWAP nedir? (kütüphane)"]}
  };
  function renderStructureSub(w){
    var sub=document.getElementById("structure-sub"),lang=document.getElementById("lang").value==="tr"?"tr":"en";
    sub.textContent="";
    w.structureSub.split(/(BOS|CHoCH|Sweep|AVWAP)(?=:)/).forEach(function(part){
      var lib=structureLib[part];
      if(!lib){sub.appendChild(document.createTextNode(part));return}
      var a=document.createElement("a");a.className="lib-link";a.href=lib[lang][0];a.textContent=part;
      a.setAttribute("aria-label",lib[lang][1]);a.title=lib[lang][1];
      sub.appendChild(a);
    });
  }
  // Price Action structure (README "Price Action view"): direction, protected level, events and sweeps, newest first.
  // Structure by timeframe (publication contract 2026-11-04): one row per PA timeframe from the pair's live PA
  // reports, each with its own analysis time; nothing is recomputed and no value is borrowed from another timeframe.
  function renderTfSummary(){
    var box=document.getElementById("tf-summary"),body=document.getElementById("tf-summary-rows");
    if(method!=="pa"||at||!paEntries.length){box.hidden=true;tfStates=null;return}
    var gen=assetGen;
    Promise.all(paEntries.map(function(e){return loadReport(e).catch(function(){return null})})).then(function(reps){
      if(gen!==assetGen)return;
      var w=words(),rows=document.createDocumentFragment(),current=MarketUI.timeframeOf(entry||{});
      ["1h","4h","1d","1w"].forEach(function(tf){
        var i=paEntries.findIndex(function(e){return MarketUI.timeframeOf(e)===tf}),rep=i>-1?reps[i]:null,st=rep&&rep.structure;
        var tr=document.createElement("tr");if(tf===current)tr.className="current";
        tr.innerHTML='<td><a></a></td><td></td><td></td><td class="r num"></td><td class="r num"></td>';var c=tr.children;
        c[0].firstChild.textContent=tf.toUpperCase();if(i>-1)c[0].firstChild.href=analysisUrl(paEntries[i],false);
        if(!rep){c[1].colSpan=4;c[1].textContent=w.noPaAnalysis;tr.removeChild(c[4]);tr.removeChild(c[3]);tr.removeChild(c[2])}
        else if(rep.locked){c[1].colSpan=3;c[1].className="tf-locked";c[1].textContent="🔒 "+w.membersOnly;tr.removeChild(c[3]);tr.removeChild(c[2]);c[2].textContent=MarketUI.date(rep.analyzedAt)}
        else if(!st){c[1].colSpan=3;c[1].textContent=noRangeOf(rep)?w.noRangeTitle:w.noStructure;tr.removeChild(c[3]);tr.removeChild(c[2]);c[2].textContent=MarketUI.date(rep.analyzedAt)}
        else{
          var ev=(Array.isArray(st.events)?st.events:[]).slice().sort(function(a,b){return Date.parse(b.breakTime)-Date.parse(a.breakTime)})[0];
          var b=document.createElement("b");b.textContent=w["state_"+st.state]||st.state;c[1].appendChild(b);
          if(ev){var kind=(ev.type==="CHOCH"?"CHoCH":"BOS")+(ev.direction==="bullish"?" ↑":" ↓"),evBox=document.createElement("span");evBox.className="tf-ev";var evMain=document.createElement("b"),evDate=document.createElement("small");evMain.textContent=kind+" "+MarketUI.price(Number(ev.level),digits);evDate.textContent=MarketUI.date(ev.breakTime);evBox.appendChild(evMain);evBox.appendChild(evDate);c[2].appendChild(evBox)}
          else c[2].textContent="—";
          c[3].textContent=st.protectedLevel&&Number(st.protectedLevel.price)>0?MarketUI.price(Number(st.protectedLevel.price),digits):"—";
          c[4].textContent=MarketUI.date(rep.analyzedAt);
        }
        rows.appendChild(tr);
      });
      body.textContent="";body.appendChild(rows);box.hidden=false;
      tfStates={};["1h","4h","1d","1w"].forEach(function(tf){var i=paEntries.findIndex(function(e){return MarketUI.timeframeOf(e)===tf}),rep=i>-1?reps[i]:null;tfStates[tf]=rep&&rep.structure?rep.structure.state:null});
      renderGlance();
    });
  }
  function renderStructure(){
    renderTfSummary();
    var st=paStructure();
    structureBlock.hidden=!st;if(!st)return;
    var p=priceNow(),w=words(),rows=document.createDocumentFragment();
    renderStructureSub(w);
    var add=function(badge,cls,price,date){
      var tr=document.createElement("tr");tr.innerHTML='<td></td><td class="num"></td><td class="r num"></td><td></td>';
      var c=tr.children;
      if(cls){var b=document.createElement("span");b.className="badge "+cls;b.textContent=badge;c[0].appendChild(b)}else c[0].textContent=badge;
      c[1].textContent=price>0?MarketUI.price(price,digits):"";c[2].textContent=date?MarketUI.date(date):"";
      if(price>0)distanceCell(c[3],p?price/p-1:NaN);
      rows.appendChild(tr);return tr;
    };
    var head=add(w.structureState,null,0,null);var b=document.createElement("b");b.textContent=w["state_"+st.state]||st.state;head.children[1].appendChild(b);
    var guard=st.protectedLevel;if(guard&&Number(guard.price)>0)add(w[guard.kind==="low"?"protectedLow":"protectedHigh"],null,Number(guard.price),guard.time);
    var avwap=st.state!=="undetermined"&&st.avwap;if(avwap&&Number(avwap.value)>0)add("AVWAP","avwap",Number(avwap.value),avwap.anchorTime);
    // Structure points: the current leg's extreme and the next BOS level (one row when they are the same point).
    var pts=st.state!=="undetermined"&&st.points?st.points:null,leg=pts&&Array.isArray(pts.main)?pts.main.filter(function(x){return x.role==="LEG_EXTREME"})[0]:null,nb=pts&&pts.nextBos;
    var same=!!(leg&&nb&&Number(leg.price)===Number(nb.price)&&Date.parse(leg.time)===Date.parse(nb.time));
    if(leg&&Number(leg.price)>0)add(w.legExtreme+(leg.label?" "+leg.label:"")+(same?" · "+w.alsoNextBos:""),null,Number(leg.price),leg.time);
    if(nb&&!same&&Number(nb.price)>0)add(w.nextBos,null,Number(nb.price),nb.time);
    var fib=fibOf(st);
    if(fib){
      var lo=Math.min(fib.band[0],fib.band[1]),hi=Math.max(fib.band[0],fib.band[1]),fr=add("",null,0,null),fc=fr.children,lang=MarketUI.lang()==="tr"?"tr":"en";
      var eye=document.createElement("input");eye.type="checkbox";eye.className="eye";eye.checked=fibOn;eye.title=w.fibShow;eye.setAttribute("aria-label",w.fibShow);
      eye.addEventListener("change",function(){setFibOn(eye.checked)});
      var tr_=MarketUI.lang()==="tr",nb_=function(x){return tr_?x.replace(".",","):x};
      var link=document.createElement("a");link.className="lib-link";link.textContent=w.fibRow+" "+nb_("0.618")+"–"+nb_("0.786");fr.title=w.fibTip;link.href=lang==="tr"?"/tr/kutuphane/fibonacci-duzeltme-seviyeleri/":"/en/library/fibonacci-retracement-levels/";link.title=w.fibLib;
      fc[0].className="fib-cell";fc[0].appendChild(eye);fc[0].appendChild(link);
      if(p){var pct=(fib.end-p)/(fib.end-fib.start),word=pct<0?w.fibBeyondEnd:pct>1?w.fibBeyondStart:pct<0.5?w.fibShallow:pct<0.618?w.fibMid:pct<=0.786?w.fibDeep:w.fibVeryDeep,small=document.createElement("small");small.className="fib-pos";small.textContent=pct<0||pct>1?w.fibAt+" "+word:w.fibGiven.replace("{pct}",percentText(Math.round(pct*100)))+" · "+word;var noteRow=document.createElement("tr"),noteCell=document.createElement("td");noteRow.className="fib-note";noteCell.colSpan=4;noteCell.appendChild(small);noteRow.appendChild(noteCell);fr.classList.add("has-note");rows.appendChild(noteRow)}
      fc[1].textContent=MarketUI.price(lo,digits)+" – "+MarketUI.price(hi,digits);
      var ratio=zoneRatio(p,lo,hi);distanceCell(fc[3],ratio);if(ratio===0&&p)fc[3].textContent=w.inside;
    }
    var newest=function(list,key){return (Array.isArray(list)?list:[]).slice().sort(function(a,c){return Date.parse(c[key])-Date.parse(a[key])})};
    if(paOn.swings){var swl=(paOf().swings||[]).slice().reverse();["high","low"].forEach(function(kind){var x=swl.filter(function(y){return y[0]===kind})[0];if(x)add(w[kind==="high"?"lastHighL":"lastLowL"]+" "+x[3],null,Number(x[2]),x[1])})}
    newest(st.events,"breakTime").forEach(function(e){add((e.type==="CHOCH"?"CHoCH":"BOS")+(e.direction==="bullish"?" ↑":" ↓"),e.type==="CHOCH"?"choch":"bos",Number(e.level),e.breakTime)});
    newest(st.sweeps,"time").forEach(function(s){add("Sweep "+s.band,"sweep",Number(s.extreme),s.time)});
    if(pressedIn!==structureRows){structureRows.textContent="";structureRows.appendChild(rows)}
    applyFib();
    var note=document.getElementById("structure-note");note.hidden=!st.asOf;
    if(st.asOf)note.textContent=w.structureAsOf.replace("{date}",MarketUI.dateTime(st.asOf))+(pts?" "+w.pointsNote:"");
    // Internal points are always drawn, faint (2026-11-03: no switch); this only sets the next-BOS caption language.
    if(liveChart&&liveChart.setInternalStructure)liveChart.setInternalStructure(true,w.nextBosShort);
  }
  // Alarms (README "Alarms"): members set price and zone alarms here; the alarm Worker sends the notification.
  // Shown to members once the site's alarm settings are in (MLMAlarms.ready asks once).
  var alarmsAsked=false;
  function alarmsOn(){
    if(!window.MLMAlarms||!isMember()||isLocked()||at||MarketUI.isTokenized(asset))return false;
    if(!alarmsAsked){alarmsAsked=true;MLMAlarms.ready().then(function(){if(MLMAlarms.available()){syncAlarmBtn();renderZones()}})}
    return MLMAlarms.available();
  }
  function syncAlarmBtn(){var b=document.getElementById("alarm-btn");if(b)b.hidden=!alarmsOn()}
  document.getElementById("alarm-btn").addEventListener("click",function(){if(window.MLMAlarms)MLMAlarms.openPrice({asset:asset,price:priceNow(),digits:digits})});
  function renderZones(){
    var zones=(method==="cz"&&report&&Array.isArray(report.zones)?report.zones:[]).filter(function(z){return z&&Number(z.low)>0&&Number(z.high)>0});
    zonesBlock.hidden=!zones.length;badge(zonesBlock,reportDemo);if(!zones.length)return;
    var p=priceNow(),w=words(),list=zones.filter(function(z){return showAll||z.drawn!==false}).sort(function(a,b){return Number(b.high)-Number(a.high)}),placed=!p;
    if(pressedIn===zoneRows)return;
    var bells=alarmsOn();
    zoneRows.textContent="";
    list.forEach(function(z){
      var low=Math.min(Number(z.low),Number(z.high)),high=Math.max(Number(z.low),Number(z.high));
      if(!placed&&high<p){zoneRows.appendChild(nowRow(4,p));placed=true}
      // Price inside this band: the current-price row sits right under it, in the band's colour and joined to it.
      var inside=!placed&&p>=low&&p<=high;
      var tr=document.createElement("tr");tr.className=(z.drawn===false?"undrawn":"")+(inside?" in-band "+sideOf(z,p):"");
      tr.innerHTML='<td><span class="badge"></span></td><td class="num"></td><td class="r num formed"></td><td></td>';
      var type=sideOf(z,p),c=tr.children;
      c[0].firstChild.className="badge "+type;c[0].firstChild.textContent=w[type];
      c[1].textContent=MarketUI.price(low,digits)+" – "+MarketUI.price(high,digits);
      c[2].textContent=z.formedAt?MarketUI.date(z.formedAt):"";
      var ratio=!p?NaN:p<low?low/p-1:p>high?high/p-1:0;distanceCell(c[3],ratio);if(ratio===0&&p)c[3].textContent=w.inside;
      if(bells){var bell=document.createElement("button");bell.type="button";bell.className="zone-bell";bell.title=w.alarmZone;bell.setAttribute("aria-label",w.alarmZone);
        bell.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
        bell.addEventListener("click",function(){MLMAlarms.openZone({asset:asset,zone:{low:low,high:high,type:type},tf:MarketUI.timeframeOf(entry||{})||"1d",price:priceNow(),digits:digits})});c[3].appendChild(bell)}
      zoneRows.appendChild(tr);
      if(inside){var nr=nowRow(4,p);nr.className="now in-band "+sideOf(z,p);nr.firstChild.firstChild.textContent=w.currentInside.replace("{type}",w[sideOf(z,p)].toLocaleLowerCase(document.documentElement.lang==="tr"?"tr":"en"));zoneRows.appendChild(nr);placed=true}
    });
    if(!placed)zoneRows.appendChild(nowRow(4,p));
  }
  // Volume profile (PUBLIC_CHART_CANDLE_DATA_CONTRACT_V1 §9): the current page reads candles/<PAIR>/levels.json,
  // refreshed with the chart candles; an archived analysis keeps the levels its own report carried.
  var vpFile=null;
  function loadLevels(first){
    var sym=asset,src=first&&early&&early.levels||fetch("https://data.marketlevelmap.com/candles/"+encodeURIComponent(sym)+"/levels.json").then(function(r){return r.ok?r.json():null});
    src.then(function(d){
      if(sym!==asset)return;
      if(d&&d.pair===asset&&(Array.isArray(d.volumeProfile)||Array.isArray(d.periodExtremes)||d.keyLevels)){vpFile=d;if(!awaitingReport){renderVolumeProfile();renderLevels()}}
    }).catch(function(){}).then(function(){if(sym===asset){sidePart("levels");levelsReady()}});
  }
  if(!at)loadLevels(true);
  function renderVolumeProfile(){
    var block=document.getElementById("vp-block"),body=document.getElementById("vp-rows"),map={};

    (vpFile&&!at?vpFile.volumeProfile||[]:report&&Array.isArray(report.levels)?report.levels:[]).forEach(function(l){var code=String(l&&l.code||"").toUpperCase();if(/^P[DWM](VAH|POC|VAL)$/.test(code)&&Number(l.price)>0)map[code]=Number(l.price)});
    vpMap=map;applyLevelsToChart();
    var codes=Object.keys(map);block.hidden=!codes.length;badge(block,reportDemo);if(!codes.length||pressedIn===body)return;
    var w=words(),p=priceNow(),rows=document.createDocumentFragment(),all=document.getElementById("vp-eye-all");
    VP_GROUPS.forEach(function(group){
      var parts=VP_PARTS.map(function(part){return group[0]+part}).filter(function(code){return map[code]>0});
      if(!parts.length)return;
      // The period heading has its own eye: VAH / POC / VAL of that period on or off together.
      var head=document.createElement("tr");head.className="vp-group";head.innerHTML='<td><input type="checkbox" class="eye"></td><td colspan="3"></td>';head.children[1].textContent=w[group[1]];
      var groupEye=head.firstChild.firstChild,groupOn=parts.filter(function(code){return vpLevels.indexOf(code)>-1}).length;
      groupEye.checked=groupOn===parts.length;groupEye.indeterminate=groupOn>0&&groupOn<parts.length;groupEye.title=w.vpAll;groupEye.setAttribute("aria-label",w.vpAll+" — "+w[group[1]]);
      groupEye.addEventListener("change",function(){setVpLevels(vpLevels.filter(function(x){return parts.indexOf(x)<0}).concat(groupEye.checked?parts:[]))});
      rows.appendChild(head);
      parts.forEach(function(code){
        var tr=document.createElement("tr");tr.innerHTML='<td><input type="checkbox" class="eye"><span class="badge code vp"></span></td><td></td><td class="r num"></td><td></td>';
        var c=tr.children,eye=c[0].firstChild;eye.checked=vpLevels.indexOf(code)>-1;eye.title=w.showOnChart;eye.setAttribute("aria-label",w.showOnChart+" — "+code);
        eye.addEventListener("change",function(){setVpLevels(vpLevels.filter(function(x){return x!==code}).concat(eye.checked?[code]:[]))});
        c[0].lastChild.textContent=code;c[1].textContent=w[code];c[2].textContent=MarketUI.price(map[code],digits);distanceCell(c[3],p?map[code]/p-1:NaN);rows.appendChild(tr);
      });
    });
    body.textContent="";body.appendChild(rows);
    var on=codes.filter(function(code){return vpLevels.indexOf(code)>-1}).length;
    all.checked=on===codes.length;all.indeterminate=on>0&&on<codes.length;all.title=w.vpAll;all.setAttribute("aria-label",w.vpAll);
    all.onchange=function(){setVpLevels(vpLevels.filter(function(x){return codes.indexOf(x)<0}).concat(all.checked?codes:[]))};
    document.getElementById("vp-note").textContent=w.vpNote+(vpFile&&!at&&vpFile.asOf?" "+w.vpAsOf.replace("{date}",MarketUI.dateTime(vpFile.asOf)):"");
  }
  function renderLevels(){

    var map={};(report&&Array.isArray(report.levels)?report.levels:[]).forEach(function(l){var code=String(l&&l.code||"").toUpperCase();if(code==="OATH")code="ATH";if(LEVEL_ORDER.indexOf(code)>-1&&Number(l.price)>0)map[code]=Number(l.price)});
    // Same levels as the local program's Market Reference Levels. On the current analysis they come from
    // keyLevels in levels.json (uploaded with the candles; the real ATH; no Monday range until Monday's
    // candle has closed) and replace the report's, which date from the analysis. Archived analyses and files
    // without keyLevels keep the report's values. DO/WO/MO then prefer the live feed (always current).
    var keyFile=!at&&vpFile&&vpFile.keyLevels&&Array.isArray(vpFile.keyLevels.levels)?vpFile.keyLevels:null;
    lhInfo=null;if(keyFile){KEY_CODES.forEach(function(code){delete map[code]});keyFile.levels.forEach(function(l){var code=String(l&&l.code||"").toUpperCase();if(KEY_CODES.indexOf(code)>-1&&Number(l.price)>0){map[code]=Number(l.price);if(code==="LH")lhInfo={time:l.time,since:l.since}}})}
    // Tokenized stocks (README "Tokenized stocks"): their data starts in August 2026, so no yearly open and no ATH
    // (as on the market table) until the local program writes trustworthy ones.
    // Their highest is LH, "highest since listing" (levels.json), never ATH.
    if(MarketUI.isTokenized(asset)){delete map.YO;delete map.ATH}else delete map.LH;
    var sub=document.getElementById("levels-sub");sub.dataset.i18n=MarketUI.isTokenized(asset)?(map.LH?"levelsSubLh":"levelsSubStock"):"levelsSub";sub.textContent=words()[sub.dataset.i18n];
    var liveCount=0;[["DO","day"],["WO","week"],["MO","month"]].forEach(function(p){if(live&&Number(live[p[1]])>0){map[p[0]]=Number(live[p[1]]);liveCount++}});
    // Previous day / week / month high and low travel with the candles (levels.json), not the report.
    if(!at&&vpFile&&Array.isArray(vpFile.periodExtremes))vpFile.periodExtremes.forEach(function(l){if(LEVEL_ORDER.indexOf(l.code)>-1&&Number(l.price)>0)map[l.code]=Number(l.price)});
    levelMap=map;applyLevelsToChart();
    var codes=Object.keys(map);levelsBlock.hidden=!codes.length;badge(levelsBlock,reportDemo);
    var note=document.getElementById("levels-note"),asOf=keyFile&&keyFile.asOf||report&&report.levelsAsOf;
    note.hidden=!(codes.length&&asOf);if(asOf)note.textContent=words()[liveCount?"levelsLive":"levelsAsOf"].replace("{date}",MarketUI.dateTime(asOf));
    if(!codes.length||pressedIn===levelRows)return;
    // Rows are rebuilt on every price tick. They are built off-page and swapped in at once (an
    // emptied table would shrink the page and move the scroll position), and keyboard focus returns
    // to the same level's eye without scrolling the page to it.
    var focused=document.activeElement&&document.activeElement.classList.contains("eye")&&levelRows.contains(document.activeElement)?document.activeElement.dataset.code:null;
    var p=priceNow(),w=words(),placed=!p,rows=document.createDocumentFragment(),refocus=null;
    codes.sort(function(a,b){return map[b]-map[a]}).forEach(function(code){
      if(!placed&&map[code]<p){rows.appendChild(nowRow(4,p));placed=true}
      var tr=document.createElement("tr");tr.innerHTML='<td><input type="checkbox" class="eye"><span class="badge code"></span></td><td></td><td class="r num"></td><td></td>';
      var c=tr.children,eye=c[0].firstChild;eye.checked=chartLevels.indexOf(code)>-1;eye.title=w.showOnChart;eye.setAttribute("aria-label",w.showOnChart+" — "+code);
      eye.dataset.code=code;eye.addEventListener("change",function(){toggleChartLevel(code,eye.checked)});c[0].lastChild.textContent=code;c[1].textContent=code==="LH"?lhName(w):w[code];c[2].textContent=MarketUI.price(map[code],digits);distanceCell(c[3],p?map[code]/p-1:NaN);
      rows.appendChild(tr);if(code===focused)refocus=eye;
    });
    if(!placed)rows.appendChild(nowRow(4,p));
    levelRows.textContent="";levelRows.appendChild(rows);if(refocus)refocus.focus({preventScroll:true});
  }
  // "Highest since 18 Aug 2026 · on 6 Oct 2026" (the date part of time; time is the session's open).
  function lhName(w){if(!lhInfo||!lhInfo.since)return w.LH.replace("{since}","").trim();var t=w.LH.replace("{since}",MarketUI.since(lhInfo.since));return lhInfo.time?t+" · "+w.LHAt.replace("{date}",MarketUI.date(String(lhInfo.time).slice(0,10)+"T00:00:00Z")):t}
  function renderNote(){
    var lang=MarketUI.lang(),n=report&&report.note,text=n?(typeof n==="string"?n:n[lang]||n.en||n.tr):commentText;
    noteBox.hidden=!text;if(!text)return;noteText.textContent=String(text).replace(/^#+\s*/gm,"").trim();
    var by=report&&report.noteSource;noteBy.textContent=by?(typeof by==="string"?by:by[lang]||by.en||""):"";
  }
  // The last closed candle as the chart shows it: intraday "20 Oct 2026 05:00–06:00 UTC",
  // daily "19 Oct 2026", weekly "12 Oct – 18 Oct 2026" (the chart labels candles by open time).
  function candleRange(candle){
    var loc=MarketUI.locale(),open=new Date(candle.open),close=new Date(candle.close);
    var day=function(d,year){return d.toLocaleDateString(loc,{day:"numeric",month:"short",year:year===false?undefined:"numeric",timeZone:"UTC"})};
    var time=function(d){return d.toLocaleTimeString(loc,{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"UTC"})};
    if(close-open<86400000)return day(open)+" "+time(open)+"–"+time(close)+" UTC";
    var lastDay=new Date(close.getTime()-86400000);
    return close-open<=86400000?day(open):day(open,false)+" – "+day(lastDay);
  }
  function renderChartTime(){
    var w=words();
    if(liveChart){
      var analyzed=(report&&report.analyzedAt)||chartWhen||(publication&&publication.activatedAt);
      // No analysis for this asset: only the last candle.
      chartTime.textContent=(entry&&entry.chartOnly?"":w.analysis+" "+MarketUI.dateTime(analyzed)+" · ")+w.lastCandle+" "+candleRange(liveChart.lastClosedCandle())+(liveChart.liveStatus()==="unavailable"?" · "+w.liveOff:"");
    }else if(publication){chartTime.textContent=w[chartKey]+" "+MarketUI.dateTime(chartWhen||publication.activatedAt)}
  }
  // The chart's price axis follows the site's decimals rule (MarketUI.digitsFor), not the report's priceDecimals.
  // Price Action "no confirmed range" (README "Price Action view"): why there is no range, and the last valid one.
  function noRangeOf(rep){return rep&&rep.rangeStatus==="NO_CONFIRMED_RANGE"&&rep.noRange&&typeof rep.noRange==="object"?rep.noRange:null}
  function noRangeKey(nr){
    var rules=Array.isArray(nr.failedRules)?nr.failedRules:[],zones=nr.lastValid&&Array.isArray(nr.lastValid.zones)?nr.lastValid.zones:[],close=Number(nr.analysisClose);
    if(rules.length===1&&rules[0]==="currentPriceInside"){
      var low=zones.filter(function(z){return z.type==="support"})[0],high=zones.filter(function(z){return z.type==="resistance"})[0];
      if(low&&close<Number(low.low))return "noRangeBelow";
      if(high&&close>Number(high.high))return "noRangeAbove";
      if(!zones.length)return "noRangeOutside";
    }
    return "noRangeGeneric";
  }
  function renderNoRange(){
    var nr=method==="pa"?noRangeOf(report):null,box=document.getElementById("no-range");box.hidden=!nr;
    if(liveChart&&liveChart.setLastValid)liveChart.setLastValid(nr?nr.lastValid:null,nr&&nr.lastValid?words().lastValid.replace("{date}",MarketUI.date(nr.lastValid.analyzedAt)):null);
    if(!nr)return;
    var w=words();
    // Text between ** ** (the invalid range and its analysis date) is shown bold.
    var text=w[noRangeKey(nr)].replace("{date}",MarketUI.dateTime(report.analyzedAt))
      .replace("{close}",MarketUI.price(Number(nr.analysisClose),digits)).replace("{lastDate}",nr.lastValid?MarketUI.date(nr.lastValid.analyzedAt):"");
    var box2=document.getElementById("no-range-text");box2.textContent="";
    text.split("**").forEach(function(part,i){if(!part)return;var node=i%2?document.createElement("strong"):document.createTextNode(part);if(i%2)node.textContent=part;box2.appendChild(node)});
  }
  // Indicators (Price Action charts): Bollinger 20/2 in the price pane, RSI 14 and MACD 12/26/9 in panes
  // under the volume. The choice is remembered; first visit: RSI and MACD on wide screens, Bollinger off.
  var IND_KEY="mlm-indicators-v1",indWrap=document.getElementById("ind-wrap"),indBtn=document.getElementById("ind-btn"),indMenu=document.getElementById("ind-menu");
  var indPrefs=(function(){var wide=!window.matchMedia||matchMedia("(min-width:701px)").matches,def={ema:true,bb:false,rsi:wide,macd:wide,ev:true,sess:true};try{var v=JSON.parse(localStorage.getItem(IND_KEY)||"null");if(v&&typeof v==="object")return{ema:v.ema!==false,bb:!!v.bb,rsi:!!v.rsi,macd:!!v.macd,st:!!v.st,psar:!!v.psar,srsi:!!v.srsi,obv:!!v.obv,cvd:!!v.cvd,oi:!!v.oi,fund:!!v.fund,lsr:!!v.lsr,basis:!!v.basis,liq:!!v.liq,fp:!!v.fp,tpo:!!v.tpo,ichi:!!v.ichi,vwap:!!v.vwap,ev:v.ev!==false,sess:v.sess!==false}}catch(e){}return def})();
  var IND_PRO=["cvd","oi","fund","lsr","basis","liq","fp","tpo"];
  function effIndPrefs(){if(isMember())return indPrefs;var o={};Object.keys(indPrefs).forEach(function(k){o[k]=IND_PRO.indexOf(k)>-1?false:indPrefs[k]});return o}
  function applyIndicators(){
    var on=!!liveChart&&!!liveChart.setIndicators;indWrap.hidden=!on;if(!on&&indMenu)closeIndMenu();
    // US market session bands (tokenized stocks only): their own switch, kept for guests too.
    document.getElementById("ind-sess").hidden=!MarketUI.isTokenized(asset);if(liveChart&&liveChart.setSessions)liveChart.setSessions(indPrefs.sess!==false);

    // Members-only indicators (17 Dec 2026): derivatives and order-flow panes. Others see them locked; their saved
    // choice is kept for when they become members.
    var mem=isMember(),eff=effIndPrefs();
    indMenu.querySelectorAll("input[data-ind]").forEach(function(box){var pro=IND_PRO.indexOf(box.dataset.ind)>-1&&!mem;box.checked=!!eff[box.dataset.ind];box.disabled=pro;box.parentNode.classList.toggle("ind-locked",pro);box.parentNode.title=pro?words().membersOnly:""});
    var note=document.getElementById("ind-pro-note"),st=viewerStatus();note.hidden=mem;
    if(!mem){note.firstChild.textContent="🔒 "+words().indProNote;var a=note.querySelector("a");a.textContent=st==="guest"?words().ctaSignIn:words().ctaFinish;a.href=st==="guest"?"/api/auth/google/start?return="+encodeURIComponent(location.pathname+location.search):"/account"}
    var fibItem=document.getElementById("ind-fib");fibItem.hidden=method!=="pa";fibItem.querySelector("input").checked=fibOn;
    if(liveChart&&liveChart.setIndicators)liveChart.setIndicators(eff);
    applyCompare();
    applyEvents();
    if(report&&report.locked)setTimeout(placeLockBand,60);
  }
  // Economic events on the chart (README "Economic events on the chart"): the site's event list in the page
  // language, as markers under the candles; the "Economic events" box turns them off.
  var chartEvents={},evLoading={};
  function applyEvents(){
    if(!liveChart||!liveChart.setEvents)return;
    var lang=document.getElementById("lang").value==="tr"?"tr":"en";
    if(!indPrefs.ev){liveChart.setEvents([]);return}
    if(chartEvents[lang]){liveChart.setEvents(chartEvents[lang]);return}
    if(evLoading[lang])return;evLoading[lang]=true;
    fetch("/api/events?lang="+lang,{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(d){
      chartEvents[lang]=((d&&d.events)||[]).map(function(e){var t=Date.parse(e.startAt);return isFinite(t)?{time:t/1000,title:(e.title&&(e.title[lang]||e.title.en))||"",country:e.country||"",impact:e.impact||"MEDIUM",dateOnly:e.datePrecision==="DAY"}:null}).filter(Boolean);
    }).catch(function(){chartEvents[lang]=[]}).then(function(){evLoading[lang]=false;applyEvents()});
  }
  document.getElementById("lang").addEventListener("change",function(){setTimeout(applyEvents,0)});
  function closeIndMenu(){indMenu.hidden=true;indBtn.setAttribute("aria-expanded","false")}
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

  // ─── Indicator summary (README "Indicator summary") ─────────────────────────────────────────
  // From the chart's closed candles: RSI 14 state, MACD 12/26/9 state, price against EMA 20/50/200, and the
  // classic RSI / MACD divergence of the last two swing highs or lows. Swings: a candle whose high (low) is the
  // highest (lowest) of the 3 candles on each side. A divergence uses the latest swing (at most 10 candles before the
  // last closed one) and the swing before it within the last 60 candles, at least 5 candles apart.
  var sigDraw=true;try{sigDraw=localStorage.getItem("mlm-sig-draw")!=="0"}catch(e){}
  document.getElementById("sig-draw").checked=sigDraw;
  document.getElementById("sig-draw").addEventListener("change",function(){sigDraw=this.checked;try{localStorage.setItem("mlm-sig-draw",sigDraw?"1":"0")}catch(e){}renderSignals(true)});
  var SIG_LIB={ichi:["ichimoku","ichimoku"],vwap:["vwap","vwap"],srsi:["stokastik-rsi","stochastic-rsi"],st:["supertrend","supertrend"],psar:["parabolic-sar","parabolic-sar"],obv:["obv","obv"],atr:["atr","atr"],adx:["adx","adx"],bb:["bollinger-bantlari","bollinger-bands"],rsi:["rsi","rsi"],macd:["macd","macd"],ema:["hareketli-ortalamalar","moving-averages"],div:["uyumsuzluk","divergence"]};
  function sigLib(k){var tr=document.getElementById("lang").value==="tr";return(tr?"/tr/kutuphane/":"/en/library/")+SIG_LIB[k][tr?0:1]+"/"}
  function swings(arr,isHigh,from,to){var out=[];for(var i=Math.max(from,3);i<=to-3;i++){var v=arr[i],ok=true;for(var k=1;k<=3&&ok;k++){if(isHigh?(arr[i-k]>v||arr[i+k]>=v):(arr[i-k]<v||arr[i+k]<=v))ok=false}if(ok)out.push(i)}return out}
  function divergence(d,osc,kind){
    var n=d.close.length,last=n-1,from=Math.max(last-60,d.warmup>n-80?20:Math.min(d.warmup,last-60)),res=null;
    [["bear",swings(d.high,true,from,last)],["bull",swings(d.low,false,from,last)]].forEach(function(x){
      var type=x[0],idx=x[1];if(idx.length<2)return;var i2=idx[idx.length-1];if(last-i2>10)return;
      var i1=null;for(var j=idx.length-2;j>=0;j--){if(i2-idx[j]>=5){i1=idx[j];break}}if(i1==null)return;
      var pr=type==="bear"?d.high:d.low,p1=pr[i1],p2=pr[i2],v1=osc[i1],v2=osc[i2];if(v1==null||v2==null||!isFinite(v1)||!isFinite(v2))return;
      var hit=type==="bear"?(p2>p1&&v2<v1):(p2<p1&&v2>v1);
      if(hit&&(!res||i2>res.i2))res={kind:kind,type:type,i1:i1,i2:i2,t1:d.time[i1],t2:d.time[i2],p1:p1,p2:p2,v1:v1,v2:v2,ago:last-i2};
    });
    return res;
  }
  // Indicators by timeframe (README "Indicator summary"): RSI, MACD, EMA, Supertrend and Ichimoku on the last closed
  // candle of 1H, 4H, 1D and 1W, from the public candle files (the recent archives and latest.json of each). Loaded
  // once per asset and again after 15 minutes. Guests see the 1D column; the other timeframes are for members.
  var MTF_TFS=["1h","4h","1d","1w"],MTF_FILES={"1h":1,"4h":2,"1d":1,"1w":99},mtf={asset:null,at:0,loading:false,data:null};
  function mtfSummary(rows,tf){
    var closes=rows.map(function(r){return r[4]}),n=closes.length,last=n-1;if(n<60)return null;
    var v=LiveChart.indicators(closes),x=LiveChart.extraIndicators(rows,v.rsi,tf),ema=[20,50,200].map(function(p){var e=null,a=2/(p+1);closes.forEach(function(c){e=e===null?c:e+a*(c-e)});return n>=p?e:null}),px=closes[last];
    var ca=x.spanA[last-26],cb=x.spanB[last-26],ichi=ca==null||cb==null?null:px>Math.max(ca,cb)?1:px<Math.min(ca,cb)?-1:0;
    return{rsi:v.rsi[last],macd:v.macd[last]>=v.signal[last]?1:-1,ema:ema.some(function(e){return e==null})?null:ema.every(function(e){return px>e})?1:ema.every(function(e){return px<e})?-1:0,st:x.stDir[last]||null,ichi:ichi};
  }
  function mtfLoad(){
    if(!window.LiveChart||!LiveChart.extraIndicators||mtf.loading)return;
    if(mtf.asset===asset&&Date.now()-mtf.at<15*60000)return;
    mtf.loading=true;var sym=asset,base="https://data.marketlevelmap.com/candles/";
    var get=function(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})};
    get(base+"index.json").then(function(idx){
      return Promise.all(MTF_TFS.map(function(tf){
        var e=idx&&idx.pairs&&idx.pairs[sym]&&idx.pairs[sym][tf];if(!e)return null;
        var names=(e.archives||[]).slice(-MTF_FILES[tf]).concat(["latest"]);
        return Promise.all(names.map(function(nm){return get(base+encodeURIComponent(sym)+"/"+tf+"/"+encodeURIComponent(nm)+".json").catch(function(){return{candles:[]}})})).then(function(files){
          var by={};files.forEach(function(f){(f.candles||[]).forEach(function(r){by[r[0]]=r})});
          var rows=Object.keys(by).map(Number).sort(function(a,b){return a-b}).map(function(k){var r=by[k];return[r[0],+r[1],+r[2],+r[3],+r[4],+r[5]]});
          return mtfSummary(rows,tf);
        });
      }));
    }).then(function(list){var d={};MTF_TFS.forEach(function(tf,i){d[tf]=list[i]});mtf.data=d;mtf.asset=sym;mtf.at=Date.now()})
    .catch(function(){}).then(function(){mtf.loading=false;renderSignals(true)});
  }
  function mtfTable(w){
    var box=document.createElement("div");box.className="mtf";
    var h=document.createElement("p");h.className="mtf-h";h.textContent=w.mtfTitle;box.appendChild(h);
    // Indicators are market data: every timeframe for everyone (access rule of 28 Nov 2026).
    var d=mtf.asset===asset?mtf.data:null,t=document.createElement("table");
    var arrow=function(v){return v===1?'<span class="up">↑</span>':v===-1?'<span class="down">↓</span>':v===0?'<span class="mid">–</span>':'<span class="mid">·</span>'};
    var head="<thead><tr><th></th>"+MTF_TFS.map(function(tf){return"<th>"+tf.toUpperCase()+"</th>"}).join("")+"</tr></thead>";
    var rows=[["RSI 14","rsi"],["MACD","macd"],["EMA 20/50/200","ema"],["Supertrend","st"],["Ichimoku","ichi"]];
    var body=rows.map(function(r){return"<tr><th>"+r[0]+"</th>"+MTF_TFS.map(function(tf){
      var s=d&&d[tf];if(!s)return'<td class="mid">'+(d?"–":"…")+"</td>";
      if(r[1]==="rsi"){var x=s.rsi;return'<td class="'+(x>70||x<30?"warn":"")+'">'+(x==null?"–":Math.round(x))+"</td>"}
      return"<td>"+arrow(s[r[1]])+"</td>"}).join("")+"</tr>"}).join("");
    t.innerHTML=head+"<tbody>"+body+"</tbody>";box.appendChild(t);
    var nt=document.createElement("p");nt.className="mtf-n";nt.textContent=w.mtfNote;box.appendChild(nt);
    return box;
  }
  var sigKey="";
  function renderSignals(force){
    var block=document.getElementById("sig-block"),list=document.getElementById("sig-list"),w=words();
    // Asset switch: the card waits for the new report (a locked timeframe hides it) before it is filled again.
    if(awaitingReport)return;

    // While the chart is being swapped (another timeframe loading) the card keeps its place and last content, so the
    // cards under it do not jump up and back (README "Analysis page card order"); it is refreshed once the data is in.
    if(!liveChart||!liveChart.indicatorData)return;
    var d;try{d=liveChart.indicatorData()}catch(e){return}
    var n=d.close.length;if(n<40){if(block.classList.contains("sig-loading"))sigGone(block);return}
    var last=n-1,key=d.time[last]+"|"+document.getElementById("lang").value+"|"+sigDraw;if(key===sigKey&&!force)return;sigKey=key;
    var dg=digits==null?MarketUI.digitsFor(d.close[last]):digits,fmt=function(v){return MarketUI.price(v,dg)},f1=function(v){return Number(v).toLocaleString(MarketUI.locale(),{maximumFractionDigits:1,minimumFractionDigits:1})};
    var fm=function(v){var a=Math.abs(v),k=a>=100?1:a>=1?2:a>=0.01?4:6;return Number(v).toLocaleString(MarketUI.locale(),{maximumFractionDigits:k,minimumFractionDigits:k})};
    function fill(t,o){return String(t).replace(/\{(\w+)\}/g,function(_,k){return o[k]==null?"":o[k]})}
    var rows=[];
    // RSI
    var r=d.rsi[last],rsiState=r>70?w.sigRsiOver:r<30?w.sigRsiUnder:w.sigRsiNeutral,rsiCls=r>70||r<30?"warn":"",rsiExtra="";
    if(r>=30&&r<=70){for(var i=last;i>last-6&&i>0;i--){if(d.rsi[i-1]<30&&d.rsi[i]>=30){rsiExtra=fill(w.sigRsiLeftUnder,{n:last-i});break}if(d.rsi[i-1]>70&&d.rsi[i]<=70){rsiExtra=fill(w.sigRsiLeftOver,{n:last-i});break}}}
    rows.push({t:w.sigRsi,v:rsiState+" · "+f1(r),cls:rsiCls,p:rsiExtra,lib:"rsi",note:w.sigRsiNote});
    // Stochastic RSI 14/14/3/3: zone of %K, %K against %D and their latest cross within 10 candles.
    if(d.srsiK&&d.srsiK[last]!=null&&d.srsiD[last]!=null){
      var sk=d.srsiK[last],sd=d.srsiD[last],sp=[sk>=sd?w.sigSrsiAbove:w.sigSrsiBelow];
      for(var y=last;y>last-10&&y>0;y--){if(d.srsiK[y-1]==null||d.srsiD[y-1]==null)break;var c1=d.srsiK[y-1]-d.srsiD[y-1],c2=d.srsiK[y]-d.srsiD[y];if(c1<0&&c2>=0){sp[0]=fill(w.sigSrsiCrossUp,{n:last-y});break}if(c1>0&&c2<=0){sp[0]=fill(w.sigSrsiCrossDown,{n:last-y});break}}
            rows.push({t:w.sigSrsi,v:(sk>80?w.sigSrsiHigh:sk<20?w.sigSrsiLow:w.sigSrsiMid)+" · %K "+f1(sk)+" · %D "+f1(sd),cls:sk>80||sk<20?"warn":"",p:sp.join(" · "),lib:"srsi",note:w.sigSrsiNote});
    }
    // MACD
    var m=d.macd[last],sg=d.signal[last],h=d.hist[last],hp=d.hist[last-1],parts=[Math.abs(h)>=Math.abs(hp)?w.sigHistUp:w.sigHistDown,m>=0?w.sigZeroAbove:w.sigZeroBelow];
    for(var c=last;c>last-10&&c>0;c--){var a1=d.macd[c-1]-d.signal[c-1],a2=d.macd[c]-d.signal[c];if(a1<0&&a2>=0){parts.unshift(fill(w.sigMacdCrossUp,{n:last-c}));break}if(a1>0&&a2<=0){parts.unshift(fill(w.sigMacdCrossDown,{n:last-c}));break}}
    rows.push({t:w.sigMacd,v:m>=sg?w.sigMacdAbove:w.sigMacdBelow,cls:m>=sg?"up":"down",p:parts.join(" · "),lib:"macd"});
    // EMA
    var e=[0,1,2].map(function(k){return d.ema[k][last]}),px=d.close[last];
    if(e.every(function(x){return x!=null})){
      var P=[20,50,200],ab=P.filter(function(x,k){return px>e[k]}),be=P.filter(function(x,k){return px<=e[k]});
      var ev=ab.length===3?w.sigEmaAbove:be.length===3?w.sigEmaBelow:w.sigEmaMixed,ep=[];
      if(ab.length&&be.length){ep.push(fill(w.sigEmaAboveList,{list:ab.join(", ")}));ep.push(fill(w.sigEmaBelowList,{list:be.join(", ")}))}
      if(e[0]>e[1]&&e[1]>e[2])ep.push(w.sigEmaUpOrder);else if(e[0]<e[1]&&e[1]<e[2])ep.push(w.sigEmaDownOrder);
      for(var q=last;q>last-30&&q>0;q--){var b1=d.ema[1][q-1]-d.ema[2][q-1],b2=d.ema[1][q]-d.ema[2][q];if(b1<0&&b2>=0){ep.push(fill(w.sigEmaCrossUp,{n:last-q}));break}if(b1>0&&b2<=0){ep.push(fill(w.sigEmaCrossDown,{n:last-q}));break}}
      rows.push({t:w.sigEma,v:ev,cls:ab.length===3?"up":be.length===3?"down":"",p:ep.join(" · "),lib:"ema"});
    }
    // Supertrend 10/3 and Parabolic SAR: the side of the line, the latest turn (within 30 candles) and the level.
    function since(dir){for(var i2=last;i2>last-30&&i2>0;i2--){if(dir[i2-1]==null)return null;if(dir[i2-1]!==dir[i2])return last-i2}return null}
    function pctOf(v){var t=Number(Math.abs(v-px)/px*100).toLocaleString(MarketUI.locale(),{minimumFractionDigits:2,maximumFractionDigits:2});return document.getElementById("lang").value==="tr"?"%"+t:t+"%"}
    if(d.st&&d.st[last]!=null){
      var stUp=d.stDir[last]===1,sn=since(d.stDir),stp=[sn!=null?fill(w.sigStFlip,{n:sn}):w.sigStSince,fill(w.sigStLevel,{v:fmt(d.st[last]),p:pctOf(d.st[last])})];
      rows.push({t:w.sigSt,v:stUp?w.sigStUp:w.sigStDown,cls:stUp?"up":"down",p:stp.join(" · "),lib:"st",note:w.sigStNote});
    }
    if(d.psar&&d.psar[last]!=null){
      var psUp=d.psarDir[last]===1,pn=since(d.psarDir),pp2=[];if(pn!=null)pp2.push(fill(w.sigPsarFlip,{n:pn}));pp2.push(fill(w.sigPsarLevel,{v:fmt(d.psar[last])}));
      rows.push({t:w.sigPsar,v:psUp?w.sigPsarBelow:w.sigPsarAbove,cls:psUp?"up":"down",p:pp2.join(" · "),lib:"psar",note:w.sigPsarNote});
    }
    // ATR 14 and ADX 14 (Wilder: true range, +DM/−DM, DX smoothed with alpha 1/14 from the first value).
    var atr=new Array(n),adx=new Array(n),pdi=new Array(n),mdi=new Array(n),sTr=null,sP=null,sM=null,sDx=null;
    for(var u=1;u<n;u++){
      var hh=d.high[u],ll=d.low[u],pc=d.close[u-1],tr=Math.max(hh-ll,Math.abs(hh-pc),Math.abs(ll-pc)),upm=hh-d.high[u-1],dnm=d.low[u-1]-ll;
      var pdm=upm>dnm&&upm>0?upm:0,mdm=dnm>upm&&dnm>0?dnm:0;
      if(sTr===null){sTr=tr;sP=pdm;sM=mdm}else{sTr+=(tr-sTr)/14;sP+=(pdm-sP)/14;sM+=(mdm-sM)/14}
      atr[u]=sTr;pdi[u]=sTr?100*sP/sTr:0;mdi[u]=sTr?100*sM/sTr:0;var dx=pdi[u]+mdi[u]?100*Math.abs(pdi[u]-mdi[u])/(pdi[u]+mdi[u]):0;
      sDx=sDx===null?dx:sDx+(dx-sDx)/14;adx[u]=sDx;
    }
    if(atr[last]){
      var ap=[],a0=atr[last],a14=atr[last-14];if(a14)ap.push(a0>=a14?w.sigAtrUp:w.sigAtrDown);
      var zl=method==="cz"&&report&&Array.isArray(report.zones)?report.zones.filter(function(z){return Number(z.low)>0&&Number(z.high)>0}).map(function(z){var a=Number(z.low),b=Number(z.high);return{low:Math.min(a,b),high:Math.max(a,b),type:z.type}}):[];
      if(zl.length){
        if(zl.some(function(z){return px>=z.low&&px<=z.high}))ap.push(w.sigAtrIn);
        var rz=zl.filter(function(z){return z.low>px}).sort(function(a,b){return a.low-b.low})[0],sz=zl.filter(function(z){return z.high<px}).sort(function(a,b){return b.high-a.high})[0];
        if(rz)ap.push(fill(w.sigAtrRes,{n:f1((rz.low-px)/a0)}));if(sz)ap.push(fill(w.sigAtrSup,{n:f1((px-sz.high)/a0)}));
      }
            var pctA=Number(a0/px*100).toLocaleString(MarketUI.locale(),{minimumFractionDigits:2,maximumFractionDigits:2});
      rows.push({t:w.sigAtr,v:fill(w.sigAtrVal,{v:fmt(a0),p:document.getElementById("lang").value==="tr"?"%"+pctA:pctA+"%"}),cls:"",p:ap.join(" · "),lib:"atr",note:w.sigAtrNote});
    }
    if(adx[last]!=null){
      var A=adx[last],ad=[pdi[last]>=mdi[last]?w.sigAdxPlus:w.sigAdxMinus];if(adx[last-5]!=null)ad.push(A>=adx[last-5]?w.sigAdxRising:w.sigAdxFalling);
      rows.push({t:w.sigAdx,v:(A>=40?w.sigAdxVeryStrong:A>=25?w.sigAdxStrong:A>=20?w.sigAdxMid:w.sigAdxWeak)+" · "+f1(A),cls:A>=25?(pdi[last]>=mdi[last]?"up":"down"):"",p:ad.join(" · "),lib:"adx",note:w.sigAdxNote});
    }
    // Bollinger 20/2: position against the bands (%B), widening or narrowing over 5 candles, and a squeeze when the
    // band width (upper − lower) / middle is within the narrowest 10% of the last 120 candles.
    if(d.bbUpper&&d.bbUpper[last]!=null){
      var up=d.bbUpper[last],lo=d.bbLower[last],mid=d.bbMid[last],pb=(px-lo)/(up-lo),bw=function(i){return d.bbMid[i]?(d.bbUpper[i]-d.bbLower[i])/d.bbMid[i]:null};
      var bp=[],w0=bw(last),w5=bw(last-5);if(w5!=null)bp.push(w0>=w5?w.sigBbWide:w.sigBbNarrow);
      var hist=[];for(var z=Math.max(19,last-119);z<=last;z++){var x2=bw(z);if(x2!=null)hist.push(x2)}
      if(hist.length>=60){hist.sort(function(a,b){return a-b});if(w0<=hist[Math.floor(hist.length*0.1)])bp.push(w.sigBbSqueeze)}
            rows.push({t:w.sigBb,v:px>up?w.sigBbAbove:px<lo?w.sigBbBelow:fill(w.sigBbInside,{b:Number(pb).toLocaleString(MarketUI.locale(),{minimumFractionDigits:2,maximumFractionDigits:2})}),cls:px>up||px<lo?"warn":"",p:bp.join(" · "),lib:"bb",note:w.sigBbNote});
    }
    // Ichimoku: the price against the cloud under the last candle (Senkou A/B of 26 candles before), Tenkan against
    // Kijun, the colour of the cloud being drawn ahead, and Chikou (the close) against the close 26 candles before.
    if(d.spanB&&n>80&&d.spanA[last-26]!=null&&d.spanB[last-26]!=null&&d.tenkan[last]!=null&&d.kijun[last]!=null){
      var ca=d.spanA[last-26],cb=d.spanB[last-26],ctop=Math.max(ca,cb),cbot=Math.min(ca,cb),ip=[];
      ip.push(d.tenkan[last]>=d.kijun[last]?w.sigIchiTkAbove:w.sigIchiTkBelow);
      if(d.spanA[last]!=null&&d.spanB[last]!=null)ip.push(d.spanA[last]>=d.spanB[last]?w.sigIchiCloudUp:w.sigIchiCloudDown);
      ip.push(px>=d.close[last-26]?w.sigIchiChAbove:w.sigIchiChBelow);
      rows.push({t:w.sigIchi,v:px>ctop?w.sigIchiAbove:px<cbot?w.sigIchiBelow:w.sigIchiIn,cls:px>ctop?"up":px<cbot?"down":"",p:ip.join(" · "),lib:"ichi",note:w.sigIchiNote});
    }
    // VWAP of the current period (README "Indicator summary").
    if(d.vwap&&d.vwap[last]!=null){
      var per={"1h":w.sigVwapDay,"4h":w.sigVwapWeek,"1d":w.sigVwapMonth,"1w":w.sigVwapYear}[d.tf]||"";
      rows.push({t:w.sigVwap,v:px>=d.vwap[last]?w.sigVwapAbove:w.sigVwapBelow,cls:px>=d.vwap[last]?"up":"down",p:[fill(w.sigVwapLine,{period:per,v:fmt(d.vwap[last]),p:pctOf(d.vwap[last])})].join(" · "),lib:"vwap",note:w.sigVwapNote});
    }
    // OBV over the last 20 candles: rising, falling or flat (a change under a tenth of those candles' volume),
    // and whether it moves the same way as the close.
    if(d.obv&&n>21&&d.obv[last]!=null&&d.obv[last-20]!=null){
      var od=d.obv[last]-d.obv[last-20],ov=0;for(var o2=last-19;o2<=last;o2++)ov+=Number(d.volume[o2])||0;
      var oflat=Math.abs(od)<ov*0.1,odir=oflat?0:od>0?1:-1,pdir=d.close[last]>d.close[last-20]?1:d.close[last]<d.close[last-20]?-1:0,op=[];
      if(odir&&pdir)op.push(odir===pdir?w.sigObvSame:w.sigObvApart);
      rows.push({t:w.sigObv,v:oflat?w.sigObvFlat:odir>0?w.sigObvUp:w.sigObvDown,cls:oflat?"":odir>0?"up":"down",p:op.join(" · "),lib:"obv",note:w.sigObvNote});
    }
    // Divergences
    var divs=[];
    [["rsi",d.rsi,"RSI",w.sigDivRsi,f1],["macd",d.macd,"MACD",w.sigDivMacd,fm]].forEach(function(x){
      var dv=divergence(d,x[1],x[0]);
      if(!dv){rows.push({t:x[3],v:w.sigDivNone,cls:"",p:"",lib:"div",muted:true});return}
      divs.push(dv);
      rows.push({t:x[3],v:dv.type==="bull"?w.sigDivBull:w.sigDivBear,cls:dv.type==="bull"?"up":"down",div:true,
        p:fill(dv.type==="bull"?w.sigDivBullText:w.sigDivBearText,{p1:fmt(dv.p1),p2:fmt(dv.p2),ind:x[2],v1:x[4](dv.v1),v2:x[4](dv.v2)})+" "+fill(w.sigDivAgo,{n:dv.ago})+".",lib:"div"});
    });
    if(liveChart.setDivergences)liveChart.setDivergences(divs,sigDraw);
    document.getElementById("sig-sub").textContent=fill(w.sigSub,{tf:entry?MarketUI.timeframeOf(entry).toUpperCase():""});
    list.textContent="";
    mtfLoad();list.appendChild(mtfTable(w));
    rows.forEach(function(x,i){
      var el=document.createElement("div");el.className="sig-row"+(x.div?" div":"");
      var b=document.createElement("b"),a=document.createElement(x.lib?"a":"span");if(x.lib)a.href=sigLib(x.lib);a.textContent=x.t;b.appendChild(a);
      var v=document.createElement("span");v.className="sig-v "+x.cls;v.textContent=x.v;if(x.muted)v.style.color="var(--muted)";
      // The fixed explanation of an indicator sits behind an ⓘ by its name (README "Info tips"); the line under it keeps only what the candles say now.
      if(x.note){b.id="sig-t-"+i;var nt=document.createElement("span");nt.setAttribute("data-tip","#"+b.id);nt.textContent=x.note;el.appendChild(nt)}
      el.appendChild(b);el.appendChild(v);if(x.p){var pp=document.createElement("p");pp.textContent=x.p.charAt(0).toLocaleUpperCase(MarketUI.locale())+x.p.slice(1);el.appendChild(pp)}
      list.appendChild(el);
    });
    if(window.InfoTip)InfoTip.scan(list);
    block.hidden=false;sigLoaded(block);
  }
  setInterval(function(){if(!document.hidden)renderSignals(false)},5000);
  // The indicator card fills only once the chart is built, so it used to appear late between the other cards and push
  // the ones under it down. When it was shown on the last visit it now holds its place from the start, at the height it
  // had then (per page width, localStorage "mlm-sig-h-v1"), until it is filled; a folded card is just its title band.
  var SIG_H="mlm-sig-h-v1";
  // The page width stands in for the column width (the column is not laid out yet while the page is loading).
  function sigWidth(){return Math.round(document.documentElement.clientWidth/40)}
  function sigLoaded(blk){
    if(blk.classList.contains("sig-loading")){blk.classList.remove("sig-loading");blk.style.minHeight=""}
    // A folded card keeps the height saved while it was open (0 when there is none): it was shown, at its title band.
    requestAnimationFrame(function(){if(blk.hidden||!blk.offsetHeight)return;var w=sigWidth(),old=sigSaved(),h=blk.classList.contains("so-collapsed")?(old&&old.w===w?old.h:0):blk.offsetHeight;
      try{localStorage.setItem(SIG_H,JSON.stringify({w:w,h:h}))}catch(e){}});
  }
  function sigSaved(){try{return JSON.parse(localStorage.getItem(SIG_H)||"null")}catch(e){return null}}
  function sigGone(blk){blk.classList.remove("sig-loading");blk.style.minHeight="";blk.hidden=true}
  (function(){
    var blk=document.getElementById("sig-block"),saved=sigSaved();if(!blk||!blk.hidden)return;
    if(!saved||saved.w!==sigWidth())return;
    blk.hidden=false;blk.classList.add("sig-loading");if(saved.h>0)blk.style.minHeight=Math.min(saved.h,3000)+"px";
    setTimeout(function(){if(blk.classList.contains("sig-loading"))sigGone(blk)},20000);
  })();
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
  // Fallback when the interactive chart cannot load: the published PNG (older publications);
  // newer publications carry no image, so the chart area shows a short note instead.
  // Drawing tools (README "Chart drawing tools"): members, on a desktop, on the interactive chart.
  // Members' drawings: tools on desktop; on phones and tablets the drawings are shown without the tools (read only).
  function syncDraw(){
    if(!window.MLMDraw||!liveChart)return;
    var h=liveChart.drawHost?liveChart.drawHost():null;shRender(h);
    if(!h){MLMDraw.detach();return}
    // A shared analysis (README "Shared analyses") on its own chart: its drawings, read only, for anyone.
    if(sh&&sh.data&&h.key()===sh.data.key){MLMDraw.attach(h,{shared:sh.data});return}
    if(isMember()&&!isLocked())MLMDraw.attach(h,{readOnly:!MLMDraw.desktop(),onShare:sdOpen});else MLMDraw.detach()}
  // Critical zones on / off (members, user 2026-12-15): hides the CZ boxes on the chart, kept in this browser.
  var czOn=true;try{czOn=localStorage.getItem("mlm-cz-hidden")!=="1"}catch(e){}
  function czShown(){var b=document.getElementById("cz-btn");return !!b&&!b.hidden}
  function czVisible(){return !czShown()||czOn}
  function czSync(){
    var b=document.getElementById("cz-btn"),w=words();
    b.hidden=!(liveChart&&liveChart.setZonesVisible&&isMember()&&!isLocked()&&document.getElementById("analysis").dataset.method!=="pa");
    b.setAttribute("aria-pressed",String(czOn));b.title=czOn?w.czHide:w.czShow;
    if(liveChart&&liveChart.setZonesVisible)liveChart.setZonesVisible((compareSym()?zonesWhileCmp:true)&&czVisible())}
  document.getElementById("lang").addEventListener("change",function(){setTimeout(function(){czSync();if(sh)shRender(liveChart&&liveChart.drawHost?liveChart.drawHost():null)},0)});
  document.getElementById("cz-btn").addEventListener("click",function(){czOn=!czOn;try{if(czOn)localStorage.removeItem("mlm-cz-hidden");else localStorage.setItem("mlm-cz-hidden","1")}catch(e){}czSync()});
  // Shared analyses (README "Shared analyses"): ?share=<id> shows a member's shared drawings, title and comment.
  var sh=null;
  (function(){var id=q.get("share");if(!id||!/^[A-Za-z0-9_-]{12}$/.test(id))return;sh={id:id,data:null};
    fetch("/api/auth/share?id="+encodeURIComponent(id),{credentials:"same-origin"}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(d){
      if(!sh||sh.id!==id)return;
      if(d&&Array.isArray(d.list)&&typeof d.key==="string")sh.data={key:d.key,list:d.list,title:String(d.title||""),body:String(d.body||""),createdAt:d.createdAt};else sh.gone=true;
      syncDraw();if(!liveChart)shRender(null)})})();
  function shClose(){sh=null;try{var u=new URL(location.href);u.searchParams.delete("share");history.replaceState(history.state,"",u.toString())}catch(e){}document.getElementById("shared-card").hidden=true;syncDraw()}
  document.getElementById("sh-close").addEventListener("click",shClose);
  function shRender(h){
    var card=document.getElementById("shared-card"),w=words();
    if(!sh||(!sh.data&&!sh.gone)){card.hidden=true;return}
    card.hidden=false;
    var t=document.getElementById("sh-title"),b=document.getElementById("sh-body"),dt=document.getElementById("sh-date"),o=document.getElementById("sh-other");
    if(sh.gone){t.textContent=w.shGone;b.textContent="";dt.textContent="";o.hidden=true;return}
    t.textContent=sh.data.title;b.textContent=sh.data.body;b.hidden=!sh.data.body;
    dt.textContent=w.shBy.replace("{date}",sh.data.createdAt?MarketUI.date(sh.data.createdAt):"");
    var parts=sh.data.key.split(":"),here=h&&h.key()===sh.data.key;o.hidden=!h||here;o.textContent="";
    if(!here&&h){o.appendChild(document.createTextNode(w.shOther.replace("{chart}",parts[0]+" "+parts[1].toUpperCase())+" "));
      var a=document.createElement("a");a.href="bulletin?asset="+encodeURIComponent(parts[0])+"&tf="+encodeURIComponent(parts[1])+"&share="+encodeURIComponent(sh.id);a.textContent=w.shOpen;o.appendChild(a)}}
  // The share dialog (desktop toolbar's share button): a copy of this chart's drawings with a title and a comment.
  var sdKey=null,sdList=null;
  function sdUrl(key,id){var p=key.split(":");return location.origin+"/bulletin?asset="+encodeURIComponent(p[0])+"&tf="+encodeURIComponent(p[1])+"&share="+encodeURIComponent(id)}
  function sdItems(){
    var ul=document.getElementById("sd-items"),w=words();ul.textContent="";
    fetch("/api/auth/shares?key="+encodeURIComponent(sdKey),{credentials:"same-origin",cache:"no-store"}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(d){
      var items=d&&Array.isArray(d.items)?d.items:[];ul.textContent="";
      if(!items.length){var li=document.createElement("li");li.textContent=w.sdNone;ul.appendChild(li);return}
      items.forEach(function(it){var li=document.createElement("li"),sp=document.createElement("span");sp.textContent=(it.title||"—")+" · "+MarketUI.date(it.createdAt);li.appendChild(sp);
        var c=document.createElement("button");c.type="button";c.textContent=w.sdCopy;c.addEventListener("click",function(){sdCopy(sdUrl(it.key,it.id),c)});li.appendChild(c);
        var x=document.createElement("button");x.type="button";x.textContent=w.sdDel;x.addEventListener("click",function(){if(!confirm(w.sdDelAsk))return;
          fetch("/api/auth/shares/remove",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:it.id})}).then(sdItems,sdItems)});li.appendChild(x);ul.appendChild(li)})})}
  function sdCopy(url,btn){var w=words();try{navigator.clipboard.writeText(url).then(function(){btn.textContent=w.sdCopied;setTimeout(function(){btn.textContent=w.sdCopy},1500)})}catch(e){}}
  function sdOpen(key,list){
    var dlg=document.getElementById("share-dlg"),w=words();sdKey=key;sdList=list;
    document.getElementById("sd-note").textContent=w.sdNote;document.getElementById("sd-msg").textContent="";
    document.getElementById("sd-name").value="";document.getElementById("sd-text").value="";document.getElementById("sd-link").hidden=true;
    [].forEach.call(dlg.querySelectorAll("[data-i18n]"),function(n){var k=n.getAttribute("data-i18n");if(w[k])n.textContent=w[k]});
    sdItems();dlg.showModal()}
  document.getElementById("sd-x").addEventListener("click",function(){document.getElementById("share-dlg").close()});
  document.getElementById("sd-copy").addEventListener("click",function(){sdCopy(document.getElementById("sd-url").value,this)});
  document.getElementById("sd-make").addEventListener("click",function(){
    var w=words(),msg=document.getElementById("sd-msg"),title=document.getElementById("sd-name").value.trim();
    if(!title){msg.textContent=w.sdNeedTitle;return}
    msg.textContent="…";
    fetch("/api/auth/shares",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:sdKey,list:sdList,title:title,body:document.getElementById("sd-text").value})})
      .then(function(r){return r.json().then(function(b){return {ok:r.ok,b:b}})}).catch(function(){return {ok:false,b:{}}}).then(function(res){
        if(!res.ok||!res.b.id){msg.textContent=res.b&&res.b.error==="too_many_shares"?w.sdFull:w.sdFail;return}
        msg.textContent="";document.getElementById("sd-url").value=sdUrl(sdKey,res.b.id);document.getElementById("sd-link").hidden=false;sdItems()})});
  if(window.matchMedia)try{matchMedia("(hover: hover) and (pointer: fine) and (min-width: 900px)").addEventListener("change",syncDraw)}catch(e){}
  function showPng(chosen){
    if(window.MLMDraw)MLMDraw.detach();
    if(heldChart){try{heldChart.destroy()}catch(e){}heldChart=null}
    var sb=document.getElementById("sig-block");if(sb&&sb.classList.contains("sig-loading"))sigGone(sb);
    liveBox.hidden=true;
    if(!chosen.image){chart.dataset.mode="none";img.removeAttribute("src");chart.dataset.state="unavailable";expand.disabled=true;renderChartTime();return}
    chart.dataset.mode="png";img.src=chosen.image.url;renderChartTime();
  }
  img.addEventListener("load",function(){chart.dataset.state="live";expand.disabled=false});
  img.addEventListener("error",function(){chart.dataset.state="live";expand.disabled=true});
  // Chart download (Features "chartDownload"): only the interactive chart, as a PNG with a title bar
  // (asset, timeframe, method, site) and a footer (analysis and last-candle times). Older PNG
  // publications are not offered. A locked (premium-only) button stays visible but does nothing.
  function syncDownload(){
    var state=window.Features?Features.state("chartDownload"):"off",w=words(),locked=!!(report&&report.locked);
    if(locked&&state==="allowed")state="locked";
    download.hidden=state==="off";
    if(state==="locked")download.dataset.locked="";else delete download.dataset.locked;
    download.disabled=state==="allowed"&&!liveChart;
    download.title=state==="locked"?(locked?w.membersOnly:w.premiumOnly):w.downloadTitle;
    download.setAttribute("aria-disabled",String(state!=="allowed"));
    // Phones show the chart buttons as icons only, so each carries its name.
    download.setAttribute("aria-label",w.download);expand.setAttribute("aria-label",w.expand);expand.title=w.expand;share.setAttribute("aria-label",w.share);share.title=w.share;
    shareWrap.hidden=!window.Features||Features.state("chartShare")!=="allowed"||locked;
    share.disabled=!entry;
  }
  function chartFileName(){return "MarketLevelMap_"+asset+"_"+MarketUI.timeframeOf(entry).toUpperCase()+"_"+stamp(new Date())+"UTC.png"}
  function stamp(d){return d.toISOString().slice(0,16).replace(/[-:]/g,"").replace("T","-")}
  // Images (download, share) of a chart narrower than 720 px (phones, upright tablets) are drawn 960 px wide, so a phone gives
  // the same picture as a computer (README "Chart download").
  var SHOT_W=960,SHOT_H=560,SHOT_MIN=720;
  function shotSize(){var cw=liveBox.clientWidth,ch=liveBox.clientHeight;return cw&&cw<SHOT_MIN?{w:SHOT_W,h:Math.max(ch,SHOT_H)}:null}
  // Downloaded images use the page's current theme (paper light or paper dark, assets/site.css).
  function imgPalette(){var cs=getComputedStyle(document.documentElement),v=function(n,f){return cs.getPropertyValue(n).trim()||f},light=document.documentElement.dataset.theme==="light"||(!document.documentElement.dataset.theme&&matchMedia("(prefers-color-scheme: light)").matches);
    return{light:light,bg:v("--panel","#23201b"),line:v("--line","#37322a"),panel:v("--panel-2","#272420"),fg:v("--fg","#ece6da"),muted:v("--muted","#a39a8b"),up:v("--up","#6fb08a"),down:v("--down","#e0786a"),cz:v("--cz","#d98a4e"),pa:v("--pa","#8fb3cf"),bos:v("--pa","#8fb3cf"),choch:light?"#a8487a":"#e07aa8"}}
  function chartImage(opts){
    var size=shotSize(),css=size?size.w:liveBox.clientWidth,shot=liveChart.screenshot(size),k=shot.width/(css||shot.width),w=words();
    // The brand row (README "Section images", brand row) under the times line, unless the caller draws its own.
    var head=Math.round(54*k),foot=Math.round(34*k),pad=Math.round(14*k),brandH=opts&&opts.noBrand?0:Math.round(46*k);
    var out=document.createElement("canvas");out.width=shot.width;out.height=shot.height+head+foot+brandH;
    var g=out.getContext("2d"),font=" Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
    var P=imgPalette();g.fillStyle=P.bg;g.fillRect(0,0,out.width,out.height);
    g.drawImage(shot,0,head);
    g.fillStyle=P.line;g.fillRect(0,head-Math.max(1,Math.round(k)),out.width,Math.max(1,Math.round(k)));g.fillRect(0,head+shot.height,out.width,Math.max(1,Math.round(k)));
    g.textBaseline="middle";
    g.fillStyle=P.fg;g.font="700 "+Math.round(17*k)+"px"+font;g.textAlign="left";g.fillText(chartName.textContent,pad,Math.round(20*k));
    g.fillStyle=P.muted;g.font="500 "+Math.round(11*k)+"px"+font;var sub=(method==="pa"?w.methodPa:w.methodCz)+" · "+MarketUI.nameOf(asset),on=activeIndicatorNames();
    // The indicators drawn on the chart, so the coloured lines in the image can be told apart.
    if(on.length){var full=sub+" · "+on.join(" · ");sub=g.measureText(full).width<=out.width*0.62?full:sub+" · "+on.length+" "+w.indicators.toLocaleLowerCase(MarketUI.locale())}
    g.fillText(sub,pad,Math.round(39*k));
    var y=head+shot.height+Math.round(foot/2);
    // Narrow charts (phones): the times shrink to fit and the advice note is left out if it would overlap.
    var times=chartTime.textContent,size=11;
    while(size>7&&g.measureText(times).width>out.width-2*pad){size--;g.font="500 "+Math.round(size*k)+"px"+font}
    g.textAlign="left";g.fillText(times,pad,y);
    g.font="500 "+Math.round(11*k)+"px"+font;
    if(g.measureText(times).width*size/11+g.measureText(w.notAdvice).width+3*pad<=out.width){g.textAlign="right";g.fillText(w.notAdvice,out.width-pad,y)}
    if(brandH)brandRow(g,0,head+shot.height+foot,out.width,brandH,pad,k,font);
    out.cssWidth=css||shot.width/k;return out;
  }
  // Chart + tables in one PNG (admin social media desk, README "Social media planner"): the chart image on the left and,
  // on the right, what the page shows for this view, read from the page itself so the values always match:
  // Price Action → "at a glance" boxes, price range, FVG, structure; Critical Zones → support and resistance zones.
  // Titles, column heads and values only; the explanations under the titles are left out.
  // Brand row of the downloaded images: a thin line, the logo at the left, "marketlevelmap.com · Sinyal değil, harita" at
  // the right (assets/brand-mark.js; the white-lettered logo on these dark images).
  function brandRow(g,x0,y0,w,h,pad,k,font){
    var P=imgPalette();g.fillStyle=P.line;g.fillRect(x0,y0,w,Math.max(1,Math.round(k)));
    if(window.MLMBrand)MLMBrand.draw(g,{x:x0+pad,y:y0+h/2,w:w-2*pad,h:Math.round(22*k),theme:P.light?"light":"dark",color:P.muted,size:Math.round(11*k),font:font.trim()});
    else{g.textBaseline="middle";g.textAlign="right";g.fillStyle=P.muted;g.font="500 "+Math.round(11*k)+"px"+font;g.fillText("marketlevelmap.com",x0+w-pad,y0+h/2)}
  }
  // An element's visible words for the image: without the ⓘ tips' hidden explanations, buttons and icons.
  function plainText(el){if(!el)return"";var c=el.cloneNode(true);[].forEach.call(c.querySelectorAll(".tip-wrap,.tip-pop,.tip,.q,button,[data-png-skip],[hidden]"),function(x){x.remove()});return c.textContent.replace(/\s+/g," ").trim()}
  function tableData(id){
    var block=document.getElementById(id);if(!block||block.hidden||getComputedStyle(block).display==="none")return null;
    var title=plainText(block.querySelector(".block-head h2")),table=block.querySelector("table");if(!table)return null;
    var head=[].map.call(table.querySelectorAll("thead th"),function(th){return th.textContent.trim()});
    var rows=[];[].forEach.call(table.querySelectorAll("tbody tr"),function(tr){
      if(tr.classList.contains("fib-note")||tr.offsetParent===null)return;
      if(tr.classList.contains("now")){var b=tr.querySelector("b");rows.push({now:true,text:tr.textContent.replace(b?b.textContent:"","").trim(),value:b?b.textContent.trim():""});return}
      rows.push({cells:[].map.call(tr.children,function(td){var badge=td.querySelector(".badge");
        return{text:td.textContent.replace(/\s+/g," ").trim(),cls:badge?"b-"+(badge.className.replace("badge","").trim().split(" ")[0]||""):td.classList.contains("up")?"up":td.classList.contains("down")?"down":"",right:td.classList.contains("r")}})});
    });
    var extra=block.querySelector(".range-summary");
    return{title:title.trim(),head:head,rows:rows,summary:extra?[].map.call(extra.children,function(c){return c.textContent.replace(/\s+/g," ").trim()}).join(" · "):""};
  }
  function glanceData(){var g=document.getElementById("glance");if(!g||g.hidden)return null;
    var items=[].map.call(g.children,function(d){var s=d.querySelector("span"),b=d.querySelector("b");return s&&b?{label:plainText(s),value:b.textContent.replace(/\s+/g," ").trim(),cls:b.classList.contains("up")?"up":b.classList.contains("down")?"down":""}:null}).filter(Boolean);
    return items.length?items:null}
  // The indicator card for the image (README "Chart download"): the by-timeframe table and each row's name and state
  // (the explanations are left out). Null when the card is not shown on this timeframe.
  function sigData(){
    var blk=document.getElementById("sig-block");if(!blk||blk.hidden||blk.classList.contains("sig-loading"))return null;
    var title=plainText(blk.querySelector(".block-head h2")),mt=blk.querySelector(".mtf table"),mtf=null;
    if(mt){var cell=function(td){var sp=td.querySelector("span");return{text:td.textContent.trim(),cls:sp?sp.className:td.className}};
      mtf={title:plainText(blk.querySelector(".mtf-h")),head:[].map.call(mt.querySelectorAll("thead th"),function(th){return th.textContent.trim()}),
        rows:[].map.call(mt.querySelectorAll("tbody tr"),function(tr){return{label:tr.querySelector("th").textContent.trim(),cells:[].map.call(tr.querySelectorAll("td"),cell)}})}}
    var rows=[].map.call(blk.querySelectorAll(".sig-row"),function(r){var v=r.querySelector(".sig-v");return{t:plainText(r.querySelector("b")),v:v?v.textContent:"",cls:v?v.className:""}});
    return rows.length?{title:title,mtf:mtf,rows:rows}:null;
  }
  // Names of the indicators shown on the chart now (menu order).
  function activeIndicatorNames(){
    var names={ema:"EMA 20/50/200",bb:"Bollinger 20/2",st:"Supertrend 10/3",psar:"Parabolic SAR",ichi:"Ichimoku",vwap:"VWAP",rsi:"RSI 14",srsi:words().srsiMenu,macd:"MACD 12/26/9",obv:"OBV",cvd:"Delta / CVD",oi:words().oiMenu,fund:words().fundMenu,lsr:words().lsrMenu,basis:words().basisMenu,liq:words().liqMenu,fp:words().fpMenu,tpo:words().tpoMenu};
    var list=["ema","bb","st","psar","ichi","vwap","rsi","srsi","macd","obv","cvd","oi","fund","lsr","basis","liq","fp","tpo"].filter(function(k){var e=effIndPrefs();return k==="ema"?e.ema!==false:!!e[k]}).map(function(k){return names[k]});
    var cmpOn=liveChart&&liveChart.compareInfo&&liveChart.compareInfo();if(cmpOn)list.push(words().compare+": "+MarketUI.baseOf(cmpOn.pair));
    return list;
  }
  function fullImage(){
    var chartCanvas=chartImage({noBrand:true}),k=chartCanvas.width/(chartCanvas.cssWidth||liveBox.clientWidth||chartCanvas.width),font=" Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
    var C=imgPalette();
    var badge={"b-resistance":C.down,"b-support":C.up,"b-equilibrium":C.muted,"b-fvg":C.pa,"b-bos":C.bos,"b-choch":C.choch,"b-sweep":C.cz,"b-avwap":C.fg};
    var parts=method==="pa"?["range-block","fvg-block","structure-block"].map(tableData).filter(Boolean):[tableData("zones-block")].filter(Boolean);
    var glance=method==="pa"?glanceData():null,sig=sigData();
    // The tables get 62 % of the chart's width, but at least ~440 and at most ~540 CSS px: enough for readable
    // columns on a phone-sized chart, without a wide empty gap (and a wider image) on a large screen.
    var pw=Math.min(Math.max(Math.round(chartCanvas.width*0.62),Math.round(440*k)),Math.round(540*k)),pad=Math.round(18*k),rowH=Math.round(26*k),y0=Math.round(54*k);
    // Measure first, so the canvas is as tall as the longer of the two sides.
    var m=document.createElement("canvas").getContext("2d");
    function h(){var y=y0+pad;if(glance)y+=Math.ceil(glance.length/2)*Math.round(52*k)+pad;parts.forEach(function(p){y+=Math.round(30*k)+(p.summary?Math.round(20*k):0)+rowH*(p.rows.length+1)+pad});
      if(sig){y+=Math.round(30*k);if(sig.mtf)y+=Math.round(22*k)+rowH*(sig.mtf.rows.length+1)+pad;y+=rowH*sig.rows.length+pad}return y+pad}
    var brandH=Math.round(46*k),W=chartCanvas.width+pw,H=Math.max(chartCanvas.height,h())+brandH;
    var out=document.createElement("canvas");out.width=W;out.height=H;var g=out.getContext("2d");
    g.fillStyle=C.bg;g.fillRect(0,0,W,H);g.drawImage(chartCanvas,0,0);
    g.fillStyle=C.line;g.fillRect(chartCanvas.width,y0,Math.max(1,Math.round(k)),H-y0-brandH);g.fillRect(chartCanvas.width,y0-Math.max(1,Math.round(k)),pw,Math.max(1,Math.round(k)));
    brandRow(g,0,H-brandH,W,brandH,pad,k,font);
    var x0=chartCanvas.width+pad,w=pw-2*pad,y=y0+pad;g.textBaseline="middle";
    function text(t,x,yy,size,weight,color,align){g.font=(weight||500)+" "+Math.round(size*k)+"px"+font;g.fillStyle=color;g.textAlign=align||"left";g.fillText(t,x,yy)}
    function fitText(t,size,weight,maxW){g.font=(weight||500)+" "+Math.round(size*k)+"px"+font;if(g.measureText(t).width<=maxW)return t;while(t.length>1&&g.measureText(t+"…").width>maxW)t=t.slice(0,-1);return t+"…"}
    if(glance){var bw=(w-Math.round(8*k))/2,bh=Math.round(44*k);
      glance.forEach(function(it,i){var bx=x0+(i%2)*(bw+Math.round(8*k)),by=y+Math.floor(i/2)*Math.round(52*k);
        g.fillStyle=C.panel;g.fillRect(bx,by,bw,bh);g.strokeStyle=C.line;g.lineWidth=Math.max(1,k);g.strokeRect(bx,by,bw,bh);
        text(fitText(it.label,10.5,500,bw-Math.round(16*k)),bx+Math.round(8*k),by+Math.round(13*k),10.5,500,C.muted);
        text(fitText(it.value,13,700,bw-Math.round(16*k)),bx+Math.round(8*k),by+Math.round(31*k),13,700,it.cls==="up"?C.up:it.cls==="down"?C.down:C.fg)});
      y+=Math.ceil(glance.length/2)*Math.round(52*k)+pad}
    parts.forEach(function(p){
      text(p.title,x0,y+Math.round(12*k),14,700,C.fg);y+=Math.round(30*k);
      if(p.summary){text(fitText(p.summary,11,500,w),x0,y+Math.round(4*k),11,500,C.muted);y+=Math.round(20*k)}
      // Column widths from the widest text in each column; the font shrinks a little if the table is too wide.
      var n=Math.max(p.head.length,1),gap=Math.round(14*k),fs=11.5,widths;
      for(;fs>=9;fs-=0.5){g.font="600 "+Math.round(fs*k)+"px"+font;widths=[];for(var ci=0;ci<n;ci++){var mx=g.measureText(p.head[ci]||"").width;p.rows.forEach(function(r){if(r.cells&&r.cells[ci])mx=Math.max(mx,g.measureText(r.cells[ci].text).width)});widths.push(mx)}
        if(widths.reduce(function(a,b){return a+b},0)+gap*(n-1)<=w)break}
      var total=widths.reduce(function(a,b){return a+b},0)+gap*(n-1),spare=w-total;
      // Still too wide at the smallest size: the first column (labels) gives way and is shortened with "…".
      widths[0]=Math.max(Math.round(40*k),widths[0]+spare);
      var ends=[];widths.reduce(function(acc,wd,i){ends[i]=acc+wd;return acc+wd+gap},x0);
      var colX=function(i){return i===0?x0:ends[i]},rest=0,first=widths[0];
      p.head.forEach(function(t,i){text(t,colX(i),y+rowH/2,Math.min(10.5,fs),600,C.muted,i===0?"left":"right")});
      y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k)));
      p.rows.forEach(function(r){
        if(r.now){g.globalAlpha=.12;g.fillStyle=C.cz;g.fillRect(x0,y+2,w,rowH-4);g.globalAlpha=1;text(r.text,x0+Math.round(6*k),y+rowH/2,11.5,600,C.cz);text(r.value,x0+w,y+rowH/2,11.5,700,C.cz,"right")}
        else r.cells.forEach(function(c,i){if(i>=n)return;var col=badge[c.cls]||(c.cls==="up"?C.up:c.cls==="down"?C.down:C.fg);
          text(fitText(c.text,fs,i===0?600:500,widths[i]+2),colX(i),y+rowH/2,fs,i===0?600:500,col,i===0?"left":"right")});
        y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k*0.6)));
      });
      y+=pad;
    });
    // Indicators: the by-timeframe table, then one line per indicator (name left, state right).
    if(sig){
      var colour=function(cls){return /\bup\b/.test(cls)?C.up:/\bdown\b/.test(cls)?C.down:/\bwarn\b/.test(cls)?C.cz:/\b(mid|lock|na)\b/.test(cls)?C.muted:C.fg};
      text(sig.title,x0,y+Math.round(12*k),14,700,C.fg);y+=Math.round(30*k);
      if(sig.mtf){
        text(sig.mtf.title,x0,y+Math.round(6*k),11,600,C.muted);y+=Math.round(22*k);
        var cw=Math.round(52*k),lx=x0,cx=function(i){return x0+w-cw*(sig.mtf.head.length-1-i)-cw/2};
        sig.mtf.head.forEach(function(t,i){if(i)text(t,cx(i),y+rowH/2,10.5,600,C.muted,"center")});
        y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k)));
        sig.mtf.rows.forEach(function(r){text(fitText(r.label,11.5,500,w-cw*4),lx,y+rowH/2,11.5,500,C.muted);
          r.cells.forEach(function(c,i){text(c.text,cx(i+1),y+rowH/2,c.text.length>2?10:13,700,colour(c.cls),"center")});
          y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k*0.6)))});
        y+=pad;
      }
      sig.rows.forEach(function(r){
        g.font="700 "+Math.round(11.5*k)+"px"+font;var vw=Math.min(g.measureText(r.v).width,w*0.62);
        text(fitText(r.t,11.5,600,w-vw-Math.round(12*k)),x0,y+rowH/2,11.5,600,C.fg);
        text(fitText(r.v,11.5,700,w*0.62),x0+w,y+rowH/2,11.5,700,colour(r.cls),"right");
        y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k*0.6)));
      });
    }
    return out;
  }
  // For the admin desk (same origin): chart only, or chart + tables.
  window.MLMExport={
    ready:function(){return!!liveChart&&!(report&&report.locked)},
    save:function(withTables){
      if(!this.ready())return false;
      (withTables?fullImage():chartImage()).toBlob(function(blob){if(!blob)return;var a=document.createElement("a"),url=URL.createObjectURL(blob);
        a.href=url;a.download=withTables?chartFileName().replace(/\.png$/,"_tables.png"):chartFileName();document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},10000)},"image/png");
      return true;
    }
  };
  download.addEventListener("click",function(){
    if(!window.Features||Features.state("chartDownload")!=="allowed"||!liveChart||(report&&report.locked))return;
    // Same image as the admin desk's "PNG with tables": the chart and, beside it, this view's tables.
    fullImage().toBlob(function(blob){
      if(!blob)return;
      var a=document.createElement("a"),url=URL.createObjectURL(blob);
      a.href=url;a.download=chartFileName();
      document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},10000);
    },"image/png");
  });
  // Share menu (Features "chartShare"): X and Telegram share this analysis page's link with a short text;
  // "Copy link" copies it. Where the browser can share files (most phones), "Share image…" hands the
  // downloadable PNG plus the link to the system share sheet; the PNG is prepared when the menu opens so
  // the share call stays inside the tap. Link previews show the site logo with this chart's
  // title (functions/_middleware.js, README "Link previews").
  var shareMenu=document.getElementById("share-menu"),shareFile=null;
  // lang=tr gives the Turkish link preview (functions/_middleware.js), matching the Turkish share text.
  function shareUrl(){return location.origin+"/bulletin?asset="+encodeURIComponent(asset)+(method==="pa"?"&method=pa":"")+"&tf="+encodeURIComponent(MarketUI.timeframeOf(entry))+(archived?"&at="+encodeURIComponent(archived.publicationId):"")+(MarketUI.lang()==="tr"?"&lang=tr":"")}
  function shareText(){return words()[method==="pa"?"shareTextPa":"shareText"].replace("{asset}",asset).replace("{tf}",MarketUI.timeframeOf(entry).toUpperCase())+" · MarketLevelMap"}
  function closeShare(focusButton){if(shareMenu.hidden)return;shareMenu.hidden=true;share.setAttribute("aria-expanded","false");if(focusButton)share.focus()}
  function openShare(){
    var url=shareUrl(),text=shareText(),imageItem=shareMenu.querySelector('[data-share="image"]');
    shareMenu.querySelector('[data-share="x"]').href="https://x.com/intent/post?text="+encodeURIComponent(text)+"&url="+encodeURIComponent(url);
    shareMenu.querySelector('[data-share="telegram"]').href="https://t.me/share/url?url="+encodeURIComponent(url)+"&text="+encodeURIComponent(text);
    shareMenu.querySelector('[data-share="copy"] span').textContent=words().copyLink;
    shareFile=null;imageItem.hidden=true;
    var canFiles=navigator.canShare&&window.File&&liveChart&&Features.state("chartDownload")==="allowed";
    if(canFiles)chartImage().toBlob(function(blob){
      if(!blob||shareMenu.hidden)return;
      var file=new File([blob],chartFileName(),{type:"image/png"});
      try{if(navigator.canShare({files:[file]})){shareFile=file;imageItem.hidden=false}}catch(e){}
    },"image/png");
    shareMenu.hidden=false;share.setAttribute("aria-expanded","true");
    var first=shareMenu.querySelector('[role="menuitem"]:not([hidden])');if(first)first.focus();
  }
  share.addEventListener("click",function(){if(shareMenu.hidden)openShare();else closeShare(false)});
  shareMenu.addEventListener("click",function(event){
    var item=event.target.closest("[data-share]");if(!item)return;
    var kind=item.dataset.share;
    if(kind==="copy"){
      event.preventDefault();var label=item.querySelector("span");
      var done=function(){label.textContent=words().linkCopied;setTimeout(function(){closeShare(true)},900)};
      if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(shareUrl()).then(done,function(){window.prompt(words().copyLink,shareUrl())});
      else window.prompt(words().copyLink,shareUrl());
      return;
    }
    if(kind==="image"){
      event.preventDefault();if(!shareFile)return;
      navigator.share({files:[shareFile],title:shareText(),text:shareText()+" "+shareUrl()}).catch(function(){/* cancelled */});
    }
    closeShare(false);
  });
  shareMenu.addEventListener("keydown",function(event){
    var items=[].slice.call(shareMenu.querySelectorAll('[role="menuitem"]:not([hidden])')),i=items.indexOf(document.activeElement);
    if(event.key==="Escape"){event.preventDefault();closeShare(true)}
    else if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();var next=items[(i+(event.key==="ArrowDown"?1:items.length-1))%items.length];if(next)next.focus()}
  });
  document.addEventListener("click",function(event){if(!shareWrap.contains(event.target))closeShare(false)});
  expand.addEventListener("click",function(){
    if(chart.dataset.mode!=="live"){openChartZoom(img,chartName.textContent,expand);return}
    var panel=chart.closest(".chart-panel");
    if(document.fullscreenElement)document.exitFullscreen();else if(panel.requestFullscreen)panel.requestFullscreen().catch(function(){});
  });
  // Expanded chart: the method switch and the timeframe tabs move into the panel while it fills the screen (the
  // page around it is not shown then), and back to their place afterwards. Moving them keeps their handlers.
  // An asset button in front of them opens the asset search (MLMPicker), which switches the asset in place.
  var selChart=document.querySelector(".selectors-chart"),selHome=selChart&&selChart.parentNode,fsRow=null,fsAsset=null;
  function syncFsAsset(){if(!fsAsset)return;var w=words();fsAsset.querySelector("span").textContent=MarketUI.baseOf(asset);fsAsset.title=w.fsAsset;fsAsset.setAttribute("aria-label",w.fsAsset+": "+MarketUI.baseOf(asset))}
  document.addEventListener("fullscreenchange",function(){
    if(!selChart)return;var panel=chart.closest(".chart-panel"),on=document.fullscreenElement===panel;
    if(on&&!fsRow){
      fsRow=document.createElement("div");fsRow.className="fs-row";
      fsAsset=document.createElement("button");fsAsset.type="button";fsAsset.className="fs-asset";fsAsset.innerHTML='<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
      fsAsset.addEventListener("click",function(){if(window.MLMPicker)MLMPicker.open()});
      // Shown on short screens, where the chart header (with Expand) is hidden in full screen.
      var exit=document.createElement("button");exit.type="button";exit.className="fs-exit";exit.title=exit.ariaLabel=words().fsExit;
      exit.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
      exit.addEventListener("click",function(){if(document.fullscreenElement)document.exitFullscreen()});
      fsRow.appendChild(fsAsset);fsRow.appendChild(selChart);fsRow.appendChild(exit);panel.insertBefore(fsRow,panel.firstChild);panel.classList.add("fs-sel");syncFsAsset();
    }else if(!on&&fsRow){selHome.insertBefore(selChart,selHome.firstChild);fsRow.remove();fsRow=fsAsset=null;panel.classList.remove("fs-sel")}
  });

  // Earlier analyses: the pair's latest archived analyses (newest first), each opening the archive view.
  function archive(){
    var block=document.getElementById("archive-block"),list=document.getElementById("archive-list");
    document.querySelector("#archive-block .archive-more").href="archive.html?asset="+encodeURIComponent(asset);
    function show(items,demo){
      if(!items.length)return;list.textContent="";var w=words();
      // The same chart can have two archived analyses of the same close (re-evaluated, then republished):
      // those rows also show when each was on the site, so they never look like duplicates.
      var chartKey=function(item){return MarketUI.methodOf(item)+":"+MarketUI.assetOf(item)+":"+MarketUI.timeframeOf(item).toLowerCase()+"|"+item.analyzedAt};var sameClose={};items.forEach(function(item){var k=chartKey(item);sameClose[k]=(sameClose[k]||0)+1});
      items.slice(0,5).forEach(function(item){
        var shut=item.restricted&&!isMember(),li=document.createElement("li"),row=document.createElement(demo||shut?"span":"a");row.className="row"+(shut?" shut":"");if(!demo&&!shut)row.href=analysisUrl(item,true);
        if(archived&&item.publicationId===archived.publicationId)li.className="current";
        var m=MarketUI.methodOf(item);
        row.innerHTML='<span></span><small></small>';row.firstChild.textContent=MarketUI.dateTime(item.analyzedAt);
        row.lastChild.textContent=(m==="pa"?w.methodPa:w.methodCz)+" · "+MarketUI.timeframeOf(item).toUpperCase()+(item.rangeStatus==="NO_CONFIRMED_RANGE"?" · "+w.noRangeTitle:"")
          +(item.restricted&&!isMember()?" · 🔒 "+w.membersOnly:"")
          +(sameClose[chartKey(item)]>1&&item.liveFrom?" · "+w.archiveOnSite.replace("{from}",MarketUI.dateTime(item.liveFrom)).replace("{until}",MarketUI.dateTime(item.liveUntil)):"")+(demo||(item.restricted&&!isMember())?"":" →");
        li.appendChild(row);list.appendChild(li);
      });
      block.hidden=false;badge(block,demo);
    }
    var gen=assetGen;
    loadArchive().then(function(items){
      if(gen!==assetGen)return;
      if(items.length)show(items,false);else if(window.DemoData&&DemoData.enabled)show(DemoData.archive(asset).items,true);
      else block.hidden=true;
    });
  }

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
