// Saved week summaries of the market map page (README "Market map page", week summary archive).
// The summary is worked out in the browser (assets/market-report.js); an admin's browser saves the closed week's
// summary once, in both languages, and everyone can read the saved weeks back.
//   GET  /api/week-summary                 → { weeks: [{ from, to, isoWeek, savedAt }] } newest first
//   GET  /api/week-summary?week=YYYY-MM-DD → { from, to, isoWeek, asOf, savedAt, tr: [..], en: [..] } or 404
//   POST /api/week-summary { from, to, isoWeek, asOf, tr, en, replace? } → admin only; keeps an existing week unless
//        replace is true. Stored in the D1 snapshots table under "week-summary:<from>".
import { adminUser } from "./auth/[[path]].js";
import { readSnapshot, writeSnapshot } from "../_shared/snapshots.js";

const PREFIX = "week-summary:";
const DAY_MS = 86400000;
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));

function json(body, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store" } });
}
// A week is Monday to Monday (UTC), as the closed-changes periods; a few plain sentences per language.
export function validWeek(b) {
  if (!b || !isDate(b.from) || !isDate(b.to)) return null;
  const from = Date.parse(b.from + "T00:00:00Z"), to = Date.parse(b.to + "T00:00:00Z");
  if (new Date(from).getUTCDay() !== 1 || to - from !== 7 * DAY_MS || to > Date.now()) return null;
  const lines = (a) => Array.isArray(a) && a.length >= 1 && a.length <= 12 && a.every((x) => typeof x === "string" && x.length > 0 && x.length <= 800);
  if (!lines(b.tr) || !lines(b.en)) return null;
  const isoWeek = Number(b.isoWeek);
  return { from: b.from, to: b.to, isoWeek: isoWeek >= 1 && isoWeek <= 53 ? isoWeek : null, asOf: isDate(b.asOf) ? b.asOf : null, tr: b.tr, en: b.en };
}

export async function onRequestGet(context) {
  const db = context.env.USERS_DB, url = new URL(context.request.url), week = url.searchParams.get("week");
  if (!db) return json({ weeks: [] });
  if (week) {
    if (!isDate(week)) return json({ error: "week" }, 400);
    const snap = await readSnapshot(db, PREFIX + week);
    return snap ? json(Object.assign({ savedAt: new Date(snap.at).toISOString() }, snap.data), 200, 300) : json({ error: "not found" }, 404);
  }
  try {
    const rows = await db.prepare("SELECT key, body, updated_at FROM snapshots WHERE key LIKE ? ORDER BY key DESC LIMIT 104").bind(PREFIX + "%").all();
    const weeks = (rows.results || []).map((r) => { try { const d = JSON.parse(r.body); return { from: d.from, to: d.to, isoWeek: d.isoWeek, savedAt: new Date(Number(r.updated_at)).toISOString() }; } catch (_) { return null; } }).filter(Boolean);
    return json({ weeks }, 200, 60);
  } catch (_) { return json({ weeks: [] }); }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!(await adminUser(request, env))) return json({ error: "admin only" }, 403);
  const db = env.USERS_DB; if (!db) return json({ error: "no database" }, 500);
  let body = null; try { body = await request.json(); } catch (_) {}
  const week = validWeek(body); if (!week) return json({ error: "invalid" }, 400);
  const key = PREFIX + week.from;
  if (!(body && body.replace === true) && (await readSnapshot(db, key))) return json({ ok: true, kept: true });
  await writeSnapshot(db, key, week, Date.now());
  return json({ ok: true, saved: week.from });
}
