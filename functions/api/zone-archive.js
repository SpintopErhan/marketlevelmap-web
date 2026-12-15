import { viewerAccess } from "./auth/[[path]].js";

// The zone archive of one published chart (README "Zone replay"): the program writes
// `site-publication/zone-archive/<PAIR>_<TF>.json` with each new analysis, cut at that analysis's candle (schema
// marketlevelmap-zone-archive-v1: the first evaluation's table and every event since). Members only, like the reports.
const SYMBOL = /^[A-Z0-9]{2,20}$/;
const TIMEFRAMES = new Set(["1h", "4h", "1d", "1w"]);

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const symbol = (url.searchParams.get("symbol") || "").toUpperCase();
  const tf = (url.searchParams.get("tf") || "").toLowerCase();
  if (!SYMBOL.test(symbol) || !TIMEFRAMES.has(tf)) return json({ error: "Invalid symbol or timeframe." }, 400);
  const bucket = context.env.MARKETLEVELMAP_PUBLIC;
  if (!bucket) return json({ error: "R2 binding MARKETLEVELMAP_PUBLIC is not configured." }, 503);
  const access = await viewerAccess(context.request, context.env);
  if (!access.member) return json({ error: "members_only", locked: true }, 403);
  try {
    const object = await bucket.get(`site-publication/zone-archive/${symbol}_${tf.toUpperCase()}.json`);
    if (!object) return json({ error: "No zone archive for this chart." }, 404);
    const data = await object.json();
    if (!data || data.schemaVersion !== "marketlevelmap-zone-archive-v1") return json({ error: "No zone archive for this chart." }, 404);
    return json(data);
  } catch (_) {
    return json({ error: "The zone archive could not be read." }, 500);
  }
}
