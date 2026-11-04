-- محدودسازی فاز لانچ — فقط «مجوز دوره» + «ثبت محل کارورزی» (سایدبار: به‌زودی + غیرفعال)
-- DB: internship
--   PGPASSWORD=postgres psql -h localhost -U postgres -d internship -f databases/internship-seed-restrict-access-timing-location-only.sql
--
-- آیتم‌های خارج از فاز در سایدبار دیده می‌شوند (dimmed + «به‌زودی»)؛ فقط مسیرهای فعال قابل کلیک‌اند.
-- moduleAccess را دست نمی‌زند — گیت فاز لانچ از launchPhases / AppRouter اعمال می‌شود.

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
      "class_classification": "فاز ۳ — کلاس‌بندی و تخصیص نیرو",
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
  'فاز لانچ — فقط مجوز دوره + ثبت محل (سایدبار dimmed)',
  true,
  NOW()
)
ON CONFLICT (config_key) DO UPDATE SET
  config_data = EXCLUDED.config_data,
  description = EXCLUDED.description,
  is_active = true,
  updated_at = NOW();

-- حذف noneهای قبلی که آیتم را از سایدبار مخفی می‌کرد (فاز لانچ کافی است)
DO $$
DECLARE
  prev jsonb;
  admin jsonb;
  next jsonb;
BEGIN
  SELECT config_data INTO prev
  FROM internship.app_config
  WHERE config_key = 'permissions' AND is_active = true
  LIMIT 1;

  IF prev IS NULL THEN
    RETURN;
  END IF;

  admin := prev #> '{moduleAccess,byRoleSpec,roles.admin}';
  IF admin IS NULL THEN
    RETURN;
  END IF;

  admin := admin
    - 'classes_management'
    - 'hr_management'
    - 'manager_requests'
    - 'reports_review'
    - 'grades_management'
    - 'certificate_issue'
    - 'training_centers_school'
    - 'internship_places_school';

  next := jsonb_set(prev, '{moduleAccess,byRoleSpec,roles.admin}', admin, true);

  UPDATE internship.app_config
  SET config_data = next,
      updated_at = NOW()
  WHERE config_key = 'permissions' AND is_active = true;
END $$;

COMMIT;
