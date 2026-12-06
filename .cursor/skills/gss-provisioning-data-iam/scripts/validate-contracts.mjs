#!/usr/bin/env node
// GSS Phase 3b verifier — checks DB/IAM contracts against the locked openapi.yaml.
// Usage: node validate-contracts.mjs <docs/ai-delivery/<product_slug>/> <repo-root>
//   repo root must contain: databases/..., specs/medu-apps/<domain>/<product_slug>/
// Exit 0 = pass, 1 = fail.

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
if (args.length < 2 || args[0] === "--help") {
  console.error("usage: node validate-contracts.mjs <docs/ai-delivery/<product_slug>/> <repo-root>");
  process.exit(1);
}
const docDir = path.resolve(args[0]);
const root = path.resolve(args[1]);
const productSlug = path.basename(docDir).replace(/\/+$/, "");

const errors = [];
const ok = (m) => console.log(`  [ok]   ${m}`);
const bad = (m) => { errors.push(m); console.log(`  [FAIL] ${m}`); };

for (const p of [docDir, root]) {
  if (!existsSync(p)) { console.error(`error: path not found: ${p}`); process.exit(1); }
}
console.log(`validate-contracts: docs=${docDir} root=${root} product=${productSlug}`);

// Discover product db dir: databases/<area>/<NN>-<slug> matching productSlug
const dbDirs = [];
const dbRoot = path.join(root, "databases");
if (existsSync(dbRoot)) {
  for (const area of readdirSync(dbRoot)) {
    const areaDir = path.join(dbRoot, area);
    if (!statSync(areaDir).isDirectory()) continue;
    for (const d of readdirSync(areaDir)) {
      if (statSync(path.join(areaDir, d)).isDirectory()) dbDirs.push(path.join(areaDir, d));
    }
  }
}
if (!dbDirs.length) bad("no product database directory found under databases/<area>/<NN>-*/");
let dbDir = null, schemaSql = null, ssoParts = [];
const preferred = dbDirs.filter((d) => path.basename(d).replace(/^\d{2}-/, "") === productSlug);
const candidates = preferred.length ? preferred : dbDirs;
for (const d of candidates) {
  const s = path.join(d, path.basename(d).replace(/^\d{2}-/, "") + ".schema.sql");
  const s0 = path.join(d, "schema.sql");
  const ssoDir = path.join(d, "sso-parts");
  if (existsSync(s) || existsSync(s0)) {
    dbDir = d;
    schemaSql = existsSync(s) ? s : s0;
    ssoParts = existsSync(ssoDir)
      ? readdirSync(ssoDir, { withFileTypes: true })
          .filter((e) => e.isFile() && e.name.endsWith(".sql")).map((e) => path.join(ssoDir, e.name))
      : [];
    break;
  }
}
if (!dbDir) bad("no <product_slug>.schema.sql (or schema.sql) found in any databases/<area>/<NN>-* directory");
else {
  ok(`schema: ${path.relative(root, schemaSql)}`);
  if (ssoParts.length >= 2) ok(`${ssoParts.length} sso-parts SQL file(s)`);
  else bad(`expected >=2 sso-parts/*.sql (01-iam-app, 02-iam-roles-and-api-access), found ${ssoParts.length}`);
}

// openapi operations
const openapiPath = path.join(docDir, "openapi.yaml");
if (!existsSync(openapiPath)) { bad("missing openapi.yaml in docs dir"); finish(); }
const openapi = readFileSync(openapiPath, "utf8");
const ops = [];
let currentPath = null;
for (const line of openapi.split(/\r?\n/)) {
  const t = line.replace(/\s+$/, "");
  const pm = t.match(/^\s{2,}\/(api\/v1\/[^\s:]+):$/);
  if (pm) { currentPath = "/" + pm[1]; continue; }
  const mm = t.match(/^\s{4,}(get|post|put|patch|delete):/i);
  if (mm && currentPath) ops.push(`${mm[1].toUpperCase()} ${currentPath}`);
}
if (!ops.length) bad("no /api/v1/ operations extracted from openapi.yaml");
else ok(`${ops.length} API operation(s) from openapi.yaml`);

