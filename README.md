# marketlevelmap-web
MarketLevelMap — Structure-Based Market Analysis

## Active publication reader

The site reads only the R2 object `site-publication/active.json`. It never lists
`publication-packages/` and therefore cannot accidentally expose staged or
archived packages.

Before merging `feature/r2-publication-reader-v1` into the deployment branch,
add this Pages production binding in Cloudflare:

1. **Workers & Pages → marketlevelmap → Settings → Bindings → Add → R2 bucket**
2. Variable name: `MARKETLEVELMAP_PUBLIC`
3. Bucket: `marketlevelmap-public`
4. Save and redeploy after the branch is merged.

The `/api/publication` Pages Function returns the active publication index and
safe image/comment URLs. `/api/publication/image/<publicationId>` and
`/api/publication/comment/<publicationId>` serve only objects referenced by the
current pointer. R2 remains private; browser clients never receive the R2 writer
credential.

## Publication marks

Local program change of 30 Nov 2026 (its PR #74): entries of `site-publication/active.json`, records of
`site-publication/archive/<PAIR>.json` and the package manifest's `artifacts[]` carry `mark`: `"CRITICAL_ZONES"` or
`"PA"`. The mark decides the chart type; the method name inside `graphicKey` (CZ, CZ_SHORT, CZ_MIN, PA) is only a
trace. CZ, CZ SHORT and CZ MIN are always "Critical Zones / Kritik Bölgeler" on the site, on every timeframe (1H, 4H,
1D, 1W). Older entries without `mark`: CZ, CZ_SHORT or CZ_MIN prefix → Critical Zones, PA → Price Action.
`active.json` holds at most one entry per mark + asset + timeframe; a publication made with another method replaces
the older one, which goes to the archive, and the archive shows the records of one asset × timeframe as one chart's
history whatever method made them.

- Browser: `MarketUI.methodOf(entry)` reads `mark` first, then the prefix, then the old guess.
- Server: `markOf(entry)` (`functions/api/auth/[[path]].js`) is used by the link previews (`functions/_middleware.js`),
  the weekly outlook's Critical Zones 1D (removed 21 Dec 2026) and the admin social plan (which before took only
  the exact prefixes "cz" and "pa", so CZ_SHORT / CZ_MIN charts were left out).
- `/api/publication` and `/api/archive` pass `mark` through when an entry has it.
- The analysis page's archive list marks two records of the same close by chart (mark, asset, timeframe), not by
  `graphicKey`, so a CZ and a CZ_MIN record of one chart count as the same chart.

## Chart times

Each entry returned by `/api/publication` carries `chartTime: { at, source }`, shown under the chart on
the bulletin page:

- `source: "publication"` — taken from the entry (or its `image`) in `active.json`. The publisher should
  write the chart's data/assessment time as an ISO-8601 field named `dataAsOf` (also accepted:
  `analysisTime`, `chartTime`, `generatedAt`, `renderedAt`, `createdAt`). Shown as "Chart data as of".
- `source: "metadata"` — the same field names in the image object's R2 custom metadata.
- `source: "upload"` — fallback: when the image was uploaded to R2. Shown as "Chart uploaded".

The metadata and upload times need an R2 `HEAD` request per entry (63 entries took 1–3 s on every page load), so
they are worked out once per set of published files: the key is a hash of every entry's object keys and checksums
(`pubtimes:<hash>`), kept in the worker's memory and in D1 (`USERS_DB`, table `snapshots`). A new publication or a
re-uploaded file gives a new key; a lookup that failed is not kept and is tried again on the next request.

## Alarms

Members set their own alarms; nothing is sent that a member did not ask for.

- **Kinds** (`workers/alarms/src/alarms.js`): a price **above / below** a level; a zone **entered** (the price inside
  it); a zone **broken** (a candle of the chosen timeframe closed under a support zone / over a resistance zone; closed
  candles only, so a wick does not fire it; only candles that close after the alarm was set). An alarm fires once
  and is then switched off ("Turn on again" re-arms it, counted from that moment). At most 20 active per member. Zone
  alarms keep the zone's bounds from when they were set.
- **Where**: analysis page — "Alarm" above the chart (price alarm, prefilled with the live price; "above" a price the
  market is already above is refused) and a bell on each zone of the Support and Resistance table (enter / break on
  the open timeframe). Account page — the list (state, when it fired and at what price, delete, turn on again), this
  device's notifications ("Turn on notifications", "Send a test notification").
- **Checking**: the alarm Worker (`workers/alarms`, Cloudflare Cron Trigger every minute) reads the active alarms from
  D1, prices from OKX (`/api/v5/market/tickers`; Coinbase, then Kraken, for a price OKX does not give) and the last
  closed candle per asset and timeframe from OKX (UTC candles: 1H, 4H, 1Dutc, 1Wutc). Binance and Bybit refuse
  Cloudflare's servers; OKX, Coinbase and Kraken answered (tested from a US location). The notification names the
  source. Texts are descriptive only (e.g. "BTC 4H mumu kurduğun destek bölgesinin altında kapandı (61.410,5–63.386,9 $)
  · kapanış 61.200,0 $ (OKX)"), in the language the alarm was set in; a click opens that analysis.
- **Delivery**: Web Push (VAPID, aes128gcm; `workers/alarms/src/webpush.js`, Web Crypto only, checked against the
  `web-push` / `http_ece` libraries). Works in Chrome, Edge, Firefox and Android, and on iPhone only for the site
  added to the Home Screen from Safari (iOS 16.4+). A device that no longer exists (404/410) is deleted.
- **Data** (D1 `USERS_DB`): `alarms` and `push_subs` (endpoint and keys of each device, at most 10 per member), both
  deleted with the account. API: `/api/auth/alarms`, `alarms/remove`, `alarms/rearm`, `push/subscribe`,
  `push/unsubscribe`, `push/test` (members only).
- **Until set up**: without `VAPID_PUBLIC_KEY` on the site, members see no alarm button, bells or account card.

Setting up (once, in Cloudflare):
1. Push keys: on a computer with Node, `npx web-push generate-vapid-keys` prints a public and a private key. Keep the
   private key out of chats and the repository.
2. Pages project → Settings → Variables and secrets (Production): `VAPID_PUBLIC_KEY` (text), `VAPID_PRIVATE_KEY`
   (secret), `VAPID_SUBJECT` (`mailto:` + the site's contact address). Redeploy so the site picks them up.
3. Workers plan: Workers Paid ($5 a month; a minute cron's work does not fit the free plan's 10 ms).
4. The Worker: fill in the D1 database name and id in `workers/alarms/wrangler.toml` (Storage & Databases → D1),
   then Workers & Pages → Create → Import a repository → this repository, root directory `workers/alarms`. Add the
   same three variables to the Worker (Settings → Variables and secrets).
5. Check: Account page → "Turn on notifications" → "Send a test notification"; then an alarm just above the price.

## Background Worker plan (December 2026)

Agreed on 19 Nov 2026, to be done when Workers Paid is taken (early December). The paid plan is for more than
alarms: the same Worker (one minute cron, `workers/alarms`, possibly renamed to `workers/background`) also takes
the jobs below. Nothing here is built yet.

**Decisions already made**
- Candles stay with the local program on the owner's computer (Binance spot, uploaded now and then). Cloudflare
  cannot read Binance: `api.binance.com` answers 451 and `data-api.binance.vision` 403 (tested 19 Nov 2026 from a US
  location). The chart already completes missing candles from Binance in the visitor's browser (`fillTail`, up to
  2000 candles), so the chart stays current while the computer is off. 15m and charts for assets without analysis
  are not planned now (if wanted later: from Binance in the browser, no Worker).
- **Fallback rule for every job:** the site reads what the Worker prepared; when it is missing or too old, it does
  what it does today (asks the source itself). A stopped Worker must never break anything that works now.
- Storage: D1 `USERS_DB`, the `snapshots` table (`functions/_shared/snapshots.js`; one row per key, JSON + time).

**Jobs, in this order**
1. **Health watch** (with the alarms). Every few minutes: the homepage, the analysis page, `/api/publication`,
   `/api/prices`, `/api/market-context` answer; the candle files' age (`candles/index.json` `generatedAt` and
   `latest.json` Last-Modified; warn after about 2 days); the active publication's age; the sources (CoinGecko,
   Yahoo, OKX). A push notification to the admins' devices when something breaks and once when it recovers (no
   repeat every minute).
2. **Market context** (with the alarms): CoinGecko + Yahoo every 2–3 minutes into a snapshot; `/api/market-context`
   reads it. Today each Cloudflare location asks the sources itself every 3 minutes (first visitor waits: 1.7 s
   against 0.6 s cached, measured 19 Nov), and CoinGecko's free tier refuses frequent requests.
3. **BTC correlation and monthly returns** (right after): Yahoo every few hours into snapshots; `/api/correlation`
   and `/api/monthly` read them (the monthly page downloads 11 years of closes per location today).
4. **Weekly outlook**: dropped (the endpoint was removed on 21 Dec 2026; no page used it).
5. **Publication data** (measure first): notice a new `site-publication/active.json` within a minute and prepare
   the chart times; `/api/publication` took 0.8–1 s per call (19 Nov). Part of its answer depends on the viewer
   (member or guest), so not all of it can be prepared. Decide after measuring.

6. **Tokenized stocks' recent candles** (to be planned separately; decided 25 Nov 2026): today their candles come only
   from the local program, so while the computer is off the chart's last candle is the last uploaded one and the
   faded forming candle is drawn only right after it (the on-chain price line stays live). The Worker reads the main
   pools' swaps from Base (publicnode; one getLogs call covers about 2–3 hours of blocks) and fills the missing 1H/4H
   candles and the forming one, with the local program's outlier rule so its candles match what is uploaded later
   (the uploaded file always wins). Measure first: compute the last hours on chain and compare with the uploaded
   candles. Also: pool discovery for new tokens stays local (`pools.json`).

Not for the Worker: the price strip (refreshed every 3 s; a cron runs at most once a minute), anything that needs
Binance, the events list (already fast).

**Kurulum listesi (TR, Aralık başı)**
1. Cloudflare → Workers planını **Workers Paid** yap (aylık 5 $).
2. Bilgisayarda `npx web-push generate-vapid-keys` çalıştır; çıkan genel (public) ve gizli (private) anahtarı not
   al. Gizli anahtar sohbete ya da repoya yazılmaz.
3. Pages projesi → Settings → Variables and secrets (Production): `VAPID_PUBLIC_KEY` (metin), `VAPID_PRIVATE_KEY`
   (secret), `VAPID_SUBJECT` (`mailto:` + sitenin iletişim adresi). Ardından yeniden yayınla (redeploy).
4. Storage & Databases → D1 → kullanıcı veritabanının **adını ve kimliğini (id)** Claude'a ver;
   `workers/alarms/wrangler.toml` doldurulur, main'e alınır. (Bunlar gizli bilgi değildir.)
5. Workers & Pages → Create → Import a repository → bu repo, root directory `workers/alarms`. Worker'a da 3. adımdaki
   üç değişkeni ekle.
6. Kontrol: Hesabım → "Bildirimleri aç" → "Test bildirimi gönder"; sonra fiyatın hemen üstüne bir alarm.
7. Claude yukarıdaki 1–4 numaralı işleri ekler (sağlık bekçisi için yöneticinin cihazında bildirimlerin açık olması
   gerekir), sonra 5'i ölçer.
8. Bildirimler çalışınca: Play Store uygulaması (TWA). Kişisel geliştirici hesabı eski olduğu için 12 test
   kullanıcısı kuralı geçerli değil.

## Roadmap (agreed 20 Nov 2026)

One list, in this order (priority set on 20 Nov 2026). Nothing here is built yet unless marked.

1. **Close the public repository files** — done on the branch (README, scripts, Worker source, library sources and
   research answer 404); goes live with the next merge.
2. **Fixed range volume profile on the analysis chart** — built on the branch (see "Chart drawing tools").
   Two handles pick a time range; bars per price for that range, the busiest price (POC) as a line carried to the
   right, the value area (~70% of the volume) in a separate colour, the total volume; each bar split into buy and sell
   volume (Binance klines carry the taker buy volume, field 9). Volume is spread over each candle's range from
   smaller candles of the same range fetched from Binance in the browser (1m for short ranges, 15m/1H for long ones);
   nothing is stored. Example: GoCharting's "Fixed Range Volume Profile" (free there, without the buy/sell split).
   Read next to the Critical Zones: does a zone sit on a busy price?
3. **December Worker work** (fixed date, see "Background Worker plan"): alarms, health watch, market context,
   correlation and monthly returns, weekly outlook, then measure the publication data.
4. **Candle delta and CVD on the analysis chart** — buy minus sell volume per candle and its running sum, under the
   chart, for the whole history. Uses the same taker buy volume as 2. Candles the chart completes itself already have
   it; for older candles the local program (owner's repository) adds the field to the uploaded candle files — a small
   change the owner makes there, best together with the tokenized-stock work.
   **Built (16 Dec 2026, kept after the trial):** Indicators → "Delta / CVD" (`cvd` in `mlm-indicators-v1`): two panes under the
   chart. Spot: Binance klines fetched in the browser (taker buy quote volume, field 10, against the quote volume,
   field 7; 5 × 1000 candles back), delta bars and CVD from the first loaded candle. Perpetuals: Binance USDT-M futures
   klines (`fapi.binance.com`, the same fields, 5 × 1000 candles; open to browsers but closed in some countries), else OKX's USDT swap taker
   volume in USD through `/api/taker-volume` (`functions/api/taker-volume.js`; OKX gives browsers no CORS there; at most
   1440 candles; history cached 6 h per location, newest page refetched after a minute; a cold call takes ~11 s),
   as an orange line in each pane on a scale of its own so the shapes compare. Bybit klines carry no taker split. Nothing for the tokenized stocks.

**Derivatives history** (built 16 Dec 2026; `assets/live-chart.js`, "Derivatives history"): four more Indicators, one pane
each, for the pair's USDT perpetual, fetched in the browser when turned on, back 1000 candles, refreshed every 5 minutes
(`oi`, `fund`, `lsr`, `basis` in `mlm-indicators-v1`):
- **Open interest** (Bybit `open-interest`, coins × the candle's close = USD; deep history, 4H back to 2021).
- **Funding rate** (Binance `fundingRate`, else Bybit `funding/history`; every 8 h; a candle shows the mean of the
  fundings paid in it, %).
- **Long/short ratio** (Bybit `account-ratio`: share of accounts long / short; 1 dashed).
- **Spot–perp basis** (Binance perp close against the chart's Binance spot close of the same candle, in basis points
  as on the live flow page since 22 Dec 2026 (was %); when Binance
  futures is closed, Bybit's linear close, and a small constant offset between the two exchanges is part of it).
- A fifth, **Liquidations (Gate)** (Gate `contract_stats`), was removed on 22 Dec 2026: one small exchange's figures
  read as the market's. The live flow page keeps its liquidations panel and liquidation map.
Open interest and long/short stay on Bybit (Binance keeps 30 days of them); Binance has no liquidation history.
Weeks come from days. A page that fails ends the walk with what came before it. OKX's statistics are not open to
browsers; nothing for the tokenized stocks. The live flow page keeps its own live derivatives panels.
Each pane's label names its source once loaded (22 Dec 2026): "Open interest · Bybit", "Funding · Binance" (or
Bybit), "Long/short · Bybit", "Perp basis · Binance" (or Bybit); the Delta/CVD
perp lines "· Binance" or "· OKX". The analysis chart shows one exchange's figures where the live flow page sums its
venues, so the label says which. (Compared with the live flow panels on 22 Dec 2026: the two answer different
questions, history per candle here and the live minutes there, so both stay.)

**Members-only indicators** (17 Dec 2026; `IND_PRO` in bulletin.html): Delta / CVD, open interest, funding,
long/short, spot–perp basis, liquidations, footprint and TPO. Others see them greyed out and locked in the menu with a
note and a sign-in (guests) or "complete your membership" link; `effIndPrefs()` switches them off for the chart and
the download's indicator list, while the saved choice in `mlm-indicators-v1` is kept for when the visitor becomes a
member. A page gate only: the data comes from public exchange APIs, as on the live flow page.

**Footprint and TPO** (16 Dec 2026, kept; `assets/live-chart.js`, "Footprint and TPO"; `fp` and `tpo` in
`mlm-indicators-v1`; also on the live flow page, see there): drawn on the price pane from Binance spot klines of a smaller interval
fetched in the browser, refreshed every minute; nothing for the tokenized stocks.
- **Footprint**: the last 40 candles, each candle's volume by price (1H from 1m klines, 4H from 5m, 1D from 30m, 1W
  from 4h), taker sells to the left of the candle and buys to the right, scaled per candle, the busiest row (POC)
  outlined in gold. Each small kline's volume is spread evenly over its low-high: an approximation at that
  resolution, not the trade tape (Binance's trades are too many to fetch in a browser). Rows merge on screen until
  readable; sell and buy figures appear when a candle is 64 px wide or more. Turning it on zooms to the last ~27
  candles.
- **TPO profile**: per session (1H and 4H charts: the UTC day from 30-minute periods; 1D: the week from 4-hour
  periods; none on 1W) how many periods traded at each price, the last 20 sessions; POC gold with a dashed line,
  the value area (70 % of the periods around the POC) blue, letters (A, B, ... per period) when zoomed in.
5. **Play Store app (TWA)** — once notifications work (after 3).
6. **Replay** — wind the analysis chart back to a date and step the candles forward one by one, to see how a zone
   worked. Entirely in the browser.
7. **Footprint on the live flow page** — built 16 Dec 2026 with a TPO panel ("Live order flow", panels `fp` and `tpo`).

Parallel track, on the owner's work computer from Monday 23 Nov 2026: **tokenized stocks (Base)** with our own
on-chain candle system. Measurement and scripts: `research/onchain-candles/` (accuracy, pool merging, outlier rule,
the history depth of free RPCs, the token against the share). Not GeckoTerminal/CoinGecko (attribution and
redistribution terms unclear).

**Base vision** (agreed 20 Nov 2026; each step only after the one before works — measure first):
1. On-chain candles and Critical Zones analyses for tokenized stocks, on the site like the crypto assets.
2. Wallet connection, read only: sign-in with a wallet next to Google, and a "my tokens" view (the tokenized stocks in
   the connected wallet, each with its analysis). No transactions.
3. A data service (API) for builders on Base: the cleaned candles and the zones, once the site has shown they hold up.
4. Swaps by referral only, not a priority: a neutral link ("View on Aerodrome") to the venue; the site never holds funds
   or executes trades, no "buy"/"sell" buttons beside the analyses, the analysis stays the main content. Fees or
   commissions on referrals only after legal advice.

Not planned: a paid GoCharting-style stored tick history; company financial statements (SEC reports). For
comparison: GoCharting's free plan caps a chart at 9,000 candles (15,000 paid); our chart loads the whole history
from the candle files, two months at a time as the chart is scrolled left.

## Search results

Structured data (schema.org JSON-LD) for Google:

- **Home page** (`index.html`): `WebSite` (site name "MarketLevelMap", also "MLMap") and `Organization` (logo
  `assets/icons/icon-512.png`, the X account), so results can show the site's name and logo.
- **Library** (generated by `scripts/build-library.mjs`): each page keeps its `DefinedTerm` / `CollectionPage` /
  `DefinedTermSet`, and term and category pages also carry a `BreadcrumbList` (Library › category › page), so results
  can show that path instead of the bare address.

The site is verified in Google Search Console (domain property) and `sitemap.xml` is submitted there.

## Link previews

**Page not found:** `404.html` (shared header and footer from `build-pages.mjs`, `noindex`, `<base href="/">` so its
links work at any depth) is what Cloudflare Pages serves, with status 404, for an address with no file; before 22 Dec
2026 every unknown address answered 200 with the home page.

`functions/_middleware.js` adds description, Open Graph and Twitter tags to every HTML page. It also answers 404 for
repository files that are not part of the site (`README.md`, `scripts/`, `workers/`, `content/`, `research/`,
`functions/`, and since 21 Dec 2026 `src/`, the flow and analysis script sources; the pages load the built files). Every page,
analysis links included, previews the site image `assets/og-image.png` (logo only; linked with `?v=` so
X/Telegram fetch a new version). Analysis links get a title and description for the shared chart, the same
words as the page's share text: `/bulletin?asset=BTCUSDT&tf=1h` → "BTCUSDT 1H support and resistance zones ·
MarketLevelMap", "Critical Zones analysis of BTCUSDT on the 1H chart: …"; with `&lang=tr` (the share menu
adds it on the Turkish page) the Turkish text. The asset must have an active Critical Zones analysis and the
timeframe is named only if that analysis exists; otherwise the generic page text is used. Telegram and X
cache previews per link, so a link shared before a change keeps its old card for a while.

## Pages

- `index.html` — top: the title on one line with "How to read them" on the right; under it the **Market heat map**
  across the page with the **Topic of the week** card beside it (one column; under the map below 900 px);
  then the market table at full width (live price, 24h change and volume, daily/weekly/monthly/yearly opens, ATH);
  then this week's events (one third) beside the market context card (crypto on the left, macro with commodities
  under it on the right); then the members' live tools. Phones stack them: title, weekly outlook, topic, table,
  market context, events (the top: title, heat map, topic). The **Topic of the week** card links one library page: name, first
  summary sentence, track, "Next week: …". The list is `content/library/weekly-topics.json` (page ids in week
  order from a Monday 00:00 UTC anchor; it repeats); `scripts/build-library.mjs` checks it and writes
  `assets/weekly-topics.json`, and the page picks the week in the browser (before the anchor: the first topic).
  Its styles are in `assets/home.css` and the header, market table and topic-of-the-week scripts in `assets/home.js`
  (21 Dec 2026; they were inline, and the HTML is downloaded in full on every visit: 21 → 5 KB compressed); the
  small home chart script after `live-chart.js` stays inline.
  **Home chart zones (21 Dec 2026):** an inline script at the top of the head (before the stylesheets, which would hold it back) requests `/api/publication` and the BTC Critical
  Zones reports (1H/4H/1D, those this visitor may open) while the page still loads, as the analysis page's early start
  does; the addresses seen last time (`localStorage` `mlm-early-home-v1`) are requested at once. The chart script
  takes them from `window.MLMEarly` and loads the candles and the report side by side, so the zones appear with the
  candles instead of after them (before: the list after the scripts, the report only after the candles). `home.js`
  reuses the same list.
