-- Patch: فرم‌های بررسی مجوز internship — نمایش فیلدها بر اساس __reviewDecision (APPROVE/REJECT/RETURN)
-- رانتایم internship هنگام باز کردن مدال، __reviewDecision را در initialValues ست می‌کند؛
-- محتوا و الزامات فیلدها فقط از همین spec خوانده می‌شود (نه فیلتر استاتیک در فرانت).
--
-- اجرا روی flow_orchestrator:
--   psql -h HOST -U USER -d flow_orchestrator -f databases/patch-internship-review-forms-decision-v1.sql
--
-- پس از اجرا: کش flow-runtime (در صورت Redis) برای form spec را invalidate کنید یا چند دقیقه صبر کنید.

BEGIN;

-- ── منطقه ────────────────────────────────────────────────────
DELETE FROM form_specs
WHERE key = 'internship.region.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.region.review.form.v1',
  1,
  'PUBLISHED',
  $n$بررسی کارشناس منطقه$n$,
  $d$تأیید / رد قطعی / بازگردانی — فیلدها با dependencies روی __reviewDecision$d$,
  'internship',
  $spec${"sections":[{"id":"region_review","title":"بررسی منطقه","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"capacityChecked","type":"checkbox","label":"ظرفیت منطقه بررسی شد","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"documentsReviewed","type":"checkbox","label":"مستندات بررسی شد","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"reviewNote","type":"textarea","label":"توضیحات بررسی","required":false,"rows":3,"width":"full","placeholder":"در صورت نیاز توضیح تکمیلی بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":false},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"rejectionReason","type":"textarea","label":"علت رد قطعی","rows":4,"width":"full","placeholder":"دلیل رد قطعی این مجوز را بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"REJECT"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"returnReason","type":"textarea","label":"علت بازگردانی به مدیر هنرستان","rows":4,"width":"full","placeholder":"توضیح دهید چه اصلاحی لازم است…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]}]}],"decisions":["APPROVE","REJECT","RETURN"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}}$spec$::jsonb,
  'patch:internship-review-decision-v1',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- ── استان ────────────────────────────────────────────────────
DELETE FROM form_specs
WHERE key = 'internship.province.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.province.review.form.v1',
  1,
  'PUBLISHED',
  $n$بررسی کارشناس استان$n$,
  $d$تأیید / رد قطعی / بازگردانی — فیلدها با dependencies روی __reviewDecision$d$,
  'internship',
  $spec${"sections":[{"id":"province_review","title":"بررسی استان","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"provinceApprovalNote","type":"textarea","label":"نظر کارشناس استان","required":false,"rows":3,"width":"full","placeholder":"در صورت نیاز توضیح تکمیلی بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":false},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"rejectionReason","type":"textarea","label":"علت رد قطعی","rows":4,"width":"full","placeholder":"دلیل رد قطعی این مجوز را بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"REJECT"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"returnReason","type":"textarea","label":"علت بازگردانی به کارشناس منطقه","rows":4,"width":"full","placeholder":"توضیح دهید چه اصلاحی لازم است…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]}]}],"decisions":["APPROVE","REJECT","RETURN"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}}$spec$::jsonb,
  'patch:internship-review-decision-v1',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- ── ستاد ─────────────────────────────────────────────────────
DELETE FROM form_specs
WHERE key = 'internship.hq-expert.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.hq-expert.review.form.v1',
  1,
  'PUBLISHED',
  $n$بررسی نهایی کارشناس ستاد$n$,
  $d$تأیید / رد قطعی / بازگردانی — فیلدها با dependencies روی __reviewDecision$d$,
  'internship',
  $spec${"sections":[{"id":"hq_review","title":"بررسی ستاد","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"hqFinalNote","type":"textarea","label":"نظر نهایی کارشناس ستاد","required":false,"rows":4,"width":"full","placeholder":"در صورت نیاز توضیح تکمیلی بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":false},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"rejectionReason","type":"textarea","label":"علت رد قطعی","rows":4,"width":"full","placeholder":"دلیل رد قطعی این مجوز را بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"REJECT"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"returnReason","type":"textarea","label":"علت بازگردانی به کارشناس استان","rows":4,"width":"full","placeholder":"توضیح دهید چه اصلاحی لازم است…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]}]}],"decisions":["APPROVE","REJECT","RETURN"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}}$spec$::jsonb,
  'patch:internship-review-decision-v1',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;

-- تأیید
-- SELECT key, version, status, jsonb_array_length(spec->'sections'->0->'fields') AS field_count
-- FROM form_specs
-- WHERE key IN (
--   'internship.region.review.form.v1',
--   'internship.province.review.form.v1',
--   'internship.hq-expert.review.form.v1'
-- )
-- ORDER BY key;
