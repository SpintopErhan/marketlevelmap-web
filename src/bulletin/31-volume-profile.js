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