- `bulletin.html?asset=BTCUSDT&tf=4h` — analysis page: 1H/4H/1D chart, note, support/resistance zones,
  key levels and earlier analyses. A switch at the top chooses the discipline: Critical Zones (default) or
  Price Action (`&method=pa`, see "Price Action view").
- Home page **"For members"** section (under the table): the live flow, scanner and flow summary with sample
  screenshots in both languages (`assets/members/*.jpg` Turkish, `*-en.jpg` English, swapped with the page language; made
  from the test feeds) and a call to action that follows the account:
  guests sign in to apply, applicants see their profile, members open the live flow.
- `members.html` — Membership: what is open, what is for members (since 22 Dec 2026 also My board; the analysis
  chart's indicators no longer list liquidations), how to join, the live tools, and a "My board" section (22 Dec
  2026: four feature boxes, "Open my board" and the library guide link, which follows the page language).
- `flow.html?asset=BTCUSDT` — members-only live order flow (see "Live order flow").
- `scanner.html` — forwards to `/flow` (the scanner is a panel of the live flow; see "Zone scanner").
- `weekly-events.html` — this/next week's events. `archive.html` — placeholder until archives are published.
- `tr/hakkinda/`, `en/about/` — About: what the site is and why (approach and engine steps, what it offers,
  membership, analysis time, what it is not). `tr/gizlilik/`, `en/privacy/` — Privacy policy.
  `tr/risk-bildirimi/`, `en/risk-notice/` — Information and Risk Notice (full text; the notice window,
  `assets/disclaimer.js`, shows a four-paragraph summary with a link to it; its storage key `mlm-disclaimer-v3` shows
  the rewritten notice once more). `tr/kullanici-sozlesmesi/`, `en/terms/` — Terms of use. Rewritten 21 Dec 2026: no
  output carries certainty, data comes from third parties, explanations are compiled from public sources, not
  advice, everything is free (membership is the only condition), no payment is ever asked. Updated 22 Dec 2026
  after the reorganisation: the features (indicators, footprint, TPO, heat maps, scanner…) are the site's own
  implementations of widely known methods compiled from public sources and can differ from same-named tools elsewhere;
  personal boards (kept with the account, deleted with it, limits); the browser's data sources now listed in full
  (Binance, OKX, Coinbase, Bybit, Bitget, Deribit, Gate; CoinGecko, CoinLore, gold-api.com for market context); the
  notice window names boards and methods. Since 21 Dec 2026 all four are built by `scripts/build-library.mjs` from
  `content/pages/<id>.yaml` (path, title, description, eyebrow, name, lead per language) and `<id>.<lang>.html` (the
  body), with the library's page shell. Their left menu, in the library's style, lists the four pages, the one being read
  open with its headings under it (21 Dec 2026; the headings were an "On this page" card on the right). Edit those
  files, then rebuild.
- Header "About us" / "Hakkımızda" menu (every page, after Membership): About, Privacy, Risk notice, Terms of use
  and the X account. On phones (≤ 520 px) only About shows in the link row; the footer keeps its links.

## Page shell

The header, the footer and the language/theme script are defined once, in `scripts/site-shell.mjs` (21 Dec 2026;
before, each of the 13 hand-written pages carried its own copy):

- **Hand-written pages** (`index`, `bulletin`, `flow`, `market-map`, `weekly-events`, `etf`, `multi`, `members`,
  `returns`, `archive`, `account`, `messages`, `admin`): `cd scripts && node build-pages.mjs` replaces each page's
  `<header>…</header>`, the inline page-shell script right after it and its `<footer>…</footer>`; the rest of the page
  stays hand-written. The header is bilingual (English text, Turkish in `data-tr` / `data-href-tr`) and marks the
  page's own link (`aria-current`, the Tools button `is-current`); the home footer has no risk-notice button (its
  columns carry one). The list of pages and the link each marks is at the top of `build-pages.mjs`.
- **The page-shell script** (inline, so nothing waits for a file): the theme toggle, the header in the saved language
  before the first paint, and `MLMPage`. A page's own script calls `var lang=MLMPage.init(applyLanguage)` once and
  `MLMPage.lang(value)` inside its `applyLanguage`, which does what every page shares (`<html lang>`, `data-tr` text,
  `data-href-tr` links, `data-label-tr` labels, `img[data-src-tr]` pictures, `mlm-lang`); the page keeps only its own
  words (`data-i18n`, title, its renders).
- **Library and About/Privacy/Risk/Terms pages:** `build-library.mjs` uses the same menu list in one language per page.
- A new menu link: add it in `site-shell.mjs`, run `build-pages.mjs` and `build-library.mjs`, commit the pages. CI
  runs `build-pages.mjs --check`.

## Page styles

Each hand-written page's own styles are in `assets/<page>.css` (21 Dec 2026; they were a `<style>` block in the page,
downloaded again on every visit since the HTML is not cached): `account`, `admin`, `archive`, `etf`, `flow` (22 KB),
`market-map`, `members`, `messages`, `multi`, `returns`, `weekly-events`; the home and analysis pages already had
`home.css` and `bulletin.css`. The link sits right after `site.css`, where the block was, so the order is the same;
its `?v=` is the first 8 hex of the file's sha256 (`scripts/build-hashes.mjs` keeps it up to date, see "Shared
assets and browser caches"). Left inline: the one-line
`html.embed` rule of the embeddable pages and `offline.html` (the service worker's offline page has no network).
- Reading guide (21 Dec 2026): a library category, "Siteyi okumak" / "Reading the site"
  (`/tr/kutuphane/siteyi-okumak/`, `/en/library/reading-the-site/`), under "Başlarken" / "Getting started": eight pages
  (the analysis chart's two views, how to read a zone, key levels and timeframes, a chart in five steps, real
  examples, reading the live flow, how to use My board (22 Dec 2026, `my-board`: boards and marks, adding tools,
  templates, the tools, placing cards, the 3-flow limit, saving, limits), short glossary). The live flow help dialog's intro links "Reading the live flow". Their bodies are hand-written HTML in `content/library/site/` (see
  `content/library/README.md`), built with the library's page, menu, search and previous/next links. The old
  `/tr/rehber/` and `/en/guide/` redirect to the category (`_redirects`); the analysis page's "How to read" opens
  the two-views page.

## Live order flow

`flow.html?asset=BTCUSDT` (`/flow`), linked as "Live flow" from the analysis page of USDT (crypto) assets.
Opened without an asset (the menu link), it shows the asset and market (spot/futures) looked at last in this browser
(`localStorage` `mlm-flow-last`; BTC spot the first time).
Members only: guests get a sign-in card and registered/pending accounts a profile link (admins count as members).
The gate is in the page, because the data never passes through our server: the page's script opens the exchanges'
public spot WebSockets in the visitor's browser, and nothing is stored or recorded. The session starts when the
page opens and keeps running in a background tab. Browsers slow background timers (Chrome and Opera to once a
minute), but WebSocket messages keep arriving, so each message drives a once-a-second tick (heatmap column, the zone
the price is in, the open-interest series, Binance futures polls); drawing waits until the tab is shown again.
Drawing is scheduled per panel (21 Dec 2026): a 250 ms loop redraws each panel at its own rate (order book and
Time & Sales 4× a second, CVD, depth, zone flow, funding and liquidations 2×, profile and footprint 1×, TPO,
long/short and open interest every 2 s, options every 4 s) and only while its card is shown and within 200 px of the
screen (`IntersectionObserver`); a card coming back into view is redrawn at once. Live order-book and trade
messages never force a full redraw; user actions, one-off loads and the language or theme changing do. The heatmap,
the liquidation map and the scanner panels skip their redraws off screen the same way. Measured in a local preview
(BTC, desktop, 12 panels): the page's main-thread time fell from 85 ms a second (spot) and 96 ms (futures) to about
10 ms at the top of the page and 40 ms with the order book, CVD, depth and Time & Sales on screen. The order book and
Time & Sales then touch the page only where something changed (each row remembers what it shows; the book's rows
and its ±50 bp balance come from one pass over the venues' books, and the card height comes from a ResizeObserver,
so a redraw never forces a layout): the order book fell from 18 to 5 ms a second and the same view to about 34 ms.

**Inside a personal board (21 Dec 2026, panels as cards).** The page's code is one function, `CREATE(opts)` in
`src/flow/00-head.js` … `62-board.js`: one call is one live flow with its own connections, state and timers. The
page makes one for its address; a personal board makes one per flow it shows, with
`MLMFlowCreate[market]({ root, asset })` (`flow-spot.js` and `flow-futures.js` each add their market; board.html sets
`MLMFlowBoard` first so that they make no flow of their own). There `root` holds a copy of this page's `<main>`
(fetched once from `/flow`): every element is found by the id it had in the copy (`$`, `QA` / `Q1` for queries over
the copy and the panels' cards), so the board can move each panel's card (`c-cvd`, `c-book`, …) into a card of its
own and two flows can share a page. Inside a board all cards start hidden and the board shows the ones it holds
(`api.show(keys)`); hidden cards run no jobs while the connections and the history go on. No layout
(`mlm-flow-layout-*`) and no last asset (`mlm-flow-last`) are kept, the page title and `data-market` stay the board's,
the help dialog moves into the page, and the connections close 3 minutes after the page goes to the background (a
phone locked, the app in the background) and open again, with the history loaded anew, on coming back.
`api.destroy()` stops the connections and clears every repeating timer of that flow. The order book and the volume
profile take their row counts from the board around them (the page's board or the card's, class `one` on phones).
The live flow page itself is unchanged: it keeps running in a background tab. See "Personal board". (Stage 2 put the
whole flow page in a frame, `flow.html?embed=board`; that mode is gone.)

**Source files (21 Dec 2026).** The page's code lives in `src/flow/`, one file per part (venues, session data, each
panel, the scheduler, the lifecycle, the board), joined in name order into one closure by
`scripts/build-flow.mjs` (`npm run flow` in `scripts/`). A file named `*.spot.js` goes only into
`assets/flow-spot.js`, `*.futures.js` only into `assets/flow-futures.js`, every other file into both, so a spot
visitor never downloads the futures venues, liquidation map, funding/open-interest and long/short panels, and a
futures visitor never the spot venues and the Coinbase premium. The build writes the outputs' hashes into
`flow.html`, whose inline loader picks the script with the same rule as the code (the market in the URL, or with no
asset in it the market looked at last). Edit `src/flow/`, never the outputs; CI runs `build-flow.mjs --check`. The
`flow.js` names in this section (`setupBoard`, `HELP`, …) are in those files.

**Panels are defined once (21 Dec 2026).** The file that draws a panel registers it: `panel(key, { card, sizes,
jobs, help, lib })` (`src/flow/21-state.js`). `jobs` are `[rate ms, draw]` pairs the scheduler runs while the card is
on screen; `help` is its section in the help dialog and `lib` the library pages linked there. The layout editor, the
scheduler, the "?" buttons and the help dialog read this list, so a new panel is one file plus its card in
`flow.html` and its place in `DEFAULTS`; the personal board is to use the same list. The help dialog's texts
(`src/flow/help.json`, 22 KB) are no longer in the page's script: the build copies them to `assets/flow-help.json`
and the page fetches them the first time the dialog opens. Each help section now links the library pages of its
panel, footprint, TPO, long/short, basis, options and the Coinbase premium included. Download (gzip): spot 57 → 50 KB,
futures 65 → 59 KB. A tab
the browser freezes or discards (memory/energy saver) stops; keep the site active in the browser's settings or the
page in its own unminimised window.

- **Venues** — Binance (`<sym>@depth@100ms` kept in sync with a 5000-level REST snapshot, `aggTrade`),
  OKX (`books` 400 levels, `trades`), Coinbase Advanced Trade (`level2`, `market_trades`, `heartbeats`;
  `BASE-USD`). Combined by default; one venue can be picked. In the combined book each venue's prices are scaled
  by the first live venue's mid over its own, so the USD book lines up with the USDT books. Coinbase's trade side
  is taken from its own book (at/above the ask = buy). A venue that does not list the asset is marked "not listed".
- **Layout** — a custom board (`setupBoard` in `flow.js`): every panel is a card on a 4-column grid, one unit 360 px
  high. "Edit layout" shows per card a drag handle (⠿, desktop), a size picker limited to the sizes that suit the panel
  (heatmap 2×1…4×2; depth/CVD 1×1…2×2; volume profile, liquidations, zone flow 1×1/1×2/2×1; order book 1×1/1×2/2×2;
  "Gerçekleşen işlemler" (Time & Sales) 1×1…2×2; funding and OI 2×1/2×2/4×1; scanner 2×1…4×2; big trades 1×1…2×2), ↑ ↓ and hide (×); hidden panels can be added
  back, and "Reset to default" restores the default. Holes stay holes (no automatic packing). Since 22 Dec 2026 the
  panels have places on four columns (`x`, `y` in the saved items) and are dragged anywhere a panel fits, a gap
  included; a panel it lands on makes room (README "Card layout"); ↑ ↓ trade places with the panel before or after;
  on two columns a panel dropped on another trades places with it. The layout is kept in
  `localStorage` `mlm-flow-layout-spot` / `-futures`. Defaults — futures: heatmap 3×1 and volume profile 1×1; CVD, depth,
  trades, order book 1×1; liquidations 1×1, zone flow 1×1, funding and OI 2×1; scanner 2×2, big trades 1×2 and market
  context 1×2. Spot: the same first two rows, then zone flow 2×1 and big trades 2×1, then the scanner 3×1 and market
  context 1×2. A saved layout keeps its own sizes. Tablets use 2 columns (wider panels clipped to 2), phones one
  column in the chosen order. The order book and the volume profile show as many rows as their card fits.
- **Order book** — 12 buckets each side (grouping 0.5 bp of the price rounded to 1-2-5 and three larger steps),
  notional per bucket, walls (≥3× the median bucket and ≥half the largest) in bold, buckets inside a Critical
  Zones band striped in the zone's colour, book balance within ±50 bp (narrower when the books do not reach).
- **CVD** — taker buy minus sell volume since the page opened, per 1s/5s/15s/1m bar with the price dashed;
  divergence flag when over the last minute the price moved ≥3 bp one way and the CVD (≥10% of the volume) the
  other. Last 5/15 min buy/sell share.
- **Depth** — cumulative book within ±1% (or as far as every selected book reaches), with the zones shaded;
  bid/ask ratios within ±10 and ±25 bp (only books that reach that far count).
- **Time & Sales** — newest 40 trades with venue, filters ≥2×/≥5×/≥10× the venue's average trade size
  (≥5× highlighted), buy/sell share of the last 200 trades.
- **Zones** — the latest Critical Zones reports of the asset: all timeframes together by default ("All"), or one
  (remembered in `localStorage` `mlm-flow-ztf`). Each zone carries its timeframe (a tag in the context bar, a label on
  the heatmap band); where zones of different timeframes overlap the list is joined ("1D+1W"), the band is drawn
  stronger and order-book/profile rows get an amber stripe. The context bar shows whether the price is inside a
  band and the nearest resistance above and support below.
- **Coinbase premium** — Coinbase USD mid over Binance USDT mid (OKX when Binance is not reachable), in the
  context bar, whatever venue is shown.
- **Flow in the zone** — from the moment the price enters a band (the narrowest one it is in): buys, sells and CVD of
  the shown venues inside it, resting orders inside the band on the zone's side (as far as the books reach), and
  after 30 s a one-line description (buying lifts the price / is absorbed, selling pushes it down / is absorbed,
  balanced within 5% of the volume; ±3 bp counts as a move). It resets when the price leaves the band; the last
  zone stays shown until the next one.
- **Session volume profile** — traded volume per price since the page opened (up to 24 rows, at least the book's
  grouping), the busiest level (POC) highlighted, rows inside a zone striped.

- **Liquidity heatmap** — full width above the other panels, on spot and futures. Every second the resting size of
  the shown venues is summed per price bucket (1 bp of the price, rounded 1-2-5) within ±1% (or as far as the books
  reach) and kept in memory for 60 minutes; nothing is stored. Window 15/30/60 min (30 by default; a younger session
  fills the width), price range ±0.1/0.25/0.5/1% around the price (±5% by default since 2026-12-15, the wide range; −/+ buttons, the wheel in full
  screen), brightness by the 99th percentile of the visible cells, approached gradually so colours do not jump
  between frames (power 0.9, so only clear walls glow; a venue whose book is briefly unusable keeps its last
  column for 15 s; a dark ramp on
  the light theme). A legend under the title explains the marks. **Wide range**: the −/+ steps go on to ±5/10/20/35%; beyond ±1%
  a second, coarser layer is drawn (`sampleWide`): every 10 s, buckets of 0.1% of the price (rounded 1-2-5), as far
  as the books reach up to ±35%, kept for 60 minutes (about 1 MB); power 0.6 there so far walls show next to the
  heavy book near the price; the price line still comes from the 1 s samples; wall marks, big trades and
  liquidations are left out there (they pile up on the price line at that scale).
- **Deeper order book** (2026-12-16): OKX streams 400 levels a side; every 30 s its REST book (`books-full`, 5000
  levels: about ±3% spot, ±1.7% perpetual) fills the prices beyond the stream's edge (`okxDeep`; the stream owns every
  price it sends, `fb`/`fa` remember the far ones). The grouping list runs from 0.005% of the price up to a step whose
  12 rows reach the deepest book on show (capped at ±50%; Coinbase sends its whole book), each option showing its
  reach, and a line under the book gives each venue's reach.
- **Spot vs perpetual CVD** (2026-12-16): the CVD panel's "Spot vs perp" button (`mlm-flow-cvdx`, on by default)
  draws the spot and the perpetual CVD, each on its own scale. The page's own market comes from its venues; the other
  market's trades from trade-only streams (`xStart`: spot Binance aggTrade with the `data-stream.binance.vision`
  fallback, OKX trades, Coinbase Exchange `matches` where the side is the maker's; perpetual Binance `fstream`
  aggTrade, OKX swap trades × ctVal, Bybit publicTrade), open only while the button is on; its pre-open minutes come
  from Binance klines. The sentence under the chart compares each side's net share of its own volume over the bars
  shown with the price move (spot-led / perp-led).
- **Footprint** (2026-12-16; panel `fp`, default 3x1 at the end of the board): the shown venues' trades by candle
  (1, 5 or 15 min) and price, sold with market orders left and bought right, in USD, the busiest row (POC) framed
  gold, each candle's delta and UTC time underneath, a stripe on the price axis for rows in an analysis zone. Kept per
  venue and minute at the volume profile's fine step for 240 minutes; exact from the live trades, and the 60 backfill
  minutes spread evenly between each minute's low and high from the 1-minute data's buy/sell split (minutes without
  one are left out). Rows merge to fit the height; figures show when a row is 11 px high and a column 84 px wide.
- **TPO profile** (2026-12-16; panel `tpo`, default 1x1): today's UTC session from Binance 30-minute klines (spot or
  USDT-M; OKX when Binance cannot be reached), the current period widened by that venue's live trades. Letters A, B,
  … per period on each price row it traded at (blocks when too small), POC gold, the 70 % value area highlighted,
  zone stripes on the axis. Both panels draw only when shown and have help entries (`fp`, `tpo`).
