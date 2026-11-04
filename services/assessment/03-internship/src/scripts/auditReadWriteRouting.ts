/**
 * Static + live audit: HTTP verbs vs SQL routed to read/write pools.
 * Usage: npx tsx src/scripts/auditReadWriteRouting.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readPool,
  writePool,
  statementUsesWriteConnection,
} from '../db/readWritePools.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(here, '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === 'dist') continue;
      walk(p, out);
    } else if (ent.isFile() && /\.(ts|js)$/.test(ent.name) && !ent.name.endsWith('.test.ts')) {
      out.push(p);
    }
  }
  return out;
}

const HTTP_RE = /\b(?:router|app)\.(get|post|put|patch|delete)\(\s*(['"`])([^'"`]*?)\2/gi;

type SqlHit = {
  file: string;
  line: number;
  preview: string;
  usesWrite: boolean;
  kind: string;
};

function classifySql(sql: string): string {
  const s = sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ').trim();
  const m = s.match(/^([a-z]+)/i);
  return (m?.[1] || 'UNKNOWN').toUpperCase();
}

function previewSql(sql: string): string {
  return sql.replace(/\s+/g, ' ').trim().slice(0, 120);
}

function lineOf(content: string, index: number): number {
  return content.slice(0, index).split(/\n/).length;
}

const files = walk(srcRoot);
const httpCounts: Record<string, number> = {};
const httpSamples: Array<{ method: string; path: string; file: string }> = [];
const sqlHits: SqlHit[] = [];
const dynamicQueryFiles = new Set<string>();

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  const rel = path.relative(srcRoot, file).replace(/\\/g, '/');

  let hm: RegExpExecArray | null;
  const httpRe = new RegExp(HTTP_RE.source, 'gi');
  while ((hm = httpRe.exec(content))) {
    const method = hm[1]!.toUpperCase();
    httpCounts[method] = (httpCounts[method] || 0) + 1;
    if (httpSamples.length < 200) {
      httpSamples.push({ method, path: hm[3] || '', file: rel });
    }
  }

  // dynamic SQL: query(variable) without string literal as first arg
  const dyn = content.match(/\b(?:query|client\.query|db\.query)\(\s*[a-zA-Z_$]/g);
  if (dyn?.length) dynamicQueryFiles.add(rel);

  // Extract string/template literals that follow query(
  const marker = /\b(?:query|client\.query|db\.query)\(\s*/g;
  let mark: RegExpExecArray | null;
  while ((mark = marker.exec(content))) {
    let i = mark.index + mark[0].length;
    while (i < content.length && /\s/.test(content[i]!)) i += 1;
    const q = content[i];
    if (q !== "'" && q !== '"' && q !== '`') continue;
    i += 1;
    let sql = '';
    let escaped = false;
    for (; i < content.length; i += 1) {
      const ch = content[i]!;
      if (escaped) {
        sql += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        sql += ch;
        escaped = true;
        continue;
      }
      if (ch === q) break;
      sql += ch;
    }
    if (!sql.trim()) continue;
    sqlHits.push({
      file: rel,
      line: lineOf(content, mark.index),
      preview: previewSql(sql),
      usesWrite: statementUsesWriteConnection(sql),
      kind: classifySql(sql),
    });
  }
}

const byKind: Record<string, { total: number; write: number; read: number }> = {};
for (const h of sqlHits) {
  if (!byKind[h.kind]) byKind[h.kind] = { total: 0, write: 0, read: 0 };
  byKind[h.kind]!.total += 1;
  if (h.usesWrite) byKind[h.kind]!.write += 1;
  else byKind[h.kind]!.read += 1;
}

/** Suspicious: write-looking kinds routed to read, or read-looking routed oddly */
const suspicious = sqlHits.filter((h) => {
  if (!h.usesWrite && /^(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE|COMMENT|GRANT|REVOKE|DO|CALL|COPY|REFRESH|VACUUM)$/.test(h.kind)) {
    return true;
  }
  // SELECT/WITH that contain writing keywords but marked read
  if (!h.usesWrite && /\b(insert|update|delete|merge)\b/i.test(h.preview) && /^(SELECT|WITH|EXPLAIN)$/.test(h.kind)) {
    return true;
  }
  return false;
});

