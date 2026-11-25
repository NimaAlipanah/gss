/**
 * Upsert ای‌پی + نقش‌های کامل سوییچ برای مدیر سیستم (CMPpr0001).
 * موبایل ای‌پی: 09190236445 — رمز: CAMPAIGN_DEMO_PASSWORD
 *
 * اجرا: node scripts/campaign/ensure-lims-ap.mjs
 */
import { appUrl, bcrypt, loadConfig, withClient } from './lib.mjs';
import { ORGANS, buildPeople, fakeNatcode } from './fake-data.mjs';

const HQ = 'IR2O2';
const PROVINCE_A = `${HQ}O9z`;
const SCHOOL_MAIN = `${PROVINCE_A}Oq1Ot1`;

/** همه نقش‌های LIMS برای سوییچ مدیر سیستم / ای‌پی */
const ALL_LIMS_ROLES = [
  ['apps.legal-inquiry.roles.legal-inquiry:app-manager', HQ],
  ['apps.legal-inquiry.roles.legal-inquiry:director', HQ],
  ['apps.legal-inquiry.roles.legal-inquiry:expert', SCHOOL_MAIN],
  ['apps.legal-inquiry.roles.legal-inquiry:expert-province', PROVINCE_A],
  ['apps.legal-inquiry.roles.legal-inquiry:auditor', SCHOOL_MAIN],
  ['roles.admin', SCHOOL_MAIN],
  ['roles.student', SCHOOL_MAIN],
];

const AP = {
  randId: 'CMPpr0020',
  phone: '09190236445',
  natcode: fakeNatcode(20),
  fname: 'ای‌پی',
  lname: '',
  displayName: 'ای‌پی',
};

const ADMIN_RAND = 'CMPpr0001';

async function ensureLimsRoles(c, prRandId, organByPath, studentMeta) {
  for (const [branch, path] of ALL_LIMS_ROLES) {
    const orRandId = organByPath.get(path);
    if (!orRandId) throw new Error(`organ missing for path ${path}`);
    const meta = branch === 'roles.student' ? JSON.stringify(studentMeta) : null;
    const exists = await c.query(
      `SELECT 1 FROM upro.person_organ_profiles
       WHERE pr_rand_id = $1 AND branch = $2 AND or_path = ARRAY[$3]::text[] AND status = 1
       LIMIT 1`,
      [prRandId, branch, path],
    );
    if (!exists.rowCount) {
      await c.query(
        `INSERT INTO upro.person_organ_profiles
           (pr_rand_id, or_rand_id, or_path, branch, status, start_date, up_by, up_ip, meta)
         VALUES ($1, $2, ARRAY[$3]::text[], $4, 1, CURRENT_DATE - 30, 'campaign', '127.0.0.1', $5::jsonb)`,
        [prRandId, orRandId, path, branch, meta],
      );
    }
  }
}

async function main() {
  const cfg = loadConfig();
  const year = cfg.CAMPAIGN_META_YEAR;
  const studentMeta = { [year]: { grade: 12, major: 71310, stage: 12, term: 1, status: 1 } };
  const organByPath = new Map(ORGANS.map((o) => [o.path, o.randId]));

  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_BASE_ENTITY), async (c) => {
    const admin = await c.query(`SELECT 1 FROM entity.persons WHERE rand_id = $1 LIMIT 1`, [ADMIN_RAND]);
    if (admin.rowCount) {
      await ensureLimsRoles(c, ADMIN_RAND, organByPath, studentMeta);
      console.log(`  ✓ admin switch roles ${ADMIN_RAND}`);
    } else {
      console.warn(`  ! ${ADMIN_RAND} نیست — اول campaign seed بزن`);
    }

    const person = await c.query(`SELECT row_id FROM entity.persons WHERE rand_id = $1 LIMIT 1`, [AP.randId]);
    if (person.rowCount) {
      await c.query(
        `UPDATE entity.persons SET natcode = $2, fname = $3, lname = $4, status = 1, up = NOW()
         WHERE rand_id = $1`,
        [AP.randId, AP.natcode, AP.fname, AP.lname],
      );
    } else {
      await c.query(
        `INSERT INTO entity.persons (rand_id, status, natcode, natname, fname, lname, father_name, source)
         VALUES ($1, 1, $2, 'IR', $3, $4, 'ساختگی', 'campaign')`,
        [AP.randId, AP.natcode, AP.fname, AP.lname],
      );
    }

    const contact = await c.query(
      `SELECT row_id FROM entity.persons_contacts
       WHERE pr_rand_id = $1 AND type = 'cellphone' LIMIT 1`,
      [AP.randId],
    );
    if (contact.rowCount) {
      await c.query(
        `UPDATE entity.persons_contacts SET value = $2, isverif = true, status = 1, up = NOW()
         WHERE row_id = $1`,
        [contact.rows[0].row_id, AP.phone],
      );
    } else {
      await c.query(
        `INSERT INTO entity.persons_contacts (rand_id, pr_rand_id, type, value, isverif, status)
         VALUES ($1, $1, 'cellphone', $2, true, 1)`,
        [AP.randId, AP.phone],
      );
    }

    await ensureLimsRoles(c, AP.randId, organByPath, studentMeta);
    console.log(`  ✓ base_entity ${AP.randId} ${AP.phone}`);
  });

  const hash = await bcrypt.hash(cfg.CAMPAIGN_DEMO_PASSWORD, 10);
  const limsRelatedRoles = JSON.stringify([
    'apps.legal-inquiry.roles.legal-inquiry:app-manager',
    'apps.legal-inquiry.roles.legal-inquiry:director',
    'apps.legal-inquiry.roles.legal-inquiry:expert',
    'apps.legal-inquiry.roles.legal-inquiry:expert-province',
    'apps.legal-inquiry.roles.legal-inquiry:auditor',
    'roles.student',
    'roles.admin',
  ]);
  await withClient(appUrl(cfg, cfg.CAMPAIGN_DB_SSO), async (c) => {
    await c.query(
      `UPDATE iam_apps SET related_roles = $1::jsonb, updated_at = NOW() WHERE name = 'legal-inquiry'`,
      [limsRelatedRoles],
    );
    console.log('  ✓ iam_apps.legal-inquiry related_roles (+roles.admin)');

    const existing = await c.query(`SELECT id FROM users WHERE persons_ucid = $1 LIMIT 1`, [AP.randId]);
    if (existing.rowCount) {
      await c.query(
        `UPDATE users SET status = 1, password_hash = $2, display_name = $3, updated_at = NOW()
         WHERE persons_ucid = $1`,
        [AP.randId, hash, AP.displayName],
      );
    } else {
      await c.query(
        `INSERT INTO users (status, persons_ucid, password_hash, display_name, created_at, updated_at)
         VALUES (1, $1, $2, $3, NOW(), NOW())`,
        [AP.randId, hash, AP.displayName],
      );
    }
    console.log(`  ✓ sso user ${AP.displayName} / ${AP.phone}`);
  });

  const fromFake = buildPeople(year).find((p) => p.phone === AP.phone);
  if (!fromFake) console.warn('  ! fake-data.mjs هنوز ای‌پی ندارد');

  console.log(`\nمدیر سیستم: 09120000001  |  ای‌پی: ${AP.phone}  |  رمز: ${cfg.CAMPAIGN_DEMO_PASSWORD}`);
  console.log('بعد از ensure یک‌بار خارج شو و دوباره وارد شو تا نقش‌های سوییچ در سشن بیاید.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
