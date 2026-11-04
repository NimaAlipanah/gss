-- Target DB: internship
-- Idempotent — اجرای دوباره بی‌خطر است. همه در یک تراکنش؛ اگر یک بخش شکست بخورد هیچ تغییری نمی‌ماند.
-- بدون ALTER روی جداول کلاس‌بندی و تخصیص ساعت — امن برای محیط زیر بار.
--
-- محتوا:
--   ۱) internship.guest_teacher_memberships          — هنرآموز/استادکار مهمان (+ history)
--   ۲) internship.manager_granted_cadre_memberships  — افزودن دستی نیروی انسانی توسط مدیر
--   ۳) position_code و history روی جدول ۲          — پست انتخابی مدیر و سوابق کی/کجا/چه اقدامی
--   ۴) internship.hr_roster_events                   — سوابق append-only مشترک: دستی و هنرآموز مهمان
--
-- پیش‌نیاز: schema internship و gen_random_uuid (PostgreSQL 13+).

BEGIN;

-- ─── ۱) هنرآموز/استادکار مهمان (هنرستان مبدأ ≠ هنرستان میزبان) ───────────────

CREATE TABLE IF NOT EXISTS internship.guest_teacher_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  personnel_user_id TEXT NOT NULL,
  national_id TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL,
  educational_role TEXT NOT NULL,
  origin_school_org_path TEXT NOT NULL,
  origin_school_name TEXT NOT NULL DEFAULT '',
  origin_province_name TEXT NOT NULL DEFAULT '',
  origin_region_name TEXT NOT NULL DEFAULT '',
  host_school_org_path TEXT NOT NULL,
  host_school_name TEXT NOT NULL DEFAULT '',
  host_province_name TEXT NOT NULL DEFAULT '',
  host_region_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by_user_id TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  ended_by_user_id TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_gtm_status CHECK (status IN ('active', 'ended')),
  CONSTRAINT chk_gtm_role CHECK (educational_role IN ('supervisor', 'workshop_expert')),
  CONSTRAINT chk_gtm_paths_differ CHECK (origin_school_org_path <> host_school_org_path)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_gtm_personnel_year_active
  ON internship.guest_teacher_memberships (personnel_user_id, academic_year)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_gtm_host_year_status
  ON internship.guest_teacher_memberships (host_school_org_path, academic_year, status);
CREATE INDEX IF NOT EXISTS idx_gtm_personnel_year
  ON internship.guest_teacher_memberships (personnel_user_id, academic_year);
CREATE INDEX IF NOT EXISTS idx_gtm_national_year
  ON internship.guest_teacher_memberships (national_id, academic_year);

ALTER TABLE internship.guest_teacher_memberships
  ADD COLUMN IF NOT EXISTS history JSONB NOT NULL DEFAULT '[]'::jsonb;
COMMENT ON COLUMN internship.guest_teacher_memberships.history IS
  'سوابق همین ردیف هنرآموز مهمان: کی، کجا، چه کسی، چه اقدامی. حذف بعدی به انتها اضافه می‌شود.';

-- ─── ۲) افزودن دستی نیروی انسانی ─────────────────────────────────────────────
-- شخص باید در پایگاه اشخاص و ابلاغ HRM باشد، ولی به‌خاطر دادهٔ ناقص در فهرست این هنرستان دیده نمی‌شود.
-- ابلاغ، نقش ورود و دستمزد جدید ساخته نمی‌شود. حذف = status='ended'؛ ردیف پاک نمی‌شود.

CREATE TABLE IF NOT EXISTS internship.manager_granted_cadre_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  personnel_user_id TEXT NOT NULL,
  national_id TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL,
  cadre_kind TEXT NOT NULL,
  educational_role TEXT,
  position_code TEXT NOT NULL DEFAULT '',
  position_label TEXT NOT NULL DEFAULT '',
  host_school_org_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by_user_id TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  ended_by_user_id TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mgcm_status CHECK (status IN ('active', 'ended')),
  CONSTRAINT chk_mgcm_kind CHECK (cadre_kind IN ('educational', 'administrative')),
  CONSTRAINT chk_mgcm_kind_role CHECK (
    (cadre_kind = 'educational' AND educational_role IN ('supervisor', 'workshop_expert'))
    OR (cadre_kind = 'administrative' AND educational_role IS NULL)
  )
);

-- ─── ۳) پست انتخاب‌شده توسط مدیر (برای DBهایی که جدول ۲ را بدون این ستون دارند) ───

ALTER TABLE internship.manager_granted_cadre_memberships
  ADD COLUMN IF NOT EXISTS position_code TEXT NOT NULL DEFAULT '';

ALTER TABLE internship.manager_granted_cadre_memberships
  ADD COLUMN IF NOT EXISTS history JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mgcm_personnel_year_active
  ON internship.manager_granted_cadre_memberships (personnel_user_id, academic_year)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_mgcm_host_year_status
  ON internship.manager_granted_cadre_memberships (host_school_org_path, academic_year, status);
