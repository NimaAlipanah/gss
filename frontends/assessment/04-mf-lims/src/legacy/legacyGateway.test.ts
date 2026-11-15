import assert from "node:assert/strict";
import test from "node:test";
import { toGatewayPath } from "./legacyGateway";

test("prototype /api calls keep the gateway prefix", () => {
  assert.equal(toGatewayPath("/api/inquiries"), "/api/v1/legal-inquiry/inquiries");
  assert.equal(toGatewayPath("/api/auth/login"), "/api/v1/legal-inquiry/auth/login");
  assert.equal(toGatewayPath("/dashboard"), "/dashboard");
});
