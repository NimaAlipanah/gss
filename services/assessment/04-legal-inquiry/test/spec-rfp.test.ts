import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ActorKind, InquiryAction, InquiryStatus, transition } from "@lims/shared";

/** کاتالوگ از منبع حقیقت ریپو — همان چیزی که generator در seed می‌ریزد. */
const specRoot = resolve(__dirname, "../../../../specs/medu-apps/legal/lims");
const index = JSON.parse(readFileSync(join(specRoot, "index.spec.json"), "utf8")) as {
  flows: { key: string; path: string }[];
  forms: { key: string; path: string }[];
};

const readJson = (rel: string) => JSON.parse(readFileSync(join(specRoot, rel), "utf8"));

interface FlowNode {
  id: string;
  type: string;
  next?: string;
  branches?: { decision: string; target: string }[];
  config?: { restStatus?: InquiryStatus; decisions?: string[] };
}

interface FlowDoc {
  key: string;
  nodes: Record<string, FlowNode>;
  terminalNodes: string[];
  meta?: { statusCodes?: Record<string, string> };
}

const inquiry = readJson(index.flows.find((f) => f.key === "lims.inquiry.lifecycle.v1")!.path) as FlowDoc;
const comment = readJson(index.flows.find((f) => f.key === "lims.comment.moderation.v1")!.path) as FlowDoc;

/** وضعیت استراحت گره — گره‌های واسط (task.send) restStatus ندارند؛ از گرهٔ بعدی می‌گیریم (الگوی کارورزی). */
function statusOf(nodeId: string, flow: FlowDoc): InquiryStatus | null {
  let id = nodeId;
  for (let hops = 0; hops < 4; hops += 1) {
    const node = flow.nodes[id];
    if (!node) return null;
    if (node.config?.restStatus) return node.config.restStatus;
    if (!node.next) return null;
    id = node.next;
  }
  return null;
}

function apply(from: InquiryStatus, action: InquiryAction, actor: ActorKind): InquiryStatus {
  const result = transition(from, action, actor);
  assert.equal(result.ok, true, JSON.stringify(result));
  return result.ok ? result.to : from;
}

test("inquiry spec carries the RFP status set, including private close and unpublish", () => {
  const codes = inquiry.meta?.statusCodes ?? {};
  assert.deepEqual(Object.keys(codes).sort(), [
    "APPROVED",
    "CLOSED",
    "EXPIRED",
    "IN_REVIEW",
    "PENDING_APPROVAL",
    "PUBLISHED",
    "REJECTED",
    "RETURNED",
    "SUBMITTED",
    "UNPUBLISHED",
  ]);
  assert.equal(codes.SUBMITTED, "S1");
  assert.equal(codes.PUBLISHED, "S6");
  assert.equal(codes.REJECTED, "S7");
  assert.equal(codes.CLOSED, "S9");
  assert.equal(codes.UNPUBLISHED, "S10");
});

