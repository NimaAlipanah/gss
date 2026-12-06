-- Seed KMS workflows into flow_orchestrator (status = PUBLISHED)
-- پیش‌نیاز: workspace «ministry-of-education» (مثل کارورزی)
-- اجرا: روی دیتابیس flow_orchestrator
BEGIN;

-- ── Domain (الگوی internship) ─────────────────────────────
INSERT INTO domains (id, name, description, basename, config, is_active, workspace_id, created_at, updated_at)
SELECT
  'kms',
  'مدیریت دانش',
  'ثبت، داوری، انتشار و چرخه عمر دانش سازمانی',
  'kms',
  $domain_cfg${
    "flowKey": "kms.knowledge.submit-review.v1",
    "flowVersion": 1,
    "roles": [
      { "key": "AUTHOR", "nameFa": "ثبت‌کننده" },
      { "key": "EXPERT", "nameFa": "خبره" },
      { "key": "KNOWLEDGE_MANAGER", "nameFa": "مدیر دانش" },
      { "key": "KMS_TEAM", "nameFa": "تیم مدیریت دانش" }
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

-- kms.knowledge.submit-review.v1
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.knowledge.submit-review.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = 'kms.knowledge.submit-review.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.knowledge.submit-review.v1', 1, 'PUBLISHED',
  $kms_seed_kms_knowledge_submit_review_v1_n$ثبت و داوری دانش (۱۷ حالته)$kms_seed_kms_knowledge_submit_review_v1_n$,
  $kms_seed_kms_knowledge_submit_review_v1_d$ثبت و داوری دانش (۱۷ حالته)$kms_seed_kms_knowledge_submit_review_v1_d$,
  'kms',
  $kms_seed_kms_knowledge_submit_review_v1_s${
  "key": "kms.knowledge.submit-review.v1",
  "name": "ثبت و داوری دانش (۱۷ حالته)",
  "description": "ثبت و داوری دانش (۱۷ حالته)",
  "domain": "kms",
  "version": 1,
  "initialNode": "start",
  "terminalNodes": [
    "end_ok"
  ],
  "nodes": {
    "start": {
      "id": "start",
      "type": "task.start",
      "name": "شروع",
      "next": "form_main"
    },
    "form_main": {
      "id": "form_main",
      "type": "task.form",
      "name": "ثبت و داوری دانش (۱۷ حالته)",
      "formKey": "kms.f01.submit.form.v1",
      "assignedRole": "apps.kms.roles.author@IR2O2",
      "decisions": [
        "SAVE_DRAFT",
        "SUBMIT"
      ],
      "next": "send_cb"
    },
    "send_cb": {
      "id": "send_cb",
      "type": "task.send",
      "name": "task.send callback",
      "config": {
        "method": "POST",
        "url": "/api/v1/kms/internal/flow/knowledge-submitted",
        "headers": {
          "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}"
        }
      },
      "next": "end_ok"
    },
    "end_ok": {
      "id": "end_ok",
      "type": "task.end",
      "name": "پایان"
    }
  }
}
$kms_seed_kms_knowledge_submit_review_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f01.submit.form.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f01.submit.form.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f01.submit.form.v1', 1, 'PUBLISHED',
  $kms_form_kms_f01_submit_form_v1_n$F01 — ثبت دانش$kms_form_kms_f01_submit_form_v1_n$,
  $kms_form_kms_f01_submit_form_v1_d$F01 — ثبت دانش$kms_form_kms_f01_submit_form_v1_d$,
  'kms',
  $kms_form_kms_f01_submit_form_v1_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"F01 — ثبت دانش","columns":2,"fields":[{"id":"title","type":"text","label":"عنوان","required":true},{"id":"summary","type":"textarea","label":"خلاصه"},{"id":"body","type":"textarea","label":"متن دانش","required":true},{"id":"type_id","type":"select","label":"نوع دانش","required":true},{"id":"branch_id","type":"select","label":"شاخه"},{"id":"is_group","type":"checkbox","label":"ثبت گروهی"}]}],"decisions":["SAVE_DRAFT","SUBMIT"]}$kms_form_kms_f01_submit_form_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);


