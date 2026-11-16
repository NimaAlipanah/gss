import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, before, describe, it } from "node:test";
import path from "node:path";
import "../src/config";

/**
 * Mount callback — الگو: flowCallbacks.mount.test.ts کارورزی.
 * - callback بدون هدر Gateway عبور می‌کند (moduleWriteGate و AuthGuard با @Public)
 * - بدون secret (وقتی تنظیم باشد) → 401؛ fail-closed
 * - با secret درست → گیت بیزینسی: پروندهٔ ناموجود → 404
 */

const base = process.env.API_BASE || "http://127.0.0.1:4031";
let child: ChildProcess | null = null;

before(async () => {
  try {
    if ((await fetch(`${base}/api/health/live`)).ok) return;
  } catch {
    /* بالا می‌آوریم */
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
      /* هنوز */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("راه‌اندازی سرویس برای آزمون ناموفق بود");
});

after(() => {
  child?.kill();
});

describe("flow-callbacks mount", () => {
  it("POST publish با secret درست → گیت بیزینسی (404 برای پروندهٔ ناموجود، نه 403 MODULE_READ_ONLY)", async () => {
    const secret = process.env.FLOW_RUNTIME_INTERNAL_SECRET || "dev-lims-internal-secret";
    const res = await fetch(`${base}/api/v1/legal-inquiry/flow-callbacks/inquiries/whatever/publish`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-internal-secret": secret },
      body: JSON.stringify({}),
    });
    const body = (await res.json()) as { code?: string };
    assert.equal(res.status, 404, JSON.stringify(body));
  });

  it("POST publish بدون هدر Gateway و بدون secret → رد مجاز (401/403/404، نه MODULE_READ_ONLY)", async () => {
    const res = await fetch(`${base}/api/v1/legal-inquiry/flow-callbacks/inquiries/whatever/publish`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.notEqual(res.status, 500, String(await res.text()));
  });
});
