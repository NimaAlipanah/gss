import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "./api";
import { classifyFaqFailure, resolveFaqDetailFailure, resolveFaqListFailure } from "./faqFetchPolicy";

describe("classifyFaqFailure", () => {
  it("marks 401/403 as auth", () => {
    assert.equal(classifyFaqFailure(new ApiError("x", 401)), "auth");
    assert.equal(classifyFaqFailure(new ApiError("x", 403)), "auth");
  });

  it("marks status 0 / TypeError as network", () => {
    assert.equal(classifyFaqFailure(new ApiError("x", 0)), "network");
    assert.equal(classifyFaqFailure(new TypeError("Failed to fetch")), "network");
  });
});

describe("resolveFaqListFailure", () => {
  it("401 without demo → no seed items", () => {
    const result = resolveFaqListFailure(new ApiError("unauthorized", 401), "/api/faq?page=1", false);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.authDenied, true);
      assert.equal(result.data, null);
      assert.equal(result.fromDemoSeed, false);
    }
  });

  it("403 without demo → no seed", () => {
    const result = resolveFaqListFailure(new ApiError("forbidden", 403), "/api/faq", false);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.authDenied, true);
  });

  it("demo seed on 401 returns static items only when flag on", () => {
    const result = resolveFaqListFailure(new ApiError("unauthorized", 401), "/api/faq?page=1", true);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.fromDemoSeed, true);
      assert.ok(result.data.items.length > 0);
    }
  });
});

describe("resolveFaqDetailFailure", () => {
  it("401 without demo → no published seed detail", () => {
    const result = resolveFaqDetailFailure(new ApiError("unauthorized", 401), "inq_published", false);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.data, null);
      assert.equal(result.authDenied, true);
    }
  });

  it("demo seed can serve known id", () => {
    const result = resolveFaqDetailFailure(new ApiError("unauthorized", 401), "inq_published", true);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.data.id, "inq_published");
      assert.equal(result.fromDemoSeed, true);
    }
  });
});

describe("happy-path shapes (policy does not invent empty as seed)", () => {
  it("defaultFaqList empty filter is empty items not auth", async () => {
    const { defaultFaqList } = await import("../src/data/defaultFaqs");
    const empty = defaultFaqList({ q: "zzzz-no-hit-zzzz" });
    assert.equal(empty.items.length, 0);
    assert.equal(empty.total, 0);
  });
});
