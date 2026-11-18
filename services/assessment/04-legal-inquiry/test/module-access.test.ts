import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, before, describe, it } from "node:test";
import path from "node:path";

let child: ChildProcess | null = null;
const base = process.env.API_BASE || "http://127.0.0.1:4031";

before(async () => {
  try {
    const live = await fetch(`${base}/health`);
    const body = await live.json();
    if (live.ok && body.database === "up") return;
  } catch {
    /* start below */
  }
  child = spawn("node", ["dist/main.js"], {
    cwd: path.resolve("."),
    env: { ...process.env, PORT: "4031", AUTH_MODE: "mock", DISABLE_SCHEDULER: "true", SEED_ON_BOOT: "false" },
    stdio: "ignore",
  });
  for (let i = 0; i < 40; i++) {
    try {
      const live = await fetch(`${base}/health`);
      const body = await live.json();
      if (live.ok && body.database === "up") return;
    } catch {
      /* wait */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("راه‌اندازی سرویس برای آزمون ناموفق بود");
});

after(() => {
  child?.kill();
});

async function call(urlPath: string, init: RequestInit = {}, extra?: HeadersInit) {
  const headers = new Headers(init.headers);
  if (extra) new Headers(extra).forEach((value, key) => headers.set(key, value));
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  const res = await fetch(`${base}${urlPath}`, { ...init, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, data };
}

describe("gateway module write access", () => {
  it("reports PostgreSQL on the health check", async () => {
    const health = await call("/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.database, "up");
    assert.equal(health.data.service, "legal-inquiry");
  });

  it("stops a read-only auditor before the inquiry route", async () => {
    const blocked = await call(
      "/api/v1/legal-inquiry/inquiries",
      { method: "POST", body: JSON.stringify({ subject: "نباید ثبت شود" }) },
      {
        "x-user-id": "9001",
        "x-user-roles": "apps.legal-inquiry.roles.legal-inquiry:auditor",
        "x-active-role": "apps.legal-inquiry.roles.legal-inquiry:auditor",
      },
    );
    assert.equal(blocked.status, 403);
    assert.equal(blocked.data.code, "MODULE_READ_ONLY");
  });

  it("lets a cultural gateway role reach validation", async () => {
    const reached = await call(
      "/api/v1/legal-inquiry/inquiries",
      { method: "POST", body: JSON.stringify({}) },
      {
        "x-user-id": "9002",
        "x-user-roles": "apps.legal-inquiry.roles.legal-inquiry:cultural",
        "x-active-role": "apps.legal-inquiry.roles.legal-inquiry:cultural",
      },
    );
    assert.notEqual(reached.data?.code, "MODULE_READ_ONLY");
    assert.equal(reached.status, 400);
  });
});
