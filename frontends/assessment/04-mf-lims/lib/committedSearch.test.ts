import assert from "node:assert/strict";
import test from "node:test";
import { applyCommittedSearch } from "./committedSearch";

test("new query updates applied and resets page", () => {
  let applied = "";
  let page = 3;
  let reloads = 0;
  applyCommittedSearch({
    input: "  حقوق  ",
    applied,
    setApplied: (q) => {
      applied = q;
    },
    setPage: (p) => {
      page = p;
    },
    reload: () => {
      reloads += 1;
    },
  });
  assert.equal(applied, "حقوق");
  assert.equal(page, 1);
  assert.equal(reloads, 0);
});

test("same query forces reload", () => {
  let reloads = 0;
  applyCommittedSearch({
    input: "حقوق",
    applied: "حقوق",
    setApplied: () => {
      assert.fail("setApplied must not run");
    },
    reload: () => {
      reloads += 1;
    },
  });
  assert.equal(reloads, 1);
});
