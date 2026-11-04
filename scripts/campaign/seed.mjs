/**
 * seed نصب محلی: گردش‌کار، پیکربندی SSO/IAM، کاتالوگ کارورزی، دادهٔ ساختگی و حساب‌های تست.
 */
import { appUrl, bcrypt, loadConfig, runSqlFile, withClient } from './lib.mjs';
import { ORGANS, buildPeople } from './fake-data.mjs';

const I = 'databases/assessment/03-internship';

const FLOW_FILES = [
  'databases/campaign/seed/flow-workspace.sql',
  `${I}/flow-data/seed-workflow-internship-timing.sql`,
  `${I}/flow-data/seed-workflow-internship-location-registration.sql`,
  `${I}/flow-data/seed-workflow-internship-classification.sql`,
  `${I}/flow-data/seed-workflow-internship-staff-assignment.sql`,
  `${I}/flow-data/seed-workflow-internship-grade-submission.sql`,
  `${I}/flow-data/patches/internship.flow.spec-catalog-meta.20260611142522.sql`,
  `${I}/flow-data/patches/internship.flow.request-approval-direct-issue-meta.20260921105024.sql`,
];

const SSO_PARTS = [
  '01-iam-app-related-roles',
  '02-api-access-rules',
  '03-api-access-flow-runtime',
  '04-api-access-hq-consent-template',
  '05-role-names-and-shell-sections',
  '06-hq-analytics-section',
  '07-hq-impersonate-section',
  '08-hq-runtime-section',
  '09-manager-daily-reports-section',
  '10-enable-impersonation',
  '11-staff-base-entity-api-access',
  '12-gateway-api-access-merge',
  '13-student-location-registration-access',
  '14-remove-internship-places-bank-section',
];

const INTERNSHIP_SEEDS = [
  `${I}/seed/internship-seed-major-internship-catalog-data.sql`,
  `${I}/seed/internship-seed-internship-course-catalog-data.sql`,
  `${I}/seed/internship-seed-app-config-hq-runtime.sql`,
  'databases/campaign/seed/internship-app-config.sql',
];

async function seedBaseEntity(c, people) {
  for (const o of ORGANS) {
    await c.query(
      `INSERT INTO entity.ir_organs (rand_id, status, name, path, local_id, sida2) VALUES ($1, $2, $3, $4, $5, $6)`,
      [o.randId, o.status, o.name, [o.path], o.localId, o.sida2 ? JSON.stringify(o.sida2) : null],
    );
  }
  const organByPath = new Map(ORGANS.map((o) => [o.path, o.randId]));
  for (const p of people) {
    await c.query(
      `INSERT INTO entity.persons (rand_id, status, natcode, natname, fname, lname, father_name, source)
       VALUES ($1, 1, $2, 'IR', $3, $4, 'ساختگی', 'campaign')`,
      [p.randId, p.natcode, p.fname, p.lname],
    );
    await c.query(
      `INSERT INTO entity.persons_contacts (rand_id, pr_rand_id, type, value, isverif, status)
       VALUES ($1, $1, 'cellphone', $2, true, 1)`,
      [p.randId, p.phone],
    );
    for (const [branch, path, meta] of p.roles) {
      await c.query(
        `INSERT INTO upro.person_organ_profiles (pr_rand_id, or_rand_id, or_path, branch, status, start_date, up_by, up_ip, meta)
         VALUES ($1, $2, $3, $4, 1, CURRENT_DATE - 30, 'campaign', '127.0.0.1', $5)`,
        [p.randId, organByPath.get(path), [path], branch, meta ? JSON.stringify(meta) : null],
      );
    }
  }
}

async function seedSsoUsers(c, people, password) {
  const hash = await bcrypt.hash(password, 10);
  for (const p of people) {
    await c.query(
      `INSERT INTO users (status, persons_ucid, password_hash, display_name, created_at, updated_at)
       VALUES (1, $1, $2, $3, NOW(), NOW())`,
      [p.randId, hash, p.displayName],
    );
  }
}

export async function seedAll(cfg) {
  const people = buildPeople(cfg.CAMPAIGN_META_YEAR);

  console.log('▶ گردش‌کار');
  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_FLOW), async (c) => {
    for (const f of FLOW_FILES) await runSqlFile(c, f);
  });

  console.log('▶ SSO / IAM');
  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_SSO), async (c) => {
    for (const f of SSO_PARTS) await runSqlFile(c, `${I}/sso-parts/${f}.sql`);
    await runSqlFile(c, 'databases/campaign/seed/sso-platform.sql');
    await seedSsoUsers(c, people, cfg.CAMPAIGN_DEMO_PASSWORD);
    console.log(`  ✓ ${people.length} کاربر SSO`);
  });

  console.log('▶ کاتالوگ کارورزی');
  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_INTERNSHIP), async (c) => {
    for (const f of INTERNSHIP_SEEDS) await runSqlFile(c, f);
  });

  console.log('▶ دادهٔ ساختگی');
  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_BASE_ENTITY), async (c) => {
    await seedBaseEntity(c, people);
    console.log(`  ✓ ${ORGANS.length} واحد سازمانی و ${people.length} شخص`);
  });
  return people;
}

export function printAccounts(cfg) {
  console.log(`\nحساب‌های تست (رمز همه: ${cfg.CAMPAIGN_DEMO_PASSWORD}):`);
  for (const p of buildPeople(cfg.CAMPAIGN_META_YEAR)) {
    console.log(`  ${p.phone}  ${p.displayName}`);
  }
}

if (process.argv[1]?.endsWith('seed.mjs')) {
  const cfg = loadConfig();
  seedAll(cfg)
    .then(() => printAccounts(cfg))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
