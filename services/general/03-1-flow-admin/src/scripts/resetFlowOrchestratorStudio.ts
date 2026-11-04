/**
 * ریست کامل دیتای flow_orchestrator (ورک‌فلو استودیو) + هم‌راستایی اسکیمای پایه + seedهای رسمی ریپو.
 *
 * مراحل:
 * 1) initDB از flow-runtime (ایجاد/تکمیل جدول‌های پایه)
 * 2) ensure-domains-table.sql (جدول domains؛ initDB آن را نمی‌سازد)
 * 3) TRUNCATE فقط کاتالوگ استودیو (flow_specs … workspaces)؛
 *    اینستنس‌های رانتایم حذف نمی‌شوند مگر جداگانه:
 *    databases/reset-flow-orchestrator-runtime-instances.sql
 * 4) bootstrapWorkspaces (ورک‌اسپیس پیش‌فرض + ستون workspace_id)
 * 5) موقتاً DROP NOT NULL روی workspace_id تا seedهای بدون این ستون INSERT شوند
 * 5b) ensure-specs-key-version-unique-for-seed.sql (برای ON CONFLICT پس از پچ workspace)
 * 6) seed-workflow-student-pre-registration.sql + seed-workflow-school-capacity.sql
 *    + seed-pre-registration-task-specs.sql (task_specs نودهای پیش‌ثبت‌نام/ظرفیت)
 *    + seed-workflow-exam-centers-flow-orchestrator.sql (مراکز آزمون)
 *    + seed-workflow-planning-naghshe.sql (سامانه برنامه‌ریزی — نقشه راه)
 * 7) پچ‌های اختیاری قرارداد ویزارد/کروم (در صورت وجود فایل)
 * 8) bootstrapWorkspaces دوباره (پر کردن workspace_id + NOT NULL)
 * 9) patch-flow-admin-workspaces (یونیک per-workspace + ایندکس)
 * 9b) ensure-studio-catalog-in-ministry-workspace.sql (همهٔ کاتالوگ زیر آموزش و پرورش)
 * 10) migrate:flow-specs-normalize-storage (شکل ذخیرهٔ فلو)
 *
 * env: FLOW_ORCHESTRATOR_DB_* (مثل سایر اسکریپت‌ها)
 *
 * اجرا از روت ریپو:
 *   npm run reset:flow-orchestrator-studio -w flow-admin
 *
 * بدون commit/push — فقط اجرای محلی.
 */

import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { query, pool } from '../db/index.js';
import { bootstrapWorkspaces } from '../workspaces/bootstrap.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** ریشهٔ monorepo (integrated-systems): از src/scripts پنج سطح بالا */
const REPO_ROOT = path.resolve(__dirname, '../../../../..');

function psqlEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    PGPASSWORD: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
    PGHOST: process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
    PGPORT: process.env.FLOW_ORCHESTRATOR_DB_PORT || '5432',
    PGUSER: process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
    PGDATABASE: process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
  };
}

function runPsqlFile(label: string, filePath: string): void {
  if (!fs.existsSync(filePath)) {
    console.warn(`[skip] ${label}: فایل نیست — ${filePath}`);
    return;
  }
  console.log(`\n→ ${label}: ${filePath}`);
  execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-f', filePath], {
    stdio: 'inherit',
    env: psqlEnv(),
  });
}

async function relaxWorkspaceIdNotNull(): Promise<void> {
  const tables = ['domains', 'flow_specs', 'form_specs', 'rule_specs', 'task_specs'];
  for (const t of tables) {
    try {
      await query(`ALTER TABLE ${t} ALTER COLUMN workspace_id DROP NOT NULL`);
    } catch {
      /* ستون یا جدول نیست */
    }
  }
}

