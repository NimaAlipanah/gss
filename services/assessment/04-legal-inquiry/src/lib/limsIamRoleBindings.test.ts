import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CANONICAL_LIMS_IAM_FLOW_BINDINGS,
  canonicalizeLimsIamRoleKey,
  isShortenedLimsIamRoleKey,
  mergeCanonicalIamRoleBindings,
  resolveIamRoleToFlowRole,
} from "./limsIamRoleBindings";

const UPRO_BRANCHES = [
  "apps.legal-inquiry.roles.legal-inquiry:app-manager",
  "apps.legal-inquiry.roles.legal-inquiry:director",
  "apps.legal-inquiry.roles.legal-inquiry:expert",
  "apps.legal-inquiry.roles.legal-inquiry:expert-province",
  "apps.legal-inquiry.roles.legal-inquiry:auditor",
  "apps.legal-inquiry.roles.legal-inquiry:cultural",
] as const;

describe("canonicalizeLimsIamRoleKey", () => {
  it("rewrites shortened keys to legal-inquiry:leaf", () => {
    assert.equal(
      canonicalizeLimsIamRoleKey("apps.legal-inquiry.roles.expert"),
      "apps.legal-inquiry.roles.legal-inquiry:expert",
    );
    assert.equal(isShortenedLimsIamRoleKey("apps.legal-inquiry.roles.expert"), true);
  });

  it("keeps UPRO/FE keys unchanged", () => {
    for (const branch of UPRO_BRANCHES) {
      assert.equal(canonicalizeLimsIamRoleKey(branch), branch);
      assert.equal(isShortenedLimsIamRoleKey(branch), false);
    }
  });
});

describe("resolveIamRoleToFlowRole", () => {
  it("maps each UPRO branch to expected flow role", () => {
    const bindings = mergeCanonicalIamRoleBindings({});
    assert.equal(resolveIamRoleToFlowRole(bindings, "apps.legal-inquiry.roles.legal-inquiry:director"), "DIRECTOR_GENERAL");
    assert.equal(resolveIamRoleToFlowRole(bindings, "apps.legal-inquiry.roles.legal-inquiry:expert"), "LEGAL_EXPERT");
    assert.equal(
      resolveIamRoleToFlowRole(bindings, "apps.legal-inquiry.roles.legal-inquiry:expert-province@IR2O2"),
      "LEGAL_EXPERT",
    );
    assert.equal(resolveIamRoleToFlowRole(bindings, "apps.legal-inquiry.roles.legal-inquiry:app-manager"), "ADMIN");
    assert.equal(resolveIamRoleToFlowRole(bindings, "apps.legal-inquiry.roles.legal-inquiry:auditor"), "AUDITOR");
    assert.equal(resolveIamRoleToFlowRole(bindings, "apps.legal-inquiry.roles.legal-inquiry:cultural"), "APPLICANT");
    assert.equal(resolveIamRoleToFlowRole(bindings, "roles.admin"), "APPLICANT");
    assert.equal(resolveIamRoleToFlowRole(bindings, "roles.student"), "APPLICANT");
  });

  it("resolves shortened published keys via canonicalize (no EXPERT typo)", () => {
    const bindings = mergeCanonicalIamRoleBindings({
      "apps.legal-inquiry.roles.expert": "LEGAL_EXPERT",
    });
    assert.equal(bindings["apps.legal-inquiry.roles.legal-inquiry:expert"], "LEGAL_EXPERT");
    assert.equal(bindings["apps.legal-inquiry.roles.expert"], undefined);
    assert.equal(resolveIamRoleToFlowRole(bindings, "apps.legal-inquiry.roles.expert"), "LEGAL_EXPERT");
  });

  it("guards regression: catalog must expose canonical keys not shortened", () => {
    const bindings = mergeCanonicalIamRoleBindings(CANONICAL_LIMS_IAM_FLOW_BINDINGS as Record<string, string>);
    for (const key of Object.keys(bindings)) {
      assert.equal(isShortenedLimsIamRoleKey(key), false, key);
    }
    for (const branch of UPRO_BRANCHES) {
      assert.ok(bindings[branch], `missing ${branch}`);
    }
  });
});
