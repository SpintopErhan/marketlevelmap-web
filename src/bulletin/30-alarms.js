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