-- kms.branch.review.v1
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.branch.review.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = 'kms.branch.review.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.branch.review.v1', 1, 'PUBLISHED',
  $kms_seed_kms_branch_review_v1_n$بررسی شاخه پیشنهادی F02$kms_seed_kms_branch_review_v1_n$,
  $kms_seed_kms_branch_review_v1_d$بررسی شاخه پیشنهادی F02$kms_seed_kms_branch_review_v1_d$,
  'kms',
  $kms_seed_kms_branch_review_v1_s${
  "key": "kms.branch.review.v1",
  "name": "بررسی شاخه پیشنهادی F02",
  "description": "بررسی شاخه پیشنهادی F02",
  "domain": "kms",
  "version": 1,
  "initialNode": "start",
  "terminalNodes": [
    "end_ok"
  ],
  "nodes": {
    "start": {
      "id": "start",
      "type": "task.start",
      "name": "شروع",
      "next": "form_main"
    },
    "form_main": {
      "id": "form_main",
      "type": "task.form",
      "name": "بررسی شاخه پیشنهادی F02",
      "formKey": "kms.f02.branch.form.v1",
      "assignedRole": "apps.kms.roles.kms_team_member@IR2O2",
      "decisions": [
        "APPROVE_BRANCH",
        "REJECT_BRANCH"
      ],
      "next": "send_cb"
    },
    "send_cb": {
      "id": "send_cb",
      "type": "task.send",
      "name": "task.send callback",
      "config": {
        "method": "POST",
        "url": "/api/v1/kms/internal/flow/branch-decided",
        "headers": {
          "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}"
        }
      },
      "next": "end_ok"
    },
    "end_ok": {
      "id": "end_ok",
      "type": "task.end",
      "name": "پایان"
    }
  }
}
$kms_seed_kms_branch_review_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f02.branch.form.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f02.branch.form.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f02.branch.form.v1', 1, 'PUBLISHED',
  $kms_form_kms_f02_branch_form_v1_n$F02 — بررسی شاخه پیشنهادی$kms_form_kms_f02_branch_form_v1_n$,
  $kms_form_kms_f02_branch_form_v1_d$F02 — بررسی شاخه پیشنهادی$kms_form_kms_f02_branch_form_v1_d$,
  'kms',
  $kms_form_kms_f02_branch_form_v1_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"F02 — بررسی شاخه پیشنهادی","columns":2,"fields":[{"id":"proposed_name","type":"text","label":"شاخه پیشنهادی","readOnly":true},{"id":"reason","type":"textarea","label":"توضیح"}]}],"decisions":["APPROVE_BRANCH","REJECT_BRANCH"]}$kms_form_kms_f02_branch_form_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);


-- kms.expert.review.v1
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.expert.review.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = 'kms.expert.review.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.expert.review.v1', 1, 'PUBLISHED',
  $kms_seed_kms_expert_review_v1_n$داوری خبره F03$kms_seed_kms_expert_review_v1_n$,
  $kms_seed_kms_expert_review_v1_d$داوری خبره F03$kms_seed_kms_expert_review_v1_d$,
  'kms',
  $kms_seed_kms_expert_review_v1_s${
  "key": "kms.expert.review.v1",
  "name": "داوری خبره F03",
  "description": "داوری خبره F03",
  "domain": "kms",
  "version": 1,
  "initialNode": "start",
  "terminalNodes": [
    "end_ok"
  ],
  "nodes": {
    "start": {
      "id": "start",
      "type": "task.start",
      "name": "شروع",
      "next": "form_main"
    },
    "form_main": {
      "id": "form_main",
      "type": "task.form",
      "name": "داوری خبره F03",
      "formKey": "kms.f03.review.form.v1",
      "assignedRole": "apps.kms.roles.expert@IR2O2",
      "decisions": [
        "APPROVE",
        "RETURN",
        "REJECT_FINAL",
        "PROPOSE_MERGE"
      ],
      "next": "send_cb"
    },
    "send_cb": {
      "id": "send_cb",
      "type": "task.send",
      "name": "task.send callback",
      "config": {
        "method": "POST",
        "url": "/api/v1/kms/internal/flow/review-decided",
        "headers": {
          "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}"
        }
      },
      "next": "end_ok"
    },
    "end_ok": {
      "id": "end_ok",
      "type": "task.end",
      "name": "پایان"
    }
  }
}
$kms_seed_kms_expert_review_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f03.review.form.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f03.review.form.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f03.review.form.v1', 1, 'PUBLISHED',
  $kms_form_kms_f03_review_form_v1_n$F03 — داوری دانش$kms_form_kms_f03_review_form_v1_n$,
  $kms_form_kms_f03_review_form_v1_d$F03 — داوری دانش$kms_form_kms_f03_review_form_v1_d$,
  'kms',
  $kms_form_kms_f03_review_form_v1_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"F03 — داوری دانش","columns":2,"fields":[{"id":"score","type":"number","label":"امتیاز","required":true},{"id":"reason","type":"textarea","label":"علت","required":true},{"id":"merge_target_id","type":"text","label":"دانش هدف ادغام"}]}],"decisions":["APPROVE","RETURN","REJECT_FINAL","PROPOSE_MERGE"]}$kms_form_kms_f03_review_form_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);


