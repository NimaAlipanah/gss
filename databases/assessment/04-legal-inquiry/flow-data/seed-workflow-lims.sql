-- Seed: LIMS workflow (flow_orchestrator)
-- منبع حقیقت: specs/medu-apps/legal/lims/runtime/
-- تولید خودکار: node databases/assessment/04-legal-inquiry/scripts/generate-lims-workflow-seed.mjs
--
-- اجرا:
--   psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/04-legal-inquiry/flow-data/seed-workflow-lims.sql
--
-- پیش‌نیاز: workspace 'ministry-of-education' باید وجود داشته باشد (مثل pre-reg و کارورزی).
--
-- محتوا:
--   domain: lims
--   flows:  lims.inquiry.lifecycle.v1, lims.comment.moderation.v1
--   forms:  lims.inquiry.submit.form.v1, lims.inquiry.f01.form.v1, lims.inquiry.expert.answer.form.v1, lims.inquiry.manager.review.form.v1, lims.comment.submit.form.v1, lims.comment.review.form.v1

BEGIN;

-- ── 1) Domain (workspace_id اجباری — مثل کارورزی) ────
INSERT INTO domains (id, name, description, basename, config, is_active, workspace_id, created_at, updated_at)
SELECT
  'lims',
  'استعلامات حقوقی',
  'چرخه استعلام حقوقی و بازبینی نظر بانک پرسش‌ها — اجرا با flow-runtime',
  'lims',
$domain_cfg${
  "APPLICANT": "متقاضی",
  "LEGAL_EXPERT": "کارشناس حقوقی",
  "DIRECTOR_GENERAL": "مدیرکل"
}$domain_cfg$::jsonb,
  true,
  w.id,
  NOW(),
  NOW()
FROM workspaces w
WHERE w.key = 'ministry-of-education'
LIMIT 1
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  basename = EXCLUDED.basename,
  config = EXCLUDED.config,
  is_active = true,
  workspace_id = EXCLUDED.workspace_id,
  updated_at = NOW();

-- ── 2) Form specs ───────────────────────────────

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'lims.inquiry.submit.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 1
  AND status = 'PUBLISHED';

DELETE FROM form_specs
WHERE key = 'lims.inquiry.submit.form.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'lims.inquiry.submit.form.v1',
  1,
  'PUBLISHED',
  $lims_form_lims_inquiry_submit_form_v1_name$ثبت استعلام توسط متقاضی$lims_form_lims_inquiry_submit_form_v1_name$,
  $lims_form_lims_inquiry_submit_form_v1_desc$هویت از نشست قفل می‌شود. موضوع ۱۰ تا ۲۰۰، شرح ۵۰ تا ۱۵۰۰۰، حداکثر ۱۰ فایل و هر فایل تا ۱۰ مگابایت.$lims_form_lims_inquiry_submit_form_v1_desc$,
  'lims',
  $lims_form_lims_inquiry_submit_form_v1_spec${"key":"lims.inquiry.submit.form.v1","name":"ثبت استعلام توسط متقاضی","description":"هویت از نشست قفل می‌شود. موضوع ۱۰ تا ۲۰۰، شرح ۵۰ تا ۱۵۰۰۰، حداکثر ۱۰ فایل و هر فایل تا ۱۰ مگابایت.","spec":{"relatedWorkflowKey":"lims.inquiry.lifecycle.v1","sections":[{"id":"inquiry","title":"متن استعلام","columns":1,"fields":[{"id":"categoryCode","type":"select","label":"دسته‌بندی موضوعی","required":true,"width":"full"},{"id":"subject","type":"text","label":"موضوع","required":true,"width":"full","minLength":10,"maxLength":200},{"id":"description","type":"textarea","label":"شرح","required":true,"width":"full","rows":8,"minLength":50,"maxLength":15000},{"id":"province","type":"select","label":"استان","required":true},{"id":"phone","type":"text","label":"تلفن همراه","required":false},{"id":"nationalCode","type":"text","label":"کد ملی","required":false},{"id":"attachments","type":"text","label":"پیوست","required":false,"width":"full"}]}],"decisions":["SUBMIT"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}},"version":1}$lims_form_lims_inquiry_submit_form_v1_spec$::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'lims.inquiry.f01.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 1
  AND status = 'PUBLISHED';

