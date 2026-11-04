#!/usr/bin/env node
/**
 * Apply internship location registration UPDATE patch to flow_orchestrator.
 * Does not print secrets. Uses UPDATE-only SQL (no DELETE/INSERT).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadEnvFile(rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) return null;
  const env = {};
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return env;
}

const env =
  loadEnvFile('services/general/03-1-flow-admin/.env') ||
  loadEnvFile('services/general/03-2-flow-runtime/.env') ||
  {};

const host = env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost';
const port = env.FLOW_ORCHESTRATOR_DB_PORT || '5432';
const db = env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator';
const user = env.FLOW_ORCHESTRATOR_DB_USER || 'postgres';
const pass = env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres';

function runPsql(args) {
  const r = spawnSync('psql', ['-h', host, '-p', String(port), '-U', user, '-d', db, ...args], {
    env: { ...process.env, PGPASSWORD: pass },
    encoding: 'utf8',
  });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.status !== 0) process.exit(r.status || 1);
}

const patch = path.join(root, 'databases/assessment/03-internship/flow-data/patches/internship.flow.location-registration-v6-update.20260723120510.sql');
const repair = path.join(root, 'databases/assessment/03-internship/flow-data/patches/internship.flow.repair-location-instance-version-v5.20260701092704.sql');

console.log(`Applying UPDATE patch to ${host}:${port}/${db} as ${user}`);
runPsql(['-v', 'ON_ERROR_STOP=1', '-f', patch]);
runPsql(['-v', 'ON_ERROR_STOP=1', '-f', repair]);
runPsql([
  '-c',
  `SELECT id, key, version, status FROM flow_specs WHERE key = 'internship.location.registration.v1';`,
]);
console.log('Done.');
