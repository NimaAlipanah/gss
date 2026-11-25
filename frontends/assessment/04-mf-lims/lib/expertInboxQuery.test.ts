import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildExpertInboxQuery, EXPERT_INBOX_ALL_STATUS } from "./expertInboxQuery";

describe("buildExpertInboxQuery", () => {
  it("جدید uses queue=incoming not bare status=SUBMITTED", () => {
    const qs = buildExpertInboxQuery({ tab: "incoming", page: 1, q: "" });
    const params = new URLSearchParams(qs);
    assert.equal(params.get("queue"), "incoming");
    assert.equal(params.get("status"), null);
  });

  it("همه keeps multi-status without incoming queue", () => {
    const params = new URLSearchParams(buildExpertInboxQuery({ tab: "all" }));
    assert.equal(params.get("status"), EXPERT_INBOX_ALL_STATUS);
    assert.equal(params.get("queue"), null);
  });

  it("در حال بررسی is IN_REVIEW (own work via BE expert scope)", () => {
    const params = new URLSearchParams(buildExpertInboxQuery({ tab: "in_review", page: 2 }));
    assert.equal(params.get("status"), "IN_REVIEW");
    assert.equal(params.get("queue"), null);
    assert.equal(params.get("page"), "2");
  });

  it("بازگشتی is RETURNED", () => {
    const params = new URLSearchParams(buildExpertInboxQuery({ tab: "returned" }));
    assert.equal(params.get("status"), "RETURNED");
  });
});
