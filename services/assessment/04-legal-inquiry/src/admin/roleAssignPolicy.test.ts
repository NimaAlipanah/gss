import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertRoleAssignable, availableRolesFor } from "./roleAssignPolicy";

describe("roleAssignPolicy", () => {
  it("allows public + staff together", () => {
    assert.doesNotThrow(() =>
      assertRoleAssignable(["apps.legal-inquiry.roles.legal-inquiry:cultural"], "apps.legal-inquiry.roles.legal-inquiry:expert"),
    );
  });

  it("blocks second public role", () => {
    assert.throws(
      () => assertRoleAssignable(["apps.legal-inquiry.roles.legal-inquiry:cultural"], "roles.student"),
      /عمومی/,
    );
  });

  it("blocks expert when director exists", () => {
    assert.throws(
      () =>
        assertRoleAssignable(
          ["apps.legal-inquiry.roles.legal-inquiry:director"],
          "apps.legal-inquiry.roles.legal-inquiry:expert",
        ),
      /کارشناس\/مدیرکل/,
    );
  });

  it("blocks admin branches", () => {
    assert.throws(
      () => assertRoleAssignable([], "apps.legal-inquiry.roles.legal-inquiry:app-manager"),
      /مدیر سیستم/,
    );
    assert.throws(() => assertRoleAssignable([], "roles.admin"), /مدیر سیستم/);
  });

  it("availableRoles excludes clashes", () => {
    const keys = availableRolesFor(["apps.legal-inquiry.roles.legal-inquiry:expert"]).map((r) => r.key);
    assert.ok(keys.includes("cultural"));
    assert.ok(keys.includes("auditor"));
    assert.ok(!keys.includes("director"));
    assert.ok(!keys.includes("expert"));
    assert.ok(!keys.includes("expert-province"));
  });
});
