  // ─── Indicator summary (README "Indicator summary") ─────────────────────────────────────────
  // From the chart's closed candles: RSI 14 state, MACD 12/26/9 state, price against EMA 20/50/200, and the
  // classic RSI / MACD divergence of the last two swing highs or lows. Swings: a candle whose high (low) is the
  // highest (lowest) of the 3 candles on each side. A divergence uses the latest swing (at most 10 candles before the
  // last closed one) and the swing before it within the last 60 candles, at least 5 candles apart.
  var sigDraw=true;try{sigDraw=localStorage.getItem("mlm-sig-draw")!=="0"}catch(e){}
  document.getElementById("sig-draw").checked=sigDraw;
  document.getElementById("sig-draw").addEventListener("change",function(){sigDraw=this.checked;try{localStorage.setItem("mlm-sig-draw",sigDraw?"1":"0")}catch(e){}renderSignals(true)});
  var SIG_LIB={ichi:["ichimoku","ichimoku"],vwap:["vwap","vwap"],srsi:["stokastik-rsi","stochastic-rsi"],st:["supertrend","supertrend"],psar:["parabolic-sar","parabolic-sar"],obv:["obv","obv"],atr:["atr","atr"],adx:["adx","adx"],bb:["bollinger-bantlari","bollinger-bands"],rsi:["rsi","rsi"],macd:["macd","macd"],ema:["hareketli-ortalamalar","moving-averages"],div:["uyumsuzluk","divergence"]};
  function sigLib(k){var tr=document.getElementById("lang").value==="tr";return(tr?"/tr/kutuphane/":"/en/library/")+SIG_LIB[k][tr?0:1]+"/"}
  function swings(arr,isHigh,from,to){var out=[];for(var i=Math.max(from,3);i<=to-3;i++){var v=arr[i],ok=true;for(var k=1;k<=3&&ok;k++){if(isHigh?(arr[i-k]>v||arr[i+k]>=v):(arr[i-k]<v||arr[i+k]<=v))ok=false}if(ok)out.push(i)}return out}
  function divergence(d,osc,kind){
    var n=d.close.length,last=n-1,from=Math.max(last-60,d.warmup>n-80?20:Math.min(d.warmup,last-60)),res=null;
    [["bear",swings(d.high,true,from,last)],["bull",swings(d.low,false,from,last)]].forEach(function(x){
      var type=x[0],idx=x[1];if(idx.length<2)return;var i2=idx[idx.length-1];if(last-i2>10)return;
      var i1=null;for(var j=idx.length-2;j>=0;j--){if(i2-idx[j]>=5){i1=idx[j];break}}if(i1==null)return;
      var pr=type==="bear"?d.high:d.low,p1=pr[i1],p2=pr[i2],v1=osc[i1],v2=osc[i2];if(v1==null||v2==null||!isFinite(v1)||!isFinite(v2))return;
      var hit=type==="bear"?(p2>p1&&v2<v1):(p2<p1&&v2>v1);
      if(hit&&(!res||i2>res.i2))res={kind:kind,type:type,i1:i1,i2:i2,t1:d.time[i1],t2:d.time[i2],p1:p1,p2:p2,v1:v1,v2:v2,ago:last-i2};
    });
    return res;
  }
  // Indicators by timeframe (README "Indicator summary"): RSI, MACD, EMA, Supertrend and Ichimoku on the last closed
  // candle of 1H, 4H, 1D and 1W, from the public candle files (the recent archives and latest.json of each). Loaded
  // once per asset and again after 15 minutes. Guests see the 1D column; the other timeframes are for members.
  var MTF_TFS=["1h","4h","1d","1w"],MTF_FILES={"1h":1,"4h":2,"1d":1,"1w":99},mtf={asset:null,at:0,loading:false,data:null};
  function mtfSummary(rows,tf){
    var closes=rows.map(function(r){return r[4]}),n=closes.length,last=n-1;if(n<60)return null;
    var v=LiveChart.indicators(closes),x=LiveChart.extraIndicators(rows,v.rsi,tf),ema=[20,50,200].map(function(p){var e=null,a=2/(p+1);closes.forEach(function(c){e=e===null?c:e+a*(c-e)});return n>=p?e:null}),px=closes[last];
    var ca=x.spanA[last-26],cb=x.spanB[last-26],ichi=ca==null||cb==null?null:px>Math.max(ca,cb)?1:px<Math.min(ca,cb)?-1:0;
    return{rsi:v.rsi[last],macd:v.macd[last]>=v.signal[last]?1:-1,ema:ema.some(function(e){return e==null})?null:ema.every(function(e){return px>e})?1:ema.every(function(e){return px<e})?-1:0,st:x.stDir[last]||null,ichi:ichi};
  }
  function mtfLoad(){
    if(!window.LiveChart||!LiveChart.extraIndicators||mtf.loading)return;
    if(mtf.asset===asset&&Date.now()-mtf.at<15*60000)return;
    mtf.loading=true;var sym=asset,base="https://data.marketlevelmap.com/candles/";
    var get=function(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})};
    get(base+"index.json").then(function(idx){
      return Promise.all(MTF_TFS.map(function(tf){
        var e=idx&&idx.pairs&&idx.pairs[sym]&&idx.pairs[sym][tf];if(!e)return null;
        var names=(e.archives||[]).slice(-MTF_FILES[tf]).concat(["latest"]);
        return Promise.all(names.map(function(nm){return get(base+encodeURIComponent(sym)+"/"+tf+"/"+encodeURIComponent(nm)+".json").catch(function(){return{candles:[]}})})).then(function(files){
          var by={};files.forEach(function(f){(f.candles||[]).forEach(function(r){by[r[0]]=r})});
          var rows=Object.keys(by).map(Number).sort(function(a,b){return a-b}).map(function(k){var r=by[k];return[r[0],+r[1],+r[2],+r[3],+r[4],+r[5]]});
          return mtfSummary(rows,tf);
        });
      }));
    }).then(function(list){var d={};MTF_TFS.forEach(function(tf,i){d[tf]=list[i]});mtf.data=d;mtf.asset=sym;mtf.at=Date.now()})
    .catch(function(){}).then(function(){mtf.loading=false;renderSignals(true)});
  }
  function mtfTable(w){
    var box=document.createElement("div");box.className="mtf";
    var h=document.createElement("p");h.className="mtf-h";h.textContent=w.mtfTitle;box.appendChild(h);
    // Indicators are market data: every timeframe for everyone (access rule of 28 Nov 2026).
    var d=mtf.asset===asset?mtf.data:null,t=document.createElement("table");
    var arrow=function(v){return v===1?'<span class="up">↑</span>':v===-1?'<span class="down">↓</span>':v===0?'<span class="mid">–</span>':'<span class="mid">·</span>'};
    var head="<thead><tr><th></th>"+MTF_TFS.map(function(tf){return"<th>"+tf.toUpperCase()+"</th>"}).join("")+"</tr></thead>";
    var rows=[["RSI 14","rsi"],["MACD","macd"],["EMA 20/50/200","ema"],["Supertrend","st"],["Ichimoku","ichi"]];
    var body=rows.map(function(r){return"<tr><th>"+r[0]+"</th>"+MTF_TFS.map(function(tf){
      var s=d&&d[tf];if(!s)return'<td class="mid">'+(d?"–":"…")+"</td>";
      if(r[1]==="rsi"){var x=s.rsi;return'<td class="'+(x>70||x<30?"warn":"")+'">'+(x==null?"–":Math.round(x))+"</td>"}
      return"<td>"+arrow(s[r[1]])+"</td>"}).join("")+"</tr>"}).join("");
    t.innerHTML=head+"<tbody>"+body+"</tbody>";box.appendChild(t);
    var nt=document.createElement("p");nt.className="mtf-n";nt.textContent=w.mtfNote;box.appendChild(nt);
    return box;
  }
  var sigKey="";
  function renderSignals(force){
    var block=document.getElementById("sig-block"),list=document.getElementById("sig-list"),w=words();
    // Asset switch: the card waits for the new report (a locked timeframe hides it) before it is filled again.
    if(awaitingReport)return;

    // While the chart is being swapped (another timeframe loading) the card keeps its place and last content, so the
    // cards under it do not jump up and back (README "Analysis page card order"); it is refreshed once the data is in.
    if(!liveChart||!liveChart.indicatorData)return;
    var d;try{d=liveChart.indicatorData()}catch(e){return}
    var n=d.close.length;if(n<40){if(block.classList.contains("sig-loading"))sigGone(block);return}
    var last=n-1,key=d.time[last]+"|"+document.getElementById("lang").value+"|"+sigDraw;if(key===sigKey&&!force)return;sigKey=key;
    var dg=digits==null?MarketUI.digitsFor(d.close[last]):digits,fmt=function(v){return MarketUI.price(v,dg)},f1=function(v){return Number(v).toLocaleString(MarketUI.locale(),{maximumFractionDigits:1,minimumFractionDigits:1})};
    var fm=function(v){var a=Math.abs(v),k=a>=100?1:a>=1?2:a>=0.01?4:6;return Number(v).toLocaleString(MarketUI.locale(),{maximumFractionDigits:k,minimumFractionDigits:k})};
    function fill(t,o){return String(t).replace(/\{(\w+)\}/g,function(_,k){return o[k]==null?"":o[k]})}
    var rows=[];
    // RSI
    var r=d.rsi[last],rsiState=r>70?w.sigRsiOver:r<30?w.sigRsiUnder:w.sigRsiNeutral,rsiCls=r>70||r<30?"warn":"",rsiExtra="";
    if(r>=30&&r<=70){for(var i=last;i>last-6&&i>0;i--){if(d.rsi[i-1]<30&&d.rsi[i]>=30){rsiExtra=fill(w.sigRsiLeftUnder,{n:last-i});break}if(d.rsi[i-1]>70&&d.rsi[i]<=70){rsiExtra=fill(w.sigRsiLeftOver,{n:last-i});break}}}
    rows.push({t:w.sigRsi,v:rsiState+" · "+f1(r),cls:rsiCls,p:rsiExtra,lib:"rsi",note:w.sigRsiNote});
    // Stochastic RSI 14/14/3/3: zone of %K, %K against %D and their latest cross within 10 candles.
    if(d.srsiK&&d.srsiK[last]!=null&&d.srsiD[last]!=null){
      var sk=d.srsiK[last],sd=d.srsiD[last],sp=[sk>=sd?w.sigSrsiAbove:w.sigSrsiBelow];
      for(var y=last;y>last-10&&y>0;y--){if(d.srsiK[y-1]==null||d.srsiD[y-1]==null)break;var c1=d.srsiK[y-1]-d.srsiD[y-1],c2=d.srsiK[y]-d.srsiD[y];if(c1<0&&c2>=0){sp[0]=fill(w.sigSrsiCrossUp,{n:last-y});break}if(c1>0&&c2<=0){sp[0]=fill(w.sigSrsiCrossDown,{n:last-y});break}}
            rows.push({t:w.sigSrsi,v:(sk>80?w.sigSrsiHigh:sk<20?w.sigSrsiLow:w.sigSrsiMid)+" · %K "+f1(sk)+" · %D "+f1(sd),cls:sk>80||sk<20?"warn":"",p:sp.join(" · "),lib:"srsi",note:w.sigSrsiNote});
    }
    // MACD
    var m=d.macd[last],sg=d.signal[last],h=d.hist[last],hp=d.hist[last-1],parts=[Math.abs(h)>=Math.abs(hp)?w.sigHistUp:w.sigHistDown,m>=0?w.sigZeroAbove:w.sigZeroBelow];
    for(var c=last;c>last-10&&c>0;c--){var a1=d.macd[c-1]-d.signal[c-1],a2=d.macd[c]-d.signal[c];if(a1<0&&a2>=0){parts.unshift(fill(w.sigMacdCrossUp,{n:last-c}));break}if(a1>0&&a2<=0){parts.unshift(fill(w.sigMacdCrossDown,{n:last-c}));break}}
    rows.push({t:w.sigMacd,v:m>=sg?w.sigMacdAbove:w.sigMacdBelow,cls:m>=sg?"up":"down",p:parts.join(" · "),lib:"macd"});
    // EMA
    var e=[0,1,2].map(function(k){return d.ema[k][last]}),px=d.close[last];
    if(e.every(function(x){return x!=null})){
      var P=[20,50,200],ab=P.filter(function(x,k){return px>e[k]}),be=P.filter(function(x,k){return px<=e[k]});
      var ev=ab.length===3?w.sigEmaAbove:be.length===3?w.sigEmaBelow:w.sigEmaMixed,ep=[];
      if(ab.length&&be.length){ep.push(fill(w.sigEmaAboveList,{list:ab.join(", ")}));ep.push(fill(w.sigEmaBelowList,{list:be.join(", ")}))}
      if(e[0]>e[1]&&e[1]>e[2])ep.push(w.sigEmaUpOrder);else if(e[0]<e[1]&&e[1]<e[2])ep.push(w.sigEmaDownOrder);
      for(var q=last;q>last-30&&q>0;q--){var b1=d.ema[1][q-1]-d.ema[2][q-1],b2=d.ema[1][q]-d.ema[2][q];if(b1<0&&b2>=0){ep.push(fill(w.sigEmaCrossUp,{n:last-q}));break}if(b1>0&&b2<=0){ep.push(fill(w.sigEmaCrossDown,{n:last-q}));break}}
      rows.push({t:w.sigEma,v:ev,cls:ab.length===3?"up":be.length===3?"down":"",p:ep.join(" · "),lib:"ema"});
    }
    // Supertrend 10/3 and Parabolic SAR: the side of the line, the latest turn (within 30 candles) and the level.
    function since(dir){for(var i2=last;i2>last-30&&i2>0;i2--){if(dir[i2-1]==null)return null;if(dir[i2-1]!==dir[i2])return last-i2}return null}
    function pctOf(v){var t=Number(Math.abs(v-px)/px*100).toLocaleString(MarketUI.locale(),{minimumFractionDigits:2,maximumFractionDigits:2});return document.getElementById("lang").value==="tr"?"%"+t:t+"%"}
    if(d.st&&d.st[last]!=null){
      var stUp=d.stDir[last]===1,sn=since(d.stDir),stp=[sn!=null?fill(w.sigStFlip,{n:sn}):w.sigStSince,fill(w.sigStLevel,{v:fmt(d.st[last]),p:pctOf(d.st[last])})];
      rows.push({t:w.sigSt,v:stUp?w.sigStUp:w.sigStDown,cls:stUp?"up":"down",p:stp.join(" · "),lib:"st",note:w.sigStNote});
    }
    if(d.psar&&d.psar[last]!=null){
      var psUp=d.psarDir[last]===1,pn=since(d.psarDir),pp2=[];if(pn!=null)pp2.push(fill(w.sigPsarFlip,{n:pn}));pp2.push(fill(w.sigPsarLevel,{v:fmt(d.psar[last])}));
      rows.push({t:w.sigPsar,v:psUp?w.sigPsarBelow:w.sigPsarAbove,cls:psUp?"up":"down",p:pp2.join(" · "),lib:"psar",note:w.sigPsarNote});
    }
    // ATR 14 and ADX 14 (Wilder: true range, +DM/−DM, DX smoothed with alpha 1/14 from the first value).
    var atr=new Array(n),adx=new Array(n),pdi=new Array(n),mdi=new Array(n),sTr=null,sP=null,sM=null,sDx=null;
    for(var u=1;u<n;u++){
      var hh=d.high[u],ll=d.low[u],pc=d.close[u-1],tr=Math.max(hh-ll,Math.abs(hh-pc),Math.abs(ll-pc)),upm=hh-d.high[u-1],dnm=d.low[u-1]-ll;
      var pdm=upm>dnm&&upm>0?upm:0,mdm=dnm>upm&&dnm>0?dnm:0;
      if(sTr===null){sTr=tr;sP=pdm;sM=mdm}else{sTr+=(tr-sTr)/14;sP+=(pdm-sP)/14;sM+=(mdm-sM)/14}
      atr[u]=sTr;pdi[u]=sTr?100*sP/sTr:0;mdi[u]=sTr?100*sM/sTr:0;var dx=pdi[u]+mdi[u]?100*Math.abs(pdi[u]-mdi[u])/(pdi[u]+mdi[u]):0;
      sDx=sDx===null?dx:sDx+(dx-sDx)/14;adx[u]=sDx;
    }
    if(atr[last]){
      var ap=[],a0=atr[last],a14=atr[last-14];if(a14)ap.push(a0>=a14?w.sigAtrUp:w.sigAtrDown);
      var zl=method==="cz"&&report&&Array.isArray(report.zones)?report.zones.filter(function(z){return Number(z.low)>0&&Number(z.high)>0}).map(function(z){var a=Number(z.low),b=Number(z.high);return{low:Math.min(a,b),high:Math.max(a,b),type:z.type}}):[];
      if(zl.length){
        if(zl.some(function(z){return px>=z.low&&px<=z.high}))ap.push(w.sigAtrIn);
        var rz=zl.filter(function(z){return z.low>px}).sort(function(a,b){return a.low-b.low})[0],sz=zl.filter(function(z){return z.high<px}).sort(function(a,b){return b.high-a.high})[0];
        if(rz)ap.push(fill(w.sigAtrRes,{n:f1((rz.low-px)/a0)}));if(sz)ap.push(fill(w.sigAtrSup,{n:f1((px-sz.high)/a0)}));
      }
            var pctA=Number(a0/px*100).toLocaleString(MarketUI.locale(),{minimumFractionDigits:2,maximumFractionDigits:2});
      rows.push({t:w.sigAtr,v:fill(w.sigAtrVal,{v:fmt(a0),p:document.getElementById("lang").value==="tr"?"%"+pctA:pctA+"%"}),cls:"",p:ap.join(" · "),lib:"atr",note:w.sigAtrNote});
    }
    if(adx[last]!=null){
      var A=adx[last],ad=[pdi[last]>=mdi[last]?w.sigAdxPlus:w.sigAdxMinus];if(adx[last-5]!=null)ad.push(A>=adx[last-5]?w.sigAdxRising:w.sigAdxFalling);
      rows.push({t:w.sigAdx,v:(A>=40?w.sigAdxVeryStrong:A>=25?w.sigAdxStrong:A>=20?w.sigAdxMid:w.sigAdxWeak)+" · "+f1(A),cls:A>=25?(pdi[last]>=mdi[last]?"up":"down"):"",p:ad.join(" · "),lib:"adx",note:w.sigAdxNote});
    }
    // Bollinger 20/2: position against the bands (%B), widening or narrowing over 5 candles, and a squeeze when the
    // band width (upper − lower) / middle is within the narrowest 10% of the last 120 candles.
    if(d.bbUpper&&d.bbUpper[last]!=null){
      var up=d.bbUpper[last],lo=d.bbLower[last],mid=d.bbMid[last],pb=(px-lo)/(up-lo),bw=function(i){return d.bbMid[i]?(d.bbUpper[i]-d.bbLower[i])/d.bbMid[i]:null};
      var bp=[],w0=bw(last),w5=bw(last-5);if(w5!=null)bp.push(w0>=w5?w.sigBbWide:w.sigBbNarrow);
      var hist=[];for(var z=Math.max(19,last-119);z<=last;z++){var x2=bw(z);if(x2!=null)hist.push(x2)}
      if(hist.length>=60){hist.sort(function(a,b){return a-b});if(w0<=hist[Math.floor(hist.length*0.1)])bp.push(w.sigBbSqueeze)}
            rows.push({t:w.sigBb,v:px>up?w.sigBbAbove:px<lo?w.sigBbBelow:fill(w.sigBbInside,{b:Number(pb).toLocaleString(MarketUI.locale(),{minimumFractionDigits:2,maximumFractionDigits:2})}),cls:px>up||px<lo?"warn":"",p:bp.join(" · "),lib:"bb",note:w.sigBbNote});
    }
    // Ichimoku: the price against the cloud under the last candle (Senkou A/B of 26 candles before), Tenkan against
    // Kijun, the colour of the cloud being drawn ahead, and Chikou (the close) against the close 26 candles before.
    if(d.spanB&&n>80&&d.spanA[last-26]!=null&&d.spanB[last-26]!=null&&d.tenkan[last]!=null&&d.kijun[last]!=null){
      var ca=d.spanA[last-26],cb=d.spanB[last-26],ctop=Math.max(ca,cb),cbot=Math.min(ca,cb),ip=[];
      ip.push(d.tenkan[last]>=d.kijun[last]?w.sigIchiTkAbove:w.sigIchiTkBelow);
      if(d.spanA[last]!=null&&d.spanB[last]!=null)ip.push(d.spanA[last]>=d.spanB[last]?w.sigIchiCloudUp:w.sigIchiCloudDown);
      ip.push(px>=d.close[last-26]?w.sigIchiChAbove:w.sigIchiChBelow);
      rows.push({t:w.sigIchi,v:px>ctop?w.sigIchiAbove:px<cbot?w.sigIchiBelow:w.sigIchiIn,cls:px>ctop?"up":px<cbot?"down":"",p:ip.join(" · "),lib:"ichi",note:w.sigIchiNote});
    }
    // VWAP of the current period (README "Indicator summary").
    if(d.vwap&&d.vwap[last]!=null){
      var per={"1h":w.sigVwapDay,"4h":w.sigVwapWeek,"1d":w.sigVwapMonth,"1w":w.sigVwapYear}[d.tf]||"";
      rows.push({t:w.sigVwap,v:px>=d.vwap[last]?w.sigVwapAbove:w.sigVwapBelow,cls:px>=d.vwap[last]?"up":"down",p:[fill(w.sigVwapLine,{period:per,v:fmt(d.vwap[last]),p:pctOf(d.vwap[last])})].join(" · "),lib:"vwap",note:w.sigVwapNote});
    }
    // OBV over the last 20 candles: rising, falling or flat (a change under a tenth of those candles' volume),
    // and whether it moves the same way as the close.
    if(d.obv&&n>21&&d.obv[last]!=null&&d.obv[last-20]!=null){
      var od=d.obv[last]-d.obv[last-20],ov=0;for(var o2=last-19;o2<=last;o2++)ov+=Number(d.volume[o2])||0;
      var oflat=Math.abs(od)<ov*0.1,odir=oflat?0:od>0?1:-1,pdir=d.close[last]>d.close[last-20]?1:d.close[last]<d.close[last-20]?-1:0,op=[];
      if(odir&&pdir)op.push(odir===pdir?w.sigObvSame:w.sigObvApart);
      rows.push({t:w.sigObv,v:oflat?w.sigObvFlat:odir>0?w.sigObvUp:w.sigObvDown,cls:oflat?"":odir>0?"up":"down",p:op.join(" · "),lib:"obv",note:w.sigObvNote});
    }
    // Divergences
    var divs=[];
    [["rsi",d.rsi,"RSI",w.sigDivRsi,f1],["macd",d.macd,"MACD",w.sigDivMacd,fm]].forEach(function(x){
      var dv=divergence(d,x[1],x[0]);
      if(!dv){rows.push({t:x[3],v:w.sigDivNone,cls:"",p:"",lib:"div",muted:true});return}
      divs.push(dv);
      rows.push({t:x[3],v:dv.type==="bull"?w.sigDivBull:w.sigDivBear,cls:dv.type==="bull"?"up":"down",div:true,
        p:fill(dv.type==="bull"?w.sigDivBullText:w.sigDivBearText,{p1:fmt(dv.p1),p2:fmt(dv.p2),ind:x[2],v1:x[4](dv.v1),v2:x[4](dv.v2)})+" "+fill(w.sigDivAgo,{n:dv.ago})+".",lib:"div"});
    });
    if(liveChart.setDivergences)liveChart.setDivergences(divs,sigDraw);
    document.getElementById("sig-sub").textContent=fill(w.sigSub,{tf:entry?MarketUI.timeframeOf(entry).toUpperCase():""});
    list.textContent="";
    mtfLoad();list.appendChild(mtfTable(w));
    rows.forEach(function(x,i){
      var el=document.createElement("div");el.className="sig-row"+(x.div?" div":"");
      var b=document.createElement("b"),a=document.createElement(x.lib?"a":"span");if(x.lib)a.href=sigLib(x.lib);a.textContent=x.t;b.appendChild(a);
      var v=document.createElement("span");v.className="sig-v "+x.cls;v.textContent=x.v;if(x.muted)v.style.color="var(--muted)";
      // The fixed explanation of an indicator sits behind an ⓘ by its name (README "Info tips"); the line under it keeps only what the candles say now.
      if(x.note){b.id="sig-t-"+i;var nt=document.createElement("span");nt.setAttribute("data-tip","#"+b.id);nt.textContent=x.note;el.appendChild(nt)}
      el.appendChild(b);el.appendChild(v);if(x.p){var pp=document.createElement("p");pp.textContent=x.p.charAt(0).toLocaleUpperCase(MarketUI.locale())+x.p.slice(1);el.appendChild(pp)}
      list.appendChild(el);
    });
    if(window.InfoTip)InfoTip.scan(list);
    block.hidden=false;sigLoaded(block);
  }
  setInterval(function(){if(!document.hidden)renderSignals(false)},5000);
  // The indicator card fills only once the chart is built, so it used to appear late between the other cards and push
  // the ones under it down. When it was shown on the last visit it now holds its place from the start, at the height it
  // had then (per page width, localStorage "mlm-sig-h-v1"), until it is filled; a folded card is just its title band.
  var SIG_H="mlm-sig-h-v1";
  // The page width stands in for the column width (the column is not laid out yet while the page is loading).
  function sigWidth(){return Math.round(document.documentElement.clientWidth/40)}
  function sigLoaded(blk){
    if(blk.classList.contains("sig-loading")){blk.classList.remove("sig-loading");blk.style.minHeight=""}
    // A folded card keeps the height saved while it was open (0 when there is none): it was shown, at its title band.
    requestAnimationFrame(function(){if(blk.hidden||!blk.offsetHeight)return;var w=sigWidth(),old=sigSaved(),h=blk.classList.contains("so-collapsed")?(old&&old.w===w?old.h:0):blk.offsetHeight;
      try{localStorage.setItem(SIG_H,JSON.stringify({w:w,h:h}))}catch(e){}});
  }
  function sigSaved(){try{return JSON.parse(localStorage.getItem(SIG_H)||"null")}catch(e){return null}}
  function sigGone(blk){blk.classList.remove("sig-loading");blk.style.minHeight="";blk.hidden=true}
  (function(){
    var blk=document.getElementById("sig-block"),saved=sigSaved();if(!blk||!blk.hidden)return;
    if(!saved||saved.w!==sigWidth())return;
    blk.hidden=false;blk.classList.add("sig-loading");if(saved.h>0)blk.style.minHeight=Math.min(saved.h,3000)+"px";
    setTimeout(function(){if(blk.classList.contains("sig-loading"))sigGone(blk)},20000);
  })();