CREATE INDEX IF NOT EXISTS idx_mgcm_national_year
  ON internship.manager_granted_cadre_memberships (national_id, academic_year);

COMMENT ON TABLE internship.manager_granted_cadre_memberships IS
  'افزودن دستی نیروی انسانی هنرستان. شخص باید در پایگاه اشخاص و ابلاغ HRM باشد، ولی در فهرست این هنرستان دیده نمی‌شود. این ردیف ابلاغ، نقش ورود و دستمزد جدید نمی‌سازد.';
COMMENT ON COLUMN internship.manager_granted_cadre_memberships.position_code IS
  'پستی که مدیر برای نمایش در فهرست همین هنرستان انتخاب کرده است. ابلاغ HRM را عوض نمی‌کند.';
COMMENT ON COLUMN internship.manager_granted_cadre_memberships.history IS
  'سوابق همین ردیف: کی، کجا، چه کسی، چه اقدامی. افزودن و حذف از فهرست به انتها اضافه می‌شود و جایگزین سابقهٔ قبلی نمی‌شود.';

-- ─── ۴) سوابق نیروی انسانی (append-only) ─────────────────────────────────────
-- دامنه‌ها: manual_roster_add و guest_teacher. حذف‌های بعدی هم در همین جدول ثبت می‌شوند.

CREATE TABLE IF NOT EXISTS internship.hr_roster_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  domain TEXT NOT NULL,
  event_type TEXT NOT NULL,
  outcome TEXT NOT NULL,
  reason_code TEXT NOT NULL DEFAULT '',
  message_fa TEXT NOT NULL DEFAULT '',
  subject_personnel_id TEXT NOT NULL DEFAULT '',
  subject_national_id TEXT NOT NULL DEFAULT '',
  subject_display_name TEXT NOT NULL DEFAULT '',
  cadre_kind TEXT NOT NULL DEFAULT '',
  position_code TEXT NOT NULL DEFAULT '',
  position_label TEXT NOT NULL DEFAULT '',
  school_org_path TEXT NOT NULL DEFAULT '',
  school_name TEXT NOT NULL DEFAULT '',
  region_path TEXT NOT NULL DEFAULT '',
  region_name TEXT NOT NULL DEFAULT '',
  province_path TEXT NOT NULL DEFAULT '',
  province_name TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  membership_id UUID,
  actor_user_id TEXT NOT NULL DEFAULT '',
  actor_active_role TEXT NOT NULL DEFAULT '',
  actor_branch TEXT NOT NULL DEFAULT '',
  actor_org_path TEXT NOT NULL DEFAULT '',
  client_ip TEXT NOT NULL DEFAULT '',
  forwarded_for TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  request_id TEXT NOT NULL DEFAULT '',
  http_method TEXT NOT NULL DEFAULT '',
  http_path TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT chk_hre_outcome CHECK (outcome IN ('success', 'rejected', 'info'))
);

CREATE INDEX IF NOT EXISTS idx_hre_school_time
  ON internship.hr_roster_events (school_org_path, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hre_subject_time
  ON internship.hr_roster_events (subject_personnel_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hre_national
  ON internship.hr_roster_events (subject_national_id);
CREATE INDEX IF NOT EXISTS idx_hre_type_time
  ON internship.hr_roster_events (event_type, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hre_actor_time
  ON internship.hr_roster_events (actor_user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hre_membership
  ON internship.hr_roster_events (membership_id) WHERE membership_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_hre_domain_time
  ON internship.hr_roster_events (domain, occurred_at DESC);

CREATE OR REPLACE FUNCTION internship.hr_roster_events_block_mutation()
  RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION 'internship.hr_roster_events is append-only';
END;
$fn$;

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_hre_block_update_delete'
      AND tgrelid = 'internship.hr_roster_events'::regclass
  ) THEN
    CREATE TRIGGER trg_hre_block_update_delete
      BEFORE UPDATE OR DELETE ON internship.hr_roster_events
      FOR EACH ROW EXECUTE FUNCTION internship.hr_roster_events_block_mutation();
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_hre_block_truncate'
      AND tgrelid = 'internship.hr_roster_events'::regclass
  ) THEN
    CREATE TRIGGER trg_hre_block_truncate
      BEFORE TRUNCATE ON internship.hr_roster_events
      FOR EACH STATEMENT EXECUTE FUNCTION internship.hr_roster_events_block_mutation();
  END IF;
END
$do$;

COMMENT ON TABLE internship.hr_roster_events IS
  'سوابق نیروی انسانی هنرستان (افزودن دستی و هنرآموز مهمان): چه کسی، کجا، چه زمانی، چه اقدامی. فقط افزودنی است؛ ویرایش و حذف مسدود است.';

COMMIT;
