#!/usr/bin/env node
// GSS Phase 4a verifier — backend service invariants.
// Usage: node check-backend-invariants.mjs <services/assessment/<NN>-<product_slug>/>
// Exit 0 = pass, 1 = fail.

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";

const arg = process.argv[2];
if (!arg || arg === "--help") {
  console.error("usage: node check-backend-invariants.mjs <services/assessment/<NN>-<product_slug>/>");
  process.exit(1);
}
const svc = path.resolve(arg);
if (!existsSync(svc)) { console.error(`error: service directory not found: ${svc}`); process.exit(1); }
console.log(`check-backend-invariants: ${svc}`);

const errors = [];
const ok = (m) => console.log(`  [ok]   ${m}`);
const bad = (m) => { errors.push(m); console.log(`  [FAIL] ${m}`); };

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== "dist") yield* walk(p); }
    else yield p;
  }
}
const srcFiles = existsSync(path.join(svc, "src")) ? [...walk(path.join(svc, "src"))] : [];
if (!srcFiles.length) bad("no src/ files found in service");
const srcText = srcFiles.map((f) => readFileSync(f, "utf8")).join("\n");

// 1. package.json: build = tsc only, no esbuild
const pkgPath = path.join(svc, "package.json");
if (!existsSync(pkgPath)) {
  bad("missing package.json");
} else {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  if (pkg.scripts && pkg.scripts.build === "tsc") ok('build script is exactly "tsc"');
  else bad(`build script must be exactly "tsc", found: ${JSON.stringify(pkg.scripts?.build ?? null)}`);
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  if (deps.esbuild) bad("esbuild found in dependencies (backend build must be tsc-only)");
  else ok("no esbuild in dependencies");
  // 2. no JWT libraries
  const jwtLibs = Object.keys(deps).filter((d) => /^(jsonwebtoken|jose|@auth0\/jwt|@panva\/openapi-verify|jwks-rsa)$/.test(d));
  if (jwtLibs.length) bad(`JWT library(ies) in dependencies: ${jwtLibs.join(", ")} (session is Redis+_lsr only)`);
  else ok("no JWT libraries in dependencies");
}

// JWT/OTP strings in source
const jwtSrc = /\b(jsonwebtoken|jwt\.verify|jwt\.sign|createOAuth2Client|\bOTP\b)/i;
const jwtHits = srcFiles.filter((f) => jwtSrc.test(readFileSync(f, "utf8")));
if (jwtHits.length) bad(`JWT/OTP usage in source: ${jwtHits.map((f) => path.relative(svc, f)).join(", ")}`);

// 3. readWritePools + schemaReadiness (Gate H)
if (/readWritePools/.test(srcText)) ok("readWritePools pattern present");
else bad("readWritePools pattern not found (need separate read/write pools)");
if (/schemaReadiness/i.test(srcText)) ok("schemaReadiness (Gate H) present");
else bad("schemaReadiness (Gate H) not found in src/");

// no DDL/GRANT in startup src
const ddl = /\b(CREATE\s+TABLE|ALTER\s+TABLE|GRANT\s+ALL|GRANT\s+SELECT|CREATE\s+SCHEMA)\b/i;
const ddlFiles = srcFiles.filter((f) => ddl.test(readFileSync(f, "utf8")));
if (ddlFiles.length) bad(`DDL/GRANT statements in src/ (Gate H: zero DDL at startup): ${ddlFiles.map((f) => path.relative(svc, f)).join(", ")}`);
else ok("no CREATE TABLE / ALTER TABLE / GRANT in src/");

// 4. flow callbacks need x-internal-secret
if (/task\.send|x-internal-secret|flowCallback|flow-?runtime/i.test(srcText)) {
  if (/x-internal-secret/.test(srcText)) ok("flow callbacks present and guarded by x-internal-secret");
  else bad("flow/task.send paths present but x-internal-secret check missing");
} else {
  ok("no flow callback paths — x-internal-secret check not applicable");
}

console.log(`\ncheck-backend-invariants: ${errors.length ? "FAIL" : "PASS"} (${errors.length} error(s))`);
if (errors.length) process.exit(1);