- **Long/short and basis** (futures, 2026-12-16; panel `lsb`, default 2x1): account long/short ratios as published
  every 5 minutes (Binance `globalLongShortAccountRatio`, Bybit `account-ratio`; last 4 h, polled every 5 min): long
  / short share, L/S, the 4-hour change in percentage points and a sparkline. Under it the basis (perpetual mid against
  the first venue's index price, in bp) sampled with the open interest every 5 s, the hour before the page opened from
  Binance's 1-minute `premiumIndexKlines` (dashed). Help entry `lsb`.
- **Options** (2026-12-17, kept; panel `opt`, default 2x1, spot and futures; BTC and ETH only): Deribit and Bybit
  option book summaries, every minute, summed over the venues read (named in the panel head). Deribit is blocked on
  Turkish networks, so it comes through `functions/api/options.js` (`/api/options?currency=BTC`: the book summary
  cut to [instrument, OI, 24 h volume, mark IV %, underlying], cached a minute per location), then directly; Bybit
  `v5/market/tickers?category=option` from the browser. Open interest by strike within ±25 % of the price (puts left,
  calls right, widened to show max pain), max pain, put/call by OI and 24 h volume, ATM IV, call and put walls; an
  expiry picker (default: the largest expiry within 45 days; with "all", max pain and IV use the nearest ≥ 7 days).
  Help entry `opt`. Deribit answers Cloudflare Functions with a 403 block page (seen 2026-12-17 through the function's
  `detail`), so the function brings nothing for now (it answers 200 with `{ error, detail }` and the panel goes on to
  Deribit directly, then Bybit): visitors who reach Deribit (in Turkey only with a VPN) get Deribit + Bybit, others
  Bybit alone. Kept so: a relay outside Cloudflare for such data joins the deferred server plan.
- **Liquidation map** (futures, 2026-12-16; panel `lmap`, 1D/7D/30D kept in `mlm-flow-lmap`): a probability
  estimate of where open positions would be liquidated, worked out in the browser from the open-interest history and
  candles of Bybit, Gate and (where reachable) Binance. The page says only that it is an algorithm's estimate, not
  exchange data; the model itself is not described on the site (user 2026-12-16). Drawn as a heatmap with the live
  price, a profile of the levels still open and the largest level each side; reloaded every 5 minutes.
- **Pointer crosshair** (2026-12-16): on the liquidity heatmap and the liquidation map a dashed line runs from the
  pointer to the price axis, with the price under the pointer boxed on the axis (`trackHover`/`drawCross`).
- **History before the page opened** (2026-12-16): no exchange serves past order books, so the heatmap still fills
  while the page is open; the price, the CVD and the session volume profile are filled at once from each venue's last
  60 one-minute candles (`backfill`; minutes closed before the page opened): Binance spot `/api/v3/klines` (with
  `data-api.binance.vision` as the fallback) and futures `/fapi/v1/klines`, OKX `/api/v5/market/candles`, Coinbase
  `/products/<PID>/candles?granularity=60`, Bybit `/v5/market/kline`. Only Binance carries the taker-buy volume, so
  only its minutes enter the CVD and the 5/15-minute buy/sell shares (on futures, the OKX and Bybit minutes get the
  split of Bitget's 5-minute perpetual taker volume, `/api/v2/mix/market/taker-buy-sell`, an estimate; the spot vs perp
  comparison's perpetual side uses Bybit candles with that split when Binance futures cannot be reached); the others add price and volume (OKX's taker
  statistics refuse browser requests). Each minute is one record before the live seconds; its volume is spread evenly
  between its low and high in the profile. The heatmap draws those closes as a dashed price line joined to the live
  one, its window reaching back to them; the note under the map and the profile's subtitle say so.
- **Zone bands on/off**: a checkbox on "Analysis zone" in the heatmap legend hides the bands and their labels on the
  heatmap (kept in `mlm-flow-heatzones`); the order book's stripes and the zone flow panel stay.
- **Analysis chart behind the map** (2026-12-15): a checkbox "Analysis chart" in the legend (off by default, kept in
  `mlm-flow-heatbg`) draws candles faintly behind the map on its price axis. They follow the "Zone timeframe" choice:
  1H over 7 days, 4H over 30, 1D over 180, 1W over 3 years (that timeframe's candle files, the current file and the
  last three archives); with "All", the strip's 7/30/90 days as 1H / 4H / 12H bars built from the 1-hour candle files. Their time axis
  is their own (dates along the top edge), not the map's minutes; the map is drawn at 70% opacity over them. The
  zone bands stay on top.
- **Height**: the heatmap card is two board rows high by default (3x2; 380 px on phones) so the wide range has room;
  layouts saved before (no `v: 2`) get a one-row heatmap raised to two rows once.
- **Volume profile strip** on the heatmap: its own column between the map and the price axis (9% of the width,
  48–110 px), on the map's price axis, bars from the right, the busiest visible bucket (POC) brighter, its price
  boxed on the axis in the accent colour (left out where it would cover the current price's box). Up to ±1%: the
  session's traded volume of the shown venues (the profile panel's data, venue prices scaled like the book). On the
  wide range: the last 7/30/90 days (30 by default, `mlm-flow-vpdays`; buttons under the map) from the site's 1-hour
  candles (`data.marketlevelmap.com/candles/<PAIR>/1h/`: latest plus the last three monthly archives, loaded once on
  the first wide view), each hour's volume spread evenly between its low and high in the wide layer's buckets — an
  approximation, Binance spot volume only. Assets without candle files say so. A line under the map gives how far
  each shown venue's book reached at the last sample ("Coinbase ±35%+ · Binance ±4.2% · OKX ±0.3%"): on spot only
  Coinbase (full level2 book) and partly Binance (5000-level snapshot plus updates) reach far; futures books
  (1000/400/500 levels) stay near the price. On top: the price line, big trades (≥5× the venue's running average, circles), liquidations on futures
  (squares) and the Critical Zones bands. "Full screen" uses the Fullscreen API, else a fixed overlay.
- **Wall marks** on the heatmap (`detectWalls`): a wall is a bucket with ≥5× the median resting size within ±0.5%.
  Pulled (×): a wall within ±0.15% of the price shrinks by ≥70% in 3 s while <30% of the drop traded there and the
  price has not reached it. Absorption (◆): the price is within 2 buckets of a wall; over 10 s at least half the
  wall's size traded into it, yet it keeps ≥70% of its size. One mark per bucket and kind every 30 s.
- **Save PNG** — a 1600×900 image in the page's theme: title (asset, spot/futures, venues, UTC time), the context
  line, the heatmap, CVD and depth as drawn, and the key figures (zone flow, buy/sell; futures: OI, liquidations).
- **How to read** — sections link to the library's **Order flow** pages (`content/library/concepts`: order-book,
  cvd, liquidity-heatmap, funding-rate, open-interest, liquidations; and volume-profile). Otherwise:
   a button next to the title and a "?" on every panel open one dialog (`HELP` in `flow.js`, TR/EN)
  with a section per panel (what it shows, how to read it); a panel's "?" opens it at that section. Futures-only
  sections show on futures, the Coinbase premium on spot.
- **Spot | Futures** — the switch at the top reloads the page with `&market=futures` (a new session). On futures, a Binance
  feed with no book and no funding after 20 s is marked unavailable, so the combined view runs on OKX and Bybit. Futures uses
  USDT perpetuals of Binance (USD-M: `aggTrade`, `markPrice@1s`, `forceOrder` on `fstream.binance.com/market/ws`,
  top-20 `depth20@100ms` on `/public/ws` plus a 1000-level REST snapshot every 5 s beyond it, open interest from
  `/fapi/v1/openInterest` every 5 s, funding interval from `/fapi/v1/fundingInfo`), OKX (`<BASE>-USDT-SWAP`; sizes
  × `ctVal` from `/api/v5/public/instruments`; `books`, `trades`, `open-interest`, `funding-rate`, `index-tickers`,
  `liquidation-orders`) and Bybit linear (`orderbook.1000`, `publicTrade`, `tickers`, `allLiquidation`). Every spot
  panel works the same on futures data; on top of them:
  - context bar: funding (open-interest weighted average of the shown venues), countdown to the next funding, total
    open interest (coin and $), its change since the page opened, basis (perp mid − index price; Binance, else Bybit,
    else OKX index). The Coinbase premium is spot only.
  - **Funding and open interest** — per venue: funding, annualised (by the venue's interval, 8 h when unknown),
    open interest and its session change; the session's open interest and price (sampled every 5 s); after 5 min a
    one-line description of the last 5 min (OI change under 0.1% counts as flat).
  - **Liquidations** — the venues' public liquidation feeds (long = forced sell, red; short = forced buy, green),
    long/short totals of the last 15 min, ≥$100K highlighted. Exchanges publish only part of them (Binance at most one
    per second per symbol), so totals are a floor; the page says so.

## Flow summary

Removed (21 Dec 2026, code cleanup): the analysis page's live flow card (`assets/flow-mini.js`) was taken off the
page on 14 Dec 2026 and the file deleted on 21 Dec; the live flow page (`/flow`) covers it.

## Zone scanner

The scanner lives in the live flow page as two panels (`assets/scanner.js`): **Scanner** (`#c-scan`) and **Big trades**
(`#c-big`). `/scanner` (`scanner.html`) only forwards to `/flow`, keeping `?market=futures`, so old links keep working;
the menu no longer lists it. Since 29 Nov 2026 the scanner lists every crypto asset with candles (the candle index; tokenized stocks left out):
an asset without a Critical Zones analysis on the chosen timeframe shows "No analysis" and no alarm bell, its flow
and futures columns still filled. The panels follow the flow page's spot/futures mode, and a row or big trade opens the
live flow of that asset in the same mode. **Hidden panels listen to nothing:** `flow.js` calls
`MLMScanner.setActive(scannerShown, bigShown)` after every layout change; the price feed (`MarketFeed`, with `stop()`)
and the futures sockets run only while the Scanner panel is shown, the trade stream while either panel is (it feeds both
the big trades and the flow column). The page says so under the panels; zone alarms therefore ring only while the
Scanner panel is shown. Saved alarms (`localStorage` `mlm-zone-alarms`) and the zone timeframe (`mlm-scanner-tf`) are
kept from the old page.

Scanner panel: every asset with a Critical Zones report on the chosen timeframe (4H/1D/1W, as published): live price
(`assets/market-feed.js`), status (inside the support/resistance zone, within 1% of the nearest resistance/support,
between zones), the 5-minute buy/sell share, then on spot a position bar and the nearest resistance and support, on
futures funding, open interest, its 1-hour change and liquidations. Rows are sorted by closeness; a column title sorts
by it.

- **Alarms** — the bell on a row: ring when the price enters a zone and/or leaves one (per asset and timeframe); a
  card on the page and, when allowed, a browser notification. Nothing is sent to our server.
- **Big trades** — Binance `aggTrade` for every USDT asset in one public stream (`data-stream.binance.vision`, else
  `stream.binance.com`; on futures the futures stream). aggTrades of one taker order (same time and side) are added up
  first; a print is listed when it is at least 5×/10×/20× (chosen) the asset's average print of the last 500 and at
  least $10K.
- **Futures** — Binance USD-M figures: funding (annualised under it), open interest ($; `/fapi/v1/openInterest` every
  minute × mark price) and its 1-hour change (`/futures/data/openInterestHist`, else the page's own minute samples,
  marked "session"), liquidations of the last 15 min (`<sym>@markPrice@1s` and `<sym>@forceOrder` per asset in one
  socket on `fstream.binance.com/market/ws`). **Rule:** when Binance futures sends no funding within 10 s, the panel
  switches to OKX USDT swaps and says so (`funding-rate`, `mark-price`, `trades`, `liquidation-orders`,
  `/api/v5/public/open-interest`, `rubik/stat/contracts/open-interest-history`). Assets without an OKX swap show "—".

## Market map page

`market-map.html` (`/market-map`), Turkish name "Piyasa haritası", in the site header right after "Market" on every
page (the library generator and the static about, guide and privacy pages included) (28 Nov 2026). It replaced the
weekly outlook page: `/weekly` and `/weekly.html` answer 301 to `/market-map#ozet` (`functions/_middleware.js`,
the query kept; the admin social desk embeds `market-map.html?embed=1`). Since 30 Nov 2026 the page is a report of the
market as a whole (the heat map and breadth card stay on the home page only; "Levels and structure" was removed, as it
repeated the home table and was half empty early in each week). `/weekly` now lands on `#ozet`.
Closed-period answers (`/api/closed-changes`) say `complete` (1 Dec 2026, `&v=4`): the heat map keeps its copy for the
day only when every part is complete, else asks again every 2 minutes (an incomplete answer is kept at the edge 2 minutes, 13 Dec 2026; was 10). Before, a copy loaded before the morning's
candle upload (tokenized stocks still empty) was kept all day and the "Yesterday" and "Last week" tabs showed "–" for
the tokenized stocks.
 Sections, with
in-page links at the top:
1. **Week summary** (`#ozet`): plain sentences with context, each left out when its figures are missing: last week's
   BTC and ETH change, how much of the market rose or fell and BTC since the start of the month
   (`/api/closed-changes`, candles); how many crypto assets close above their 200-day average now and a month ago;
   how many coins did worse than BTC over 30 days and the three best and worst; BTC's typical daily move and whether
   that is calm, usual or rough for its last year; the BTC ETF flows with the run of same-direction days, the five-day
   sum, its share of the funds' assets and either "largest of the past three months" or a typical five days for
   comparison (`/api/etf-flows?asset=BTC` and `ETH`, 349 days of history); what the market prices for the next Fed
   meeting, worded by probability (≥90% almost certain, ≥65% likely, else most likely but far from certain).
   Descriptions only.
   **Archive** (1 Dec 2026): an admin's browser saves the last closed week's summary once, in Turkish and English, when
   the daily candles reach that week's Sunday and are at most three days past it (the candle figures are then worked
   out as of that Sunday, the ETF flows up to it); `POST /api/week-summary` (admin only, `functions/api/week-summary.js`,
   D1 `snapshots` key `week-summary:<Monday>`, an existing week is kept). The saved weeks are read on the Archive page,
   tab "Week summaries" (`archive?view=summaries`, `&week=YYYY-MM-DD` opens one; `GET /api/week-summary`, `?week=` for
   one), each opening in place with the day it was written and "Copy text". The section on the market map has
   "Copy text" (title, the sentences, the note and the address as plain text) and an "Archive" link instead of
   "Download image"; the admin social desk's "Weekly outlook" post copies that text. A week in which no admin opens
   the page is not saved (the December Worker can take this over).
2. **Relative strength map** (`#rotasyon`): each crypto asset, x = 30-day change against BTC, y = 7-day change
   against BTC ((1 + asset) / (1 + BTC) − 1); quadrants leading / weakening / lagging / improving. One coin is
   followed: its position 3, 2 and 1 weeks ago and today joined by arrows, and the same four steps told in words
   under the map. The followed coin is picked from a list or by clicking a dot (kept in `mlm-rot-coin`); until then
   the coin whose path moved most. Round tick values; labels placed where they overlap nothing.
3. **Performance** (`#performans`): as before (below).
4. **Volatility** (`#oynaklik`): per asset, in plain daily terms (the annualised figures were dropped on 30 Nov 2026,
   as "116%" read as a price change): a usual day over the last 30 days and over the last 3 months (± the standard
   deviation of daily changes), the roughest single day of the last 30 days with its date, and how far apart the
   lowest and highest daily close of those 30 days are; grouped crypto / gold / tokenized stocks (weekdays only), and
   where today's usual day stands in the asset's own last year (calm below the 25th percentile, rough above the 75th;
   needs 120 days). Tokenized stocks are left out (1 Dec 2026): their on-chain token prices may not follow the real
   shares; to be compared with real share prices (SoSoValue) first. The roughest day shows the close before and after; the close range shows the lowest and highest
   close with their days (short headers: "Daily (30 days)", "L–H close"; Turkish ED/EY; cells centred). About ten rows show at once, the rest scroll (sticky header and asset column); the image
   download opens the whole table (`data-png-expand=".mr-vscroll"`). Kept on trial: to be removed if it still says
   too little.
5. **ETF flows** (`#etf`), 6. **Fed and inflation** (`#fed`), 7. **Market context** (`#genel`), 8. **Monthly returns**
   (`#getiriler`), as before (below).
Page order (30 Nov 2026): week summary, market context, relative strength, ETF flows, performance, monthly returns,
volatility, Fed and inflation.
**Stablecoins** (`#stabil`, 1 Dec 2026, before ETF flows): `GET /api/stablecoins` (`functions/api/stablecoins.js`):
SoSoValue's "stablecoin_total_market_cap" (total and per coin) and "fiat_backed_stablecoins_usd_pegged_mcap_net_inflows"
(daily net inflow into fiat-backed USD coins above $100M), 2 requests from the shared minute budget, stored in D1
(`stablecoins:v1`, the history only grows), refreshed when older than 6 hours. The section: total value and its 7-day,
30-day and 1-year change, the fiat-backed net inflow of 7 and 30 days, the total value line (hover row), the daily net
inflow bars of the last 90 days and the coins with value, share and 30-day change; a note explains how to read it,
credit SoSoValue (drawn by `assets/stable-card.js`, "Site section modules"). The week summary adds a sentence (total value, 30-day change, 7-day net inflow; for an archived
week as of its Sunday).
Breadth over time and the correlation table were tried on 30 Nov 2026 and removed the same day (breadth told too
little; performance already shows how assets move against BTC).
Sections 1, 2 and 4 are `assets/market-report.js`: in the browser, from the site's daily candle files (this year's
and last year's, about 70 small files), so nothing waits on a server build; the date of the last daily candle is
shown. Every section has "Download image" (`data-png`). The admin social desk's "Weekly outlook" post copies the week summary's text (`#ozet .mr-copy`).

Earlier sections, kept as they were:
- **Monthly returns** (`#getiriler`): `returns.html?embed=1` in a frame that takes its content's height and follows
   the page's language and theme (embed mode: no header, footer, side padding, background or risk notice dialog;
   `disclaimer.js` skips the dialog in embed mode). `/returns` stays a page of its own.
- **Fed and inflation** (`#fed`): the card moved here from the weekly events page, which keeps the one-line summary;
   the summary lines link `market-map#fed`.
- **ETF flows** (`#etf`): BTC, ETH and the other coins together: the latest US trading day's net flow, the five
   days' sum and five bars (each box on its own scale), from `/api/etf-flows?asset=ALL`, linking to `/etf`.
