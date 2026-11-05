-- Seed: Internship location registration workflow (flow_orchestrator)

-- دامنه internship — ثبت دستی + بررسی مدیر (تایید / بازگشت جهت اصلاح)

-- اجرا:

--   psql -h HOST -U USER -d flow_orchestrator -f databases/assessment/03-internship/flow-data/seed-workflow-internship-location-registration.sql

--

-- پیش‌نیاز: workspace «ministry-of-education» و دامنه internship از seed-workflow-internship.sql

--

-- محتوا:

--   forms: internship.location.registration.form.v1, internship.location.manager.review.form.v1

--   flow: internship.location.registration.v1 v6

--   تولید خودکار: node scripts/generate-internship-location-seed.mjs



BEGIN;



-- ── 1) Form specs (PUBLISHED) ───────────────────────────────



DELETE FROM form_specs WHERE key = 'internship.location.registration.form.v1'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)

VALUES (

  gen_random_uuid(),

  'internship.location.registration.form.v1',

  1,

  'PUBLISHED',

  $internship_location_registration_form_v1_name$فرم ثبت محل کارورزی و کارآموزی$internship_location_registration_form_v1_name$,

  $internship_location_registration_form_v1_desc$فرم ۱ — وارد کردن/تعیین اطلاعات محل کارآموزی (BPMN). هنرجو: ثبت دستی + رضایت‌نامه. مدیر: تعیین محل برای هنرجوی فاقد محل.$internship_location_registration_form_v1_desc$,

  'internship',

  $internship_location_registration_form_v1_spec${"sections":[{"id":"step_confirm","title":"اطلاعات هنرجو","columns":2,"fields":[{"id":"studentConfirmed","type":"checkbox","label":"اطلاعات هنرجو را بررسی کردم و مسئولیت صحت آن را می‌پذیرم.","required":true,"help":"نام، کد ملی، هنرستان، رشته، پایه و ساعت دوره از پروفایل خوانده می‌شود."}]},{"id":"step_organization","title":"اطلاعات مرکز","columns":2,"fields":[{"id":"orgType","type":"select","label":"نوع مرکز / ارگان","required":true,"defaultValue":"private","options":[{"value":"governmental","label":"دولتی"},{"value":"private","label":"خصوصی"}]},{"id":"orgName","type":"text","label":"نام مرکز / محل کارورزی","required":true,"minLength":3,"maxLength":120,"placeholder":"مثال: شرکت آتیه‌پردازان نوین"},{"id":"activityField","type":"select","label":"زمینه کاری","required":true,"placeholder":"زمینه کاری را انتخاب کنید","options":[{"value":"فناوری اطلاعات","label":"فناوری اطلاعات"},{"value":"مهندسی","label":"مهندسی"},{"value":"هنر","label":"هنر"},{"value":"صنعت","label":"صنعت"},{"value":"خدمات","label":"خدمات"},{"value":"بهداشت","label":"بهداشت"},{"value":"کشاورزی","label":"کشاورزی"},{"value":"مالی","label":"مالی"}]},{"id":"orgIdentifier","type":"text","label":"کد شناسایی مرکز (اختیاری)","required":false,"maxLength":40,"placeholder":"اختیاری"},{"id":"orgPhone","type":"text","label":"شماره تماس مرکز","required":true,"maxLength":11,"placeholder":"021...","validation":{"rules":[{"type":"pattern","value":"^0\\d{10}$","message":"شماره تماس مرکز باید ۱۱ رقم و با ۰ شروع شود"}]}}]},{"id":"step_address","title":"نشانی و موقعیت مرکز","columns":2,"fields":[{"id":"province","type":"select","label":"استان گذراندن دوره","readOnly":false,"required":true,"searchable":true},{"id":"region","type":"select","label":"منطقه گذراندن دوره","readOnly":false,"required":true,"searchable":true},{"id":"orgAddress","type":"textarea","label":"آدرس کامل مرکز کارورزی","required":true,"minLength":12,"maxLength":300,"rows":3,"placeholder":"آدرس کامل مرکز را وارد کنید","width":"full"},{"id":"mapLink","type":"text","label":"لینک موقعیت (اختیاری)","required":false,"maxLength":320,"placeholder":"https://maps.google.com/..."}]},{"id":"step_supervisor","title":"مسئول محل / سرپرست کارگاه","columns":2,"fields":[{"id":"supervisorFirstName","type":"text","label":"نام مسئول / سرپرست کارگاه","required":true,"maxLength":40},{"id":"supervisorLastName","type":"text","label":"نام خانوادگی","required":true,"maxLength":40},{"id":"supervisorRole","type":"text","label":"سمت / عنوان شغلی","required":true,"maxLength":60,"placeholder":"مثلا سرپرست کارگاه یا کارشناس فنی"},{"id":"supervisorNationalId","type":"text","label":"کد ملی سرپرست (اختیاری)","required":false,"maxLength":10,"placeholder":"۱۰ رقم"},{"id":"supervisorPhone","type":"text","label":"شماره تماس","required":true,"maxLength":11,"placeholder":"09... یا 021...","validation":{"rules":[{"type":"pattern","value":"^0\\d{10}$","message":"شماره تماس باید ۱۱ رقم و با ۰ شروع شود"}]}}]},{"id":"step_people","title":"اطلاعات ولی","columns":2,"fields":[{"id":"parentFirstName","type":"text","label":"نام ولی","readOnly":true,"help":"از پایگاه اشخاص (base-entity) — غیرقابل ویرایش"},{"id":"parentLastName","type":"text","label":"نام خانوادگی ولی","readOnly":true},{"id":"parentPhone","type":"text","label":"شماره تماس ولی","readOnly":true,"validation":{"rules":[{"type":"pattern","value":"^09\\d{9}$","message":"شماره تماس ولی باید با فرمت 09xxxxxxxxx باشد"}]}},{"id":"parentInfoConfirmed","type":"checkbox","label":"اطلاعات ولی را مشاهده کردم و آن را تایید می‌کنم.","required":true,"width":"full"}]},{"id":"step_consent","title":"رضایت‌نامه","columns":1,"fields":[{"id":"consentLetterFile","type":"file","label":"بارگذاری فرم رضایت‌نامه","required":true,"accept":[".pdf",".jpg",".jpeg",".png"],"maxBytes":1048576,"help":"PDF، JPG یا PNG — حداکثر ۱ مگابایت. ابتدا فرم مرجع ستاد را دانلود کنید."}]},{"id":"step_review","title":"بازبینی و ارسال","columns":1,"fields":[]}],"decisions":["SUBMIT","SAVE_DRAFT","RESUBMIT"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true},"extensions":{"locationRegistrationWizard":{"bpmnFormLabel":"فرم ۱","wizardSteps":[{"key":"confirm","sectionId":"step_confirm","title":"اطلاعات هنرجو","sortOrder":1,"bpmnGroup":"form1_preamble"},{"key":"center","sectionId":"step_organization","title":"اطلاعات مرکز","sortOrder":2,"bpmnGroup":"form1_organization"},{"key":"address","sectionId":"step_address","title":"نشانی و موقعیت","sortOrder":3,"bpmnGroup":"form1_location"},{"key":"supervisor","sectionId":"step_supervisor","title":"مسئول محل / سرپرست","sortOrder":4,"bpmnGroup":"form1_supervisor"},{"key":"people","sectionId":"step_people","title":"اطلاعات ولی","sortOrder":5,"bpmnGroup":"form1_guardian"},{"key":"consent","sectionId":"step_consent","title":"رضایت‌نامه","sortOrder":6,"bpmnGroup":"upload_consent"},{"key":"review","sectionId":"step_review","title":"بازبینی و ارسال","sortOrder":7,"bpmnGroup":"form1_review"}],"studentLegacyPage":"InternshipLocationPage.jsx","managerLegacyPage":"StudentsDirectoryPage.jsx","entryModes":{"student":"manual_only","manager":"assign_for_no_location"},"managerAssignModes":{"singleOutside":{"decisionMode":"standard","requiresConsentUpload":true},"singleInside":{"decisionMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign"},"bulkInside":{"legacyComponent":"ClassificationInsideBulkAssignPanel","decisionMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign","preflightGuardian":true}}}}}$internship_location_registration_form_v1_spec$::jsonb,

  'seed:internship-location-specs',

  NOW(),

  NOW(),

  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

);