/** SELECT FOR UPDATE should be write */
const forUpdateOnRead = sqlHits.filter(
  (h) => !h.usesWrite && /\bfor\s+(update|share|no\s+key\s+update|key\s+share)\b/i.test(h.preview),
);

const readOnlyKinds = sqlHits.filter((h) => !h.usesWrite);
const writeKinds = sqlHits.filter((h) => h.usesWrite);

console.log(
  JSON.stringify(
    {
      httpMethodCounts: httpCounts,
      sqlLiteralHits: sqlHits.length,
      routedToRead: readOnlyKinds.length,
      routedToWrite: writeKinds.length,
      bySqlKind: Object.fromEntries(
        Object.entries(byKind).sort((a, b) => b[1].total - a[1].total),
      ),
      suspiciousMisroutes: suspicious.slice(0, 50),
      forUpdateOnRead,
      dynamicQueryFirstArgFiles: [...dynamicQueryFiles].sort(),
      sampleHttp: Object.fromEntries(
        Object.keys(httpCounts).map((m) => [
          m,
          httpSamples.filter((s) => s.method === m).slice(0, 8),
        ]),
      ),
    },
    null,
    2,
  ),
);

/** Live: wrap pools to count where query() would go — already covered by statementUsesWriteConnection */
async function liveSanity() {
  const cases: Array<{ label: string; sql: string; expectWrite: boolean }> = [
    { label: 'GET launch-phases', sql: 'SELECT config_data FROM internship.app_config WHERE config_key = $1 LIMIT 1', expectWrite: false },
    { label: 'GET list', sql: 'SELECT id FROM internship.location_registrations LIMIT 10', expectWrite: false },
    { label: 'POST insert', sql: 'INSERT INTO internship.app_config (config_key, config_data) VALUES ($1, $2::jsonb)', expectWrite: true },
    { label: 'PUT/PATCH update', sql: 'UPDATE internship.app_config SET config_data = $2::jsonb WHERE config_key = $1', expectWrite: true },
    { label: 'DELETE', sql: 'DELETE FROM internship.app_config WHERE config_key = $1', expectWrite: true },
    { label: 'DDL', sql: 'CREATE TABLE IF NOT EXISTS internship._audit_probe(id int)', expectWrite: true },
    { label: 'FOR UPDATE', sql: 'SELECT id FROM internship.location_registrations WHERE id = $1::uuid FOR UPDATE', expectWrite: true },
    { label: 'WITH insert', sql: 'WITH x AS (INSERT INTO internship.app_config (config_key, config_data) VALUES ($1,$2::jsonb) RETURNING config_key) SELECT * FROM x', expectWrite: true },
    { label: 'CTE read', sql: 'WITH x AS (SELECT 1 AS n) SELECT * FROM x', expectWrite: false },
  ];

  const routing = cases.map((c) => {
    const usesWrite = statementUsesWriteConnection(c.sql);
    return {
      label: c.label,
      expectWrite: c.expectWrite,
      actualWrite: usesWrite,
      ok: usesWrite === c.expectWrite,
      pool: usesWrite ? 'write' : 'read',
    };
  });

  const t0 = performance.now();
  const readPing = await readPool.query('SELECT 1 AS n');
  const writePing = await writePool.query('SELECT 1 AS n');
  const liveMs = Number((performance.now() - t0).toFixed(1));

  console.log(
    JSON.stringify(
      {
        liveRoutingMatrix: routing,
        allRoutingOk: routing.every((r) => r.ok),
        livePing: {
          ms: liveMs,
          readOk: Boolean(readPing.rows[0]),
          writeOk: Boolean(writePing.rows[0]),
        },
      },
      null,
      2,
    ),
  );
}

await liveSanity();
await Promise.all([writePool.end(), readPool !== writePool ? readPool.end() : Promise.resolve()]);