- **Performance** (`#performans`): every crypto asset (PAXG left out; tokenized stocks on their own tab) over 1 week, 1 month,
   3 months and 1 year: from the close N days ago (`back.d7/d30/d90/d365` of `/api/closed-changes`, which now also
   reads last year's daily file) to the live price (MLMQuotes, else the last close); "vs BTC" (default) or in dollars
   (kept in `mlm-perf-mode`); BTC first, in dollars, as the reference; sortable by a column (1 month, descending, by
   default); colour full at 10 / 20 / 40 / 80 %.
   Tokenized stocks tab (16 Dec 2026; "Crypto" / "Tokenized stocks", kept in `mlm-perf-group`): the same columns for
   the tokenized stocks from the same `back` closes, always in dollars (the BTC switch hidden, no reference row); the
   closes are the token's daily closes (it trades around the clock), not the exchange's. Shown only when there are any. A column with no figure in any row is left out (no stock has a year yet).
   Macro and commodities tab (16 Dec 2026; `macro` in `mlm-perf-group`): DXY, US 10Y yield, S&P 500 and Nasdaq 100
   futures, gold, silver from `/api/closed-changes?part=macro` (now Yahoo `range=2y`; each item also carries `last`, the
   latest session's close, live while it trades, and `back`, the close of the last session that began before today − N
   days; cache key v5). Changes in % from `back` to `last`; the yield in basis points. No BTC switch.
- **Market context** (`#genel`): the card moved here from the home page (`data-mctx="card"`, two columns).

 The closed-period requests carry `&v=3` (a new URL each time their content grows,
so a browser copy cached until midnight from before is not used: on 28 Nov the EMA rows of the breadth stayed hidden
for a visitor whose browser held the morning's answer).

The heat map and the breadth are one module, `assets/heatmap.js`, used by both pages: it fills the element with
`data-heatmap` (optional `data-more-href`: a link at the bottom; the home page links this page there), brings its own
styles and words and reads live figures from `window.MLMQuotes`. The home page's market table provides it; on this page
`assets/quotes.js` does (every catalog asset: MarketFeed for crypto, OnchainFeed for tokenized stocks, levels.json for
the DO / WO / MO / ATH key levels).

The home page no longer has the market context card or a weekly outlook link; its events card is full width.
Header: the two-row header now starts below 1320 px (was 1180), so the longer menu never overflows.

## Section images

**Brand row** (1 Dec 2026, as on the monthly returns image): every downloaded image ends with a thin line and a row
with the logo at the left and "marketlevelmap.com · Sinyal değil, harita / Charts, not signals" at the right
(`assets/brand-mark.js`, `window.MLMBrand`: the white-lettered logo `MarketLevelMap-mark-reverse.svg` on dark images,
the coloured `MarketLevelMap-mark-color.svg` on light ones). Section images put the date in front of the words; the
analysis page's chart images (chart, and chart with tables) have the row under the times line instead of the old
"MarketLevelMap / marketlevelmap.com" text at the top right.

`assets/section-png.js` (29 Nov 2026): a "Download image / Görseli indir" button for every section marked
`data-png="<name>"` (optional `data-png-slot`: where the button goes; else top right). On the market map page: the map
with the breadth (`market-map`, in the map's header), Fed and inflation (`fed-inflation`), ETF flows (`etf-flows`),
performance (`performance`) and market context (`market-context`); "Levels and structure" and the monthly returns
keep their own drawn PNGs. A click draws the section as it is on screen (current theme, twice the screen size) with a
line "MarketLevelMap · marketlevelmap.com · date" under it, without the buttons and ⓘ icons, as
`marketlevelmap-<name>-<date>.png`; a section without its own background gets a 24 px frame (measured on the page with
the frame on, so nothing is cut). The drawing uses html-to-image 1.11.11 (the browser's own rendering through SVG; it
handles the site's CSS variables and color-mix), kept with the site in `assets/vendor/` (MIT, licence file beside it)
and loaded on the first click only. A section its script
rebuilds (the Fed card) gets its button back.

**More pages (29 Nov 2026):**
- ETF flows (`etf.html`): the tiles and the chart (`#ef-main`, "ETF flows · BTC · Daily" as the title, button in the
  asset/period bar) and the fund table (`#ef-funds-box`, its own button).
- Multi view: the whole grid of charts, each chart's asset and timeframe in the title (members only; the button is in
  the layout bar, hidden with it for guests).
- Live flow: the heatmap's button (formerly "Save PNG", a 1600×900 picture with the depth and key figures) now draws
  the heatmap, the volume profile and the CVD together, each where it is on the board (hidden panels left out), titled
  with the asset, market, exchanges and time. The scanner panel has its own button; its table is drawn whole (all
  rows, `data-png-expand`), without the alarm bells. The depth, the trades, the order book, the flow in the zone and
  the big trades are not drawn.
- Module options added for these: `data-png-slot="#id"` (a button outside the section), a title (`data-png-title` /
  `pngTitle()`), `data-png-skip` (an element left out), `data-png-expand`, `data-png-small`, and grid or flex
  sections (the multi view grid, the heat map card) drawn alone with the title and brand line painted around them
  (`SectionPng.shootMany`). Pixel ratio: at least 2 (up to 3 on sharper screens).

**Live flow, 29 Nov 2026:** the market context panel is gone from the board (a saved layout that still names it simply
skips it; the spot default gives the scanner the full width, the futures default gives the big trades 2×2). The
market context stays on the market map page.

## Third-party libraries (kept with the site)

Since 29 Nov 2026 no page loads code from another host: the two outside libraries are copies in `assets/vendor/`,
each with its licence file beside it, byte for byte the npm release (checked with sha256):
- `lightweight-charts-5.2.1.standalone.production.js` (TradingView Lightweight Charts, Apache 2.0,
  `lightweight-charts.LICENSE`; its own licence header kept), loaded by `assets/live-chart.js` (analysis page, multi
  view) and `etf.html`. Before, from unpkg: a visitor whose network blocked unpkg saw no charts.
- `html-to-image-1.11.11.js` (MIT, `html-to-image.LICENSE`), loaded by `assets/section-png.js` on the first click.
The privacy pages say the chart libraries are served by the site. To update one: put the new release's file next to
the old with its version in the name, change the path, keep the licence file.

## Asset logos

Since 28 Dec 2026 an asset's round icon is its logo instead of a coloured badge with its ticker: the market table, the
analysis page's heading, the asset search window and the watchlist. One module draws it (`assets/asset-logo.js`,
`AssetLogo.paint(element, symbol)`); the file is `assets/coins/<ticker>.svg` with the site's ticker (`BTC.svg`,
`NVDAc.svg` for a tokenized stock). While the file loads, and for an asset without one, the badge stays, so a new asset
needs no code: put its file in the folder (square, 24×24 box, background to the edges; the page crops it to a circle).
The ticker stands beside the name (under it on phones), left out where the name is the ticker.

Sources: web3icons (MIT, `assets/coins/web3icons.LICENSE`) for the crypto assets except HYPE (Hyperliquid's brand kit),
ENA (ethena.fi) and TAO (Bittensor's media kit; the web3icons file shows another mark); gilbarbara/logos (CC0) for AAPLc,
GOOGLc, MSFTc, METAc; simple-icons (CC0) for NVDAc, AMDc, MSTRc, SPCXc, TSLAc, ANTc; Bootstrap Icons (MIT,
`assets/coins/bootstrap-icons.LICENSE`) for AMZNc. DOGE's white background was made gold. The licences cover the
drawings; the marks belong to their owners. Before the site opens to the public: a line saying so in the footer, and a
look at the owners' rules (Hyperliquid asks for a ™/® marking).

## Back to top

`assets/to-top.js` (28 Nov 2026): a round ↑ button at the bottom right that appears once a page has been scrolled
more than about one and a half screens and brings it back to the top (smoothly, unless the visitor prefers reduced
motion; focus goes to the page's first heading). Label "Sayfanın başına dön" / "Back to top" with the page language;
not in embedded pages (`html.embed`). On the market map, home, analysis, weekly events, ETF, archive and monthly
returns pages and every library page (the generator adds it).

## Market heat map

The top of the home page (`index.html`, `#hm-card`), Turkish name "Piyasa haritası": every asset as a tile coloured
by its change, in three blocks: crypto (left, the tallest), tokenized stocks and macro and commodities (right, one
above the other; macro alone when there are no tokens). Phones stack the three blocks. PAXG is left out (gold is in
the macro block).

- **Views (tabs):** "Live / Canlı", "Yesterday / Dün" (the default), "Last week / Geçen hafta", "Last month /
  Geçen ay"; the choice is kept in this browser (`mlm-heatmap-view`). The range is written out: "Dün · 27 Kas (UTC
  günü, açılıştan kapanışa)", "47. hafta · 16 Kas – 22 Kas" (ISO week number), "Ekim 2026".
  - Live: crypto and tokenized stocks against their price 24 hours ago, from the market table's own feeds
    (`window.MLMQuotes`, filled by the table script); macro from `GET /api/macro-change` (the current session against
    the previous close; edge cache 5 minutes, asked again every 5 minutes). Updated at most once a second.
  - Yesterday, last week, last month: the last CLOSED UTC day, week (Monday–Sunday) and month, open to close, from
    `GET /api/closed-changes?part=0|1|2|macro` (`functions/api/closed-changes.js`). The same for everyone all day:
    kept at the edge until the next UTC midnight once complete (else 10 minutes) and in this browser for the day
    (`mlm-heatmap-closed`), so the tabs show at once. Crypto and tokens from the public daily candles (a period
    counts only when its first and last day are there; crypto falls back to OKX's closed UTC candle, tokens show "–"
    until the upload; a pair listed after a period began has no value for it). The pairs come in three parts
    (i % 3 of the name-sorted list) because a Function may make only about 50 outside requests. Macro: Yahoo daily
    candles: the last session finished before today (over a weekend Friday; the tile's title names the day), and the
    sessions of last week and last month, first open to last close; the yield in basis points.
  - **At once:** until the feeds answer, Live is drawn from the figures it showed last in this browser
    (`mlm-heatmap-last`: the quotes and the macro figures, saved at most every 10 seconds; used when at most an hour
    old and of the same UTC day).
  - The weekly outlook page (`weekly.html`) is linked under the map.
- **Tile size:** square root of the asset's 24-hour USD volume (USDC volume for tokens), so BTC and ETH are the big
  tiles and the small coins stay readable; an asset without volume yet gets a third of the median's size, and no tile
  is smaller than about 46×34 px (1600 px²) so its name always fits; a tall narrow tile writes its name upwards. The sizes
  are measured again at most once a minute (at once when a volume first arrives) so the tiles do not jump; both
  views use the same sizes. Macro tiles are all the same size. Layout: squarified treemap (`assets/treemap.js`,
  `Treemap.layout(weights, width, height)`).
- **Colours:** green / red, full at 5 % (Live, Yesterday), 10 % (Last week), 20 % (Last month) for assets, a fifth of that for
  macro, 10 / 10 / 25 / 50 bp for the yield.
  The label and the value are sized to the tile and dropped when they do not fit; the tile's title has the name, the
  change and the 24 h volume. A tile opens the asset's analysis page (1D; tokens 4H). The ⓘ beside the title explains
  all this.

## Market breadth

Under the home page's heat map (`#br`), Turkish name "Piyasa genişliği" (28 Nov 2026): of the crypto assets followed
here (the heat map's, PAXG left out; tokenized stocks not counted), how many stand above each reference at the live
price, as "n/of" with a bar: up over 24 hours; above the current day's, week's and month's open (UTC; the market
table's feeds, else the DO / WO / MO key levels); above the EMA20, EMA50 and EMA200 of the last closed daily candle
(`ema` from `/api/closed-changes`, read from the daily candle files it already fetches); within 25% of the ATH
(levels.json). A row shows only when at least 60% of the assets (and 5) have the figure. Descriptive: whether a move
is broad or carried by a few assets. The ⓘ explains it.

**Heat map "vs BTC" / "BTC'ye göre"** (same day): a toggle beside the tabs; the crypto tiles then show
(1 + change) / (1 + BTC's change) − 1 for the chosen tab (BTC is 0), tokenized stocks and macro stay in dollars; the
range line says "· vs BTC". Kept in this browser (`mlm-heatmap-vsbtc`). The closed periods saved in the browser carry
`v: 2` (with the EMAs); an older copy is fetched again.

## Weekly outlook

Removed (21 Dec 2026, code cleanup): the weekly outlook (`GET /api/weekly`, `functions/api/weekly.js`) had no page
calling it since the market map page took its place (`/weekly` redirects to `/market-map#ozet`, `functions/_middleware.js`).
Its shared parts moved to `functions/_shared/snapshots.js`: `readSnapshot` / `writeSnapshot` (D1 `USERS_DB`, table
`snapshots`, one JSON answer per key) and the macro list `MACRO` / `YAHOO_HEADERS`, used by the ETF flows, Fed, stablecoins,
week summary, share check, closed changes, macro change and publication Functions. Old `weekly:*` rows in
`snapshots` are no longer read.

## Assets without analysis

Marks (1 Dec 2026): on the analysis page a timeframe tab without a published analysis is dimmed with a small "none /
yok" badge (title: no analysis published for this timeframe), and the Critical Zones button says "no analysis / analiz
yok" when the asset has no Critical Zones analysis on any timeframe. The note "No analysis has been published for this timeframe" was dropped then (the tab says it);
the note for an asset without any analysis stays (its method buttons are hidden).

Every asset with candles on the data host is on the site, with or without a published analysis (decided 25 Nov 2026;
the same for crypto and tokenized stocks: uploading an asset's candles is enough). The list comes from
`candles/index.json` (`MarketUI.catalog()`: pair → its 1H/4H/1D/1W timeframes); the active publication only says which
have an analysis.

- **Market table:** all of them in today's order (crypto by popularity, PAXG last, then tokenized stocks
  alphabetically); a "With analysis" / "Analizli" filter (the filter row scrolls inside itself on phones). No tags
  beside the names. In the asset cell: star, type (KR / TH, in English CR / TS, the full name as the title, fixed
  width), logo (see "Asset logos"), name, ticker. The last two columns are "7 days" (the sparkline;
  not on phones) and "Analysis": its icon is there only for assets with an analysis (`tr.no-analysis` hides it; marked
  only when the list of analyses was read); every row still opens the asset's page.
- **Height:** the table's box is as tall as its header and ten rows (`fitHeight`, measured after the rows and their
  figures are in, on filters, searches and resizes); the header stays at the top while the rows scroll inside; ten
  rows or fewer and the box fits them. Phones keep the sideways scroll (the asset column stays at the left).
- **Analysis page, chart only:** an asset with candles but no analysis opens with one row per timeframe with candles
  (`chartOnlyRows`): chart, key levels, volume profile, indicators, live price, a "No analysis has been published for
  this asset yet" line; no method switch, no analysis date. Every asset shows every timeframe with candles: an
  analysed asset gets chart-only rows for the timeframes without a Critical Zones analysis ("No analysis has been
  published for this timeframe"). Price Action only where a PA analysis exists and the viewer may see it. Search,
  watchlist, price band, in-place asset switch and the live flow's asset list (crypto only) list them.
- **Weekly outlook:** every pair with weekly candles (PAXG still left out), `noAnalysis: true` on those without one;
  a pair whose daily candles start after last week began is `newListing` (no last-week change: its weekly candle would
  cover only a few days) and does not keep the snapshot "incomplete".
- Not for them: multi view, zone scanner, social planner (they need zones).

## Info tips

Explanatory notes are folded behind a small ⓘ button (`assets/info-tip.js`): tap or click opens a box (on a mouse also
hover), tap again, outside or Escape closes it. A note marked `data-tip` is moved into the box; `data-tip="<selector>"`
puts the button at the end of that element (headings whose text sits in a `<span data-i18n>` so a language switch
keeps the button), an empty `data-tip` puts the button (with "Explanation" / "Açıklama") in the note's place. The open
box is moved to the top of the page (a transformed ancestor would misplace a fixed box) and back when closed, so the
pages' own code still finds the note; a hidden note hides its button.

- Folded: market table note (beside "Market table"), tokenized stock note (behind a one-line summary that stays in
  view, home and analysis page), the analysis page's Structure, Indicators and Volume profile explanations (beside
  their titles), the ETF page's note (the source "Data: SoSoValue" stays in view), the table notes of the weekly
  outlook, multi view, monthly returns and weekly events, and the live flow page's explanations.
- Left in view: legal notices (footers, the disclaimer), lines with an as-of date or data state (key levels, FVG,
  structure state), warnings (notifications off), live values.

## Tokenized stocks

Coinbase's tokenized US stocks on Base (NVDAc, AAPLc…), candles made by the local program from on-chain swaps
(`source: "ONCHAIN_BASE_DEX"`, `calendar: "XNYS"`, field 9 of every row = USDC volume). A pair `<TICKER>CUSDC` (e.g.
`NVDACUSDC`) is a tokenized stock everywhere on the site (`MarketUI.isTokenized`, `category`): shown as `NVDAc`, named
after the company (`MarketUI` `STOCKS`), listed after crypto (crypto by popularity, PAXG last, then tokens
alphabetically). Analyses: Critical Zones only, 1H and 4H, published as `CZ_MIN:<PAIR>:<tf>` (read as `cz`).
Descriptive wording: the price is the token's on-chain price, not the exchange price.

- **Live price:** `GET /api/onchain-price?symbols=NVDACUSDC,AAPLCUSDC` (`functions/api/onchain-price.js`) reads the
  main pool's `slot0` on Base (mainnet.base.org, else publicnode; no data licence needed). Pools come from
  `candles/<PAIR>/pools.json` (local program; schema below); without it, when no pool answers, or when the pool price
  is more than 15% from a candle younger than 6 hours, the price is the last 1H close (`source: "candle"`). All pools of
  all requested pairs are read in ONE `eth_call` through Multicall3 (`0xcA11…CA11`, `aggregate3`, failures allowed per
  pool; the next endpoint only when the whole call fails): separate and batched calls from Cloudflare were partly
  refused. Up to 20 pairs a request. 24 h open,
  high, low and USDC volume from the 1H files. Edge cache 20 s. `assets/onchain-feed.js` polls it every 30 s while
  the page is visible and gives MarketFeed-shaped data.
- **Market table:** Crypto / Tokenized stocks filters; a "Tokenized stock" tag; opens from `levels.json` keyLevels;
  no yearly open for tokens (data starts Aug 2026); their highest is **LH** (Listed High, `levels.json` keyLevels
  `{ code: "LH", price, time, since }`, in place of ATH, never both): the ATH column shows it with an "LH" tag and the
  title "LH: highest since <since> · on <date of time>"; the analysis page's key levels list it as LH ("Highest since
  18 Aug 2026 · on 6 Oct 2026"; Turkish "18 Ağu 2026'dan beri en yüksek", `MarketUI.since`) and never ATH or YO; the
  weekly outlook measures the "ATH" distance from LH (`athCode: "LH"`, labelled). Until a file carries LH: "–"; a note under the table; the price's title says
  pool price or last candle close and when.
- **Weekly outlook:** tokens are their own group (tiles under "Tokenized stocks", rows after a heading), monthly-open
  distance only, link to 4H; the home card lists them last.
- **Analysis page:** search window and watchlist get All / Crypto / Tokenized stocks chips (shared) and a tag on token
  rows; a note under the title; the chart takes no Binance klines or stream for tokens (status `onchain`): the page's
  on-chain price draws the price line and, when it follows the last uploaded candle directly, the forming candle;
  volume bars and the volume profile use the real USDC volume (field 9); faint full-height bands mark the candles that
  overlap the US market session (NYSE and Nasdaq keep the same hours; `candles/_sessions/XNYS.json`; nights, weekends and holidays stay plain), labelled "Shaded:
  US market open" in the price pane, switchable under Indicators ("US market session hours", `sess` in `mlm-indicators-v1`,
  default on, also for guests). Flow summary and the live-flow link stay hidden (USDT only);
  alarms and the monthly-returns link are off for tokens.
- **Members only on every timeframe** (1D included, Price Action too): `isOpenEntry` is false for a tokenized pair
  (`isTokenizedPair`, functions/api/auth), so guests get them locked and their reports without zones; their Price Action
  structure is not used in the public weekly outlook; the social planner leaves them out.
- **Left out for now:** live flow, zone scanner, alarms, monthly returns, the social planner.
  Multi view shows them (chart only, on-chain price).
- **pools.json** (local program, next to the candles):
  `{ "schemaVersion": "marketlevelmap-onchain-pools-v1", "pair": "NVDACUSDC", "chainId": 8453, "token": { "address", "decimals" },
  "quote": { "address", "decimals", "symbol": "USDC" }, "pools": [ { "address", "kind": "v3" } ], "updatedAt" }` — main
  pool first (at most 3 are tried); only `kind: "v3"` (Uniswap v3 and its forks, Aerodrome Slipstream) is read.

### Share check (1 Dec 2026)

`GET /api/share-check` (`functions/api/share-check.js`) compares each tokenized stock with its real share: the real
share's official daily close (SoSoValue v3 daily candles, 9 requests from the shared minute budget) against the close
of the token's hourly candle ending at 16:00 New York time (the site's hourly candle files, this month's and last
month's). Over the last 20 trading days it gives the mean and largest difference, the last one, and `flagged` when a
day was more than 1% off. Stored in D1 (`share-check:v2`), refreshed every 12 hours. Anthropic and SpaceX have no listed
share. The first comparison (probe parts 8 and 9, Aug–Nov 2026): eight tokens were 0.06–0.10% off their shares on
average and never above 0.6%; AMD (listed on Base on 2 Oct) stuck for days in its first two weeks (up to 11% off) and
was 3.3% off on 5 Nov. A flagged token gets ⚠ in the market map's volatility table (tokenized stocks are back in it)
and a warning under the stock note on the analysis page.

## ETF flows

`etf.html` (`/etf`): daily net inflows and outflows of the US spot crypto ETFs of ten assets (BTC, ETH, SOL, XRP, LTC,
HBAR, DOGE, LINK, AVAX, DOT: every US asset SoSoValue lists; buttons that wrap on phones; `?a=SOL` opens one; Daily /
Weekly / Monthly). Tiles: the latest day's net flow, the last five trading days, total net assets,
cumulative net inflow. Chart (Lightweight Charts): net flow bars (green in, red out; left scale), total net assets
(line; right scale) and the asset's daily close from the public candle files (orange; own hidden scale; LTC, HBAR, LINK and DOT have no candle files, so no price line), on US trading
days only; weekly and monthly views add the flows up and take the bucket's last assets and price; the legend follows
the crosshair. Under it, each fund's latest day (net flow, net assets, premium/discount, total), sorted by assets; a
fund that has not reported that day shows "–"; while an asset's fund table is not fetched yet a short note says so.
An asset that cannot be loaded hides the previous asset's figures and shows the error. Credited "Data: SoSoValue"; descriptive only.

- **Links:** "ETF flows" / "ETF akışları" in the site header after "Multi view" (every page, the library generator
  included), and, until 28 Nov 2026, on the home page a small "ETF flows" card (removed from the home page at the owner's
  request; the `/etf` page is unchanged): the latest US trading day's net flow of the BTC and ETH ETFs and an "Other coins" / "Diğer coinler" row
  (the other eight added up for that day; tooltip lists them), each with the last five trading days, linking to `/etf`.
  One request (`?asset=ALL`). The card shows when BTC or ETH answers; the column is
  there when either card is.

- **Data:** `GET /api/etf-flows?asset=BTC|ETH|SOL|…` (one asset with its funds) or `?asset=ALL` (every asset's last five
  days, no funds) (`functions/api/etf-flows.js`) from the SoSoValue API
  (`https://openapi.sosovalue.com/openapi/v1`, header `x-soso-api-key`, Pages secret `SOSOVALUE_API_KEY`):
  `/etfs/summary-history?symbol=&country_code=US` (300 days the first time, then 30), `/etfs` (the funds) and
  `/etfs/{ticker}/history?limit=5`. Their API terms allow use in products (no attribution rule; we credit anyway).
  Limits: 20 requests a minute, 100,000 a month (per key). The totals cost one request and are refreshed by either
  answer; the funds cost 2 + one per fund and are refreshed only by the one-asset answer. Every refresh first takes its
  requests from a shared minute budget of 18 (D1 `snapshots` key `etf:v1:rate`); what does not fit waits for a later
  visitor. If any fund fails the old fund table stays (`fundsAt` unchanged) and is tried again after ten minutes.
  Estimated use: about 20,000 requests a month.
- **Older history (BTC, ETH):** the free key's summary gives about a month, so once per asset (again a day later if it
  failed) the refresh also reads SoSoValue's analysis chart `total_crypto_spot_btc_eth_etf_fund_flow_1d` (fallback
  `total_crypto_eth_etf_fund_flow`; one request each, from the minute budget; about 500 calendar days). The chart has
  no documented unit or time zone, so it is used only when it agrees with the stored days (unit $ or $ millions and a
  date shift of −1/0/+1 day found by matching; at least 70% and 5 days within 2%); only days we do not have are added,
  with the net flow alone (no net assets or value traded) and the cumulative inflow worked back from the oldest known
  day. `history` in the stored answer records the chart, first date, days added and the match. The page notes from
  which date net assets exist. The other eight assets have no such chart.
- **Storage:** D1 `snapshots`, key `etf:v1:<ASSET>`; days already fetched are kept and new ones merged in (a later
  value for a day replaces the earlier one), so the history grows past the 300 days one call returns. A visitor gets
  the stored copy at once; older than three hours it is refreshed in the background (no Worker needed); after a
  failed refresh the next try waits ten minutes and the old data keeps being served. Public cache ten minutes.

## Fed meetings

"Fed and inflation / Fed ve enflasyon" (28 Nov 2026): a card on the weekly events page (`#fed`) and one line under the
home page's events ("Next Fed meeting: 9 Dec · most likely 4.00–4.25% (+25 bp) · 98.4% · Fed and inflation →").
Drawn by `assets/fed-card.js` (`[data-fed="card"]`, `[data-fed="line"]`) from `GET /api/fed` (`functions/api/fed.js`).

- **Coming meetings:** SoSoValue `/v1/macro/fomc-probabilities` (republished with credit; SoSoValue allowed it on
  28 Nov 2026): eight meetings, six numbers each, without labels. Checked against CME FedWatch on 28 Nov 2026
  (9 Dec 2026: 375–400 = 1.6 %, 400–425 = 98.4 %, current target 375–400): **position 0 is the current target range,
  each next position 25 bp higher.** If the market ever prices cuts below the current range, check this again
  (CME FedWatch, the meeting's "Target Rate Probabilities"). Legend: "Fed target range (actual)", "Average priced by the market (from the probabilities)", "CPI / Core PCE (released)". Each meeting: a stacked bar (current range grey, one
  colour per 25 bp step) and "most likely: range (change) · probability". The ranges are written from FRED's current
  lower bound; without FRED as "+25 bp" steps.
- **Chart:** the Fed's target range since 2021 (a band stepping at each decision; FRED series DFEDTARL / DFEDTARU,
  Federal Reserve Bank of St. Louis; when FRED does not answer the site's server, the Federal Reserve Board's table of
  decisions, federalreserve.gov/monetarypolicy/openmarket.htm, both public; `targetSource` says which, `targetProblem`
  why both failed; tried again every 10 minutes while missing), the path implied by the probabilities (the probability-weighted upper bound at
  each meeting, dashed), and US inflation year on year: CPI and core PCE (SoSoValue macro history "CPI (YoY)",
  "Core PCE Price Index (YoY)", last 72 releases, so from 2021). A "today" line.
- **Effective rate (since 28 Nov 2026):** the band is the range the Fed decided ("decided / kararlaştırılan"); the
  thin line inside it is the effective federal funds rate, what banks actually pay overnight (FRED DFF, daily,
  shown as monthly averages at mid-month; key `fed:v3`). The hover row adds it and the **real rate** = effective
  rate − CPI (the latest CPI release by then): "May 2024 · Fed target 5.25–5.50% · Effective 5.33% · CPI 3.4% ·
  Core PCE 2.8% · Real rate +1.9%". In a month with a decision the average mixes the rates before and after it.
- **Explained:** the ⓘ note says why inflation is subtracted (purchasing power, with the 2024 and 2022 examples) and
  the credit line links the library page "Policy rate, effective rate and real rate" (`policy-and-real-rates`:
  target range, effective rate, real rate, backward- vs forward-looking, example periods), linked also from the Fed
  decisions, inflation and real-rates-and-dollar pages.
- **Hover (mouse or finger):** a dashed vertical line snaps to one point per month (2021 to today; the month's end,
  or today) and, after today, to each coming meeting; dots on the series and one row of values above the chart:
  "Oct 2022 · Fed target 3.00–3.25% · CPI 8.2% · Core PCE 5.1%" (the target in force, the latest CPI / core PCE
  release by that date), or for a meeting "15 Sep 2027 · Market average 4.72% · most likely 4.50–4.75% (40.4%)".
  Without hover the row shows the current month.
- **Words:** descriptive only ("probabilities priced by the market"; "not a forecast of this site"), explained behind
  the ⓘ. Credit line: "Probabilities and inflation: SoSoValue · Target range: FRED (St. Louis Fed)".
- **Refresh:** stored in D1 (`snapshots`, key `fed:v2`), refreshed in the background when older than 3 hours (10
  minutes after a failed try), 3 requests from the SoSoValue minute budget shared with the ETF flows (`reserve`). A
  part that fails keeps its previous copy; with no copy at all the card says the data could not be loaded and the
  home line stays hidden.
- Admin probe part 6 (29 Nov 2026) looks for gold and silver: the v3 instrument types (commodity, futures, forex,
  index), a search, the GLD and SLV ETFs' daily candles (fund share prices, not the ounce) and a few guessed spot /
  futures names. Nothing is built on it yet.
- Part 6 found: GLD and SLV candles (fund prices), PAXG candles, 11 indices (Nasdaq-100 and others); no XAU / XAG spot
  or COMEX names; the allowed types are equity, etf, fund, token, spot, perp, future, option, index, and the search goes
  through /v3/resolve. Part 7 lists the "future", "index" and "spot" instruments in short (symbol · type · name) and
  asks /v3/resolve for gold, silver, XAU, XAG, GC, SI, DXY and SPX.
- Part 7 found (29 Nov 2026): no "future" instruments at all; 11 indices (Nasdaq-100, Nasdaq Composite, S&P 100,
  S&P MidCap 400, Dow Jones Transportation and Utility, SOX, VIX, NYSE Composite, two Keystone indices), but no S&P 500,
  Dow Jones Industrial or DXY; no gold or silver spot or futures. Gold only as tokens (PAXG, Tether Gold XAUT) or the
  GLD fund; silver only as the SLV fund. So the macro tiles' DXY, US 10Y, gold and silver stay with Yahoo / Swissquote;
  Nasdaq-100 (NDX.INDX) and SPY (for the S&P 500) could come from SoSoValue later (Worker plan).
- Part 8 (1 Dec 2026) asks for the stablecoin charts (total market cap and per coin, net inflows of fiat-backed coins,
  net mint of asset-backed coins, USD flowing into crypto; samples) and Apple's real share candles, daily (200) and
  hourly with the extended session (2000), answered in full as compact rows `[time, open, high, low, close, volume,
  trade_date, provisional]`, plus the quote and `/v3/resolve?q=AAPL`: to compare the real share with the site's
  AAPLCUSDC token (on-chain, Base, trades every day) before tokenized stocks come back to the market map.
- Part 8 found (30 Nov 2026): the stablecoin charts work (400 daily rows from Oct 2025: total and per coin USDT, USDC,
  USDe, DAI, USDS, RLUSD, USD1, USDG, PYUSD, U; fiat-backed net inflows; asset-backed net mint); "USD inflows into
  crypto" looks broken (cumulative 0, the same daily value every day) and is not used. Apple's daily candles work on
  the free plan (up to 2000 a request), hourly ones do not ("Plan free: interval 60m is not available"); SoSoValue
  knows the token as "Apple xStock" (AAPLX). Compared over 69 trading days (21 Aug – 27 Nov 2026), the AAPLCUSDC
  token at the share's official close was +0.05% from it on average (largest +0.44%); before each Monday open the
  token had already moved the way the share then opened (13 of 13 weekends); its weekday volatility from UTC-day
  closes ±1.99% against the share's ±1.76% (after-hours inside the token's day). So the token data is sound for Apple.
- Part 9 (1 Dec 2026) asks the daily candles (150, one line each: "trade_date open close") of the other real shares
  (NVDA, AMD, TSLA, MSFT, AMZN, GOOGL, META, MSTR, AAPL) to compare each with its token, and what SoSoValue knows of
  SpaceX and Anthropic (not listed: no real share).
- **Decision (29 Nov 2026):** nothing more is taken from SoSoValue for now. What the site uses stays as it is: the ETF
  flows (`/api/etf-flows`), the FOMC probabilities and the CPI / core PCE history (`/api/fed`). The admin probe stays
  for later checks.
- No Fed decision history exists in SoSoValue (admin probe parts 4 and 5: "event not found" for every name tried),
  hence FRED. Everything else from SoSoValue waits for the Worker plan (December 2026).

## Zone replay

Members replay the Critical Zones of a published chart on the analysis page (the "History" / "Geçmiş" button with a
play icon next to PA; named "Zone replay" until 2026-12-15).

- Data: `site-publication/zone-archive/<PAIR>_<TF>.json` (schema `marketlevelmap-zone-archive-v1`), written by the
  local program with each new analysis of the chart and cut at that analysis's candle: `start` (the first evaluation's
  table: `lid, low, high, tier, status, shown`) and `events` (`time, lid, kind, low, high, tier, status, shown,
  approx`; kinds `start, born, ended, bounds, tier, status, shown, recalc`). Served by `GET /api/zone-archive?symbol=&tf=`
  to members only (`403 {locked: true}` otherwise, `404` when the chart has none).
