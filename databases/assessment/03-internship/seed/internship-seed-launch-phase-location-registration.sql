-- فاز لانچ «ثبت محل کارورزی» — مجوز دوره (فاز ۱) + ثبت محل کارورزی (فاز ۲)
-- DB: internship
--   PGPASSWORD=postgres psql -h localhost -U postgres -d internship -f databases/internship-seed-launch-phase-location-registration.sql
--
-- اگر این رکورد وجود نداشته باشد، پیش‌فرض کد (internshipLaunchPhases.ts) اعمال می‌شود.
-- این seed برای همگام‌سازی صریح DB با فاز ۲ است.

BEGIN;

CREATE SCHEMA IF NOT EXISTS internship;

CREATE TABLE IF NOT EXISTS internship.app_config (
  config_key TEXT PRIMARY KEY,
  config_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO internship.app_config (config_key, config_data, description, is_active, updated_at)
VALUES (
  'hq_internship_launch_phases',
  '{
    "currentLaunchPhase": "location_registration",
    "unlaunchedNavVisibility": "dimmed",
    "launchDisabledHint": "به‌زودی — در فاز بعدی فعال می‌شود",
    "phaseLabels": {
      "timing_permission": "فاز ۱ — مجوز دوره کارآموزی",
      "location_registration": "فاز ۲ — ثبت محل کارورزی",
      "full": "همهٔ بخش‌ها فعال"
    },
    "launchedRoutesByPhase": {
      "location_registration": {
        "manager": [
          "dashboard",
          "location-review",
          "students-directory",
          "timing-permission",
          "timing-permission-create",
          "timing-approvals",
          "timing-approvals-detail",
          "workflows/permit-monitoring",
          "workflows/permit-verify",
          "action-feedback"
        ],
        "student": ["dashboard", "location"],
        "supervisor": ["dashboard"],
        "workshop_expert": ["dashboard"],
        "region_expert": [
          "dashboard",
          "workflows/permit-monitoring",
          "workflows/permit-verify",
          "timing-approvals",
          "timing-approvals-detail",
          "workflows/hq-users",
          "action-feedback"
        ],
        "province_expert": [
          "dashboard",
          "workflows/permit-monitoring",
          "workflows/permit-verify",
          "timing-approvals",
          "timing-approvals-detail",
          "workflows/hq-users",
          "action-feedback"
        ],
        "hq": [
          "dashboard",
          "timing-approvals",
          "timing-approvals-detail",
          "workflows/hq-analytics",
          "workflows/permit-monitoring",
          "workflows/permit-verify",
          "workflows/hq-runtime",
          "workflows/hq-impersonate",
          "workflows/hq-role-access",
          "workflows/hq-reset",
          "workflows/hq-users",
          "action-feedback"
        ]
      }
    }
  }'::jsonb,
  'فاز لانچ — مجوز دوره + ثبت محل کارورزی (بدون کلاس‌بندی/تخصیص نیرو)',
  true,
  NOW()
)
ON CONFLICT (config_key) DO UPDATE SET
  config_data = EXCLUDED.config_data,
  description = EXCLUDED.description,
  is_active = true,
  updated_at = NOW();

COMMIT;