DELETE FROM form_specs
WHERE key = 'lims.inquiry.f01.form.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'lims.inquiry.f01.form.v1',
  1,
  'PUBLISHED',
  $lims_form_lims_inquiry_f01_form_v1_name$فرم F01 کارشناس$lims_form_lims_inquiry_f01_form_v1_name$,
  $lims_form_lims_inquiry_f01_form_v1_desc$کارشناس پرونده را می‌سازد. وضعیت اولیه ثبت‌شده می‌ماند و پرونده به خود او اختصاص می‌یابد. پاسخ و مرجع همین‌جا هستند ولی ارسال برای مدیرکل اقدام جداگانه میز کار است.$lims_form_lims_inquiry_f01_form_v1_desc$,
  'lims',
  $lims_form_lims_inquiry_f01_form_v1_spec${"key":"lims.inquiry.f01.form.v1","name":"فرم F01 کارشناس","description":"کارشناس پرونده را می‌سازد. وضعیت اولیه ثبت‌شده می‌ماند و پرونده به خود او اختصاص می‌یابد. پاسخ و مرجع همین‌جا هستند ولی ارسال برای مدیرکل اقدام جداگانه میز کار است.","spec":{"relatedWorkflowKey":"lims.inquiry.lifecycle.v1","sections":[{"id":"f01","title":"F01","columns":1,"fields":[{"id":"categoryCode","type":"select","label":"دسته‌بندی موضوعی","required":true,"width":"full"},{"id":"subject","type":"text","label":"موضوع","required":true,"width":"full","minLength":10,"maxLength":200},{"id":"description","type":"textarea","label":"شرح","required":true,"width":"full","rows":6,"minLength":50,"maxLength":15000},{"id":"applicantType","type":"select","label":"نوع متقاضی","required":true},{"id":"province","type":"select","label":"استان","required":true},{"id":"phone","type":"text","label":"تلفن همراه","required":true},{"id":"nationalCode","type":"text","label":"کد ملی","required":true},{"id":"answer","type":"textarea","label":"پاسخ","required":true,"width":"full","rows":8,"minLength":50,"maxLength":15000},{"id":"references","type":"textarea","label":"مراجع قانونی","required":false,"width":"full","rows":3}]}],"decisions":["SUBMIT"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}},"version":1}$lims_form_lims_inquiry_f01_form_v1_spec$::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'lims.inquiry.expert.answer.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 1
  AND status = 'PUBLISHED';

DELETE FROM form_specs
WHERE key = 'lims.inquiry.expert.answer.form.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'lims.inquiry.expert.answer.form.v1',
  1,
  'PUBLISHED',
  $lims_form_lims_inquiry_expert_answer_form_v1_name$پاسخ کارشناس$lims_form_lims_inquiry_expert_answer_form_v1_name$,
  $lims_form_lims_inquiry_expert_answer_form_v1_desc$ارسال برای تأیید فقط با پاسخ حداقل ۵۰ نویسه و دست‌کم یک مرجع متنی ۱۰ تا ۲۰۰ یا یک پیوست روی همان نسخه.$lims_form_lims_inquiry_expert_answer_form_v1_desc$,
  'lims',
  $lims_form_lims_inquiry_expert_answer_form_v1_spec${"key":"lims.inquiry.expert.answer.form.v1","name":"پاسخ کارشناس","description":"ارسال برای تأیید فقط با پاسخ حداقل ۵۰ نویسه و دست‌کم یک مرجع متنی ۱۰ تا ۲۰۰ یا یک پیوست روی همان نسخه.","spec":{"relatedWorkflowKey":"lims.inquiry.lifecycle.v1","sections":[{"id":"answer","title":"پاسخ","columns":1,"fields":[{"id":"text","type":"textarea","label":"متن پاسخ","required":true,"width":"full","rows":8,"minLength":50,"maxLength":15000},{"id":"references","type":"textarea","label":"مراجع قانونی","required":false,"width":"full","rows":3},{"id":"tags","type":"text","label":"برچسب‌ها","required":false,"width":"full"},{"id":"publishProposed","type":"text","label":"پیشنهاد انتشار در بانک","required":false},{"id":"publicTitle","type":"text","label":"عنوان عمومی","required":false,"width":"full","maxLength":200},{"id":"publicQuestion","type":"textarea","label":"پرسش عمومی","required":false,"width":"full","rows":4}]}],"decisions":["SAVE","SUBMIT_FOR_APPROVAL"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}},"version":1}$lims_form_lims_inquiry_expert_answer_form_v1_spec$::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'lims.inquiry.manager.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 1
  AND status = 'PUBLISHED';

