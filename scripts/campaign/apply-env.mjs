/**
 * نوشتن .env سرویس‌ها و فرانت کارورزی از روی config. فایل قبلی با پسوند .bak نگه داشته می‌شود.
 */
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT, appUrl, loadConfig, pgUrl } from './lib.mjs';

const toEnv = (obj) => `${Object.entries(obj).map(([k, v]) => `${k}=${v}`).join('\n')}\n`;

export function buildEnvFiles(cfg) {
  const redis = cfg.CAMPAIGN_REDIS_URL;
  const session = cfg.CAMPAIGN_SESSION_SECRET;
  const jwt = cfg.CAMPAIGN_JWT_SECRET;
  const internal = cfg.CAMPAIGN_INTERNAL_API_SECRET;
  const flowSecret = cfg.CAMPAIGN_FLOW_RUNTIME_SECRET;
  const metaYear = cfg.CAMPAIGN_META_YEAR;
  const flowDb = {
    FLOW_ORCHESTRATOR_DB_HOST: cfg.CAMPAIGN_PG_HOST,
    FLOW_ORCHESTRATOR_DB_PORT: cfg.CAMPAIGN_PG_PORT,
    FLOW_ORCHESTRATOR_DB_NAME: cfg.CAMPAIGN_DB_FLOW,
    FLOW_ORCHESTRATOR_DB_USER: 'campaign_app',
    FLOW_ORCHESTRATOR_DB_PASSWORD: cfg.CAMPAIGN_APP_DB_PASSWORD,
  };
  return {
    'apps/gateway/.env': {
      GATEWAY_PORT: 4000,
      SSO_URL: 'http://127.0.0.1:3002',
      IAM_URL: 'http://127.0.0.1:3003',
      BASE_ENTITY_URL: 'http://127.0.0.1:4001',
      BASE_ENTITY_INTERNAL_SECRET: internal,
      INTERNSHIP_URL: 'http://127.0.0.1:4012',
      KMS_URL: 'http://127.0.0.1:4032',
      FLOW_RUNTIME_URL: 'http://127.0.0.1:4021',
      FLOW_ADMIN_URL: 'http://127.0.0.1:4022',
      FLOW_MONITOR_URL: 'http://127.0.0.1:4023',
      JWT_SECRET: jwt,
      GATEWAY_DATABASE_URL: appUrl(cfg, cfg.CAMPAIGN_DB_SSO),
      SESSION_SECRET: session,
      SESSION_REDIS_URL: redis,
    },
    'services/general/00-sso/.env': {
      PORT: 3002,
      SSO_DATABASE_URL: appUrl(cfg, cfg.CAMPAIGN_DB_SSO),
      BASE_ENTITY_DATABASE_URL: appUrl(cfg, cfg.CAMPAIGN_DB_BASE_ENTITY),
      BASE_ENTITY_URL: 'http://127.0.0.1:4001',
      BASE_ENTITY_INTERNAL_SECRET: internal,
      JWT_SECRET: jwt,
      JWT_EXPIRES_IN: '7d',
      SESSION_SECRET: session,
      SESSION_REDIS_URL: redis,
      SSO_PASSWORD_LOGIN_ENABLED: 'true',
      INTERNSHIP_CURRENT_ACADEMIC_YEAR: metaYear,
    },
    'services/general/00-iam/.env': {
      PORT: 3003,
      DATABASE_URL: appUrl(cfg, cfg.CAMPAIGN_DB_SSO),
      BASE_ENTITY_URL: 'http://127.0.0.1:4001',
      JWT_SECRET: jwt,
    },
    'services/general/02-base-entity/.env': {
      BASE_ENTITY_DB_HOST: cfg.CAMPAIGN_PG_HOST,
      BASE_ENTITY_DB_PORT: cfg.CAMPAIGN_PG_PORT,
      BASE_ENTITY_DB_NAME: cfg.CAMPAIGN_DB_BASE_ENTITY,
      BASE_ENTITY_DB_USER: 'campaign_app',
      BASE_ENTITY_DB_PASSWORD: cfg.CAMPAIGN_APP_DB_PASSWORD,
      BASE_ENTITY_SERVICE_PORT: 4001,
      JWT_SECRET: jwt,
      INTERNAL_API_SECRET: internal,
      REDIS_URL: redis,
      INTERNSHIP_CURRENT_ACADEMIC_YEAR: metaYear,
    },
    'services/general/03-1-flow-admin/.env': {
      FLOW_ADMIN_PORT: 4022,
      ...flowDb,
      REDIS_URL: redis,
    },
    'services/general/03-2-flow-runtime/.env': {
      FLOW_RUNTIME_PORT: 4021,
      ...flowDb,
      BASE_ENTITY_URL: 'http://127.0.0.1:4001',
      FLOW_RUNTIME_INTERNAL_SECRET: flowSecret,
      // task.send callbacks hit the KMS service internal port directly (x-internal-secret),
      // NEVER the user-session Gateway :4000. (lesson WORKFLOW-015)
      FLOW_RUNTIME_SEND_BASE_URL: 'http://127.0.0.1:4032',
      REDIS_URL: redis,
    },
    'services/general/04-flow-monitor/.env': {
      FLOW_MONITOR_PORT: 4023,
      FLOW_RUNTIME_URL: 'http://127.0.0.1:4021',
      ...flowDb,
    },
    'services/assessment/03-internship/.env': {
      INTERNSHIP_SERVICE_PORT: 4012,
      INTERNSHIP_DATABASE_READ_URL: pgUrl(cfg, 'campaign_internship_read', cfg.CAMPAIGN_INTERNSHIP_READ_DB_PASSWORD, cfg.CAMPAIGN_DB_INTERNSHIP),
      INTERNSHIP_DATABASE_WRITE_URL: pgUrl(cfg, 'campaign_internship_write', cfg.CAMPAIGN_INTERNSHIP_WRITE_DB_PASSWORD, cfg.CAMPAIGN_DB_INTERNSHIP),
      INTERNSHIP_ACADEMIC_YEAR: cfg.CAMPAIGN_ACADEMIC_YEAR,
      INTERNSHIP_CURRENT_ACADEMIC_YEAR: metaYear,
      INTERNSHIP_SIDA_CAPACITY_MODE: 'mock',
      FLOW_RUNTIME_URL: 'http://127.0.0.1:4021',
      FLOW_RUNTIME_INTERNAL_SECRET: flowSecret,
      ...flowDb,
      BASE_ENTITY_URL: 'http://127.0.0.1:4001',
      BASE_ENTITY_INTERNAL_SECRET: internal,
      INTERNSHIP_REDIS_URL: redis,
      INTERNSHIP_CERTIFICATE_QR_SECRET: cfg.CAMPAIGN_QR_SECRET,
      INTERNSHIP_LOCATION_QR_SECRET: cfg.CAMPAIGN_QR_SECRET,
      INTERNSHIP_PERMIT_QR_SECRET: cfg.CAMPAIGN_QR_SECRET,
    },
    'services/assessment/05-kms/.env': {
      PORT: 4032,
      KMS_DATABASE_READ_URL: appUrl(cfg, cfg.CAMPAIGN_DB_KMS || 'campaign_kms'),
      KMS_DATABASE_WRITE_URL: appUrl(cfg, cfg.CAMPAIGN_DB_KMS || 'campaign_kms'),
      REDIS_URL: redis,
      FLOW_RUNTIME_URL: 'http://127.0.0.1:4021',
      FLOW_RUNTIME_INTERNAL_SECRET: flowSecret,
      BASE_ENTITY_URL: 'http://127.0.0.1:4001',
      BASE_ENTITY_INTERNAL_SECRET: internal,
    },
    'frontends/assessment/05-mf-kms/.env': {
      VITE_LOGIN_PATH: 'http://localhost:5176/login/',
    },
    'frontends/assessment/03-mf-internship/.env': {
      VITE_SECTIONS_FILTER_DISABLED: 'true',
      VITE_FLOW_KEY: 'internship.request.approval.v1',
      VITE_LOGIN_PATH: 'http://localhost:5176/login/',
    },
    'frontends/general/03-mf-workflow-studio/.env': {
      VITE_LOGIN_URL: 'http://localhost:5176/login/',
    },
    'frontends/general/04-mf-flow-monitor/.env': {
      VITE_LOGIN_URL: 'http://localhost:5176/login/',
    },
    'frontends/general/00-mf-iam/.env': {
      VITE_SHELL_ORIGIN: 'http://localhost:5173',
    },
    'frontends/general/02-mf-base-entity/.env': {
      VITE_SHELL_ORIGIN: 'http://localhost:5173',
    },
  };
}

export function applyEnv(cfg) {
  for (const [rel, vars] of Object.entries(buildEnvFiles(cfg))) {
    const abs = join(REPO_ROOT, rel);
    if (existsSync(abs)) copyFileSync(abs, `${abs}.bak`);
    writeFileSync(abs, toEnv(vars), 'utf8');
    console.log(`  ✓ ${rel}`);
  }
}

if (process.argv[1]?.endsWith('apply-env.mjs')) {
  applyEnv(loadConfig());
}
