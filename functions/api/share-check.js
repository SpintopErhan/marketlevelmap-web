// Tokenized stock check (README "Tokenized stocks", share check): how far each token was from its real share at the
// share's official close, over the last 20 trading days. GET /api/share-check →
//   { source, at, stocks: { AMD: { pair, days, meanAbs, maxAbs, maxDate, last, lastDate, flagged }, … } }
// - Real share: SoSoValue v3 daily candles ("official_close"), 9 requests from the shared minute budget (`reserve`).
// - Token: the site's hourly candles (data.marketlevelmap.com, this month's file and last month's): the close of the
//   hourly candle that ends at 16:00 New York time on each trading day.
// - flagged: a difference above 1% on any of those days (a token with little trading can stick or drift).
// Stored in D1 (snapshots, "share-check:v2"), refreshed when older than 12 hours (30 minutes after a failed try).
// Anthropic and SpaceX tokens have no listed share and are not checked.
import { readSnapshot, writeSnapshot } from "../_shared/snapshots.js";
import { reserve } from "./etf-flows.js";

const V3 = "https://openapi.sosovalue.com/openapi/v3/instruments/";
const CANDLES = "https://data.marketlevelmap.com/candles/";
const KEY = "share-check:v2"; // v2: reads v3's data.candles
const SHARES = ["AAPL", "NVDA", "TSLA", "MSFT", "AMZN", "GOOGL", "META", "MSTR", "AMD"];
const FRESH_MS = 12 * 3600 * 1000, RETRY_MS = 30 * 60 * 1000, DAYS = 20, LIMIT = 0.01;

function json(value, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store" } });
}
// v3 answers { data: { candles: [...] } } (as the probe reads it); a plain list or { list } is accepted too.
export function rowsOf(b) {
  const d = b && b.data !== undefined ? b.data : b;
  if (Array.isArray(d)) return d;
  for (const k of ["candles", "list", "items", "rows"]) if (d && Array.isArray(d[k])) return d[k];
  return [];
}
// UTC seconds of 16:00 in New York on a trading date (EDT or EST).
const NY_HOUR = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" });
export function closeUtc(date) {
  const [y, m, d] = date.split("-").map(Number);
  for (const h of [20, 21]) { const t = Date.UTC(y, m - 1, d, h) / 1000; if (Number(NY_HOUR.format(new Date(t * 1000))) === 16) return t; }
  return Date.UTC(y, m - 1, d, 21) / 1000;
}
// shares: [[trade_date, close]], hourly: Map(openSec → close) → the comparison of the last DAYS trading days.
export function compare(shares, hourly) {
  const out = [];
  for (const [date, close] of shares.slice().sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const tk = hourly.get(closeUtc(date) - 3600);
    if (tk > 0 && close > 0) out.push([date, tk / close - 1]);
  }
  const last = out.slice(-DAYS);
  if (!last.length) return null;
  let max = last[0];
  for (const x of last) if (Math.abs(x[1]) > Math.abs(max[1])) max = x;
  const meanAbs = last.reduce((a, x) => a + Math.abs(x[1]), 0) / last.length;
  const r = (v) => Math.round(v * 100000) / 100000;
  return { days: last.length, meanAbs: r(meanAbs), maxAbs: r(max[1]), maxDate: max[0], last: r(last[last.length - 1][1]), lastDate: last[last.length - 1][0], flagged: Math.abs(max[1]) > LIMIT };
}

async function getJson(url, headers) {
  try { const r = await fetch(url, { headers: { Accept: "application/json", ...(headers || {}) }, signal: AbortSignal.timeout(8000) }); return r.ok ? await r.json() : null; } catch (_) { return null; }
}
async function hourlyOf(pair, now) {
  const d = new Date(now), prev = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const files = await Promise.all([getJson(CANDLES + pair + "/1h/latest.json"), getJson(CANDLES + pair + "/1h/" + prev + ".json")]);
  const m = new Map();
  for (const f of files) for (const c of (f && Array.isArray(f.candles) ? f.candles : [])) if (Array.isArray(c) && Number(c[4]) > 0) m.set(Number(c[0]), Number(c[4]));
  return m;
}
export async function refresh(env, old, now = Date.now()) {
  const out = { ...(old || {}), schemaVersion: "marketlevelmap-share-check-v1", triedAt: new Date(now).toISOString(), problem: null };
  if (!env.SOSOVALUE_API_KEY) { out.problem = "no key"; return out; }
  if (!(await reserve(env.USERS_DB, SHARES.length, now))) { out.problem = "busy"; return out; }
  const stocks = {};
  await Promise.all(SHARES.map(async (s) => {
    const pair = s + "CUSDC";
    const [body, hourly] = await Promise.all([getJson(V3 + s + ".US/candles?interval=1d&limit=40", { "x-soso-api-key": env.SOSOVALUE_API_KEY }), hourlyOf(pair, now)]);
    const shares = rowsOf(body).filter((r) => r && r.trade_date && Number(r.close) > 0 && !r.provisional).map((r) => [r.trade_date, Number(r.close)]);
    const c = shares.length && hourly.size ? compare(shares, hourly) : null;
    if (c) stocks[s] = { pair, ...c };
  }));
  if (Object.keys(stocks).length) { out.stocks = stocks; out.at = new Date(now).toISOString(); }
  else out.problem = "no rows";
  return out;
}

export async function onRequestGet({ env, waitUntil }) {
  const db = env.USERS_DB, now = Date.now();
  const stored = await readSnapshot(db, KEY), data = stored && stored.data;
  const tried = data && data.triedAt ? now - Date.parse(data.triedAt) : Infinity;
  const due = (!data || !data.at || now - Date.parse(data.at) > FRESH_MS) && tried > RETRY_MS;
  const run = () => refresh(env, data, Date.now()).then(async (fresh) => { await writeSnapshot(db, KEY, fresh, Date.now()); return fresh; });
  const answer = (d) => json({ source: "SoSoValue (shares), MarketLevelMap candles (tokens)", at: d.at, stocks: d.stocks }, 200, 1800);
  if (data && data.stocks) { if (due && waitUntil) waitUntil(run().catch(() => null)); return answer(data); }
  if (!due) return json({ error: "unavailable", problem: (data && data.problem) || null });
  try { const fresh = await run(); return fresh.stocks ? answer(fresh) : json({ error: "unavailable", problem: fresh.problem || null }); }
  catch (_) { return json({ error: "unavailable" }); }
}
