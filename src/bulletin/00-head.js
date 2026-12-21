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
