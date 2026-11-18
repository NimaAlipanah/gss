import assert from "node:assert/strict";
import test from "node:test";
import { bustInflightGet, shareInflightGet } from "./inflightGet";

test("concurrent callers share one run", async () => {
  let runs = 0;
  const run = () => {
    runs += 1;
    return Promise.resolve("ok");
  };
  const [a, b] = await Promise.all([
    shareInflightGet("k1", run),
    shareInflightGet("k1", run),
  ]);
  assert.equal(a, "ok");
  assert.equal(b, "ok");
  assert.equal(runs, 1);
});

test("bust allows a fresh run", async () => {
  let runs = 0;
  const run = () => {
    runs += 1;
    return Promise.resolve(runs);
  };
  await shareInflightGet("k2", run);
  bustInflightGet("k2");
  const next = await shareInflightGet("k2", run);
  assert.equal(next, 2);
  assert.equal(runs, 2);
});