test("every inquiry branch matches the domain state machine", () => {
  const edges = Object.values(inquiry.nodes).flatMap((node) =>
    (node.branches ?? []).map((branch) => ({ from: node.id, ...branch })),
  );
  assert.ok(edges.length >= 12);
  for (const edge of edges) {
    const from = statusOf(edge.from, inquiry);
    const to = statusOf(edge.target, inquiry);
    assert.ok(from, edge.from);
    if (edge.decision === "REFER") {
      assert.equal(to, from, "referral must not change status");
      continue;
    }
    if (edge.decision === "ACCEPT") {
      assert.equal(apply(from!, { type: "ACCEPT" }, "EXPERT"), "IN_REVIEW");
      assert.equal(to, "IN_REVIEW");
    } else if (edge.decision === "REJECT_INITIAL") {
      assert.equal(apply(from!, { type: "REJECT_INITIAL", reasonCode: "OUT_OF_SCOPE", note: "خارج از صلاحیت" }, "EXPERT"), "REJECTED");
      assert.equal(to, "REJECTED");
    } else if (edge.decision === "WITHDRAW") {
      assert.equal(apply(from!, { type: "WITHDRAW" }, "APPLICANT"), "CLOSED");
      assert.equal(to, "CLOSED");
    } else if (edge.decision === "EXPIRE") {
      assert.equal(apply(from!, { type: "EXPIRE" }, "SYSTEM"), "EXPIRED");
      assert.equal(to, "EXPIRED");
    } else if (edge.decision === "SUBMIT_FOR_APPROVAL") {
      assert.equal(apply(from!, { type: "SUBMIT_FOR_APPROVAL", responseLength: 80, hasLegalReference: true }, "EXPERT"), "PENDING_APPROVAL");
      assert.equal(to, "PENDING_APPROVAL");
    } else if (edge.decision === "APPROVE_PUBLISH") {
      assert.equal(apply(from!, { type: "APPROVE", isAuthor: false, isSubmitter: false }, "DIRECTOR"), "APPROVED");
      assert.equal(apply("APPROVED", { type: "PUBLISH", publishToFaq: true }, "SYSTEM"), "PUBLISHED");
      assert.equal(to, "PUBLISHED");
    } else if (edge.decision === "APPROVE_PRIVATE") {
      assert.equal(apply(from!, { type: "APPROVE", isAuthor: false, isSubmitter: false }, "DIRECTOR"), "APPROVED");
      assert.equal(apply("APPROVED", { type: "CLOSE_ANSWERED" }, "SYSTEM"), "CLOSED");
      assert.equal(to, "CLOSED");
    } else if (edge.decision === "RETURN") {
      assert.equal(apply(from!, { type: "RETURN", reasonCode: "NEEDS_REVISION", note: "منبع را دقیق‌تر بنویسید" }, "DIRECTOR"), "RETURNED");
      assert.equal(to, "RETURNED");
    } else if (edge.decision === "REJECT_FINAL") {
      assert.equal(apply(from!, { type: "REJECT_FINAL", reasonCode: "OUT_OF_SCOPE", note: "خارج از صلاحیت حقوقی است" }, "DIRECTOR"), "REJECTED");
      assert.equal(to, "REJECTED");
    } else if (edge.decision === "UNPUBLISH") {
      assert.equal(apply(from!, { type: "UNPUBLISH", note: "پاسخ دیگر جاری نیست" }, "DIRECTOR"), "UNPUBLISHED");
      assert.equal(to, "UNPUBLISHED");
    } else if (edge.decision === "REPUBLISH") {
      assert.equal(apply(from!, { type: "REPUBLISH", superseded: false }, "DIRECTOR"), "PUBLISHED");
      assert.equal(to, "PUBLISHED");
    } else {
      assert.fail(`unknown decision ${edge.decision}`);
    }
  }
});

test("RFP gates that the analysis itself splits stay closed", () => {
  const publish = transition("SUBMITTED", { type: "PUBLISH", publishToFaq: true }, "SYSTEM");
  assert.equal(publish.ok, false);
  const noSource = transition("IN_REVIEW", { type: "SUBMIT_FOR_APPROVAL", responseLength: 80, hasLegalReference: false }, "EXPERT");
  assert.equal(noSource.ok, false);
  const author = transition("PENDING_APPROVAL", { type: "APPROVE", isAuthor: true, isSubmitter: false }, "DIRECTOR");
  assert.equal(author.ok, false);
  const rejected = transition("REJECTED", { type: "PUBLISH", publishToFaq: true }, "SYSTEM");
  assert.equal(rejected.ok, false);
  const targets = Object.values(inquiry.nodes).flatMap((node) => (node.branches ?? []).map((branch) => `${node.id}:${branch.decision}:${branch.target}`));
  assert.equal(targets.some((item) => item.startsWith("submitted:") && item.endsWith(":published")), false);
});

test("forms keep the written field limits", () => {
  const byKey = new Map(index.forms.map((ref) => [ref.key, readJson(ref.path) as { spec: { sections: { fields: { id: string; minLength?: number; maxLength?: number }[] }[] }; spec?: { decisions?: string[] }; decisions?: string[] }]));
  const submit = byKey.get("lims.inquiry.submit.form.v1")!;
  const subject = submit.spec.sections[0].fields.find((field) => field.id === "subject");
  const description = submit.spec.sections[0].fields.find((field) => field.id === "description");
  assert.equal(subject?.minLength, 10);
  assert.equal(subject?.maxLength, 200);
  assert.equal(description?.minLength, 50);
  assert.equal(description?.maxLength, 15000);
  const commentForm = byKey.get("lims.comment.submit.form.v1")!;
  const text = commentForm.spec.sections[0].fields.find((field) => field.id === "text");
  assert.equal(text?.maxLength, 1000);
  const manager = byKey.get("lims.inquiry.manager.review.form.v1")!;
  assert.deepEqual(manager.spec.decisions ?? manager.decisions, ["APPROVE", "RETURN", "REJECT"]);
});

test("comment spec is the two-level RFP path", () => {
  const decisions = Object.values(comment.nodes).flatMap((node) => node.config?.decisions ?? []);
  for (const name of ["EXPERT_APPROVE", "EXPERT_REJECT", "REFER", "MANAGER_APPROVE", "MANAGER_REJECT"]) {
    assert.ok(decisions.includes(name), name);
  }
  assert.ok(comment.terminalNodes.includes("end_approved"));
  assert.ok(comment.terminalNodes.includes("end_rejected"));
});
