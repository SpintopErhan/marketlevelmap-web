/* An asset's round icon (README "Asset logos"): the logo in assets/coins/<ticker>.svg, or the coloured badge with its
   ticker while the file loads and for an asset without one. Adding a logo is adding the file; no list to keep.
     AssetLogo.paint(element, "BTCUSDT")
   The element keeps its own size; the ticker is the site's (MarketUI.baseOf: BTC, NVDAc). */
var AssetLogo=(function(){
  var FOLDER="/assets/coins/",missing={};
  var css=document.createElement("style");
  css.textContent=".al-logo{padding:0!important;background:none!important}.al-logo img{display:block;width:100%;height:100%;border-radius:50%;box-shadow:0 0 0 1px var(--line)}";
  document.head.appendChild(css);
  function hue(text){for(var i=0,h=0;i<text.length;i++)h=(h*31+text.charCodeAt(i))%360;return h}
  function paint(box,symbol){
    var ticker=MarketUI.baseOf(symbol)||symbol;
    box.classList.remove("al-logo");box.textContent=ticker.slice(0,4);box.style.background="hsl("+hue(ticker)+" 62% 64%)";box.dataset.logo=ticker;
    if(missing[ticker])return;
    var img=new Image();img.alt="";img.decoding="async";img.draggable=false;
    img.onload=function(){if(box.dataset.logo!==ticker)return;box.textContent="";box.appendChild(img);box.classList.add("al-logo")};
    img.onerror=function(){missing[ticker]=true};
    img.src=FOLDER+encodeURIComponent(ticker)+".svg";
  }
  return{paint:paint};
})();
