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
    var title=document.getElementById("title"),name=MarketUI.nameOf(asset),tick=MarketUI.baseOf(asset);title.textContent=name;
    if(tick!==name){var small=document.createElement("small");small.className="asset-tick";small.textContent=tick;title.append(" ",small)}
    AssetLogo.paint(document.getElementById("asset-icon"),asset);
    // Tokenized stocks (README "Tokenized stocks"): what their price is, and what the grey bands on the chart mean.
    document.getElementById("stock-note").hidden=document.getElementById("stock-short").hidden=!MarketUI.isTokenized(asset);shareWarn();
    document.getElementById("archive-title").textContent=words().archiveTitle.replace("{asset}",asset);
    document.title=asset+" · "+(copy[document.getElementById("lang").value]||copy.en).title;
    var f=document.getElementById("flow-link");if(f){f.hidden=!/USDT$/.test(asset);if(!f.hidden)f.href="flow?asset="+encodeURIComponent(asset)}
  }
  paintAssetHead();

