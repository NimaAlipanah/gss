-- ماتریس دسترسی ماژول استعلامات حقوقی — الگوی کارورزی (app_config / byRoleSpec).
-- ممیز فقط‌خواندنی است؛ بقیه نقش‌های اپ write دارند.
-- اجرا روی DB محصول:
--   psql -d lims -f databases/assessment/04-legal-inquiry/03-module-access.sql

CREATE SCHEMA IF NOT EXISTS lims;

CREATE TABLE IF NOT EXISTS lims.app_config (
  config_key text PRIMARY KEY,
  config_data jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

INSERT INTO lims.app_config (config_key, config_data)
VALUES (
  'permissions',
  '{
    "byRoleSpec": {
      "apps.legal-inquiry.roles.legal-inquiry:auditor": { "legal-inquiry": "read" },
      "apps.legal-inquiry.roles.legal-inquiry:director": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.legal-inquiry:expert": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.legal-inquiry:expert-province": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.legal-inquiry:app-manager": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.legal-inquiry:teacher": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.legal-inquiry:public": { "legal-inquiry": "write" },
      "roles.student": { "legal-inquiry": "write" },
      "roles.admin": { "legal-inquiry": "write" }
    }
  }'::jsonb
)
ON CONFLICT (config_key) DO UPDATE SET
  config_data = EXCLUDED.config_data,
  is_active = true;
