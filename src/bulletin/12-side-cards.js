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
