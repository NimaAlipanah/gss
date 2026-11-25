import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../src/common/errors";
import { metaOf } from "../src/common/request";
import { CryptoService } from "../src/common/crypto.service";
import { assertProductionConfig } from "../src/config";
import { mapGatewayRole } from "../src/auth/gateway-role";
import {
  MockDocumentConverter,
  MockHrmClient,
  MockMalwareScanner,
  MockNotificationChannel,
  MockPargarClient,
  MockSignatureProvider,
  MockSsoProvider,
  channels,
} from "../src/integration/adapters";

const GATEWAY_KEYS = [
  "apps.legal-inquiry.roles.legal-inquiry:director",
  "apps.legal-inquiry.roles.legal-inquiry:expert-province",
  "apps.legal-inquiry.roles.legal-inquiry:expert",
  "apps.legal-inquiry.roles.legal-inquiry:app-manager",
  "apps.legal-inquiry.roles.legal-inquiry:auditor",
  "apps.legal-inquiry.roles.legal-inquiry:cultural",
  "roles.student",
  "roles.admin",
];

describe("gateway role table", () => {
  it("maps every known role token and ignores the branch after @", () => {
    for (const key of GATEWAY_KEYS) {
      const mapped = mapGatewayRole({ activeRole: `${key}@IR2O2`, province: "اصفهان" });
      assert.ok(mapped.role, key);
      if (!key.includes("expert-province")) assert.equal(mapped.province, null, key);
      else assert.equal(mapped.province, "اصفهان", key);
    }
    assert.equal(mapGatewayRole({ activeRole: "apps.legal-inquiry.roles.legal-inquiry:cultural" }).role, "CULTURAL");
    assert.equal(mapGatewayRole({ activeRole: "roles.student" }).role, "STUDENT");
    assert.equal(mapGatewayRole({ activeRole: "apps.legal-inquiry.roles.legal-inquiry:app-manager" }).role, "ADMIN");
    assert.equal(mapGatewayRole({}).role, "CULTURAL");
    // بدون activeRole: cultural بر نقش بالاتر مقدم است (ورود پیش‌فرض کاربر عادی / ای‌پی)
    assert.equal(
      mapGatewayRole({ roles: ["apps.legal-inquiry.roles.legal-inquiry:cultural", "apps.legal-inquiry.roles.legal-inquiry:director"] }).role,
      "CULTURAL",
    );
    // رشته‌های قدیمی بدون «:» دیگر شناخته نمی‌شوند (الگوی سامانهٔ جدید).
    assert.equal(mapGatewayRole({ activeRole: "apps.legal-inquiry.roles.director" }).role, "CULTURAL");
  });
});

