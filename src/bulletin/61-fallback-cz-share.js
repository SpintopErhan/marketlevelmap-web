  // Fallback when the interactive chart cannot load: the published PNG (older publications);
  // newer publications carry no image, so the chart area shows a short note instead.
  // Drawing tools (README "Chart drawing tools"): members, on a desktop, on the interactive chart.
  // Members' drawings: tools on desktop; on phones and tablets the drawings are shown without the tools (read only).
  function syncDraw(){
    if(!window.MLMDraw||!liveChart)return;
    var h=liveChart.drawHost?liveChart.drawHost():null;shRender(h);
    if(!h){MLMDraw.detach();return}
    // A shared analysis (README "Shared analyses") on its own chart: its drawings, read only, for anyone.
    if(sh&&sh.data&&h.key()===sh.data.key){MLMDraw.attach(h,{shared:sh.data});return}
    if(isMember()&&!isLocked())MLMDraw.attach(h,{readOnly:!MLMDraw.desktop(),onShare:sdOpen});else MLMDraw.detach()}
  // Critical zones on / off (members, user 2026-12-15): hides the CZ boxes on the chart, kept in this browser.
  var czOn=true;try{czOn=localStorage.getItem("mlm-cz-hidden")!=="1"}catch(e){}
  function czShown(){var b=document.getElementById("cz-btn");return !!b&&!b.hidden}
  function czVisible(){return !czShown()||czOn}
  function czSync(){
    var b=document.getElementById("cz-btn"),w=words();
    b.hidden=!(liveChart&&liveChart.setZonesVisible&&isMember()&&!isLocked()&&document.getElementById("analysis").dataset.method!=="pa");
    b.setAttribute("aria-pressed",String(czOn));b.title=czOn?w.czHide:w.czShow;
    if(liveChart&&liveChart.setZonesVisible)liveChart.setZonesVisible((compareSym()?zonesWhileCmp:true)&&czVisible())}
  document.getElementById("lang").addEventListener("change",function(){setTimeout(function(){czSync();if(sh)shRender(liveChart&&liveChart.drawHost?liveChart.drawHost():null)},0)});
  document.getElementById("cz-btn").addEventListener("click",function(){czOn=!czOn;try{if(czOn)localStorage.removeItem("mlm-cz-hidden");else localStorage.setItem("mlm-cz-hidden","1")}catch(e){}czSync()});
  // Shared analyses (README "Shared analyses"): ?share=<id> shows a member's shared drawings, title and comment.
  var sh=null;
  (function(){var id=q.get("share");if(!id||!/^[A-Za-z0-9_-]{12}$/.test(id))return;sh={id:id,data:null};
    fetch("/api/auth/share?id="+encodeURIComponent(id),{credentials:"same-origin"}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(d){
      if(!sh||sh.id!==id)return;
      if(d&&Array.isArray(d.list)&&typeof d.key==="string")sh.data={key:d.key,list:d.list,title:String(d.title||""),body:String(d.body||""),createdAt:d.createdAt};else sh.gone=true;
      syncDraw();if(!liveChart)shRender(null)})})();
  function shClose(){sh=null;try{var u=new URL(location.href);u.searchParams.delete("share");history.replaceState(history.state,"",u.toString())}catch(e){}document.getElementById("shared-card").hidden=true;syncDraw()}
  document.getElementById("sh-close").addEventListener("click",shClose);
  function shRender(h){
    var card=document.getElementById("shared-card"),w=words();
    if(!sh||(!sh.data&&!sh.gone)){card.hidden=true;return}
    card.hidden=false;
    var t=document.getElementById("sh-title"),b=document.getElementById("sh-body"),dt=document.getElementById("sh-date"),o=document.getElementById("sh-other");
    if(sh.gone){t.textContent=w.shGone;b.textContent="";dt.textContent="";o.hidden=true;return}
    t.textContent=sh.data.title;b.textContent=sh.data.body;b.hidden=!sh.data.body;
    dt.textContent=w.shBy.replace("{date}",sh.data.createdAt?MarketUI.date(sh.data.createdAt):"");
    var parts=sh.data.key.split(":"),here=h&&h.key()===sh.data.key;o.hidden=!h||here;o.textContent="";
    if(!here&&h){o.appendChild(document.createTextNode(w.shOther.replace("{chart}",parts[0]+" "+parts[1].toUpperCase())+" "));
      var a=document.createElement("a");a.href="bulletin?asset="+encodeURIComponent(parts[0])+"&tf="+encodeURIComponent(parts[1])+"&share="+encodeURIComponent(sh.id);a.textContent=w.shOpen;o.appendChild(a)}}
  // The share dialog (desktop toolbar's share button): a copy of this chart's drawings with a title and a comment.
  var sdKey=null,sdList=null;
  function sdUrl(key,id){var p=key.split(":");return location.origin+"/bulletin?asset="+encodeURIComponent(p[0])+"&tf="+encodeURIComponent(p[1])+"&share="+encodeURIComponent(id)}
  function sdItems(){
    var ul=document.getElementById("sd-items"),w=words();ul.textContent="";
    fetch("/api/auth/shares?key="+encodeURIComponent(sdKey),{credentials:"same-origin",cache:"no-store"}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(d){
      var items=d&&Array.isArray(d.items)?d.items:[];ul.textContent="";
      if(!items.length){var li=document.createElement("li");li.textContent=w.sdNone;ul.appendChild(li);return}
      items.forEach(function(it){var li=document.createElement("li"),sp=document.createElement("span");sp.textContent=(it.title||"—")+" · "+MarketUI.date(it.createdAt);li.appendChild(sp);
        var c=document.createElement("button");c.type="button";c.textContent=w.sdCopy;c.addEventListener("click",function(){sdCopy(sdUrl(it.key,it.id),c)});li.appendChild(c);
        var x=document.createElement("button");x.type="button";x.textContent=w.sdDel;x.addEventListener("click",function(){if(!confirm(w.sdDelAsk))return;
          fetch("/api/auth/shares/remove",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:it.id})}).then(sdItems,sdItems)});li.appendChild(x);ul.appendChild(li)})})}
  function sdCopy(url,btn){var w=words();try{navigator.clipboard.writeText(url).then(function(){btn.textContent=w.sdCopied;setTimeout(function(){btn.textContent=w.sdCopy},1500)})}catch(e){}}
  function sdOpen(key,list){
    var dlg=document.getElementById("share-dlg"),w=words();sdKey=key;sdList=list;
    document.getElementById("sd-note").textContent=w.sdNote;document.getElementById("sd-msg").textContent="";
    document.getElementById("sd-name").value="";document.getElementById("sd-text").value="";document.getElementById("sd-link").hidden=true;
    [].forEach.call(dlg.querySelectorAll("[data-i18n]"),function(n){var k=n.getAttribute("data-i18n");if(w[k])n.textContent=w[k]});
    sdItems();dlg.showModal()}
  document.getElementById("sd-x").addEventListener("click",function(){document.getElementById("share-dlg").close()});
  document.getElementById("sd-copy").addEventListener("click",function(){sdCopy(document.getElementById("sd-url").value,this)});
  document.getElementById("sd-make").addEventListener("click",function(){
    var w=words(),msg=document.getElementById("sd-msg"),title=document.getElementById("sd-name").value.trim();
    if(!title){msg.textContent=w.sdNeedTitle;return}
    msg.textContent="…";
    fetch("/api/auth/shares",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:sdKey,list:sdList,title:title,body:document.getElementById("sd-text").value})})
      .then(function(r){return r.json().then(function(b){return {ok:r.ok,b:b}})}).catch(function(){return {ok:false,b:{}}}).then(function(res){
        if(!res.ok||!res.b.id){msg.textContent=res.b&&res.b.error==="too_many_shares"?w.sdFull:w.sdFail;return}
        msg.textContent="";document.getElementById("sd-url").value=sdUrl(sdKey,res.b.id);document.getElementById("sd-link").hidden=false;sdItems()})});
  if(window.matchMedia)try{matchMedia("(hover: hover) and (pointer: fine) and (min-width: 900px)").addEventListener("change",syncDraw)}catch(e){}
  function showPng(chosen){
    if(window.MLMDraw)MLMDraw.detach();
    if(heldChart){try{heldChart.destroy()}catch(e){}heldChart=null}
    var sb=document.getElementById("sig-block");if(sb&&sb.classList.contains("sig-loading"))sigGone(sb);
    liveBox.hidden=true;
    if(!chosen.image){chart.dataset.mode="none";img.removeAttribute("src");chart.dataset.state="unavailable";expand.disabled=true;renderChartTime();return}
    chart.dataset.mode="png";img.src=chosen.image.url;renderChartTime();
  }
  img.addEventListener("load",function(){chart.dataset.state="live";expand.disabled=false});
  img.addEventListener("error",function(){chart.dataset.state="live";expand.disabled=true});
