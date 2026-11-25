/**
 * Track-by-code contract: owner-only.
 * Guest → 401; owner → 200 (statusLabel + timestamps); non-owner → 404 (no IDOR).
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import "../src/config";

const base = process.env.API_BASE || "http://127.0.0.1:4031";
const description = "شرح آزمون پیگیری مالک که از حداقل پنجاه نویسه عبور می‌کند تا ثبت معتبر شود.";
let child: ChildProcess | null = null;

before(async () => {
  try {
    if ((await fetch(`${base}/api/health/live`)).ok) return;
  } catch {
    /* start */
  }
  child = spawn("node", ["dist/main.js"], {
    cwd: path.resolve("."),
    env: { ...process.env, PORT: "4031", AUTH_MODE: "mock", SEED_ON_BOOT: "false", DISABLE_SCHEDULER: "true" },
    stdio: "ignore",
  });
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(`${base}/api/health/live`)).ok) return;
    } catch {
      /* wait */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("راه‌اندازی سرویس برای آزمون track ناموفق بود");
});

after(() => {
  child?.kill();
});

async function call(token: string | null, urlPath: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  const res = await fetch(`${base}${urlPath}`, { ...init, headers });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function login(username: string): Promise<string> {
  const res = await call(null, "/api/auth/login", { method: "POST", body: JSON.stringify({ username }) });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  return (res.data as { token: string }).token;
}

async function captcha() {
  const cap = await call(null, "/api/auth/captcha");
  const question = (cap.data as { question: string }).question;
  const digits = question.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).match(/\d+/g)!.map(Number);
  return { id: (cap.data as { id: string }).id, answer: String(digits[0] + digits[1]) };
}

describe("track-by-code owner-only contract", () => {
  it("guest 401, owner 200 public fields only, non-owner 404", async () => {
    const owner = await login("cultural");
    const stranger = await login("student");
    const code = await captcha();
    const created = await call(owner, "/api/inquiries", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "EMPLOYMENT",
        subject: `پیگیری مالک ${Date.now()}`,
        description,
        applicantType: "TEACHER",
        province: "تهران",
        contactEmail: "",
        captchaId: code.id,
        captchaAnswer: code.answer,
        confirmDuplicate: true,
        acknowledgeDifferent: true,
        differentReason: "پرونده آزمون پیگیری است و با پرسش‌های بانک یکی نیست.",
      }),
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const trackingCode = (created.data as { inquiry: { trackingCode: string } }).inquiry.trackingCode;

    const guest = await call(null, `/api/track/${trackingCode}`);
    assert.equal(guest.status, 401, JSON.stringify(guest.data));

    const mine = await call(owner, `/api/track/${trackingCode}`);
    assert.equal(mine.status, 200, JSON.stringify(mine.data));
    const body = mine.data as Record<string, unknown>;
    assert.equal(typeof body.statusLabel, "string");
    assert.ok(body.createdAt);
    assert.equal("nationalCode" in body, false);
    assert.equal("phone" in body, false);
    assert.equal("title" in body, false);
    assert.equal("description" in body, false);

    const foreign = await call(stranger, `/api/track/${trackingCode}`);
    assert.equal(foreign.status, 404, JSON.stringify(foreign.data));
  });
});
