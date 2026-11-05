-- Seed: Internship workflow (flow_orchestrator)
-- دامنه + ۵ فرم + ۱ فلو (nodes/tasks/rules داخل spec فلو)
-- اجرا:
--   psql -h HOST -U USER -d flow_orchestrator -f databases/seed-workflow-internship.sql
--
-- پیش‌نیاز: workspace «ministry-of-education» باید وجود داشته باشد (مثل pre-reg).
--
-- محتوا:
--   domain: internship
--   forms: internship.course-type.select.form.v1, internship.permit.request.form.v1, internship.region.review.form.v1, internship.province.review.form.v1, internship.hq-expert.review.form.v1
--   flow: internship.request.approval.v1 v2
--   task_specs / rule_specs جدا: ندارد — نودها در flow_specs.spec.nodes

BEGIN;

-- ── 1) Domain (workspace_id اجباری — مثل exam-centers) ────
INSERT INTO domains (id, name, description, basename, config, is_active, workspace_id, created_at, updated_at)
SELECT
  'internship',
  'کارورزی و کارآموزی',
  'مجوز زمان‌بندی و گردش‌کار تایید کارورزی',
  'internship',
$domain_cfg${
  "flowKey": "internship.request.approval.v1",
  "flowVersion": 2,
  "roles": [
    {
      "key": "SCHOOL_MANAGER",
      "nameFa": "مدیر هنرستان"
    },
    {
      "key": "REGION_EXPERT",
      "nameFa": "کارشناس منطقه"
    },
    {
      "key": "PROVINCE_EXPERT",
      "nameFa": "کارشناس استان"
    },
    {
      "key": "HQ_EXPERT",
      "nameFa": "کارشناس ستاد"
    }
  ]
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

-- ── 2) آرشیو فرم‌های منسوخ ───────────────────────────────
UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'internship.request.entry.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND status != 'ARCHIVED';
UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'internship.request.confirm.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND status != 'ARCHIVED';
UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'internship.hq-manager.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
  AND status != 'ARCHIVED';

-- ── 3) Form specs (PUBLISHED v1) ───────────────────────────
DELETE FROM form_specs WHERE key = 'internship.course-type.select.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.course-type.select.form.v1',
  1,
  'PUBLISHED',
  $internship_course_type_select_form_v1_name$انتخاب نوع دوره و محل اجرا$internship_course_type_select_form_v1_name$,
  $internship_course_type_select_form_v1_desc$گام اول — مدل دوفیلدی منطبق با کد: نوع دوره (ضمن‌سال/تابستان) + محل اجرا (داخل/خارج هنرستان). ترکیب این دو مسیر بررسی را تعیین می‌کند: تابستان+خارج = بدون مجوز، تابستان+داخل = منطقه و استان (بدون ستاد)، ضمن‌سال = منطقه و استان و ستاد.$internship_course_type_select_form_v1_desc$,
  'internship',
  $internship_course_type_select_form_v1_spec${"sections":[{"id":"course_period","title":"اطلاعات پایه دوره","columns":2,"fields":[{"id":"periodType","type":"select","label":"نوع دوره","required":true,"options":[{"value":"during_year","label":"ضمن سال"},{"value":"summer","label":"تابستان"}],"help":"برای ضمن‌سال، مسیر شامل ستاد می‌شود."},{"id":"locationScope","type":"select","label":"محل اجرا","required":true,"options":[{"value":"inside_school","label":"داخل هنرستان"},{"value":"outside_school","label":"خارج هنرستان"}],"help":"تابستان + خارج هنرستان نیازی به مجوز ندارد."}]}],"decisions":["CONTINUE"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}}$internship_course_type_select_form_v1_spec$::jsonb,
  'seed:internship-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

