import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { logoutSession } from "./logoutSession";

describe("logoutSession", () => {
  it("always POSTs SSO logout with credentials include and clears storage", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    let token: string | null = "mock-jwt";
    const result = await logoutSession({
      getToken: () => token,
      clearSession: () => {
        token = null;
      },
      ssoLogoutUrl: "/api/v1/sso/logout",
      localLogoutUrl: "/api/auth/logout",
      fetchImpl: (async (url, init) => {
        calls.push({ url: String(url), init: init ?? {} });
        return new Response(null, { status: 204 });
      }) as typeof fetch,
    });
    assert.equal(result.clearedLocal, true);
    assert.equal(result.ssoRequested, true);
    assert.equal(result.localRequested, true);
    assert.equal(token, null);
    assert.equal(calls.length, 2);
    const sso = calls.find((c) => c.url === "/api/v1/sso/logout");
    assert.ok(sso);
    assert.equal(sso!.init.method, "POST");
    assert.equal(sso!.init.credentials, "include");
    const local = calls.find((c) => c.url === "/api/auth/logout");
    assert.ok(local);
    assert.equal((local!.init.headers as Record<string, string>).Authorization, "Bearer mock-jwt");
  });

  it("mock-only empty token still hits SSO logout and clears", async () => {
    const calls: string[] = [];
    let cleared = false;
    await logoutSession({
      getToken: () => null,
      clearSession: () => {
        cleared = true;
      },
      ssoLogoutUrl: "/api/v1/sso/logout",
      localLogoutUrl: "/api/auth/logout",
      fetchImpl: (async (url) => {
        calls.push(String(url));
        return new Response(null, { status: 401 });
      }) as typeof fetch,
    });
    assert.equal(cleared, true);
    assert.deepEqual(calls, ["/api/v1/sso/logout"]);
  });
});
