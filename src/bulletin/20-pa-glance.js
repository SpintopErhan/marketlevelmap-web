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
