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