const internalOps = ops.filter((op) => /\/internal\//i.test(op));
if (internalOps.length) {
  ok(`${internalOps.length} internal/flow|jobs operation(s) detected — must be locked to a non-user role (e.g. flow_runtime_internal) and authenticated via x-internal-secret at the service`);
}

// api_access_rules inserts — 1:1 with openapi ops (default deny 403)
// Internal callbacks are still counted 1:1 so Gateway default-deny covers them; they must NOT list end-user roles.
let aclText = ssoParts.map((f) => readFileSync(f, "utf8")).join("\n");
const inserts = [...aclText.matchAll(/INSERT\s+INTO\s+[\w."]*api_access_rules[\s\S]*?;?/gi)];
if (inserts.length < ops.length) {
  bad(`api_access_rules has ${inserts.length} INSERT(s) but openapi.yaml has ${ops.length} operation(s) — unregistered endpoints fall to default-deny 403, so 1:1 is required`);
} else if (inserts.length > ops.length) {
  bad(`api_access_rules has ${inserts.length} INSERT(s) for ${ops.length} openapi operation(s) — check for duplicates/stray rules`);
} else {
  ok(`api_access_rules: ${inserts.length} INSERT(s) == ${ops.length} openapi operation(s) (1:1)`);
}
for (const op of internalOps) {
  const p = op.split(" ")[1];
  const chunk = aclText.includes(p) ? aclText.slice(Math.max(0, aclText.indexOf(p) - 80), aclText.indexOf(p) + p.length + 200) : "";
  if (/apps\.[a-z0-9_.]*\.(author|reader|expert|knowledge_manager|kms_team|system_admin)/i.test(chunk) && !/flow_runtime_internal/i.test(chunk)) {
    bad(`internal op ${op} appears granted to end-user roles — lock to flow_runtime_internal (or equivalent) only`);
  }
}
if (internalOps.length && /flow_runtime_internal/i.test(aclText)) {
  ok("internal ops locked via flow_runtime_internal role in api_access_rules");
}
// every openapi path appears somewhere in acl text
const missingInAcl = ops.filter((op) => {
  const p = op.split(" ")[1].replace(/\{[^}]+\}/g, ".*");
  const re = new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, (c) => (c === "*" ? ".*" : `\u0000`)).replace(/\u0000/g, ".*"), "i");
  return !re.test(aclText);
});
if (missingInAcl.length) bad(`openapi path(s) not covered by any api_access_rules INSERT: ${missingInAcl.join(", ")}`);

// specs JSON validity + index.spec.json key fields
const specRoot = path.join(root, "specs", "medu-apps");
let jsonFiles = 0, indexChecked = false;
if (existsSync(specRoot)) {
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".json")) {
        jsonFiles++;
        try { JSON.parse(readFileSync(p, "utf8")); }
        catch (err) { bad(`invalid JSON: ${path.relative(root, p)} — ${err.message}`); }
        if (e.name === "index.spec.json") {
          const idx = JSON.parse(readFileSync(p, "utf8"));
          const need = ["specFolder", "runtimeRoot", "entityCore", "flows", "forms"];
          const missing = need.filter((k) => !(k in idx));
          if (missing.length) bad(`index.spec.json missing key fields: ${missing.join(", ")}`);
          else { ok(`index.spec.json key fields present (${need.join(", ")})`); indexChecked = true; }
        }
      }
    }
  };
  for (const domain of readdirSync(specRoot)) {
    const dd = path.join(specRoot, domain);
    if (!statSync(dd).isDirectory()) continue;
    for (const prod of readdirSync(dd)) {
      const pd = path.join(dd, prod);
      if (statSync(pd).isDirectory()) walk(pd);
    }
  }
}
if (!jsonFiles) bad("no spec JSON files found under specs/medu-apps/<domain>/<product_slug>/");
else if (jsonFiles && !errors.some((e) => e.startsWith("invalid JSON"))) ok(`${jsonFiles} spec JSON file(s) parse OK`);
if (jsonFiles && !indexChecked) bad("no index.spec.json found in specs tree");

console.log(`\nvalidate-contracts: ${errors.length ? "FAIL" : "PASS"} (${errors.length} error(s))`);
if (errors.length) process.exit(1);

function finish() {
  console.log(`\nvalidate-contracts: FAIL (${errors.length} error(s))`);
  process.exit(1);
}