- The table at a candle is `start` with the events up to that candle applied. Before the first evaluation the chart
  shows no zones, only the candles, marked in the bar (user 2026-12-16: what changed since the first evaluation stays
  visible; until then that evaluation's zones were shown there). The program starts a chart's site archive at its
  first publication on the site, so the replay never shows an evaluation from before it.
- Start: the first evaluation, or 1 week, 1, 3 or 6 months before the last candle (older candles load first). Play,
  pause and a slider; later candles are empty slots (`setReplay`). Only the `shown` zones are drawn, as support below
  the replayed close and resistance above it.
- While replaying, the PA layers and the indicators other than the EMAs are off (they are of today); closing the
  replay puts the report back. Nothing is evaluated.

## PA layers

2026-12-14 (local program 2.0, its PRs #61–#62 and `pa/publish`): Price Action is no longer a separate view. It is
published inside each Critical Zones report as `pa` (schema `marketlevelmap-pa-layers-v1`, engine contract
`docs/part2/CONTRACT_PA.md` "Yayın") and drawn on the same chart, as the local program shows it.

- **Live layers** (2026-12-15). The local program refreshes the structure, highs and lows and FVGs of the charts on
  the site with PA after every data update and publishes them again; the range stays as evaluated by hand
  (`pa.range.asOf`, shown in the range card). The FVG and Structure notes use `pa.asOf`.
- **Switches.** A "PA" menu above the chart beside Indicators (2026-12-14; "PA (2)" counts the layers on): BOS /
  CHoCH, Highs and lows (HH / LL), AVWAP, FVG, Range (RH / EQ / RL). All off at first; the choice is kept in this browser (`localStorage` `mlm-pa-layers-v1`). Shown only when the report has `pa`
  (members; a guest's report has no `pa`, the server leaves it out).
- **Chart.** BOS (dashed lavender) / CHoCH (solid pink-violet) from the broken swing to the break candle; HH / HL / LH /
  LL labels at the confirmed swings (`pa.swings`); the AVWAP curve (`pa.structure.avwap.points`); the open FVG nearest the price and the newest one (2026-12-15; one when they are the same), the
  unfilled part, fading as it fills; the main trend range as three filled bands, RH red, EQ blue (dashed edges), RL
  green, all starting at the older edge's candle. While the range is on, the Critical Zones fade to about a third. The
  range never rescales the chart.
- **Main trend range card** (always, when `pa.range.status` is `READY`): direction and start, where the price sits
  ("Price is in the discount zone, 14 %": `(price − RL) / (RH − RL)`, above 55 % premium, below 45 % discount, between
  balance; `pa.range.balancePct`), RH / EQ / RL with their bands, the edge's candle and "candidate" when the edge is not
  yet a confirmed swing, and a timeframes line from every published timeframe of the asset ("1W discount 7 % · 1D …
  — aligned" when the ones outside balance agree, otherwise "mixed"). Information only, not a trade signal.
- **Structure table** (BOS / CHoCH, Highs and lows or AVWAP on): direction, protected low / high, AVWAP, the last
  labelled high and low (Highs and lows on), the events newest first (BOS / CHoCH on). **FVG table** (FVG on): every
  open gap, newest fill as of the analysis close.
- **Archive.** The layers are not shown on an archived analysis, and old Price Action analyses (`mark` `PA` or a `PA:`
  key) are no longer served by `/api/archive` nor listed (an old evaluation would mislead). `method=pa` links open the
  Critical Zones view. The "Critical Zones | Price Action" switch stays hidden.

## Live market data

`assets/market-feed.js` feeds the market table and the analysis page. Per symbol it paints the last figures
this browser saw (`assets/market-cache.js`, localStorage), then a snapshot from `/api/prices`
(`functions/api/prices.js`, edge-cached 3 s), then opens a public WebSocket from the browser: Binance
(miniTicker plus 1d/1w/1M klines for the daily, weekly and monthly opens) or, where Binance is blocked
(e.g. the Netherlands, the US — Binance also refuses requests from Cloudflare), Coinbase's `ticker` channel
(USD pair, else USDT). Only if no stream works does it refresh from `/api/prices` every 15 s. In a background
tab the feed closes and resumes on return, unless the page starts it with `background: true` (the scanner). Live updates
never pass through Cloudflare. While Binance is marked unreachable (30 min) pages start on Coinbase but
keep probing Binance and switch back when it answers.

`/api/prices` itself reads Binance's REST API, falling back to Coinbase (`stats` + daily candles for the
opens); it always answers 200 with JSON and lists upstream status codes in `attempts` when it fell back.

The old scrolling price strip (`assets/price-strip.js` / `.css`) was deleted on 21 Dec 2026 (no page loaded it).

## Key levels on the analysis chart

Each row of the analysis page's "Key levels" table starts with an eye toggle. A switched-on level is drawn
on the interactive chart as a dashed soft-white (`#d6dbe3`) price line labelled with its code (`DO`, `WO`,
`ATH`…) on the price axis (`LiveChart` `setLevels`). The choice is stored in this browser under
`mlm-chart-levels-v1` (a list of codes) and applies to every asset and timeframe; nothing is shown by
default. `DO`, `WO` and `MO` follow the live feed, so their lines move when a new period opens. Price lines
do not stretch the price scale: a level outside the visible range (often `ATH`) is simply not drawn.

**Where the values come from.** The local program writes `keyLevels` into `candles/<SYMBOL>/levels.json`
with every candle upload (`DO`, `WO`, `PWO`, `MO`, `YO`, `MH`/`MM`/`ML`, `ATH` + `asOf`; `periodStart` per
level, `time` for the ATH). `ATH` is the real all-time high of the candle history. `MH`/`MM`/`ML` are only
written once Monday's candle has closed, so on Mondays the Monday range is not shown. On the current
analysis these values replace the report's (which date from the analysis); the note under the table then
gives the file's `asOf`. `DO`/`WO`/`MO` still prefer the live feed. Archived analyses, and assets whose
file has no `keyLevels` yet, keep the report's levels (the report's `OATH`, the previous ATH, then stands
in for ATH). The market table (YO, ATH, opens as fallback) and the weekly outlook (MO, YO, ATH) read the
same file.

## Market context

General market figures, public, in three groups:
- **Crypto:** BTC, ETH and USDT dominance (share of the total crypto market cap, with the change in percentage points
  over 24 h), the total crypto market cap and ETH/BTC (24 h changes).
- **Macro** (Yahoo Finance, delayed about 15 minutes, change from the previous close): the US dollar index DXY, the US
  10-year yield (`^TNX`, change in basis points), S&P 500 and Nasdaq 100 futures (`ES=F`, `NQ=F`).
- **Commodities:** gold and silver spot in USD per ounce, from Swissquote's public quote feed (bid/ask mid), else
  gold-api.com. Spot feeds give no previous close, so the day's change is the COMEX futures' (`GC=F`, `SI=F`) change
  from their previous close; spot and futures move together, a few dollars apart.

- `GET /api/market-context` (`functions/api/market-context.js`) collects them at the edge, cached 3 minutes (30 s when
  every source failed): CoinGecko `/global` (total cap, its change, dominance) and `/simple/price` (BTC, ETH and USDT caps and
  changes, to work out the dominance 24 h ago), else CoinPaprika `/global` and `/tickers/btc-bitcoin`, `/eth-ethereum`, `/usdt-tether`
  (CoinGecko rate-limits shared server addresses; CoinPaprika answers 402 to them too), else CoinLore `/global` and
  `/ticker/?id=90,80,518`, Coinbase `ETH-BTC/stats` (Binance refuses Cloudflare), else OKX `market/ticker?instId=ETH-BTC`
  (the browser asks Binance, then Coinbase, itself when both fail; `ethSource` names the one used), Yahoo Finance
  chart meta for `DX-Y.NYB`, `^TNX`, `ES=F`, `NQ=F`, `GC=F`, `SI=F` (query1, else query2), Swissquote
  `public-quotes/bboquotes/instrument/XAU/USD` and `XAG/USD`, else gold-api.com `/price/XAU`, `/price/XAG`
  (`metalSource`). A failed source leaves its field `null` and is listed in `errors`.
- `GET /api/correlation` (`functions/api/correlation.js`, cached 6 hours): the Pearson correlation of BTC's daily
  log returns with Nasdaq 100 and S&P 500 futures, gold futures and DXY over the last 30 and 90 dates both series
  have (Yahoo Finance daily closes, 6 months; at least 20 returns). The cards (not the live flow panel) show it as
  a "BTC correlation · 30 d / 90 d" group, under crypto on the home page.
- **One snapshot per browser:** the figures are kept in `localStorage` (`mlm-mctx-v1`, correlation in
  `mlm-mctx-corr-v1`). A page uses a snapshot younger than about 3 minutes instead of asking again and saves the one
  it fetches; open tabs pick a new one up through the `storage` event. So the home page, the analysis page and the
  live flow show the same moment from the same source. A change that rounds to zero is shown neutral (no colour).
- `assets/market-context.js` fills `[data-mctx]`: the home page's "Piyasa geneli / Market context" card beside the
  week's events (two columns, `data-mctx-cols`) (the analysis page's side card was removed 2026-12-14), and the live flow's "Market
  context" panel (`panel`, 1×1/1×2/2×1; last in both default layouts). The panel uses one-line rows and keeps the notes
  behind a "Sources and notes" toggle, so every row fits a 1×1 panel; at 1×2 (the default) the rows are roomier and the
  notes start open. It refreshes every 3 minutes while shown; the live flow panel
  asks for nothing while hidden (`MLMContext.setActive`). The browser asks CoinGecko itself first (the visitor's own
  address is not rate-limited like the edge) and keeps the endpoint's figures only when it cannot; with neither, it asks
  CoinLore. CoinLore's dominance change is left out (its market-cap
  change and the coins' 24 h changes do not line up), and its total counts fewer coins, so its dominance reads higher.
  When the endpoint has no gold or silver, the browser asks gold-api.com (no day's change then). The card shows the
  groups Crypto, Macro and Commodities and names the sources (`domSource`, `ethSource`, `metalSource`). DXY links to the library's dollar index page.

## Indicator summary

A "Göstergeler / Indicators" card in the analysis page's side column (above the key levels), shown when the chart is
(the same rule as the page: 1D for everyone, the other timeframes for members; hidden on a locked timeframe). It reads
the chart's closed candles through `liveChart.indicatorData()` (RSI 14, MACD 12/26/9, EMA 20/50/200 and Bollinger 20/2, the formulas of
`assets/live-chart.js`) and refreshes every 5 s:

- **RSI 14** — value; overbought above 70, oversold below 30; "left the oversold/overbought zone n candles ago" (last 5).
- **Stochastic RSI 14/14/3/3** — where RSI 14 sits in its last 14 values (0–100); %K is its 3-candle average, %D the
  3-candle average of %K. Upper zone above 80, lower below 20; %K above or below %D and their last cross (last 10).
- **MACD 12/26/9** — above/below the signal line, the last signal cross (last 10 candles), histogram growing or
  shrinking, which side of the zero line.
- **EMA 20/50/200** — price above all, below all or between (which ones), the order of the three, the last EMA 50/200
  cross (last 30 candles).
- **Supertrend 10/3** — ATR 10 (Wilder); bands (high + low) / 2 ± 3 ATR that only tighten until the close crosses
  them; direction up (line under the candles) or down, the last turn (last 30 candles), the line's price and distance.
- **Parabolic SAR** (0.02 start and step, 0.2 cap) — dots below or above the price, the last switch (last 30
  candles) and the SAR level.
- **Ichimoku 9/26/52** — Tenkan, Kijun and Senkou B are the middles of the 9, 26 and 52-candle high/low; Senkou A =
  (Tenkan + Kijun) / 2; A and B are drawn 26 candles ahead (the cloud), Chikou (the close) 26 back. Price above, below
  or inside the cloud under the last candle; Tenkan against Kijun; the colour of the cloud ahead; Chikou against the
  close 26 candles before.
- **VWAP** — cumulative (typical price × volume) ÷ cumulative volume, restarting each UTC day on 1H, week (Monday) on
  4H, month on 1D and year on 1W; price above or below it and the distance.
- **ATR 14** (Wilder) — value and share of the price; volatility rising or falling against 14 candles before; on the
  Critical Zones view whether the price is inside a zone and the distance to the nearest resistance above and support
  below in ATRs.
- **ADX 14** (Wilder, with +DI/−DI) — below 20 weak trend / sideways, 20–25 forming, 25+ strong, 40+ very strong; which DI
  leads; ADX rising or falling against 5 candles before.
- **Bollinger 20/2** — above the upper band, below the lower band, or inside with %B (0 lower band, 1 upper band);
  bands widening or narrowing (against 5 candles before); a squeeze when the band width ((upper − lower) / middle) is
  within the narrowest 10% of the last 120 candles.
- **OBV** — volume added on a higher close and taken off on a lower one, from 0 at the first loaded candle, so only
  its direction is read: rising, falling or flat over 20 candles (flat when the change is under a tenth of those
  candles' volume), and whether it moves with the price or against it.
- **RSI and MACD divergence** — classic only. Swing highs/lows: a candle whose high (low) is the highest (lowest) of the
  3 candles on each side. The latest swing (at most 10 candles before the last closed one) is compared with the swing
  before it, at least 5 candles apart, within the last 60 candles: price higher high with a lower RSI/MACD high
  (negative), or price lower low with a higher RSI/MACD low (positive).

At the top of the card, **By timeframe**: RSI 14 (value), MACD against its signal, price against EMA 20/50/200, the
Supertrend direction and price against the Ichimoku cloud, on the last closed candle of 1H, 4H, 1D and 1W (↑ / ↓,
– in between). The candles come from the public candle files (`index.json`, the newest archive for 1H and 1D, the
two newest for 4H, all for 1W, plus `latest.json`), once per asset and again after 15 minutes. Every
timeframe for everyone (market data, access rule of 28 Nov 2026).

Each row links to its library page.
The "Göstergeler / Indicators" menu above the chart draws them too: Supertrend (green under the candles, red above;
a custom primitive, so a segment never joins two directions) and Parabolic SAR (dots sized to the candle spacing, each
run joined by a faint curve so its acceleration shows, a larger dot where a run starts; also a custom primitive) on
the price pane, Ichimoku (lines and a cloud running 26 candles past the last one, drawn by logical index) and VWAP
(an orange line broken at each period start) there too, Stochastic
RSI (with 80/20 lines) and OBV in their own panes (order: RSI, Stochastic RSI, MACD, OBV). All of them start off; the
choice is kept in `localStorage` `mlm-indicators-v1`. Divergences are drawn on the chart as a dashed line between the two swings (green
positive, red negative) and on the RSI/MACD pane when it is open (`liveChart.setDivergences`); the "Draw divergences"
box turns this off (`localStorage` `mlm-sig-draw`). The card describes; it gives no buy or sell signal.

## Asset search and watchlist

On the analysis page anyone can switch assets without going back to the market table (`assets/asset-picker.js`,
fed by the price band: the analysed assets and their live prices).

- **Search:** clicking the asset name or icon, the arrow next to the name, or typing a letter or digit anywhere on
  the page (not in a field) opens a window listing every analysed asset. Each row shows the asset's name, its live
  price and 24 h change. Typing filters the list; ↑ ↓ and Enter choose; Escape closes. Favourites (the home page's
  stars, `localStorage` `mlm-favorites`) come first. On phones it fills the screen.
- **Watchlist:** the list icon next to the arrow opens the same list in a panel at the right.
  - **Wide screens (≥ 1480 px):** the panel is docked beside the page (the page makes room) and stays open across
    pages (`localStorage` `mlm-watchlist-open`).
  - **Narrower screens:** it slides over the page and closes when an asset is picked or on Escape.
- **Switching:** opens the chosen asset's analysis page with the same timeframe and view (Critical Zones / Price
  Action); the page reloads.
- **Chart header:** the links and buttons wrap onto a second line instead of overlapping when the page is narrow,
  e.g. with the watchlist docked.

## Multi view

`multi.html` (`/multi`): two or four analysis charts side by side (one under the other on phones), Turkish name "Çoklu izleme".
Reached from the site header (next to "Live flow") and from the "Multi view" button beside "Live flow" above the analysis
chart (that asset and the compared one, else BTC, on the same timeframe).

- Each chart has its own asset (since 28 Nov 2026 every asset with candles, crypto and tokenized stocks, from the
  candle index; the ones without a Critical Zones analysis are marked "no analysis" in the list and show candles only) and timeframe (zones from the asset's "CZ" report for 1D / 1W and
  "CZ_SHORT" for 1H / 4H, as on the analysis page); changing either reloads that chart in place
  (`LiveChart.reload(tf, { pair })`). Candles, the zones of the asset's Critical Zones report for that timeframe, the
  live price (dashed line and the price at the top, from the shared price stream) and "Analysis →" to that analysis.
  No indicators, to keep the small charts readable.
- **Members only** (28 Nov 2026): approved members and admins. A guest gets a card "Multi view is for members" with
  Google sign-in; a signed-in user waiting for approval gets "It opens once your membership is approved" with a
  link to the profile (the same card as the live flow). Nothing is loaded for them.
- The layout (2 or 4, and each chart's asset and timeframe) is kept in this browser (`mlm-multi-v1`);
  `?assets=ETHUSDT,BTCUSDT&tf=4h` opens with those charts.

## Personal board

`board.html` (`/board`): "My board" (Turkish "Panom"), a member's own page of the site's tools, in the site header
after "Live flow". **Members only**, with the same cards for guests and for members waiting for approval as the
multi view. Stage 1 (21 Dec 2026); live flows stage 2 (21 Dec 2026), as one card a panel with the tools panel (21 Dec
2026); the site sections stage 3 (21 Dec 2026, "Site section modules"); templates, "Add to my board" links and the
phone layout stage 4 (21 Dec 2026). The page is meant as the member's own page built from independent cards.

- **Boards:** up to 5, each with a name and the marks **PC** and **Mobile** (one or both). Computers show the
  boards as tabs (a board marked Mobile only is listed last, with its mark, so it can be edited there). Phones and
  tablets show only the one board marked Mobile, without tabs; only one board carries the mark, and marking another
  moves it. With no board marked, a phone asks which board to show. A device counts as mobile when its main input is
  a touch screen without hover (also when the browser asks for the desktop site), when Chromium reports a mobile
  device, on iPads (MacIntel with touch points) and by the user agent; an app installed on a computer is a computer.
  The Mobile checkbox carries the note on battery and mobile data.
- **Tools** (`TOOLS` in `assets/board.js`): analysis chart (asset, timeframe, the zones of the asset's Critical
  Zones report and the live price, as in the multi view. Since 22 Dec 2026 the card's head has three switches, as on
  the analysis page: Indicators (a list: any of the analysis chart's menu but footprint and TPO, none by default),
  PA (a list of the report's PA layers: BOS/CHoCH, highs and lows, AVWAP, FVG, range; shown when the report has
  them) and Critical zones (on/off; only the zones go, the PA layers stay). They act at once; a save icon before
  the gear, lit while the screen differs from what is saved, keeps them (`cfg.ind`, `cfg.pa`, `cfg.cz` false when
  the zones are hidden). The gear's indicator boxes act on the screen at once too: Cancel leaves them shown but
  unsaved, Save keeps everything shown with the asset and timeframe. Unsaved switches go when the page is loaded
  again. Indicators sit under the price chart in the indicator box at 90 px a pane, the box at most half the card
  (`indShare` 0.5, measured again when the card is resized), more panes scroll), market table (one a board; Crypto / Stocks / All
  chosen on the card like the chart's timeframes, "All" with both groups under their own heading; every asset of the group is
  listed and the card scrolls, no settings: price, 24h, week, month, from ATH; a row opens that analysis) and market heat map (one a board; the heat
  map module draws one map a page, so one element moves into the open board's card). Each card has its settings and a
  link to its own page. Live prices come from the page's one feed (`assets/quotes.js`).
- **Site sections** (stage 3): market context, ETF flows, stablecoins, Fed and inflation, weekly events (with its
  own this / next week switch) and monthly returns (settings: a crypto asset, an index or a commodity; several cards
  allowed). Each is the module its own page uses ("Site section modules"); the board loads a module's script
  (`MLMWidgetSrc` in `board.html`) the first time one of its cards is shown, and the card scrolls when it is smaller
  than the section. Their links open the section on its page.
- **Live flows:** every panel of the live flow page is a card of its own ("Live flow panel": asset, spot or futures,
  and one panel: CVD, order book, Time & Sales, depth, liquidity heatmap, session volume profile, flow in the zone,
  footprint, TPO, options; futures also liquidations, funding and open interest, long/short and basis, liquidation
  map; the scanner and big trades are not offered, `assets/scanner.js` draws one of each a page). Each flow (asset and
  market) runs once on the page, from the page's opening on (`src/flow` `CREATE`, see "Live order flow: Inside a
  personal board"), with its own copy of the live flow page's markup parked out of sight; the cards of the open board
  borrow that flow's panel cards and give them back when they close, so the connections and history go on while
  another board is open and all the panels of one flow share one set of connections. The board card carries the
  panel's name and the flow as a pill in the flow's colour (the account's flows in the order they were added: green,
  violet, amber). On phones only the Mobile board's flows run and the cards take the panels' height. Saved boards of
  stage 2 (one flow card with a list of panels) become one card a panel. At most **3 flows in the account**, checked
  when a panel is added or changed (the message names the flows in use; any number of panels of those flows can be
  added) and by the server; a flow's panel once a board.
- **Tools panel:** "Tools" opens the panel beside the board (300 px; a sheet from the bottom up to 900 px). Site
  tools and the live flow panels (asset, Spot / Futures, then the panels) each have "+": the card is added to the
  open board at once, outlined for a moment and scrolled into view; "✓" marks what the board holds and removes it when
  pressed. The flow count (x of 3) and the account's flows are listed under the panels. While the panel is open the
  cards show their edit controls: drag a card (computers) or move it left / right, choose its size
  (columns × rows of a 4-column grid with 300 px rows; 2 columns up to 1100 px, 1 column on phones, where sizes are
  ignored) and remove it. Layout (22 Dec 2026): on four columns every card has a place, `x` (column 0–3) and `y`
  (row), and empty cells stay empty; while editing they show as dashed boxes, with one empty row under the last card.
  A dragged card follows the pointer cell by cell and drops into any place it fits, a gap included; a card it lands on
  moves to the place the dragged card left when it fits there, else down (the ones below follow); Escape or a drop
  outside puts everything back. A new size keeps the card's place and pushes covered cards down; ← → move a column.
  A new card takes the first gap it fits; boards saved before places keep their old look. On two columns the cards keep the same
  order (row, then column) and a card dropped on another trades places with it. The server checks `x` 0–3 and `y`
  0–500 when given (`functions/_shared/board-rules.js`). The places are worked out by `assets/grid-place.js`, which
  the live flow's layout uses too (README "Card layout"). "Done" or Escape closes it. Only the open board is drawn: switching boards closes the tools
  of the one left.
- **Templates** (`PRESETS`, at the top of the tools panel): "Market overview" (market table, heat map, market context,
  ETF flows), "Macro and calendar" (weekly events, Fed and inflation, stablecoins, ETF flows, market context) and
  "One asset" (with an asset list: analysis chart, CVD, order book, Time & Sales of its spot flow, monthly returns). A
  template adds its tools to the open board with the rules of "+"; what is already there or does not fit is named.
- **Adding from an address:** `/board?add=<tool>&asset=&tf=&market=&panel=` asks which board (and, for a live flow,
  which panels) and adds the card with the rules of "+". The "Add to my board" links on the site's pages were taken
  out again (21 Dec 2026); nothing links here now.
- **Open link:** the ↗ of every card opens its page in a new tab (22 Dec 2026).
- **Phones:** one column; the move arrows become ↑ ↓, the size list and the drag handle are hidden, site section
  cards take their content's height (wide tables scroll sideways), and a card added from the tools sheet is scrolled
  to the top of the screen.
- **Analysis chart:** in its own frame inside the card; the candles and the zones' report load side by side and the
  zones go on as soon as both are in (as on the home page), not after the candles.
- **Storage:** with the account, `GET` / `POST /api/auth/board` (D1 table `boards`, one row a member, at most
  32 KB), with a copy in this browser (`mlm-board-v1`, the open tab in `mlm-board-v1-tab`). Saves follow the same
  rule as the chart drawings (below, "Sync"): the server stamps the time, a save names the account copy it starts
  from (`base`) and gets 409 with the stored boards when that copy changed meanwhile. The browser copy keeps `base`
  and `dirty` (changed here, not yet saved). Changes are saved 0.8 s after the last one, one save at a time; the page
  asks again when it comes back to the front and takes the account's boards unless it is in step with them. A
  browser without a copy (a new device) starts from the example board: it takes the account's boards when they come,
  even if changed before, and the example board is not sent until it is changed. The browser's copy carries the
  member's email (`owner`) and is not used for another member on the same browser.
- **Rules** (`functions/_shared/board-rules.js`, checked by the server before storing; the page drops what does not
  fit): 5 boards, the Mobile mark on at most one, every board with a mark, 24 cards a board, the market table, the heat map
and each site section except monthly returns once a board (a monthly returns card names its asset, `cfg.asset`) and
  at most **3 live flows in the account** (a flow is an asset and a market, whatever its panels: spot and futures of
  one asset are two; the same flow on several boards is one; each flow card names one panel, `cfg.panel`, and a
  flow's panel is once a board). Deleting the account deletes the boards.

## Quick comparison

"Compare" next to "Indicators" on the analysis chart puts another analysed asset on the chart. The choice belongs to
the asset it was made on (kept in this browser, `mlm-compare-v2`: `{ BTCUSDT: "ETHUSDT", … }`): BTC compared with
ETH stays so whenever BTC is shown, and another asset (e.g. AVAX) shows no comparison until one is chosen there;
"None" removes it for that asset. The menu is a searchable
list (search box on top; Enter takes the first match; arrow keys move in the list), so it holds any number of assets.

- **Zones** are off while comparing (the two price paths read more easily); "Show zones" in the menu turns them on;
  choosing another asset turns them off again, and without a comparison they are always shown
  (`setZonesVisible` in `assets/live-chart.js`: report zones, FVG, structure and Fibonacci bands, and their tooltip).

- **Line** (light green) on the price pane, as TradingView's "same % scale" but on this chart's price axis: at the first
  visible common candle (the left edge of the view) it equals this asset's close, and from there it moves by the other
  asset's percentage changes. Reading left to right: the line above the candles means the other asset did better
  since the left edge, below means worse; at the right edge the gap is the two moves over the visible range, the same
  numbers as the label under the legend ("over the visible range: ETH +37.19% · BTC +14.52%"). Scrolling or zooming
  moves the start to the new left edge (redrawn at most once a frame, only the candles on screen, so scrolling stays
  smooth). The line does not take part in the price axis's autoscale, so the candles keep their scale (a line that ran
  far apart can leave the view).
- **Ratio pane** under the chart, close to close, with its own decimals, quoted the usual way: in BTC when one of the
  two is BTC, else in ETH, else this asset in the other (BTC chart compared with BNB → BNB/BTC; ETH with SOL →
  SOL/ETH; SOL with XRP → SOL/XRP).
- **Correlation** on the ratio pane: Pearson correlation of the two assets' candle-to-candle log returns over the last
  30 and 90 common candles of the timeframe shown.
- Only candles both assets have are used (the other asset's files cover the same period as the chart's first load);
  its live price (from the page's price stream) extends the line and the ratio to the forming candle.
- Follows timeframe and asset switches; on a locked timeframe (guests) the control is hidden. The downloaded image
  lists it with the indicators.
- Only the analysed assets have candles (BTC, ETH, SOL, XRP, BNB, AVAX, DOGE); others would need their candles first.

Chart number formatting: each series gets a formatter of its own (`addSeries` wrapper in `assets/live-chart.js`,
page-language decimals as before) instead of one chart-wide `priceFormatter`, which forced the asset's decimals onto
every pane. Checked pixel for pixel: without a comparison the chart (price, volume, RSI, Stochastic RSI, MACD, OBV,
Bollinger) looks exactly as before.

## Asset switch

Another asset chosen on the analysis page (price band, watchlist, search window, a link in the page to another
asset) is shown **in place**, without loading the page again (`switchAsset` in `bulletin.html`, also
`window.MLMSwitchAsset(sym)`):

- The publication list and the live prices are already on the page, so only the asset's reports, its `levels.json`
  and its chart are fetched. The header (name, icon, price), the address, the tab title, the band, the watchlist and
  the flow summary (`MLMFlowMini.setAsset`) change at once; the timeframe and the method are kept (ETH 4H → SOL 4H)
  when the asset has them.
- Like a timeframe change: the same chart loads the new asset's candles in place (`reload(tf, { pair, decimalsFor })`
  in `assets/live-chart.js`; the previous asset's price line, key-level lines, divergences and sweeps are removed and
  the price-axis decimals follow the new asset). Nothing is dimmed or rebuilt: until the new report and levels file
  are both in, the cards keep the previous content (only the header follows the new price) and a thin bar runs along
  the top; then every card changes at once, none disappears in between (`whenLevels`, at most 2.5 s for the levels
  file; the indicator card is refreshed once candles and report are both the new asset's). At most 15 s in all.
- Answers that arrive for an earlier asset are dropped (`assetGen`), so a quick ETH → BTC → SOL ends on SOL.
- The address changes with `history.pushState`: back / forward move between assets in place; a shared link opens the
  same page. An archived analysis (`?at=`), a new tab or another page load as usual, and anything unexpected during
  a switch falls back to loading the asset's page.
- A pointer resting on another asset's link (band, watchlist) for 150 ms fetches its reports ahead of the click.
- Page-to-page navigations (e.g. to an archived analysis) still cross-fade in Chrome, Edge and Safari 18.2+
  (`@view-transition`, off for reduced motion), with the same click feedback (`MLMLeaving`).

Checked against a fresh load: after every switch (band, back, forward, search window, two quick switches) the title,
price, chart name, glance boxes, every side table, the indicator card, tabs, archive and note match what loading that
asset's address shows, with one chart on the page; for members and guests (locked timeframes), in Critical Zones
and Price Action, on desktop and phone, and with the live site's data, where frame-by-frame no side card left the
screen during a switch.

Price scales: a scale the viewer dragged or pinched (easily done by touch on a phone) is manual and kept its range, so
after a switch the axis stayed at the previous asset's prices and the new candles were off screen. Every reload (asset
or timeframe) now sets all price scales back to fitting their data (`autoScale`).

## Analysis page loading

**Source files (21 Dec 2026).** `assets/bulletin.js` is built from `src/bulletin/`: one closure split into 20 files
joined in name order (head and page elements, archive and level state, chart levels, side cards, Price Action and
"at a glance", Fibonacci and structure, alarms, volume profile, chart labels, indicators and events, comparison,
replay and locked timeframes, indicator summary, live ticks, fallback / zone switch / shared analyses, download,
share menu and expanded chart, earlier analyses, assets without analysis, asset switch). Edit `src/bulletin/`, then
`cd scripts && node build-bulletin.mjs` (writes the output and its `?v=` in `bulletin.html`); CI runs it with
`--check`. The split is the first step towards the personal board, which will reuse the chart and report parts.

**No opening animation (21 Dec 2026).** The analysis, home and multi-view charts used to uncover the candles from left
to right and grow the zones in over about 1.2 s on every first view and timeframe switch; the chart is now drawn
complete as soon as its data is in (`live-chart.js`, the `lc-reveal` styles removed).

**Page files (21 Dec 2026).** The page's styles, words and code are no longer inside `bulletin.html`:
`assets/bulletin.css`, `assets/bulletin-words.js` (`copy`, EN/TR) and `assets/bulletin.js` (the page script; the
"bulletin.html" names elsewhere in this README, such as `IND_PRO`, `isMember` or `shareText`, are in it). The HTML is
served with `max-age=0` and no ETag, so it was downloaded in full on every visit (77 KB compressed, 253 KB raw); the
files are cached like every other asset (four hours, then a 304 against their ETag). Now the page is 8 KB compressed
on each visit and the 67 KB of styles, words and code come from the cache on later visits. Same order and timing as
before: the stylesheet in the head, the two scripts where the inline ones were, at the end of the body.

An inline script at the top of `bulletin.html` starts, before the page's scripts have loaded, the requests the page
used to make one after another once they had run: `/api/publication`, every report of the asset in the address
(as soon as the list is in) and the asset's `levels.json`. The page script takes the answers from `window.MLMEarly`.
The report addresses seen last time for each asset are kept in localStorage (`mlm-early-reports-v1`) and requested
at once, alongside the list (an address a newer publication replaced is simply not used). Archived analyses
(`?at=`) load as before. With live-like delays (list 0.5 s, report 0.35 s, scripts 0.4 s) the side cards showed
after 1.32 s before, 0.90 s on a first visit and 0.52 s on the next visits.

## Analysis page card order

Anyone can rearrange the cards of the analysis page's side column (under the chart on phones):
flow summary, price range, FVG, structure, zones, indicators, market context, key levels, volume profile
(`assets/side-order.js`).

- **Editing:** "Edit cards" at the top of the column shows a bar on each card: a drag handle (desktop), ↑ / ↓ and
  "Hide". The arrows skip cards the current view does not show.
- **Hidden cards:** listed under the edit bar ("+ name" brings one back).
- **Reset:** "Reset order" restores the page's order.
- **Storage:** the order and hidden cards are kept in this browser (`localStorage` `mlm-side-layout-v1`
  `{ order, hidden }`) and apply to both views; a card added later keeps its default place after its default
  neighbour.
- **Hiding:** user-hidden cards get the class `user-hidden`; the page's own `hidden` attribute (a card with nothing
  to show) is untouched.
- **Collapse:** an arrow at the top right of every card folds it to its title band (the subtitle, controls and
  content are hidden) and the cards under it move up; another click opens it. Kept in this browser
  (`localStorage` `mlm-side-collapsed-v1`, a list of card ids), independent of the order and of "Reset order". A
  collapsed card still goes into the downloaded image.
- **Timeframe switch:** the indicator card keeps its place and last content while the next timeframe's chart
  loads and is refreshed as soon as it is in, so the cards under it do not jump up and back.
- **Fixed cards:** the members-only lock card is not part of it and stays on top. The earlier-analyses list sits
  outside the column and keeps its place.

The cards fill as their data arrives (levels file, report, chart), so a card that came in late used to drop in above
the others and the saved order seemed to apply only after a moment. The column (`.side-col.so-wait`) now stays out of
sight until the report and the levels file are in, or failed, at most 3 s, and then every card appears at once in the
saved order.

The indicator card is filled only once the chart is built, so it used to appear late between the other cards and push
the ones under it down on every page open. When it was shown on the last visit it now takes its place from the start
(an empty card with its title), at the height it had then (localStorage `mlm-sig-h-v1`: `{ w, h }`, page width in
40 px steps and the card's height; a folded card is just its title band), until it is filled. It is removed if the
timeframe turns out to be locked, the chart cannot load, or nothing fills it within 20 s.

## Candle legend

The interactive analysis chart shows a one-line legend at the top left of the price pane, as most charting tools do:
the candle's date (with the hour, in UTC, on 1H and 4H), open, high, low and close (TR: A / Y / D / K), the change from
the previous candle's close and the volume. It follows the pointer (or the finger on a phone) and shows the newest
candle, forming one included, when the pointer is off the chart (`assets/live-chart.js`, `.lc-legend`). It is an HTML
layer, so the downloaded and shared images leave it out.

## Chart drawing tools

Members, on a desktop (a mouse or trackpad and a window at least 900 px wide), get a small toolbar at the left of the
interactive analysis chart (`assets/chart-draw.js`, attached by `bulletin.html` through `liveChart.drawHost()`). On
phones and tablets members see their drawings (texts and volume profiles included) without the toolbar: read only,
nothing can be selected or changed there, and the chart pans and zooms as usual (`MLMDraw.attach(host, { readOnly })`;
the page switches between the two when the screen type changes). There a single show / hide button sits under the
chart's legend while the chart has drawings (user 2026-12-15: drawing on a phone is too fiddly, showing or hiding is
enough); the choice is kept in the browser (`localStorage` `mlm-draw-hidden`). Guests see no drawings.

- **Moving the toolbar:** the dotted grip on top of the toolbar drags it anywhere on the chart (user 2026-12-15); the
  position is not saved, it opens at the left edge again.
- **Tools:** select and move (the default), measure, trend line, horizontal line (its price at the right), box, arrow, text,
  volume profile of a range, eraser. Two-point shapes are drawn by dragging or by two clicks. After a shape the tool
  returns to select.
- **Volume profile of a range** ("Aralığın hacim profili"; GoCharting calls it Fixed Range Volume Profile): drag
  across the candles to profile; only the two times count, rounded to whole candles. Several can sit on one chart.
  - **Drawn:** 40 price rows over the range's low–high, bars from the left edge (longest = the range's width, at
    least 70 px, at most 360 px), each split into buy (green) and sell (red) volume; rows inside the value area
    (70% of the volume, grown from the busiest row towards the larger neighbour) stronger, the others faint; the
    busiest price (POC) as a line to the right edge with its price; the value area's edges dotted; under the profile
    (above it when the pane ends) "Volume $1.5B · buy 60%".
  - **Data:** smaller Binance candles of the range, fetched in the browser (`data-api.binance.vision` klines; the
    smallest of 1m…1w that covers the range in at most 3 requests of 1000), kept in memory per range; a range that
    reaches the forming candle is fetched again after a minute. Each candle's dollar volume (quote volume) is spread
    evenly over its low–high; its taker buy share gives the split. Nothing is stored apart from the two points.
  - **Binance unreachable** (e.g. visitors in the US) or no Binance pair: the chart's own candles (coin volume ×
    close), no buy/sell split, the label says "approx.".
  - Moving or reshaping a profile loads its new range when the mouse is let go.
- **Measure:** drag (or click twice) to see the price change, the change in percent, the number of candles and the
  time between two points, in a green (up) or red (down) box. It is not a drawing: it is not stored and goes away
  with the next press or Escape.
- **Editing:** drag a shape to move it, or a handle to reshape it. Double-click a text to edit it. Delete or Backspace
  removes the selected shape, Escape cancels, Ctrl+Z undoes.
- **Selected shape's bar:** a click on a shape (or a new shape) shows a small bar beside its top-right corner, kept
  on the price pane: the five colours (the shape's own one ringed) and a bin that deletes just that shape (Ctrl+Z
  brings it back). It hides while the shape is dragged, when nothing is selected and while drawings are hidden.
- **Toolbar buttons:** colour (five colours; also recolours the selected shape), hide or show the drawings, undo,
  delete all (asks first).
- **Storage:** drawings are kept per pair and timeframe with the member's account, so they follow them to other
  devices, and in the browser for an instant start (`localStorage` `mlm-draw:<PAIR>:<tf>`, last change time in
  `mlm-draw-at:<PAIR>:<tf>`, the account copy's time it was last in step with in `mlm-draw-base:<PAIR>:<tf>`, and
  `mlm-draw-dirty:<PAIR>:<tf>` while a change made here is not yet saved). The copies belong to the member in
  `mlm-draw-owner` (their e-mail): when another member signs in on the browser, the copies of the one before are
  removed (theirs are kept with their account).
  - **Server:** `GET /api/auth/drawings?key=<PAIR>:<tf>` → `{ key, list, updatedAt }`; `POST /api/auth/drawings
    { key, list, base }` stores the list unless the stored one changed since the page last had it: `base` is the
    stored copy's time the page starts from (null: none yet), and the time stored is the server's own, never the
    device's clock (user 2026-12-22 review: device clocks decided before). 409 answers with the stored one. Pages from
    before `base` send `updatedAt` only and are compared by it as before. An empty
    list is kept as an empty row with its time (user 2026-12-15: drawings deleted on the desktop came back on a
    phone, which took "nothing stored" for "never sent" and sent its old copy up again); other devices take it like
    any newer list and clear their copy. Empty rows do not count toward the chart limit. Approved members and admins
    (`ADMIN_EMAILS`), as for the alarms; the board and shared analyses follow the same rule.
  - **Table:** `drawings (user_id, key, data, updated_at)` in `USERS_DB`, created by the code like the others.
  - **Limits:** 200 drawings and 64 KB per chart, 300 charts with drawings per member.
  - **Account deletion** removes the member's drawings.
  - **Sync:** on opening a chart the browser copy shows at once; the account copy then replaces it unless the
    browser copy is in step with it (same `base`), so a new device takes the account's drawings, also over drawings
    made before they came. Changes are sent 1.5 s after the last one, one save of a chart at a time, and at once when
    switching charts or leaving the page. A failed send leaves the copy marked changed, so it goes up next time.
    Drawings made before the account copy existed move up on first open. Two devices editing the same chart at
    once: the first save wins and the other device takes it (lists are not merged).
- **Placement:** points are stored as candle time and price, so drawings stay on their candles when the chart scrolls,
  zooms, loads older candles or gets new ones (past the last candle, time runs on in candle steps). They are drawn by
  a series primitive on the price pane, so "Download" and "Share with image" carry them; hidden drawings are left out.
- **Panning:** a press on empty chart space still pans the chart; a press on a shape, or with a drawing tool chosen,
  is taken by the drawing.

## Economic events on the chart

The site's event list (`/api/events?lang=…`, the same as the home page and the weekly events page) is drawn on the
analysis chart: a small diamond at the bottom of the price pane under the candle each event falls in, or where that
candle will be for events still ahead (orange very high impact, with a faint line up the pane; yellow high; grey
medium). Hovering a diamond shows the event's title, date and time (UTC) and country. Only events still in the list
can be shown. "Economic events" in the Indicators menu turns them off (on by default, `mlm-indicators-v1` `ev`).

## Site section modules

Sections of the site that a member can also put on the personal board are modules of their own, used the same way by
their page and by the board (21 Dec 2026): each registers `MLMWidgets[name].mount(el, cfg)` → `{ update(cfg),
destroy() }`, injects its own styles and makes its requests once per page, whatever the number of cards.
- `assets/market-context.js` (`mctx`): the market context card ("Market context"); pages use `data-mctx`.
- `assets/etf-card.js` (`etf`): the ETF flows summary of the market map page (`data-etf="card"`, the day in
  `data-etf-day`), was an inline script there.
- `assets/stable-card.js` (`stable`): the stablecoin figures, charts and coin table (`MLMStable`); the market map
  page's section (`assets/market-report.js`) writes its title and note around it and uses its figures for the week
  summary.
- `assets/fed-card.js` (`fed`): "Fed meetings"; pages use `data-fed`. On the board the card is its own element inside
  the card's box (the box keeps its padding).
- `assets/market-report.js` (`rot`, `vol`; 22 Dec 2026): the market map's relative strength map (with its coin list;
  clicking a dot follows that coin) and volatility table. On a page without the market map's sections it only
  fetches the candles and the share check, once, when a card asks. The board loads one file once for both tools.
