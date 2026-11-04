-- گزارش تحلیلی ثبت محل کارورزی — ایندکس برای فیلتر cohort (غیرپیش‌نویس + بازهٔ updated_at)
-- idempotent — اجرا روی internship schema

CREATE INDEX IF NOT EXISTS idx_lr_analytics_cohort_updated
  ON internship.location_registrations (updated_at DESC, created_at DESC)
  WHERE LOWER(BTRIM(status)) <> 'draft'
    AND BTRIM(COALESCE(school_org_path, '')) <> ''
    AND BTRIM(COALESCE(school_org_path, '')) <> 'نامشخص';

CREATE INDEX IF NOT EXISTS idx_lr_status_updated_at
  ON internship.location_registrations (status, updated_at DESC);
