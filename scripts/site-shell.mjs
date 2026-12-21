// The site's header and footer, defined once (README "Page shell").
// - build-pages.mjs writes them into the hand-written pages (bilingual: English text, Turkish in data-tr, swapped by
//   assets/page.js), marking the page's own link.
// - build-library.mjs uses them for the library and the About/Privacy/Risk/Terms pages (one language per page).
// A new menu link is added here, then both builds are run.

// Main links, the Tools menu, then Library and Membership. `page` is the hand-written page's address (relative, as
// the hand pages always had them), `path` the absolute one the generated pages use.
export const MAIN = [
  { key: "market", page: "index.html", path: "/", en: "Market", tr: "Piyasa" },
  { key: "analysis", page: "bulletin", path: "/bulletin", en: "Analysis", tr: "Analiz" },
  { key: "flow", page: "flow", path: "/flow", en: "Live flow", tr: "Canlı akış" },
  { key: "board", page: "board", path: "/board", en: "My board", tr: "Panom" },
];
export const TOOLS = {
  en: "Tools", tr: "Araçlar",
  items: [
    { key: "market-map", page: "market-map", path: "/market-map", en: "Market map", tr: "Piyasa haritası" },
    { key: "weekly-events", page: "weekly-events.html", path: "/weekly-events", en: "Weekly events", tr: "Haftalık olaylar" },
    { key: "etf", page: "etf", path: "/etf", en: "ETF flows", tr: "ETF akışları" },
    { key: "multi", page: "multi", path: "/multi", en: "Multi view", tr: "Çoklu izleme" },
  ],
};
export const LIBRARY = { key: "library", path: { tr: "/tr/kutuphane/", en: "/en/library/" }, en: "Library", tr: "Kütüphane" };
export const MEMBERS = { key: "members", page: "members", path: "/members", en: "Membership", tr: "Üyelik" };
// "About us": the pages built from content/pages, then the X account.
export const ABOUT = {
  en: "About us", tr: "Hakkımızda",
  items: [
    { key: "about", path: { tr: "/tr/hakkinda/", en: "/en/about/" }, en: "About", tr: "Hakkında" },
    { key: "privacy", path: { tr: "/tr/gizlilik/", en: "/en/privacy/" }, en: "Privacy", tr: "Gizlilik" },
    { key: "risk", path: { tr: "/tr/risk-bildirimi/", en: "/en/risk-notice/" }, en: "Risk notice", tr: "Risk bildirimi" },
    { key: "terms", path: { tr: "/tr/kullanici-sozlesmesi/", en: "/en/terms/" }, en: "Terms of use", tr: "Kullanıcı sözleşmesi" },
  ],
};
const X_LINK = `<a href="https://x.com/marketlevelmap" target="_blank" rel="noopener">X · @marketlevelmap</a>`;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LOGO = (home, asset) => `<a href="${home}" aria-label="MarketLevelMap home"><picture class="logo-light"><source media="(max-width:520px)" srcset="${asset("assets/MarketLevelMap-mark-color.svg")}"><img class="logo logo-header" src="${asset("assets/MarketLevelMap-full-color.svg")}" alt="MarketLevelMap"></picture><picture class="logo-dark"><source media="(max-width:520px)" srcset="${asset("assets/MarketLevelMap-mark-reverse.svg")}"><img class="logo logo-header" src="${asset("assets/MarketLevelMap-full-reverse.svg")}" alt="MarketLevelMap"></picture></a>`;
const THEME_TOGGLE = `<button class="theme-toggle" id="theme-toggle" type="button" aria-label="Switch to light theme" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path></svg><span class="toggle-thumb"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.6 15.7A8.5 8.5 0 0 1 8.3 3.4 8.5 8.5 0 1 0 20.6 15.7Z"></path></svg></button>`;
const X_FOOT = `<p>© 2026 MarketLevelMap<a href="https://x.com/marketlevelmap" target="_blank" rel="noopener" aria-label="MarketLevelMap on X" style="display:inline-flex;align-items:center;gap:5px;margin-left:10px;color:inherit;text-decoration:none"><svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" style="fill:currentColor"><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z"/></svg>@marketlevelmap</a></p>`;
// The hand pages' footnote (they show live prices next to dated analyses).
export const PAGE_FOOTNOTE = {
  en: "Content is for general information only and is not investment advice. Prices in the table and the chart candles are live; zones, levels and analyses reflect the stated analysis date and are not updated live. Trading in financial markets carries high risk; analyses offer no guarantee of returns.",
  tr: "İçerikler genel bilgilendirme amaçlıdır; yatırım tavsiyesi değildir. Tablodaki fiyatlar ve grafikteki mumlar anlıktır; bölgeler, seviyeler ve analizler belirtilen analiz tarihine aittir ve canlı güncellenmez. Finansal piyasalarda işlem yapmak yüksek risk taşır; analizler getiri garantisi sunmaz.",
};
const RISK_BUTTON = (text) => `<button class="disclaimer-link" type="button" data-disclaimer>${text}</button>`;

