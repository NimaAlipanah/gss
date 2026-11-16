-- تخصیص نقش‌های پایلوت استعلامات حقوقی به حساب‌های ساختگی کمپین.
-- منبع حقیقت نقش: upro.person_organ_profiles در campaign_base_entity
-- (همان‌هایی که SSO هنگام login به هدرهای Gateway تبدیل می‌کند —
--  services/general/00-sso/src/lib/personRoles.ts).
-- الگوی دادهٔ ساختگی: scripts/campaign/fake-data.mjs + scripts/campaign/seed.mjs
--
-- اجرا روی دیتابیس base-entity:
--   psql -d campaign_base_entity -f databases/assessment/04-legal-inquiry/04-upro-profiles.sql
--
-- نقش‌های اپ با الگوی سامانهٔ جدید: apps.legal-inquiry.roles.legal-inquiry:<role>
-- existing کارورزی (apps.internship.roles.*) الگو از نظر شکل رشته نیست — اسکیل iam-and-roles.
--
-- قلمروها از درخت ساختگی کمپین:
--   HQ = IR2O2 | استان الف = IR2O2O9z | منطقه ۱ = IR2O2O9zOq1 | مدرسهٔ ۱ = IR2O2O9zOq1Ot1
-- حساب مدیر سامانه (CMPpr0001) نقش مدیر اپ استعلامات را هم می‌گیرد.

INSERT INTO upro.person_organ_profiles
  (pr_rand_id, or_rand_id, or_path, branch, status, start_date, up_by, up_ip, meta)
SELECT v.pr_rand_id, v.or_rand_id, ARRAY[v.or_path]::text[], v.branch, 1, CURRENT_DATE - 30, 'campaign', '127.0.0.1', NULL
FROM (
  VALUES
    ('CMPpr0001', 'CMPorHQ', 'IR2O2',          'apps.legal-inquiry.roles.legal-inquiry:app-manager'),
    ('CMPpr0002', 'CMPorHQ', 'IR2O2',          'apps.legal-inquiry.roles.legal-inquiry:director'),
    ('CMPpr0002', 'CMPorHQ', 'IR2O2',          'apps.legal-inquiry.roles.legal-inquiry:expert'),
    ('CMPpr0003', 'CMPorPA', 'IR2O2O9z',       'apps.legal-inquiry.roles.legal-inquiry:expert-province'),
    ('CMPpr0004', 'CMPorRA1', 'IR2O2O9zOq1',   'apps.legal-inquiry.roles.legal-inquiry:expert-province'),
    ('CMPpr0006', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'apps.legal-inquiry.roles.legal-inquiry:auditor'),
    ('CMPpr0007', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'apps.legal-inquiry.roles.legal-inquiry:expert')
  ) AS v(pr_rand_id, or_rand_id, or_path, branch)
WHERE EXISTS (
  SELECT 1 FROM entity.persons p WHERE p.rand_id = v.pr_rand_id
)
AND EXISTS (
  SELECT 1 FROM entity.ir_organs o WHERE o.rand_id = v.or_rand_id
)
AND NOT EXISTS (
  SELECT 1 FROM upro.person_organ_profiles u
  WHERE u.pr_rand_id = v.pr_rand_id AND u.branch = v.branch
    AND u.or_path = ARRAY[v.or_path]::text[]
    AND u.status = 1
);
