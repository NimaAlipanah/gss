import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  resolveSessionUser,
  shouldClearMockTokenAfterSso,
  type SessionUserLite,
} from "./authSessionResolve";

const mockUser: SessionUserLite = {
  id: "1",
  username: "demo",
  fullName: "Demo",
  role: "ADMIN",
  scope: "NATIONAL",
  province: null,
  orgUnit: null,
};

const ssoUser: SessionUserLite = {
  ...mockUser,
  id: "sso",
  username: "sso",
  fullName: "SSO",
};

describe("resolveSessionUser", () => {
  it("prefers SSO when ok", () => {
    assert.equal(
      resolveSessionUser({
        ssoUser,
        ssoOk: true,
        mockEnabled: true,
        mockToken: "t",
        mockUser,
      }),
      ssoUser,
    );
  });

  it("keeps mock only when enabled + token + local", () => {
    assert.equal(
      resolveSessionUser({
        ssoUser: null,
        ssoOk: false,
        mockEnabled: true,
        mockToken: "t",
        mockUser,
      }),
      mockUser,
    );
  });

  it("clears when SSO fails and mock off", () => {
    assert.equal(
      resolveSessionUser({
        ssoUser: null,
        ssoOk: false,
        mockEnabled: false,
        mockToken: "t",
        mockUser,
      }),
      null,
    );
  });

  it("clears stale local without mock token", () => {
    assert.equal(
      resolveSessionUser({
        ssoUser: null,
        ssoOk: false,
        mockEnabled: true,
        mockToken: null,
        mockUser,
      }),
      null,
    );
  });
});

describe("shouldClearMockTokenAfterSso", () => {
  it("drops leftover mock JWT when Gateway/SSO session wins", () => {
    assert.equal(shouldClearMockTokenAfterSso({ ssoOk: true, ssoUser }), true);
  });

  it("keeps mock token when SSO absent so intentional DEV login still works", () => {
    assert.equal(shouldClearMockTokenAfterSso({ ssoOk: false, ssoUser: null }), false);
    assert.equal(shouldClearMockTokenAfterSso({ ssoOk: true, ssoUser: null }), false);
  });
});
