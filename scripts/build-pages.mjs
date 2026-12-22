// Writes the shared header and footer (scripts/site-shell.mjs) into the hand-written pages (README "Page shell").
// The pages stay hand-written; only their <header>…</header> and <footer>…</footer> are replaced, so a menu link is
// changed in one place. `--check` (CI) fails when a page is not what this would write.
//   node build-pages.mjs [--check]
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_SCRIPT, pageFooter, pageHeader } from "./site-shell.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
// Each page and the menu link it marks as the current page (none for pages the menu does not list).
const PAGES = {
  "index.html": { current: "market", riskButton: false },
  "bulletin.html": { current: "analysis" },
  "flow.html": { current: "flow" },
  "board.html": { current: "board" },
  "market-map.html": { current: "market-map" },
  "weekly-events.html": { current: "weekly-events" },
  "etf.html": { current: "etf" },
  "multi.html": { current: "multi" },
  "members.html": { current: "members" },
  "returns.html": {},
  "archive.html": {},
  "account.html": {},
  "messages.html": {},
  "admin.html": {},
  "404.html": {},
};
const asset = (file) => `${file}?v=${createHash("sha1").update(readFileSync(join(ROOT, file))).digest("hex").slice(0, 8)}`;

const stale = [];
for (const [file, opt] of Object.entries(PAGES)) {
  const path = join(ROOT, file), was = readFileSync(path, "utf8");
  let html = was;
  const swap = (re, part, what) => {
    if (!re.test(html)) throw new Error(`${file}: no ${what} found`);
    html = html.replace(re, part);
  };
  // The header (with its closing wrapper, where the page has one) and the page script after it; the older inline
  // "Keep the header…" script is the one it replaced.
  swap(/<header>[\s\S]*?<\/header>(<\/div>)?\n?(?:<script>\/\* (?:Page shell|Keep the header)[\s\S]*?<\/script>)?/, (_, wrap = "") => `${pageHeader(opt.current, asset)}${wrap}\n${PAGE_SCRIPT}`, "<header>");
  swap(/<footer>[\s\S]*?<\/footer>/, () => pageFooter({ riskButton: opt.riskButton !== false }), "<footer>");
  if (html === was) continue;
  if (CHECK) stale.push(file);
  else { writeFileSync(path, html); console.log(`wrote ${file}`); }
}
if (stale.length) {
  console.error(`Out of date (run node build-pages.mjs): ${stale.join(", ")}`);
  process.exit(1);
}
console.log(CHECK ? `Pages are up to date (${Object.keys(PAGES).length} pages).` : "Pages built.");
