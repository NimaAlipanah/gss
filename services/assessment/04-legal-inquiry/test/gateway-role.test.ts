import assert from "node:assert/strict";
import test from "node:test";
import { mapGatewayRole } from "../src/auth/gateway-role";

test("active legal-inquiry role wins over a broader role in the list", () => {
  const mapped = mapGatewayRole({
    activeRole: "apps.legal-inquiry.roles.legal-inquiry:expert-province@IR2O2",
    roles: [
      "apps.legal-inquiry.roles.legal-inquiry:director",
      "apps.legal-inquiry.roles.legal-inquiry:expert-province@IR2O2",
      "roles.student",
    ],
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

test("without activeRole, cultural wins over higher roles (default applicant)", () => {
  const mapped = mapGatewayRole({
    activeRole: null,
    roles: [
      "apps.legal-inquiry.roles.legal-inquiry:director",
      "apps.legal-inquiry.roles.legal-inquiry:cultural",
      "apps.legal-inquiry.roles.legal-inquiry:expert",
    ],
  });
  assert.equal(mapped.role, "CULTURAL");
  assert.equal(mapped.scope, "NATIONAL");
});

test("forged activeRole not in session roles is ignored", () => {
  const mapped = mapGatewayRole({
    activeRole: "apps.legal-inquiry.roles.legal-inquiry:app-manager@IR2O2",
    roles: ["apps.legal-inquiry.roles.legal-inquiry:cultural@IR2O2O9zOq1Ot1"],
  });
  assert.equal(mapped.role, "CULTURAL");
});

test("active app-manager in roles list yields ADMIN", () => {
  const mapped = mapGatewayRole({
    activeRole: "apps.legal-inquiry.roles.legal-inquiry:app-manager@IR2O2",
    roles: [
      "apps.legal-inquiry.roles.legal-inquiry:cultural@IR2O2O9zOq1Ot1",
      "apps.legal-inquiry.roles.legal-inquiry:app-manager@IR2O2",
    ],
  });
  assert.equal(mapped.role, "ADMIN");
});

test("roles.admin maps to CULTURAL (temporary cultural stand-in)", () => {
  const mapped = mapGatewayRole({
    activeRole: "roles.admin@school",
    roles: ["roles.admin@school"],
  });
  assert.equal(mapped.role, "CULTURAL");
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