- `assets/events-table.js` (`events`): the weekly events table (`MLMEventsTable`; the page keeps its week switch,
  dates and sample data badge), was inline in `weekly-events.html`.
- `assets/returns-table.js` (`returns`): the monthly returns table and its image (`MLMReturnsTable`; the page keeps
  the asset list, `?asset=` and "Download image"), was inline in `returns.html`.

## Monthly returns

`returns.html` (`/returns`, linked from the weekly outlook page; the analysis chart's link was removed 2026-12-15; the asset list has
"Crypto" and "Macro and commodities" groups): every month's
change from its first daily open to its last daily close (UTC), one row per year, with the year's change, colour
scaled (darkest at ±30 % a month, ±150 % a year).

- **Data, crypto:** the public daily candles, `data.marketlevelmap.com/candles/<SYMBOL>/1d/<year>.json` from
  `index.json` plus `latest.json`. Any pair with daily candles can be chosen (`?asset=`).
- **Data, macro and commodities:** `GET /api/monthly?symbol=spx|ndx|gold|silver|dxy` (`functions/api/monthly.js`,
  cached 12 hours). It gives each month's last daily close from Yahoo Finance over 11 years (Yahoo's own monthly
  bars have irregular dates for futures and left months empty; dates are taken half a day past the bar time, so a
  summer-time bar is not counted on the day before): S&P 500 (`^GSPC`) and Nasdaq 100 (`^NDX`)
  cash indices, gold and silver COMEX futures (`GC=F`, `SI=F`; free sources have no long spot history), DXY. A month's
  return there runs from the previous month's close to its close. The colour scale is ±8 % a month and ±30 % a year.
