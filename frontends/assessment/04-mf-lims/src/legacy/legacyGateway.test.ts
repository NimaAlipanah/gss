import assert from "node:assert/strict";
import test from "node:test";
import { toGatewayPath, withApiCredentials } from "./legacyGateway";

test("prototype /api calls keep the gateway prefix", () => {
  assert.equal(toGatewayPath("/api/inquiries"), "/api/v1/legal-inquiry/inquiries");
  assert.equal(toGatewayPath("/api/auth/login"), "/api/v1/legal-inquiry/auth/login");
  assert.equal(toGatewayPath("/dashboard"), "/dashboard");
});

test("full gateway paths and SSO paths are not double-prefixed", () => {
  // SSO — سرویس جدا روی Gateway؛ نباید پیشوند legal-inquiry بگیرد
  assert.equal(toGatewayPath("/api/v1/sso/me/legal-inquiry/visible-sections"), "/api/v1/sso/me/legal-inquiry/visible-sections");
  assert.equal(toGatewayPath("/api/v1/sso/login"), "/api/v1/sso/login");
  // مسیرهای از پیش کامل‌شده هم دوباره پیشوند نمی‌گیرند
  assert.equal(toGatewayPath("/api/v1/legal-inquiry/inquiries"), "/api/v1/legal-inquiry/inquiries");
});

test("API fetches default to credentials include for cookie session", () => {
  assert.equal(withApiCredentials("/api/v1/legal-inquiry/inquiries")?.credentials, "include");
  assert.equal(withApiCredentials("/api/v1/sso/me")?.credentials, "include");
  assert.equal(withApiCredentials("/dashboard"), undefined);
  assert.equal(
    withApiCredentials("/api/faq", { credentials: "omit" })?.credentials,
    "omit",
  );
});
