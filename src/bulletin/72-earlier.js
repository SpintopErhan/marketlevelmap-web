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

