// Shared by several Functions (no route of its own).
// - Stored snapshots: one JSON answer per key in D1 (USERS_DB, table `snapshots`), with the time it was written.
//   Any failure here returns null / does nothing, so the caller builds the answer as if nothing were stored.
// - MACRO / YAHOO_HEADERS: the six macro items read from Yahoo (week summary, closed changes, macro change).

let tableReady = false;
async function snapshotTable(db) {
  if (!tableReady) {
    await db.prepare("CREATE TABLE IF NOT EXISTS snapshots (key TEXT PRIMARY KEY, body TEXT NOT NULL, updated_at INTEGER NOT NULL)").run();
    tableReady = true;
  }
  return db;
}
export async function readSnapshot(db, key) {
  if (!db) return null;
  try {
    const row = await (await snapshotTable(db)).prepare("SELECT body, updated_at FROM snapshots WHERE key = ?").bind(key).first();
    return row ? { data: JSON.parse(row.body), at: Number(row.updated_at) } : null;
  } catch (_) { return null; }
}
export async function writeSnapshot(db, key, data, at) {
  if (!db) return;
  try {
    await (await snapshotTable(db)).prepare("INSERT INTO snapshots (key, body, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at")
      .bind(key, JSON.stringify(data), at).run();
  } catch (_) { /* the answer is still served */ }
}

export const MACRO = [["dxy", "DX-Y.NYB"], ["us10y", "^TNX"], ["spx", "ES=F"], ["ndx", "NQ=F"], ["gold", "GC=F"], ["silver", "SI=F"]];
export const YAHOO_HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; MarketLevelMap/1.0)", Accept: "application/json" };
