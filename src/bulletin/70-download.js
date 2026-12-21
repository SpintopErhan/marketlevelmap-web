  // Chart download (Features "chartDownload"): only the interactive chart, as a PNG with a title bar
  // (asset, timeframe, method, site) and a footer (analysis and last-candle times). Older PNG
  // publications are not offered. A locked (premium-only) button stays visible but does nothing.
  function syncDownload(){
    var state=window.Features?Features.state("chartDownload"):"off",w=words(),locked=!!(report&&report.locked);
    if(locked&&state==="allowed")state="locked";
    download.hidden=state==="off";
    if(state==="locked")download.dataset.locked="";else delete download.dataset.locked;
    download.disabled=state==="allowed"&&!liveChart;
    download.title=state==="locked"?(locked?w.membersOnly:w.premiumOnly):w.downloadTitle;
    download.setAttribute("aria-disabled",String(state!=="allowed"));
    // Phones show the chart buttons as icons only, so each carries its name.
    download.setAttribute("aria-label",w.download);expand.setAttribute("aria-label",w.expand);expand.title=w.expand;share.setAttribute("aria-label",w.share);share.title=w.share;
    shareWrap.hidden=!window.Features||Features.state("chartShare")!=="allowed"||locked;
    share.disabled=!entry;
  }
  function chartFileName(){return "MarketLevelMap_"+asset+"_"+MarketUI.timeframeOf(entry).toUpperCase()+"_"+stamp(new Date())+"UTC.png"}
  function stamp(d){return d.toISOString().slice(0,16).replace(/[-:]/g,"").replace("T","-")}
  // Images (download, share) of a chart narrower than 720 px (phones, upright tablets) are drawn 960 px wide, so a phone gives
  // the same picture as a computer (README "Chart download").
  var SHOT_W=960,SHOT_H=560,SHOT_MIN=720;
  function shotSize(){var cw=liveBox.clientWidth,ch=liveBox.clientHeight;return cw&&cw<SHOT_MIN?{w:SHOT_W,h:Math.max(ch,SHOT_H)}:null}
  // Downloaded images use the page's current theme (paper light or paper dark, assets/site.css).
  function imgPalette(){var cs=getComputedStyle(document.documentElement),v=function(n,f){return cs.getPropertyValue(n).trim()||f},light=document.documentElement.dataset.theme==="light"||(!document.documentElement.dataset.theme&&matchMedia("(prefers-color-scheme: light)").matches);
    return{light:light,bg:v("--panel","#23201b"),line:v("--line","#37322a"),panel:v("--panel-2","#272420"),fg:v("--fg","#ece6da"),muted:v("--muted","#a39a8b"),up:v("--up","#6fb08a"),down:v("--down","#e0786a"),cz:v("--cz","#d98a4e"),pa:v("--pa","#8fb3cf"),bos:v("--pa","#8fb3cf"),choch:light?"#a8487a":"#e07aa8"}}
  function chartImage(opts){
    var size=shotSize(),css=size?size.w:liveBox.clientWidth,shot=liveChart.screenshot(size),k=shot.width/(css||shot.width),w=words();
    // The brand row (README "Section images", brand row) under the times line, unless the caller draws its own.
    var head=Math.round(54*k),foot=Math.round(34*k),pad=Math.round(14*k),brandH=opts&&opts.noBrand?0:Math.round(46*k);
    var out=document.createElement("canvas");out.width=shot.width;out.height=shot.height+head+foot+brandH;
    var g=out.getContext("2d"),font=" Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
    var P=imgPalette();g.fillStyle=P.bg;g.fillRect(0,0,out.width,out.height);
    g.drawImage(shot,0,head);
    g.fillStyle=P.line;g.fillRect(0,head-Math.max(1,Math.round(k)),out.width,Math.max(1,Math.round(k)));g.fillRect(0,head+shot.height,out.width,Math.max(1,Math.round(k)));
    g.textBaseline="middle";
    g.fillStyle=P.fg;g.font="700 "+Math.round(17*k)+"px"+font;g.textAlign="left";g.fillText(chartName.textContent,pad,Math.round(20*k));
    g.fillStyle=P.muted;g.font="500 "+Math.round(11*k)+"px"+font;var sub=(method==="pa"?w.methodPa:w.methodCz)+" · "+MarketUI.nameOf(asset),on=activeIndicatorNames();
    // The indicators drawn on the chart, so the coloured lines in the image can be told apart.
    if(on.length){var full=sub+" · "+on.join(" · ");sub=g.measureText(full).width<=out.width*0.62?full:sub+" · "+on.length+" "+w.indicators.toLocaleLowerCase(MarketUI.locale())}
    g.fillText(sub,pad,Math.round(39*k));
    var y=head+shot.height+Math.round(foot/2);
    // Narrow charts (phones): the times shrink to fit and the advice note is left out if it would overlap.
    var times=chartTime.textContent,size=11;
    while(size>7&&g.measureText(times).width>out.width-2*pad){size--;g.font="500 "+Math.round(size*k)+"px"+font}
    g.textAlign="left";g.fillText(times,pad,y);
    g.font="500 "+Math.round(11*k)+"px"+font;
    if(g.measureText(times).width*size/11+g.measureText(w.notAdvice).width+3*pad<=out.width){g.textAlign="right";g.fillText(w.notAdvice,out.width-pad,y)}
    if(brandH)brandRow(g,0,head+shot.height+foot,out.width,brandH,pad,k,font);
    out.cssWidth=css||shot.width/k;return out;
  }
  // Chart + tables in one PNG (admin social media desk, README "Social media planner"): the chart image on the left and,
  // on the right, what the page shows for this view, read from the page itself so the values always match:
  // Price Action → "at a glance" boxes, price range, FVG, structure; Critical Zones → support and resistance zones.
  // Titles, column heads and values only; the explanations under the titles are left out.
  // Brand row of the downloaded images: a thin line, the logo at the left, "marketlevelmap.com · Sinyal değil, harita" at
  // the right (assets/brand-mark.js; the white-lettered logo on these dark images).
  function brandRow(g,x0,y0,w,h,pad,k,font){
    var P=imgPalette();g.fillStyle=P.line;g.fillRect(x0,y0,w,Math.max(1,Math.round(k)));
    if(window.MLMBrand)MLMBrand.draw(g,{x:x0+pad,y:y0+h/2,w:w-2*pad,h:Math.round(22*k),theme:P.light?"light":"dark",color:P.muted,size:Math.round(11*k),font:font.trim()});
    else{g.textBaseline="middle";g.textAlign="right";g.fillStyle=P.muted;g.font="500 "+Math.round(11*k)+"px"+font;g.fillText("marketlevelmap.com",x0+w-pad,y0+h/2)}
  }
  // An element's visible words for the image: without the ⓘ tips' hidden explanations, buttons and icons.
  function plainText(el){if(!el)return"";var c=el.cloneNode(true);[].forEach.call(c.querySelectorAll(".tip-wrap,.tip-pop,.tip,.q,button,[data-png-skip],[hidden]"),function(x){x.remove()});return c.textContent.replace(/\s+/g," ").trim()}
  function tableData(id){
    var block=document.getElementById(id);if(!block||block.hidden||getComputedStyle(block).display==="none")return null;
    var title=plainText(block.querySelector(".block-head h2")),table=block.querySelector("table");if(!table)return null;
    var head=[].map.call(table.querySelectorAll("thead th"),function(th){return th.textContent.trim()});
    var rows=[];[].forEach.call(table.querySelectorAll("tbody tr"),function(tr){
      if(tr.classList.contains("fib-note")||tr.offsetParent===null)return;
      if(tr.classList.contains("now")){var b=tr.querySelector("b");rows.push({now:true,text:tr.textContent.replace(b?b.textContent:"","").trim(),value:b?b.textContent.trim():""});return}
      rows.push({cells:[].map.call(tr.children,function(td){var badge=td.querySelector(".badge");
        return{text:td.textContent.replace(/\s+/g," ").trim(),cls:badge?"b-"+(badge.className.replace("badge","").trim().split(" ")[0]||""):td.classList.contains("up")?"up":td.classList.contains("down")?"down":"",right:td.classList.contains("r")}})});
    });
    var extra=block.querySelector(".range-summary");
    return{title:title.trim(),head:head,rows:rows,summary:extra?[].map.call(extra.children,function(c){return c.textContent.replace(/\s+/g," ").trim()}).join(" · "):""};
  }
  function glanceData(){var g=document.getElementById("glance");if(!g||g.hidden)return null;
    var items=[].map.call(g.children,function(d){var s=d.querySelector("span"),b=d.querySelector("b");return s&&b?{label:plainText(s),value:b.textContent.replace(/\s+/g," ").trim(),cls:b.classList.contains("up")?"up":b.classList.contains("down")?"down":""}:null}).filter(Boolean);
    return items.length?items:null}
  // The indicator card for the image (README "Chart download"): the by-timeframe table and each row's name and state
  // (the explanations are left out). Null when the card is not shown on this timeframe.
  function sigData(){
    var blk=document.getElementById("sig-block");if(!blk||blk.hidden||blk.classList.contains("sig-loading"))return null;
    var title=plainText(blk.querySelector(".block-head h2")),mt=blk.querySelector(".mtf table"),mtf=null;
    if(mt){var cell=function(td){var sp=td.querySelector("span");return{text:td.textContent.trim(),cls:sp?sp.className:td.className}};
      mtf={title:plainText(blk.querySelector(".mtf-h")),head:[].map.call(mt.querySelectorAll("thead th"),function(th){return th.textContent.trim()}),
        rows:[].map.call(mt.querySelectorAll("tbody tr"),function(tr){return{label:tr.querySelector("th").textContent.trim(),cells:[].map.call(tr.querySelectorAll("td"),cell)}})}}
    var rows=[].map.call(blk.querySelectorAll(".sig-row"),function(r){var v=r.querySelector(".sig-v");return{t:plainText(r.querySelector("b")),v:v?v.textContent:"",cls:v?v.className:""}});
    return rows.length?{title:title,mtf:mtf,rows:rows}:null;
  }
  // Names of the indicators shown on the chart now (menu order).
  function activeIndicatorNames(){
    var names={ema:"EMA 20/50/200",bb:"Bollinger 20/2",st:"Supertrend 10/3",psar:"Parabolic SAR",ichi:"Ichimoku",vwap:"VWAP",rsi:"RSI 14",srsi:words().srsiMenu,macd:"MACD 12/26/9",obv:"OBV",cvd:"Delta / CVD",oi:words().oiMenu,fund:words().fundMenu,lsr:words().lsrMenu,basis:words().basisMenu,liq:words().liqMenu,fp:words().fpMenu,tpo:words().tpoMenu};
    var list=["ema","bb","st","psar","ichi","vwap","rsi","srsi","macd","obv","cvd","oi","fund","lsr","basis","liq","fp","tpo"].filter(function(k){var e=effIndPrefs();return k==="ema"?e.ema!==false:!!e[k]}).map(function(k){return names[k]});
    var cmpOn=liveChart&&liveChart.compareInfo&&liveChart.compareInfo();if(cmpOn)list.push(words().compare+": "+MarketUI.baseOf(cmpOn.pair));
    return list;
  }
  function fullImage(){
    var chartCanvas=chartImage({noBrand:true}),k=chartCanvas.width/(chartCanvas.cssWidth||liveBox.clientWidth||chartCanvas.width),font=" Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
    var C=imgPalette();
    var badge={"b-resistance":C.down,"b-support":C.up,"b-equilibrium":C.muted,"b-fvg":C.pa,"b-bos":C.bos,"b-choch":C.choch,"b-sweep":C.cz,"b-avwap":C.fg};
    var parts=method==="pa"?["range-block","fvg-block","structure-block"].map(tableData).filter(Boolean):[tableData("zones-block")].filter(Boolean);
    var glance=method==="pa"?glanceData():null,sig=sigData();
    // The tables get 62 % of the chart's width, but at least ~440 and at most ~540 CSS px: enough for readable
    // columns on a phone-sized chart, without a wide empty gap (and a wider image) on a large screen.
    var pw=Math.min(Math.max(Math.round(chartCanvas.width*0.62),Math.round(440*k)),Math.round(540*k)),pad=Math.round(18*k),rowH=Math.round(26*k),y0=Math.round(54*k);
    // Measure first, so the canvas is as tall as the longer of the two sides.
    var m=document.createElement("canvas").getContext("2d");
    function h(){var y=y0+pad;if(glance)y+=Math.ceil(glance.length/2)*Math.round(52*k)+pad;parts.forEach(function(p){y+=Math.round(30*k)+(p.summary?Math.round(20*k):0)+rowH*(p.rows.length+1)+pad});
      if(sig){y+=Math.round(30*k);if(sig.mtf)y+=Math.round(22*k)+rowH*(sig.mtf.rows.length+1)+pad;y+=rowH*sig.rows.length+pad}return y+pad}
    var brandH=Math.round(46*k),W=chartCanvas.width+pw,H=Math.max(chartCanvas.height,h())+brandH;
    var out=document.createElement("canvas");out.width=W;out.height=H;var g=out.getContext("2d");
    g.fillStyle=C.bg;g.fillRect(0,0,W,H);g.drawImage(chartCanvas,0,0);
    g.fillStyle=C.line;g.fillRect(chartCanvas.width,y0,Math.max(1,Math.round(k)),H-y0-brandH);g.fillRect(chartCanvas.width,y0-Math.max(1,Math.round(k)),pw,Math.max(1,Math.round(k)));
    brandRow(g,0,H-brandH,W,brandH,pad,k,font);
    var x0=chartCanvas.width+pad,w=pw-2*pad,y=y0+pad;g.textBaseline="middle";
    function text(t,x,yy,size,weight,color,align){g.font=(weight||500)+" "+Math.round(size*k)+"px"+font;g.fillStyle=color;g.textAlign=align||"left";g.fillText(t,x,yy)}
    function fitText(t,size,weight,maxW){g.font=(weight||500)+" "+Math.round(size*k)+"px"+font;if(g.measureText(t).width<=maxW)return t;while(t.length>1&&g.measureText(t+"…").width>maxW)t=t.slice(0,-1);return t+"…"}
    if(glance){var bw=(w-Math.round(8*k))/2,bh=Math.round(44*k);
      glance.forEach(function(it,i){var bx=x0+(i%2)*(bw+Math.round(8*k)),by=y+Math.floor(i/2)*Math.round(52*k);
        g.fillStyle=C.panel;g.fillRect(bx,by,bw,bh);g.strokeStyle=C.line;g.lineWidth=Math.max(1,k);g.strokeRect(bx,by,bw,bh);
        text(fitText(it.label,10.5,500,bw-Math.round(16*k)),bx+Math.round(8*k),by+Math.round(13*k),10.5,500,C.muted);
        text(fitText(it.value,13,700,bw-Math.round(16*k)),bx+Math.round(8*k),by+Math.round(31*k),13,700,it.cls==="up"?C.up:it.cls==="down"?C.down:C.fg)});
      y+=Math.ceil(glance.length/2)*Math.round(52*k)+pad}
    parts.forEach(function(p){
      text(p.title,x0,y+Math.round(12*k),14,700,C.fg);y+=Math.round(30*k);
      if(p.summary){text(fitText(p.summary,11,500,w),x0,y+Math.round(4*k),11,500,C.muted);y+=Math.round(20*k)}
      // Column widths from the widest text in each column; the font shrinks a little if the table is too wide.
      var n=Math.max(p.head.length,1),gap=Math.round(14*k),fs=11.5,widths;
      for(;fs>=9;fs-=0.5){g.font="600 "+Math.round(fs*k)+"px"+font;widths=[];for(var ci=0;ci<n;ci++){var mx=g.measureText(p.head[ci]||"").width;p.rows.forEach(function(r){if(r.cells&&r.cells[ci])mx=Math.max(mx,g.measureText(r.cells[ci].text).width)});widths.push(mx)}
        if(widths.reduce(function(a,b){return a+b},0)+gap*(n-1)<=w)break}
      var total=widths.reduce(function(a,b){return a+b},0)+gap*(n-1),spare=w-total;
      // Still too wide at the smallest size: the first column (labels) gives way and is shortened with "…".
      widths[0]=Math.max(Math.round(40*k),widths[0]+spare);
      var ends=[];widths.reduce(function(acc,wd,i){ends[i]=acc+wd;return acc+wd+gap},x0);
      var colX=function(i){return i===0?x0:ends[i]},rest=0,first=widths[0];
      p.head.forEach(function(t,i){text(t,colX(i),y+rowH/2,Math.min(10.5,fs),600,C.muted,i===0?"left":"right")});
      y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k)));
      p.rows.forEach(function(r){
        if(r.now){g.globalAlpha=.12;g.fillStyle=C.cz;g.fillRect(x0,y+2,w,rowH-4);g.globalAlpha=1;text(r.text,x0+Math.round(6*k),y+rowH/2,11.5,600,C.cz);text(r.value,x0+w,y+rowH/2,11.5,700,C.cz,"right")}
        else r.cells.forEach(function(c,i){if(i>=n)return;var col=badge[c.cls]||(c.cls==="up"?C.up:c.cls==="down"?C.down:C.fg);
          text(fitText(c.text,fs,i===0?600:500,widths[i]+2),colX(i),y+rowH/2,fs,i===0?600:500,col,i===0?"left":"right")});
        y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k*0.6)));
      });
      y+=pad;
    });
    // Indicators: the by-timeframe table, then one line per indicator (name left, state right).
    if(sig){
      var colour=function(cls){return /\bup\b/.test(cls)?C.up:/\bdown\b/.test(cls)?C.down:/\bwarn\b/.test(cls)?C.cz:/\b(mid|lock|na)\b/.test(cls)?C.muted:C.fg};
      text(sig.title,x0,y+Math.round(12*k),14,700,C.fg);y+=Math.round(30*k);
      if(sig.mtf){
        text(sig.mtf.title,x0,y+Math.round(6*k),11,600,C.muted);y+=Math.round(22*k);
        var cw=Math.round(52*k),lx=x0,cx=function(i){return x0+w-cw*(sig.mtf.head.length-1-i)-cw/2};
        sig.mtf.head.forEach(function(t,i){if(i)text(t,cx(i),y+rowH/2,10.5,600,C.muted,"center")});
        y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k)));
        sig.mtf.rows.forEach(function(r){text(fitText(r.label,11.5,500,w-cw*4),lx,y+rowH/2,11.5,500,C.muted);
          r.cells.forEach(function(c,i){text(c.text,cx(i+1),y+rowH/2,c.text.length>2?10:13,700,colour(c.cls),"center")});
          y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k*0.6)))});
        y+=pad;
      }
      sig.rows.forEach(function(r){
        g.font="700 "+Math.round(11.5*k)+"px"+font;var vw=Math.min(g.measureText(r.v).width,w*0.62);
        text(fitText(r.t,11.5,600,w-vw-Math.round(12*k)),x0,y+rowH/2,11.5,600,C.fg);
        text(fitText(r.v,11.5,700,w*0.62),x0+w,y+rowH/2,11.5,700,colour(r.cls),"right");
        y+=rowH;g.fillStyle=C.line;g.fillRect(x0,y-1,w,Math.max(1,Math.round(k*0.6)));
      });
    }
    return out;
  }
  // For the admin desk (same origin): chart only, or chart + tables.
  window.MLMExport={
    ready:function(){return!!liveChart&&!(report&&report.locked)},
    save:function(withTables){
      if(!this.ready())return false;
      (withTables?fullImage():chartImage()).toBlob(function(blob){if(!blob)return;var a=document.createElement("a"),url=URL.createObjectURL(blob);
        a.href=url;a.download=withTables?chartFileName().replace(/\.png$/,"_tables.png"):chartFileName();document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},10000)},"image/png");
      return true;
    }
  };
  download.addEventListener("click",function(){
    if(!window.Features||Features.state("chartDownload")!=="allowed"||!liveChart||(report&&report.locked))return;
    // Same image as the admin desk's "PNG with tables": the chart and, beside it, this view's tables.
    fullImage().toBlob(function(blob){
      if(!blob)return;
      var a=document.createElement("a"),url=URL.createObjectURL(blob);
      a.href=url;a.download=chartFileName();
      document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},10000);
    },"image/png");
  });
