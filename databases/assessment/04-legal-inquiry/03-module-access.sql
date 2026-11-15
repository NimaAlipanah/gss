-- سطح نوشتن ماژول استعلامات. ممیز فقط‌خواندنی است.
-- سرویس در بوت همین جدول را هم می‌سازد. این فایل برای نصب صریح است.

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
      "apps.legal-inquiry.roles.auditor": { "legal-inquiry": "read" },
      "apps.lims.roles.auditor": { "legal-inquiry": "read" },
      "auditor": { "legal-inquiry": "read" },
      "apps.legal-inquiry.roles.director": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.expert": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.expert-province": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.app-manager": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.teacher": { "legal-inquiry": "write" },
      "apps.legal-inquiry.roles.public": { "legal-inquiry": "write" },
      "apps.lims.roles.director": { "legal-inquiry": "write" },
      "apps.lims.roles.expert": { "legal-inquiry": "write" },
      "apps.lims.roles.expert-province": { "legal-inquiry": "write" },
      "apps.lims.roles.app-manager": { "legal-inquiry": "write" },
      "apps.lims.roles.teacher": { "legal-inquiry": "write" },
      "apps.lims.roles.public": { "legal-inquiry": "write" },
      "roles.student": { "legal-inquiry": "write" },
      "director_general": { "legal-inquiry": "write" },
      "legal_expert": { "legal-inquiry": "write" },
      "admin": { "legal-inquiry": "write" },
      "teacher": { "legal-inquiry": "write" },
      "student": { "legal-inquiry": "write" },
      "public": { "legal-inquiry": "write" }
    }
  }'::jsonb
)
ON CONFLICT (config_key) DO NOTHING;
