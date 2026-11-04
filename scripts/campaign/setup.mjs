/**
 * npm run campaign:setup  → نصب از صفر روی دیتابیس‌های campaign_*
 * npm run campaign:reset  → همان، با پاک کردن دیتابیس‌های campaign_* قبلی
 */
import { loadConfig } from './lib.mjs';
import { initDatabases } from './init-databases.mjs';
import { printAccounts, seedAll } from './seed.mjs';
import { applyEnv } from './apply-env.mjs';

const reset = process.argv.includes('--reset');

try {
  const cfg = loadConfig();
  console.log('▶ دیتابیس‌ها و schema');
  await initDatabases(cfg, { reset });
  await seedAll(cfg);
  console.log('▶ فایل‌های .env');
  applyEnv(cfg);
  printAccounts(cfg);
  console.log('\n✓ نصب تمام شد. اجرا: npm run dev');
  console.log('  ورود: http://localhost:5176/login/  سپس کارورزی: http://localhost:3022/internship/');
} catch (e) {
  console.error(`\n✗ ${e.message}`);
  process.exit(1);
}
