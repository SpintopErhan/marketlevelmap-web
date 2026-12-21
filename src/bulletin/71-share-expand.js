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

