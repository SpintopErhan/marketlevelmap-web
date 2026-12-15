/* Formatting and publication helpers shared by the market table (index.html), the analysis page
   (bulletin.html) and the weekly events page. Numbers follow the page language (html[lang]). */
var MarketUI=(function(){
  var NAMES={BTC:"Bitcoin",ETH:"Ethereum",SOL:"Solana",XRP:"XRP",AVAX:"Avalanche",BNB:"BNB",DOGE:"Dogecoin",PAXG:"PAX Gold",ADA:"Cardano",LINK:"Chainlink",DOT:"Polkadot",LTC:"Litecoin",TRX:"TRON",ZEC:"Zcash",NEAR:"NEAR Protocol",HYPE:"Hyperliquid",PEPE:"Pepe",UNI:"Uniswap",ENA:"Ethena",SUI:"Sui",TAO:"Bittensor",INJ:"Injective",AAVE:"Aave",HBAR:"Hedera"};
  var TF_ORDER=["1m","3m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","3d","1w","1M"];
  function lang(){return document.documentElement.lang==="tr"?"tr":"en"}
  function locale(){return lang()==="tr"?"tr-TR":"en-US"}
  // Decimals by price size, chosen once per asset by the caller so they do not flip on every tick.
  // Decimals by price size: >= $100 → 1, $1–100 → 2, below $1 → 3.
  // Decimals by price size: 100+ → 1, 1+ → 2, below 1 (e.g. DOGE 0,1834) → 4, below 0,01 → 6.
  function digitsFor(value){var n=Number(value);return n>=100?1:n>=1?2:n>=0.01?4:n>=0.0001?6:8} // 8 for PEPE-like prices (0,00000412)
  // Number formats are built once per locale and option set and reused: toLocaleString builds a new one on every
  // call, and these run for every price on every live tick.
  var formats={};
  function nf(kind,d){var loc=locale(),k=loc+"|"+kind+"|"+d;return formats[k]||(formats[k]=new Intl.NumberFormat(loc,kind==="compact"?{notation:"compact",maximumFractionDigits:2}:{minimumFractionDigits:d,maximumFractionDigits:d}))}
  function price(value,digits){var n=Number(value);if(!(n>0))return"—";var d=digits==null?digitsFor(n):digits;return nf("fixed",d).format(n)}
  // Ratio → "+1,23%" / "−4,01%" (same layout in both languages, like the design).
  function pct(ratio){if(!isFinite(ratio))return"—";var v=nf("fixed",2).format(Math.abs(ratio*100));return(ratio>0?"+":ratio<0?"−":"")+v+"%"}
  function signClass(ratio){return ratio>0?"up":ratio<0?"down":""}
  function compact(value){var n=Number(value);return n>0?nf("compact",0).format(n):"—"}
  // Tokenized US stocks (README "Tokenized stocks"): Coinbase's tokens on Base (NVDAc, AAPLc…) traded against USDC; candles
  // from on-chain swaps. A pair "<TICKER>CUSDC" is one; names for the known ones, the stock ticker otherwise.
  var STOCKS={NVDA:"NVIDIA",AAPL:"Apple",TSLA:"Tesla",MSFT:"Microsoft",AMZN:"Amazon",GOOGL:"Alphabet",META:"Meta",COIN:"Coinbase",MSTR:"Strategy",AMD:"AMD",ANT:"Anthropic",SPCX:"SpaceX",SPY:"SPDR S&P 500 ETF",QQQ:"Invesco QQQ"};
  function stockOf(symbol){var m=/^([A-Z]{1,6})CUSDC$/.exec(String(symbol));return m?m[1]:""}
  function isTokenized(symbol){return!!stockOf(symbol)}
  function category(symbol){return isTokenized(symbol)?"stock":"crypto"}
  // Ticker shown for a pair: BTC for BTCUSDT, NVDAc for NVDACUSDC (Coinbase's own spelling, so it is not taken for the stock).
  function baseOf(symbol){var st=stockOf(symbol);return st?st+"c":String(symbol).replace(/USDT$/,"")}
  function nameOf(symbol){var st=stockOf(symbol);if(st)return STOCKS[st]||st;var b=baseOf(symbol);return NAMES[b]||b}
  function dateTime(iso,withYear){var d=new Date(iso);if(isNaN(d))return"";return d.toLocaleString(locale(),{day:"numeric",month:"short",year:withYear===false?undefined:"numeric",hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"UTC"})+" UTC"}
  function date(iso){var d=new Date(iso);if(isNaN(d))return"";return d.toLocaleDateString(locale(),{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})}
  // The chart type (README "Publication marks"): `mark` ("CRITICAL_ZONES" | "PA") decides; older entries without it go
  // by the graphicKey prefix (CZ, CZ_SHORT, CZ_MIN → Critical Zones; PA → Price Action), else the old guess.
  function methodOf(entry){
    var mark=String(entry&&entry.mark||"").toUpperCase();if(mark==="CRITICAL_ZONES")return"cz";if(mark==="PA")return"pa";
    var prefix=String(entry&&entry.graphicKey||"").split(":")[0].toUpperCase();if(prefix==="CZ"||prefix==="CZ_SHORT"||prefix==="CZ_MIN")return"cz";if(prefix==="PA")return"pa";
    var key=(entry.graphicKey||"").toLowerCase(),extra=[entry.packageId,entry.sourceReleaseId].join(" ").toLowerCase();
    function match(text){if(/cz|critical/.test(text))return"cz";if(/(^|[^a-z])pa([^a-z]|$)|price[ _-]?action/.test(text))return"pa";return""}
    return match(key)||match(extra)||key.split(":")[0]||"other";
  }
  function assetOf(entry){return(entry.graphicKey||"").split(":")[1]||""}
  function timeframeOf(entry){return(entry.graphicKey||"").split(":")[2]||""}
  function tfRank(tf){var i=TF_ORDER.indexOf(tf);if(i<0)i=TF_ORDER.indexOf(String(tf).toLowerCase());return i<0?99:i}
  function byTimeframe(a,b){return tfRank(timeframeOf(a))-tfRank(timeframeOf(b))||String(a.graphicKey).localeCompare(String(b.graphicKey))}
  // Assets in the usual market order (BTC, ETH, SOL, XRP, …), unknown ones alphabetically after them.
  var POPULAR=["BTC","ETH","SOL","XRP","BNB","AVAX","DOGE","ADA","LINK","DOT","LTC","TRX"];
  // Crypto first (popular ones in that order, other coins alphabetically, PAXG last), then tokenized stocks alphabetically.
  function rankOf(s){if(isTokenized(s))return 200;var b=baseOf(s);if(b==="PAXG")return 150;var i=POPULAR.indexOf(b);return i<0?100:i}
  function byPopularity(a,b){return rankOf(a)-rankOf(b)||baseOf(a).localeCompare(baseOf(b))}
  // Turkish ablative suffix after a date ending in a year: "18 Ağu 2026'dan", "2027'den" (by how the year is read).
  function fromSuffixTr(year){var n=Number(year)%100,u=n%10,t=Math.floor(n/10)%10;
    var unit=["","den","den","ten","ten","ten","dan","den","den","dan"],tens=["","dan","den","dan","tan","den","tan","ten","den","dan"];
    return"\u2019"+(u?unit[u]:t?tens[t]:"den")}
  // "18 Aug 2026" in English, "18 Ağu 2026'dan" in Turkish: the date something has run from.
  function since(iso){var d=date(iso);if(!d)return"";return lang()==="tr"?d+fromSuffixTr(new Date(iso).getUTCFullYear()):d}
  // Every asset with candles on the data host (README "Assets without analysis"): { PAIR: ["1h","4h","1d","1w"] } from
  // candles/index.json, asked once per page. The published analyses only say which of them have an analysis.
  var CHART_TFS=["1h","4h","1d","1w"],catalogPromise=null;
  function catalog(){
    if(!catalogPromise)catalogPromise=fetch("https://data.marketlevelmap.com/candles/index.json").then(function(r){return r.ok?r.json():null}).then(function(ix){
      var out={},pairs=(ix&&ix.pairs)||{};
      Object.keys(pairs).forEach(function(p){if(!/^[A-Z0-9]{2,20}$/.test(p))return;var tfs=CHART_TFS.filter(function(tf){return pairs[p]&&pairs[p][tf]});if(tfs.length)out[p]=tfs});
      return out;
    }).catch(function(){catalogPromise=null;return{}});
    return catalogPromise;
  }
  function escape(text){return String(text).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  // Support or resistance of a Critical Zone at a price (user 2026-12-15: only where the price entered it): below the
  // price support, above it resistance; inside it, the side it entered from, which the report's type carries
  // (assets/live-chart.js reads the candles for it).
  function zoneSide(z,p){var lo=Math.min(Number(z.low),Number(z.high)),hi=Math.max(Number(z.low),Number(z.high));if(!(p>0))return z.type==="support"?"support":"resistance";return hi<p?"support":lo>p?"resistance":z.type==="support"?"support":"resistance"}
  return{zoneSide:zoneSide,lang:lang,locale:locale,digitsFor:digitsFor,price:price,pct:pct,signClass:signClass,compact:compact,baseOf:baseOf,nameOf:nameOf,isTokenized:isTokenized,since:since,catalog:catalog,category:category,stockOf:stockOf,dateTime:dateTime,date:date,methodOf:methodOf,assetOf:assetOf,timeframeOf:timeframeOf,tfRank:tfRank,byTimeframe:byTimeframe,byPopularity:byPopularity,escape:escape};
})();
