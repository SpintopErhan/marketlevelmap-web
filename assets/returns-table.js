/* Monthly returns table (README "Monthly returns"): daily candles from the public candle data
   (data.marketlevelmap.com/candles/<SYMBOL>/1d/<year>.json and latest.json), grouped by UTC month; macro and
   commodities from /api/monthly (Yahoo Finance, monthly closes).
   - MLMReturnsTable.create(root, { onMeta(text), onReady(ok) }) → { load(sym), render(), state(), svg(), destroy() }:
     the status line and the table in root; svg() is the 1600×900 image (dark look, page language).
   - MLMReturnsTable.words (the returns page's words too), .MACRO, .label(sym), .index() → Promise of the crypto symbols.
   - MLMWidgets.returns.mount(el, { asset }) (personal board); returns { update(cfg), destroy }.
   Past returns describe what happened. Needs MarketUI. */
(function(){
  "use strict";
  var W={
  en:{gCrypto:"Crypto",gMacro:"Macro and commodities",m_spx:"S&P 500",m_ndx:"Nasdaq 100",m_gold:"Gold (COMEX futures)",m_silver:"Silver (COMEX futures)",m_dxy:"US dollar index (DXY)",title:"Monthly returns",heading:"Monthly returns",sub:"Every month's change from its first open to its last close, year by year.",subM:"Every month's change from the previous month's close to its close, year by year (Yahoo Finance).",asset:"Asset",download:"Download image",loading:"Loading the monthly returns…",failed:"The monthly returns could not be loaded. Please try again later.",year:"Year",total:"Year",avg:"Average",median:"Median",positive:"Positive",months:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],imgTitle:"{asset} · monthly returns",imgSub:"First open to last close of each month (UTC), {from}–{to}",imgSubM:"Previous month's close to the month's close, {from}–{to} · Yahoo Finance",imgFoot:"marketlevelmap.com · Charts, not signals",running:"still running",note:"Monthly return: the month's first daily open to its last daily close (UTC). Year: the year's first open to its last close. The current month and year are still running (dashed). A first month whose data starts after the 1st is left out. Average, median and positive months use the completed months only. Macro and commodities (Yahoo Finance): the previous month's close to the month's close; S&P 500 and Nasdaq 100 are the cash indices, gold and silver the COMEX futures (free sources have no long spot history; the monthly change is close to spot's). The last 10 years are shown. Past returns describe what happened; they say nothing about what comes next."},
  tr:{gCrypto:"Kripto",gMacro:"Makro ve emtia",m_spx:"S&P 500",m_ndx:"Nasdaq 100",m_gold:"Altın (COMEX vadeli)",m_silver:"Gümüş (COMEX vadeli)",m_dxy:"Dolar endeksi (DXY)",title:"Aylık getiriler",heading:"Aylık getiriler",sub:"Her ayın ilk açılışından son kapanışına değişim, yıl yıl.",subM:"Her ayın bir önceki ayın kapanışından kendi kapanışına değişimi, yıl yıl (Yahoo Finance).",asset:"Varlık",download:"Görseli indir",loading:"Aylık getiriler yükleniyor…",failed:"Aylık getiriler yüklenemedi. Lütfen daha sonra tekrar deneyin.",year:"Yıl",total:"Yıl",avg:"Ortalama",median:"Medyan",positive:"Pozitif",months:["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"],imgTitle:"{asset} · aylık getiriler",imgSub:"Her ayın ilk açılışından son kapanışına (UTC), {from}–{to}",imgSubM:"Önceki ayın kapanışından ayın kapanışına, {from}–{to} · Yahoo Finance",imgFoot:"marketlevelmap.com · Sinyal değil, harita",running:"sürüyor",note:"Aylık getiri: ayın ilk günlük açılışından son günlük kapanışına değişim (UTC). Yıl: yılın ilk açılışından son kapanışına. İçinde bulunulan ay ve yıl henüz sürüyor (kesikli çerçeve). Verisi ayın 1'inden sonra başlayan ilk ay gösterilmez. Ortalama, medyan ve pozitif ay sayısı yalnızca tamamlanmış ayları kullanır. Makro ve emtia (Yahoo Finance): bir önceki ayın kapanışından ayın kapanışına; S&P 500 ve Nasdaq 100 nakit endekslerdir, altın ve gümüş COMEX vadelileridir (ücretsiz kaynaklarda uzun spot geçmişi yok; aylık değişim spota çok yakındır). Son 10 yıl gösterilir. Geçmiş getiriler olanı tarif eder; bundan sonrası hakkında bir şey söylemez."}
  };
  var DATA="https://data.marketlevelmap.com/candles/",YEARS=10,MACRO=["spx","ndx","gold","silver","dxy"],esc=MarketUI.escape;
  var CSS=".rt-status{padding:40px 0;color:var(--muted);text-align:center}.rt-status[hidden]{display:none}"+
    ".rt-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:var(--panel)}.rt-wrap[hidden]{display:none}"+
    ".rt{width:100%;min-width:880px;border-collapse:separate;border-spacing:3px;font-variant-numeric:tabular-nums;font-size:13px}"+
    ".rt th{padding:8px 6px;color:var(--muted);font-size:12px;font-weight:600;text-align:center}"+
    ".rt th.y,.rt td.y{text-align:left;padding-left:12px;color:var(--fg);font-weight:700;white-space:nowrap}"+
    ".rt td{padding:8px 4px;border-radius:6px;text-align:center;font-weight:600;white-space:nowrap}.rt td.na{color:var(--muted);font-weight:400}"+
    ".rt td.now{outline:1px dashed var(--muted);outline-offset:-2px}.rt td.tot{font-weight:700}"+
    ".rt tr.stat td{background:none;color:var(--muted);font-weight:600}.rt tr.stat td.y{color:var(--muted)}.rt tr.stat:first-of-type td{border-top:1px solid var(--line)}"+
    ".rt .up,.rt tr.stat td.up{color:var(--up)}.rt .down,.rt tr.stat td.down{color:var(--down)}@media(max-width:640px){.rt{font-size:12px}}"+
    ".rt-in .rt-wrap{border:0;background:none}.rt-in .rt{min-width:640px;font-size:11.5px;border-spacing:2px}.rt-in .rt td{padding:5px 3px}.rt-in .rt th{padding:5px 3px;font-size:11px}.rt-in .rt-status{padding:20px 0}";
  function words(){return W[MarketUI.lang()==="tr"?"tr":"en"]}
  function sign(v){return v>0?"+":v<0?"−":""}
  function pct(v,d){if(v==null)return"–";var n=Math.abs(v).toLocaleString(MarketUI.locale(),{minimumFractionDigits:d==null?1:d,maximumFractionDigits:d==null?1:d});return MarketUI.lang()==="tr"?sign(v)+"%"+n:sign(v)+n+"%"}
  function isMacro(sym){return MACRO.indexOf(sym)>-1}
  // Colour: darkest at ±30 % for a month and ±150 % for a year for crypto, ±8 % and ±30 % for macro and commodities.
  function capsOf(sym){return isMacro(sym)?[8,30]:[30,150]}
  function fill(v,cap){if(v==null)return"";var a=(0.12+0.6*Math.min(Math.abs(v)/cap,1)).toFixed(2);return"color-mix(in srgb,var("+(v>=0?"--up":"--down")+") "+Math.round(a*100)+"%,transparent)"}
  function getJson(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})}
  function label(sym){var w=words();return isMacro(sym)?w["m_"+sym]:MarketUI.baseOf(sym)}
  var idx=null;
  function index(){return idx||(idx=getJson(DATA+"index.json").then(function(i){return{raw:i,syms:Object.keys(i.pairs||{}).filter(function(s){return i.pairs[s]["1d"]&&!MarketUI.isTokenized(s)}).sort(MarketUI.byPopularity)}}).catch(function(e){idx=null;throw e}))}
  // Months → { "YYYY-MM": { open, close, partial } }: from daily candles (first open to last close; a first month whose
  // data starts after the 1st is partial) or from monthly closes (previous month's close to this month's close).
  function fromDaily(rows){var m={},first=null;rows.forEach(function(r){var d=new Date(r[0]*1000),k=d.toISOString().slice(0,7);
    if(!m[k]){m[k]={open:r[1],close:r[4],partial:first===null&&d.getUTCDate()>1};if(first===null)first=k}else m[k].close=r[4]});return m}
  function fromMonthly(list){var m={};list.forEach(function(r,i){if(i>0)m[r.m]={open:list[i-1].close,close:r.close,partial:false}});return m}
  function build(months){
    var now=new Date(),curM=now.toISOString().slice(0,7),curY=curM.slice(0,4),keys=Object.keys(months).sort();
    var ys={};keys.forEach(function(k){(ys[k.slice(0,4)]=ys[k.slice(0,4)]||[]).push(k)});
    var out={years:[],cur:curM};
    Object.keys(ys).sort().reverse().slice(0,YEARS).forEach(function(y){
      var cells=[];for(var i=0;i<12;i++){var k=y+"-"+String(i+1).padStart(2,"0"),m=months[k];cells.push(m&&!m.partial?{v:(m.close/m.open-1)*100,running:k===curM}:null)}
      var jan=months[y+"-01"],lastK=ys[y][ys[y].length-1];
      out.years.push({y:y,cells:cells,total:jan&&!jan.partial?{v:(months[lastK].close/jan.open-1)*100,running:y===curY}:null});
    });
    var shown=[];out.years.forEach(function(r){r.cells.forEach(function(c,i){if(c&&!c.running)shown.push(r.y+"-"+String(i+1).padStart(2,"0"))})});shown.sort();
    out.from=shown[0]||null;out.to=shown[shown.length-1]||null;
    out.stats=[];for(var i=0;i<12;i++){var vals=out.years.map(function(r){return r.cells[i]}).filter(function(c){return c&&!c.running}).map(function(c){return c.v});
      var s=vals.slice().sort(function(a,b){return a-b}),n=s.length;
      out.stats.push({avg:n?vals.reduce(function(a,b){return a+b},0)/n:null,med:n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):null,pos:vals.filter(function(v){return v>0}).length,n:n})}
    return out;
  }
  function tableHtml(state){
    var w=words(),t=state.table,caps=capsOf(state.sym),h='<thead><tr><th class="y">'+w.year+"</th>"+w.months.map(function(m){return"<th>"+m+"</th>"}).join("")+"<th>"+w.total+"</th></tr></thead><tbody>";
    t.years.forEach(function(r){h+='<tr><td class="y">'+r.y+"</td>"+r.cells.map(function(c){return c?'<td class="'+(c.running?"now":"")+'" style="background:'+fill(c.v,caps[0])+'"'+(c.running?' title="'+esc(w.running)+'"':"")+">"+pct(c.v)+"</td>":'<td class="na">–</td>'}).join("")+
      (r.total?'<td class="tot'+(r.total.running?" now":"")+'" style="background:'+fill(r.total.v,caps[1])+'">'+pct(r.total.v,0)+"</td>":'<td class="na">–</td>')+"</tr>"});
    h+='<tr class="stat"><td class="y">'+w.avg+"</td>"+t.stats.map(function(s){return'<td class="'+(s.avg==null?"":s.avg>=0?"up":"down")+'">'+pct(s.avg)+"</td>"}).join("")+"<td></td></tr>";
    h+='<tr class="stat"><td class="y">'+w.median+"</td>"+t.stats.map(function(s){return'<td class="'+(s.med==null?"":s.med>=0?"up":"down")+'">'+pct(s.med)+"</td>"}).join("")+"<td></td></tr>";
    h+='<tr class="stat"><td class="y">'+w.positive+"</td>"+t.stats.map(function(s){return"<td>"+(s.n?s.pos+"/"+s.n:"–")+"</td>"}).join("")+"<td></td></tr></tbody>";
    return h;
  }
  // ---- 1600×900 image for X (dark look, page language) ----
  var logoUri=null;
  function loadLogo(){if(logoUri)return Promise.resolve(logoUri);return fetch("/assets/MarketLevelMap-mark-reverse.svg?v=5e538dfe").then(function(r){return r.text()}).then(function(t){logoUri="data:image/svg+xml;base64,"+btoa(unescape(encodeURIComponent(t)));return logoUri})}
  function tx(x,y,s,size,fill,weight,anchor){return'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'"'+(weight?' font-weight="'+weight+'"':"")+(anchor?' text-anchor="'+anchor+'"':"")+">"+esc(s)+"</text>"}
  function buildSvg(state,logo){
    var w=words(),t=state.table,caps=capsOf(state.sym),C={bg:"#1a1814",fg:"#ece6da",muted:"#a39a8b",panel:"#23201b"},rows=t.years.slice(0,YEARS),o=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900" font-family="Inter,Segoe UI,Arial,sans-serif">','<rect width="1600" height="900" fill="'+C.bg+'"/>'];
    var mn=function(k){if(!k)return"";var d=new Date(k+"-01T00:00:00Z");return d.toLocaleDateString(MarketUI.locale(),{month:"short",year:"numeric",timeZone:"UTC"})};
    o.push(tx(64,94,w.imgTitle.replace("{asset}",label(state.sym)),42,C.fg,700));
    o.push(tx(64,128,(isMacro(state.sym)?w.imgSubM:w.imgSub).replace("{from}",mn(t.from)).replace("{to}",mn(t.to)),19,C.muted));
    var x0=64,y0=168,cw=(1536-x0-110)/13,rh=Math.min(46,(780-y0-3*40)/(rows.length+1));
    o.push(tx(x0,y0+rh*0.65,w.year,16,C.muted,600));
    w.months.forEach(function(m,i){o.push(tx(x0+110+cw*i+cw/2,y0+rh*0.65,m,16,C.muted,600,"middle"))});o.push(tx(x0+110+cw*12+cw/2,y0+rh*0.65,w.total,16,C.muted,600,"middle"));
    var col=function(v,cap){if(v==null)return{f:C.panel,o:1};return{f:v>=0?"#6fb08a":"#e0786a",o:(0.12+0.6*Math.min(Math.abs(v)/cap,1)).toFixed(2)}};
    rows.forEach(function(r,j){var y=y0+rh*(j+1);o.push(tx(x0,y+rh*0.65,r.y,18,C.fg,700));
      r.cells.concat([r.total]).forEach(function(c,i){var cc=col(c&&c.v,caps[i===12?1:0]),x=x0+110+cw*i;
        o.push('<rect x="'+(x+2)+'" y="'+(y+2)+'" width="'+(cw-4)+'" height="'+(rh-4)+'" rx="6" fill="'+cc.f+'" fill-opacity="'+cc.o+'"'+(c&&c.running?' stroke="'+C.muted+'" stroke-dasharray="4 3"':"")+"/>");
        o.push(tx(x+cw/2,y+rh*0.64,c?pct(c.v,i===12?0:1):"–",16,c?C.fg:C.muted,600,"middle"))})});
    var ys=y0+rh*(rows.length+1)+14;
    [[w.avg,"avg"],[w.median,"med"]].forEach(function(s,k){var y=ys+k*34;o.push(tx(x0,y+22,s[0],16,C.muted,600));
      t.stats.forEach(function(st,i){var v=st[s[1]];o.push(tx(x0+110+cw*i+cw/2,y+22,pct(v),15,v==null?C.muted:v>=0?"#6fb08a":"#e0786a",600,"middle"))})});
    o.push('<image href="'+logo+'" x="64" y="818" height="44" width="300" preserveAspectRatio="xMinYMid meet"/>');
    o.push(tx(1536,846,w.imgFoot,17,C.muted,null,"end"));o.push("</svg>");return o.join("");
  }
  function create(root,opts){
    opts=opts||{};
    var status=document.createElement("div"),wrap=document.createElement("div"),table=document.createElement("table"),state=null,want=null,dead=false;
    status.className="rt-status";wrap.className="rt-wrap";wrap.hidden=true;table.className="rt";wrap.appendChild(table);root.appendChild(status);root.appendChild(wrap);
    status.textContent=words().loading;
    function ready(ok){if(opts.onReady)opts.onReady(ok)}
    function render(){
      if(dead)return;if(!state){status.textContent=status.dataset.failed?words().failed:words().loading;return}
      if(opts.onMeta)opts.onMeta(isMacro(state.sym)?words().subM:words().sub);
      table.innerHTML=tableHtml(state);
    }
    function failed(sym){if(dead||sym!==want)return;status.dataset.failed="1";status.textContent=words().failed}
    function done(sym,months){if(dead||sym!==want)return;var t=build(months);if(!t.years.length)throw new Error("empty");state={sym:sym,table:t};render();status.hidden=true;wrap.hidden=false;ready(true)}
    function load(sym){
      want=sym;state=null;delete status.dataset.failed;status.hidden=false;status.textContent=words().loading;wrap.hidden=true;ready(false);
      if(isMacro(sym)){
        getJson("/api/monthly?symbol="+sym+"&v=3").then(function(d){if(!d||!d.rows||d.rows.length<13)throw new Error("few");done(sym,fromMonthly(d.rows))}).catch(function(){failed(sym)});
        return;
      }
      index().then(function(i){
        var entry=i.raw.pairs&&i.raw.pairs[sym]&&i.raw.pairs[sym]["1d"],names=((entry&&entry.archives)||[]).slice(-(YEARS+1)).concat(["latest"]);
        return Promise.all(names.map(function(n){return getJson(DATA+encodeURIComponent(sym)+"/1d/"+encodeURIComponent(n)+".json").catch(function(){return{candles:[]}})}));
      }).then(function(files){
        var by={};files.forEach(function(f){(f.candles||[]).forEach(function(r){by[r[0]]=r})});
        var rows=Object.keys(by).map(Number).sort(function(a,b){return a-b}).map(function(k){return by[k]});
        if(rows.length<40)throw new Error("few");
        done(sym,fromDaily(rows));
      }).catch(function(){failed(sym)});
    }
    var obs=new MutationObserver(render);obs.observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
    return{load:load,render:render,state:function(){return state},
      svg:function(){return state?loadLogo().then(function(l){return buildSvg(state,l)}):Promise.reject(new Error("none"))},
      destroy:function(){dead=true;obs.disconnect();status.remove();wrap.remove()}};
  }
  var style=document.createElement("style");style.textContent=CSS;document.head.appendChild(style);
  window.MLMReturnsTable={words:W,MACRO:MACRO,label:label,index:index,create:create};
  window.MLMWidgets=window.MLMWidgets||{};
  window.MLMWidgets.returns={
    mount:function(el,cfg){
      var asset=(cfg&&cfg.asset)||"BTCUSDT",t=create(el,{});el.classList.add("rt-in");t.load(asset);
      return{update:function(c){var a=(c&&c.asset)||"BTCUSDT";if(a!==asset){asset=a;t.load(a)}else t.render()},destroy:function(){t.destroy();el.classList.remove("rt-in")}};
    }
  };
})();
