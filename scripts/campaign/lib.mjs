/**
 * ابزار مشترک نصب محلی. SQL با پکیج pg اجرا می‌شود تا psql و Docker لازم نباشد.
 */
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(here, '../..');
const LOCAL_CONFIG = join(here, 'config.local.env');

const require = createRequire(join(REPO_ROOT, 'package.json'));
export const pg = require(require.resolve('pg', { paths: [join(REPO_ROOT, 'services/general/00-sso')] }));
export const bcrypt = require(require.resolve('bcrypt', { paths: [join(REPO_ROOT, 'services/general/00-sso')] }));

const GENERATED_KEYS = [
  'CAMPAIGN_APP_DB_PASSWORD',
  'CAMPAIGN_INTERNSHIP_READ_DB_PASSWORD',
  'CAMPAIGN_INTERNSHIP_WRITE_DB_PASSWORD',
  'CAMPAIGN_SESSION_SECRET',
  'CAMPAIGN_JWT_SECRET',
  'CAMPAIGN_INTERNAL_API_SECRET',
  'CAMPAIGN_FLOW_RUNTIME_SECRET',
  'CAMPAIGN_QR_SECRET',
];

function parseEnvFile(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return out;
}

/** ترتیب اولویت: متغیر محیطی، config.local.env، config.defaults.env. رمزهای نبوده تولید و ذخیره می‌شوند. */
export function loadConfig() {
  const local = parseEnvFile(LOCAL_CONFIG);
  const missing = GENERATED_KEYS.filter((k) => !local[k] && !process.env[k]);
  if (missing.length) {
    const lines = missing.map((k) => `${k}=${randomBytes(24).toString('hex')}`);
    appendFileSync(LOCAL_CONFIG, `# ساخته‌شده موقع نصب\n${lines.join('\n')}\n`, 'utf8');
    Object.assign(local, parseEnvFile(LOCAL_CONFIG));
  }
  const cfg = { ...parseEnvFile(join(here, 'config.defaults.env')), ...local };
  for (const k of Object.keys(process.env)) if (k.startsWith('CAMPAIGN_')) cfg[k] = process.env[k];
  for (const k of ['SSO', 'BASE_ENTITY', 'FLOW', 'INTERNSHIP', 'KMS', 'LIMS']) {
    if (!cfg[`CAMPAIGN_DB_${k}`]) continue;
    if (!/^campaign_[a-z0-9_]+$/.test(cfg[`CAMPAIGN_DB_${k}`] || '')) {
      throw new Error(`CAMPAIGN_DB_${k} باید با campaign_ شروع شود و فقط حروف کوچک، عدد و _ داشته باشد.`);
    }
  }
  return cfg;
}

/** دیتابیس‌های هسته که init/reset می‌سازد. KMS/LIMS جدا با seed اختصاصی ساخته می‌شوند. */
export function databaseNames(cfg) {
  return [cfg.CAMPAIGN_DB_SSO, cfg.CAMPAIGN_DB_BASE_ENTITY, cfg.CAMPAIGN_DB_FLOW, cfg.CAMPAIGN_DB_INTERNSHIP];
}

export function pgUrl(cfg, user, password, db, query = '') {
  const auth = `${encodeURIComponent(user)}:${encodeURIComponent(password)}`;
  return `postgresql://${auth}@${cfg.CAMPAIGN_PG_HOST}:${cfg.CAMPAIGN_PG_PORT}/${db}${query}`;
}

export const adminUrl = (cfg, db = 'postgres') => pgUrl(cfg, cfg.CAMPAIGN_PG_ADMIN_USER, cfg.CAMPAIGN_PG_ADMIN_PASSWORD, db);
export const appUrl = (cfg, db) => pgUrl(cfg, 'campaign_app', cfg.CAMPAIGN_APP_DB_PASSWORD, db);

export async function withClient(connectionString, fn) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** فایل SQL را اجرا می‌کند. خط‌های دستور psql (مثل \set) حذف می‌شوند. */
export async function runSqlFile(client, relPath) {
  const sql = readFileSync(join(REPO_ROOT, relPath), 'utf8')
    .split(/\r?\n/)
    .filter((l) => !/^\s*\\/.test(l))
    .join('\n');
  try {
    await client.query(sql);
  } catch (e) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // اتصال تراکنش بازی نداشت
    }
    throw new Error(`خطا در ${relPath}: ${e.message}`);
  }
  console.log(`  ✓ ${relPath}`);
}
