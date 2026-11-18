import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  capabilities,
  fieldAccess,
  slaLevel,
  transition,
  transitionComment,
  type InquiryStatus,
} from "./domain";

const expert = "EXPERT" as const;
const director = "DIRECTOR" as const;
const system = "SYSTEM" as const;

describe("inquiry state machine", () => {
  it("accepts a submitted inquiry into review", () => {
    const r = transition("SUBMITTED", { type: "ACCEPT" }, expert);
    assert.deepEqual(r, { ok: true, to: "IN_REVIEW" });
  });

  it("rejects a submitted inquiry with a reason", () => {
    const r = transition(
      "SUBMITTED",
      { type: "REJECT_INITIAL", reasonCode: "OUT_OF_SCOPE", note: "خارج از وظایف اداره کل است" },
      expert,
    );
    assert.equal(r.ok && r.to, "REJECTED");
  });

  it("refuses an initial rejection without a reason", () => {
    const r = transition("SUBMITTED", { type: "REJECT_INITIAL", note: "توضیح کافی است" }, expert);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "REASON_REQUIRED");
  });

  it("refuses director approval from the submitted state", () => {
    const r = transition("SUBMITTED", { type: "APPROVE", isAuthor: false }, director);
    assert.equal(r.ok, false);
  });

  it("sends a reviewed inquiry for approval when a legal reference exists", () => {
    const r = transition(
      "IN_REVIEW",
      { type: "SUBMIT_FOR_APPROVAL", responseLength: 80, hasLegalReference: true },
      expert,
    );
    assert.equal(r.ok && r.to, "PENDING_APPROVAL");
  });

  it("blocks submission without a legal reference (BRR-02)", () => {
    const r = transition(
      "IN_REVIEW",
      { type: "SUBMIT_FOR_APPROVAL", responseLength: 80, hasLegalReference: false },
      expert,
    );
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "LEGAL_REFERENCE_REQUIRED");
  });

  it("blocks a short response", () => {
    const r = transition(
      "IN_REVIEW",
      { type: "SUBMIT_FOR_APPROVAL", responseLength: 10, hasLegalReference: true },
      expert,
    );
    assert.equal(r.ok, false);
  });

  it("does not accept an inquiry that is already in review", () => {
    assert.equal(transition("IN_REVIEW", { type: "ACCEPT" }, expert).ok, false);
  });

  it("approves only by the director and not by the author", () => {
    assert.equal(transition("PENDING_APPROVAL", { type: "APPROVE", isAuthor: false }, director).ok, true);
    const sod = transition("PENDING_APPROVAL", { type: "APPROVE", isAuthor: true }, director);
    assert.equal(sod.ok, false);
    if (!sod.ok) assert.equal(sod.code, "SEGREGATION_OF_DUTIES");
    assert.equal(transition("PENDING_APPROVAL", { type: "APPROVE", isAuthor: false }, expert).ok, false);
  });

  it("returns a case to the expert with a mandatory note", () => {
    const ok = transition(
      "PENDING_APPROVAL",
      { type: "RETURN", reasonCode: "NEEDS_REVISION", note: "منبع قانونی را دقیق‌تر کنید" },
      director,
    );
    assert.equal(ok.ok && ok.to, "RETURNED");
    const missing = transition(
      "PENDING_APPROVAL",
      { type: "RETURN", reasonCode: "NEEDS_REVISION", note: "کوتاه" },
      director,
    );
    assert.equal(missing.ok, false);
  });

  it("allows a distinct final rejection by the director", () => {
    const r = transition(
      "PENDING_APPROVAL",
      { type: "REJECT_FINAL", reasonCode: "INSUFFICIENT_DOCS", note: "مستندات کافی ارائه نشده است" },
      director,
    );
    assert.equal(r.ok && r.to, "REJECTED");
  });

  it("resubmits a returned inquiry", () => {
    const r = transition(
      "RETURNED",
      { type: "SUBMIT_FOR_APPROVAL", responseLength: 90, hasLegalReference: true },
      expert,
    );
    assert.equal(r.ok && r.to, "PENDING_APPROVAL");
  });

  it("publishes only from approved and only by the system", () => {
    assert.equal(transition("APPROVED", { type: "PUBLISH" }, system).ok && true, true);
    const byExpert = transition("APPROVED", { type: "PUBLISH" }, expert);
    assert.equal(byExpert.ok, false);
    if (!byExpert.ok) assert.equal(byExpert.code, "FORBIDDEN");
    const early = transition("PENDING_APPROVAL", { type: "PUBLISH" }, system);
    assert.equal(early.ok, false);
    if (!early.ok) assert.equal(early.code, "PUBLISH_GUARD");
  });

  it("expires active cases by the system only", () => {
    for (const status of ["SUBMITTED", "IN_REVIEW", "PENDING_APPROVAL", "RETURNED"] as InquiryStatus[]) {
      const r = transition(status, { type: "EXPIRE" }, system);
      assert.equal(r.ok && r.to, "EXPIRED", status);
    }
    assert.equal(transition("PUBLISHED", { type: "EXPIRE" }, system).ok, false);
    assert.equal(transition("IN_REVIEW", { type: "EXPIRE" }, director).ok, false);
  });

  it("locks rejected, expired and published cases", () => {
    for (const status of ["REJECTED", "EXPIRED", "PUBLISHED"] as InquiryStatus[]) {
      const r = transition(status, { type: "ACCEPT" }, expert);
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.code, "LOCKED");
    }
  });
});