DELETE FROM form_specs WHERE key = 'internship.permit.request.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.permit.request.form.v1',
  1,
  'PUBLISHED',
  $internship_permit_request_form_v1_name$فرم درخواست زمان‌بندی مجوز دوره کارورزی و کارآموزی$internship_permit_request_form_v1_name$,
  $internship_permit_request_form_v1_desc$منطبق با فرم واقعی کد (TimingPermissionCreatePage). هر پرونده دارای عنوان/توضیحات کلی و یک یا چند آیتم مجوز است؛ بخش «آیتم مجوز» تکرارشونده است.$internship_permit_request_form_v1_desc$,
  'internship',
  $internship_permit_request_form_v1_spec${"sections":[{"id":"case","title":"اطلاعات پرونده","columns":1,"fields":[{"id":"caseTitle","type":"text","label":"عنوان پرونده","required":true,"minLength":5,"placeholder":"مثال: پرونده مجوز کارآموزی پایه یازدهم"},{"id":"caseDescription","type":"textarea","label":"توضیحات پرونده","required":true,"minLength":10,"rows":3,"width":"full","placeholder":"شرح کلی پرونده و نکات مهم همه مجوزها"}]},{"id":"permitItem","title":"آیتم مجوز","columns":2,"repeatable":true,"minItems":1,"maxItems":10,"itemKey":"items","fields":[{"id":"periodType","type":"select","label":"نوع دوره","required":true,"options":[{"value":"during_year","label":"ضمن سال"},{"value":"summer","label":"تابستان"}]},{"id":"locationScope","type":"select","label":"محل اجرا","required":true,"options":[{"value":"inside_school","label":"داخل هنرستان"},{"value":"outside_school","label":"خارج هنرستان"}]},{"id":"academicYear","type":"text","label":"سال تحصیلی","required":true,"readOnly":true,"help":"بر اساس سال جاری به‌صورت خودکار ثبت می‌شود."},{"id":"majorBranch","type":"select","label":"شاخه","required":true,"options":[{"value":"industry","label":"صنعت"},{"value":"art","label":"هنر"},{"value":"services","label":"خدمات"},{"value":"agriculture","label":"کشاورزی"}]},{"id":"major","type":"select","label":"رشته","required":true,"dependsOn":"majorBranch","options":[{"value":"کامپیوتر","label":"کامپیوتر","branch":"industry"},{"value":"الکترونیک","label":"الکترونیک","branch":"industry"},{"value":"برق","label":"برق","branch":"industry"},{"value":"مکانیک","label":"مکانیک","branch":"industry"},{"value":"معماری","label":"معماری","branch":"industry"},{"value":"تاسیسات","label":"تاسیسات","branch":"industry"},{"value":"صنایع چوب","label":"صنایع چوب","branch":"industry"},{"value":"گرافیک","label":"گرافیک","branch":"art"},{"value":"حسابداری","label":"حسابداری","branch":"services"},{"value":"آشپزی","label":"آشپزی","branch":"agriculture"}]},{"id":"courseCode","type":"text","label":"کد رشته","required":false,"readOnly":true,"dir":"ltr","help":"به‌صورت خودکار بر اساس رشته انتخابی پر می‌شود."},{"id":"grade","type":"select","label":"پایه","required":true,"options":[{"value":"11","label":"پایه یازدهم"},{"value":"12","label":"پایه دوازدهم"}]},{"id":"courseHours","type":"number","label":"ساعت","required":true,"readOnly":true,"help":"از اطلاعات استاندارد رشته پر می‌شود."},{"id":"startDate","type":"date","label":"تاریخ شروع","required":true,"calendar":"jalali"},{"id":"endDate","type":"date","label":"تاریخ پایان","required":true,"calendar":"jalali","afterField":"startDate"},{"id":"planTitle","type":"text","label":"عنوان برنامه عملیاتی","required":true,"width":"full","placeholder":"مثال: برنامه اجرایی دوره کارآموزی رشته شبکه برای پایه یازدهم"},{"id":"description","type":"textarea","label":"توضیحات برنامه عملیاتی","required":true,"minLength":30,"maxLength":500,"rows":4,"width":"full","help":"بین ۳۰ تا ۵۰۰ کاراکتر."}]},{"id":"documents","title":"مستندات","columns":1,"fields":[{"id":"documentsUploaded","type":"checkbox","label":"مستندات لازم بارگذاری شد","required":false}]}],"decisions":["SUBMIT","SAVE_DRAFT"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}}$internship_permit_request_form_v1_spec$::jsonb,
  'seed:internship-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

