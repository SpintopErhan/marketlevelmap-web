// Deribit options for the live flow page's options panel (README "Live order flow", panel `opt`).
//   GET /api/options?currency=BTC → { currency, source: "deribit", fetchedAt, rows: [[instrument, openInterest,
//   volume24h, markIvPct, underlyingPrice]] }
// Deribit cannot be reached from some networks (Turkey among them), so the book summary is fetched here, cut down to
// what the panel uses and kept in this location's cache for a minute: whatever the number of visitors, Deribit gets
// at most one request a minute per currency and location.
const DERIBIT = "https://www.deribit.com/api/v2/public/get_book_summary_by_currency";
const TTL = 60;

function json(value, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store" } });
}

export async function onRequestGet({ request }) {
  const currency = String(new URL(request.url).searchParams.get("currency") || "").toUpperCase();
  if (currency !== "BTC" && currency !== "ETH") return json({ error: "currency" }, 400);
  const cache = caches.default, key = new Request(`https://cache.marketlevelmap/options/${currency}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const r = await fetch(`${DERIBIT}?currency=${currency}&kind=option`, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; MarketLevelMap/1.0; +https://marketlevelmap.com)" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) { const text = (await r.text()).slice(0, 300); throw new Error(`deribit ${r.status}: ${text}`); }
    const body = await r.json();
    if (!body || !Array.isArray(body.result)) throw new Error("deribit shape");
    const rows = body.result.filter((x) => x && typeof x.instrument_name === "string")
      .map((x) => [x.instrument_name, Number(x.open_interest) || 0, Number(x.volume) || 0, Number(x.mark_iv) || 0, Number(x.underlying_price) || 0]);
    const res = json({ currency, source: "deribit", fetchedAt: Date.now(), rows }, 200, TTL);
    await cache.put(key, res.clone());
    return res;
  } catch (e) {
    // 200 with the reason: Cloudflare replaces a function's 502 with its own page. The panel falls back without rows.
    return json({ error: "deribit unavailable", detail: String(e && e.message || e).slice(0, 400) });
  }
}