describe("comment state machine", () => {
  it("follows the two-level comment path", () => {
    assert.equal(transitionComment("PENDING_EXPERT", "EXPERT_APPROVE", "EXPERT").ok, true);
    assert.equal(transitionComment("PENDING_EXPERT", "REFER", "EXPERT").to, "PENDING_MANAGER");
    const rejected = transitionComment("PENDING_EXPERT", "EXPERT_REJECT", "EXPERT", "مغایر با شئون اداری است");
    assert.equal(rejected.to, "REJECTED");
    assert.equal(transitionComment("PENDING_MANAGER", "MANAGER_APPROVE", "DIRECTOR").to, "APPROVED");
    assert.equal(transitionComment("PENDING_MANAGER", "MANAGER_APPROVE", "EXPERT").ok, false);
    assert.equal(transitionComment("APPROVED", "EXPERT_REJECT", "EXPERT", "دیر شده").ok, false);
  });
});

describe("field-level access", () => {
  const base = { isAssignee: true, responseLocked: false };

  it("hides the draft response from the applicant", () => {
    assert.equal(
      fieldAccess({ role: "CULTURAL", field: "responseText", status: "IN_REVIEW", ...base }),
      "hidden",
    );
  });

  it("shows the published response to the applicant", () => {
    assert.equal(
      fieldAccess({ role: "CULTURAL", field: "responseText", status: "PUBLISHED", ...base, isAssignee: false }),
      "read",
    );
  });

  it("shows the rejection reason to the applicant only after rejection", () => {
    assert.equal(fieldAccess({ role: "STUDENT", field: "rejectReason", status: "REJECTED", ...base, isAssignee: false }), "read");
    assert.equal(fieldAccess({ role: "STUDENT", field: "rejectReason", status: "IN_REVIEW", ...base, isAssignee: false }), "hidden");
  });

  it("hides the return note from the applicant", () => {
    assert.equal(fieldAccess({ role: "CULTURAL", field: "returnNote", status: "RETURNED", ...base, isAssignee: false }), "hidden");
  });

  it("lets the assignee edit the response only before referral", () => {
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "responseText", status: "IN_REVIEW", ...base }), "write");
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "responseText", status: "RETURNED", ...base }), "write");
    assert.equal(
      fieldAccess({ role: "LEGAL_EXPERT", field: "responseText", status: "PENDING_APPROVAL", ...base }),
      "read",
    );
    assert.equal(
      fieldAccess({ role: "LEGAL_EXPERT", field: "responseText", status: "IN_REVIEW", ...base, responseLocked: true }),
      "read",
    );
    assert.equal(
      fieldAccess({ role: "LEGAL_EXPERT", field: "responseText", status: "IN_REVIEW", ...base, isAssignee: false }),
      "read",
    );
  });

  it("does not let the expert rewrite the applicant text", () => {
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "title", status: "IN_REVIEW", ...base }), "read");
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "description", status: "SUBMITTED", ...base }), "read");
  });

  it("keeps the director on read for the response and write for the return note", () => {
    assert.equal(
      fieldAccess({ role: "DIRECTOR_GENERAL", field: "responseText", status: "PENDING_APPROVAL", ...base, isAssignee: false }),
      "read",
    );
    assert.equal(
      fieldAccess({ role: "DIRECTOR_GENERAL", field: "returnNote", status: "PENDING_APPROVAL", ...base, isAssignee: false }),
      "write",
    );
    assert.equal(
      fieldAccess({ role: "DIRECTOR_GENERAL", field: "legalReferences", status: "PENDING_APPROVAL", ...base, isAssignee: false }),
      "read",
    );
  });

  it("hides inquiry content from the system administrator", () => {
    assert.equal(fieldAccess({ role: "ADMIN", field: "title", status: "PUBLISHED", ...base, isAssignee: false }), "hidden");
    assert.equal(fieldAccess({ role: "ADMIN", field: "responseText", status: "PUBLISHED", ...base, isAssignee: false }), "hidden");
    assert.equal(fieldAccess({ role: "ADMIN", field: "applicantContact", status: "SUBMITTED", ...base, isAssignee: false }), "hidden");
    assert.equal(fieldAccess({ role: "AUDITOR", field: "description", status: "IN_REVIEW", ...base, isAssignee: false }), "read");
  });

  it("keeps system fields read-only for every role", () => {
    for (const field of ["trackingCode", "status", "sla", "revisionCount"] as const) {
      assert.equal(fieldAccess({ role: "DIRECTOR_GENERAL", field, status: "PENDING_APPROVAL", ...base }), "read");
      assert.equal(fieldAccess({ role: "ADMIN", field, status: "SUBMITTED", ...base }), "read");
      assert.equal(fieldAccess({ role: "CULTURAL", field, status: "SUBMITTED", ...base }), field === "revisionCount" ? "hidden" : "read");
    }
  });

  it("shows personnel data only to the expert and the signature action only to the director", () => {
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "hrm", status: "IN_REVIEW", ...base }), "read");
    assert.equal(fieldAccess({ role: "DIRECTOR_GENERAL", field: "hrm", status: "PENDING_APPROVAL", ...base }), "read");
    assert.equal(fieldAccess({ role: "CULTURAL", field: "hrm", status: "PUBLISHED", ...base }), "hidden");
    assert.equal(
      fieldAccess({ role: "DIRECTOR_GENERAL", field: "signature", status: "PENDING_APPROVAL", ...base }),
      "write",
    );
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "signature", status: "PENDING_APPROVAL", ...base }), "read");
  });
});