-- kms.content.moderation.v1
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.content.moderation.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = 'kms.content.moderation.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.content.moderation.v1', 1, 'PUBLISHED',
  $kms_seed_kms_content_moderation_v1_n$بررسی نظر و گزارش محتوای نامناسب$kms_seed_kms_content_moderation_v1_n$,
  $kms_seed_kms_content_moderation_v1_d$بررسی نظر و گزارش محتوای نامناسب$kms_seed_kms_content_moderation_v1_d$,
  'kms',
  $kms_seed_kms_content_moderation_v1_s${
  "key": "kms.content.moderation.v1",
  "name": "بررسی نظر و گزارش محتوای نامناسب",
  "description": "بررسی نظر و گزارش محتوای نامناسب",
  "domain": "kms",
  "version": 1,
  "initialNode": "start",
  "terminalNodes": [
    "end_ok"
  ],
  "nodes": {
    "start": {
      "id": "start",
      "type": "task.start",
      "name": "شروع",
      "next": "form_main"
    },
    "form_main": {
      "id": "form_main",
      "type": "task.form",
      "name": "بررسی نظر و گزارش محتوای نامناسب",
      "formKey": "kms.f04.engage.form.v1",
      "assignedRole": "apps.kms.roles.expert@IR2O2",
      "decisions": [
        "SUBMIT_COMMENT",
        "REPORT_CONTENT"
      ],
      "next": "send_cb"
    },
    "send_cb": {
      "id": "send_cb",
      "type": "task.send",
      "name": "task.send callback",
      "config": {
        "method": "POST",
        "url": "/api/v1/kms/internal/flow/content-report-decided",
        "headers": {
          "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}"
        }
      },
      "next": "end_ok"
    },
    "end_ok": {
      "id": "end_ok",
      "type": "task.end",
      "name": "پایان"
    }
  }
}
$kms_seed_kms_content_moderation_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f04.engage.form.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f04.engage.form.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f04.engage.form.v1', 1, 'PUBLISHED',
  $kms_form_kms_f04_engage_form_v1_n$F04 — مشاهده و امتیازدهی$kms_form_kms_f04_engage_form_v1_n$,
  $kms_form_kms_f04_engage_form_v1_d$F04 — مشاهده و امتیازدهی$kms_form_kms_f04_engage_form_v1_d$,
  'kms',
  $kms_form_kms_f04_engage_form_v1_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"F04 — مشاهده و امتیازدهی","columns":2,"fields":[{"id":"score","type":"number","label":"امتیاز"},{"id":"rating_reason_id","type":"select","label":"علت امتیاز (اختیاری)"},{"id":"comment_body","type":"textarea","label":"نظر"},{"id":"report_reason","type":"textarea","label":"گزارش محتوا"}]}],"decisions":["SUBMIT_RATING","SUBMIT_COMMENT","REPORT_CONTENT"]}$kms_form_kms_f04_engage_form_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);


