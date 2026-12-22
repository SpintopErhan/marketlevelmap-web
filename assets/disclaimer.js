/* Information and risk notice shared by every page.
   Shown once on the first visit (any page) and from the footer link. Follows the page language (html[lang]). */
(function(){
  var STORAGE_KEY="mlm-disclaimer-v3";  // v3 (21 Dec 2026): the rewritten notice is shown once more
  var copy={
    en:{
      eyebrow:"Important notice",
      title:"Information and Risk Notice",
      body:[
        "Everything on MarketLevelMap (charts, zones, levels, analyses, indicators, the live flow, personal boards, alarms and the library) is for general information only. It is not investment advice or a recommendation to buy, sell or hold any asset.",
        "The zones, levels, scenarios and other outputs come from software that applies fixed rules to past data. They carry no certainty and no guarantee of returns; past moves and past analyses do not indicate future results. Analyses reflect the assessment time stated on them and are not updated as the price moves.",
        "Prices and market data come from third parties (exchanges and data providers) and may be wrong, late or missing. Indicators and the other tools implement widely known methods; these methods, the library and the explanations are compiled from various public sources.",
        "Every feature is free; the only condition is membership. The site never asks for payment, exchange details or passwords. Trading carries significant risk, including the loss of the entire amount invested; your decisions are your responsibility."
      ],
      accept:"I understand",
      full:"Read the full notice",fullUrl:"/en/risk-notice/",
      link:"Information and Risk Notice"
    },
    tr:{
      eyebrow:"Önemli bilgilendirme",
      title:"Bilgilendirme ve Risk Bildirimi",
      body:[
        "MarketLevelMap’teki her şey (grafikler, bölgeler, seviyeler, analizler, göstergeler, canlı akış, kişisel panolar, alarmlar ve kütüphane) genel bilgilendirme amaçlıdır. Yatırım tavsiyesi ya da herhangi bir varlığı alma, satma veya tutma önerisi değildir.",
        "Bölgeler, seviyeler, senaryolar ve diğer çıktılar, geçmiş veriye sabit kurallar uygulayan bir yazılımdan gelir. Kesinlik ya da getiri garantisi taşımaz; geçmiş hareketler ve geçmiş analizler gelecekteki sonuçların göstergesi değildir. Analizler üzerlerinde yazan değerlendirme zamanını yansıtır, fiyat hareket ettikçe güncellenmez.",
        "Fiyatlar ve piyasa verileri üçüncü taraf kaynaklardan (borsalar ve veri sağlayıcıları) alınır; hatalı, gecikmeli ya da eksik olabilir. Göstergeler ve diğer araçlar yaygın olarak bilinen yöntemlerin uygulamalarıdır; bu yöntemler, kütüphane ve açıklamalar kamuya açık çeşitli kaynaklardan derlenmiştir.",
        "Bütün özellikler ücretsizdir; tek şart üye olmaktır. Site hiçbir zaman ödeme, borsa bilgisi ya da parola istemez. İşlem yapmak, yatırılan tutarın tamamının kaybı dâhil önemli riskler taşır; kararlarınızın sorumluluğu size aittir."
      ],
      accept:"Anladım",
      full:"Tam metni oku",fullUrl:"/tr/risk-bildirimi/",
      link:"Bilgilendirme ve Risk Bildirimi"
    }
  };

  var style=document.createElement("style");
  style.textContent=
    "#disclaimer{width:min(640px,calc(100vw - 32px));max-width:none;max-height:min(88vh,760px);padding:0;border:1px solid var(--line);border-radius:16px;background:var(--panel);color:var(--fg);box-shadow:0 24px 60px rgba(0,0,0,.35);overflow:hidden}"+
    "#disclaimer[open]{display:flex;flex-direction:column}"+
    "#disclaimer::backdrop{background:rgba(4,8,11,.7);backdrop-filter:blur(3px)}"+
    "#disclaimer .disclaimer-head{padding:26px 30px 16px;border-bottom:1px solid var(--line)}"+
    "#disclaimer .disclaimer-eyebrow{display:flex;align-items:center;gap:10px;color:var(--accent);font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase}"+
    "#disclaimer .disclaimer-eyebrow:before{content:\"\";width:24px;height:1px;background:currentColor}"+
    "#disclaimer h2{margin:10px 0 0;font-size:24px;font-weight:500;letter-spacing:-.4px;line-height:1.25}"+
    "#disclaimer .disclaimer-body{padding:18px 30px;overflow-y:auto;overscroll-behavior:contain}"+
    "#disclaimer .disclaimer-body p{margin:0 0 14px;color:var(--muted);font-size:13px;line-height:1.75}"+
    "#disclaimer .disclaimer-body p:last-child{margin-bottom:0}"+
    "#disclaimer .disclaimer-actions{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 30px 22px;border-top:1px solid var(--line)}"+
    "#disclaimer .disclaimer-full{color:var(--accent);font-size:13px;text-underline-offset:2px}"+
    "#disclaimer .disclaimer-accept{border:0;background:var(--accent);color:var(--bg);font:inherit;font-size:13px;font-weight:700;border-radius:999px;padding:10px 20px;cursor:pointer}"+
    ".disclaimer-link{border:0;background:none;padding:0;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:2px;cursor:pointer}"+
    ".disclaimer-link:hover{color:var(--fg)}"+
    "footer .footnote{max-width:560px}"+
    "@media(max-width:520px){#disclaimer .disclaimer-head{padding:22px 20px 14px}#disclaimer h2{font-size:20px}#disclaimer .disclaimer-body{padding:16px 20px}#disclaimer .disclaimer-actions{padding:14px 20px 18px}}";
  document.head.appendChild(style);

  var dialog=document.createElement("dialog");
  dialog.id="disclaimer";dialog.setAttribute("aria-labelledby","disclaimer-title");
  dialog.innerHTML='<form method="dialog"></form>';
  var form=dialog.firstChild;form.style.display="contents";
  form.innerHTML='<div class="disclaimer-head"><div class="disclaimer-eyebrow"></div><h2 id="disclaimer-title"></h2></div><div class="disclaimer-body"></div><div class="disclaimer-actions"><a class="disclaimer-full"></a><button class="disclaimer-accept" value="accept" autofocus></button></div>';
  document.body.appendChild(dialog);

  function render(){
    var t=copy[document.documentElement.lang]||copy.en;
    dialog.querySelector(".disclaimer-eyebrow").textContent=t.eyebrow;
    dialog.querySelector("h2").textContent=t.title;
    var body=dialog.querySelector(".disclaimer-body");body.textContent="";
    t.body.forEach(function(text){var p=document.createElement("p");p.textContent=text;body.appendChild(p)});
    dialog.querySelector(".disclaimer-accept").textContent=t.accept;
    var full=dialog.querySelector(".disclaimer-full");full.textContent=t.full;full.href=t.fullUrl;
    document.querySelectorAll("[data-disclaimer]").forEach(function(el){el.textContent=t.link});
  }
  render();
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});

  function open(){if(!dialog.open){dialog.showModal();dialog.querySelector(".disclaimer-body").scrollTop=0}}
  document.querySelectorAll("[data-disclaimer]").forEach(function(el){el.addEventListener("click",open)});
  dialog.addEventListener("close",function(){try{localStorage.setItem(STORAGE_KEY,"accepted")}catch(e){}});
  try{if(!localStorage.getItem(STORAGE_KEY)&&!document.documentElement.classList.contains("embed"))open()}catch(e){}
})();