DELETE FROM form_specs WHERE key = 'internship.region.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.region.review.form.v1',
  1,
  'PUBLISHED',
  $internship_region_review_form_v1_name$بررسی کارشناس منطقه$internship_region_review_form_v1_name$,
  $internship_region_review_form_v1_desc$تأیید / رد قطعی / بازگردانی — فیلدها با dependencies روی __reviewDecision$internship_region_review_form_v1_desc$,
  'internship',
  $internship_region_review_form_v1_spec${"sections":[{"id":"region_review","title":"بررسی منطقه","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"capacityChecked","type":"checkbox","label":"ظرفیت منطقه بررسی شد","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"documentsReviewed","type":"checkbox","label":"مستندات بررسی شد","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"reviewNote","type":"textarea","label":"توضیحات بررسی","required":false,"rows":3,"width":"full","placeholder":"در صورت نیاز توضیح تکمیلی بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":false},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"rejectionReason","type":"textarea","label":"علت رد قطعی","rows":4,"width":"full","placeholder":"دلیل رد قطعی این مجوز را بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"REJECT"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"returnReason","type":"textarea","label":"علت بازگردانی به مدیر هنرستان","rows":4,"width":"full","placeholder":"توضیح دهید چه اصلاحی لازم است…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]}]}],"decisions":["APPROVE","REJECT","RETURN"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}}$internship_region_review_form_v1_spec$::jsonb,
  'seed:internship-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

DELETE FROM form_specs WHERE key = 'internship.province.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.province.review.form.v1',
  1,
  'PUBLISHED',
  $internship_province_review_form_v1_name$بررسی کارشناس استان$internship_province_review_form_v1_name$,
  $internship_province_review_form_v1_desc$تأیید / رد قطعی / بازگردانی — فیلدها با dependencies روی __reviewDecision$internship_province_review_form_v1_desc$,
  'internship',
  $internship_province_review_form_v1_spec${"sections":[{"id":"province_review","title":"بررسی استان","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"provinceApprovalNote","type":"textarea","label":"نظر کارشناس استان","required":false,"rows":3,"width":"full","placeholder":"در صورت نیاز توضیح تکمیلی بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":false},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"rejectionReason","type":"textarea","label":"علت رد قطعی","rows":4,"width":"full","placeholder":"دلیل رد قطعی این مجوز را بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"REJECT"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"returnReason","type":"textarea","label":"علت بازگردانی به کارشناس منطقه","rows":4,"width":"full","placeholder":"توضیح دهید چه اصلاحی لازم است…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]}]}],"decisions":["APPROVE","REJECT","RETURN"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}}$internship_province_review_form_v1_spec$::jsonb,
  'seed:internship-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

DELETE FROM form_specs WHERE key = 'internship.hq-expert.review.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.hq-expert.review.form.v1',
  1,
  'PUBLISHED',
  $internship_hq_expert_review_form_v1_name$بررسی نهایی کارشناس ستاد$internship_hq_expert_review_form_v1_name$,
  $internship_hq_expert_review_form_v1_desc$تأیید / رد قطعی / بازگردانی — فیلدها با dependencies روی __reviewDecision$internship_hq_expert_review_form_v1_desc$,
  'internship',
  $internship_hq_expert_review_form_v1_spec${"sections":[{"id":"hq_review","title":"بررسی ستاد","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"hqFinalNote","type":"textarea","label":"نظر نهایی کارشناس ستاد","required":false,"rows":4,"width":"full","placeholder":"در صورت نیاز توضیح تکمیلی بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":false},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"rejectionReason","type":"textarea","label":"علت رد قطعی","rows":4,"width":"full","placeholder":"دلیل رد قطعی این مجوز را بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"REJECT"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"returnReason","type":"textarea","label":"علت بازگردانی به کارشناس استان","rows":4,"width":"full","placeholder":"توضیح دهید چه اصلاحی لازم است…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]}]}],"decisions":["APPROVE","REJECT","RETURN"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true}}$internship_hq_expert_review_form_v1_spec$::jsonb,
  'seed:internship-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- ── 4) Flow spec (PUBLISHED v2) — شامل nodes/tasks/rules ───
DELETE FROM flow_specs WHERE key = 'internship.request.approval.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(),
  'internship.request.approval.v1',
  2,
  'PUBLISHED',
  $flow_name$فرآیند کسب مجوز زمان‌بندی کارورزی و کارآموزی$flow_name$,
  $flow_desc$مدیر هنرستان نوع دوره را انتخاب می‌کند؛ تابستان-خارج هنرستان بدون مجوز پایان می‌یابد؛ تابستان-داخل هنرستان پس از تایید منطقه و استان مجوز صادر می‌شود؛ ضمن‌سال پس از استان به ستاد ارجاع و سپس صدور مجوز$flow_desc$,
  'internship',
  $flow_spec${"key":"internship.request.approval.v1","name":"فرآیند کسب مجوز زمان‌بندی کارورزی و کارآموزی","description":"مدیر هنرستان شیوه اجرای دوره را انتخاب می‌کند؛ تابستان-خارج هنرستان بدون مجوز پایان می‌یابد؛ تابستان-داخل هنرستان پس از تایید منطقه و استان مجوز صادر می‌شود؛ ضمن‌سال پس از استان به ستاد ارجاع و سپس صدور مجوز","domain":"internship","version":2,"initialNode":"start","terminalNodes":["end_no_permit_required","end_draft_saved","end_rejected","end_issued"],"meta":{"flowCode":"INTERNSHIP_PERMIT_SCHEDULING","title":"فرآیند کسب مجوز — کارورزی و کارآموزی","bpmnVersion":"V02_1404.12.06","analysisRef":"تحلیل سامانه کارورزی و کارآموزی — فرآیند کسب مجوز","roles":{"SCHOOL_MANAGER":"مدیر هنرستان","REGION_EXPERT":"کارشناس منطقه","PROVINCE_EXPERT":"کارشناس استان","HQ_EXPERT":"کارشناس ستاد"},"iamRoleBindings":{"apps.internship.roles.region-expert":"REGION_EXPERT","apps.internship.roles.province-expert":"PROVINCE_EXPERT","apps.internship.roles.hq":"HQ_EXPERT"},"kartablLegacyKeys":{"region_review":"region","province_review":"province","hq_expert_review":"hq"},"reviewPolicyKeys":{"region_review":"regionReview","province_review":"provinceReview","hq_expert_review":"hqReview"},"kartablModuleIds":{"region":"timing_kartabl","province":"timing_kartabl_province","hq":"timing_kartabl_hq"},"courseModel":{"description":"مدل دوفیلدی منطبق با کد معتبر: periodType + locationScope. مسیر بررسی از ترکیب این دو مشتق می‌شود.","fields":{"periodType":{"during_year":"ضمن سال","summer":"تابستان"},"locationScope":{"inside_school":"داخل هنرستان","outside_school":"خارج هنرستان"}},"derivedRouting":{"summer + outside_school":"courseRoute=no_permit → بدون کارتابل کارشناسی؛ صدور مستقیم و نهایی‌سازی مجوز","summer + inside_school":"courseRoute=no_hq → منطقه → استان → صدور مجوز (بدون ستاد)","during_year (هر محل اجرا)":"courseRoute=full → منطقه → استان → ستاد → صدور مجوز"},"routerField":{"name":"courseRoute","note":"فیلد مشتق که هنگام انتخاب شیوه اجرای دوره توسط مدیر در formData قرار می‌گیرد (موتور روتر فقط شرط ساده key == 'value' را پشتیبانی می‌کند).","values":{"no_permit":"تابستان-خارج هنرستان","no_hq":"تابستان-داخل هنرستان","full":"ضمن‌سال"}}},"sla":{"reviewWarningHours":24,"appliesToNodes":["region_review","province_review","hq_expert_review"]},"recallPolicy":{"description":"واکشی تا قبل از مشاهده توسط سطح بعد — در سرویس/domain پیاده‌سازی می‌شود","schoolRecallBefore":"region_review_viewed","regionRecallBefore":"province_review_viewed","provinceRecallBefore":"hq_expert_review_viewed"},"notifications":{"onSchoolSubmit":"notify_region_assigned","onRegionApprove":"notify_province_assigned","onProvinceApproveDuringYear":"notify_hq_assigned","onFinalReject":"notify_rejection","onReturn":"notify_return_for_edit","onIssued":"issue_permit"}},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"course_type_select"},"course_type_select":{"id":"course_type_select","type":"task.form","name":"ورود به سامانه و انتخاب شیوه اجرای دوره","description":"انتخاب تابستان-خارج / تابستان-داخل / ضمن‌سال","sort_order":1,"wizard_item":true,"config":{"formKey":"internship.course-type.select.form.v1","assignedRole":"SCHOOL_MANAGER","decisions":["CONTINUE"]},"branches":[{"decision":"CONTINUE","target":"route_course_period"}]},"route_course_period":{"id":"route_course_period","type":"task.router","name":"تشخیص شیوه اجرای دوره","description":"تابستان-خارج: بدون مجوز؛ تابستان-داخل و ضمن‌سال: ادامه ثبت درخواست","config":{"conditions":[{"condition":"courseRoute == 'no_permit'","next":"notify_no_permit_required"}],"default":"permit_request"}},"notify_no_permit_required":{"id":"notify_no_permit_required","type":"task.send","name":"اعلان — نیاز به مجوز نیست","config":{"endpoint":"/api/v1/internship/notifications/no-permit-required/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"end_no_permit_required"},"permit_request":{"id":"permit_request","type":"task.form","name":"ثبت اطلاعات و بارگذاری مستندات","description":"تکمیل فرم درخواست زمان‌بندی مجوز","sort_order":2,"wizard_item":true,"config":{"formKey":"internship.permit.request.form.v1","assignedRole":"SCHOOL_MANAGER","decisions":["SUBMIT","SAVE_DRAFT"]},"branches":[{"decision":"SUBMIT","target":"notify_region_assigned"},{"decision":"SAVE_DRAFT","target":"end_draft_saved"}]},"school_edit_after_return":{"id":"school_edit_after_return","type":"task.form","name":"اصلاح درخواست توسط مدیر هنرستان","description":"پس از بازگردانی از منطقه یا واکشی","config":{"formKey":"internship.permit.request.form.v1","assignedRole":"SCHOOL_MANAGER","decisions":["RESUBMIT"]},"branches":[{"decision":"RESUBMIT","target":"notify_region_assigned"}]},"notify_region_assigned":{"id":"notify_region_assigned","type":"task.send","name":"اعلان ارسال به کارشناس منطقه","config":{"endpoint":"/api/v1/internship/notifications/region-assigned/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"region_review"},"region_review":{"id":"region_review","type":"task.form","name":"بررسی و تایید کارشناس منطقه","description":"تایید / رد قطعی / بازگردانی به مدیر هنرستان — SLA ۲۴ ساعت","config":{"formKey":"internship.region.review.form.v1","assignedRole":"REGION_EXPERT","decisions":["APPROVE","REJECT","RETURN"],"slaHours":24},"branches":[{"decision":"APPROVE","target":"notify_province_assigned"},{"decision":"REJECT","target":"notify_rejection"},{"decision":"RETURN","target":"notify_return_to_school"}]},"notify_province_assigned":{"id":"notify_province_assigned","type":"task.send","name":"اعلان ارسال به کارشناس استان","config":{"endpoint":"/api/v1/internship/notifications/province-assigned/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"province_review"},"province_review":{"id":"province_review","type":"task.form","name":"بررسی و تایید کارشناس استان","description":"تایید → تفکیک مسیر (تابستان داخل: صدور مجوز / ضمن‌سال: ستاد)","config":{"formKey":"internship.province.review.form.v1","assignedRole":"PROVINCE_EXPERT","decisions":["APPROVE","REJECT","RETURN"],"slaHours":24},"branches":[{"decision":"APPROVE","target":"route_after_province"},{"decision":"REJECT","target":"notify_rejection"},{"decision":"RETURN","target":"notify_return_to_region"}]},"route_after_province":{"id":"route_after_province","type":"task.router","name":"تفکیک مسیر نهایی پس از استان","description":"ضمن‌سال → ستاد؛ تابستان-داخل هنرستان → صدور مجوز (بدون ستاد)","config":{"conditions":[{"condition":"courseRoute == 'full'","next":"notify_hq_assigned"}],"default":"issue_permit"}},"notify_hq_assigned":{"id":"notify_hq_assigned","type":"task.send","name":"اعلان ارسال به کارشناس ستاد","config":{"endpoint":"/api/v1/internship/notifications/hq-assigned/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"hq_expert_review"},"hq_expert_review":{"id":"hq_expert_review","type":"task.form","name":"بررسی و تایید نهایی کارشناس ستاد","description":"فقط ضمن‌سال — تایید / رد قطعی / بازگردانی به استان","config":{"formKey":"internship.hq-expert.review.form.v1","assignedRole":"HQ_EXPERT","decisions":["APPROVE","REJECT","RETURN"],"slaHours":24},"branches":[{"decision":"APPROVE","target":"issue_permit"},{"decision":"REJECT","target":"notify_rejection"},{"decision":"RETURN","target":"notify_return_to_province"}]},"notify_return_to_school":{"id":"notify_return_to_school","type":"task.send","name":"اعلان بازگردانی به مدیر هنرستان","config":{"endpoint":"/api/v1/internship/notifications/return-to-school/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"school_edit_after_return"},"notify_return_to_region":{"id":"notify_return_to_region","type":"task.send","name":"اعلان بازگردانی به کارشناس منطقه","config":{"endpoint":"/api/v1/internship/notifications/return-to-region/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"region_review"},"notify_return_to_province":{"id":"notify_return_to_province","type":"task.send","name":"اعلان بازگردانی به کارشناس استان","config":{"endpoint":"/api/v1/internship/notifications/return-to-province/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"province_review"},"notify_rejection":{"id":"notify_rejection","type":"task.send","name":"اعلان رد قطعی به مدیر هنرستان","config":{"endpoint":"/api/v1/internship/notifications/rejected/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"end_rejected"},"issue_permit":{"id":"issue_permit","type":"task.send","name":"صدور کد رهگیری و مجوز — تغییر وضعیت به صادر شده","description":"پس از تایید استان (تابستان داخل) یا تایید ستاد (ضمن‌سال)","config":{"endpoint":"/api/v1/internship/requests/:id/issue-permit","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"notify_permit_issued"},"notify_permit_issued":{"id":"notify_permit_issued","type":"task.send","name":"اعلان صدور مجوز به مدیر هنرستان","config":{"endpoint":"/api/v1/internship/notifications/permit-issued/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"end_issued"},"end_no_permit_required":{"id":"end_no_permit_required","type":"task.end","name":"پایان — مجوز لازم نیست (تابستان خارج هنرستان)"},"end_draft_saved":{"id":"end_draft_saved","type":"task.end","name":"پایان — پیش‌نویس ذخیره شد"},"end_rejected":{"id":"end_rejected","type":"task.end","name":"پایان — رد قطعی"},"end_issued":{"id":"end_issued","type":"task.end","name":"پایان — مجوز صادر شد"}}}$flow_spec$::jsonb,
  'seed:internship-specs',
  NOW(),
  NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;

-- ── تأیید ─────────────────────────────────────────────────
-- SELECT id, key, version, status FROM domains WHERE id = 'internship';
-- SELECT key, version, status FROM form_specs WHERE domain = 'internship' ORDER BY key;
-- SELECT key, version, status FROM flow_specs WHERE key = 'internship.request.approval.v1';
