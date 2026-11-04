-- bootstrap اختیاری جدول app_config (اگر سرویس internship هنوز بالا نیامده)
-- اجرا: psql -h localhost -U postgres -d internship -f databases/internship-seed-app-config-hq-runtime.sql

CREATE SCHEMA IF NOT EXISTS internship;

CREATE TABLE IF NOT EXISTS internship.app_config (
  config_key TEXT PRIMARY KEY,
  config_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
