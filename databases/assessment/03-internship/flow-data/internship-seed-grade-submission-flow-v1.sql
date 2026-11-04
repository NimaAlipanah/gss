-- Seed: Internship grade-submission workflow v1 (flow_orchestrator)
--
-- منبع حقیقت:
--   specs/medu-apps/education/internship/runtime/flow-specs/internship.grade.submission.v1.json
--   specs/medu-apps/education/internship/runtime/form-specs/internship.grade.entry.form.v1.json
--   specs/medu-apps/education/internship/runtime/form-specs/internship.grade.manager.review.form.v1.json
--
-- تولید خودکار:
--   node scripts/generate-internship-grade-submission-seed.mjs
--
-- اجرا (dev):
--   psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/03-internship/flow-data/internship-seed-grade-submission-flow-v1.sql
--   یا: node databases/assessment/03-internship/scripts/_seed-internship-grade-submission-workflow-from-specs.mjs
--
-- نتیجه:
--   flow: internship.grade.submission.v1 v1 (PUBLISHED)
--   form: internship.grade.entry.form.v1 v1 (PUBLISHED)
--   form: internship.grade.manager.review.form.v1 v1 (PUBLISHED)

BEGIN;

UPDATE flow_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'internship.grade.submission.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 1
  AND status = 'PUBLISHED';

UPDATE form_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key IN ('internship.grade.entry.form.v1', 'internship.grade.manager.review.form.v1')
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < GREATEST(1, 1)
  AND status = 'PUBLISHED';

