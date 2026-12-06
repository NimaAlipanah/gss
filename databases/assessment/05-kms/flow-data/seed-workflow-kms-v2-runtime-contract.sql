-- seed-workflow-kms-v2-runtime-contract.sql
-- Idempotent PUBLISH of KMS knowledge lifecycle v2 (WORKFLOW_RUNTIME_CONTRACT 1.0-APPROVED)
-- Target DB: flow_orchestrator (campaign: campaign_flow_orchestrator)
-- Prerequisite: workspace key = ministry-of-education
-- Apply (twice for idempotency proof):
--   docker exec -i <postgres> psql -U campaign_app -d campaign_flow_orchestrator -v ON_ERROR_STOP=1 < databases/assessment/05-kms/flow-data/seed-workflow-kms-v2-runtime-contract.sql
-- Does NOT edit seed-workflow-kms.sql in place.

BEGIN;

-- Domain: point primary flowKey to v2; seed expert N=5 in config
INSERT INTO domains (id, name, description, basename, config, is_active, workspace_id, created_at, updated_at)
SELECT
  'kms',
  'مدیریت دانش',
  'ثبت، داوری، انتشار و چرخه عمر دانش سازمانی (قرارداد Runtime v2)',
  'kms',
  $domain_cfg${"flowKey":"kms.knowledge.lifecycle.v2","flowVersion":2,"expertCountSeedN":5,"slaSeed":{"warn1Hours":24,"warn2Hours":48,"expireHours":72,"maxAutoReplace":3},"roles":[{"key":"AUTHOR","nameFa":"ثبت‌کننده"},{"key":"EXPERT","nameFa":"خبره"},{"key":"KNOWLEDGE_MANAGER","nameFa":"مدیر دانش"},{"key":"KMS_TEAM","nameFa":"تیم مدیریت دانش"}]}$domain_cfg$::jsonb,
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