async function main(): Promise<void> {
  console.log('=== resetFlowOrchestratorStudio ===\n');

  console.log('(1) initDB — flow-runtime (جدول‌های پایه flow_orchestrator)');
  const { initDB } = await import('../db/index.js');
  await initDB();

  const ensureDomains = path.join(REPO_ROOT, 'databases', 'ensure-domains-table.sql');
  console.log('\n(2) ensure domains table');
  runPsqlFile('ensure-domains-table', ensureDomains);

  console.log('\n(3) TRUNCATE دادهٔ استودیو');
  const truncateSql = path.join(REPO_ROOT, 'databases', 'reset-flow-orchestrator-truncate.sql');
  runPsqlFile('truncate', truncateSql);

  console.log('\n(4) bootstrapWorkspaces (اولین بار، روی DB خالی)');
  await bootstrapWorkspaces();

  console.log('\n(5) DROP NOT NULL روی workspace_id برای اجرای seedهای بدون این فیلد');
  await relaxWorkspaceIdNotNull();

  const ensureKeyVersionUnique = path.join(REPO_ROOT, 'databases', 'ensure-specs-key-version-unique-for-seed.sql');
  console.log('\n(5b) ensure UNIQUE(key, version) برای ON CONFLICT در seedها');
  runPsqlFile('ensure-specs-key-version-unique-for-seed', ensureKeyVersionUnique);

  const seedPrereg = path.join(REPO_ROOT, 'databases', 'seed-workflow-student-pre-registration.sql');
  runPsqlFile('seed student pre-registration', seedPrereg);

  const seedCapacity = path.join(REPO_ROOT, 'databases', 'seed-workflow-school-capacity.sql');
  runPsqlFile('seed school capacity', seedCapacity);

  const seedPreregTasks = path.join(REPO_ROOT, 'databases', 'seed-pre-registration-task-specs.sql');
  runPsqlFile('seed pre-registration task_specs (کاتالوگ نودها)', seedPreregTasks);

  const seedExamCenters = path.join(REPO_ROOT, 'databases', 'seed-workflow-exam-centers-flow-orchestrator.sql');
  runPsqlFile('seed exam centers (flow_orchestrator)', seedExamCenters);

  const seedPlanningNaghshe = path.join(REPO_ROOT, 'databases', 'seed-workflow-planning-naghshe.sql');
  runPsqlFile('seed planning naghshe (flow_orchestrator)', seedPlanningNaghshe);

  const optionalPatches = [
    'patch-prereg-flow-wizard-chrome.sql',
    'patch-prereg-shahed-step-after-school.sql',
    'patch-prereg-shahed-ethical-charter-after-preview.sql',
    'patch-prereg-restore-wizard-item-sort-order.sql',
    'patch-prereg-wizard-04b-form-spec-repair.sql',
  ];
  for (const name of optionalPatches) {
    const p = path.join(REPO_ROOT, 'databases', name);
    runPsqlFile(`optional ${name}`, p);
  }

  console.log('\n(6) bootstrapWorkspaces (دومین بار — پر کردن workspace_id + NOT NULL)');
  await bootstrapWorkspaces();

  const patchWs = path.join(REPO_ROOT, 'databases', 'patch-flow-admin-workspaces-2026-04-21.sql');
  console.log('\n(7) patch workspaces (یونیک per-workspace + ایندکس؛ اگر قبلاً اعمال شده باشد ممکن است خطا بدهد)');
  try {
    runPsqlFile('patch-flow-admin-workspaces', patchWs);
  } catch (e) {
    console.warn('[warn] patch-flow-admin-workspaces:', e);
  }

  const anchorMoe = path.join(REPO_ROOT, 'databases', 'ensure-studio-catalog-in-ministry-workspace.sql');
  console.log('\n(7b) همهٔ کاتالوگ استودیو زیر ورک‌اسپیس ministry-of-education (آموزش و پرورش)');
  runPsqlFile('ensure-studio-catalog-in-ministry-workspace', anchorMoe);

  console.log('\n(8) normalize flow spec storage');
  execFileSync('npm', ['run', 'migrate:flow-specs-normalize-storage'], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env },
  });

  console.log('\n=== تمام ===');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
    try {
      const rt = await import('../db/index.js');
      await rt.pool.end();
    } catch {
      /* pool ممکن است import نشود */
    }
  });
