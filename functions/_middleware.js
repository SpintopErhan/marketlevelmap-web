import { markOf } from "./api/auth/[[path]].js";
// Adds link-preview (Open Graph / Twitter) and description tags to every HTML page.
// Crawlers do not run the page scripts, so analysis titles and chart images are set here.
const ACTIVE_POINTER_KEY = "site-publication/active.json";
const SITE = "MarketLevelMap";
const DEFAULT_DESCRIPTION = "A data-driven analysis map for financial markets: structural zones, key levels, price ranges and Price Action structure, with a live market table.";

const PAGES = {
  "/": { title: "MarketLevelMap — Market table", description: DEFAULT_DESCRIPTION },
  "/market-map": { title: "Market map · MarketLevelMap", description: "The market as a whole: a week summary, relative strength, performance, volatility, ETF flows, the Fed and inflation, and monthly returns." },
  "/weekly-events": { title: "Weekly events · MarketLevelMap", description: "Market-moving events of the week: macro data releases and central-bank decisions." },
  "/flow": { title: "Live flow · MarketLevelMap", description: "Members-only live order flow for crypto spot: combined order book, CVD, depth and Time & Sales from Binance, OKX and Coinbase." },
  "/board": { title: "My board · MarketLevelMap", description: "Members-only personal board: analysis charts, the market table and the market heat map on one page, each with its own asset." },
  "/messages": { title: "Messages · MarketLevelMap", description: "Messages from MarketLevelMap about your account." },
  "/etf": { title: "ETF flows · MarketLevelMap", description: "Daily net inflows and outflows of the US spot Bitcoin and Ethereum ETFs: total and by fund, with total net assets and the price." },
  "/archive": { title: "Archive · MarketLevelMap", description: "Earlier MarketLevelMap analyses by date." },
  "/bulletin": { title: "Analysis · MarketLevelMap", description: DEFAULT_DESCRIPTION },
  "/multi": { title: "Multi view · MarketLevelMap", description: "Two or four analysis charts side by side: candles, Critical Zones and live prices for the analysed assets." },
};