-- kms.lifecycle.v1
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.lifecycle.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = 'kms.lifecycle.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.lifecycle.v1', 1, 'PUBLISHED',
  $kms_seed_kms_lifecycle_v1_n$چرخه عمر دانش F07$kms_seed_kms_lifecycle_v1_n$,
  $kms_seed_kms_lifecycle_v1_d$چرخه عمر دانش F07$kms_seed_kms_lifecycle_v1_d$,
  'kms',
  $kms_seed_kms_lifecycle_v1_s${
  "key": "kms.lifecycle.v1",
  "name": "چرخه عمر دانش F07",
  "description": "چرخه عمر دانش F07",
  "domain": "kms",
  "version": 1,
  "initialNode": "start",
  "terminalNodes": [
    "end_ok"
  ],
  "nodes": {
    "start": {
      "id": "start",
      "type": "task.start",
      "name": "شروع",
      "next": "form_main"
    },
    "form_main": {
      "id": "form_main",
      "type": "task.form",
      "name": "چرخه عمر دانش F07",
      "formKey": "kms.f07.lifecycle.form.v1",
      "assignedRole": "apps.kms.roles.knowledge_manager@IR2O2",
      "decisions": [
        "EXTEND",
        "ARCHIVE",
        "REPLACE"
      ],
      "next": "send_cb"
    },
    "send_cb": {
      "id": "send_cb",
      "type": "task.send",
      "name": "task.send callback",
      "config": {
        "method": "POST",
        "url": "/api/v1/kms/internal/flow/lifecycle-transition",
        "headers": {
          "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}"
        }
      },
      "next": "end_ok"
    },
    "end_ok": {
      "id": "end_ok",
      "type": "task.end",
      "name": "پایان"
    }
  }
}
$kms_seed_kms_lifecycle_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f07.lifecycle.form.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f07.lifecycle.form.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f07.lifecycle.form.v1', 1, 'PUBLISHED',
  $kms_form_kms_f07_lifecycle_form_v1_n$F07 — چرخه عمر و آرشیو$kms_form_kms_f07_lifecycle_form_v1_n$,
  $kms_form_kms_f07_lifecycle_form_v1_d$F07 — چرخه عمر و آرشیو$kms_form_kms_f07_lifecycle_form_v1_d$,
  'kms',
  $kms_form_kms_f07_lifecycle_form_v1_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"F07 — چرخه عمر و آرشیو","columns":2,"fields":[{"id":"new_expiry_date","type":"date","label":"تاریخ اعتبار جدید"},{"id":"replacement_knowledge_id","type":"text","label":"دانش جایگزین"},{"id":"reason","type":"textarea","label":"توضیح"}]}],"decisions":["EXTEND","ARCHIVE","REPLACE"]}$kms_form_kms_f07_lifecycle_form_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);


-- kms.training-docs.v1
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.training-docs.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = 'kms.training-docs.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.training-docs.v1', 1, 'PUBLISHED',
  $kms_seed_kms_training_docs_v1_n$اسناد آموزشی خبرگان F06$kms_seed_kms_training_docs_v1_n$,
  $kms_seed_kms_training_docs_v1_d$اسناد آموزشی خبرگان F06$kms_seed_kms_training_docs_v1_d$,
  'kms',
  $kms_seed_kms_training_docs_v1_s${
  "key": "kms.training-docs.v1",
  "name": "اسناد آموزشی خبرگان F06",
  "description": "اسناد آموزشی خبرگان F06",
  "domain": "kms",
  "version": 1,
  "initialNode": "start",
  "terminalNodes": [
    "end_ok"
  ],
  "nodes": {
    "start": {
      "id": "start",
      "type": "task.start",
      "name": "شروع",
      "next": "form_main"
    },
    "form_main": {
      "id": "form_main",
      "type": "task.form",
      "name": "اسناد آموزشی خبرگان F06",
      "formKey": "kms.f06.training.form.v1",
      "assignedRole": "apps.kms.roles.kms_team_manager@IR2O2",
      "decisions": [
        "ACTIVATE",
        "DEACTIVATE",
        "ARCHIVE",
        "SOFT_DELETE"
      ],
      "next": "send_cb"
    },
    "send_cb": {
      "id": "send_cb",
      "type": "task.send",
      "name": "task.send callback",
      "config": {
        "method": "POST",
        "url": "/api/v1/kms/internal/flow/training-doc-status",
        "headers": {
          "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}"
        }
      },
      "next": "end_ok"
    },
    "end_ok": {
      "id": "end_ok",
      "type": "task.end",
      "name": "پایان"
    }
  }
}
$kms_seed_kms_training_docs_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = 'kms.f06.training.form.v1' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = 'kms.f06.training.form.v1' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), 'kms.f06.training.form.v1', 1, 'PUBLISHED',
  $kms_form_kms_f06_training_form_v1_n$F06 — اسناد آموزشی خبرگان$kms_form_kms_f06_training_form_v1_n$,
  $kms_form_kms_f06_training_form_v1_d$F06 — اسناد آموزشی خبرگان$kms_form_kms_f06_training_form_v1_d$,
  'kms',
  $kms_form_kms_f06_training_form_v1_s${"settings":{"dir":"rtl"},"sections":[{"id":"main","title":"F06 — اسناد آموزشی خبرگان","columns":2,"fields":[{"id":"title","type":"text","label":"عنوان","required":true},{"id":"file_id","type":"text","label":"شناسه فایل","required":true},{"id":"area_id","type":"text","label":"حوزه"},{"id":"version","type":"text","label":"نسخه"}]}],"decisions":["ACTIVATE","DEACTIVATE","ARCHIVE","SOFT_DELETE"]}$kms_form_kms_f06_training_form_v1_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
