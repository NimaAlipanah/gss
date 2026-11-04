/**
 * ساخت نقش‌ها و ۴ دیتابیس campaign_* و اعمال schema.
 * با --reset فقط دیتابیس‌هایی که نامشان با campaign_ شروع می‌شود پاک و از نو ساخته می‌شوند.
 */
import { adminUrl, appUrl, databaseNames, loadConfig, runSqlFile, withClient } from './lib.mjs';

const SCHEMA_DIR = 'databases/campaign/schema';

const quoteLiteral = (s) => `'${String(s).replace(/'/g, "''")}'`;

async function ensureRole(admin, role, password) {
  const exists = await admin.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [role]);
  const verb = exists.rowCount ? 'ALTER' : 'CREATE';
  await admin.query(`${verb} ROLE ${role} LOGIN PASSWORD ${quoteLiteral(password)}`);
}

export async function initDatabases(cfg, { reset = false } = {}) {
  const names = databaseNames(cfg);
  await withClient(adminUrl(cfg), async (admin) => {
    await ensureRole(admin, 'campaign_app', cfg.CAMPAIGN_APP_DB_PASSWORD);
    await ensureRole(admin, 'campaign_internship_read', cfg.CAMPAIGN_INTERNSHIP_READ_DB_PASSWORD);
    await ensureRole(admin, 'campaign_internship_write', cfg.CAMPAIGN_INTERNSHIP_WRITE_DB_PASSWORD);
    for (const db of names) {
      const found = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [db]);
      if (found.rowCount && !reset) {
        throw new Error(`دیتابیس ${db} از قبل هست. برای نصب از نو: npm run campaign:reset`);
      }
      if (found.rowCount) await admin.query(`DROP DATABASE ${db} WITH (FORCE)`);
      await admin.query(`CREATE DATABASE ${db} OWNER campaign_app ENCODING 'UTF8'`);
      console.log(`  ✓ دیتابیس ${db}`);
    }
  });

  const schemas = [
    [cfg.CAMPAIGN_DB_SSO, 'sso'],
    [cfg.CAMPAIGN_DB_BASE_ENTITY, 'base_entity'],
    [cfg.CAMPAIGN_DB_FLOW, 'flow_orchestrator'],
    [cfg.CAMPAIGN_DB_INTERNSHIP, 'internship'],
  ];
  for (const [db, name] of schemas) {
    await withClient(appUrl(cfg, db), (c) => runSqlFile(c, `${SCHEMA_DIR}/${name}.schema.sql`));
  }

  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_INTERNSHIP), async (c) => {
    await c.query(`
      GRANT USAGE ON SCHEMA internship TO campaign_internship_read;
      GRANT USAGE, CREATE ON SCHEMA internship TO campaign_internship_write;
      GRANT SELECT ON ALL TABLES IN SCHEMA internship TO campaign_internship_read;
      GRANT SELECT ON ALL SEQUENCES IN SCHEMA internship TO campaign_internship_read;
      GRANT ALL ON ALL TABLES IN SCHEMA internship TO campaign_internship_write;
      GRANT ALL ON ALL SEQUENCES IN SCHEMA internship TO campaign_internship_write;
      ALTER DEFAULT PRIVILEGES IN SCHEMA internship GRANT SELECT ON TABLES TO campaign_internship_read;
      ALTER DEFAULT PRIVILEGES IN SCHEMA internship GRANT ALL ON TABLES TO campaign_internship_write;
      ALTER DEFAULT PRIVILEGES IN SCHEMA internship GRANT ALL ON SEQUENCES TO campaign_internship_write;
    `);
  });
  console.log('  ✓ دسترسی نقش‌های خواندن/نوشتن کارورزی');
}

if (process.argv[1]?.endsWith('init-databases.mjs')) {
  initDatabases(loadConfig(), { reset: process.argv.includes('--reset') }).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
