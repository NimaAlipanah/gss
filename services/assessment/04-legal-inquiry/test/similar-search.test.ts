/**
 * FAQ similar contract: structured { items, meta }; meta.degraded when trgm missing.
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import "../src/config";

const port = process.env.PORT || "4031";
const base = process.env.API_BASE || `http://127.0.0.1:${port}`;
const forceSpawn = process.env.SIMILAR_TEST_SPAWN === "1";
let child: ChildProcess | null = null;

before(async () => {
  if (!forceSpawn) {
    try {
      if ((await fetch(`${base}/api/health/live`)).ok) return;
    } catch {
      /* start */
    }
  }
  child = spawn("node", ["dist/main.js"], {
    cwd: path.resolve("."),
    env: {
      ...process.env,
      PORT: port,
      AUTH_MODE: "mock",
      SEED_ON_BOOT: "false",
      DISABLE_SCHEDULER: "true",
    },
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
  throw new Error("راه‌اندازی سرویس برای آزمون similar ناموفق بود");
});

after(() => {
  child?.kill();
});

describe("faq/similar structured search", () => {
  it("returns items + meta; health exposes trgmIndex", async () => {
    // Live process may predate this change — rebuild if assertions fail after code edit.
    const ready = await fetch(`${base}/api/health/ready`);
    assert.equal(ready.status, 200);
    const health = (await ready.json()) as {
      trgmIndex?: string;
      search?: { similarEngine?: string; degraded?: boolean };
    };

    const res = await fetch(`${base}/api/faq/similar?text=${encodeURIComponent("انتقال نیروی فرهنگی بین مناطق آموزش و پرورش")}`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      items?: { id: string; title: string; score: number }[];
      meta?: { engine: string; trgmIndex: string; degraded: boolean; note?: string };
    };

    // New contract (structured). Old array shape fails loudly so ops rebuild.
    assert.ok(Array.isArray(body.items), JSON.stringify(body));
    assert.ok(body.meta);
    assert.equal(body.meta!.engine, "jaccard");
    assert.ok(body.meta!.trgmIndex === "ready" || body.meta!.trgmIndex === "missing");
    assert.equal(body.meta!.degraded, body.meta!.trgmIndex === "missing");
    if (body.meta!.degraded) assert.ok(body.meta!.note);

    if (health.trgmIndex) {
      assert.equal(body.meta!.trgmIndex, health.trgmIndex);
    }
    if (health.search) {
      assert.equal(health.search.similarEngine, "jaccard");
      assert.equal(health.search.degraded, body.meta!.degraded);
    }

    for (const item of body.items!) {
      assert.equal(typeof item.id, "string");
      assert.equal(typeof item.title, "string");
      assert.equal(typeof item.score, "number");
    }
  });
});
