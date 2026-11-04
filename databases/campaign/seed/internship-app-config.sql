-- همهٔ بخش‌های کارورزی در نصب محلی فعال باشند (روی محیط واقعی فاز لانچ را ستاد تعیین می‌کند)
INSERT INTO internship.app_config (config_key, config_data, description, is_active, updated_at)
VALUES ('hq_internship_launch_phases', '{"currentLaunchPhase": "full"}'::jsonb, 'نصب محلی: همهٔ بخش‌ها فعال', true, NOW())
ON CONFLICT (config_key) DO UPDATE SET config_data = EXCLUDED.config_data, description = EXCLUDED.description, is_active = true, updated_at = NOW();
