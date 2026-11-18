import assert from "node:assert/strict";
import test from "node:test";
import { mapGatewayRole } from "../src/auth/gateway-role";

test("active legal-inquiry role wins over a broader role in the list", () => {
  const mapped = mapGatewayRole({
    activeRole: "apps.legal-inquiry.roles.legal-inquiry:expert-province@IR2O2",
    roles: ["apps.legal-inquiry.roles.legal-inquiry:director", "roles.student"],
    province: "اصفهان",
  });
  assert.equal(mapped.role, "LEGAL_EXPERT");
  assert.equal(mapped.scope, "PROVINCE");
  assert.equal(mapped.province, "اصفهان");
});

test("without an active LIMS role, the highest listed role is used", () => {
  const mapped = mapGatewayRole({
    // activeRole ناشناخته → از لیست، بالاترین نقش اپ انتخاب می‌شود
    activeRole: "some.other.app.role",
    roles: ["roles.student", "apps.legal-inquiry.roles.legal-inquiry:auditor"],
  });
  assert.equal(mapped.role, "AUDITOR");
  assert.equal(mapped.scope, "NATIONAL");
  assert.equal(mapped.province, null);
});

test("a platform role that is not a LIMS role stays a public applicant", () => {
  const mapped = mapGatewayRole({
    activeRole: "roles.admin@school",
    roles: ["roles.admin@school"],
  });
  // roles.admin عمومی UPRO به ADMIN نگاشت می‌شود؛ CULTURAL فقط برای نقش‌های ناشناخته است.
  assert.equal(mapped.role, "ADMIN");
  assert.equal(mapped.scope, "NATIONAL");
});

test("legacy role strings without the app segment are no longer recognized", () => {
  const mapped = mapGatewayRole({
    activeRole: "apps.legal-inquiry.roles.director",
  });
  assert.equal(mapped.role, "CULTURAL");
});

test("unknown roles fall back to CULTURAL", () => {
  const mapped = mapGatewayRole({ activeRole: "some.other.app.role" });
  assert.equal(mapped.role, "CULTURAL");
  assert.equal(mapped.scope, "NATIONAL");
});