-- فرم internship.grade.entry.form.v1
DELETE FROM form_specs
WHERE key = 'internship.grade.entry.form.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (
  id, key, version, status, name, description, domain, spec,
  created_by, created_at, updated_at, workspace_id
)
VALUES (
  gen_random_uuid(),
  'internship.grade.entry.form.v1',
  1,
  'PUBLISHED',
  $internship_grade_entry_form_v1_name$فرم ثبت نمره شایستگی$internship_grade_entry_form_v1_name$,
  $internship_grade_entry_form_v1_desc$جدول inline ثبت نمره — roleFieldMask، preview نمره مستمر، ذخیره پیش‌نویس و ارسال برای مدیر.$internship_grade_entry_form_v1_desc$,
  'internship',
  $internship_grade_entry_form_v1_spec${"formMode":"inline-table","relatedWorkflowKey":"internship.grade.submission.v1","integrationContract":"internship.classification-grade.integration.v1","presentationRef":"internship.grade.table.presentation.v1","actions":{"draft":{"key":"SAVE_DRAFT","label":"ذخیره پیش‌نویس","keepsEditable":true},"submit":{"key":"SUBMIT","label":"ثبت و ارسال برای مدیر","roles":["SUPERVISOR","WORKSHOP_EXPERT"]}},"sections":[{"key":"class_list","label":"لیست کلاس‌ها","kind":"data-table","serviceBinding":"GET /class-grades/classes"},{"key":"grade_table","label":"جدول نمره هنرجویان","kind":"grade-entry-table","serviceBinding":"GET /class-grades/:classId/students","liveScorePreview":true,"roleFieldMask":{"SUPERVISOR":["supervisorCriteria"],"WORKSHOP_EXPERT":["workshopCriteria"],"SCHOOL_MANAGER":["supervisorCriteria","workshopCriteria","competencyAttained"]}}],"fields":{"supervisorCriteria":{"technicalActivity":{"type":"level","min":1,"max":3,"label":"فعالیت‌های تخصصی"},"reportQuality":{"type":"level","min":1,"max":3,"label":"گزارش کار مناسب"},"attendance":{"type":"level","min":1,"max":3,"label":"حضور به موقع"}},"workshopCriteria":{"technicalActivity":{"type":"level","min":1,"max":3,"label":"فعالیت‌های تخصصی"},"attendance":{"type":"level","min":1,"max":3,"label":"حضور به موقع"}},"competencyAttained":{"type":"boolean-choice","trueLabel":"احراز شایستگی","falseLabel":"عدم احراز شایستگی","roles":["SCHOOL_MANAGER"]},"continuousScore":{"type":"computed","label":"نمره مستمر","readOnly":true},"passStatus":{"type":"derived-badge","label":"وضعیت","values":["pass","fail"]}}}$internship_grade_entry_form_v1_spec$::jsonb,
  'seed:internship-grade-submission-v1',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- فرم internship.grade.manager.review.form.v1
DELETE FROM form_specs
WHERE key = 'internship.grade.manager.review.form.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (
  id, key, version, status, name, description, domain, spec,
  created_by, created_at, updated_at, workspace_id
)
VALUES (
  gen_random_uuid(),
  'internship.grade.manager.review.form.v1',
  1,
  'PUBLISHED',
  $internship_grade_manager_review_form_v1_name$فرم بررسی نمره — مدیر$internship_grade_manager_review_form_v1_name$,
  $internship_grade_manager_review_form_v1_desc$کارتابل مدیر: مشاهده badge ارسال مربی/کارشناس، ویرایش unlock، بازگشت با کامنت، تأیید نهایی.$internship_grade_manager_review_form_v1_desc$,
  'internship',
  $internship_grade_manager_review_form_v1_spec${"formMode":"review-table","relatedWorkflowKey":"internship.grade.submission.v1","integrationContract":"internship.classification-grade.integration.v1","presentationRef":"internship.grade.table.presentation.v1","actions":{"draft":{"key":"SAVE_DRAFT","label":"ذخیره پیش‌نویس"},"unlockSupervisor":{"key":"UNLOCK","label":"ویرایش","targetSection":"supervisorCriteria"},"unlockWorkshop":{"key":"UNLOCK","label":"ویرایش","targetSection":"workshopCriteria"},"returnSupervisor":{"key":"RETURN","label":"بازگشت بخش مربی","requireComment":true,"targetRole":"SUPERVISOR"},"returnWorkshop":{"key":"RETURN","label":"بازگشت بخش کارشناس","requireComment":true,"targetRole":"WORKSHOP_EXPERT"},"approve":{"key":"APPROVE","label":"تأیید و ثبت نهایی"}},"sections":[{"key":"manager_class_list","label":"کلاس‌های قابل بررسی","kind":"data-table","serviceBinding":"GET /class-grades/classes?scope=manager"},{"key":"manager_grade_table","label":"جدول نمره","kind":"grade-entry-table","serviceBinding":"GET /class-grades/:classId/students","badges":["supervisorSubmitted","workshopSubmitted"],"showUnlockButtons":true}]}$internship_grade_manager_review_form_v1_spec$::jsonb,
  'seed:internship-grade-submission-v1',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

DELETE FROM flow_specs
WHERE key = 'internship.grade.submission.v1'
  AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (
  id, key, version, status, name, description, domain, spec,
  created_by, created_at, updated_at, workspace_id
)
VALUES (
  gen_random_uuid(),
  'internship.grade.submission.v1',
  1,
  'PUBLISHED',
  $internship_grade_submission_flow_v1_name$ثبت نمره شایستگی کارورزی$internship_grade_submission_flow_v1_name$,
  $internship_grade_submission_flow_v1_desc$فرآیند ثبت نمره v1 — مربی ناظر و کارشناس کارگاه نمرات بخش خود را پیش‌نویس/ارسال می‌کنند؛ مدیر بررسی، ویرایش، بازگشت یا تأیید نهایی می‌کند. تأیید → target data.$internship_grade_submission_flow_v1_desc$,
  'internship',
  $internship_grade_submission_flow_v1_spec${"key":"internship.grade.submission.v1","name":"ثبت نمره شایستگی کارورزی","description":"فرآیند ثبت نمره v1 — مربی ناظر و کارشناس کارگاه نمرات بخش خود را پیش‌نویس/ارسال می‌کنند؛ مدیر بررسی، ویرایش، بازگشت یا تأیید نهایی می‌کند. تأیید → target data.","domain":"internship","version":1,"initialNode":"start","terminalNodes":["end_manager_approved","end_not_eligible"],"meta":{"flowCode":"INTERNSHIP_GRADE_SUBMISSION","title":"ثبت نمره شایستگی (Appendix 2)","integrationContract":"internship.classification-grade.integration.v1","referenceFlowStyle":"internship.staff.assignment.v1","formRef":{"gradeEntry":"internship.grade.entry.form.v1","managerReview":"internship.grade.manager.review.form.v1"},"prerequisiteFlows":{"classification":{"flowKey":"internship.classification.v1","requires":["operational_class.classification_complete = true"]}},"subjectBinding":{"subjectType":"internship_class_grade_profile","subjectIdPattern":"cgp:{operationalClassId}","anchorTable":"internship.class_grade_profiles","oneProfilePerOperationalClass":true},"roles":{"SUPERVISOR":"مربی ناظر","WORKSHOP_EXPERT":"کارشناس کارگاه","SCHOOL_MANAGER":"مدیر هنرستان"},"iamRoleBindings":{"apps.internship.roles.supervisor":"SUPERVISOR","apps.internship.roles.workshop-expert":"WORKSHOP_EXPERT","apps.internship.roles.school-manager":"SCHOOL_MANAGER"},"kartablModuleIds":{"manager":"grades_management"},"businessStates":{"not_started":"شروع نشده","supervisor_draft":"پیش‌نویس مربی — برای مدیر مخفی","in_progress":"در حال ثبت","pending_manager_review":"در دست بررسی مدیر","returned_to_supervisor":"بازگشت به مربی برای اصلاح","manager_in_progress":"ثبت مستقیم توسط مدیر","supervisor_submitted":"ارسال‌شده توسط مربی","workshop_submitted":"ارسال‌شده توسط کارشناس","both_submitted":"ارسال‌شده توسط مربی و کارشناس","supervisor_returned":"بازگشت بخش مربی","workshop_returned":"بازگشت بخش کارشناس","manager_approved":"تأیید و ثبت نهایی — پایان"},"scenarioMatrix":{"A_supervisor_draft":"مربی → پیش‌نویس → supervisor_draft (مدیر نمی‌بیند)","B_supervisor_submit":"مربی → ارسال → pending_manager_review","C_manager_approve":"مدیر → تأیید → manager_approved + target data","D_manager_return":"مدیر → برگشت + comment → returned_to_supervisor → اصلاح → ارسال مجدد","E_manager_direct":"مدیر → ثبت مستقیم → manager_in_progress → تأیید","F_manager_edit":"مدیر → ویرایش (unlock) → ذخیره → تأیید/برگشت"},"scoringRules":{"supervisorMax":15,"workshopMax":5,"finalMax":20,"supervisorFormula":"(technicalActivity + reportQuality + attendance) * 5 / 3","workshopFormula":"(technicalActivity + attendance) * 5 / 6","finalFormula":"competencyAttained ? clamp(supervisorScore + workshopScore, 0, 20) : 0","levelLabels":{"1":"پایین‌تر از حد انتظار","2":"در حد انتظار","3":"بالاتر از حد انتظار"},"competencyFailZeroesFinal":true},"dataStores":{"classGradeProfile":{"table":"internship.class_grade_profiles"},"studentGrades":{"table":"internship.class_student_grades"},"events":{"table":"internship.class_grade_events"}},"validationRuleKeys":{"onSupervisorSubmit":["all_students_supervisor_criteria_complete"],"onWorkshopSubmit":["all_students_workshop_criteria_complete"],"onManagerApprove":["all_students_full_evaluation_complete"]}},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"check_classification_complete"},"check_classification_complete":{"id":"check_classification_complete","type":"task.gateway","name":"بررسی تکمیل کلاس‌بندی","config":{"check":"operational_classes.classification_complete = true"},"branches":[{"decision":"ELIGIBLE","target":"grade_entry_table"},{"decision":"NOT_ELIGIBLE","target":"end_not_eligible"}]},"grade_entry_table":{"id":"grade_entry_table","type":"task.form","name":"جدول ثبت نمره","formKey":"internship.grade.entry.form.v1","roles":["SUPERVISOR","WORKSHOP_EXPERT","SCHOOL_MANAGER"],"decisions":[{"key":"SAVE_DRAFT","label":"ذخیره پیش‌نویس","target":"grade_entry_table"},{"key":"SUBMIT","label":"ثبت و ارسال برای مدیر","target":"manager_review","roles":["SUPERVISOR","WORKSHOP_EXPERT"]},{"key":"UNLOCK","label":"ویرایش","target":"grade_entry_table","roles":["SCHOOL_MANAGER"]}]},"manager_review":{"id":"manager_review","type":"task.form","name":"بررسی مدیر","formKey":"internship.grade.manager.review.form.v1","roles":["SCHOOL_MANAGER"],"decisions":[{"key":"SAVE_DRAFT","label":"ذخیره پیش‌نویس","target":"manager_review"},{"key":"RETURN","label":"بازگشت جهت اصلاح","requireComment":true,"target":"grade_entry_table"},{"key":"APPROVE","label":"تأیید و ثبت نهایی","target":"finalize_grades"}]},"finalize_grades":{"id":"finalize_grades","type":"task.sideEffect","name":"ثبت target data","next":"end_manager_approved"},"end_manager_approved":{"id":"end_manager_approved","type":"task.end","name":"پایان — نمره نهایی ثبت شد"},"end_not_eligible":{"id":"end_not_eligible","type":"task.end","name":"کلاس واجد شرایط نیست"}}}$internship_grade_submission_flow_v1_spec$::jsonb,
  'seed:internship-grade-submission-v1',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
