/**
 * npm run campaign:smoke — وقتی stack بالاست: ورود هر حساب تست و دریافت نقش‌های کارورزی از Gateway.
 */
import { buildPeople } from './fake-data.mjs';
import { loadConfig } from './lib.mjs';

const GATEWAY = process.env.CAMPAIGN_GATEWAY_URL || 'http://127.0.0.1:4000';
const cfg = loadConfig();

const EXPECTED_BRANCH = {
  1: 'apps.internship.roles.app-manager',
  2: 'apps.internship.roles.hq',
  3: 'apps.internship.roles.province-expert',
  4: 'apps.internship.roles.region-expert',
  5: 'roles.admin',
  6: 'apps.internship.roles.supervisor',
  7: 'apps.internship.roles.workshop-expert',
  8: 'roles.admin',
};

let failed = 0;
for (const p of buildPeople(cfg.CAMPAIGN_META_YEAR)) {
  const login = await fetch(`${GATEWAY}/api/v1/sso/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cellphone: p.phone, password: cfg.CAMPAIGN_DEMO_PASSWORD }),
  });
  const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  // ای‌پی: نقش‌های LIMS را از visible-sections استعلامات چک کن، نه کارورزی
  if (p.n === 20) {
    const me = await fetch(`${GATEWAY}/api/v1/sso/me/legal-inquiry/visible-sections`, { headers: { cookie } });
    const body = await me.json().catch(() => ({}));
    const roles = body?.user?.roles ?? body?.roles ?? [];
    const need = 'apps.legal-inquiry.roles.legal-inquiry:cultural';
    const ok = login.ok && me.ok && roles.some((r) => String(r).startsWith(need));
    if (!ok) failed += 1;
    console.log(`${ok ? '✓' : '✗'} ${p.phone} ${p.displayName}: login=${login.status} me=${me.status} limsRoles=${JSON.stringify(roles)}`);
    continue;
  }
  const me = await fetch(`${GATEWAY}/api/v1/sso/me/internship`, { headers: { cookie } });
  const body = await me.json().catch(() => ({}));
  const roles = body?.roles ?? body?.user?.roles ?? [];
  const branch = EXPECTED_BRANCH[p.n] ?? 'roles.student';
  const ok = login.ok && me.ok && roles.some((r) => String(r).startsWith(`${branch}@`));
  if (!ok) failed += 1;
  console.log(`${ok ? '✓' : '✗'} ${p.phone} ${p.displayName}: login=${login.status} me=${me.status} roles=${JSON.stringify(roles)}`);
}
if (failed) {
  console.error(`\n✗ ${failed} حساب رد شد`);
  process.exit(1);
}
console.log('\n✓ همهٔ حساب‌ها وارد شدند و نقش مورد انتظار را گرفتند');
