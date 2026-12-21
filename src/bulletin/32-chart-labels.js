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
