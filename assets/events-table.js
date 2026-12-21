/* Weekly events table (README "Site section modules"): the week's events from /api/events (R2 file site-events/events.json,
   one list per language: the Turkish one can include Turkey-only events), grouped by day; Monday–Sunday, UTC. Today and
   the days ahead come first, the week's earlier days follow under their own heading, dimmed.
   - MLMEventsTable.create(root, { onRange(text), onDemo(on) }) → { setWeek(n), render(), destroy() }: the table in
     root; week 0 is this week, 1 the next. MLMEventsTable.words are the weekly events page's words too.
   - MLMWidgets.events.mount(el) (personal board): the week, a this/next week switch and the table; { update, destroy }.
   Uses EventLinks (library links) and DemoData (sample data) where the page has them. Needs MarketUI. */
(function(){
  "use strict";
  var W={
  en:{title:"Weekly events",heading:"Weekly events",utc:"times in UTC",demo:"Sample data",thisWeek:"This week",nextWeek:"Next week",colTime:"Time",colEvent:"Event",colLib:"Library",colCountry:"Country",earlier:"Earlier this week",allDay:"During the day",loading:"Loading events…",failed:"Events could not be loaded.",none:"No events are listed for this week.",note:"Dates and times can be changed by the official sources; check the source before relying on them.",VERY_HIGH:"Very high",HIGH:"High",MEDIUM:"Medium"},
  tr:{title:"Haftalık olaylar",heading:"Haftalık olaylar",utc:"saatler UTC",demo:"Örnek veriler",thisWeek:"Bu hafta",nextWeek:"Gelecek hafta",colTime:"Saat",colEvent:"Olay",colLib:"Kütüphane",colCountry:"Ülke",earlier:"Bu haftanın geçmiş günleri",allDay:"Gün içinde",loading:"Olaylar yükleniyor…",failed:"Olaylar yüklenemedi.",none:"Bu hafta için listelenmiş olay yok.",note:"Tarih ve saatler resmî kaynaklarca değiştirilebilir; kullanmadan önce kaynağı kontrol edin.",VERY_HIGH:"Çok yüksek",HIGH:"Yüksek",MEDIUM:"Orta"}
  };
  var DAY=86400000;
  var CSS=".evt-wrap{position:relative;overflow-x:auto;border-radius:16px;background:var(--panel)}"+
    ".evt{width:100%;min-width:760px;border-collapse:separate;border-spacing:0;font-size:14px}"+
    ".evt th{padding:14px;border-bottom:1px solid var(--line);color:var(--muted);font-size:12px;font-weight:500;text-align:left;white-space:nowrap}"+
    ".evt td{padding:12px 14px;border-bottom:1px solid var(--line);white-space:nowrap}.evt tbody tr:last-child td{border-bottom:0}"+
    ".evt td.title{width:100%;white-space:normal;font-weight:600}.evt td.ev-l{white-space:nowrap}.evt td.ev-l .event-lib{margin-left:0}"+
    ".evt td.title a{color:inherit;text-decoration:none}.evt td.title a:hover{color:var(--accent)}"+
    ".evt .is-past td{color:var(--muted)}.evt .is-past td.title{font-weight:400}"+
    ".evt .past-head td{padding:16px 14px 8px;border-bottom:1px solid var(--line);color:var(--muted);font-size:12px;font-weight:600}"+
    ".evt .day-row td{padding:10px 14px;background:var(--raise);color:var(--fg);font-size:12px;font-weight:600}"+
    ".evt .status-row td{padding:34px 14px;color:var(--muted);text-align:center;white-space:normal}"+
    ".evt tbody tr:not(.day-row):not(.past-head):not(.status-row):hover td{background:var(--raise)}.evt tbody td:last-child{color:var(--muted);font-size:12px;font-weight:600}"+
    ".evt .num{font-family:\"JetBrains Mono\",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}"+
    ".evt .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}"+
    ".evt-in .evt-wrap{background:none;border-radius:0}.evt-in .evt{min-width:0;font-size:12.5px}.evt-in .evt td{padding:7px 8px}.evt-in .evt th{padding:8px}"+
    ".evt-in .evt .day-row td{padding:6px 8px}.evt-in .evt .status-row td{padding:20px 8px}.evt-in .evt .ev-l,.evt-in .evt th:nth-child(3){display:none}"+
    ".evt-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:0 0 8px;color:var(--muted);font-size:12px}"+
    ".evt-sw{display:inline-flex;padding:2px;border:1px solid var(--line);border-radius:8px}.evt-sw button{min-height:26px;padding:0 10px;border:0;border-radius:6px;background:none;color:var(--muted);font:600 12px Inter,system-ui,sans-serif;cursor:pointer}"+
    ".evt-sw button[aria-pressed=true]{background:var(--raise);color:var(--fg)}";
  function lang(){return MarketUI.lang()==="tr"?"tr":"en"}
  function words(){return W[lang()]}
  // One request per language and page; a failed answer falls back to the sample data where the page has it.
  var lists={};
  function useDemo(){return window.DemoData&&DemoData.enabled?{events:DemoData.events().events,demo:true}:null}
  function list(l){
    return lists[l]||(lists[l]=fetch("/api/events?lang="+encodeURIComponent(l),{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(data){
      if(data&&Array.isArray(data.events)&&data.events.length)return{events:data.events};
      return useDemo()||(data&&!data.error?{events:[]}:{failed:true});
    }).catch(function(){return useDemo()||{failed:true}}).then(function(r){if(r.failed)delete lists[l];return r}));
  }
  function create(root,opts){
    opts=opts||{};
    var wrap=document.createElement("div"),table=document.createElement("table"),thead=document.createElement("thead"),body=document.createElement("tbody"),week=0,got=null,gotLang=null,dead=false,asking=null;
    wrap.className="evt-wrap";table.className="evt";table.appendChild(thead);table.appendChild(body);wrap.appendChild(table);root.appendChild(wrap);
    function weekStart(){var n=new Date();return Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate())-((n.getUTCDay()+6)%7)*DAY+week*7*DAY}
    function message(key){body.innerHTML='<tr class="status-row"><td colspan="4"></td></tr>';body.firstChild.firstChild.textContent=words()[key]}
    function head(){var w=words();thead.innerHTML='<tr><th></th><th></th><th><span class="sr-only"></span></th><th></th></tr>';var c=thead.firstChild.children;c[0].textContent=w.colTime;c[1].textContent=w.colEvent;c[2].firstChild.textContent=w.colLib;c[3].textContent=w.colCountry}
    // An answer for a language no longer shown is ignored.
    function fetchList(){var l=lang();if(asking===l)return;asking=l;list(l).then(function(r){if(dead||l!==lang())return;got=r;gotLang=l;asking=null;render()})}
    function render(){
      if(dead)return;
      var w=words(),l=lang(),loc=MarketUI.locale(),start=weekStart(),end=start+7*DAY,now=Date.now();head();
      if(opts.onRange)opts.onRange(new Date(start).toLocaleDateString(loc,{day:"numeric",month:"short",timeZone:"UTC"})+" – "+new Date(end-DAY).toLocaleDateString(loc,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}));
      if(!got||gotLang!==l){fetchList();message("loading");return}
      if(got.failed){message("failed");return}
      if(opts.onDemo)opts.onDemo(!!got.demo);
      var items=got.events.filter(function(e){var t=Date.parse(e.startAt);return t>=start&&t<end});
      if(!items.length){message("none");return}
      var today=new Date(now).toISOString().slice(0,10),dayOf=function(e){return new Date(Date.parse(e.startAt)).toISOString().slice(0,10)};
      var upcoming=items.filter(function(e){return dayOf(e)>=today}),earlier=items.filter(function(e){return dayOf(e)<today});
      body.textContent="";var lastDay=null;
      function row(e){
        var t=Date.parse(e.startAt),day=dayOf(e);
        if(day!==lastDay){lastDay=day;var h=document.createElement("tr");h.className="day-row";h.innerHTML='<td colspan="4"></td>';h.firstChild.textContent=new Date(t).toLocaleDateString(loc,{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"});body.appendChild(h)}
        // Past events are dimmed; a date-only event counts as past once its day is over.
        var tr=document.createElement("tr");if((e.datePrecision==="DAY"?t+DAY:t)<=now)tr.className="is-past";
        tr.innerHTML='<td class="num"></td><td class="title"></td><td class="ev-l"></td><td></td>';
        var c=tr.children,title=(e.title&&(e.title[l]||e.title.en))||"";
        c[0].textContent=e.datePrecision==="DAY"?w.allDay:new Date(t).toISOString().slice(11,16);
        if(e.sourceUrl){var a=document.createElement("a");a.href=e.sourceUrl;a.target="_blank";a.rel="noopener";a.textContent=title;c[1].appendChild(a)}else c[1].textContent=title;
        if(window.EventLinks)EventLinks.decorate(c[2],e,l);
        c[3].textContent=e.country||"";
        body.appendChild(tr);
      }
      upcoming.forEach(row);
      if(earlier.length){var p=document.createElement("tr");p.className="past-head";p.innerHTML='<td colspan="4"></td>';p.firstChild.textContent=w.earlier;body.appendChild(p);lastDay=null;earlier.forEach(row)}
    }
    var obs=new MutationObserver(render);obs.observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
    render();
    // Links from events to library pages arrive separately; draw again once they are known.
    if(window.EventLinks)EventLinks.load().then(render);
    return{setWeek:function(n){week=n;render()},render:render,destroy:function(){dead=true;obs.disconnect();wrap.remove()}};
  }
  var style=document.createElement("style");style.textContent=CSS;document.head.appendChild(style);
  window.MLMEventsTable={words:W,create:create};
  window.MLMWidgets=window.MLMWidgets||{};
  window.MLMWidgets.events={
    mount:function(el){
      var head=document.createElement("div"),range=document.createElement("span"),sw=document.createElement("span"),box=document.createElement("div"),week=0;
      head.className="evt-head";sw.className="evt-sw";sw.setAttribute("role","group");head.appendChild(range);head.appendChild(sw);el.appendChild(head);el.appendChild(box);el.classList.add("evt-in");
      var t=create(box,{onRange:function(r){range.textContent=r+" · "+words().utc}});
      function buttons(){sw.textContent="";[["thisWeek",0],["nextWeek",1]].forEach(function(x){var b=document.createElement("button");b.type="button";b.textContent=words()[x[0]];b.setAttribute("aria-pressed",String(week===x[1]));
        b.addEventListener("click",function(){week=x[1];buttons();t.setWeek(week)});sw.appendChild(b)})}
      buttons();var obs=new MutationObserver(buttons);obs.observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
      return{update:function(){t.render()},destroy:function(){obs.disconnect();t.destroy();head.remove();box.remove();el.classList.remove("evt-in")}};
    }
  };
})();
