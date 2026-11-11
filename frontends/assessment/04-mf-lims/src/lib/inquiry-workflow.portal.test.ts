import { describe, expect, it } from "vitest";

import { buildInquiryWorkflow } from "@/lib/inquiry-workflow";
import {
  LIMS_FLOW_NODES,
  LIMS_STEPPER_NODE_ORDER,
  STATUS_TO_FLOW_NODE,
} from "@/lib/limsFlowCatalog";
import { isKnowledgeBaseInquiry } from "@/pages/portal";
import type { Inquiry, InquiryStatus } from "@/types";

function stubInquiry(status: InquiryStatus, overrides?: Partial<Inquiry>): Inquiry {
  return {
    id: `stub-${status}`,
    tracking_code: "INQ-2026-000001",
    title: "نمونه",
    question_text: "متن سوال نمونه برای تست گردش کار استعلام حقوقی",
    status,
    is_archived: false,
    applicant_type: "TEACHER",
    applicant_name: "کاربر تست",
    applicant_hrm: {
      national_id: "0012345678",
      full_name: "کاربر تست",
      province: "تهران",
      phone: "09120000000",
    },
    category_id: "cat-emp",
    category_slug: "employment",
    category_title: "استخدامی",
    province: "تهران",
    source: "PORTAL",
    priority: "NORMAL",
    peykar_sync_status: "NONE",
    answers: [],
    revision_count: 0,
    is_digitally_signed: false,
    sla_elapsed_hours: 0,
    total_days_elapsed: 0,
    attachments: [],
    tags: [],
    view_count: 0,
    useful_count: 0,
    not_useful_count: 0,
    created_at_jalali: "1405/01/01",
    updated_at_jalali: "1405/01/01",
    ...overrides,
  };
}

describe("portal knowledge filter helper", () => {
  it("keeps only PUBLISHED non-archived; DRAFT and PENDING stay out", () => {
    expect(isKnowledgeBaseInquiry(stubInquiry("PUBLISHED"))).toBe(true);
    expect(isKnowledgeBaseInquiry(stubInquiry("DRAFT"))).toBe(false);
    expect(isKnowledgeBaseInquiry(stubInquiry("PENDING"))).toBe(false);
    expect(
      isKnowledgeBaseInquiry(stubInquiry("PUBLISHED", { is_archived: true })),
    ).toBe(false);
  });
});

describe("buildInquiryWorkflow for portal timeline", () => {
  it("stepper order stays user_submit → expert_work → manager_gate → publish", () => {
    expect(LIMS_STEPPER_NODE_ORDER).toEqual([
      LIMS_FLOW_NODES.userSubmit,
      LIMS_FLOW_NODES.expertWork,
      LIMS_FLOW_NODES.managerGate,
      LIMS_FLOW_NODES.publish,
    ]);
  });

  it("PUBLISHED: publish is done; current domain node is end_published", () => {
    expect(STATUS_TO_FLOW_NODE.PUBLISHED).toBe(LIMS_FLOW_NODES.endPublished);
    const steps = buildInquiryWorkflow(stubInquiry("PUBLISHED"));
    expect(steps.find((s) => s.key === LIMS_FLOW_NODES.publish)?.state).toBe("done");
    expect(steps.every((s) => s.state === "done")).toBe(true);
  });

  it("PENDING: current node is manager_gate", () => {
    expect(STATUS_TO_FLOW_NODE.PENDING).toBe(LIMS_FLOW_NODES.managerGate);
    const steps = buildInquiryWorkflow(stubInquiry("PENDING"));
    expect(steps.find((s) => s.key === LIMS_FLOW_NODES.managerGate)?.state).toBe("current");
  });

  it("USER_SUBMITTED: current node is expert_work", () => {
    expect(STATUS_TO_FLOW_NODE.USER_SUBMITTED).toBe(LIMS_FLOW_NODES.expertWork);
    const steps = buildInquiryWorkflow(stubInquiry("USER_SUBMITTED"));
    expect(steps.find((s) => s.key === LIMS_FLOW_NODES.expertWork)?.state).toBe("current");
  });
});
