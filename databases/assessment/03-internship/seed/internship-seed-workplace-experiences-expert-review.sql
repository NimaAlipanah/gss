-- فعال‌سازی بررسی تجربیات بانک مراکز برای کارشناس منطقه/استان و ستاد
-- DB: internship
--   PGPASSWORD=postgres psql -h localhost -U postgres -d internship -f databases/assessment/03-internship/seed/internship-seed-workplace-experiences-expert-review.sql
--
-- اگر رکورد سیاست وجود نداشته باشد ساخته می‌شود؛ در غیر این صورت فقط reviewStages.* را true می‌کند
-- و allowedDecisions را در صورت خالی بودن روی APPROVE+REJECT می‌گذارد.

BEGIN;

INSERT INTO internship.app_config (config_key, config_data, description, is_active, updated_at)
VALUES (
  'hq_internship_workplace_experiences_policy',
  '{
    "enabled": true,
    "reviewStages": {
      "schoolManager": { "enabled": true, "allowedDecisions": ["APPROVE", "REJECT"] },
      "regionReview": { "enabled": true, "allowedDecisions": ["APPROVE", "REJECT"] },
      "provinceReview": { "enabled": true, "allowedDecisions": ["APPROVE", "REJECT"] },
      "hqReview": { "enabled": true, "allowedDecisions": ["APPROVE", "REJECT"] }
    }
  }'::jsonb,
  'سیاست تجربیات بانک مراکز — بررسی برای مدیر و کارشناسان فعال',
  true,
  NOW()
)
ON CONFLICT (config_key) DO UPDATE SET
  config_data = jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          COALESCE(internship.app_config.config_data, '{}'::jsonb),
          '{reviewStages,schoolManager,enabled}',
          'true'::jsonb,
          true
        ),
        '{reviewStages,regionReview,enabled}',
        'true'::jsonb,
        true
      ),
      '{reviewStages,provinceReview,enabled}',
      'true'::jsonb,
      true
    ),
    '{reviewStages,hqReview,enabled}',
    'true'::jsonb,
    true
  ),
  is_active = true,
  updated_at = NOW();

-- اطمینان از تصمیم‌های مجاز APPROVE/REJECT برای سطوح کارشناسی
DO $$
DECLARE
  prev jsonb;
  stage text;
  decisions jsonb;
BEGIN
  SELECT config_data INTO prev
  FROM internship.app_config
  WHERE config_key = 'hq_internship_workplace_experiences_policy' AND is_active = true
  LIMIT 1;

  IF prev IS NULL THEN
    RETURN;
  END IF;

  FOREACH stage IN ARRAY ARRAY['schoolManager', 'regionReview', 'provinceReview', 'hqReview']
  LOOP
    decisions := prev #> ARRAY['reviewStages', stage, 'allowedDecisions'];
    IF decisions IS NULL OR jsonb_typeof(decisions) <> 'array' OR jsonb_array_length(decisions) = 0 THEN
      prev := jsonb_set(
        prev,
        ARRAY['reviewStages', stage, 'allowedDecisions'],
        '["APPROVE","REJECT"]'::jsonb,
        true
      );
    END IF;
  END LOOP;

  UPDATE internship.app_config
  SET config_data = prev,
      updated_at = NOW()
  WHERE config_key = 'hq_internship_workplace_experiences_policy' AND is_active = true;
END $$;

COMMIT;