- **Range:** the last 10 years (rows), for every asset.
- **Edges:** the running month and year have a dashed frame. A first month whose data starts after the 1st, and a
  first year that does not start in January, are left out.
- **Statistics:** average, median and positive months per calendar month use completed months only.
- **Image:** "Download image" draws the table as a 1600×900 PNG (dark look, page language) for X; the 12 latest
  years fit.
- **Module:** the table and the image are `assets/returns-table.js` ("Site section modules").

## Critical zones on / off

Members (on a timeframe open to them) get a "Critical zones" button in the chart header of a Critical Zones analysis
(user 2026-12-15). It hides or shows the zone boxes on the chart; the zone tables stay. The choice is kept in this
browser (`localStorage` "mlm-cz-hidden") for every asset and timeframe. On, the button is tinted in the Critical Zones colour; off, it
is muted with a dashed border, a struck-through label and a slashed icon, so the state is clear at a glance. Guests always see the zones, and comparing
with another asset still hides them unless "Show zones" is ticked there. Price Action analyses have no button.

## Zone card

A click (or a tap on a phone) on a Critical Zone on the chart highlights it (stronger fill, solid 2 px edges) and
opens a card next to it, as in the local program (user 2026-12-15): **Support** or **Resistance** (the side at the
current price, coloured like the zone), the price range, and the width as a percentage of the zone's low. Clicking
the same zone again, a place outside the zones or the × closes it; it follows the zone when the chart is scrolled or
zoomed, and stays on the same zone when the zones are set again (replay). Hiding the zones closes it. Price Action
bands, FVGs and lines keep the hover tooltip only. While a drawing tool (other than select) is active, clicks go to
the drawing. `assets/live-chart.js` (`zoneClick`, `openZoneCard`, `ZonesPrimitive.selected`).

## Shared analyses

A member can share their own analysis of a chart (user 2026-12-15): the drawing toolbar (desktop) has a share
button that opens a window with a title (required, 80 characters) and a comment (1,000 characters). "Create link"
stores a **copy** of that chart's drawings with the title and comment (D1 table `shares`, a random 12-character
id) and gives the link `/bulletin?asset=<PAIR>&tf=<tf>&share=<id>`; later drawing does not change it. The same
window lists the member's shares of that chart, each with copy and delete. A member keeps at most 100 shares;
deleting the account deletes them.

- **Who sees it:** anyone with the link, guests too. The page shows a "Shared analysis" card above the chart with
  the title, the comment and the date ("shared by a member": the name is not shown) and draws the shared drawings
  on that chart, read only. A member opening a link sees the shared drawings instead of their own until "Close";
  their own drawings are not touched. On another timeframe the card says which chart the analysis is on, with a
  link to it. A deleted or unknown id shows "no longer available". There is no public list of shares.
- **API** (`functions/api/auth/[[path]].js`): `POST /api/auth/shares { key, title, body, list }` (members) →
  `{ id }`; `GET /api/auth/shares?key=` (members, their own); `POST /api/auth/shares/remove { id }` (members, their
  own); `GET /api/auth/share?id=` (public). The drawing limits of "Chart drawing tools" apply to the copy.
- **Phone:** the toolbar is desktop only, so shares are made on a computer; links open on any device.

## Chart frame

The analysis chart sits inside the panel with a margin (`.chart` padding 0 14px 8px), as the home page chart does:
zones and candles end inside a frame instead of running to the panel's edge (user 2026-12-15). The header's "Expand" button
is an icon (its name in the tooltip), and the analysis page no longer links to Monthly returns (user 2026-12-15; the
page stays, linked from the weekly outlook page).

## Chart watermark

The interactive analysis chart carries a faint "MarketLevelMap / marketlevelmap.com" text watermark in the
middle of the price pane (Lightweight Charts `createTextWatermark`, behind the candles). Its font size
follows the chart width (22–56 px). It is drawn on the chart canvas itself, so chart screenshots used for
downloads and sharing include it.

## Chart volume

The volume bars under the charts (analysis page and multi view) and the legend's "Vol" are in **US dollars**: the
candle files (and the live Binance candle) carry the coin volume, so each bar is that volume times the candle's
close, an approximation of the dollar volume of Binance's USDT pair (one exchange, not the whole market). Legend:
"$2.52M" in English, "2,52 Mn $" in Turkish; the volume axis is compact ("2 Mn"). VWAP, OBV and the indicator card
keep the coin volume, as their definitions use. When the candle files carry Binance's quote volume, the bars can use
it directly (`usdVolume` in `assets/live-chart.js`).

## Chart drawing performance

The chart repaints on every frame while it is panned or zoomed, so the code it calls per frame stays cheap:

- Price, legend and tooltip numbers and dates use `Intl.NumberFormat` / `Intl.DateTimeFormat` objects built
  once per locale and option set (`toLocaleString` built a new one per label; it was the largest cost).
- The candle times list is rebuilt only when the candles change; event marks, zones and drawing tools reuse it.
- Supertrend, VWAP, Parabolic SAR and Ichimoku draw only the points on screen (one point of margin each side);
  the dashed lagging line keeps its full length so its dashes do not move while panning.
- The live price dot is placed during the chart's own paint, after the price axis has rescaled; a 2 s fallback timer
  (was 500 ms; skipped in a hidden tab) covers anything that does not repaint.
- Live ticks of the forming candle redraw the indicators at most once a second.
- `indicatorData()` (the indicator card) is computed once per candle list.

On the analysis page a live price tick updates the header price at once; the tables and cards measured from the
price are redrawn at most once a second, and the indicator card only when a candle closes (or the language, the
timeframe or the report changes). The price flash restarts its animation without reading the layout. `MarketUI`
reuses one `Intl.NumberFormat` per locale and option set. Under four ticks a second (CPU slowed 4×) long tasks
fell from 5.8 s to 1.7 s in 10 s.

Measured on a 1H chart with 2,900 candles, most indicators, four drawings and twelve events, CPU slowed 4×:
average frame while panning 81 → 36 ms, wheel zoom 119 → 58 ms, phone pinch-zoom p95 117 → 33 ms.

## Expanded chart

"Expand" puts the analysis chart's panel in full screen (the image view opens a zoom instead). While it is full
screen, a row above the chart holds an asset button (the asset's symbol; it opens the asset search, which switches the
asset in place), the method switch (Critical Zones / Price Action) and the timeframe tabs. They work as on the page
and the chart stays expanded through a switch; leaving full screen puts the controls back in place. The asset search
window opens inside the full-screen element when there is one (only that element is shown in full screen).

On short screens (at most 560 px high: a phone on its side) full screen is compact: the chart header and the footer
line are hidden, the controls shrink to one row ending in an exit button ("Tam ekrandan çık"), and the chart takes all
the height left, less the indicator box.

Indicator panes (22 Dec 2026): RSI, MACD, OBV, delta/CVD, open interest, funding, long/short, basis and
the comparison ratio are drawn in a second chart under the price chart (`assets/live-chart.js`, `.lc-ind`), 130 px
a pane, in a box as tall as the panes up to three (no scroll bar) that scrolls on its own from the fourth; the price chart keeps the height its
page gives it, however many indicators are open. The indicator chart has an empty slot for every candle, so both
charts count the same bars: the visible range and the crosshair move together, and the right axes are kept so the
plotting areas line up (the box's scroll bar is taken from the indicator axis). The mouse wheel scrolls the box
(zooming stays on the price chart, where both charts follow); dragging pans both charts. The indicator chart moves
the price chart only while it is pressed (dragged or pinched): left alone it sets a range of its own when it is
created or resized (all its slots), which zoomed the price chart out to the whole history, past its first candle,
on first open with indicators on (fixed 22 Dec 2026); otherwise it takes the price chart's range. It shows no
TradingView mark (the price chart above has it). Wheel zoom on the
indicators was tried and taken back (22 Dec 2026): the box could then only be scrolled with its scroll bar. The box height is set as `--lc-ind` on the chart, and full screen leaves
room for it. The downloaded and shared image adds the whole indicator chart (every open pane, also those scrolled out of
view) under the price chart.

**Card layout** (22 Dec 2026; `assets/grid-place.js`, loaded by `board.html` and `flow.html`): the places of cards
on a column grid, shared by the personal board and the live flow's layout. Every card has a place, `x` (column) and
`y` (row); empty cells stay empty and show as dashed boxes while editing, with one empty row under the last card.
A dragged card follows the pointer cell by cell and drops anywhere it fits, a gap included; a card it lands on goes
to the place the dragged card left when it fits there, else down (the ones below follow); a drag that ends elsewhere
(Escape, outside) puts everything back. A resized card keeps its place and pushes covered cards down. Cards with no
place yet (new ones, layouts saved before places) go in order, each after the one before, as the browser's grid
placement did, so old layouts look as they did. Items are kept sorted by place, so narrower screens show the same
order.

Chart size: autoSize follows the container, but some phone browsers miss the change when the screen turns (the chart
stayed at its upright width). After a turn, a window resize or a full-screen change the chart is compared with its
container (60, 300 and 800 ms later) and resized when they differ.

## Chart download

The analysis chart header has a Download button (next to Expand). It saves the interactive chart as drawn
— zones, chosen key levels, watermark, current zoom; no crosshair — as a PNG built in the browser
(`LiveChart` `screenshot()` = Lightweight Charts `takeScreenshot(true, false)`), with a title bar (asset ·
timeframe, "Critical Zones · <name>", MarketLevelMap / marketlevelmap.com) and a footer (the chart's
analysis and last-candle times, "Not investment advice."; on narrow charts the times shrink and the note is
left out). File name: `MarketLevelMap_<SYMBOL>_<TF>_<YYYYMMDD-HHMM>UTC.png` (download time, UTC). Older
PNG-only publications offer no download.

A chart narrower than 720 CSS px (phones, upright tablets) is drawn 960 px wide (and at least 560 px high) for the
image — download and "Share with image…" — so a phone gives the same wide picture as a computer
(`LiveChart` `screenshot({ w, h })`: resized, captured and put back in one task, so the chart on screen does not
move; the right edge and the candle width are kept, so the image shows more candles to the left). Wider charts are
captured as they are.

The downloaded image also carries this view's tables beside the chart, the same as the admin desk's "PNG with
tables" (`fullImage()`): Price Action → at a glance, price range, FVG, structure; Critical Zones → support and
resistance zones; then the indicator card (its by-timeframe table and each indicator's name and state, without the
explanations) when the card is shown. Titles, column heads and values only. The chart itself carries whatever is
on it: the indicators turned on in the menu (lines, Supertrend, SAR, Ichimoku, VWAP, the RSI / Stochastic RSI /
MACD / OBV panes), divergences, event markers and the member's drawings; the title bar lists the indicators turned
on (or their count when the list does not fit). The tables get 62 % of the chart's width, but at least ~440
and at most ~540 CSS px: readable columns for a phone-sized chart, no wide empty gap (and wider image) on a large
screen. The share sheet's image ("Share with image…") stays the chart alone.

## Chart sharing

The chart header's Share button opens a menu:

- **X (Twitter)** — `x.com/intent/post?text=…&url=…`; **Telegram** — `t.me/share/url?url=…&text=…`. Both share
  the analysis page link `https://marketlevelmap.com/bulletin?asset=<SYMBOL>&tf=<tf>` with a short text
  ("BTCUSDT · 4H · Critical Zones · MarketLevelMap"; "Kritik Bölgeler" on the Turkish page).
- **Copy link** — the same link to the clipboard ("Link copied").
- **Share with image…** (first in the menu) — only where the browser can share files (`navigator.canShare({ files })`, i.e. most
  phones): the same PNG as Download plus the text and link go to the system share sheet. The PNG is built
  when the menu opens, so the share call stays inside the tap. Needs `chartDownload` to be allowed too.

Link previews show the site logo image and the shared chart's title (README "Link previews"); the chart
itself is not in the card.

On phones (≤ 600 px) the chart buttons (Share, Download, Expand) show icons only and carry `aria-label`s.

### Feature plans (premium)

`assets/features.js` decides who may use a feature: `PLAN = { chartDownload: "all", chartShare: "all" }`, where a value is
`"all"`, `"premium"` or `"off"`. `Features.state(name)` answers `allowed`, `locked` (premium-only and the
visitor is not premium: the button shows a lock, "For premium members", and does nothing) or `off`
(hidden). There are no accounts yet, so `isPremium()` returns false; a membership check plugs in there.
This only shapes the page — it is not access control, since anything drawn in a browser can be captured.

## Market table sparkline

The market table's Analysis column shows a 7-day price line per asset (`assets/sparkline.js`, wired in
`index.html`). It is decoration for the link to the analysis page; it reads no report and no zones.

