-- تخصیص نقش‌های پایلوت KMS روی upro (Base Entity) — الگوی استعلامات.
-- اجرا: روی دیتابیس base_entity / campaign_base_entity در pgAdmin
--   databases/assessment/05-kms/sso-parts/03-upro-profiles.sql
--
-- قالب نقش: apps.kms.roles.<role>@<organ_path>
-- اشخاص/ارگان‌های نمونه همان seed کمپین (CMPpr* / CMPor*).

BEGIN;

DELETE FROM upro.person_organ_profiles
WHERE branch LIKE 'apps.kms.roles.%';

INSERT INTO upro.person_organ_profiles
  (pr_rand_id, or_rand_id, or_path, branch, status, start_date, up_by, up_ip, meta)
SELECT v.pr_rand_id, v.or_rand_id, ARRAY[v.or_path]::text[], v.branch, 1, CURRENT_DATE - 30, 'campaign', '127.0.0.1', NULL
FROM (
  VALUES
    -- مدیر سیستم + مجموعه نقش‌ها برای سوییچ
    ('CMPpr0001', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.system_admin'),
    ('CMPpr0001', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.knowledge_manager'),
    ('CMPpr0001', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.kms_team_manager'),
    ('CMPpr0001', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.kms_team_member'),
    ('CMPpr0001', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.expert'),
    ('CMPpr0001', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.author'),
    ('CMPpr0001', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.reader'),
    -- مدیر دانش
    ('CMPpr0002', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.knowledge_manager'),
    -- مدیر تیم KMS
    ('CMPpr0003', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.kms_team_manager'),
    -- عضو تیم
    ('CMPpr0006', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.kms_team_member'),
    -- خبره
    ('CMPpr0007', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.expert'),
    -- نویسنده
    ('CMPpr0005', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.author'),
    -- خواننده
    ('CMPpr0005', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.reader'),
    -- ای‌پی (سوییچ کامل)
    ('CMPpr0020', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.system_admin'),
    ('CMPpr0020', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.knowledge_manager'),
    ('CMPpr0020', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.kms_team_manager'),
    ('CMPpr0020', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.expert'),
    ('CMPpr0020', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.author'),
    ('CMPpr0020', 'CMPorHQ', 'IR2O2', 'apps.kms.roles.reader')
  ) AS v(pr_rand_id, or_rand_id, or_path, branch)
WHERE EXISTS (SELECT 1 FROM entity.persons p WHERE p.rand_id = v.pr_rand_id)
  AND EXISTS (SELECT 1 FROM entity.ir_organs o WHERE o.rand_id = v.or_rand_id);

COMMIT;
