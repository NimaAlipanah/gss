import assert from "node:assert/strict";
import test from "node:test";
import { mapGatewayRole } from "../src/auth/gateway-role";

test("active legal-inquiry role wins over a broader role in the list", () => {
  const mapped = mapGatewayRole({
    activeRole: "apps.legal-inquiry.roles.expert-province@IR2O2",
    roles: ["apps.legal-inquiry.roles.director", "roles.student"],
    province: "اصفهان",
  });
  assert.equal(mapped.role, "LEGAL_EXPERT");
  assert.equal(mapped.scope, "PROVINCE");
  assert.equal(mapped.province, "اصفهان");
});

test("without an active LIMS role, the highest listed role is used", () => {
  const mapped = mapGatewayRole({
    activeRole: "roles.admin@school",
    roles: ["roles.student", "apps.legal-inquiry.roles.auditor"],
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
  assert.equal(mapped.role, "PUBLIC");
  assert.equal(mapped.scope, "NATIONAL");
});