DELETE FROM form_specs WHERE key = 'internship.location.manager.review.form.v1'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)

VALUES (

  gen_random_uuid(),

  'internship.location.manager.review.form.v1',

  1,

  'PUBLISHED',

  $internship_location_manager_review_form_v1_name$بررسی محل کارآموزی — مدیر هنرستان$internship_location_manager_review_form_v1_name$,

  $internship_location_manager_review_form_v1_desc$LocationReviewPage — بررسی درخواست؛ استعلام اختیاری سرپرست کارگاه؛ تأیید یا بازگشت جهت اصلاح$internship_location_manager_review_form_v1_desc$,

  'internship',

  $internship_location_manager_review_form_v1_spec${"sections":[{"id":"workshop_expert_approval","title":"سرپرست کارگاه — استعلام اختیاری","description":"کد ملی از فرم هنرجو خوانده می‌شود. مدیر در صورت نیاز پاپ‌آپ استعلام را باز می‌کند؛ نتیجه در form_data ذخیره می‌شود ولی برای تأیید محل خارجی الزامی نیست.","columns":1,"fields":[{"id":"studentSupervisorNationalId","type":"text","label":"کد ملی سرپرست کارگاه (از فرم هنرجو)","readOnly":true,"dir":"ltr","bindFrom":"locationRegistration.supervisorNationalId"},{"id":"workshopExpertPersonnelId","type":"hidden","label":"شناسه پرسنلی سرپرست کارگاه (پس از استعلام موفق)","bindFrom":"locationRegistration.workshopExpertPersonnelId"},{"id":"supervisorInquiryTrigger","type":"action","label":"استعلام سرپرست کارگاه (اختیاری)","action":"openSupervisorInquiryPopup","icon":"person_search","help":"پاپ‌آپ استعلام: بررسی وجود شخص در سامانه و نقش سرپرست کارگاه؛ در صورت نیاز اختصاص نقش. برای تأیید خارجی الزامی نیست.","dependencies":[{"when":{"field":"studentSupervisorNationalId","operator":"empty"},"then":{"visible":false},"else":{"visible":true}}]},{"id":"workshopSupervisorInquiryPanel","type":"composite","label":"استعلام و اختصاص نقش","ref":"internship.workshop-supervisor-inquiry.v1","width":"full","config":{"nationalIdField":"studentSupervisorNationalId","personnelIdField":"workshopExpertPersonnelId","nationalIdReadOnly":true,"inquiryOnly":true,"presentation":"modal","modalTriggerField":"supervisorInquiryTrigger","inquiryEndpoint":"/api/v1/internship/personnel/supervisor-inquiry","importEndpoint":"/api/v1/internship/personnel/supervisor-import","legacyComponent":"WorkshopSupervisorInquiryPanel"},"dependencies":[{"when":{"field":"studentSupervisorNationalId","operator":"empty"},"then":{"visible":false},"else":{"visible":false,"note":"Rendered inside modal when trigger clicked"}}]}]},{"id":"manager_review","title":"بررسی مدیر هنرستان","columns":1,"fields":[{"id":"__reviewDecision","type":"text","label":"نوع اقدام","hidden":true},{"id":"returnNote","type":"textarea","label":"علت بازگردانی / رد","rows":4,"width":"full","maxLength":400,"placeholder":"علت رد یا توضیح اصلاح لازم را بنویسید…","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"RETURN"},"then":{"visible":true,"required":true},"else":{"visible":false,"required":false,"clearValue":true}}]},{"id":"addToLocationBank","type":"checkbox","label":"افزودن محل تاییدشده به بانک محل کارآموزی","required":false,"help":"فقط برای تأیید محل خارج از هنرستان — اختیاری؛ مدیر می‌تواند بدون افزودن به بانک هم تأیید کند.","dependencies":[{"when":{"field":"__reviewDecision","operator":"eq","value":"APPROVE"},"then":{"visible":true,"required":false},"else":{"visible":false,"required":false,"clearValue":true}}]}]}],"decisions":["APPROVE","RETURN"],"settings":{"dir":"rtl","validateOnBlur":true,"showRequiredIndicator":true},"extensions":{"locationReviewWizard":{"legacyPage":"LocationReviewPage.jsx","approvalRequiresWorkshopExpertWhenNatPresent":true,"workshopExpertInquiryScope":"outside_school_only","managerActionsPanel":{"layout":"compact_two_column_plus_return","approveRow":{"outside":{"title":"تأیید محل خارج از هنرستان","buttons":["supervisorInquiryPopup","approveExternal"],"optionalCheckbox":"addToLocationBank"},"inside":{"title":"تأیید کارورزی داخل هنرستان","buttons":["approveInside"]}},"returnBox":{"titleInsideBox":true,"fullWidthButton":true}},"decisionModes":{"standard":{"label":"تأیید محل کارورزی (خارج)","workplaceLocationScope":"outside_school","requiresSupervisorInquiryWhenNatPresent":true,"supportsAddToLocationBank":true},"inside_school_classify":{"label":"تأیید کارورزی داخل هنرستان","workplaceLocationScope":"inside_school","requiresSupervisorInquiryWhenNatPresent":false,"replacesStudentWorkplaceWithSchoolSnapshot":true,"archivesOriginalIn":"studentSubmittedSnapshot","postNavigate":"none — پس از تأیید در همان صفحه بررسی محل می‌ماند؛ کلاس‌بندی فلو جدا و مستقل است","consentNotRequired":true}},"introductionLetter":{"enabledByLaunchConfig":"introductionLetterEnabled","defaultEnabled":false,"uiWhenDisabled":"disabled_with_badge_به_زودی"}}}}$internship_location_manager_review_form_v1_spec$::jsonb,

  'seed:internship-location-specs',

  NOW(),

  NOW(),

  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

);



-- ── 2) آرشیو فرم‌های منسوخ (بانک / بازدید در این فلو) ─────

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()

WHERE key = 'internship.location.supervisor.bank-review.form.v1'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

  AND status != 'ARCHIVED';
UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()

WHERE key = 'internship.location.supervisor.verification.form.v1'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

  AND status != 'ARCHIVED';



-- ── 3) Flow spec (PUBLISHED v6) ─────────────────

DELETE FROM flow_specs WHERE key = 'internship.location.registration.v1'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)

VALUES (

  gen_random_uuid(),

  'internship.location.registration.v1',

  6,

  'PUBLISHED',

  $flow_name$فرآیند ثبت محل کارورزی و کارآموزی هنرجو$flow_name$,

  $flow_desc$BPMN ثبت محل کارورزی: هنرجو فرم ۱ را ارسال می‌کند؛ مدیر در LocationReviewPage یکی از دو مسیر تأیید (خارج / داخل هنرستان) یا بازگشت جهت اصلاح را انتخاب می‌کند. مسیر خارج: تأیید + بانک محل اختیاری؛ استعلام سرپرست کارگاه اختیاری. مسیر داخل: جایگزینی محل با snapshot هنرستان و پایان همین فلو (بدون هدایت خودکار به کلاس‌بندی). مسیر مدیر برای فاقد محل: لیست هنرجویان با ثبت تکی یا ثبت گروهی محل داخل.$flow_desc$,

  'internship',

  $flow_spec${"key":"internship.location.registration.v1","name":"فرآیند ثبت محل کارورزی و کارآموزی هنرجو","description":"BPMN ثبت محل کارورزی: هنرجو فرم ۱ را ارسال می‌کند؛ مدیر در LocationReviewPage یکی از دو مسیر تأیید (خارج / داخل هنرستان) یا بازگشت جهت اصلاح را انتخاب می‌کند. مسیر خارج: تأیید + بانک محل اختیاری؛ استعلام سرپرست کارگاه اختیاری. مسیر داخل: جایگزینی محل با snapshot هنرستان و پایان همین فلو (بدون هدایت خودکار به کلاس‌بندی). مسیر مدیر برای فاقد محل: لیست هنرجویان با ثبت تکی یا ثبت گروهی محل داخل.","domain":"internship","version":6,"initialNode":"start","terminalNodes":["end_draft_saved","end_location_approved_outside","end_location_approved_inside","end_manager_assigned_approved"],"meta":{"flowCode":"INTERNSHIP_LOCATION_REGISTRATION","title":"ثبت‌نام کارورزی — محل کارآموزی","bpmnVersion":"BPMN_registration_location_v6","analysisRef":"InternshipLocationPage.jsx, LocationReviewPage.jsx, StudentsDirectoryPage.jsx, ClassificationInsideBulkAssign.jsx","swimlanes":{"STUDENT":"هنرجو","MANAGER":"مدیر مدرسه مربوطه"},"legacyPages":{"studentRegistration":"InternshipLocationPage.jsx","managerReview":"LocationReviewPage.jsx","managerStudentsDirectory":"StudentsDirectoryPage.jsx","internshipPlacesBank":"InternshipPlacesBankPage.jsx","managerBulkInsideAssign":"ClassificationInsideBulkAssign.jsx"},"sharedForm":{"formKey":"internship.location.registration.form.v1","bpmnLabel":"فرم ۱","description":"فرم مشترک وارد کردن/تعیین اطلاعات محل کارآموزی — برای هنرجو (ثبت دستی) و مدیر (تعیین محل تکی خارج یا داخل)"},"dataStores":{"internshipLocationBank":{"label":"بانک محل کارآموزی","note":"فقط مسیر تأیید خارج — checkbox «افزودن به بانک محل» در LocationReviewPage؛ persist در internship.internship_workplaces"},"studentsWithoutLocation":{"label":"لیست هنرجویان فاقد محل کارورزی","legacyPage":"StudentsDirectoryPage.jsx","filter":"no_location","bulkInsideAssign":{"enabled":true,"legacyComponent":"ClassificationInsideBulkAssignPanel","decisionMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign"}},"applicantStudentsList":{"label":"لیست هنرجویان متقاضی","legacyPage":"LocationReviewPage.jsx","inboxFilter":"status=submitted"},"finalizedInternshipLocations":{"label":"snapshot نهایی محل تأییدشده","table":"internship.finalized_internship_locations","note":"پس از هر تأیید (داخل یا خارج) ثبت می‌شود"}},"roles":{"STUDENT":"هنرجو","MANAGER":"مدیر مدرسه مربوطه"},"studentEntryRules":{"selectionMethod":"manual_only","note":"هنرجو فقط ثبت دستی دارد؛ سوییچ بانک/دستی در UI حذف شده"},"managerRoutingRules":{"current":"درخواست همیشه به مدیر هنرستان مبدأ (school_org_path) می‌رود — حتی اگر استان/منطقهٔ گذراندن کارورزی عوض شده باشد (مهمان).","futureGuestTransfer":"پس از استعلام کد ملی و انتقال مهمان بین مدارس، school_org_path مقصد به‌روز می‌شود و مقصد بررسی به مدیر مدرسهٔ جدید منتقل می‌شود."},"managerDecisions":{"APPROVE_STANDARD":{"label":"تأیید محل خارج از هنرستان","decisionMode":"standard","workplaceLocationScope":"outside_school","legacyNotification":"location_approved یا introduction_letter_issued (اگر introductionLetterEnabled)"},"APPROVE_INSIDE":{"label":"تأیید کارورزی داخل هنرستان","decisionMode":"inside_school_classify","workplaceLocationScope":"inside_school","legacyNotification":"location_approved — محل کارورزی داخل هنرستان تأیید شد","postAction":"none — پس از تأیید در همان صفحه بررسی محل می‌ماند؛ کلاس‌بندی فلو جدا و مستقل است"},"RETURN":{"label":"بازگشت جهت اصلاح","legacyNotification":"location_returned","requiresNote":true}},"managerActionsPanel":{"legacyPage":"LocationReviewPage.jsx","layout":"compact_two_column_plus_return","approveRow":{"columns":[{"id":"outside","title":"تأیید محل خارج از هنرستان","actions":[{"type":"supervisorInquiryPopup","label":"استعلام سرپرست کارگاه","when":"supervisorNationalIdPresent"},{"type":"approve","decision":"APPROVE_STANDARD","label":"تأیید خارج"}],"optionalCheckbox":{"field":"addToLocationBank","label":"افزودن به بانک محل (اختیاری)"}},{"id":"inside","title":"تأیید کارورزی داخل هنرستان","actions":[{"type":"approve","decision":"APPROVE_INSIDE","label":"تأیید داخل هنرستان"}]}]},"returnSection":{"titleInsideAmberBox":true,"fullWidthButton":true,"decision":"RETURN"}},"workshopExpertApproval":{"scope":"outside_school_only","selectionMode":"inquiry_popup_only","presentation":"modal","legacyComponent":"WorkshopSupervisorInquiryPanel","inquiryOnly":true,"expertsEndpoint":"/api/v1/internship/personnel/workshop-experts","inquiryEndpoint":"/api/v1/internship/personnel/supervisor-inquiry","importEndpoint":"/api/v1/internship/personnel/supervisor-import","requiredWhenStudentNationalIdPresent":true,"matchStudentFormNationalId":true,"notUsedOnInsideSchoolClassify":true},"insideSchoolClassify":{"permitLookupOptional":"findInsideSchoolPermitForMajor — فقط پیشنهاد کمکی در UI اختصاص، نه شرط تأیید داخلی و نه شرط کلاس‌بندی","schoolSnapshotSource":"resolveSchoolWorkplaceSnapshot (Base Entity organ)","replacesFields":["orgName","orgType","orgAddress","orgPhone","orgIdentifier","mapLink","province","region","school"],"archivesStudentSubmissionIn":"form_data.studentSubmittedSnapshot","setsPlacementMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign","workshopExpertNotSelectedAtThisStep":true,"classificationHandoff":{"automaticRedirect":false,"note":"کلاس‌بندی فلو جدا (internship.classification.v1) است و منتظر اتمام ثبت محل نمی‌ماند؛ پس از تأیید داخل، هدایت خودکار به class-classification انجام نمی‌شود."}},"managerAssignPaths":{"legacyRoute":"students-directory","singleAssign":{"modes":["outside_school","inside_school"],"action":"assignLocationToStudent","outsideRequiresConsentUpload":true,"insideConsentWaived":true},"bulkInsideAssign":{"enabled":true,"legacyComponent":"ClassificationInsideBulkAssignPanel","decisionMode":"inside_school_classify","preflight":"guardian completeness via fetchStudentFamilyForStudentUser","consentNotRequired":true,"resultStatus":"approved"}},"introductionLetter":{"scope":"outside_school_only","enabledByLaunchConfig":"introductionLetterEnabled","launchConfigKey":"hq_internship_launch_phases","defaultEnabled":false,"printEndpoint":"/api/v1/internship/location-registrations/:id/introduction-letter-print-data","issuedOnApproveOnlyWhenEnabled":true,"uiWhenDisabled":"button_disabled_with_badge_به_زودی"},"recallPolicy":{"subRecallBeforeView":"SUB_Recall_Before_View","description":"واکشی قبل از مشاهده توسط مدیر","implementationStatus":"not_implemented_for_location","reference":"recallFromLevel در TimingPermission — برای location فعلاً در legacy نیست"},"businessStates":{"draft":"پیش‌نویس","submitted":"ارسال شده — در صف بررسی مدیر","returned":"بازگشت جهت اصلاح","approved":"تایید شده"},"notifications":{"onSubmitted":"درخواست محل کارآموزی ثبت شد","onManagerReturned":"location_returned","onManagerApprovedOutside":"location_approved یا introduction_letter_issued","onManagerApprovedInside":"location_approved — داخل هنرستان","onManagerAssigned":"location_assigned — محل توسط مدیر تعیین شد"},"implementationGaps":["SUB_Recall_Before_View برای location پیاده نشده","LocationReviewPage هنوز بررسی تکی/لیستی است؛ ثبت گروهی داخل فقط در StudentsDirectoryPage پیاده شده"]},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع — ثبت‌نام کارآموزی","next":"route_entry_actor"},"route_entry_actor":{"id":"route_entry_actor","type":"task.router","name":"تفکیک مسیر ورود","description":"هنرجو خودش ثبت می‌کند، یا مدیر برای فاقد محل/مهمان اقدام می‌کند","config":{"conditions":[{"condition":"entryActor == 'STUDENT'","next":"student_location_wizard"},{"condition":"entryActor == 'MANAGER_NO_LOCATION'","next":"manager_list_students_without_location"},{"condition":"entryActor == 'MANAGER_GUEST'","next":"manager_register_guest_student"}],"default":"student_location_wizard"}},"student_location_wizard":{"id":"student_location_wizard","type":"task.form","name":"وارد کردن اطلاعات محل کارآموزی","description":"فرم ۱ — ویزارد هنرجو: اطلاعات محل، ارگان، ولی، رضایت‌نامه (ثبت دستی)","sort_order":1,"wizard_item":true,"config":{"formKey":"internship.location.registration.form.v1","assignedRole":"STUDENT","bpmnSteps":["enter_location_form1","upload_consent","submit_to_manager"],"decisions":["SUBMIT","SAVE_DRAFT"]},"branches":[{"decision":"SUBMIT","target":"sub_recall_before_view"},{"decision":"SAVE_DRAFT","target":"end_draft_saved"}]},"sub_recall_before_view":{"id":"sub_recall_before_view","type":"task.parallel","name":"SUB_Recall_Before_View","description":"امکان واکشی قبل از مشاهده مدیر — در legacy location پیاده نشده","next":"notify_manager_assigned"},"notify_manager_assigned":{"id":"notify_manager_assigned","type":"task.send","name":"ثبت و ارسال به مدیر","description":"کلیک «ثبت و ارسال به مدیر»","config":{"endpoint":"/api/v1/internship/notifications/location-manager-assigned/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"manager_group_review"},"manager_list_students_without_location":{"id":"manager_list_students_without_location","type":"task.form","name":"نمایش لیست هنرجویان فاقد محل کارورزی","description":"StudentsDirectoryPage — فیلتر «بدون انتخاب محل کارورزی»؛ انتخاب چندتایی برای ثبت گروهی داخل یا انتخاب تکی برای ویزارد تعیین محل","sort_order":2,"config":{"assignedRole":"MANAGER","legacyRoute":"students-directory","dataStore":"studentsWithoutLocation","actions":["bulk_select_for_inside_assign","single_assign_open_wizard"],"decisions":["BULK_INSIDE_ASSIGN","ASSIGN_SINGLE"]},"branches":[{"decision":"BULK_INSIDE_ASSIGN","target":"manager_bulk_inside_assign"},{"decision":"ASSIGN_SINGLE","target":"manager_assign_location_form1"}]},"manager_bulk_inside_assign":{"id":"manager_bulk_inside_assign","type":"task.form","name":"ثبت گروهی محل داخل هنرستان","description":"چندانتخابی هنرجویان بدون محل → بررسی کامل بودن اطلاعات ولی → assignLocationToStudent با decisionMode=inside_school_classify؛ رضایت‌نامه لازم نیست","config":{"assignedRole":"MANAGER","legacyRoute":"students-directory","legacyComponent":"ClassificationInsideBulkAssignPanel","action":"assignLocationToStudent","decisionMode":"inside_school_classify","workplaceLocationScope":"inside_school","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign","resultStatus":"approved","assignedByManager":true,"preflight":{"guardianRequired":true,"source":"fetchStudentFamilyForStudentUser"}},"next":"end_manager_assigned_approved"},"manager_assign_location_form1":{"id":"manager_assign_location_form1","type":"task.form","name":"تعیین و وارد کردن اطلاعات محل کارآموزی (تکی)","description":"ویزارد تکی مدیر روی StudentsDirectoryPage: مسیر خارج = فرم کامل + رضایت‌نامه؛ مسیر داخل = snapshot هنرستان + تأیید ولی، بدون آپلود رضایت‌نامه","config":{"formKey":"internship.location.registration.form.v1","assignedRole":"MANAGER","action":"assignLocationToStudent","resultStatus":"approved","assignedByManager":true,"modes":{"outside_school":{"decisionMode":"standard","requiresConsentUpload":true},"inside_school":{"decisionMode":"inside_school_classify","consentNotRequired":true,"consentWaivedReason":"inside_school_manager_assign"}}},"next":"end_manager_assigned_approved"},"manager_register_guest_student":{"id":"manager_register_guest_student","type":"task.form","name":"ثبت اطلاعات هنرجویان مهمان دارای مجوز مهمان","description":"StudentsDirectoryPage — استعلام کد ملی و assignGuestStudentToSchool","config":{"assignedRole":"MANAGER","legacyRoute":"students-directory","requiresGuestPermit":true},"next":"manager_list_students_without_location"},"manager_group_review":{"id":"manager_group_review","type":"task.form","name":"بررسی و تعیین تکلیف درخواست‌ها","description":"LocationReviewPage — دو مسیر تأیید کنار هم (خارج/داخل) + بازگشت جهت اصلاح زیر آن‌ها","sort_order":3,"config":{"formKey":"internship.location.manager.review.form.v1","assignedRole":"MANAGER","legacyRoute":"location-review","dataStore":"applicantStudentsList","bpmnSteps":["review_location_detail","supervisor_inquiry_popup_if_outside","approve_outside_or_inside","return_for_correction"],"validationRuleKeys":["location.workshop_expert_required_when_nat_present_outside_only"],"decisions":["APPROVE_STANDARD","APPROVE_INSIDE","RETURN"]},"branches":[{"decision":"APPROVE_STANDARD","target":"manager_approve_outside"},{"decision":"APPROVE_INSIDE","target":"manager_approve_inside"},{"decision":"RETURN","target":"notify_return_to_student"}]},"manager_approve_outside":{"id":"manager_approve_outside","type":"task.send","name":"تأیید محل خارج از هنرستان","description":"POST /location-registrations/:id/decision — decisionMode=standard؛ استعلام سرپرست کارگاه اختیاری (supervisorInquirySnapshot)؛ addToLocationBank اختیاری؛ معرفینامه فقط اگر introductionLetterEnabled","config":{"endpoint":"/api/v1/internship/location-registrations/:id/decision","method":"POST","decisionMode":"standard","workplaceLocationScope":"outside_school","bodyFields":["decisionMode","addToLocationBank","supervisorInquiryOutcome","workshopExpertPersonnelId","supervisorInquiryAt","supervisorInquirySnapshot"],"optionalAction":"addToInternshipLocationBank","introductionLetterGatedBy":"introductionLetterEnabled","continueOnError":true},"next":"end_location_approved_outside"},"manager_approve_inside":{"id":"manager_approve_inside","type":"task.send","name":"تأیید کارورزی داخل هنرستان","description":"POST /location-registrations/:id/decision — decisionMode=inside_school_classify؛ snapshot هنرستان؛ studentSubmittedSnapshot؛ بدون استعلام سرپرست کارگاه؛ بدون هدایت به کلاس‌بندی","config":{"endpoint":"/api/v1/internship/location-registrations/:id/decision","method":"POST","decisionMode":"inside_school_classify","workplaceLocationScope":"inside_school","schoolSnapshotSource":"resolveSchoolWorkplaceSnapshot","bodyFields":["decisionMode"],"continueOnError":true},"next":"end_location_approved_inside"},"notify_return_to_student":{"id":"notify_return_to_student","type":"task.send","name":"بازگشت جهت اصلاح — آلارم ویرایش برای هنرجو","description":"در UI: کادر زرد + دکمه تمام‌عرض؛ پیام اجباری در پاپ‌آپ","config":{"endpoint":"/api/v1/internship/notifications/location-return-to-student/:id","method":"POST","bodyFromContext":"formData","continueOnError":true},"next":"student_edit_after_return"},"student_edit_after_return":{"id":"student_edit_after_return","type":"task.form","name":"دریافت آلارم ویرایش محل — اصلاح فرم ۱","description":"هنرجو دوباره InternshipLocationPage را ویرایش می‌کند","config":{"formKey":"internship.location.registration.form.v1","assignedRole":"STUDENT","decisions":["RESUBMIT"]},"branches":[{"decision":"RESUBMIT","target":"sub_recall_before_view"}]},"end_draft_saved":{"id":"end_draft_saved","type":"task.end","name":"پایان — پیش‌نویس"},"end_location_approved_outside":{"id":"end_location_approved_outside","type":"task.end","name":"پایان — محل خارج از هنرستان تأیید شد","description":"location_scope=outside_school؛ معرفینامه اختیاری (feature flag). کلاس‌بندی فلو جدا و مستقل است."},"end_location_approved_inside":{"id":"end_location_approved_inside","type":"task.end","name":"پایان — کارورزی داخل هنرستان تأیید شد","description":"location_scope=inside_school. کلاس‌بندی فلو جدا (internship.classification.v1) است و از این نود هدایت نمی‌شود."},"end_manager_assigned_approved":{"id":"end_manager_assigned_approved","type":"task.end","name":"پایان — محل توسط مدیر تعیین و تایید شد","description":"شامل مسیر تکی و مسیر ثبت گروهی داخل از لیست هنرجویان"}},"flowFileName":"internship.location.registration.v1.json"}$flow_spec$::jsonb,

  'seed:internship-location-specs',

  NOW(),

  NOW(),

  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

);



