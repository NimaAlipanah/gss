-- حذف بخش منوی «بانک مکان کارآموزی» (frontend-only قدیمی؛ جایگزین: بانک مراکز / workplaces)
-- اجرا روی دیتابیس SSO/IAM پس از seed بخش‌ها:
--   PGPASSWORD=postgres psql -h localhost -U postgres -d sso -f databases/assessment/03-internship/sso-parts/14-remove-internship-places-bank-section.sql

BEGIN;

DELETE FROM public.frontend_access_sections
WHERE frontend_slug = 'internship'
  AND section_key = 'internship.shared.internship-places';

COMMIT;