// The script right after every hand page's header (written by build-pages.mjs; inline, so nothing waits for a file):
// the theme toggle, the header in the saved language before the first paint, and MLMPage, the language switch the
// page's own script calls: MLMPage.init(applyLanguage) once, MLMPage.lang(value) inside applyLanguage for the parts
// every page shares (data-tr text, data-href-tr links, data-label-tr labels, img data-src-tr pictures).
export const PAGE_SCRIPT = `<script>/* Page shell (scripts/site-shell.mjs): theme, saved language, MLMPage. */
(function(){var d=document,root=d.documentElement,toggle=d.getElementById("theme-toggle"),saved;
function dark(){return root.dataset.theme?root.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches}
function syncTheme(){var k=dark();toggle.setAttribute("aria-pressed",String(k));toggle.setAttribute("aria-label",k?"Switch to light theme":"Switch to dark theme")}
toggle.addEventListener("click",function(){root.dataset.theme=dark()?"light":"dark";try{localStorage.setItem("mlm-theme",root.dataset.theme)}catch(e){}syncTheme()});syncTheme();
function swap(scope,value){var tr=value==="tr";
scope.querySelectorAll("[data-tr]").forEach(function(el){if(!el.dataset.en)el.dataset.en=el.textContent;el.textContent=tr?el.dataset.tr:el.dataset.en});
scope.querySelectorAll("[data-href-tr]").forEach(function(el){if(!el.dataset.hrefEn)el.dataset.hrefEn=el.getAttribute("href");el.setAttribute("href",tr?el.dataset.hrefTr:el.dataset.hrefEn)});
scope.querySelectorAll("[data-label-tr]").forEach(function(el){if(!el.dataset.labelEn)el.dataset.labelEn=el.getAttribute("aria-label");var l=tr?el.dataset.labelTr:el.dataset.labelEn;el.setAttribute("aria-label",l);el.title=l});
scope.querySelectorAll("img[data-src-tr]").forEach(function(im){if(!im.dataset.srcEn)im.dataset.srcEn=im.getAttribute("src");var want=tr?im.dataset.srcTr:im.dataset.srcEn;if(im.getAttribute("src")!==want)im.setAttribute("src",want)})}
try{saved=localStorage.getItem("mlm-lang")}catch(e){}saved=saved==="tr"?"tr":"en";
var sel=d.getElementById("lang");sel.value=saved;if(saved==="tr"){root.lang="tr";swap(d.querySelector("header"),"tr")}
window.MLMPage={
lang:function(value){root.lang=value;swap(d,value);try{localStorage.setItem("mlm-lang",value)}catch(e){}},
init:function(apply){sel.value=saved;apply(saved);sel.addEventListener("change",function(){apply(this.value)});return sel}};
})();</script>`;