describe("capabilities", () => {
  const base = {
    isAssignee: false,
    assignedExpertId: null as string | null,
    inScope: true,
    isAuthor: false,
    responseLocked: false,
    archived: false,
    authenticated: true,
  };

  it("lets an expert accept or reject only the incoming queue", () => {
    const cap = capabilities({ role: "LEGAL_EXPERT", status: "SUBMITTED", ...base });
    assert.equal(cap.accept, true);
    assert.equal(cap.rejectInitial, false);
    assert.equal(cap.editResponse, false);
    const taken = capabilities({
      role: "LEGAL_EXPERT",
      status: "SUBMITTED",
      ...base,
      assignedExpertId: "other",
    });
    assert.equal(taken.accept, false);
  });

  it("lets only the director decide a pending case, and not if they authored it", () => {
    const cap = capabilities({ role: "DIRECTOR_GENERAL", status: "PENDING_APPROVAL", ...base });
    assert.equal(cap.approve, true);
    assert.equal(cap.returnForFix, true);
    assert.equal(cap.rejectFinal, true);
    const author = capabilities({ role: "DIRECTOR_GENERAL", status: "PENDING_APPROVAL", ...base, isAuthor: true });
    assert.equal(author.approve, false);
    const expert = capabilities({ role: "LEGAL_EXPERT", status: "PENDING_APPROVAL", ...base, isAssignee: true });
    assert.equal(expert.approve, false);
    assert.equal(expert.editResponse, false);
  });

  it("allows comments and ratings only on published inquiries", () => {
    assert.equal(capabilities({ role: "CULTURAL", status: "PUBLISHED", ...base }).comment, true);
    assert.equal(capabilities({ role: "CULTURAL", status: "IN_REVIEW", ...base }).comment, false);
    assert.equal(capabilities({ role: "CULTURAL", status: "PUBLISHED", ...base }).rate, true);
    assert.equal(capabilities({ role: "ADMIN", status: "PUBLISHED", ...base }).comment, false);
  });
});

describe("sla bands", () => {
  const now = new Date("2026-11-13T12:00:00Z");
  it("paints the remaining-day bands from chapter 10", () => {
    const days = (n: number) => new Date(now.getTime() - n * 86_400_000);
    assert.equal(slaLevel(days(1), "IN_REVIEW", 30, now), "ok");
    assert.equal(slaLevel(days(20), "IN_REVIEW", 30, now), "yellow");
    assert.equal(slaLevel(days(26), "PENDING_APPROVAL", 30, now), "red");
    assert.equal(slaLevel(days(31), "SUBMITTED", 30, now), "expired");
    assert.equal(slaLevel(days(40), "PUBLISHED", 30, now), "closed");
  });
});
