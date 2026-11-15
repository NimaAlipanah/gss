import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertProductionConfig, mockLoginAllowed } from "../src/config";

const DEV = {
  NODE_ENV: "production",
  AUTH_MODE: "mock",
  JWT_SECRET: "dev-only-change-me-lims-jwt-secret-32b",
  DATA_KEY_HEX: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  BLIND_KEY_HEX: "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789",
  PARGAR_API_KEY: "dev-pargar-key",
};

describe("production config", () => {
  it("refuses mock login and the dev secrets", () => {
    assert.throws(() => assertProductionConfig(DEV), /پیکربندی تولید/);
  });

  it("accepts a production env with replaced secrets", () => {
    assert.doesNotThrow(() =>
      assertProductionConfig({
        NODE_ENV: "production",
        AUTH_MODE: "sso",
        JWT_SECRET: "replaced-jwt-secret-not-the-dev-value",
        DATA_KEY_HEX: "1111111111111111111111111111111111111111111111111111111111111111",
        BLIND_KEY_HEX: "2222222222222222222222222222222222222222222222222222222222222222",
        PARGAR_API_KEY: "replaced-pargar-key",
      }),
    );
  });

  it("enables mock login only outside production", () => {
    assert.equal(mockLoginAllowed({ AUTH_MODE: "mock", NODE_ENV: "development" }), true);
    assert.equal(mockLoginAllowed({ AUTH_MODE: "sso", NODE_ENV: "development" }), false);
    assert.equal(mockLoginAllowed({ AUTH_MODE: "mock", NODE_ENV: "production" }), false);
  });
});
