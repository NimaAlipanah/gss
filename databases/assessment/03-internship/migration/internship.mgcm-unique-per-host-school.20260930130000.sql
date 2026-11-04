-- internship.manager_granted_cadre_memberships — یکتایی افزودن دستی به تفکیک هنرستان
-- idempotent
-- یک نفر در سال جاری می‌تواند در چند هنرستان (اصلی و ضمیمه) دستی اضافه شود؛ تکرار فقط در همان هنرستان ممنوع است.
-- ایندکس جدید سست‌تر از قبلی است، پس دادهٔ موجود مانع ساختش نمی‌شود.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mgcm_personnel_year_host_active
  ON internship.manager_granted_cadre_memberships (personnel_user_id, academic_year, host_school_org_path)
  WHERE status = 'active';

DROP INDEX IF EXISTS internship.uq_mgcm_personnel_year_active;

COMMIT;