DELETE FROM form_specs
WHERE key = 'lims.inquiry.manager.review.form.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'lims.inquiry.manager.review.form.v1',
  1,
  'PUBLISHED',
  $lims_form_lims_inquiry_manager_review_form_v1_name$تصمیم مدیرکل$lims_form_lims_inquiry_manager_review_form_v1_name$,
  $lims_form_lims_inquiry_manager_review_form_v1_desc$مدیرکل متن پاسخ را عوض نمی‌کند. تأیید امضا می‌خواهد و انتشار در بانک انتخاب جدا است. بازگشت و رد نهایی هر دو توضیح می‌خواهند و یکی نیستند.$lims_form_lims_inquiry_manager_review_form_v1_desc$,
  'lims',
  $lims_form_lims_inquiry_manager_review_form_v1_spec${"key":"lims.inquiry.manager.review.form.v1","name":"تصمیم مدیرکل","description":"مدیرکل متن پاسخ را عوض نمی‌کند. تأیید امضا می‌خواهد و انتشار در بانک انتخاب جدا است. بازگشت و رد نهایی هر دو توضیح می‌خواهند و یکی نیستند.","spec":{"relatedWorkflowKey":"lims.inquiry.lifecycle.v1","sections":[{"id":"decision","title":"تصمیم","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"confirmSign","type":"text","label":"تأیید امضا","required":false},{"id":"publishToFaq","type":"text","label":"انتشار در بانک پرسش‌ها","required":false},{"id":"reasonCode","type":"select","label":"علت","required":false,"width":"full","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true}},{"when":{"field":"__reviewDecision","operator":"eq","value":"REJECT"},"then":{"visible":true,"required":true}}]},{"id":"note","type":"textarea","label":"توضیح","required":false,"width":"full","rows":4,"minLength":10,"dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true}},{"when":{"field":"__reviewDecision","operator":"eq","value":"REJECT"},"then":{"visible":true,"required":true}}]}]}],"decisions":["APPROVE","RETURN","REJECT"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}},"version":1}$lims_form_lims_inquiry_manager_review_form_v1_spec$::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'lims.comment.submit.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 1
  AND status = 'PUBLISHED';

DELETE FROM form_specs
WHERE key = 'lims.comment.submit.form.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'lims.comment.submit.form.v1',
  1,
  'PUBLISHED',
  $lims_form_lims_comment_submit_form_v1_name$ثبت نظر$lims_form_lims_comment_submit_form_v1_name$,
  $lims_form_lims_comment_submit_form_v1_desc$حداکثر ۱۰۰۰ نویسه، حداکثر ۳ نظر در ۲۴ ساعت، بدون نام نمایش داده می‌شود.$lims_form_lims_comment_submit_form_v1_desc$,
  'lims',
  $lims_form_lims_comment_submit_form_v1_spec${"key":"lims.comment.submit.form.v1","name":"ثبت نظر","description":"حداکثر ۱۰۰۰ نویسه، حداکثر ۳ نظر در ۲۴ ساعت، بدون نام نمایش داده می‌شود.","spec":{"relatedWorkflowKey":"lims.comment.moderation.v1","sections":[{"id":"comment","title":"نظر","columns":1,"fields":[{"id":"type","type":"select","label":"نوع نظر","required":true},{"id":"text","type":"textarea","label":"متن","required":true,"width":"full","rows":4,"maxLength":1000}]}],"decisions":["SUBMIT"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}},"version":1}$lims_form_lims_comment_submit_form_v1_spec$::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'lims.comment.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 1
  AND status = 'PUBLISHED';

DELETE FROM form_specs
WHERE key = 'lims.comment.review.form.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'lims.comment.review.form.v1',
  1,
  'PUBLISHED',
  $lims_form_lims_comment_review_form_v1_name$تصمیم روی نظر$lims_form_lims_comment_review_form_v1_name$,
  $lims_form_lims_comment_review_form_v1_desc$رد نظر دلیل حداقل ۵ نویسه می‌خواهد. ارجاع به مدیرکل فقط از صف کارشناس است.$lims_form_lims_comment_review_form_v1_desc$,
  'lims',
  $lims_form_lims_comment_review_form_v1_spec${"key":"lims.comment.review.form.v1","name":"تصمیم روی نظر","description":"رد نظر دلیل حداقل ۵ نویسه می‌خواهد. ارجاع به مدیرکل فقط از صف کارشناس است.","spec":{"relatedWorkflowKey":"lims.comment.moderation.v1","sections":[{"id":"review","title":"بررسی نظر","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"note","type":"textarea","label":"دلیل رد","required":false,"width":"full","rows":3,"minLength":5,"dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"EXPERT_REJECT"},"then":{"visible":true,"required":true}},{"when":{"field":"__reviewDecision","operator":"eq","value":"MANAGER_REJECT"},"then":{"visible":true,"required":true}}]}]}],"decisions":["EXPERT_APPROVE","EXPERT_REJECT","REFER","MANAGER_APPROVE","MANAGER_REJECT"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}},"version":1}$lims_form_lims_comment_review_form_v1_spec$::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- ── 3) Flow specs ───────────────────────────────

