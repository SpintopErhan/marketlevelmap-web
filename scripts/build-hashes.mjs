// Content hashes (?v=) of the assets the hand-written root pages load (README "Asset versions"). Every
// `src="assets/…?v=…"` and `href="assets/…?v=…"` in a root *.html gets the first 8 hex digits of the file's SHA-256, so
// a changed file gets a new URL and no browser, CDN or service worker keeps the old one. The header logos are left to
// build-pages.mjs (site-shell.mjs, SHA-1) and the library pages to build-library.mjs. With --check nothing is written:
// it fails when a tag does not match its file.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const shell = readFileSync(join(ROOT, "scripts/site-shell.mjs"), "utf8");
const hashes = new Map();
const hashOf = (file) => {
  if (!hashes.has(file)) hashes.set(file, createHash("sha256").update(readFileSync(join(ROOT, file))).digest("hex").slice(0, 8));
  return hashes.get(file);
};
const TAG = /((?:src|href)="\/?)(assets\/[^"?#]+)\?v=([0-9a-f]*)"/g;

let stale = 0;
for (const page of readdirSync(ROOT).filter((f) => f.endsWith(".html")).sort()) {
  const path = join(ROOT, page), html = readFileSync(path, "utf8");
  const next = html.replace(TAG, (all, head, file, v) => {
    if (shell.includes(file) || !existsSync(join(ROOT, file))) return all;
    const h = hashOf(file);
    if (h === v) return all;
    stale++;
    if (check) console.error(`${page}: ${file}?v=${v} should be ?v=${h}`);
    return `${head}${file}?v=${h}"`;
  });
  if (next !== html && !check) { writeFileSync(path, next); console.log(`updated ${page}`); }
}
if (check && stale) { console.error(`${stale} stale ?v= tag(s): run node build-hashes.mjs`); process.exit(1); }
