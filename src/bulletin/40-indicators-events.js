  // Indicators (Price Action charts): Bollinger 20/2 in the price pane, RSI 14 and MACD 12/26/9 in panes
  // under the volume. The choice is remembered; first visit: RSI and MACD on wide screens, Bollinger off.
  var IND_KEY="mlm-indicators-v1",indWrap=document.getElementById("ind-wrap"),indBtn=document.getElementById("ind-btn"),indMenu=document.getElementById("ind-menu");
  var indPrefs=(function(){var wide=!window.matchMedia||matchMedia("(min-width:701px)").matches,def={ema:true,bb:false,rsi:wide,macd:wide,ev:true,sess:true};try{var v=JSON.parse(localStorage.getItem(IND_KEY)||"null");if(v&&typeof v==="object")return{ema:v.ema!==false,bb:!!v.bb,rsi:!!v.rsi,macd:!!v.macd,st:!!v.st,psar:!!v.psar,srsi:!!v.srsi,obv:!!v.obv,cvd:!!v.cvd,oi:!!v.oi,fund:!!v.fund,lsr:!!v.lsr,basis:!!v.basis,liq:!!v.liq,fp:!!v.fp,tpo:!!v.tpo,ichi:!!v.ichi,vwap:!!v.vwap,ev:v.ev!==false,sess:v.sess!==false}}catch(e){}return def})();
  var IND_PRO=["cvd","oi","fund","lsr","basis","liq","fp","tpo"];
  function effIndPrefs(){if(isMember())return indPrefs;var o={};Object.keys(indPrefs).forEach(function(k){o[k]=IND_PRO.indexOf(k)>-1?false:indPrefs[k]});return o}
  function applyIndicators(){
    var on=!!liveChart&&!!liveChart.setIndicators;indWrap.hidden=!on;if(!on&&indMenu)closeIndMenu();
    // US market session bands (tokenized stocks only): their own switch, kept for guests too.
    document.getElementById("ind-sess").hidden=!MarketUI.isTokenized(asset);if(liveChart&&liveChart.setSessions)liveChart.setSessions(indPrefs.sess!==false);

    // Members-only indicators (17 Dec 2026): derivatives and order-flow panes. Others see them locked; their saved
    // choice is kept for when they become members.
    var mem=isMember(),eff=effIndPrefs();
    indMenu.querySelectorAll("input[data-ind]").forEach(function(box){var pro=IND_PRO.indexOf(box.dataset.ind)>-1&&!mem;box.checked=!!eff[box.dataset.ind];box.disabled=pro;box.parentNode.classList.toggle("ind-locked",pro);box.parentNode.title=pro?words().membersOnly:""});
    var note=document.getElementById("ind-pro-note"),st=viewerStatus();note.hidden=mem;
    if(!mem){note.firstChild.textContent="🔒 "+words().indProNote;var a=note.querySelector("a");a.textContent=st==="guest"?words().ctaSignIn:words().ctaFinish;a.href=st==="guest"?"/api/auth/google/start?return="+encodeURIComponent(location.pathname+location.search):"/account"}
    var fibItem=document.getElementById("ind-fib");fibItem.hidden=method!=="pa";fibItem.querySelector("input").checked=fibOn;
    if(liveChart&&liveChart.setIndicators)liveChart.setIndicators(eff);
    applyCompare();
    applyEvents();
    if(report&&report.locked)setTimeout(placeLockBand,60);
  }
  // Economic events on the chart (README "Economic events on the chart"): the site's event list in the page
  // language, as markers under the candles; the "Economic events" box turns them off.
  var chartEvents={},evLoading={};
  function applyEvents(){
    if(!liveChart||!liveChart.setEvents)return;
    var lang=document.getElementById("lang").value==="tr"?"tr":"en";
    if(!indPrefs.ev){liveChart.setEvents([]);return}
    if(chartEvents[lang]){liveChart.setEvents(chartEvents[lang]);return}
    if(evLoading[lang])return;evLoading[lang]=true;
    fetch("/api/events?lang="+lang,{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(d){
      chartEvents[lang]=((d&&d.events)||[]).map(function(e){var t=Date.parse(e.startAt);return isFinite(t)?{time:t/1000,title:(e.title&&(e.title[lang]||e.title.en))||"",country:e.country||"",impact:e.impact||"MEDIUM",dateOnly:e.datePrecision==="DAY"}:null}).filter(Boolean);
    }).catch(function(){chartEvents[lang]=[]}).then(function(){evLoading[lang]=false;applyEvents()});
  }
  document.getElementById("lang").addEventListener("change",function(){setTimeout(applyEvents,0)});
  function closeIndMenu(){indMenu.hidden=true;indBtn.setAttribute("aria-expanded","false")}