UPDATE flow_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'lims.inquiry.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 2
  AND status = 'PUBLISHED';

DELETE FROM flow_specs
WHERE key = 'lims.inquiry.lifecycle.v1'
  AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'lims.inquiry.lifecycle.v1',
  2,
  'PUBLISHED',
  $lims_flow_lims_inquiry_lifecycle_v1_name$چرخه استعلام حقوقی$lims_flow_lims_inquiry_lifecycle_v1_name$,
  $lims_flow_lims_inquiry_lifecycle_v1_desc$ثبت متقاضی یا F01 کارشناس، پذیرش، پاسخ، تأیید مدیرکل، ابلاغ با یا بدون انتشار، بازگشت، رد، انقضا، خروج از انتشار. ارجاع بین کارشناسان وضعیت را عوض نمی‌کند. منبع اجرا domain.transition است.$lims_flow_lims_inquiry_lifecycle_v1_desc$,
  'lims',
  $lims_flow_lims_inquiry_lifecycle_v1_spec${"key":"lims.inquiry.lifecycle.v1","name":"چرخه استعلام حقوقی","description":"ثبت متقاضی یا F01 کارشناس، پذیرش، پاسخ، تأیید مدیرکل، ابلاغ با یا بدون انتشار، بازگشت، رد، انقضا، خروج از انتشار. ارجاع بین کارشناسان وضعیت را عوض نمی‌کند. منبع اجرا domain.transition است.","domain":"lims","version":2,"initialNode":"start","terminalNodes":["end_rejected","end_expired","end_closed"],"meta":{"flowCode":"LIMS_INQUIRY_LIFECYCLE","statusCodes":{"SUBMITTED":"S1","IN_REVIEW":"S2","PENDING_APPROVAL":"S3","RETURNED":"S4","APPROVED":"S5","PUBLISHED":"S6","REJECTED":"S7","EXPIRED":"S8","CLOSED":"S9","UNPUBLISHED":"S10"},"transientStatuses":["APPROVED"],"referralDoesNotChangeStatus":true,"publishIsDirectorChoice":true,"iamApp":"legal-inquiry","iamRoleBindings":{"apps.legal-inquiry.roles.legal-inquiry:director":"DIRECTOR_GENERAL","apps.legal-inquiry.roles.legal-inquiry:expert":"LEGAL_EXPERT","apps.legal-inquiry.roles.legal-inquiry:expert-province":"LEGAL_EXPERT","apps.legal-inquiry.roles.legal-inquiry:app-manager":"ADMIN","apps.legal-inquiry.roles.legal-inquiry:auditor":"AUDITOR","apps.legal-inquiry.roles.legal-inquiry:teacher":"TEACHER","apps.legal-inquiry.roles.legal-inquiry:public":"PUBLIC","roles.student":"STUDENT"},"sla":{"stepHours":48,"totalDays":30,"maxReminders":3,"expireFrom":["SUBMITTED","IN_REVIEW","PENDING_APPROVAL","RETURNED"]},"guards":{"submitForApproval":"responseLength >= 50 AND hasLegalReference","approve":"actor is director AND not response author AND not submitter","publish":"only system, from APPROVED, when publishToFaq is true","closeAnswered":"only system, from APPROVED, when publishToFaq is false"}},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"register"},"register":{"id":"register","type":"task.form","name":"ثبت استعلام","config":{"formKey":"lims.inquiry.submit.form.v1","alternateFormKey":"lims.inquiry.f01.form.v1","assignedRole":"APPLICANT","restStatus":"SUBMITTED","decisions":["SUBMIT"]},"next":"submitted"},"submitted":{"id":"submitted","type":"task.form","name":"صف ثبت‌شده","config":{"assignedRole":"LEGAL_EXPERT","restStatus":"SUBMITTED","decisions":["ACCEPT","REJECT_INITIAL","WITHDRAW","REFER","EXPIRE"]},"branches":[{"decision":"ACCEPT","target":"in_review"},{"decision":"REJECT_INITIAL","target":"end_rejected"},{"decision":"WITHDRAW","target":"end_closed"},{"decision":"REFER","target":"submitted"},{"decision":"EXPIRE","target":"end_expired"}]},"in_review":{"id":"in_review","type":"task.form","name":"تنظیم پاسخ","config":{"formKey":"lims.inquiry.expert.answer.form.v1","assignedRole":"LEGAL_EXPERT","restStatus":"IN_REVIEW","decisions":["SUBMIT_FOR_APPROVAL","REFER","EXPIRE"]},"branches":[{"decision":"SUBMIT_FOR_APPROVAL","target":"pending_approval"},{"decision":"REFER","target":"in_review"},{"decision":"EXPIRE","target":"end_expired"}]},"pending_approval":{"id":"pending_approval","type":"task.form","name":"تصمیم مدیرکل","config":{"formKey":"lims.inquiry.manager.review.form.v1","assignedRole":"DIRECTOR_GENERAL","restStatus":"PENDING_APPROVAL","decisions":["APPROVE_PUBLISH","APPROVE_PRIVATE","RETURN","REJECT_FINAL","EXPIRE"]},"branches":[{"decision":"APPROVE_PUBLISH","target":"side_effect_publish"},{"decision":"APPROVE_PRIVATE","target":"side_effect_close_answered"},{"decision":"RETURN","target":"returned"},{"decision":"REJECT_FINAL","target":"end_rejected"},{"decision":"EXPIRE","target":"end_expired"}]},"side_effect_publish":{"id":"side_effect_publish","type":"task.send","name":"اثر جانبی انتشار در بانک پرسش‌ها","description":"task.send به سرویس محصول — آینه به PUBLISHED، قفل پاسخ تأییدشده، idempotent با گیت بیزینسی.","config":{"endpoint":"/api/v1/legal-inquiry/flow-callbacks/inquiries/:id/publish","method":"POST","continueOnError":false},"next":"side_effect_pargar"},"side_effect_close_answered":{"id":"side_effect_close_answered","type":"task.send","name":"اثر جانبی مختومه با پاسخ (بدون انتشار)","description":"task.send به سرویس محصول — آینه به CLOSED با closeReason=ANSWERED، idempotent با گیت بیزینسی.","config":{"endpoint":"/api/v1/legal-inquiry/flow-callbacks/inquiries/:id/close-answered","method":"POST","continueOnError":false},"next":"end_closed"},"side_effect_pargar":{"id":"side_effect_pargar","type":"task.send","name":"اثر جانبی نامهٔ پرگار پس از ابلاغ","description":"task.send به سرویس محصول — enqueue نامهٔ خروجی پرگار، idempotent با گیت بیزینسی.","config":{"endpoint":"/api/v1/legal-inquiry/flow-callbacks/pargar/outbound","method":"POST","body":{"inquiryId":":id"},"continueOnError":true},"next":"published"},"returned":{"id":"returned","type":"task.form","name":"بازگشت جهت اصلاح","config":{"formKey":"lims.inquiry.expert.answer.form.v1","assignedRole":"LEGAL_EXPERT","restStatus":"RETURNED","decisions":["SUBMIT_FOR_APPROVAL","REFER","EXPIRE"]},"branches":[{"decision":"SUBMIT_FOR_APPROVAL","target":"pending_approval"},{"decision":"REFER","target":"returned"},{"decision":"EXPIRE","target":"end_expired"}]},"published":{"id":"published","type":"task.form","name":"منتشرشده در بانک پرسش‌ها","config":{"assignedRole":"DIRECTOR_GENERAL","restStatus":"PUBLISHED","decisions":["UNPUBLISH"]},"branches":[{"decision":"UNPUBLISH","target":"unpublished"}]},"unpublished":{"id":"unpublished","type":"task.form","name":"خارج از انتشار","config":{"assignedRole":"DIRECTOR_GENERAL","restStatus":"UNPUBLISHED","decisions":["REPUBLISH"]},"branches":[{"decision":"REPUBLISH","target":"published"}]},"end_rejected":{"id":"end_rejected","type":"task.end","name":"رد شده","config":{"restStatus":"REJECTED"}},"end_expired":{"id":"end_expired","type":"task.end","name":"منقضی","config":{"restStatus":"EXPIRED"}},"end_closed":{"id":"end_closed","type":"task.end","name":"مختومه","config":{"restStatus":"CLOSED"}}}}$lims_flow_lims_inquiry_lifecycle_v1_spec$::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE flow_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'lims.comment.moderation.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 1
  AND status = 'PUBLISHED';