describe("crypto, request meta, and production config", () => {
  it("round-trips a national code and rejects a short key", () => {
    const crypto = new CryptoService();
    const payload = crypto.encrypt("0084571234");
    assert.equal(crypto.decrypt(payload), "0084571234");
    assert.equal(crypto.decrypt(""), "");
    assert.equal(crypto.decrypt("broken"), "");
    assert.equal(crypto.blindIndex("۰۰۸۴۵۷۱۲۳۴"), crypto.blindIndex("0084571234"));
    assert.notEqual(crypto.blindIndex("0084571234"), crypto.blindIndex("0084571235"));
    const previous = process.env.DATA_KEY_HEX;
    process.env.DATA_KEY_HEX = "abcd";
    assert.throws(() => new CryptoService(), /هگز/);
    if (previous == null) delete process.env.DATA_KEY_HEX;
    else process.env.DATA_KEY_HEX = previous;
  });

  it("prefers If-Match over the body version", () => {
    const req = {
      header(name: string) {
        const headers: Record<string, string> = {
          "if-match": '"7"',
          "x-forwarded-for": "10.1.1.9, 10.0.0.1",
          "user-agent": "cov",
          "idempotency-key": "key-1",
        };
        return headers[name];
      },
      ip: "127.0.0.1",
      correlationId: "cid-1",
    };
    const meta = metaOf(req as never, { rowVersion: 3 });
    assert.equal(meta.rowVersion, 7);
    assert.equal(meta.ip, "10.1.1.9");
    assert.equal(meta.correlationId, "cid-1");
    assert.equal(meta.idempotencyKey, "key-1");
    assert.equal(meta.userAgent, "cov");
    const fallback = metaOf({ header: () => undefined, ip: "127.0.0.1" } as never, { rowVersion: 3 });
    assert.equal(fallback.rowVersion, 3);
  });

  it("names each missing production secret", () => {
    const good = {
      NODE_ENV: "production",
      AUTH_MODE: "sso",
      JWT_SECRET: "replaced-jwt-secret-not-the-dev-value",
      DATA_KEY_HEX: "1111111111111111111111111111111111111111111111111111111111111111",
      BLIND_KEY_HEX: "2222222222222222222222222222222222222222222222222222222222222222",
      PARGAR_API_KEY: "replaced-pargar-key",
    };
    for (const key of ["JWT_SECRET", "DATA_KEY_HEX", "BLIND_KEY_HEX", "PARGAR_API_KEY"] as const) {
      assert.throws(() => assertProductionConfig({ ...good, [key]: "" }), new RegExp(key));
    }
    assert.doesNotThrow(() => assertProductionConfig({ NODE_ENV: "test" }));
  });

  it("carries status and code on a domain error", () => {
    const error = new DomainError("نشد", 409, "VERSION", { rowVersion: 4 });
    assert.equal(error.status, 409);
    assert.equal(error.code, "VERSION");
    assert.equal(error.extra?.rowVersion, 4);
    assert.equal(error.message, "نشد");
  });
});

describe("local integration adapters", () => {
  it("keeps mock boundaries explicit", async () => {
    const sso = new MockSsoProvider();
    assert.equal(await sso.resolve("ab"), null);
    assert.equal((await sso.resolve(" Cultural "))?.username, "cultural");
    const signed = await new MockSignatureProvider().sign({
      inquiryId: "i",
      responseId: "r",
      signerId: "u",
      textHash: "h",
    });
    assert.equal(signed.provider, "mock-pki");
    assert.equal(signed.algorithm, "MOCK-SHA256");
    const hrm = await new MockHrmClient().getPersonnel("1234567890");
    assert.equal(hrm.personnelCode, "123456");
    assert.equal(await new MockMalwareScanner().scan("eicar.pdf"), "INFECTED");
    assert.equal(await new MockMalwareScanner().scan("letter.pdf"), "CLEAN");
    assert.equal((await new MockDocumentConverter().toPdf("pdf")).status, "skipped");
    assert.equal((await new MockDocumentConverter().toPdf("docx")).status, "queued");
    const sms = await new MockNotificationChannel("SMS").send({ to: "1", title: "t", body: "b" });
    assert.equal(sms.detail, "mock-sms");
    assert.equal((await channels.EMAIL.send({ to: "a", title: "t", body: "b" })).ok, true);
    const previous = process.env.PARGAR_FORCE_FAIL;
    process.env.PARGAR_FORCE_FAIL = "true";
    await assert.rejects(() => new MockPargarClient().send({
      inquiryId: "i",
      trackingCode: "INQ-1",
      title: "t",
      summary: "s",
      letterDate: "1404/01/01",
    }), /پرگار/);
    if (previous == null) delete process.env.PARGAR_FORCE_FAIL;
    else process.env.PARGAR_FORCE_FAIL = previous;
    const letter = await new MockPargarClient().send({
      inquiryId: "i",
      trackingCode: "INQ-9",
      title: "t",
      summary: "s",
      letterDate: "1404/01/01",
    });
    assert.equal(letter.letterNo, "PG-9");
  });
});
