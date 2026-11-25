import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ensurePgTrgmIndex, similarSearchMeta } from "./trgmIndex";

describe("ensurePgTrgmIndex", () => {
  it("ok when extension + index succeed", async () => {
    const sqls: string[] = [];
    const result = await ensurePgTrgmIndex(async (sql) => {
      sqls.push(sql);
    });
    assert.equal(result.ok, true);
    assert.equal(sqls.length, 2);
    assert.match(sqls[0]!, /pg_trgm/);
    assert.match(sqls[1]!, /gin_trgm_ops/);
  });

  it("extension failure returns degraded stage", async () => {
    const err = Object.assign(new Error('extension "pg_trgm" is not available'), { code: "0A000" });
    const result = await ensurePgTrgmIndex(async () => {
      throw err;
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.stage, "extension");
      assert.equal(result.code, "0A000");
    }
  });

  it("index failure after extension returns index stage (42704)", async () => {
    let n = 0;
    const result = await ensurePgTrgmIndex(async () => {
      n += 1;
      if (n === 2) {
        throw Object.assign(new Error("operator class \"gin_trgm_ops\" does not exist"), { code: "42704" });
      }
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.stage, "index");
      assert.equal(result.code, "42704");
    }
  });
});

describe("similarSearchMeta", () => {
  it("ready when trgm up", () => {
    const meta = similarSearchMeta(true);
    assert.equal(meta.degraded, false);
    assert.equal(meta.trgmIndex, "ready");
    assert.equal(meta.engine, "jaccard");
  });

  it("degraded flag when trgm missing — empty items must not look like silent success", () => {
    const meta = similarSearchMeta(false);
    assert.equal(meta.degraded, true);
    assert.equal(meta.trgmIndex, "missing");
    assert.ok(meta.note && meta.note.includes("08-pg-trgm.sql"));
  });
});
