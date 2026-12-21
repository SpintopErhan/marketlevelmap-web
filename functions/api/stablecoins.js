// Stablecoins (README "Market map page", stablecoins): SoSoValue's daily charts, republished with credit.
//   GET /api/stablecoins → { source, fetchedAt, days: [[date, total, { usdt, usdc, … }]], flows: [[date, net, mcap]] }
//   - days: "stablecoin_total_market_cap": the total market cap of the stablecoins and each large one, USD, oldest first.
//   - flows: "fiat_backed_stablecoins_usd_pegged_mcap_net_inflows": the daily net inflow into fiat-backed USD
//     stablecoins (market cap above 100M) and their market cap.
// Two requests from the SoSoValue minute budget shared with the ETF flows (`reserve`), stored in D1 (snapshots, key
// "stablecoins:v1"), refreshed in the background when older than 6 hours (10 minutes after a failed try, a minute
// while nothing was ever loaded). The last row of a day can still change until SoSoValue settles it.
import { readSnapshot, writeSnapshot } from "../_shared/snapshots.js";
import { reserve } from "./etf-flows.js";

const API = "https://openapi.sosovalue.com/openapi/v1/analyses/";
const KEY = "stablecoins:v1";
const FRESH_MS = 6 * 3600 * 1000, RETRY_MS = 10 * 60 * 1000, RETRY_EMPTY_MS = 60 * 1000;
const COINS = ["usdt", "usdc", "usde", "dai", "usds", "rlusd", "usd1", "usdg", "pyusd", "u"];

function json(value, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store" } });
}
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const day = (ts) => { const n = Number(ts); return Number.isFinite(n) && n > 0 ? new Date(n > 1e11 ? n : n * 1000).toISOString().slice(0, 10) : null; };
function rowsOf(body) { const d = body && body.data !== undefined ? body.data : body; return Array.isArray(d) ? d : d && Array.isArray(d.list) ? d.list : []; }

// [[date, total, { coin: value }]] oldest first; a day without the total is left out.
export function daysFrom(body) {
  const by = new Map();
  for (const r of rowsOf(body)) {
    const d = r && day(r.timestamp), total = r && num(r.mcap);
    if (!d || !(total > 0)) continue;
    const coins = {};
    for (const c of COINS) { const v = num(r[c]); if (v != null && v > 0) coins[c] = v; }
    by.set(d, [d, total, coins]);
  }
  return Array.from(by.values()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
// [[date, net inflow, market cap]] oldest first.
export function flowsFrom(body) {
  const by = new Map();
  for (const r of rowsOf(body)) {
    const d = r && day(r.timestamp), net = r && num(r.fiat_backed_stablecoins_net_inflows);
    if (!d || net == null) continue;
    by.set(d, [d, net, num(r.fiat_backed_stablecoins_mcap)]);
  }
  return Array.from(by.values()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

async function soso(env, chart) {
  const r = await fetch(API + chart + "?limit=400", { headers: { "x-soso-api-key": env.SOSOVALUE_API_KEY, Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`sosovalue ${r.status}`);
  return r.json();
}
export async function refresh(env, old, now = Date.now()) {
  const out = { ...(old || {}), schemaVersion: "marketlevelmap-stablecoins-v1", triedAt: new Date(now).toISOString(), problem: null };
  if (!env.SOSOVALUE_API_KEY) { out.problem = "no key"; return out; }
  if (!(await reserve(env.USERS_DB, 2, now))) { out.problem = "busy"; return out; }
  const [a, b] = await Promise.all([soso(env, "stablecoin_total_market_cap"), soso(env, "fiat_backed_stablecoins_usd_pegged_mcap_net_inflows")].map((p) => p.catch((e) => ({ failed: String(e && e.message || e).slice(0, 60) }))));
  const days = daysFrom(a), flows = flowsFrom(b);
  // The stored history only grows: newer values replace a day, older days stay.
  const merge = (oldRows, rows) => { const m = new Map((oldRows || []).map((r) => [r[0], r])); rows.forEach((r) => m.set(r[0], r)); return Array.from(m.values()).sort((x, y) => (x[0] < y[0] ? -1 : 1)); };
  if (days.length) { out.days = merge(old && old.days, days); out.fetchedAt = new Date(now).toISOString(); }
  else out.problem = a && a.failed ? a.failed : "no rows";
  if (flows.length) out.flows = merge(old && old.flows, flows);
  return out;
}

export async function onRequestGet({ env, waitUntil }) {
  const db = env.USERS_DB, now = Date.now();
  const stored = await readSnapshot(db, KEY), data = stored && stored.data;
  const tried = data && data.triedAt ? now - Date.parse(data.triedAt) : Infinity;
  const due = (!stored || now - stored.at > FRESH_MS) && tried > (data && data.days ? RETRY_MS : RETRY_EMPTY_MS);
  const run = () => refresh(env, data, Date.now()).then(async (fresh) => { await writeSnapshot(db, KEY, fresh, fresh.fetchedAt && fresh.fetchedAt !== (data && data.fetchedAt) ? Date.now() : (stored ? stored.at : 0)); return fresh; });
  const answer = (d) => json({ source: "SoSoValue", fetchedAt: d.fetchedAt, days: d.days, flows: d.flows || [] }, 200, 600);
  if (data && data.days) {
    if (due && waitUntil) waitUntil(run().catch(() => null));
    return answer(data);
  }
  if (!due) return json({ error: "unavailable", problem: (data && data.problem) || null });
  try { const fresh = await run(); return fresh.days ? answer(fresh) : json({ error: "unavailable", problem: fresh.problem || null }); }
  catch (_) { return json({ error: "unavailable" }); }
}