// ---- hand-written pages: one bilingual header; `current` is a key above (or none).
const bi = (item, current, href = item.page, hrefTr) => `<a href="${href}" data-tr="${item.tr}"${hrefTr ? ` data-href-tr="${hrefTr}"` : ""}${item.key === current ? ' aria-current="page"' : ""}>${item.en}</a>`;
export function pageHeader(current, asset) {
  const toolsOn = TOOLS.items.some((i) => i.key === current);
  const tools = `<div class="nav-tools"><button type="button" class="nav-tools-btn${toolsOn ? " is-current" : ""}" aria-haspopup="true" data-tr="${TOOLS.tr}">${TOOLS.en}</button><div class="nav-menu">${TOOLS.items.map((i) => bi(i, current)).join("")}</div></div>`;
  const library = `<a href="${LIBRARY.path.en}" data-tr="${LIBRARY.tr}" data-href-tr="${LIBRARY.path.tr}">${LIBRARY.en}</a>`;
  const about = `<div class="nav-tools nav-about"><button type="button" class="nav-tools-btn" aria-haspopup="true" data-tr="${ABOUT.tr}">${ABOUT.en}</button><div class="nav-menu">${ABOUT.items.map((i) => `<a href="${i.path.en}" data-tr="${i.tr}" data-href-tr="${i.path.tr}">${i.en}</a>`).join("")}${X_LINK}</div></div>`;
  return `<header>
${LOGO("index.html", asset)}
<nav class="nav" aria-label="Primary navigation"><div class="nav-links">${MAIN.map((i) => bi(i, current)).join("")}${tools}${library}${bi(MEMBERS, current)}${about}</div><div class="controls" aria-label="Site preferences"><div class="lang"><label for="lang">Language</label><select id="lang"><option value="en">EN</option><option value="tr">TR</option></select></div>${THEME_TOGGLE}</div></nav>
</header>`;
}
// riskButton: false on the home page, whose footer columns carry the button.
export function pageFooter({ riskButton = true } = {}) {
  return `<footer>${X_FOOT}<p class="footnote"><span data-tr="${PAGE_FOOTNOTE.tr}">${PAGE_FOOTNOTE.en}</span>${riskButton ? `<br>${RISK_BUTTON("Information and Risk Notice")}` : ""}</p></footer>`;
}

// ---- generated pages: one language. `library` marks the Library link; `path` the page (for "About us").
export function staticHeader({ lang, path, library, alternates, languageLabel, asset }) {
  const t = (i) => i[lang];
  const cur = (href) => (href === path ? ' aria-current="page"' : "");
  const aboutOn = ABOUT.items.some((i) => i.path[lang] === path);
  const tools = `<div class="nav-tools"><button type="button" class="nav-tools-btn" aria-haspopup="true">${t(TOOLS)}</button><div class="nav-menu">${TOOLS.items.map((i) => `<a href="${i.path}">${t(i)}</a>`).join("")}</div></div>`;
  const about = `<div class="nav-tools nav-about"><button type="button" class="nav-tools-btn${aboutOn ? " is-current" : ""}" aria-haspopup="true">${t(ABOUT)}</button><div class="nav-menu">${ABOUT.items.map((i) => `<a href="${i.path[lang]}"${cur(i.path[lang])}>${t(i)}</a>`).join("")}${X_LINK}</div></div>`;
  return `<div class="shell"><header>
${LOGO("/", asset)}
<nav class="nav" aria-label="Primary navigation"><div class="nav-links">${MAIN.map((i) => `<a href="${i.path}">${t(i)}</a>`).join("")}${tools}<a href="${LIBRARY.path[lang]}"${library ? ' aria-current="page"' : ""}>${t(LIBRARY)}</a><a href="${MEMBERS.path}">${t(MEMBERS)}</a>${about}</div><div class="controls" aria-label="Site preferences"><div class="lang"><label for="lang">${languageLabel}</label><select id="lang" data-href-tr="${esc(alternates.tr)}" data-href-en="${esc(alternates.en)}"><option value="en"${lang === "en" ? " selected" : ""}>EN</option><option value="tr"${lang === "tr" ? " selected" : ""}>TR</option></select></div>${THEME_TOGGLE}</div></nav>
</header></div>`;
}
export function staticFooter({ footnote, riskNotice }) {
  return `<div class="shell"><footer>${X_FOOT}<p class="footnote"><span>${esc(footnote)}</span><br>${RISK_BUTTON(esc(riskNotice))}</p></footer></div>`;
}