-- ── 4) Flow-monitor alias (getByKey(flow_key) in 04-mf-flow-monitor) ──

DELETE FROM form_specs WHERE key = 'internship.location.registration.v1'

  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)

SELECT

  gen_random_uuid(),

  'internship.location.registration.v1',

  1,

  'PUBLISHED',

  fs.name,

  COALESCE(fs.description, '') || ' (alias: flow-monitor reads form by flow_key)',

  fs.domain,

  fs.spec,

  'seed:internship-location-flow-monitor-alias',

  NOW(),

  NOW(),

  fs.workspace_id

FROM form_specs fs

WHERE fs.key = 'internship.location.registration.form.v1'

  AND fs.status = 'PUBLISHED'

  AND fs.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)

ORDER BY fs.version DESC

LIMIT 1;



COMMIT;



-- ── تأیید ─────────────────────────────────────────────────

-- SELECT key, version, status, name FROM flow_specs WHERE key = 'internship.location.registration.v1';

-- SELECT key, version, status FROM form_specs WHERE key LIKE 'internship.location.%' ORDER BY key;


-- ── alias: flow-monitor form alias ─────────────────────────────────────────
-- flow-monitor سرویس spec فرم را با flow_key می‌خواند (نه form key).
-- بدون این alias، مانیتور پیام «مشخصات فرم در دسترس نیست» نشان می‌دهد.
BEGIN;

DELETE FROM form_specs
WHERE key = 'internship.location.registration.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT
  gen_random_uuid(),
  'internship.location.registration.v1',
  1,
  'PUBLISHED',
  fs.name,
  COALESCE(fs.description, '') || ' (alias: flow-monitor reads form by flow_key)',
  fs.domain,
  fs.spec,
  'seed:internship-location-flow-monitor-alias',
  NOW(),
  NOW(),
  fs.workspace_id
FROM form_specs fs
WHERE fs.key = 'internship.location.registration.form.v1'
  AND fs.status = 'PUBLISHED'
  AND fs.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
ORDER BY fs.version DESC
LIMIT 1;

COMMIT;
