#!/usr/bin/env node
// GSS Phase 2 verifier — validates the architecting-solution outputs.
// Usage: node validate-architecture.mjs <docs/ai-delivery/<product_slug>>
// Exit 0 = pass, 1 = fail (with precise messages).

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const target = process.argv[2];
if (!target || process.argv[2] === "--help") {
  console.error("usage: node validate-architecture.mjs <docs/ai-delivery/<product_slug>/directory>");
  process.exit(1);
}
const dir = path.resolve(target);

const errors = [];
const ok = (m) => console.log(`  [ok]   ${m}`);
const bad = (m) => { errors.push(m); console.log(`  [FAIL] ${m}`); };

if (!existsSync(dir)) {
  console.error(`error: directory not found: ${dir}`);
  process.exit(1);
}
console.log(`validate-architecture: ${dir}`);

const read = (rel) => {
  const p = path.join(dir, rel);
  if (!existsSync(p)) { bad(`missing file: ${rel}`); return null; }
  return readFileSync(p, "utf8");
};

const arch = read("ARCHITECTURE.md");
const openapi = read("openapi.yaml");
const plan = read("PLAN.md");

if (arch === null || openapi === null || plan === null) {
  finish();
}

// 1. No JWT/OTP *implementation* in ARCHITECTURE.md (negations like "no JWT" / "ممنوعیت JWT/OTP" are OK)
const jwtOtpTerm = /\b(jwt|jsonwebtoken|otp|one-time[- ]passcode)\b/i;
const jwtOtpNegation = /\b(no|without|never|forbid(?:den)?|disallow(?:ed)?|prohibit(?:ed)?|zero|none)\b.{0,40}\b(jwt|jsonwebtoken|otp|one-time[- ]passcode)\b|\b(jwt|jsonwebtoken|otp|one-time[- ]passcode)\b.{0,40}\b(forbidden|disallowed|prohibited|banned)\b|(?:ممنوع(?:یت)?|بدون|نه|صفر)\s*(?:\/|\s)*(?:jwt|otp)/i;
const hits = [];
arch.split(/\r?\n/).forEach((line, i) => {
  if (!jwtOtpTerm.test(line)) return;
  if (jwtOtpNegation.test(line)) return;
  hits.push(`line ${i + 1}: ${line.trim()}`);
});
if (hits.length) bad(`ARCHITECTURE.md mentions JWT/OTP (session must be Redis+_lsr only): ${hits.join(" | ")}`);
else ok("no JWT/OTP implementation referenced in ARCHITECTURE.md");

// 2. Green/Yellow zone split present
if (/green[\s\S]{0,200}yellow|yellow[\s\S]{0,200}green/i.test(arch)) ok("Green/Yellow Zone split found in ARCHITECTURE.md");
else bad("ARCHITECTURE.md has no Green/Yellow Zone split section");

// 3. At least one role with valid role_spec@organ_path pattern
const roleRe = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*@([A-Z0-9]{2,})([A-Z0-9]*)?(#[a-z0-9_]+)?$/i;
let roles = 0;
for (const line of arch.split(/\r?\n/)) {
  const m = line.match(/`?([a-z][a-z0-9_.]*@[A-Z0-9]+(?:#[a-z0-9_]+)?)`?/i);
  if (m && roleRe.test(m[1])) { roles++; if (roles === 1) ok(`valid role notation found (e.g. ${m[1]})`); }
}
if (roles === 0) bad("no valid `role_spec@organ_path[#tag]` role found in ARCHITECTURE.md");

// 4. openapi.yaml: valid /api/v1/ paths
const pathLines = openapi.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith("paths:")).length;
if (!pathLines) bad("openapi.yaml has no `paths:` block");
const routeRe = /^\s{2,}\/(api\/v1\/[^\s:]+):[ \t]*$/m;
const apiRoutes = [...openapi.matchAll(/^\s{2,}\/(api\/v1\/[^\s:]+):[ \t]*$/gm)].map((m) => m[1]);
const otherRoutes = [...openapi.matchAll(/^\s{2,}\/(?!api\/v1\/)[^\s:]+(?::[a-z]+)?(?::|\s|$)/gm)].filter((m) => !/^[a-z]+:[a-z0-9._-]+$/i.test(m[0].trim())).map((m) => m[0].trim());
if (apiRoutes.length) ok(`${apiRoutes.length} route path(s) under /api/v1/`);
else bad("no /api/v1/ route paths found in openapi.yaml");
if (otherRoutes.length) bad(`routes outside /api/v1/ found: ${[...new Set(otherRoutes)].join(", ")}`);

function finish() {
  console.log(`\nvalidate-architecture: ${errors.length ? "FAIL" : "PASS"} (${errors.length} error(s))`);
  if (errors.length) process.exit(1);
}
finish();
