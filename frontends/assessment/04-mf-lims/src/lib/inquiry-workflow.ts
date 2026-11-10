import type { Inquiry, InquiryStatus } from "@/types";
import {
  LIMS_FLOW_NODES,
  LIMS_STEPPER_NODE_ORDER,
  STATUS_TO_FLOW_NODE,
  type LimsFlowNodeId,
} from "@/lib/limsFlowCatalog";
import { resolveNodeLabel } from "@/api/flowRuntime";

export type WorkflowStepKey = LimsFlowNodeId;

export type WorkflowStepState = "done" | "current" | "pending" | "rejected" | "expired";

export interface WorkflowStep {
  key: WorkflowStepKey;
  label: string;
  state: WorkflowStepState;
  description?: string;
}

export interface BuildInquiryWorkflowOptions {
  /** برچسب نود از GET flow-runtime …/spec */
  nodeLabels?: Record<string, string>;
}

function labelOf(nodeId: LimsFlowNodeId, labels?: Record<string, string>): string {
  return resolveNodeLabel(nodeId, labels);
}

/**
 * استپر UX را از نودهای فلو می‌سازد (نه برچسب‌های آزاد UI).
 * ترتیب = LIMS_STEPPER_NODE_ORDER هم‌تراز lims.inquiry.lifecycle.v1
 */
export function buildInquiryWorkflow(
  inquiry: Inquiry,
  opts?: BuildInquiryWorkflowOptions,
): WorkflowStep[] {
  const { status } = inquiry;
  const labels = opts?.nodeLabels;
  const currentNode = inquiry.flow_current_node || STATUS_TO_FLOW_NODE[status];

  const base = (overrides: Partial<Record<LimsFlowNodeId, Partial<WorkflowStep>>>): WorkflowStep[] =>
    LIMS_STEPPER_NODE_ORDER.map((key) => ({
      key,
      label: labelOf(key, labels),
      state: "pending" as WorkflowStepState,
      ...overrides[key],
    }));

  if (status === "REJECTED") {
    const rejectedByManager = inquiry.answers.length > 0;
    return base({
      [LIMS_FLOW_NODES.userSubmit]: {
        state: "done",
        description: inquiry.created_at_jalali,
      },
      [LIMS_FLOW_NODES.expertWork]: {
        state: rejectedByManager ? "done" : "rejected",
        description: rejectedByManager
          ? inquiry.assigned_expert_name
          : inquiry.rejection_reason,
      },
      [LIMS_FLOW_NODES.managerGate]: {
        state: rejectedByManager ? "rejected" : "pending",
        description: rejectedByManager ? inquiry.rejection_reason : undefined,
      },
      [LIMS_FLOW_NODES.publish]: { state: "pending" },
    });
  }

  if (status === "EXPIRED") {
    return base({
      [LIMS_FLOW_NODES.userSubmit]: { state: "done", description: inquiry.created_at_jalali },
      [LIMS_FLOW_NODES.expertWork]: { state: "expired" },
      [LIMS_FLOW_NODES.managerGate]: { state: "pending" },
      [LIMS_FLOW_NODES.publish]: {
        state: "expired",
        description: "مهلت ۳۰ روزه منقضی شد",
      },
    });
  }

  const order = LIMS_STEPPER_NODE_ORDER;
  const currentIdx = Math.max(
    0,
    order.findIndex((n) => n === currentNode || STATUS_TO_FLOW_NODE[status] === n),
  );

  // APPROVED → نود publish جاری است؛ PUBLISHED → همه done
  const published = status === "PUBLISHED";
  const approved = status === "APPROVED";

  return order.map((key, idx) => {
    let state: WorkflowStepState = "pending";
    if (published || idx < currentIdx) state = "done";
    else if (idx === currentIdx) state = "current";
    if (approved && key === LIMS_FLOW_NODES.publish) state = "current";
    if (approved && key !== LIMS_FLOW_NODES.publish && idx < order.indexOf(LIMS_FLOW_NODES.publish)) {
      state = "done";
    }

    const description =
      key === LIMS_FLOW_NODES.userSubmit
        ? inquiry.created_at_jalali
        : key === LIMS_FLOW_NODES.expertWork
          ? inquiry.assigned_expert_name
          : key === LIMS_FLOW_NODES.publish
            ? inquiry.published_at_jalali
            : undefined;

    return {
      key,
      label: labelOf(key, labels),
      state,
      description,
    };
  });
}

export type DashboardFilter = "all" | "in_progress" | "answered" | "rejected";

export function matchesDashboardFilter(inquiry: Inquiry, filter: DashboardFilter): boolean {
  switch (filter) {
    case "in_progress":
      return (["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED", "APPROVED"] as InquiryStatus[]).includes(
        inquiry.status,
      );
    case "answered":
      return inquiry.status === "PUBLISHED";
    case "rejected":
      return inquiry.status === "REJECTED" || inquiry.status === "EXPIRED";
    default:
      return true;
  }
}
