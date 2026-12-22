// Personal board rules (README "Personal board"), checked by /api/auth/board before a member's boards are stored;
// assets/board.js applies the same rules on the page.
export const BOARD_MAX = 5, BOARD_MAX_ITEMS = 24, BOARD_MAX_FLOWS = 3;
const BOARD_TYPES = { chart: 1, table: 1, heat: 1, flow: 1, mctx: 1, etf: 1, stable: 1, fed: 1, events: 1, returns: 1, rot: 1, vol: 1 };
// Tools a board holds once: the market table, the heat map and the site sections other than monthly returns.
const BOARD_ONCE = { heat: 1, table: 1, mctx: 1, etf: 1, stable: 1, fed: 1, events: 1, rot: 1, vol: 1 };
const BOARD_SIZE = /^[1-4]x[1-3]$/, BOARD_ID = /^[a-z0-9]{4,16}$/;
export function boardProblem(data) {
  if (!data || data.v !== 1 || !Array.isArray(data.boards)) return "shape";
  if (!data.boards.length || data.boards.length > BOARD_MAX) return "boards";
  const flows = new Set(), ids = new Set();
  let mobile = 0;
  for (const b of data.boards) {
    if (!b || !BOARD_ID.test(String(b.id)) || ids.has(b.id)) return "board_id";
    ids.add(b.id);
    if (typeof b.name !== "string" || !b.name.trim() || b.name.length > 40) return "name";
    if (!b.pc && !b.mobile) return "marks";
    if (b.mobile) mobile++;
    if (!Array.isArray(b.items) || b.items.length > BOARD_MAX_ITEMS) return "items";
    const once = new Set();
    const here = new Set();
    for (const it of b.items) {
      if (!it || !BOARD_ID.test(String(it.id)) || !BOARD_TYPES[it.type] || !BOARD_SIZE.test(String(it.size)) || typeof it.cfg !== "object" || !it.cfg) return "item";
      // A place on the four-column grid (it.x column 0–3, it.y row), when given.
      if (("x" in it || "y" in it) && !(Number.isInteger(it.x) && Number.isInteger(it.y) && it.x >= 0 && it.x <= 3 && it.y >= 0 && it.y <= 500)) return "item";
      if (BOARD_ONCE[it.type]) { if (once.has(it.type)) return it.type === "heat" ? "heat" : "once"; once.add(it.type); }
      if (it.type === "returns" && !/^[A-Za-z0-9]{2,20}$/.test(String(it.cfg.asset || ""))) return "item";
      if (it.type === "flow") {
        // One card per panel of a flow (cfg.panel); a flow is an asset and market, whatever its panels.
        const asset = String(it.cfg.asset || ""), market = it.cfg.market === "futures" ? "futures" : "spot", panel = String(it.cfg.panel || "");
        if (!/^[A-Z0-9]{2,20}$/.test(asset) || !/^[a-z]{2,6}$/.test(panel)) return "item";
        const key = asset + ":" + market;
        if (here.has(key + ":" + panel)) return "flow_twice";
        here.add(key + ":" + panel);
        flows.add(key);
      }
    }
  }
  if (mobile > 1) return "mobile";
  if (flows.size > BOARD_MAX_FLOWS) return "flows";
  return null;
}
