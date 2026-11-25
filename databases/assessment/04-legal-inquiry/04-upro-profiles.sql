-- تخصیص نقش‌های پایلوت استعلامات حقوقی — یک نفر برای هر نقش اپ.
-- اجرا: psql -d campaign_base_entity -f databases/assessment/04-legal-inquiry/04-upro-profiles.sql
--
-- نقش‌های اپ: apps.legal-inquiry.roles.legal-inquiry:<role>
-- فرهنگی فعلاً با roles.admin (بدون :cultural).

BEGIN;

-- پاکسازی همهٔ تخصیص‌های اپ LIMS؛ بعد فقط مجموعهٔ کمینه را می‌گذاریم
DELETE FROM upro.person_organ_profiles
WHERE branch LIKE 'apps.legal-inquiry.roles.legal-inquiry:%'
   OR branch LIKE 'apps.legal-inquiry.roles.legal-inquiry.%';

INSERT INTO upro.person_organ_profiles
  (pr_rand_id, or_rand_id, or_path, branch, status, start_date, up_by, up_ip, meta)
SELECT v.pr_rand_id, v.or_rand_id, ARRAY[v.or_path]::text[], v.branch, 1, CURRENT_DATE - 30, 'campaign', '127.0.0.1', NULL
FROM (
  VALUES
    -- مدیر سیستم (CMPpr0001): همه نقش‌های اپ تا سوییچ نقش کامل باشد
    ('CMPpr0001', 'CMPorHQ', 'IR2O2',          'apps.legal-inquiry.roles.legal-inquiry:app-manager'),
    ('CMPpr0001', 'CMPorHQ', 'IR2O2',          'apps.legal-inquiry.roles.legal-inquiry:director'),
    ('CMPpr0001', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'apps.legal-inquiry.roles.legal-inquiry:expert'),
    ('CMPpr0001', 'CMPorPA', 'IR2O2O9z',       'apps.legal-inquiry.roles.legal-inquiry:expert-province'),
    ('CMPpr0001', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'apps.legal-inquiry.roles.legal-inquiry:auditor'),
    ('CMPpr0001', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'roles.admin'),
    ('CMPpr0002', 'CMPorHQ', 'IR2O2',          'apps.legal-inquiry.roles.legal-inquiry:director'),
    ('CMPpr0007', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'apps.legal-inquiry.roles.legal-inquiry:expert'),
    ('CMPpr0003', 'CMPorPA', 'IR2O2O9z',       'apps.legal-inquiry.roles.legal-inquiry:expert-province'),
    ('CMPpr0006', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'apps.legal-inquiry.roles.legal-inquiry:auditor'),
    -- فرهنگی: فعلاً با roles.admin وارد می‌شود (بدون cultural)
    ('CMPpr0005', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'roles.admin'),
    -- ای‌پی (CMPpr0020): همان مجموعه برای سوییچ
    ('CMPpr0020', 'CMPorHQ', 'IR2O2',          'apps.legal-inquiry.roles.legal-inquiry:app-manager'),
    ('CMPpr0020', 'CMPorHQ', 'IR2O2',          'apps.legal-inquiry.roles.legal-inquiry:director'),
    ('CMPpr0020', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'apps.legal-inquiry.roles.legal-inquiry:expert'),
    ('CMPpr0020', 'CMPorPA', 'IR2O2O9z',       'apps.legal-inquiry.roles.legal-inquiry:expert-province'),
    ('CMPpr0020', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'apps.legal-inquiry.roles.legal-inquiry:auditor'),
    ('CMPpr0020', 'CMPorS1', 'IR2O2O9zOq1Ot1', 'roles.admin')
  ) AS v(pr_rand_id, or_rand_id, or_path, branch)
WHERE EXISTS (SELECT 1 FROM entity.persons p WHERE p.rand_id = v.pr_rand_id)
  AND EXISTS (SELECT 1 FROM entity.ir_organs o WHERE o.rand_id = v.or_rand_id);

COMMIT;
