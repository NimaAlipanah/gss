#!/usr/bin/env node
/**
 * One-shot: KMS WORKFLOW_RUNTIME_CONTRACT §8 steps 1–2 artifacts.
 * Run: node docs/ai-delivery/kms/_gen_workflow_v2.mjs
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");
const SPEC = path.join(ROOT, "specs/medu-apps/education/kms");
const FLOW_DATA = path.join(ROOT, "databases/assessment/05-kms/flow-data");
const WF_DOC = path.join(ROOT, "docs/ai-delivery/kms/workflows");

const mk = (p) => mkdirSync(p, { recursive: true });
const w = (abs, content) => {
  mk(path.dirname(abs));
  const body = content.endsWith("\n") ? content : content + "\n";
  writeFileSync(abs, body, "utf8");
  console.log("wrote", path.relative(ROOT, abs).replace(/\\/g, "/"));
};

const ROLE = {
  author: "apps.kms.roles.author@IR2O2",
  expert: "apps.kms.roles.expert@IR2O2",
  km: "apps.kms.roles.knowledge_manager@IR2O2",
  team: "apps.kms.roles.kms_team_member@IR2O2",
};

const secretHdr = { "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}" };
const send = (id, name, url, next) => ({
  id,
  type: "task.send",
  name,
  config: {
    method: "POST",
    url,
    endpoint: url,
    headers: secretHdr,
    continueOnError: false,
  },
  next,
});

const FLOW_KEY = "kms.knowledge.lifecycle.v2";

const forms = {
  "kms.f01.submit.form.v2": {
    key: "kms.f01.submit.form.v2",
    name: "F01 — ثبت دانش (v2)",
    description: "ثبت/ارسال دانش؛ SUBMIT_STANDARD یا SUBMIT_PROPOSED",
    domain: "kms",
    version: 2,
    spec: {
      settings: { dir: "rtl" },
      sections: [
        {
          id: "main",
          title: "ثبت دانش",
          columns: 2,
          fields: [
            { id: "title", type: "text", label: "عنوان", required: true },
            { id: "summary", type: "textarea", label: "خلاصه" },
            { id: "body", type: "textarea", label: "متن دانش", required: true },
            { id: "type_id", type: "select", label: "نوع دانش", required: true },
            { id: "branch_id", type: "select", label: "شاخه استاندارد" },
            { id: "proposed_branch_name", type: "text", label: "نام شاخه پیشنهادی" },
            { id: "is_group", type: "checkbox", label: "ثبت گروهی" },
          ],
        },
      ],
      decisions: ["SAVE_DRAFT", "SUBMIT_STANDARD", "SUBMIT_PROPOSED"],
    },
  },
  "kms.f02.branch.form.v2": {
    key: "kms.f02.branch.form.v2",
    name: "F02 — بررسی شاخه پیشنهادی (v2)",
    description: "تأیید یا رد شاخه پیشنهادی",
    domain: "kms",
    version: 2,
    spec: {
      settings: { dir: "rtl" },
      sections: [
        {
          id: "main",
          title: "بررسی شاخه",
          columns: 2,
          fields: [
            { id: "proposed_name", type: "text", label: "شاخه پیشنهادی", readOnly: true },
            { id: "reason", type: "textarea", label: "توضیح" },
          ],
        },
      ],
      decisions: ["APPROVE_BRANCH", "REJECT_BRANCH"],
    },
  },
  "kms.f03.review.form.v2": {
    key: "kms.f03.review.form.v2",
    name: "F03 — داوری دانش (v2)",
    description: "رأی خبره روی تخصیص فعال",
    domain: "kms",
    version: 2,
    spec: {
      settings: { dir: "rtl" },
      sections: [
        {
          id: "main",
          title: "داوری",
          columns: 2,
          fields: [
            { id: "score", type: "number", label: "امتیاز", required: true },
            { id: "reason", type: "textarea", label: "علت", required: true },
            { id: "merge_target_id", type: "text", label: "دانش هدف ادغام" },
            { id: "assignment_id", type: "text", label: "شناسه تخصیص", readOnly: true },
          ],
        },
      ],
      decisions: ["APPROVE", "RETURN", "REJECT_FINAL", "PROPOSE_MERGE"],
    },
  },
  "kms.author.correction.form.v2": {
    key: "kms.author.correction.form.v2",
    name: "اصلاح پس از بازگردانی",
    description: "RESUBMIT_CORRECTION توسط نویسنده",
    domain: "kms",
    version: 2,
    spec: {
      settings: { dir: "rtl" },
      sections: [
        {
          id: "main",
          title: "اصلاح دانش",
          columns: 2,
          fields: [
            { id: "body", type: "textarea", label: "متن اصلاح‌شده", required: true },
            { id: "correction_note", type: "textarea", label: "توضیح اصلاح" },
          ],
        },
      ],
      decisions: ["RESUBMIT_CORRECTION"],
    },
  },
  "kms.f07.lifecycle.form.v2": {
    key: "kms.f07.lifecycle.form.v2",
    name: "F07 — چرخه عمر (v2)",
    description: "EXTEND / ARCHIVE / REPLACE",
    domain: "kms",
    version: 2,
    spec: {
      settings: { dir: "rtl" },
      sections: [
        {
          id: "main",
          title: "تصمیم چرخه عمر",
          columns: 2,
          fields: [
            { id: "new_expiry_date", type: "date", label: "تاریخ اعتبار جدید" },
            { id: "replacement_knowledge_id", type: "text", label: "دانش جایگزین" },
            { id: "reason", type: "textarea", label: "توضیح" },
          ],
        },
      ],
      decisions: ["EXTEND", "ARCHIVE", "REPLACE"],
    },
  },
  "kms.km.expert-limit.form.v2": {
    key: "kms.km.expert-limit.form.v2",
    name: "تعیین‌تکلیف مدیر پس از سقف جایگزینی / بن‌بست RE_REVIEW",
    description: "MANUAL_ASSIGN_ONE یا HOLD — بدون تغییر وضعیت دامنه در HOLD",
    domain: "kms",
    version: 2,
    spec: {
      settings: { dir: "rtl" },
      sections: [
        {
          id: "main",
          title: "صف مدیر دانش",
          columns: 2,
          fields: [
            {
              id: "ops_reason",
              type: "text",
              label: "علت عملیاتی",
              readOnly: true,
              help: "EXPERT_REPLACEMENT_LIMIT_REACHED یا RE_REVIEW_STUCK",
            },
            { id: "manual_expert_id", type: "text", label: "خبره دستی" },
            { id: "note", type: "textarea", label: "یادداشت مدیر" },
          ],
        },
      ],
      decisions: ["MANUAL_ASSIGN_ONE", "HOLD"],
    },
  },
  "kms.merge.apply.form.v2": {
    key: "kms.merge.apply.form.v2",
    name: "اعمال ادغام",
    description: "PENDING_MERGE → MERGED",
    domain: "kms",
    version: 2,
    spec: {
      settings: { dir: "rtl" },
      sections: [
        {
          id: "main",
          title: "ادغام",
          columns: 2,
          fields: [
            { id: "merge_target_id", type: "text", label: "دانش مقصد", required: true },
            { id: "reason", type: "textarea", label: "توضیح" },
          ],
        },
      ],
      decisions: ["APPLY_MERGE"],
    },
  },
  "kms.km.deadline.form.v2": {
    key: "kms.km.deadline.form.v2",
    name: "تصمیم مدیر پس از انقضای مهلت اصلاح (تساوی/ناکافی)",
    description: "gateway D10 — مسیر e.deadline_to_km",
    domain: "kms",
    version: 2,
    spec: {
      settings: { dir: "rtl" },
      sections: [
        {
          id: "main",
          title: "مهلت اصلاح منقضی",
          columns: 2,
          fields: [
            { id: "note", type: "textarea", label: "یادداشت" },
          ],
        },
      ],
      decisions: ["FORCE_RE_REVIEW", "FORCE_AUTO_REJECT"],
    },
  },
};

const flow = {
  key: FLOW_KEY,
  name: "چرخه عمر دانش — ۱۷ وضعیت (قرارداد Runtime v2)",
  description:
    "گراف کامل PRD §۳.۳ / WORKFLOW_RUNTIME_CONTRACT §۴؛ N-parallel خبره زیر st.under_review؛ بدون وضعیت BURNED؛ seed N=5.",
  domain: "kms",
  version: 2,
  initialNode: "start",
  terminalNodes: [
    "st.rejected",
    "st.merged",
    "st.archived",
    "st.blocked",
    "st.auto_rejected",
    "st.auto_blocked_reports",
  ],
  meta: {
    contract: "docs/ai-delivery/kms/WORKFLOW_RUNTIME_CONTRACT.md",
    contractVersion: "1.0-APPROVED",
    supersedes: ["kms.knowledge.submit-review.v1", "kms.expert.review.v1", "kms.branch.review.v1", "kms.lifecycle.v1"],
    workspaceKey: "ministry-of-education",
    businessKey: "knowledge_id",
    noDomainStatus: ["BURNED"],
    opsReasons: ["EXPERT_REPLACEMENT_LIMIT_REACHED", "RE_REVIEW_STUCK"],
    expertSla: {
      statuses: ["UNDER_REVIEW", "RE_REVIEW"],
      seedDefaults: { warn1Hours: 24, warn2Hours: 48, expireHours: 72, maxAutoReplace: 3, expertCountN: 5 },
      events: ["SLA_WARN_1", "SLA_WARN_2", "SLA_EXPIRE"],
      jobDoesNotMutateKnowledgeStatus: true,
    },
    parallelReview: {
      nodeId: "st.under_review",
      seedN: 5,
      countFrom: "round_snapshot.expert_count",
      publishRequiresAllApprovePlusMedian: true,
      rejectOrReturnCancelsSiblingTimers: true,
      reReviewNoAutoReplace: true,
    },
    statusNodeMap: {
      DRAFT: "st.draft",
      PENDING_BRANCH: "st.pending_branch",
      UNDER_REVIEW: "st.under_review",
      RETURNED: "st.returned",
      RE_REVIEW: "st.re_review",
      REJECTED: "st.rejected",
      PENDING_MERGE: "st.pending_merge",
      MERGED: "st.merged",
      PUBLISHED: "st.published",
      EXPIRING: "st.expiring",
      REVIEWING: "st.reviewing",
      ARCHIVED: "st.archived",
      BLOCKED: "st.blocked",
      RETURN_DEADLINE_EXPIRED: "st.return_deadline_expired",
      AUTO_REJECTED: "st.auto_rejected",
      AUTO_BLOCKED_REPORTS: "st.auto_blocked_reports",
      COMMERCIAL_PENDING: "st.commercial_pending",
    },
  },
  nodes: {
    start: { id: "start", type: "task.start", name: "شروع", next: "st.draft" },

    // 1 DRAFT
    "st.draft": {
      id: "st.draft",
      type: "task.form",
      name: "پیش‌نویس",
      config: {
        formKey: "kms.f01.submit.form.v2",
        assignedRole: ROLE.author,
        restStatus: "DRAFT",
        decisions: ["SAVE_DRAFT", "SUBMIT_STANDARD", "SUBMIT_PROPOSED"],
      },
      branches: [
        { decision: "SAVE_DRAFT", target: "cb_draft_saved" },
        { decision: "SUBMIT_STANDARD", target: "cb_submit_standard" },
        { decision: "SUBMIT_PROPOSED", target: "cb_submit_proposed" },
      ],
    },
    cb_draft_saved: send(
      "cb_draft_saved",
      "آینه DRAFT",
      "/api/v1/kms/internal/flow/knowledge-submitted",
      "st.draft"
    ),
    cb_submit_proposed: send(
      "cb_submit_proposed",
      "e.submit_proposed_branch",
      "/api/v1/kms/internal/flow/knowledge-submitted",
      "st.pending_branch"
    ),
    cb_submit_standard: send(
      "cb_submit_standard",
      "e.submit_standard",
      "/api/v1/kms/internal/flow/knowledge-submitted",
      "enter_under_review"
    ),

    // 2 PENDING_BRANCH
    "st.pending_branch": {
      id: "st.pending_branch",
      type: "task.form",
      name: "بررسی شاخه پیشنهادی",
      config: {
        formKey: "kms.f02.branch.form.v2",
        assignedRole: ROLE.team,
        restStatus: "PENDING_BRANCH",
        decisions: ["APPROVE_BRANCH", "REJECT_BRANCH"],
      },
      branches: [
        { decision: "APPROVE_BRANCH", target: "cb_branch_approve" },
        { decision: "REJECT_BRANCH", target: "cb_branch_reject" },
      ],
    },
    cb_branch_approve: send(
      "cb_branch_approve",
      "e.branch_approve",
      "/api/v1/kms/internal/flow/branch-decided",
      "enter_under_review"
    ),
    cb_branch_reject: send(
      "cb_branch_reject",
      "e.branch_reject_continue",
      "/api/v1/kms/internal/flow/branch-decided",
      "enter_under_review"
    ),

    // enter UNDER_REVIEW: snapshot + spawn N
    enter_under_review: send(
      "enter_under_review",
      "ورود دور داوری — snapshot Settings + spawn N",
      "/api/v1/kms/internal/flow/round-entered",
      "st.under_review"
    ),

    // 3 UNDER_REVIEW — N parallel seats (seed N=5)
    "st.under_review": {
      id: "st.under_review",
      type: "task.parallel",
      name: "داوری موازی خبرگان",
      description:
        "§4.4: N seat از round_snapshot.expert_count (seed=5). هر seat فرم F03 + تایمر WARN1/WARN2/EXPIRE per assignment.",
      config: {
        restStatus: "UNDER_REVIEW",
        multiInstance: {
          countFromContext: "round_snapshot.expert_count",
          seedDefault: 5,
          collection: "assignments",
          childNode: "st.under_review.seat",
        },
        onAny: {
          REJECT_FINAL: "cb_reject_final",
          RETURN: "cb_return",
          PROPOSE_MERGE: "cb_propose_merge",
          SLA_EXPIRE: "route_sla_expire",
        },
        onAllApprove: "compute_publish_gate",
      },
      next: "st.under_review.seat",
    },
    "st.under_review.seat": {
      id: "st.under_review.seat",
      type: "task.form",
      name: "تخصیص خبره (seat)",
      config: {
        formKey: "kms.f03.review.form.v2",
        assignedRole: ROLE.expert,
        restStatus: "UNDER_REVIEW",
        decisions: ["APPROVE", "RETURN", "REJECT_FINAL", "PROPOSE_MERGE"],
        slaFromSnapshot: true,
        slaEvents: ["SLA_WARN_1", "SLA_WARN_2", "SLA_EXPIRE"],
        timerScope: "assignment",
      },
      branches: [
        { decision: "APPROVE", target: "cb_seat_approve" },
        { decision: "RETURN", target: "cb_return" },
        { decision: "REJECT_FINAL", target: "cb_reject_final" },
        { decision: "PROPOSE_MERGE", target: "cb_propose_merge" },
        { decision: "SLA_EXPIRE", target: "route_sla_expire" },
      ],
    },
    cb_seat_approve: send(
      "cb_seat_approve",
      "رأی APPROVE seat",
      "/api/v1/kms/internal/flow/review-decided",
      "compute_publish_gate"
    ),
    compute_publish_gate: {
      id: "compute_publish_gate",
      type: "task.compute",
      name: "همه N تأیید + میانه؟",
      config: {
        computeType: "aggregate_parallel",
        requireAll: "APPROVE",
        medianScore: true,
      },
      next: "route_after_approve",
    },
    route_after_approve: {
      id: "route_after_approve",
      type: "task.router",
      name: "e.publish_all_approved؟",
      config: {
        conditions: [{ condition: "allSeatsApproved == true", next: "cb_publish" }],
        default: "st.under_review",
      },
    },
    cb_publish: send(
      "cb_publish",
      "e.publish_all_approved",
      "/api/v1/kms/internal/flow/publish-applied",
      "st.published"
    ),
    cb_reject_final: send(
      "cb_reject_final",
      "e.reject_final — cancel siblings",
      "/api/v1/kms/internal/flow/review-decided",
      "st.rejected"
    ),
    cb_return: send(
      "cb_return",
      "e.return — cancel siblings",
      "/api/v1/kms/internal/flow/review-decided",
      "st.returned"
    ),
    cb_propose_merge: send(
      "cb_propose_merge",
      "e.propose_merge — cancel siblings",
      "/api/v1/kms/internal/flow/review-decided",
      "st.pending_merge"
    ),
    route_sla_expire: {
      id: "route_sla_expire",
      type: "task.router",
      name: "e.replace_expert یا سقف",
      config: {
        conditions: [
          {
            condition: "replacement_count < round_snapshot.max_auto_replace",
            next: "cb_replace_expert",
          },
          {
            condition: "replacement_count >= round_snapshot.max_auto_replace",
            next: "cb_expert_limit",
          },
        ],
        default: "cb_expert_limit",
      },
    },
    cb_replace_expert: send(
      "cb_replace_expert",
      "e.replace_expert — جایگزین هم‌سطح",
      "/api/v1/kms/internal/flow/expert-replaced",
      "st.under_review"
    ),
    cb_expert_limit: send(
      "cb_expert_limit",
      "EXPERT_REPLACEMENT_LIMIT_REACHED → صف KM",
      "/api/v1/kms/internal/flow/km-queue-opened",
      "st.km_expert_limit_queue"
    ),
    "st.km_expert_limit_queue": {
      id: "st.km_expert_limit_queue",
      type: "task.form",
      name: "صف مدیر — سقف جایگزینی (وضعیت دامنه UNDER_REVIEW)",
      config: {
        formKey: "kms.km.expert-limit.form.v2",
        assignedRole: ROLE.km,
        restStatus: "UNDER_REVIEW",
        opsReason: "EXPERT_REPLACEMENT_LIMIT_REACHED",
        decisions: ["MANUAL_ASSIGN_ONE", "HOLD"],
      },
      branches: [
        { decision: "MANUAL_ASSIGN_ONE", target: "cb_km_manual_assign_ur" },
        { decision: "HOLD", target: "cb_km_hold_ur" },
      ],
    },
    cb_km_manual_assign_ur: send(
      "cb_km_manual_assign_ur",
      "MANUAL_ASSIGN_ONE خارج شمارنده خودکار",
      "/api/v1/kms/internal/flow/km-expert-limit-decided",
      "st.under_review"
    ),
    cb_km_hold_ur: send(
      "cb_km_hold_ur",
      "HOLD — بدون تغییر وضعیت دامنه",
      "/api/v1/kms/internal/flow/km-expert-limit-decided",
      "st.km_expert_limit_queue"
    ),

    // 4 RETURNED
    "st.returned": {
      id: "st.returned",
      type: "task.form",
      name: "بازگشت برای اصلاح",
      config: {
        formKey: "kms.author.correction.form.v2",
        assignedRole: ROLE.author,
        restStatus: "RETURNED",
        decisions: ["RESUBMIT_CORRECTION", "CORRECTION_EXPIRED"],
      },
      branches: [
        { decision: "RESUBMIT_CORRECTION", target: "cb_resubmit" },
        { decision: "CORRECTION_EXPIRED", target: "cb_correction_expired" },
      ],
    },
    cb_resubmit: send(
      "cb_resubmit",
      "e.resubmit",
      "/api/v1/kms/internal/flow/knowledge-submitted",
      "enter_re_review"
    ),
    cb_correction_expired: send(
      "cb_correction_expired",
      "e.correction_expired",
      "/api/v1/kms/internal/flow/correction-deadline",
      "st.return_deadline_expired"
    ),

    // 5 RE_REVIEW
    enter_re_review: send(
      "enter_re_review",
      "شروع RE_REVIEW — فقط returner؛ snapshot SLA؛ بدون auto-replace",
      "/api/v1/kms/internal/flow/round-entered",
      "st.re_review"
    ),
    "st.re_review": {
      id: "st.re_review",
      type: "task.form",
      name: "بازدوری خبره بازگرداننده",
      config: {
        formKey: "kms.f03.review.form.v2",
        assignedRole: ROLE.expert,
        restStatus: "RE_REVIEW",
        assigneeFrom: "returner_expert_id",
        autoReplace: false,
        decisions: ["APPROVE", "REJECT_FINAL", "SLA_EXPIRE"],
      },
      branches: [
        { decision: "APPROVE", target: "cb_rereview_approve" },
        { decision: "REJECT_FINAL", target: "cb_rereview_reject" },
        { decision: "SLA_EXPIRE", target: "cb_rereview_stuck" },
      ],
    },
    cb_rereview_approve: send(
      "cb_rereview_approve",
      "e.rereview_to_under",
      "/api/v1/kms/internal/flow/review-decided",
      "enter_under_review"
    ),
    cb_rereview_reject: send(
      "cb_rereview_reject",
      "e.rereview_reject",
      "/api/v1/kms/internal/flow/review-decided",
      "st.rejected"
    ),
    cb_rereview_stuck: send(
      "cb_rereview_stuck",
      "RE_REVIEW stuck → KM MANUAL_ASSIGN_ONE",
      "/api/v1/kms/internal/flow/km-queue-opened",
      "st.km_rereview_queue"
    ),
    "st.km_rereview_queue": {
      id: "st.km_rereview_queue",
      type: "task.form",
      name: "صف مدیر — بن‌بست RE_REVIEW",
      config: {
        formKey: "kms.km.expert-limit.form.v2",
        assignedRole: ROLE.km,
        restStatus: "RE_REVIEW",
        opsReason: "RE_REVIEW_STUCK",
        decisions: ["MANUAL_ASSIGN_ONE", "HOLD"],
      },
      branches: [
        { decision: "MANUAL_ASSIGN_ONE", target: "cb_km_manual_assign_rr" },
        { decision: "HOLD", target: "cb_km_hold_rr" },
      ],
    },
    cb_km_manual_assign_rr: send(
      "cb_km_manual_assign_rr",
      "MANUAL_ASSIGN_ONE روی RE_REVIEW",
      "/api/v1/kms/internal/flow/km-expert-limit-decided",
      "st.re_review"
    ),
    cb_km_hold_rr: send(
      "cb_km_hold_rr",
      "HOLD اختیاری روی RE_REVIEW",
      "/api/v1/kms/internal/flow/km-expert-limit-decided",
      "st.km_rereview_queue"
    ),

    // 6 REJECTED
    "st.rejected": {
      id: "st.rejected",
      type: "task.end",
      name: "رد نهایی",
      config: { restStatus: "REJECTED" },
    },

    // 7 PENDING_MERGE
    "st.pending_merge": {
      id: "st.pending_merge",
      type: "task.form",
      name: "در انتظار ادغام",
      config: {
        formKey: "kms.merge.apply.form.v2",
        assignedRole: ROLE.km,
        restStatus: "PENDING_MERGE",
        decisions: ["APPLY_MERGE"],
        note: "SLA خبره اعمال نمی‌شود",
      },
      branches: [{ decision: "APPLY_MERGE", target: "cb_merge_apply" }],
    },
    cb_merge_apply: send(
      "cb_merge_apply",
      "e.merge_apply",
      "/api/v1/kms/internal/flow/merge-applied",
      "st.merged"
    ),

    // 8 MERGED
    "st.merged": {
      id: "st.merged",
      type: "task.end",
      name: "ادغام‌شده",
      config: { restStatus: "MERGED" },
    },

    // 9 PUBLISHED
    "st.published": {
      id: "st.published",
      type: "task.form",
      name: "منتشرشده",
      config: {
        assignedRole: ROLE.km,
        restStatus: "PUBLISHED",
        decisions: ["LIFECYCLE_EXPIRING", "REPORT_BLOCK", "AUTO_BLOCK_REPORTS", "ENTER_COMMERCIAL"],
      },
      branches: [
        { decision: "LIFECYCLE_EXPIRING", target: "cb_lifecycle_expiring" },
        { decision: "REPORT_BLOCK", target: "cb_report_block" },
        { decision: "AUTO_BLOCK_REPORTS", target: "cb_auto_block" },
        { decision: "ENTER_COMMERCIAL", target: "route_commercial" },
      ],
    },
    cb_lifecycle_expiring: send(
      "cb_lifecycle_expiring",
      "e.lifecycle_expiring",
      "/api/v1/kms/internal/flow/lifecycle-transition",
      "st.expiring"
    ),
    cb_report_block: send(
      "cb_report_block",
      "e.report_block",
      "/api/v1/kms/internal/flow/content-report-decided",
      "st.blocked"
    ),
    cb_auto_block: send(
      "cb_auto_block",
      "e.auto_block_reports",
      "/api/v1/kms/internal/flow/content-report-decided",
      "st.auto_blocked_reports"
    ),
    route_commercial: {
      id: "route_commercial",
      type: "task.router",
      name: "flag kms.commercial.enabled",
      config: {
        conditions: [{ condition: "feature.kms.commercial.enabled == true", next: "st.commercial_pending" }],
        default: "st.published",
      },
    },

    // 10 EXPIRING
    "st.expiring": {
      id: "st.expiring",
      type: "task.form",
      name: "در حال انقضا",
      config: {
        assignedRole: ROLE.km,
        restStatus: "EXPIRING",
        decisions: ["START_REVIEWING"],
      },
      branches: [{ decision: "START_REVIEWING", target: "cb_lifecycle_reviewing" }],
    },
    cb_lifecycle_reviewing: send(
      "cb_lifecycle_reviewing",
      "e.lifecycle_reviewing",
      "/api/v1/kms/internal/flow/lifecycle-transition",
      "st.reviewing"
    ),

    // 11 REVIEWING
    "st.reviewing": {
      id: "st.reviewing",
      type: "task.form",
      name: "بازبینی چرخه عمر F07",
      config: {
        formKey: "kms.f07.lifecycle.form.v2",
        assignedRole: ROLE.km,
        restStatus: "REVIEWING",
        decisions: ["EXTEND", "ARCHIVE", "REPLACE"],
      },
      branches: [
        { decision: "EXTEND", target: "cb_lifecycle_extend" },
        { decision: "ARCHIVE", target: "cb_lifecycle_archive" },
        { decision: "REPLACE", target: "cb_lifecycle_replace" },
      ],
    },
    cb_lifecycle_extend: send(
      "cb_lifecycle_extend",
      "e.lifecycle_extend",
      "/api/v1/kms/internal/flow/lifecycle-transition",
      "st.published"
    ),
    cb_lifecycle_archive: send(
      "cb_lifecycle_archive",
      "e.lifecycle_archive",
      "/api/v1/kms/internal/flow/lifecycle-transition",
      "st.archived"
    ),
    cb_lifecycle_replace: send(
      "cb_lifecycle_replace",
      "e.lifecycle_replace — آرشیو + پیوند جایگزین",
      "/api/v1/kms/internal/flow/lifecycle-transition",
      "st.archived"
    ),

    // 12 ARCHIVED
    "st.archived": {
      id: "st.archived",
      type: "task.end",
      name: "آرشیو",
      config: { restStatus: "ARCHIVED" },
    },

    // 13 BLOCKED
    "st.blocked": {
      id: "st.blocked",
      type: "task.end",
      name: "مسدود",
      config: { restStatus: "BLOCKED" },
    },

    // 14 RETURN_DEADLINE_EXPIRED gateway
    "st.return_deadline_expired": {
      id: "st.return_deadline_expired",
      type: "task.router",
      name: "gateway مهلت اصلاح",
      description: "اکثریت → RE_REVIEW؛ نبود اکثریت → AUTO_REJECTED؛ تساوی/ناکافی → KM",
      config: {
        restStatus: "RETURN_DEADLINE_EXPIRED",
        conditions: [
          { condition: "majority_approved == true", next: "cb_majority_rereview" },
          { condition: "majority_approved == false", next: "cb_majority_auto_reject" },
        ],
        default: "st.km_deadline_queue",
      },
    },
    cb_majority_rereview: send(
      "cb_majority_rereview",
      "e.majority_rereview",
      "/api/v1/kms/internal/flow/majority-resolved",
      "enter_re_review"
    ),
    cb_majority_auto_reject: send(
      "cb_majority_auto_reject",
      "e.majority_auto_reject",
      "/api/v1/kms/internal/flow/majority-resolved",
      "st.auto_rejected"
    ),
    "st.km_deadline_queue": {
      id: "st.km_deadline_queue",
      type: "task.form",
      name: "e.deadline_to_km",
      config: {
        formKey: "kms.km.deadline.form.v2",
        assignedRole: ROLE.km,
        restStatus: "RETURN_DEADLINE_EXPIRED",
        decisions: ["FORCE_RE_REVIEW", "FORCE_AUTO_REJECT"],
      },
      branches: [
        { decision: "FORCE_RE_REVIEW", target: "cb_majority_rereview" },
        { decision: "FORCE_AUTO_REJECT", target: "cb_majority_auto_reject" },
      ],
    },

    // 15 AUTO_REJECTED
    "st.auto_rejected": {
      id: "st.auto_rejected",
      type: "task.end",
      name: "رد خودکار",
      config: { restStatus: "AUTO_REJECTED" },
    },

    // 16 AUTO_BLOCKED_REPORTS
    "st.auto_blocked_reports": {
      id: "st.auto_blocked_reports",
      type: "task.end",
      name: "مسدود خودکار گزارش‌ها",
      config: { restStatus: "AUTO_BLOCKED_REPORTS" },
    },

    // 17 COMMERCIAL_PENDING (flag off phase 1)
    "st.commercial_pending": {
      id: "st.commercial_pending",
      type: "task.form",
      name: "در انتظار تجاری (فاز۱ خاموش)",
      config: {
        assignedRole: ROLE.km,
        restStatus: "COMMERCIAL_PENDING",
        featureFlag: "kms.commercial.enabled",
        decisions: ["COMMERCIAL_DONE"],
      },
      branches: [{ decision: "COMMERCIAL_DONE", target: "st.published" }],
    },

    // SLA event ingress (Job → Runtime; no status mutation here)
    sla_event_ingress: send(
      "sla_event_ingress",
      "Job SLA_WARN_1/2 / SLA_EXPIRE → Runtime",
      "/api/v1/kms/internal/flow/sla-event",
      "st.under_review"
    ),
  },
};

// ── write form specs ──────────────────────────────────────────────────────────
for (const [key, form] of Object.entries(forms)) {
  w(path.join(SPEC, "runtime/form-specs", `${key}.json`), JSON.stringify(form, null, 2));
}
w(path.join(SPEC, "runtime/flow-specs", `${FLOW_KEY}.json`), JSON.stringify(flow, null, 2));

// ── state-machine.md ──────────────────────────────────────────────────────────
const sm = `# State machine — \`${FLOW_KEY}\`

> SoT: \`docs/ai-delivery/kms/WORKFLOW_RUNTIME_CONTRACT.md\` v1.0-APPROVED  
> Domain status \`BURNED\` **وجود ندارد** — علت عملیاتی: \`EXPERT_REPLACEMENT_LIMIT_REACHED\`.

## نقشه وضعیت → Node

| # | PRD Status | NodeId | پایانی |
|---|---|---|---|
| 1 | DRAFT | \`st.draft\` | خیر |
| 2 | PENDING_BRANCH | \`st.pending_branch\` | خیر |
| 3 | UNDER_REVIEW | \`st.under_review\` (+ seats) | خیر |
| 4 | RETURNED | \`st.returned\` | خیر |
| 5 | RE_REVIEW | \`st.re_review\` | خیر |
| 6 | REJECTED | \`st.rejected\` | بله |
| 7 | PENDING_MERGE | \`st.pending_merge\` | خیر |
| 8 | MERGED | \`st.merged\` | بله |
| 9 | PUBLISHED | \`st.published\` | خیر |
| 10 | EXPIRING | \`st.expiring\` | خیر |
| 11 | REVIEWING | \`st.reviewing\` | خیر |
| 12 | ARCHIVED | \`st.archived\` | بله |
| 13 | BLOCKED | \`st.blocked\` | بله |
| 14 | RETURN_DEADLINE_EXPIRED | \`st.return_deadline_expired\` | خیر |
| 15 | AUTO_REJECTED | \`st.auto_rejected\` | بله |
| 16 | AUTO_BLOCKED_REPORTS | \`st.auto_blocked_reports\` | بله |
| 17 | COMMERCIAL_PENDING | \`st.commercial_pending\` | خیر (flag off فاز۱) |

صف‌های عملیاتی (وضعیت دامنه عوض نمی‌شود): \`st.km_expert_limit_queue\` (UNDER_REVIEW+علت)، \`st.km_rereview_queue\` (RE_REVIEW)، \`st.km_deadline_queue\`.

## جدول گذار (§۴.۲ + HITL)

| from_status | event / decision | to_status | actor | EdgeId | side-effect |
|---|---|---|---|---|---|
| DRAFT | SAVE_DRAFT | DRAFT | author | — | persist draft via knowledge-submitted |
| DRAFT | SUBMIT_PROPOSED | PENDING_BRANCH | author | e.submit_proposed_branch | Start/advance instance; mirror |
| DRAFT | SUBMIT_STANDARD | UNDER_REVIEW | author | e.submit_standard | round-entered snapshot+N seats |
| PENDING_BRANCH | APPROVE_BRANCH | UNDER_REVIEW | kms_team_member | e.branch_approve | branch-decided |
| PENDING_BRANCH | REJECT_BRANCH | UNDER_REVIEW | kms_team_member | e.branch_reject_continue | ادامه با شاخه قبلی |
| UNDER_REVIEW | REJECT_FINAL (any) | REJECTED | expert | e.reject_final | cancel sibling timers |
| UNDER_REVIEW | RETURN (any) | RETURNED | expert | e.return | cancel sibling timers |
| UNDER_REVIEW | PROPOSE_MERGE | PENDING_MERGE | expert | e.propose_merge | cancel siblings |
| UNDER_REVIEW | all APPROVE + median | PUBLISHED | system | e.publish_all_approved | publish-applied |
| UNDER_REVIEW | SLA_EXPIRE seat (<max) | UNDER_REVIEW | system | e.replace_expert | expert-replaced؛ N ثابت |
| UNDER_REVIEW | SLA_EXPIRE (≥max) | UNDER_REVIEW + ops | knowledge_manager | — | EXPERT_REPLACEMENT_LIMIT_REACHED؛ بدون BURNED |
| UNDER_REVIEW (ops queue) | MANUAL_ASSIGN_ONE | UNDER_REVIEW | knowledge_manager | — | خارج شمارنده خودکار |
| UNDER_REVIEW (ops queue) | HOLD | UNDER_REVIEW | knowledge_manager | — | بدون تغییر وضعیت دامنه |
| RETURNED | RESUBMIT_CORRECTION | RE_REVIEW | author | e.resubmit | round-entered returner-only |
| RETURNED | CORRECTION_EXPIRED | RETURN_DEADLINE_EXPIRED | JOB-03 | e.correction_expired | |
| RE_REVIEW | APPROVE (returner) | UNDER_REVIEW | expert | e.rereview_to_under | |
| RE_REVIEW | REJECT_FINAL | REJECTED | expert | e.rereview_reject | |
| RE_REVIEW (stuck) | MANUAL_ASSIGN_ONE | RE_REVIEW | knowledge_manager | — | بدون auto-replace؛ خروج از بن‌بست |
| RE_REVIEW (stuck) | HOLD | RE_REVIEW | knowledge_manager | — | اختیاری؛ اجباری نیست |
| PENDING_MERGE | APPLY_MERGE | MERGED | knowledge_manager | e.merge_apply | |
| PUBLISHED | LIFECYCLE_EXPIRING | EXPIRING | JOB-04 | e.lifecycle_expiring | |
| EXPIRING | START_REVIEWING | REVIEWING | knowledge_manager | e.lifecycle_reviewing | |
| REVIEWING | EXTEND | PUBLISHED | knowledge_manager | e.lifecycle_extend | |
| REVIEWING | ARCHIVE | ARCHIVED | knowledge_manager | e.lifecycle_archive | |
| REVIEWING | REPLACE | ARCHIVED | knowledge_manager | e.lifecycle_replace | آرشیو + پیوند دانش جایگزین |
| PUBLISHED | REPORT_BLOCK | BLOCKED | expert/KM | e.report_block | |
| PUBLISHED | AUTO_BLOCK_REPORTS | AUTO_BLOCKED_REPORTS | JOB-05 | e.auto_block_reports | |
| RETURN_DEADLINE_EXPIRED | majority | RE_REVIEW | system | e.majority_rereview | |
| RETURN_DEADLINE_EXPIRED | no majority | AUTO_REJECTED | system | e.majority_auto_reject | |
| RETURN_DEADLINE_EXPIRED | tie/insufficient | RETURN_DEADLINE_EXPIRED | knowledge_manager | e.deadline_to_km | FORCE_* |
| PUBLISHED | ENTER_COMMERCIAL (flag) | COMMERCIAL_PENDING | system | — | فاز۱ خاموش |
| COMMERCIAL_PENDING | COMMERCIAL_DONE | PUBLISHED | knowledge_manager | — | flag-gated |

## زیر‌گراف \`st.under_review\` (§۴.۴)

1. \`enter_under_review\` → snapshot Settings (N, sla, warn1/2, maxReplace)؛ seed N=5.
2. spawn N assignment tasks موازی؛ تایمر per-assignment.
3. APPROVE seat → اگر همه APPROVE + median → PUBLISHED.
4. REJECT_FINAL / RETURN / PROPOSE_MERGE از هر seat → لغو تایمرهای خواهر.
5. SLA_EXPIRE: replace اگر شمارنده < max؛ وگرنه علت عملیاتی + صف KM (وضعیت دامنه همان UNDER_REVIEW).
6. Job فقط Event \`SLA_WARN_1|SLA_WARN_2|SLA_EXPIRE\` می‌فرستد؛ وضعیت دانش را عوض نمی‌کند.

## \`RE_REVIEW\`

- فقط \`returner_expert_id\` (PRO-21).
- auto-replace ممنوع.
- عدم پاسخ → صف KM با \`MANUAL_ASSIGN_ONE\` (نه HOLD اجباری).

## Orphan check

همه ۱۷ وضعیت در جدول بالا به عنوان from یا to آمده‌اند. \`COMMERCIAL_PENDING\` فقط با flag. هیچ \`BURNED\` نیست.
`;
w(path.join(WF_DOC, `${FLOW_KEY}.state-machine.md`), sm);

const checklist = `# Checklist — \`${FLOW_KEY}\`

## Nodes / forms

| Node | formKey | Role |
|---|---|---|
| st.draft | kms.f01.submit.form.v2 | author |
| st.pending_branch | kms.f02.branch.form.v2 | kms_team_member |
| st.under_review.seat | kms.f03.review.form.v2 | expert |
| st.returned | kms.author.correction.form.v2 | author |
| st.re_review | kms.f03.review.form.v2 | expert (returner) |
| st.pending_merge | kms.merge.apply.form.v2 | knowledge_manager |
| st.reviewing | kms.f07.lifecycle.form.v2 | knowledge_manager |
| st.km_expert_limit_queue | kms.km.expert-limit.form.v2 | knowledge_manager |
| st.km_rereview_queue | kms.km.expert-limit.form.v2 | knowledge_manager |
| st.km_deadline_queue | kms.km.deadline.form.v2 | knowledge_manager |

## task.send URLs

See \`runtime-contract.md\`. Every send uses \`x-internal-secret: \${FLOW_RUNTIME_INTERNAL_SECRET}\` and \`continueOnError: false\` (fail-closed).

## Seed

\`\`\`bash
psql -d flow_orchestrator -f databases/assessment/05-kms/flow-data/seed-workflow-kms-v2-runtime-contract.sql
# apply twice for idempotency
\`\`\`

Expect: domain \`kms\`, workspace \`ministry-of-education\`, flow \`${FLOW_KEY}\` status \`PUBLISHED\`, forms v2 \`PUBLISHED\`. Legacy linear keys archived (not deleted).

## Monitor

1. Start instance with \`businessKey=<knowledge_id>\` and header \`X-Workspace-Id\` = workspace UUID/key for ministry-of-education.
2. Flow Monitor \`:4023\` — instance for \`${FLOW_KEY}\` must appear.
3. If DB unreachable from this agent: leave unit \`implemented_pending_seed_apply\` (do not fake evidence).

## Verification gates

- [x] Transition table covers 17 statuses + REPLACE + MANUAL_ASSIGN_ONE
- [x] formKey cross-refs in flow
- [ ] Seed applied twice on flow_orchestrator (local)
- [ ] Monitor instance evidence
`;
w(path.join(WF_DOC, `${FLOW_KEY}.checklist.md`), checklist);

const runtimeContract = `# Runtime contract — KMS Path A (MVP-W1)

> Hand-off for \`gss-backend\`. Workflow owns specs/seed; product routes are **not** implemented here.  
> Workspace: \`ministry-of-education\` · Domain: \`kms\` · Primary flowKey: \`${FLOW_KEY}\`

## Client → Flow Runtime

| Item | Value |
|---|---|
| Base | \`FLOW_RUNTIME_URL\` → \`/api/v1/flow-runtime/business\` |
| Headers | Gateway identity + **\`X-Workspace-Id\`** (workspace owning PUBLISHED specs) |
| businessKey | \`knowledge_id\` (UUID) — stable; Monitor-findable |
| idempotency_key | per Start / per callback side-effect |
| Flow start | After product API intent (auth+ACL+validate); Runtime down ⇒ HTTP 5xx — never treat SUBMIT as success |

Path A sequence: intent API → Start Runtime → callback persists mirror → Reconcile on mismatch.

## Env

| Var | Where |
|---|---|
| \`FLOW_RUNTIME_INTERNAL_SECRET\` | flow-runtime **and** \`05-kms\` (identical) |
| \`FLOW_RUNTIME_URL\` | \`05-kms\` client |
| \`INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET\` pattern | prefer strict secret required in prod for KMS callbacks |

## task.send callback URLs

Mount **before** session auth. Per-route: verify \`x-internal-secret\` **and** DB business gate. Idempotent. Fail-closed. Client never sets \`status\`.

### Existing (ARCHITECTURE)

| URL | When |
|---|---|
| \`POST /api/v1/kms/internal/flow/knowledge-submitted\` | SUBMIT / SAVE_DRAFT / RESUBMIT |
| \`POST /api/v1/kms/internal/flow/branch-decided\` | APPROVE_BRANCH / REJECT_BRANCH |
| \`POST /api/v1/kms/internal/flow/review-decided\` | expert / returner decisions |
| \`POST /api/v1/kms/internal/flow/lifecycle-transition\` | EXPIRING / REVIEWING / EXTEND / ARCHIVE / **REPLACE** |
| \`POST /api/v1/kms/internal/flow/content-report-decided\` | BLOCKED / AUTO_BLOCKED_REPORTS |
| \`POST /api/v1/kms/internal/flow/comment-moderated\` | moderation (sibling flow) |
| \`POST /api/v1/kms/internal/flow/training-doc-status\` | training docs (sibling flow) |

### New Path-A (backend must add; openapi later)

| URL | When |
|---|---|
| \`POST /api/v1/kms/internal/flow/round-entered\` | enter UNDER_REVIEW or RE_REVIEW — snapshot Settings, spawn seats (N seed=5) |
| \`POST /api/v1/kms/internal/flow/publish-applied\` | all N APPROVE + median → PUBLISHED |
| \`POST /api/v1/kms/internal/flow/merge-applied\` | APPLY_MERGE → MERGED |
| \`POST /api/v1/kms/internal/flow/expert-replaced\` | SLA_EXPIRE replace seat (counter++) |
| \`POST /api/v1/kms/internal/flow/km-queue-opened\` | limit reached or RE_REVIEW stuck — set ops reason; cancel timers |
| \`POST /api/v1/kms/internal/flow/km-expert-limit-decided\` | MANUAL_ASSIGN_ONE / HOLD |
| \`POST /api/v1/kms/internal/flow/correction-deadline\` | JOB-03 → RETURN_DEADLINE_EXPIRED |
| \`POST /api/v1/kms/internal/flow/majority-resolved\` | majority / auto-reject / KM force |
| \`POST /api/v1/kms/internal/flow/sla-event\` | Job emits SLA_WARN_1 / SLA_WARN_2 / SLA_EXPIRE — **no direct status mutate** |

## SLA event payload (§۳.۱)

\`\`\`json
{
  "knowledge_id": "uuid",
  "assignment_id": "uuid",
  "expert_id": "uuid",
  "event_type": "SLA_WARN_1 | SLA_WARN_2 | SLA_EXPIRE",
  "due_at": "ISO-8601",
  "replacement_count": 0,
  "idempotency_key": "string",
  "round_snapshot_id": "uuid"
}
\`\`\`

Runtime applies only if assignment still \`ACTIVE\` and not already expired/cancelled. Domain SLA only on \`UNDER_REVIEW\` + \`RE_REVIEW\` (not \`PENDING_MERGE\`).

## Seed defaults (F05 mutable)

| Key | Seed |
|---|---|
| expertCount N (HQ) | **5** |
| warn1 / warn2 / expire | 24h / 48h / 72h |
| maxAutoReplace | 3 |

## Hard rules for backend

- No domain status \`BURNED\`.
- REJECT_FINAL / RETURN cancel sibling timers.
- Publish only all-N APPROVE + median.
- RE_REVIEW: no auto-replace; MANUAL_ASSIGN_ONE allowed when stuck.
- Strip client authority fields; derive status from Runtime + DB gate only.
`;
w(path.join(WF_DOC, "runtime-contract.md"), runtimeContract);

// ── seed SQL ──────────────────────────────────────────────────────────────────
function sqlDollar(tag, json) {
  const raw = JSON.stringify(json);
  return `$${tag}$${raw}$${tag}$`;
}

function archiveAndInsertFlow(key, version, name, description, specObj) {
  const tag = key.replace(/[^a-z0-9]/gi, "_").slice(0, 40);
  return `
-- ${key} v${version}
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = '${key}' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = '${key}' AND version = ${version}
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), '${key}', ${version}, 'PUBLISHED',
  $${tag}_n$${name}$${tag}_n$,
  $${tag}_d$${description}$${tag}_d$,
  'kms',
  ${sqlDollar(tag + "_s", specObj)}::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);
`;
}

function archiveAndInsertForm(key, version, name, description, formObj) {
  const tag = key.replace(/[^a-z0-9]/gi, "_").slice(0, 40);
  const specBody = formObj.spec ?? formObj;
  return `
UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = '${key}' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = '${key}' AND version = ${version}
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), '${key}', ${version}, 'PUBLISHED',
  $${tag}_n$${name}$${tag}_n$,
  $${tag}_d$${description}$${tag}_d$,
  'kms',
  ${sqlDollar(tag + "_s", specBody)}::jsonb,
  'seed:kms-workflow-v2-contract', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);
`;
}

const domainCfgJson = JSON.stringify({
  flowKey: FLOW_KEY,
  flowVersion: 2,
  expertCountSeedN: 5,
  slaSeed: { warn1Hours: 24, warn2Hours: 48, expireHours: 72, maxAutoReplace: 3 },
  roles: [
    { key: "AUTHOR", nameFa: "ثبت‌کننده" },
    { key: "EXPERT", nameFa: "خبره" },
    { key: "KNOWLEDGE_MANAGER", nameFa: "مدیر دانش" },
    { key: "KMS_TEAM", nameFa: "تیم مدیریت دانش" },
  ],
});

let sql = `-- seed-workflow-kms-v2-runtime-contract.sql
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
  $domain_cfg$` + domainCfgJson + `$domain_cfg$::jsonb,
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
`;

for (const form of Object.values(forms)) {
  sql += archiveAndInsertForm(form.key, form.version, form.name, form.description, form);
}
sql += archiveAndInsertFlow(FLOW_KEY, 2, flow.name, flow.description, flow);

sql += `
COMMIT;
`;

w(path.join(FLOW_DATA, "seed-workflow-kms-v2-runtime-contract.sql"), sql);

// ── patch index.spec.json ─────────────────────────────────────────────────────
const indexPath = path.join(SPEC, "index.spec.json");
const index = JSON.parse(readFileSync(indexPath, "utf8"));
const flowEntry = { key: FLOW_KEY, path: `runtime/flow-specs/${FLOW_KEY}.json` };
if (!index.flows.some((f) => f.key === FLOW_KEY)) index.flows.unshift(flowEntry);
for (const key of Object.keys(forms)) {
  if (!index.forms.some((f) => f.key === key)) {
    index.forms.push({ key, path: `runtime/form-specs/${key}.json` });
  }
}
index.flowVersions = index.flowVersions || {};
index.formVersions = index.formVersions || {};
index.flowVersions[FLOW_KEY] = 2;
for (const [key, form] of Object.entries(forms)) index.formVersions[key] = form.version;
index.notes = {
  ...(index.notes || {}),
  primaryLifecycleFlow: FLOW_KEY,
  legacyLinearFlows: [
    "kms.knowledge.submit-review.v1",
    "kms.expert.review.v1",
    "kms.branch.review.v1",
    "kms.lifecycle.v1",
  ],
  contract: "docs/ai-delivery/kms/WORKFLOW_RUNTIME_CONTRACT.md",
};
w(indexPath, JSON.stringify(index, null, 2));

// ── README note ───────────────────────────────────────────────────────────────
const readmePath = path.join(ROOT, "databases/assessment/05-kms/README.md");
let readme = readFileSync(readmePath, "utf8");
if (!readme.includes("seed-workflow-kms-v2-runtime-contract.sql")) {
  readme = readme.replace(
    "`flow-data/seed-workflow-kms.sql`",
    "`flow-data/seed-workflow-kms.sql` (legacy linear)\n\nسپس **v2 قرارداد Runtime**:\n`flow-data/seed-workflow-kms-v2-runtime-contract.sql`"
  );
  w(readmePath, readme);
}

console.log("done");
