-- Seed: Internship grade-submission workflow v3 (flow_orchestrator)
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
--   psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/03-internship/flow-data/internship-seed-grade-submission-flow-v3.sql
--   یا: node databases/assessment/03-internship/scripts/_seed-internship-grade-submission-workflow-from-specs.mjs
--
-- نتیجه:
--   flow: internship.grade.submission.v1 v3 (PUBLISHED)
--   form: internship.grade.entry.form.v1 v1 (PUBLISHED)
--   form: internship.grade.manager.review.form.v1 v1 (PUBLISHED)

BEGIN;

UPDATE flow_specs
SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'internship.grade.submission.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND version < 3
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
  'seed:internship-grade-submission-v3',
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
  'seed:internship-grade-submission-v3',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

DELETE FROM flow_specs
WHERE key = 'internship.grade.submission.v1'
  AND version = 3
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (
  id, key, version, status, name, description, domain, spec,
  created_by, created_at, updated_at, workspace_id
)
VALUES (
  gen_random_uuid(),
  'internship.grade.submission.v1',
  3,
  'PUBLISHED',
  $internship_grade_submission_flow_v1_name$ثبت نمره شایستگی کارورزی$internship_grade_submission_flow_v1_name$,
  $internship_grade_submission_flow_v1_desc$فرآیند ثبت نمره v3 — مربی/کارشناس پیش‌نویس یا ارسال؛ مدیر کارتابل، ویرایش unlock، برگشت+comment، ثبت مستقیم، تأیید نهایی → target data. پیش‌نیاز کلاس‌بندی و ایجاد پروفایل در API enforce می‌شود.$internship_grade_submission_flow_v1_desc$,
  'internship',
  $internship_grade_submission_flow_v1_spec${"key":"internship.grade.submission.v1","name":"ثبت نمره شایستگی کارورزی","description":"فرآیند ثبت نمره v3 — مربی/کارشناس پیش‌نویس یا ارسال؛ مدیر کارتابل، ویرایش unlock، برگشت+comment، ثبت مستقیم، تأیید نهایی → target data. پیش‌نیاز کلاس‌بندی و ایجاد پروفایل در API enforce می‌شود.","domain":"internship","version":3,"initialNode":"start","terminalNodes":["end_manager_approved"],"meta":{"flowCode":"INTERNSHIP_GRADE_SUBMISSION","title":"ثبت نمره شایستگی (Appendix 2)","integrationContract":"internship.classification-grade.integration.v1","referenceFlowStyle":"internship.staff.assignment.v1","changelog":["v3.1: مسیر RETURN workshop، gate validation در orchestrator، cancel sibling ACTIVE، classification gate در ensure.","v3: حذف نودهای bootstrap تکراری (check_classification_complete، ensure_grade_profile، end_not_eligible) — gate کلاس‌بندی و ensure پروفایل در service/API.","v2: گراف کامل — مسیر مربی (پیش‌نویس/ارسال)، حلقه برگشت، کارتابل مدیر، unlock، ثبت مستقیم مدیر، کارشناس کارگاه موازی، gate تکمیل نمرات."],"formRef":{"gradeEntry":"internship.grade.entry.form.v1","managerReview":"internship.grade.manager.review.form.v1"},"prerequisiteFlows":{"classification":{"flowKey":"internship.classification.v1","requires":["operational_class.classification_complete = true"]}},"subjectBinding":{"subjectType":"internship_class_grade_profile","subjectIdPattern":"cgp:{operationalClassId}","anchorTable":"internship.class_grade_profiles","oneProfilePerOperationalClass":true},"roles":{"SUPERVISOR":"مربی ناظر","WORKSHOP_EXPERT":"کارشناس کارگاه","SCHOOL_MANAGER":"مدیر هنرستان"},"iamRoleBindings":{"apps.internship.roles.supervisor":"SUPERVISOR","apps.internship.roles.workshop-expert":"WORKSHOP_EXPERT","apps.internship.roles.school-manager":"SCHOOL_MANAGER"},"kartablModuleIds":{"manager":"grades_management"},"businessStates":{"not_started":"شروع نشده","supervisor_draft":"پیش‌نویس مربی — برای مدیر مخفی","in_progress":"در حال ثبت","pending_manager_review":"در دست بررسی مدیر","returned_to_supervisor":"بازگشت به مربی برای اصلاح","manager_in_progress":"ثبت مستقیم توسط مدیر","workshop_draft":"پیش‌نویس کارشناس کارگاه","workshop_submitted":"ارسال‌شده توسط کارشناس","both_submitted":"ارسال مربی و کارشناس — در دست بررسی مدیر","manager_approved":"تأیید و ثبت نهایی — پایان"},"scenarioMatrix":{"A_supervisor_draft":"supervisor_grade_entry → SAVE_DRAFT → supervisor_draft (مدیر نمی‌بیند)","B_supervisor_submit":"supervisor_grade_entry → SUBMIT → pending_manager_review → manager_review","C_manager_approve":"manager_review → APPROVE → finalize → manager_approved","D_manager_return":"manager_review → RETURN+comment → supervisor/workshop branch → اصلاح → manager_review","E_manager_direct":"route_manager_entry → manager_direct_entry → APPROVE → finalize","F_manager_edit":"manager_review → UNLOCK → unlock_supervisor → manager_review → APPROVE/RETURN","G_workshop_parallel":"workshop_grade_entry → SUBMIT → manager_review (موازی با مربی)"},"draftVisibilityPolicy":{"supervisorDraftHiddenFromManager":true,"untilStatus":"pending_manager_review","maskFieldGroup":"supervisorCriteria"},"scoringRules":{"supervisorMax":15,"workshopMax":5,"finalMax":20,"supervisorFormula":"(technicalActivity + reportQuality + attendance) * 5 / 3","workshopFormula":"(technicalActivity + attendance) * 5 / 6","finalFormula":"competencyAttained ? clamp(supervisorScore + workshopScore, 0, 20) : 0","levelLabels":{"1":"پایین‌تر از حد انتظار","2":"در حد انتظار","3":"بالاتر از حد انتظار"},"competencyFailZeroesFinal":true},"dataStores":{"classGradeProfile":{"table":"internship.class_grade_profiles"},"studentGrades":{"table":"internship.class_student_grades"},"events":{"table":"internship.class_grade_events"},"finalizedSnapshots":{"table":"internship.class_grade_finalized_snapshots"}},"validationRuleKeys":{"onSupervisorSubmit":["all_students_supervisor_criteria_complete"],"onWorkshopSubmit":["all_students_workshop_criteria_complete"],"onManagerApprove":["all_students_full_evaluation_complete"]}},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"route_by_actor"},"route_by_actor":{"id":"route_by_actor","type":"task.gateway","name":"مسیریابی بر اساس نقش","config":{"routeBy":"session.actorRole","allowedRoles":["SUPERVISOR","WORKSHOP_EXPERT","SCHOOL_MANAGER"]},"branches":[{"decision":"SUPERVISOR","target":"supervisor_grade_entry"},{"decision":"WORKSHOP_EXPERT","target":"workshop_grade_entry"},{"decision":"SCHOOL_MANAGER","target":"route_manager_entry"}]},"supervisor_grade_entry":{"id":"supervisor_grade_entry","type":"task.form","name":"ثبت نمره — مربی ناظر","description":"سناریو A/B — لیست کلاس → جدول هنرجویان. پیش‌نویس برای مدیر مخفی است.","config":{"formKey":"internship.grade.entry.form.v1","assignedRole":"SUPERVISOR","businessState":"supervisor_draft","legacyRoute":"grade-entry","decisions":["SAVE_DRAFT","SUBMIT"],"draftHidesFromManager":true},"branches":[{"decision":"SAVE_DRAFT","target":"supervisor_grade_entry"},{"decision":"SUBMIT","target":"gate_supervisor_complete"}]},"gate_supervisor_complete":{"id":"gate_supervisor_complete","type":"task.gateway","name":"بررسی تکمیل نمرات همه هنرجویان (مربی)","config":{"check":"ALL students supervisor_criteria_complete","validationRuleKey":"all_students_supervisor_criteria_complete","onFailure":{"message":"برای ارسال، نمره همه هنرجویان (بخش مربی) باید تکمیل شود."}},"branches":[{"decision":"COMPLETE","target":"submit_supervisor_to_manager"},{"decision":"INCOMPLETE","target":"supervisor_grade_entry"}]},"submit_supervisor_to_manager":{"id":"submit_supervisor_to_manager","type":"task.send","name":"ارسال نمرات مربی به کارتابل مدیر","config":{"endpoint":"/api/v1/internship/class-grades/:operationalClassId/submit","method":"POST","bodyFromContext":"gradeLines","setWorkflowStatus":"pending_manager_review","lockSupervisorSection":true,"notifyKartabl":"grades_management","continueOnError":false},"next":"manager_review"},"workshop_grade_entry":{"id":"workshop_grade_entry","type":"task.form","name":"ثبت نمره — کارشناس کارگاه","description":"مسیر موازی — دو معیار کارگاه، ارسال مستقل به مدیر.","config":{"formKey":"internship.grade.entry.form.v1","assignedRole":"WORKSHOP_EXPERT","businessState":"workshop_draft","legacyRoute":"grade-entry","decisions":["SAVE_DRAFT","SUBMIT"]},"branches":[{"decision":"SAVE_DRAFT","target":"workshop_grade_entry"},{"decision":"SUBMIT","target":"gate_workshop_complete"}]},"gate_workshop_complete":{"id":"gate_workshop_complete","type":"task.gateway","name":"بررسی تکمیل نمرات همه هنرجویان (کارشناس)","config":{"check":"ALL students workshop_criteria_complete","validationRuleKey":"all_students_workshop_criteria_complete"},"branches":[{"decision":"COMPLETE","target":"submit_workshop_to_manager"},{"decision":"INCOMPLETE","target":"workshop_grade_entry"}]},"submit_workshop_to_manager":{"id":"submit_workshop_to_manager","type":"task.send","name":"ارسال نمرات کارشناس به کارتابل مدیر","config":{"endpoint":"/api/v1/internship/class-grades/:operationalClassId/submit","method":"POST","bodyFromContext":"gradeLines","setWorkflowStatus":"workshop_submitted","mergeToBothSubmittedWhenSupervisorPending":true,"continueOnError":false},"next":"manager_review"},"route_manager_entry":{"id":"route_manager_entry","type":"task.gateway","name":"ورود مدیر — کارتابل یا ثبت مستقیم","config":{"check":"supervisor_submit_status","kartablScope":"grades_management"},"branches":[{"decision":"SUPERVISOR_SUBMITTED","target":"manager_review"},{"decision":"WORKSHOP_ONLY_SUBMITTED","target":"manager_review"},{"decision":"NO_SUBMIT_YET","target":"manager_direct_entry"},{"decision":"MANAGER_IN_PROGRESS","target":"manager_direct_entry"}]},"manager_direct_entry":{"id":"manager_direct_entry","type":"task.form","name":"ثبت مستقیم نمرات توسط مدیر","description":"سناریو E — وقتی مربی ارسال نکرده، مدیر خودش نمرات را تکمیل و نهایی می‌کند.","config":{"formKey":"internship.grade.entry.form.v1","assignedRole":"SCHOOL_MANAGER","businessState":"manager_in_progress","legacyRoute":"grades","listScope":"all","decisions":["SAVE_DRAFT","APPROVE"]},"branches":[{"decision":"SAVE_DRAFT","target":"manager_direct_entry"},{"decision":"APPROVE","target":"gate_manager_approve_complete"}]},"manager_review":{"id":"manager_review","type":"task.form","name":"کارتابل بررسی مدیر","description":"سناریو C/D/F — badge «ثبت‌شده توسط مربی»، دکمه ویرایش، برگشت+comment، تأیید.","config":{"formKey":"internship.grade.manager.review.form.v1","assignedRole":"SCHOOL_MANAGER","businessState":"pending_manager_review","kartablModule":"grades_management","kartablTitle":"کارتابل ثبت نمره","listScope":"kartabl","showSupervisorSubmittedBadge":true,"decisions":["SAVE_DRAFT","UNLOCK","RETURN","APPROVE"]},"branches":[{"decision":"SAVE_DRAFT","target":"manager_review"},{"decision":"UNLOCK","target":"unlock_supervisor_grades"},{"decision":"RETURN","target":"route_return_section"},{"decision":"APPROVE","target":"gate_manager_approve_complete"}]},"route_return_section":{"id":"route_return_section","type":"task.gateway","name":"مسیریابی برگشت — مربی یا کارشناس","config":{"routeBy":"formData.section","defaultSection":"supervisor"},"branches":[{"decision":"SUPERVISOR","target":"return_supervisor_to_mentor"},{"decision":"WORKSHOP","target":"return_workshop_to_expert"}]},"unlock_supervisor_grades":{"id":"unlock_supervisor_grades","type":"task.sideEffect","name":"باز کردن قفل نمرات مربی (ویرایش)","description":"سناریو F — مدیر روی «ویرایش» کلیک می‌کند.","config":{"effect":"unlock_class_grade_section","section":"supervisor","setField":"supervisor_unlocked=true"},"next":"manager_review"},"return_supervisor_to_mentor":{"id":"return_supervisor_to_mentor","type":"task.send","name":"برگشت نمرات به مربی با توضیحات","description":"سناریو D — comment اجباری.","config":{"endpoint":"/api/v1/internship/class-grades/:operationalClassId/manager/return","method":"POST","bodyFromContext":"formData","section":"supervisor","requireComment":true,"setWorkflowStatus":"returned_to_supervisor","reopenSupervisorEdit":true,"continueOnError":false},"next":"supervisor_after_return"},"return_workshop_to_expert":{"id":"return_workshop_to_expert","type":"task.send","name":"برگشت نمرات به کارشناس کارگاه","description":"مدیر بخش کارگاه را برای اصلاح برمی‌گرداند؛ کارتابل مدیر باز می‌ماند.","config":{"endpoint":"/api/v1/internship/class-grades/:operationalClassId/manager/return","method":"POST","bodyFromContext":"formData","section":"workshop","requireComment":true,"setWorkflowStatus":"workshop_returned","reopenWorkshopEdit":true,"continueOnError":false},"next":"manager_review"},"supervisor_after_return":{"id":"supervisor_after_return","type":"task.form","name":"اصلاح نمرات پس از برگشت مدیر","description":"مربی comment مدیر را می‌بیند، اصلاح می‌کند، دوباره ارسال می‌کند.","config":{"formKey":"internship.grade.entry.form.v1","assignedRole":"SUPERVISOR","businessState":"returned_to_supervisor","showManagerReturnComment":true,"decisions":["SAVE_DRAFT","SUBMIT"]},"branches":[{"decision":"SAVE_DRAFT","target":"supervisor_after_return"},{"decision":"SUBMIT","target":"gate_supervisor_complete"}]},"gate_manager_approve_complete":{"id":"gate_manager_approve_complete","type":"task.gateway","name":"بررسی تکمیل نمرات همه هنرجویان (تأیید نهایی)","config":{"check":"ALL students full_evaluation_complete","validationRuleKey":"all_students_full_evaluation_complete","onFailure":{"message":"برای تأیید نهایی، ارزیابی همه هنرجویان باید کامل باشد."}},"branches":[{"decision":"COMPLETE","target":"finalize_grades"},{"decision":"INCOMPLETE","target":"manager_review"}]},"finalize_grades":{"id":"finalize_grades","type":"task.sideEffect","name":"ثبت Target Data و نهایی‌سازی","config":{"effect":"finalize_class_grade_target_data","setWorkflowStatus":"manager_approved","persistTables":["internship.class_student_grades","internship.class_grade_profiles","internship.class_grade_finalized_snapshots"],"insertFinalizedSnapshot":true,"setTargetSyncedAt":true,"lockAllSections":true},"next":"end_manager_approved"},"end_manager_approved":{"id":"end_manager_approved","type":"task.end","name":"پایان — نمره نهایی ثبت شد"}}}$internship_grade_submission_flow_v1_spec$::jsonb,
  'seed:internship-grade-submission-v3',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