-- Legacy linear keys stay PUBLISHED for callers; domain.primary = v2 (do not silently break v1).
-- Optional later: ARCHIVED after backend cutover.

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f01.submit.form.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f01.submit.form.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f01.submit.form.v2', 2, 'PUBLISHED',
  $kms_f01_submit_form_v2_n$F01 — ثبت دانش (v2)$kms_f01_submit_form_v2_n$,
  $kms_f01_submit_form_v2_d$ثبت/ارسال دانش؛ SUBMIT_STANDARD یا SUBMIT_PROPOSED$kms_f01_submit_form_v2_d$,
  'kms',
  $kms_f01_submit_form_v2_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"ثبت دانش","columns":2,"fields":[{"id":"title","type":"text","label":"عنوان","required":true},{"id":"summary","type":"textarea","label":"خلاصه"},{"id":"body","type":"textarea","label":"متن دانش","required":true},{"id":"type_id","type":"select","label":"نوع دانش","required":true},{"id":"branch_id","type":"select","label":"شاخه استاندارد"},{"id":"proposed_branch_name","type":"text","label":"نام شاخه پیشنهادی"},{"id":"is_group","type":"checkbox","label":"ثبت گروهی"}]}],"decisions":["SAVE_DRAFT","SUBMIT_STANDARD","SUBMIT_PROPOSED"]}$kms_f01_submit_form_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f02.branch.form.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f02.branch.form.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f02.branch.form.v2', 2, 'PUBLISHED',
  $kms_f02_branch_form_v2_n$F02 — بررسی شاخه پیشنهادی (v2)$kms_f02_branch_form_v2_n$,
  $kms_f02_branch_form_v2_d$تأیید یا رد شاخه پیشنهادی$kms_f02_branch_form_v2_d$,
  'kms',
  $kms_f02_branch_form_v2_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"بررسی شاخه","columns":2,"fields":[{"id":"proposed_name","type":"text","label":"شاخه پیشنهادی","readOnly":true},{"id":"reason","type":"textarea","label":"توضیح"}]}],"decisions":["APPROVE_BRANCH","REJECT_BRANCH"]}$kms_f02_branch_form_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f03.review.form.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f03.review.form.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f03.review.form.v2', 2, 'PUBLISHED',
  $kms_f03_review_form_v2_n$F03 — داوری دانش (v2)$kms_f03_review_form_v2_n$,
  $kms_f03_review_form_v2_d$رأی خبره روی تخصیص فعال$kms_f03_review_form_v2_d$,
  'kms',
  $kms_f03_review_form_v2_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"داوری","columns":2,"fields":[{"id":"score","type":"number","label":"امتیاز","required":true},{"id":"reason","type":"textarea","label":"علت","required":true},{"id":"merge_target_id","type":"text","label":"دانش هدف ادغام"},{"id":"assignment_id","type":"text","label":"شناسه تخصیص","readOnly":true}]}],"decisions":["APPROVE","RETURN","REJECT_FINAL","PROPOSE_MERGE"]}$kms_f03_review_form_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.author.correction.form.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.author.correction.form.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.author.correction.form.v2', 2, 'PUBLISHED',
  $kms_author_correction_form_v2_n$اصلاح پس از بازگردانی$kms_author_correction_form_v2_n$,
  $kms_author_correction_form_v2_d$RESUBMIT_CORRECTION توسط نویسنده$kms_author_correction_form_v2_d$,
  'kms',
  $kms_author_correction_form_v2_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"اصلاح دانش","columns":2,"fields":[{"id":"body","type":"textarea","label":"متن اصلاح‌شده","required":true},{"id":"correction_note","type":"textarea","label":"توضیح اصلاح"}]}],"decisions":["RESUBMIT_CORRECTION"]}$kms_author_correction_form_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f07.lifecycle.form.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f07.lifecycle.form.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f07.lifecycle.form.v2', 2, 'PUBLISHED',
  $kms_f07_lifecycle_form_v2_n$F07 — چرخه عمر (v2)$kms_f07_lifecycle_form_v2_n$,
  $kms_f07_lifecycle_form_v2_d$EXTEND / ARCHIVE / REPLACE$kms_f07_lifecycle_form_v2_d$,
  'kms',
  $kms_f07_lifecycle_form_v2_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"تصمیم چرخه عمر","columns":2,"fields":[{"id":"new_expiry_date","type":"date","label":"تاریخ اعتبار جدید"},{"id":"replacement_knowledge_id","type":"text","label":"دانش جایگزین"},{"id":"reason","type":"textarea","label":"توضیح"}]}],"decisions":["EXTEND","ARCHIVE","REPLACE"]}$kms_f07_lifecycle_form_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.km.expert-limit.form.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.km.expert-limit.form.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.km.expert-limit.form.v2', 2, 'PUBLISHED',
  $kms_km_expert_limit_form_v2_n$تعیین‌تکلیف مدیر پس از سقف جایگزینی / بن‌بست RE_REVIEW$kms_km_expert_limit_form_v2_n$,
  $kms_km_expert_limit_form_v2_d$MANUAL_ASSIGN_ONE یا HOLD — بدون تغییر وضعیت دامنه در HOLD$kms_km_expert_limit_form_v2_d$,
  'kms',
  $kms_km_expert_limit_form_v2_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"صف مدیر دانش","columns":2,"fields":[{"id":"ops_reason","type":"text","label":"علت عملیاتی","readOnly":true,"help":"EXPERT_REPLACEMENT_LIMIT_REACHED یا RE_REVIEW_STUCK"},{"id":"manual_expert_id","type":"text","label":"خبره دستی"},{"id":"note","type":"textarea","label":"یادداشت مدیر"}]}],"decisions":["MANUAL_ASSIGN_ONE","HOLD"]}$kms_km_expert_limit_form_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.merge.apply.form.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.merge.apply.form.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.merge.apply.form.v2', 2, 'PUBLISHED',
  $kms_merge_apply_form_v2_n$اعمال ادغام$kms_merge_apply_form_v2_n$,
  $kms_merge_apply_form_v2_d$PENDING_MERGE → MERGED$kms_merge_apply_form_v2_d$,
  'kms',
  $kms_merge_apply_form_v2_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"ادغام","columns":2,"fields":[{"id":"merge_target_id","type":"text","label":"دانش مقصد","required":true},{"id":"reason","type":"textarea","label":"توضیح"}]}],"decisions":["APPLY_MERGE"]}$kms_merge_apply_form_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.km.deadline.form.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.km.deadline.form.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.km.deadline.form.v2', 2, 'PUBLISHED',
  $kms_km_deadline_form_v2_n$تصمیم مدیر پس از انقضای مهلت اصلاح (تساوی/ناکافی)$kms_km_deadline_form_v2_n$,
  $kms_km_deadline_form_v2_d$gateway D10 — مسیر e.deadline_to_km$kms_km_deadline_form_v2_d$,
  'kms',
  $kms_km_deadline_form_v2_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"مهلت اصلاح منقضی","columns":2,"fields":[{"id":"note","type":"textarea","label":"یادداشت"}]}],"decisions":["FORCE_RE_REVIEW","FORCE_AUTO_REJECT"]}$kms_km_deadline_form_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- kms.knowledge.lifecycle.v2 v2
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.knowledge.lifecycle.v2' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = 'kms.knowledge.lifecycle.v2' AND version = 2
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.knowledge.lifecycle.v2', 2, 'PUBLISHED',
  $kms_knowledge_lifecycle_v2_n$چرخه عمر دانش — ۱۷ وضعیت (قرارداد Runtime v2)$kms_knowledge_lifecycle_v2_n$,
  $kms_knowledge_lifecycle_v2_d$گراف کامل PRD §۳.۳ / WORKFLOW_RUNTIME_CONTRACT §۴؛ N-parallel خبره زیر st.under_review؛ بدون وضعیت BURNED؛ seed N=5.$kms_knowledge_lifecycle_v2_d$,
  'kms',
  $kms_knowledge_lifecycle_v2_s${"key":"kms.knowledge.lifecycle.v2","name":"چرخه عمر دانش — ۱۷ وضعیت (قرارداد Runtime v2)","description":"گراف کامل PRD §۳.۳ / WORKFLOW_RUNTIME_CONTRACT §۴؛ N-parallel خبره زیر st.under_review؛ بدون وضعیت BURNED؛ seed N=5.","domain":"kms","version":2,"initialNode":"start","terminalNodes":["st.rejected","st.merged","st.archived","st.blocked","st.auto_rejected","st.auto_blocked_reports"],"meta":{"contract":"docs/ai-delivery/kms/WORKFLOW_RUNTIME_CONTRACT.md","contractVersion":"1.0-APPROVED","supersedes":["kms.knowledge.submit-review.v1","kms.expert.review.v1","kms.branch.review.v1","kms.lifecycle.v1"],"workspaceKey":"ministry-of-education","businessKey":"knowledge_id","noDomainStatus":["BURNED"],"opsReasons":["EXPERT_REPLACEMENT_LIMIT_REACHED","RE_REVIEW_STUCK"],"expertSla":{"statuses":["UNDER_REVIEW","RE_REVIEW"],"seedDefaults":{"warn1Hours":24,"warn2Hours":48,"expireHours":72,"maxAutoReplace":3,"expertCountN":5},"events":["SLA_WARN_1","SLA_WARN_2","SLA_EXPIRE"],"jobDoesNotMutateKnowledgeStatus":true},"parallelReview":{"nodeId":"st.under_review","seedN":5,"countFrom":"round_snapshot.expert_count","publishRequiresAllApprovePlusMedian":true,"rejectOrReturnCancelsSiblingTimers":true,"reReviewNoAutoReplace":true},"statusNodeMap":{"DRAFT":"st.draft","PENDING_BRANCH":"st.pending_branch","UNDER_REVIEW":"st.under_review","RETURNED":"st.returned","RE_REVIEW":"st.re_review","REJECTED":"st.rejected","PENDING_MERGE":"st.pending_merge","MERGED":"st.merged","PUBLISHED":"st.published","EXPIRING":"st.expiring","REVIEWING":"st.reviewing","ARCHIVED":"st.archived","BLOCKED":"st.blocked","RETURN_DEADLINE_EXPIRED":"st.return_deadline_expired","AUTO_REJECTED":"st.auto_rejected","AUTO_BLOCKED_REPORTS":"st.auto_blocked_reports","COMMERCIAL_PENDING":"st.commercial_pending"}},"nodes":{"start":{"id":"start","type":"task.start","name":"شروع","next":"st.draft"},"st.draft":{"id":"st.draft","type":"task.form","name":"پیش‌نویس","config":{"formKey":"kms.f01.submit.form.v2","assignedRole":"apps.kms.roles.author@IR2O2","restStatus":"DRAFT","decisions":["SAVE_DRAFT","SUBMIT_STANDARD","SUBMIT_PROPOSED"]},"branches":[{"decision":"SAVE_DRAFT","target":"cb_draft_saved"},{"decision":"SUBMIT_STANDARD","target":"cb_submit_standard"},{"decision":"SUBMIT_PROPOSED","target":"cb_submit_proposed"}]},"cb_draft_saved":{"id":"cb_draft_saved","type":"task.send","name":"آینه DRAFT","config":{"method":"POST","url":"/api/v1/kms/internal/flow/knowledge-submitted","endpoint":"/api/v1/kms/internal/flow/knowledge-submitted","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.draft"},"cb_submit_proposed":{"id":"cb_submit_proposed","type":"task.send","name":"e.submit_proposed_branch","config":{"method":"POST","url":"/api/v1/kms/internal/flow/knowledge-submitted","endpoint":"/api/v1/kms/internal/flow/knowledge-submitted","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.pending_branch"},"cb_submit_standard":{"id":"cb_submit_standard","type":"task.send","name":"e.submit_standard","config":{"method":"POST","url":"/api/v1/kms/internal/flow/knowledge-submitted","endpoint":"/api/v1/kms/internal/flow/knowledge-submitted","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"enter_under_review"},"st.pending_branch":{"id":"st.pending_branch","type":"task.form","name":"بررسی شاخه پیشنهادی","config":{"formKey":"kms.f02.branch.form.v2","assignedRole":"apps.kms.roles.kms_team_member@IR2O2","restStatus":"PENDING_BRANCH","decisions":["APPROVE_BRANCH","REJECT_BRANCH"]},"branches":[{"decision":"APPROVE_BRANCH","target":"cb_branch_approve"},{"decision":"REJECT_BRANCH","target":"cb_branch_reject"}]},"cb_branch_approve":{"id":"cb_branch_approve","type":"task.send","name":"e.branch_approve","config":{"method":"POST","url":"/api/v1/kms/internal/flow/branch-decided","endpoint":"/api/v1/kms/internal/flow/branch-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"enter_under_review"},"cb_branch_reject":{"id":"cb_branch_reject","type":"task.send","name":"e.branch_reject_continue","config":{"method":"POST","url":"/api/v1/kms/internal/flow/branch-decided","endpoint":"/api/v1/kms/internal/flow/branch-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"enter_under_review"},"enter_under_review":{"id":"enter_under_review","type":"task.send","name":"ورود دور داوری — snapshot Settings + spawn N","config":{"method":"POST","url":"/api/v1/kms/internal/flow/round-entered","endpoint":"/api/v1/kms/internal/flow/round-entered","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.under_review"},"st.under_review":{"id":"st.under_review","type":"task.parallel","name":"داوری موازی خبرگان","description":"§4.4: N seat از round_snapshot.expert_count (seed=5). هر seat فرم F03 + تایمر WARN1/WARN2/EXPIRE per assignment.","config":{"restStatus":"UNDER_REVIEW","multiInstance":{"countFromContext":"round_snapshot.expert_count","seedDefault":5,"collection":"assignments","childNode":"st.under_review.seat"},"onAny":{"REJECT_FINAL":"cb_reject_final","RETURN":"cb_return","PROPOSE_MERGE":"cb_propose_merge","SLA_EXPIRE":"route_sla_expire"},"onAllApprove":"compute_publish_gate"},"next":"st.under_review.seat"},"st.under_review.seat":{"id":"st.under_review.seat","type":"task.form","name":"تخصیص خبره (seat)","config":{"formKey":"kms.f03.review.form.v2","assignedRole":"apps.kms.roles.expert@IR2O2","restStatus":"UNDER_REVIEW","decisions":["APPROVE","RETURN","REJECT_FINAL","PROPOSE_MERGE"],"slaFromSnapshot":true,"slaEvents":["SLA_WARN_1","SLA_WARN_2","SLA_EXPIRE"],"timerScope":"assignment"},"branches":[{"decision":"APPROVE","target":"cb_seat_approve"},{"decision":"RETURN","target":"cb_return"},{"decision":"REJECT_FINAL","target":"cb_reject_final"},{"decision":"PROPOSE_MERGE","target":"cb_propose_merge"},{"decision":"SLA_EXPIRE","target":"route_sla_expire"}]},"cb_seat_approve":{"id":"cb_seat_approve","type":"task.send","name":"رأی APPROVE seat","config":{"method":"POST","url":"/api/v1/kms/internal/flow/review-decided","endpoint":"/api/v1/kms/internal/flow/review-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"compute_publish_gate"},"compute_publish_gate":{"id":"compute_publish_gate","type":"task.compute","name":"همه N تأیید + میانه؟","config":{"computeType":"aggregate_parallel","requireAll":"APPROVE","medianScore":true},"next":"route_after_approve"},"route_after_approve":{"id":"route_after_approve","type":"task.router","name":"e.publish_all_approved؟","config":{"conditions":[{"condition":"allSeatsApproved == true","next":"cb_publish"}],"default":"st.under_review"}},"cb_publish":{"id":"cb_publish","type":"task.send","name":"e.publish_all_approved","config":{"method":"POST","url":"/api/v1/kms/internal/flow/publish-applied","endpoint":"/api/v1/kms/internal/flow/publish-applied","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.published"},"cb_reject_final":{"id":"cb_reject_final","type":"task.send","name":"e.reject_final — cancel siblings","config":{"method":"POST","url":"/api/v1/kms/internal/flow/review-decided","endpoint":"/api/v1/kms/internal/flow/review-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.rejected"},"cb_return":{"id":"cb_return","type":"task.send","name":"e.return — cancel siblings","config":{"method":"POST","url":"/api/v1/kms/internal/flow/review-decided","endpoint":"/api/v1/kms/internal/flow/review-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.returned"},"cb_propose_merge":{"id":"cb_propose_merge","type":"task.send","name":"e.propose_merge — cancel siblings","config":{"method":"POST","url":"/api/v1/kms/internal/flow/review-decided","endpoint":"/api/v1/kms/internal/flow/review-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.pending_merge"},"route_sla_expire":{"id":"route_sla_expire","type":"task.router","name":"e.replace_expert یا سقف","config":{"conditions":[{"condition":"replacement_count < round_snapshot.max_auto_replace","next":"cb_replace_expert"},{"condition":"replacement_count >= round_snapshot.max_auto_replace","next":"cb_expert_limit"}],"default":"cb_expert_limit"}},"cb_replace_expert":{"id":"cb_replace_expert","type":"task.send","name":"e.replace_expert — جایگزین هم‌سطح","config":{"method":"POST","url":"/api/v1/kms/internal/flow/expert-replaced","endpoint":"/api/v1/kms/internal/flow/expert-replaced","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.under_review"},"cb_expert_limit":{"id":"cb_expert_limit","type":"task.send","name":"EXPERT_REPLACEMENT_LIMIT_REACHED → صف KM","config":{"method":"POST","url":"/api/v1/kms/internal/flow/km-queue-opened","endpoint":"/api/v1/kms/internal/flow/km-queue-opened","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.km_expert_limit_queue"},"st.km_expert_limit_queue":{"id":"st.km_expert_limit_queue","type":"task.form","name":"صف مدیر — سقف جایگزینی (وضعیت دامنه UNDER_REVIEW)","config":{"formKey":"kms.km.expert-limit.form.v2","assignedRole":"apps.kms.roles.knowledge_manager@IR2O2","restStatus":"UNDER_REVIEW","opsReason":"EXPERT_REPLACEMENT_LIMIT_REACHED","decisions":["MANUAL_ASSIGN_ONE","HOLD"]},"branches":[{"decision":"MANUAL_ASSIGN_ONE","target":"cb_km_manual_assign_ur"},{"decision":"HOLD","target":"cb_km_hold_ur"}]},"cb_km_manual_assign_ur":{"id":"cb_km_manual_assign_ur","type":"task.send","name":"MANUAL_ASSIGN_ONE خارج شمارنده خودکار","config":{"method":"POST","url":"/api/v1/kms/internal/flow/km-expert-limit-decided","endpoint":"/api/v1/kms/internal/flow/km-expert-limit-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.under_review"},"cb_km_hold_ur":{"id":"cb_km_hold_ur","type":"task.send","name":"HOLD — بدون تغییر وضعیت دامنه","config":{"method":"POST","url":"/api/v1/kms/internal/flow/km-expert-limit-decided","endpoint":"/api/v1/kms/internal/flow/km-expert-limit-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.km_expert_limit_queue"},"st.returned":{"id":"st.returned","type":"task.form","name":"بازگشت برای اصلاح","config":{"formKey":"kms.author.correction.form.v2","assignedRole":"apps.kms.roles.author@IR2O2","restStatus":"RETURNED","decisions":["RESUBMIT_CORRECTION","CORRECTION_EXPIRED"]},"branches":[{"decision":"RESUBMIT_CORRECTION","target":"cb_resubmit"},{"decision":"CORRECTION_EXPIRED","target":"cb_correction_expired"}]},"cb_resubmit":{"id":"cb_resubmit","type":"task.send","name":"e.resubmit","config":{"method":"POST","url":"/api/v1/kms/internal/flow/knowledge-submitted","endpoint":"/api/v1/kms/internal/flow/knowledge-submitted","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"enter_re_review"},"cb_correction_expired":{"id":"cb_correction_expired","type":"task.send","name":"e.correction_expired","config":{"method":"POST","url":"/api/v1/kms/internal/flow/correction-deadline","endpoint":"/api/v1/kms/internal/flow/correction-deadline","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.return_deadline_expired"},"enter_re_review":{"id":"enter_re_review","type":"task.send","name":"شروع RE_REVIEW — فقط returner؛ snapshot SLA؛ بدون auto-replace","config":{"method":"POST","url":"/api/v1/kms/internal/flow/round-entered","endpoint":"/api/v1/kms/internal/flow/round-entered","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.re_review"},"st.re_review":{"id":"st.re_review","type":"task.form","name":"بازدوری خبره بازگرداننده","config":{"formKey":"kms.f03.review.form.v2","assignedRole":"apps.kms.roles.expert@IR2O2","restStatus":"RE_REVIEW","assigneeFrom":"returner_expert_id","autoReplace":false,"decisions":["APPROVE","REJECT_FINAL","SLA_EXPIRE"]},"branches":[{"decision":"APPROVE","target":"cb_rereview_approve"},{"decision":"REJECT_FINAL","target":"cb_rereview_reject"},{"decision":"SLA_EXPIRE","target":"cb_rereview_stuck"}]},"cb_rereview_approve":{"id":"cb_rereview_approve","type":"task.send","name":"e.rereview_to_under","config":{"method":"POST","url":"/api/v1/kms/internal/flow/review-decided","endpoint":"/api/v1/kms/internal/flow/review-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"enter_under_review"},"cb_rereview_reject":{"id":"cb_rereview_reject","type":"task.send","name":"e.rereview_reject","config":{"method":"POST","url":"/api/v1/kms/internal/flow/review-decided","endpoint":"/api/v1/kms/internal/flow/review-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.rejected"},"cb_rereview_stuck":{"id":"cb_rereview_stuck","type":"task.send","name":"RE_REVIEW stuck → KM MANUAL_ASSIGN_ONE","config":{"method":"POST","url":"/api/v1/kms/internal/flow/km-queue-opened","endpoint":"/api/v1/kms/internal/flow/km-queue-opened","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.km_rereview_queue"},"st.km_rereview_queue":{"id":"st.km_rereview_queue","type":"task.form","name":"صف مدیر — بن‌بست RE_REVIEW","config":{"formKey":"kms.km.expert-limit.form.v2","assignedRole":"apps.kms.roles.knowledge_manager@IR2O2","restStatus":"RE_REVIEW","opsReason":"RE_REVIEW_STUCK","decisions":["MANUAL_ASSIGN_ONE","HOLD"]},"branches":[{"decision":"MANUAL_ASSIGN_ONE","target":"cb_km_manual_assign_rr"},{"decision":"HOLD","target":"cb_km_hold_rr"}]},"cb_km_manual_assign_rr":{"id":"cb_km_manual_assign_rr","type":"task.send","name":"MANUAL_ASSIGN_ONE روی RE_REVIEW","config":{"method":"POST","url":"/api/v1/kms/internal/flow/km-expert-limit-decided","endpoint":"/api/v1/kms/internal/flow/km-expert-limit-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.re_review"},"cb_km_hold_rr":{"id":"cb_km_hold_rr","type":"task.send","name":"HOLD اختیاری روی RE_REVIEW","config":{"method":"POST","url":"/api/v1/kms/internal/flow/km-expert-limit-decided","endpoint":"/api/v1/kms/internal/flow/km-expert-limit-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.km_rereview_queue"},"st.rejected":{"id":"st.rejected","type":"task.end","name":"رد نهایی","config":{"restStatus":"REJECTED"}},"st.pending_merge":{"id":"st.pending_merge","type":"task.form","name":"در انتظار ادغام","config":{"formKey":"kms.merge.apply.form.v2","assignedRole":"apps.kms.roles.knowledge_manager@IR2O2","restStatus":"PENDING_MERGE","decisions":["APPLY_MERGE"],"note":"SLA خبره اعمال نمی‌شود"},"branches":[{"decision":"APPLY_MERGE","target":"cb_merge_apply"}]},"cb_merge_apply":{"id":"cb_merge_apply","type":"task.send","name":"e.merge_apply","config":{"method":"POST","url":"/api/v1/kms/internal/flow/merge-applied","endpoint":"/api/v1/kms/internal/flow/merge-applied","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.merged"},"st.merged":{"id":"st.merged","type":"task.end","name":"ادغام‌شده","config":{"restStatus":"MERGED"}},"st.published":{"id":"st.published","type":"task.form","name":"منتشرشده","config":{"assignedRole":"apps.kms.roles.knowledge_manager@IR2O2","restStatus":"PUBLISHED","decisions":["LIFECYCLE_EXPIRING","REPORT_BLOCK","AUTO_BLOCK_REPORTS","ENTER_COMMERCIAL"]},"branches":[{"decision":"LIFECYCLE_EXPIRING","target":"cb_lifecycle_expiring"},{"decision":"REPORT_BLOCK","target":"cb_report_block"},{"decision":"AUTO_BLOCK_REPORTS","target":"cb_auto_block"},{"decision":"ENTER_COMMERCIAL","target":"route_commercial"}]},"cb_lifecycle_expiring":{"id":"cb_lifecycle_expiring","type":"task.send","name":"e.lifecycle_expiring","config":{"method":"POST","url":"/api/v1/kms/internal/flow/lifecycle-transition","endpoint":"/api/v1/kms/internal/flow/lifecycle-transition","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.expiring"},"cb_report_block":{"id":"cb_report_block","type":"task.send","name":"e.report_block","config":{"method":"POST","url":"/api/v1/kms/internal/flow/content-report-decided","endpoint":"/api/v1/kms/internal/flow/content-report-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.blocked"},"cb_auto_block":{"id":"cb_auto_block","type":"task.send","name":"e.auto_block_reports","config":{"method":"POST","url":"/api/v1/kms/internal/flow/content-report-decided","endpoint":"/api/v1/kms/internal/flow/content-report-decided","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.auto_blocked_reports"},"route_commercial":{"id":"route_commercial","type":"task.router","name":"flag kms.commercial.enabled","config":{"conditions":[{"condition":"feature.kms.commercial.enabled == true","next":"st.commercial_pending"}],"default":"st.published"}},"st.expiring":{"id":"st.expiring","type":"task.form","name":"در حال انقضا","config":{"assignedRole":"apps.kms.roles.knowledge_manager@IR2O2","restStatus":"EXPIRING","decisions":["START_REVIEWING"]},"branches":[{"decision":"START_REVIEWING","target":"cb_lifecycle_reviewing"}]},"cb_lifecycle_reviewing":{"id":"cb_lifecycle_reviewing","type":"task.send","name":"e.lifecycle_reviewing","config":{"method":"POST","url":"/api/v1/kms/internal/flow/lifecycle-transition","endpoint":"/api/v1/kms/internal/flow/lifecycle-transition","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.reviewing"},"st.reviewing":{"id":"st.reviewing","type":"task.form","name":"بازبینی چرخه عمر F07","config":{"formKey":"kms.f07.lifecycle.form.v2","assignedRole":"apps.kms.roles.knowledge_manager@IR2O2","restStatus":"REVIEWING","decisions":["EXTEND","ARCHIVE","REPLACE"]},"branches":[{"decision":"EXTEND","target":"cb_lifecycle_extend"},{"decision":"ARCHIVE","target":"cb_lifecycle_archive"},{"decision":"REPLACE","target":"cb_lifecycle_replace"}]},"cb_lifecycle_extend":{"id":"cb_lifecycle_extend","type":"task.send","name":"e.lifecycle_extend","config":{"method":"POST","url":"/api/v1/kms/internal/flow/lifecycle-transition","endpoint":"/api/v1/kms/internal/flow/lifecycle-transition","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.published"},"cb_lifecycle_archive":{"id":"cb_lifecycle_archive","type":"task.send","name":"e.lifecycle_archive","config":{"method":"POST","url":"/api/v1/kms/internal/flow/lifecycle-transition","endpoint":"/api/v1/kms/internal/flow/lifecycle-transition","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.archived"},"cb_lifecycle_replace":{"id":"cb_lifecycle_replace","type":"task.send","name":"e.lifecycle_replace — آرشیو + پیوند جایگزین","config":{"method":"POST","url":"/api/v1/kms/internal/flow/lifecycle-transition","endpoint":"/api/v1/kms/internal/flow/lifecycle-transition","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.archived"},"st.archived":{"id":"st.archived","type":"task.end","name":"آرشیو","config":{"restStatus":"ARCHIVED"}},"st.blocked":{"id":"st.blocked","type":"task.end","name":"مسدود","config":{"restStatus":"BLOCKED"}},"st.return_deadline_expired":{"id":"st.return_deadline_expired","type":"task.router","name":"gateway مهلت اصلاح","description":"اکثریت → RE_REVIEW؛ نبود اکثریت → AUTO_REJECTED؛ تساوی/ناکافی → KM","config":{"restStatus":"RETURN_DEADLINE_EXPIRED","conditions":[{"condition":"majority_approved == true","next":"cb_majority_rereview"},{"condition":"majority_approved == false","next":"cb_majority_auto_reject"}],"default":"st.km_deadline_queue"}},"cb_majority_rereview":{"id":"cb_majority_rereview","type":"task.send","name":"e.majority_rereview","config":{"method":"POST","url":"/api/v1/kms/internal/flow/majority-resolved","endpoint":"/api/v1/kms/internal/flow/majority-resolved","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"enter_re_review"},"cb_majority_auto_reject":{"id":"cb_majority_auto_reject","type":"task.send","name":"e.majority_auto_reject","config":{"method":"POST","url":"/api/v1/kms/internal/flow/majority-resolved","endpoint":"/api/v1/kms/internal/flow/majority-resolved","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.auto_rejected"},"st.km_deadline_queue":{"id":"st.km_deadline_queue","type":"task.form","name":"e.deadline_to_km","config":{"formKey":"kms.km.deadline.form.v2","assignedRole":"apps.kms.roles.knowledge_manager@IR2O2","restStatus":"RETURN_DEADLINE_EXPIRED","decisions":["FORCE_RE_REVIEW","FORCE_AUTO_REJECT"]},"branches":[{"decision":"FORCE_RE_REVIEW","target":"cb_majority_rereview"},{"decision":"FORCE_AUTO_REJECT","target":"cb_majority_auto_reject"}]},"st.auto_rejected":{"id":"st.auto_rejected","type":"task.end","name":"رد خودکار","config":{"restStatus":"AUTO_REJECTED"}},"st.auto_blocked_reports":{"id":"st.auto_blocked_reports","type":"task.end","name":"مسدود خودکار گزارش‌ها","config":{"restStatus":"AUTO_BLOCKED_REPORTS"}},"st.commercial_pending":{"id":"st.commercial_pending","type":"task.form","name":"در انتظار تجاری (فاز۱ خاموش)","config":{"assignedRole":"apps.kms.roles.knowledge_manager@IR2O2","restStatus":"COMMERCIAL_PENDING","featureFlag":"kms.commercial.enabled","decisions":["COMMERCIAL_DONE"]},"branches":[{"decision":"COMMERCIAL_DONE","target":"st.published"}]},"sla_event_ingress":{"id":"sla_event_ingress","type":"task.send","name":"Job SLA_WARN_1/2 / SLA_EXPIRE → Runtime","config":{"method":"POST","url":"/api/v1/kms/internal/flow/sla-event","endpoint":"/api/v1/kms/internal/flow/sla-event","headers":{"x-internal-secret":"${FLOW_RUNTIME_INTERNAL_SECRET}"},"continueOnError":false},"next":"st.under_review"}}}$kms_knowledge_lifecycle_v2_s$::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
