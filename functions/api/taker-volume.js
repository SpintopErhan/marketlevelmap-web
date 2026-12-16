// Perpetual taker volume for the analysis chart's Delta / CVD panes (trial; README roadmap "Candle delta and CVD").
//   GET /api/taker-volume?pair=BTCUSDT&tf=4h → { pair, tf, source: "okx", fetchedAt, rows: [[openSec, buyUsd, sellUsd]] }
// OKX's rubik taker volume of the USDT swap (taker-volume-contract, unit=2: USD; days and weeks on UTC: 1Dutc / 1Wutc),
// at most 1440 candles back, oldest first. OKX does not let browsers call this endpoint (no CORS), so it is fetched
// here. The whole history is kept in this location's cache for 6 hours and only its newest page is fetched again when
// it is more than a minute old. OKX allows 5 requests in 2 seconds: the pages are paced.
const OKX = "https://www.okx.com/api/v5/rubik/stat/taker-volume-contract";
const PERIOD = { "1h": "1H", "4h": "4H", "1d": "1Dutc", "1w": "1Wutc" };
const PAGES = 15, FULL_TTL = 6 * 3600, FRESH_MS = 60 * 1000;

function json(value, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store" } });
}

async function page(inst, period, end) {
  const url = `${OKX}?instId=${inst}&period=${period}&unit=2&limit=100${end ? `&end=${end}` : ""}`;
  const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`okx ${r.status}`);
  const body = await r.json();
  if (!body || body.code !== "0" || !Array.isArray(body.data)) throw new Error(`okx ${body && body.code}`);
  return body.data; // newest first: [ts ms, sell, buy]
}

function merge(rows, data) {
  const by = new Map(rows.map((r) => [r[0], r]));
  for (const x of data) {
    const t = Math.floor(Number(x[0]) / 1000), sell = Number(x[1]), buy = Number(x[2]);
    if (Number.isFinite(t) && Number.isFinite(sell) && Number.isFinite(buy)) by.set(t, [t, Math.round(buy), Math.round(sell)]);
  }
  return Array.from(by.values()).sort((a, b) => a[0] - b[0]);
}

export async function onRequestGet({ request }) {
  const q = new URL(request.url).searchParams;
  const pair = String(q.get("pair") || "").toUpperCase(), tf = String(q.get("tf") || "").toLowerCase();
  if (!/^[A-Z0-9]{2,15}USDT$/.test(pair) || !PERIOD[tf]) return json({ error: "pair or tf" }, 400);
  const inst = `${pair.replace(/USDT$/, "")}-USDT-SWAP`, period = PERIOD[tf];
  const cache = caches.default, key = new Request(`https://cache.marketlevelmap/taker-volume/${pair}/${tf}`);
  let doc = null;
  const hit = await cache.match(key);
  if (hit) { try { doc = await hit.json(); } catch (e) { doc = null; } }
  const now = Date.now();
  try {
    if (!doc) {
      let rows = [], end = null;
      for (let i = 0; i < PAGES; i++) {
        if (i) await new Promise((ok) => setTimeout(ok, 420));
        const data = await page(inst, period, end);
        rows = merge(rows, data);
        if (data.length < 100) break;
        end = Number(data[data.length - 1][0]) - 1;
      }
      doc = { pair, tf, source: "okx", fetchedAt: now, rows };
    } else if (now - doc.fetchedAt > FRESH_MS) {
      doc = { ...doc, rows: merge(doc.rows, await page(inst, period, null)), fetchedAt: now };
    } else {
      return json(doc, 200, 30);
    }
  } catch (e) {
    if (doc) return json(doc, 200, 30); // the kept history, a little older
    return json({ pair, tf, source: "okx", error: String(e && e.message || e).slice(0, 60), rows: [] }, 502);
  }
  await cache.put(key, new Response(JSON.stringify(doc), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${FULL_TTL}` } }));
  return json(doc, 200, 30);
}