DELETE FROM flow_specs
WHERE key = 'lims.comment.moderation.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'lims.comment.moderation.v1',
  1,
  'PUBLISHED',
  $lims_flow_lims_comment_moderation_v1_name$بازبینی نظر بانک پرسش‌ها$lims_flow_lims_comment_moderation_v1_name$,
  $lims_flow_lims_comment_moderation_v1_desc$نظر روی پاسخ منتشرشده. کارشناس تأیید، رد، یا ارجاع به مدیرکل می‌کند. مدیرکل تأیید یا رد می‌کند. پیشنهاد خروج از انتشار وضعیت نظر را عوض نمی‌کند.$lims_flow_lims_comment_moderation_v1_desc$,
  'lims',
  $lims_flow_lims_comment_moderation_v1_spec${"key":"lims.comment.moderation.v1","name":"بازبینی نظر بانک پرسش‌ها","description":"نظر روی پاسخ منتشرشده. کارشناس تأیید، رد، یا ارجاع به مدیرکل می‌کند. مدیرکل تأیید یا رد می‌کند. پیشنهاد خروج از انتشار وضعیت نظر را عوض نمی‌کند.","domain":"lims","version":1,"initialNode":"start","terminalNodes":["end_approved","end_rejected"],"meta":{"flowCode":"LIMS_COMMENT_MODERATION","limits":{"commentMax":1000,"commentsPerDay":3,"rejectNoteMin":5},"suggestUnpublishDoesNotChangeStatus":true},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"submit_comment"},"submit_comment":{"id":"submit_comment","type":"task.form","name":"ثبت نظر","config":{"formKey":"lims.comment.submit.form.v1","assignedRole":"APPLICANT","restStatus":"PENDING_EXPERT","decisions":["SUBMIT"]},"next":"pending_expert"},"pending_expert":{"id":"pending_expert","type":"task.form","name":"بررسی کارشناس","config":{"formKey":"lims.comment.review.form.v1","assignedRole":"LEGAL_EXPERT","restStatus":"PENDING_EXPERT","decisions":["EXPERT_APPROVE","EXPERT_REJECT","REFER"]},"branches":[{"decision":"EXPERT_APPROVE","target":"end_approved"},{"decision":"EXPERT_REJECT","target":"end_rejected"},{"decision":"REFER","target":"pending_manager"}]},"pending_manager":{"id":"pending_manager","type":"task.form","name":"بررسی مدیرکل","config":{"formKey":"lims.comment.review.form.v1","assignedRole":"DIRECTOR_GENERAL","restStatus":"PENDING_MANAGER","decisions":["MANAGER_APPROVE","MANAGER_REJECT"]},"branches":[{"decision":"MANAGER_APPROVE","target":"end_approved"},{"decision":"MANAGER_REJECT","target":"end_rejected"}]},"end_approved":{"id":"end_approved","type":"task.end","name":"نظر تأیید شد","config":{"restStatus":"APPROVED"}},"end_rejected":{"id":"end_rejected","type":"task.end","name":"نظر رد شد","config":{"restStatus":"REJECTED"}}}}$lims_flow_lims_comment_moderation_v1_spec$::jsonb,
  'seed:lims-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
