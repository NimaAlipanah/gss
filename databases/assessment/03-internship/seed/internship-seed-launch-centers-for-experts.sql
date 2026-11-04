-- فعال‌سازی مسیر بانک مراکز برای کارشناسان منطقه/استان و ستاد در فاز لانچ جاری
-- DB: internship
--   PGPASSWORD=postgres psql -h localhost -U postgres -d internship -f databases/assessment/03-internship/seed/internship-seed-launch-centers-for-experts.sql
--
-- بدون overwrite کامل کانفیگ: فقط مسیر centers را به نقش‌های کارشناسی اضافه می‌کند.
-- سرویس همچنین در mergeInternshipLaunchPhasesFromDb همین مسیرها را normalize می‌کند.

BEGIN;

DO $$
DECLARE
  prev jsonb;
  phase_key text;
  role_key text;
  routes jsonb;
  next_routes jsonb;
BEGIN
  SELECT config_data INTO prev
  FROM internship.app_config
  WHERE config_key = 'hq_internship_launch_phases' AND is_active = true
  LIMIT 1;

  IF prev IS NULL THEN
    RETURN;
  END IF;

  FOR phase_key IN
    SELECT jsonb_object_keys(COALESCE(prev->'launchedRoutesByPhase', '{}'::jsonb))
  LOOP
    IF phase_key = 'timing_permission' THEN
      CONTINUE;
    END IF;

    FOREACH role_key IN ARRAY ARRAY['region_expert', 'province_expert', 'hq']
    LOOP
      routes := prev #> ARRAY['launchedRoutesByPhase', phase_key, role_key];
      IF routes IS NULL OR jsonb_typeof(routes) <> 'array' THEN
        CONTINUE;
      END IF;
      IF routes ? '*' THEN
        CONTINUE;
      END IF;

      next_routes := routes;
      IF NOT (next_routes ? 'centers') THEN
        next_routes := next_routes || '["centers"]'::jsonb;
      END IF;
      IF NOT (next_routes ? 'centers-detail') THEN
        next_routes := next_routes || '["centers-detail"]'::jsonb;
      END IF;
      IF NOT (next_routes ? 'centers-experiences-queue') THEN
        next_routes := next_routes || '["centers-experiences-queue"]'::jsonb;
      END IF;

      prev := jsonb_set(
        prev,
        ARRAY['launchedRoutesByPhase', phase_key, role_key],
        next_routes,
        true
      );
    END LOOP;
  END LOOP;

  UPDATE internship.app_config
  SET config_data = prev,
      updated_at = NOW()
  WHERE config_key = 'hq_internship_launch_phases' AND is_active = true;
END $$;

COMMIT;
