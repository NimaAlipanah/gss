/**
 * ساخت campaign_kms (در صورت نبود) و اعمال SQLهای 05-kms روی دیتابیس‌های کمپین.
 * دیتابیس‌های موجود را پاک نمی‌کند.
 */
import { adminUrl, appUrl, loadConfig, runSqlFile, withClient } from './lib.mjs';

const K = 'databases/assessment/05-kms';
const KMS_DB = 'campaign_kms';

const KMS_SCHEMA_FILES = [
  `${K}/kms.schema.sql`,
  `${K}/migration/kms.initial.20261202091500.sql`,
  `${K}/migration/kms.pg-columns-idempotency.20261202120000.sql`,
  `${K}/seed/010-feature-flags.sql`,
];

const SSO_FILES = [
  `${K}/sso-parts/01-iam-app.sql`,
  `${K}/sso-parts/02-iam-roles-and-api-access.sql`,
  `${K}/sso-parts/04-role-names.sql`,
];

export async function seedKms(cfg) {
  const kmsDb = cfg.CAMPAIGN_DB_KMS || KMS_DB;

  await withClient(adminUrl(cfg), async (admin) => {
    const found = await admin.query(
      `SELECT r.rolname AS owner
       FROM pg_database d JOIN pg_roles r ON d.datdba = r.oid
       WHERE d.datname = $1`,
      [kmsDb],
    );
    if (!found.rowCount) {
      await admin.query(`CREATE DATABASE ${kmsDb} OWNER campaign_app ENCODING 'UTF8'`);
      console.log(`  ✓ CREATE DATABASE ${kmsDb} OWNER campaign_app`);
    } else {
      console.log(`  · ${kmsDb} از قبل هست (owner=${found.rows[0].owner})`);
      if (found.rows[0].owner !== 'campaign_app') {
        await admin.query(`ALTER DATABASE ${kmsDb} OWNER TO campaign_app`);
        console.log(`  ✓ ALTER DATABASE ${kmsDb} OWNER TO campaign_app`);
      }
    }
  });

  console.log(`▶ schema ${kmsDb}`);
  await withClient(appUrl(cfg, kmsDb), async (c) => {
    for (const f of KMS_SCHEMA_FILES) await runSqlFile(c, f);
    await c.query(`
      GRANT USAGE ON SCHEMA kms TO campaign_app;
      GRANT ALL ON ALL TABLES IN SCHEMA kms TO campaign_app;
      GRANT ALL ON ALL SEQUENCES IN SCHEMA kms TO campaign_app;
      ALTER DEFAULT PRIVILEGES IN SCHEMA kms GRANT ALL ON TABLES TO campaign_app;
      ALTER DEFAULT PRIVILEGES IN SCHEMA kms GRANT ALL ON SEQUENCES TO campaign_app;
    `);
    console.log('  ✓ GRANT schema kms → campaign_app');
  });

  console.log(`▶ SSO ${cfg.CAMPAIGN_DB_SSO}`);
  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_SSO), async (c) => {
    for (const f of SSO_FILES) await runSqlFile(c, f);
  });

  console.log(`▶ upro ${cfg.CAMPAIGN_DB_BASE_ENTITY}`);
  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_BASE_ENTITY), async (c) => {
    await runSqlFile(c, `${K}/sso-parts/03-upro-profiles.sql`);
  });

  console.log(`▶ flow ${cfg.CAMPAIGN_DB_FLOW}`);
  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_FLOW), async (c) => {
    await runSqlFile(c, `${K}/flow-data/seed-workflow-kms.sql`);
  });
}

if (process.argv[1]?.endsWith('seed-kms.mjs')) {
  seedKms(loadConfig()).catch((e) => {
    console.error(e.message || e);
    process.exit(1);
  });
}