- **Where it shows:** desktop only (`min-width: 701px`). On mobile, and on desktop until the line is drawn
  or when no data could be loaded, the cell shows the bar-chart icon instead. Resizing a narrow window to
  desktop width loads the lines then. All rows load at once (no IntersectionObserver: it does not fire in
  hidden or emulated panes, and the table is short).
- **Data:** 84 closed 2h candles (7 days) from Binance REST in the visitor's browser,
  `data-api.binance.vision/api/v3/klines?interval=2h&limit=84`, close = `k[4]`. Requests never pass through
  Cloudflare (Binance refuses Workers). If Binance cannot be reached, the 1h candles the local program
  uploads to R2 are used (`data.marketlevelmap.com/candles/index.json` → `<SYMBOL>/1h/<last archive>.json`
  plus `latest.json`, merged by open time). R2 has no 2h files, so only 1h candles opening on an odd UTC hour
  are kept: their close is the close of the 2h candle that opened an hour earlier. Checked against Binance:
  identical closes.
- **Live end:** the last point is replaced by the table's live price; a row is redrawn at most every 5 s.
- **Colour:** green (`--up`) if the live price is at or above the first close, red (`--down`) otherwise,
  with a dot on the last point. The link's `aria-label` carries the 7-day change ("7 days +2.41%").
- **Cache:** series are kept 10 minutes in localStorage under `mlm-spark-v2`. Change the key whenever the
  series format or candle size changes, so browsers do not draw old series. At least 12 points are needed.
- **Size:** 112 × 32 px SVG (2 px padding); the column is 132 px wide on desktop.

History: the first version (PR #36) used 168 × 1h candles and drew the nearest support/resistance zone of
the asset's report as faint bands behind the line. The bands looked cluttered and were removed together
with the switch to 2h candles (PR #37).

## Installable app (PWA)

The site can be added to the home screen (Android: install prompt or browser menu; iPhone: Safari → Share → Add
to Home Screen) and then opens full screen as "MLMap". No store and no push notifications.

- `manifest.webmanifest` (one for both languages; `start_url` `/?source=pwa`), icons in `assets/icons/`
  (192, 512, 512 maskable, 180 apple-touch; logo symbol on the dark background `#10161d`).
- Every page's head carries the manifest, theme-color, apple-touch-icon and app-title tags and loads
  `assets/pwa.js` (service worker registration, offline notice, install button / iPhone hint — dismissed for good
  once closed, never shown inside the installed app). The library generator adds the same tags.
- `sw.js` (site root), cache `mlm-v1` — market data is never served stale while the network works:
  pages network-first (offline: last copy, else `offline.html`); `/api/publication`, `/api/events`,
  `/api/archive` network-first (offline: last copy + "offline – data may not be up to date" notice);
  `/api/prices` never cached; `/assets/*` and the manifest stale-while-revalidate; other origins (exchanges,
  `data.marketlevelmap.com` candles) and websockets untouched. Updates install at once (`skipWaiting` +
  `clients.claim`); bump `VERSION` in `sw.js` when its rules change so old caches are deleted.
- `_headers` keeps `sw.js` and the manifest out of the CDN/browser cache and sets the manifest's content type;
  `_routes.json` keeps them and `offline.html` out of Pages Functions.



`/tr/kutuphane/…` and `/en/library/…` are static pages generated from `content/library` (one YAML file and one
SVG per pattern, both languages in the same file) by `scripts/build-library.mjs`, which also writes `sitemap.xml`.
The generated pages are committed, so Pages still has no build step: after changing the content run
`cd scripts && npm ci && node build-library.mjs` and commit the result. The `Library` GitHub check runs
`node build-library.mjs --check` on every PR and fails on invalid content or out-of-date pages. Authoring rules
(schema, SVG colour classes, URLs) are in `content/library/README.md`. Each language has its own URL so search
engines index both; the other pages link to the library in the visitor's language.

**Library links from the chart** (16 Dec 2026): in the analysis chart's Indicators menu every indicator with a
library page has a small book icon at the end of its row (`IND_LIB` in `bulletin.html`); it opens the page in the
visitor's language in a new tab, so the chart stays as it is. New pages for the indicators added that day: Footprint
(`footprint`), TPO profile (`tpo-profile`), Long/short ratio (`long-short-ratio`) and Spot–perp basis
(`spot-perp-basis`); the CVD, open interest, funding, liquidations pages describe their analysis chart panes.

Weekly events link to the library: a concept with `event_keywords` (and optional `event_countries`) is listed in
the generated `assets/library-events.json`; `assets/event-links.js` adds a small book icon after an event title on
the weekly events page and the market page when a keyword appears in the title at the start of a word (case-insensitive, so Turkish suffixes match) and
the event's country matches. Nothing needs to be added to the hand-made events files.

`_routes.json` keeps `assets/`, the library pages, `sitemap.xml` and `robots.txt` out of Pages Functions, so they
do not run the middleware or count towards the Functions quota (library pages carry their own preview tags).

## Engine data contracts (R2)

The local engine does not publish these yet; the site reads them as soon as they exist. Until then the
sections stay hidden on marketlevelmap.com and are filled with sample data on preview hosts (see below).

**Report JSON** — one per chart, referenced from its entry in `site-publication/active.json` as
`"report": { "objectKey": "…", "mediaType": "application/json" }` and served at
`/api/publication/report/<publicationId>`:

```json
{
  "symbol": "BTCUSDT", "timeframe": "1h", "method": "cz",
  "analyzedAt": "2026-10-16T10:21:00Z",
  "note": { "tr": "…", "en": "…" },
  "noteSource": { "tr": "Algoritma tarafından üretildi, editör tarafından kontrol edildi", "en": "…" },
  "zones": [ { "type": "resistance", "low": 86200, "high": 86900, "formedAt": "2026-09-22", "drawn": true } ],
  "levels": [ { "code": "DO", "price": 82116 }, { "code": "MH", "price": 83158 }, { "code": "PWO", "price": 83773.12 },
              { "code": "MO", "price": 83623.59 }, { "code": "YO", "price": 87648.21 }, { "code": "OATH", "price": 125708.42 } ],
  "levelsAsOf": "2026-10-19T11:00:00Z"
}
```

`type` is `resistance` or `support` (and `equilibrium` in PA reports); `drawn: false` zones appear only
under "Show all zones", dashed. `method` is `cz`, `cz_short` or `pa`.

**Support or resistance is read at the current price, not taken from the report** (user 2026-12-15: only where the
price entered the zone, no share-of-the-zone rule): a Critical Zone below the price is support, above it resistance;
inside it, the side of the last candle that stood wholly outside it (it came from there; `live-chart.js` `zoneSide`).
Where no candles are at hand (tables without a chart, scanner, flow) the report's `type` stands for a zone the price
is inside (`MarketUI.zoneSide`). The report's `type` is the side at its analysis candle.

PA reports (`method: "pa"`) carry the range as three zones (`resistance` = RH, `equilibrium` = EQ, `support`
= RL; no `formedAt`) and may carry the drawn FVG boxes, at most one per direction:

```json
"fvg": [ { "id": "f1a2b3c4", "direction": "bullish", "low": 78490.79, "high": 79800.05,
           "gapLow": 78490.79, "gapHigh": 80555.54, "filledPercent": 36.6,
           "state": "partially_mitigated", "createdAt": "2026-10-20T08:00:00Z" } ],
"fvgAsOf": "2026-10-26T07:59:59Z"
```

`low`–`high` is the remaining (drawn) gap, `gapLow`–`gapHigh` the original gap. `fvgAsOf` (ISO-8601, present
with `fvg`) is the close of the last candle the fill was computed with.

PA reports may also carry the drawn structure (engine contract "PA raporunda Yapı"):

```json
"structure": { "state": "bearish",
  "protectedLevel": { "price": 82060.88, "kind": "high", "time": "2026-10-23T12:00:00Z" },
  "events": [ { "id": "bos-bearish-202610240400", "type": "BOS", "direction": "bearish", "level": 80939.54,
                "swingTime": "2026-10-22T16:00:00Z", "breakTime": "2026-10-24T04:00:00Z" } ],
  "sweeps": [ { "id": "sweep-rl-202610242200", "band": "RL", "time": "2026-10-24T22:00:00Z", "extreme": 80418.0 } ],
  "avwap": { "value": 81234.5, "anchorTime": "2026-10-23T12:00:00Z", "anchorPrice": 82060.88, "anchorKind": "high",
             "points": [ { "time": "2026-10-23T12:00:00Z", "value": 81990.1 } ], "asOf": "2026-10-26T07:59:59Z" },
  "asOf": "2026-10-26T07:59:59Z" }
```

`state` is `bullish` / `bearish` / `undetermined`; `protectedLevel` may be `null`; `type` is `BOS` or `CHOCH`;
`avwap` is optional (at most 1,000 points, one per candle from the anchor).
Level codes are the engine's Market Reference Levels, in this order: `DO`, `MH`, `MM`, `ML` (Monday
high/mid/low), `WO`, `PWO`, `MO`, `YO`, `OATH` (highest Binance candle; shown as the market table's ATH).
`levelsAsOf` is when they were computed. `DO`, `WO` and `MO` prefer the live exchange feed and fall back
to the report; the other levels are shown with "as of `levelsAsOf`". Without a report the note falls back
to the entry's `analysisComment` text.

**Archive JSON** (engine contract "Arşiv: önceki analizler — V1") — one immutable-history file per market
pair, `site-publication/archive/<marketPair>.json` (e.g. `BTCUSDT.json`), written by the local engine when an
activation replaces a chart's entry. Each item is the replaced pointer entry plus its analysis and live times:

```json
{ "schemaVersion": "marketlevelmap-site-archive-v1", "marketPair": "ETHUSDT",
  "items": [ { "graphicKey": "PA:ETHUSDT:1h", "publicationId": "publication-…", "packageId": "pub-…",
               "sourceReleaseId": "…", "analyzedAt": "2026-10-24T08:59:59Z", "liveFrom": "…", "liveUntil": "…",
               "rangeStatus": "CONFIRMED",
               "report": { "objectKey": "publication-packages/…", "mediaType": "application/json", "sizeBytes": 1, "sha256": "…" } } ] }
```

- `/api/archive?symbol=<marketPair>` returns the items, newest analysis first, without object keys. An item whose
  `publicationId` is in the active pointer is left out, and the same release published more than once (same
  `graphicKey` and `sourceReleaseId`) is one row: its newest publication, `liveFrom` of the first, `liveUntil` of the last.
  Archived objects never change, so they are served with a one-day cache.
- `/api/archive/report/<publicationId>?symbol=<marketPair>` and `/api/archive/image/…` and `/api/archive/comment/…` serve
  only an object listed in that pair's archive file (404 otherwise); `publication-packages/` is never listed.
- Old analysis view: `bulletin.html?asset=<marketPair>&method=<cz|pa>&tf=<tf>&at=<publicationId>` draws the archived
  report on today's candles with an "Archive · <analysis date> · Back to the current analysis" strip; nothing is
  recomputed; only that chart is shown, and sharing it shares the archive link. Not in the sitemap.
- "Earlier analyses" on the analysis page shows the pair's latest items and links to `archive.html`, which lists
  every item by date, method and timeframe.

**Events JSON** — maintained by hand, one simple list per language so the Turkish list can include
Turkey-only events: `site-events/events.en.json` and `site-events/events.tr.json` in the private bucket,
served by `/api/events?lang=en|tr` (the pages ask for the current language and refetch on a switch):

```json
[
  { "date": "2026-10-22", "time": "11:00", "country": "TR", "title": "TCMB faiz kararı", "actual": "" },
  { "date": "2026-10-24", "time": "", "country": "CRYPTO", "title": "Avalanche (AVAX) token unlock", "actual": "" }
]
```

`time` is UTC; an empty `time` means the date is known but not the hour (shown as "—"). `country` is 2–6
capital letters (`US`, `TR`, `EU`, `CRYPTO`). Optional per row: `impact` (`VERY_HIGH`, `HIGH`, `MEDIUM`),
`previous`, `forecast`, `sourceUrl` (https), `enabled: false`. Invalid rows are dropped. If the requested
language's file is missing the other language is used, then the legacy bilingual `site-events/events.json`
(`{ "events": [ { "startAt", "datePrecision", "title": { "tr", "en" }, … } ] }`). With no file at all the API
answers `{ events: [], error }` and the pages say the events could not be loaded.

## Sample data on previews

`assets/demo-data.js` generates zones, key levels, notes, archive rows and events around the live price.
It is used only on preview hosts (`*.pages.dev`, `localhost`) or with `?demo=1` (`?demo=0` turns it off),
never on marketlevelmap.com by default, and every section it fills shows a "Sample data" badge.

## Social media planner (removed)

Removed on 2026-12-16 (user): the admin panel's Social media tab and `/api/auth/admin/social*` are gone; the admin
panel shows only the members. The tables `social_posts` and `social_settings` stay in `USERS_DB`, unused. Older
notes in this README that mention the social desk describe how it was.

## Accounts

**Access rule (28 Nov 2026):** guests see the candles of every asset and timeframe and the market data (indicators,
multi-timeframe indicator table, key levels, volume profile, events, comparison). The analysis (support and
resistance zones, Price Action range, FVG, structure, timeframe alignment, the note) is for approved members only, on
every timeframe, 1D included (`isOpenEntry` is always false; guests get `guestReport`). No blurred band over the
chart any more: a side card "Analysis for members" with the sign-in link. Live flow, the flow summary and the
multi view are members only. Price Action is never shown without a PA analysis.

Sign-in with Google, the profile, membership verification, the admin panel and the guest / member split
(steps 1–3 of the membership plan; Telegram comes later).

- **Server:** `functions/api/auth/[[path]].js`: `google/start`, `google/callback`, `me`, `register`, `profile`,
  `delete`, `logout` under `/api/auth/`. Responses are `Cache-Control: no-store` and the service worker never
  caches `/api/auth/*`.
- **Cloudflare settings:** D1 binding `USERS_DB` (database `marketlevelmap-users`); variables `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET` (secret), `SESSION_SECRET` (secret, 64 random hex characters), `ADMIN_EMAILS` (comma
  separated). The tables (`users`, `x_locks`) are created by the code on first use.
- **Google client:** the redirect URI is `<origin>/api/auth/google/callback`, so every origin used (the site and
  the branch preview) must be listed under the client's origins and redirect URIs.
- **Cookies:** `mlm_session` (HttpOnly, HMAC-signed with `SESSION_SECRET`, 30 days) and `mlm_li` (readable hint
  only, so pages ask `/api/auth/me` only when a session exists); `mlm_oauth` and `mlm_signup` are short-lived
  and limited to `/api/auth`. Each session token carries its own id (`jti`); signing out stores it in
  `revoked_sessions` until the token would have expired, so a copied cookie stops working (22 Dec 2026 review; tokens
  from before have no id and run out within 30 days). Signing out on one device does not end the others.
- **Sign-up:** a new Google user is stored only after accepting the privacy notice on `/account`
  (consent version `2026-11-08` is saved with the account).
- **Profile:** e-mail, name and picture from Google; X username (fixed once approved; saving it sends the account
  for verification); Telegram username (typed by hand); a permanent verification code `MLM-XXXX-XXXX`; status
  `registered` → `pending` → `approved` / `rejected` / `suspended`. A rejected user re-applies by saving the X
  username again with the same code.
- **Verification steps** (account page, until approval): one card, three numbered steps — 1. the X username field
  and its Save button; 2. follow @marketlevelmap on X (required; a button opens the profile; the note says accounts
  that do not follow are not approved and that our replies would otherwise land in X "Message requests"); 3. send the
  code by DM from that X account (code with Copy). Under them: approval after a manual check, usually within 24 hours.
  After approval the X username field moves to the "Usernames" card (locked) and the steps go away.
- **Messages** (admins → one user, and the user's replies): the admin panel's "Message" button on a user opens their
  earlier messages (date, read or not, delete; replies under each) and a box to start a new one (at most 2000
  characters, 200 rows per user). The user reads them on `messages.html` (`/messages`, noindex) as threads: the admin
  message, then its replies oldest first ("You" / "MarketLevelMap"). Tabs "Unread" (first, the page opens on it) and
  "All", with counts; with nothing unread a "Show all messages" link leads to "All". A thread is unread while the
  admin message or an admin answer in it is unread (accent edge, bold, "Unread", "Mark as read"); a click on it marks
  it read, "Mark all as read" marks the rest; opening the page marks nothing.
  - **Replies:** every user (applicants included) can answer an admin message with "Reply" — no new threads, no
    reply to a reply; at most 1000 characters and 10 replies in 24 hours. Replying marks the thread read.
  - **Admins** get a third tab, "Sent": every thread with any user (at most 200), the ones with replies no admin has
    read first ("n new replies", the reply tagged "New", "Seen" once read), then by the latest message; recipient
    (name · X username · e-mail), date, read state, Delete (the thread with its replies), and "Answer" to write in the
    thread. A click on a thread with new replies marks them read; answering does too. After a delete the page loads
    everything again in place (both lists, the tab counts and the header badge via `MLMAccount.refresh()`), keeping
    the open tab and the search text; the admin panel's per-user history refreshes the badge the same way. Search covers the messages,
    replies included, and the recipient's name, e-mail, X username or code.
  - **Badges:** the header account button counts the user's unread admin messages, plus for admins the unread replies
    and the waiting applications; its menu always has "Messages" (with the count). The account page shows "You have n
    unread message(s) → Messages" under the status.
  - **Data:** table `messages` (`id, user_id, body, created_at, read_at, from_user, reply_to`; `from_user` 1 = the
    user's reply, `reply_to` = the admin message it answers; `read_at` = read by the other side; the two columns are
    added to an older table by `ALTER TABLE` on first use), deleted with the account. API: `GET messages` (threads),
    `POST messages/read { ids? }`, `POST messages/reply { id, body }`, `GET admin/messages?userId=`,
    `GET admin/messages/sent?q=`, `POST admin/message { userId, body, replyTo? }`, `POST admin/messages/read { ids }`,
    `POST admin/message/remove { id }`; `me` carries `unread` (and `replyCount` for admins). No e-mail or push yet
    (planned: e-mail second, push in December).
- **Deletion:** removes the account; the X username stays reserved for 30 days (`x_locks`).
- **Header:** `assets/account.js` (on every page, library pages included) shows "Sign in" or the profile menu;
  admins also get an "Admin panel" link.
- **Members only** (step 3): only `approved` accounts are members. On `/api/publication/report/…` and
  `/api/archive/report/…` every timeframe but **1D** is cut on the server for everyone else: the response keeps
  only what names the chart (`locked: true`, see `guestReport`); comments and images of those timeframes answer 403.
  Members get the full object with `Cache-Control: private, no-store`; 1D stays public and cacheable. The index
  carries `viewer { member, status }` and per entry `restricted` / `locked`; archive items carry `restricted`. A
  database error keeps the data locked. On a locked timeframe the analysis page shows the candles only (no
  indicators, key levels, volume profile or Fibonacci), a blurred band over the price pane and a side card with
  the call to action (sign in / complete membership / account), locks download and hides share, and marks other
  timeframes "Members only" in "Structure by timeframe" and in the archive lists, where they are not links.
  Visitors who are not members land on Critical Zones 1D when the link names no timeframe; the timeframe
  alignment box is for members. `assets/account.js` fires `mlm-account` once the user is known.
- **Admin panel** (`/admin`, step 2): only for e-mails in `ADMIN_EMAILS`, checked on the server
  (`admin/users`, `admin/action`). Tabs per status with counts; search by code (dashes optional), e-mail, name
  or X / Telegram username. Actions: approve (needs an X username), reject (with a note shown to the user),
  suspend (with a note), reinstate. Approval sends no message: the user is told by X DM by hand.

## Shared assets and browser caches

Pages link the files in `assets/` (`site.css`, `disclaimer.js`, `market-cache.js`, `market-feed.js`,
`market-ui.js`, `demo-data.js`, `sparkline.js`, `features.js`, `live-chart.js` and the rest) with a `?v=` content hash
so browsers, the CDN and the service worker pick up new versions. After editing any of them run
`cd scripts && node build-hashes.mjs`: every `assets/…?v=` tag in the root pages gets the first 8 hex of the file's
SHA-256. CI runs it with `--check` and fails on a tag that does not match its file (22 Dec 2026 review: tags were
updated by hand and `bulletin-words.js` and `account.js` had fallen behind). The header logos get theirs from
`build-pages.mjs` (SHA-1), the library pages from `build-library.mjs`, the flow and analysis scripts from their builds.