function escapeAttr(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function pageKey(pathname) {
  const path = pathname.replace(/\.html$/, "").replace(/\/index$/, "/");
  return path === "" ? "/" : path;
}

// Link previews always use the site image (logo); charts are no longer published as images.
const OG_IMAGE = "/assets/og-image.png?v=bd6fd6d8";

// Texts for a shared analysis link. They match the share text on the page (bulletin.html "shareText");
// `lang=tr` in the link (added when the page is in Turkish) gives the Turkish preview.
const ANALYSIS_TEXT = {
  en: {
    title: (asset, tf) => `${asset}${tf ? " · " + tf : ""} · Critical Zones · ${SITE}`,
    description: (asset, tf) => `Critical Zones analysis of ${asset}${tf ? " on the " + tf + " chart" : ""}: support and resistance zones and key levels.`,
  },
  tr: {
    title: (asset, tf) => `${asset}${tf ? " · " + tf : ""} · Kritik Bölgeler · ${SITE}`,
    description: (asset, tf) => `${asset}${tf ? " " + tf + " grafiğinin" : ""} Kritik Bölgeler analizi: destek ve direnç bölgeleri ve anahtar seviyeler.`,
  },
};
// The same for a Price Action link (`method=pa`, README "Price Action view").
const PA_TEXT = {
  en: {
    title: (asset, tf) => `${asset}${tf ? " · " + tf : ""} · Price Action · ${SITE}`,
    description: (asset, tf) => `Price Action analysis of ${asset}${tf ? " on the " + tf + " chart" : ""}: the confirmed range, its equilibrium, where the price sits and the nearest fair value gaps.`,
  },
  tr: {
    title: (asset, tf) => `${asset}${tf ? " · " + tf : ""} · Price Action · ${SITE}`,
    description: (asset, tf) => `${asset}${tf ? " " + tf + " grafiğinin" : ""} Price Action analizi: onaylı aralık, dengesi, fiyatın aralıktaki yeri ve en yakın FVG'ler.`,
  },
};

// Timeframes of the asset's active analyses of one discipline (graphicKey "<source>:<ASSET>:<tf>:…"), or
// null when the asset has none, so a preview never describes an analysis that does not exist.
async function activeTimeframes(env, asset, priceAction = false) {
  const bucket = env.MARKETLEVELMAP_PUBLIC;
  if (!bucket) return null;
  try {
    const object = await bucket.get(ACTIVE_POINTER_KEY);
    if (!object) return null;
    const pointer = await object.json();
    const tfs = (pointer?.entries || [])
      .filter((entry) => (entry.image || entry.report) && (entry.graphicKey || "").split(":")[1] === asset)
      .filter((entry) => (markOf(entry) === "pa") === priceAction)
      .map((entry) => ((entry.graphicKey || "").split(":")[2] || "").toLowerCase());
    return tfs.length ? tfs : null;
  } catch (_) {
    return null;
  }
}

// Repository files that are not part of the site (documentation, build scripts, the Worker's source, library sources,
// the live flow's and analysis page's script sources in src/ (the pages load the built assets/ files), research notes,
// repository settings). Cloudflare Pages publishes the whole repository, so they are refused here.
const PRIVATE_PATH = /^\/(readme\.md$|\.git|scripts(\/|$)|workers(\/|$)|content(\/|$)|research(\/|$)|functions(\/|$)|src(\/|$))/;
export function isPrivatePath(pathname) {
  let path = pathname;
  try { path = decodeURIComponent(pathname); } catch (_) { /* keep it as sent */ }
  return PRIVATE_PATH.test(path.replace(/\/{2,}/g, "/").toLowerCase());
}

export async function onRequest(context) {
  // The weekly outlook became the market map page (README "Market map page"): old links go to its week summary.
  const asked = new URL(context.request.url);
  if (asked.pathname === "/weekly" || asked.pathname === "/weekly.html") {
    return new Response(null, { status: 301, headers: { Location: "/market-map" + asked.search + "#ozet" } });
  }
  if (isPrivatePath(new URL(context.request.url).pathname)) {
    return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  }
  const response = await context.next();
  if (!(response.headers.get("content-type") || "").includes("text/html")) return response;

  try {
    const url = new URL(context.request.url);
    const key = pageKey(url.pathname);
    const page = PAGES[key];
    if (!page) return response;

    let { title, description } = page;
    const image = OG_IMAGE;
    if (key === "/bulletin") {
      const asset = (url.searchParams.get("asset") || "").toUpperCase();
      const tf = (url.searchParams.get("tf") || "").toLowerCase();
      const priceAction = (url.searchParams.get("method") || "").toLowerCase() === "pa";
      const text = (priceAction ? PA_TEXT : ANALYSIS_TEXT)[url.searchParams.get("lang") === "tr" ? "tr" : "en"];
      const tfs = /^[A-Z0-9]{2,20}$/.test(asset) ? await activeTimeframes(context.env, asset, priceAction) : null;
      if (tfs) {
        const label = tfs.includes(tf) ? tf.toUpperCase() : "";
        title = text.title(asset, label);
        description = text.description(asset, label);
      }
    }

    const absolute = (path) => new URL(path, url.origin).toString();
    const tags = [
      ["name", "description", description],
      ["property", "og:site_name", SITE],
      ["property", "og:type", "website"],
      ["property", "og:title", title],
      ["property", "og:description", description],
      ["property", "og:url", url.toString()],
      ["property", "og:image", absolute(image)],
      ["name", "twitter:card", "summary_large_image"],
      ["name", "twitter:title", title],
      ["name", "twitter:description", description],
      ["name", "twitter:image", absolute(image)],
    ].map(([attr, name, content]) => `<meta ${attr}="${name}" content="${escapeAttr(content)}">`).join("");

    return new HTMLRewriter()
      .on('meta[name="description"]', { element: (element) => element.remove() })
      .on("title", { element: (element) => { if (key === "/bulletin") element.setInnerContent(title); } })
      .on("head", { element: (element) => element.append(tags, { html: true }) })
      .transform(response);
  } catch (_) {
    // Never break a page because preview tags could not be added.
    return response;
  }
}
