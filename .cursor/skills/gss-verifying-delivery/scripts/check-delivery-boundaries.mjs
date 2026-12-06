#!/usr/bin/env node
// GSS Phase 5 verifier — PR zone boundaries + delivery report.
// Usage: node check-delivery-boundaries.mjs <repo-root> <product_slug> [--paths a/b/c ...]
//   Changed paths come from `git status --porcelain` when no --paths given
//   (falls back to state.json artifacts).
// Exit 0 = pass, 1 = fail.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const args = process.argv.slice(2);
if (args.length < 2 || args[0] === "--help") {
  console.error("usage: node check-delivery-boundaries.mjs <repo-root> <product_slug> [--paths <p1> <p2> ...]");
  process.exit(1);
}
const root = path.resolve(args[0]);
const slug = args[1];
if (!existsSync(root)) { console.error(`error: repo root not found: ${root}`); process.exit(1); }
console.log(`check-delivery-boundaries: root=${root} product=${slug}`);

const errors = [];
const ok = (m) => console.log(`  [ok]   ${m}`);
const bad = (m) => { errors.push(m); console.log(`  [FAIL] ${m}`); };

const rel = (p) => path.relative(root, p).split(path.sep).join("/");

// Collect changed paths
let paths = [];
const di = args.indexOf("--paths");
if (di >= 0) {
  // --paths: absolute or repo-relative
  paths = args.slice(di + 1).map((p) => (path.isAbsolute(p) ? p : path.join(root, p)));
} else {
  try {
    const out = execSync("git status --porcelain", { cwd: root, encoding: "utf8" });
    paths = out.split(/\r?\n/).filter(Boolean).map((l) => path.join(root, l.slice(3).trim()));
  } catch {
    // not a git repo — fall back to state.json artifacts
    const statePath = path.join(root, "docs", "ai-delivery", slug, "state.json");
    if (!existsSync(statePath)) { bad("not a git repo and no docs/ai-delivery/<product_slug>/state.json to read artifacts from"); }
    else {
      const st = JSON.parse(readFileSync(statePath, "utf8"));
      for (const ph of Object.values(st.phases ?? {})) for (const a of ph.artifacts ?? []) paths.push(path.join(root, a));
      ok(`no git; using state.json artifacts (${paths.length} path(s))`);
    }
  }
}
if (!paths.length) { console.log("  [warn] no changed paths found — nothing to classify"); }
else ok(`${paths.length} changed path(s) to classify`);

// Classify
const green = [];
const yellow = [];
const red = [];
const other = [];
for (const p of paths) {
  const r = rel(p);
  const isGreen =
    /^services\/[a-z0-9-]+\/\d{2}-/.test(r) ||
    /^frontends\/[a-z0-9-]+\/\d{2}-mf-/.test(r) ||
    /^databases\/[a-z0-9-]+\/\d{2}-/.test(r) ||
    /^specs\/medu-apps\//.test(r) ||
    /^docs\/ai-delivery\//.test(r);
  const isRed =
    /^services\/general\//.test(r) ||
    /^apps\/gateway\/src\/middleware\//.test(r) ||
    /^apps\/gateway\/src\/lib\//.test(r);
  const isYellow =
    r === "apps/gateway/src/config/services.ts" ||
    /^apps\/shell\//.test(r) ||
    /^packages\//.test(r) ||
    /^sso-parts\//.test(r) ||
    r === "package.json";
  if (isRed) red.push(r);
  else if (isGreen) green.push(r);
  else if (isYellow) yellow.push(r);
  else other.push(r);
}
ok(`Green: ${green.length} | Yellow: ${yellow.length} | Red: ${red.length} | other: ${other.length}`);
if (other.length) console.log(`  [info] other (review manually): ${other.join(", ")}`);

// 1. Red Zone changes = hard fail
if (red.length) bad(`Red Zone file(s) changed (forbidden without Platform Touch): ${red.join(", ")}`);
else ok("no Red Zone changes");

// 2. Yellow Zone files in the product PR = fail (must be separate platform/<desc> patches)
if (yellow.length) bad(`Yellow Zone file(s) present in product PR changes (document as platform/<desc> patch, keep out of the product PR): ${yellow.join(", ")}`);
else ok("no Yellow Zone files in product PR");

// 3. delivery-report.md exists
const report = path.join(root, "docs", "ai-delivery", slug, "delivery-report.md");
if (existsSync(report)) ok("delivery-report.md present");
else bad(`missing docs/ai-delivery/${slug}/delivery-report.md`);

console.log(`\ncheck-delivery-boundaries: ${errors.length ? "FAIL" : "PASS"} (${errors.length} error(s))`);
if (errors.length) process.exit(1);
