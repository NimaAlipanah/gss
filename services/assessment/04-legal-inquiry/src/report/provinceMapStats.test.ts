import assert from "node:assert/strict";
import test from "node:test";
import { buildProvinceMapPayload, provinceStats } from "./provinceMapStats";

test("provinceStats counts statuses and publication rate", () => {
  const now = new Date();
  const stats = provinceStats("تهران", [
    { province: "تهران", status: "PUBLISHED", createdAt: now },
    { province: "تهران", status: "PUBLISHED", createdAt: now },
    { province: "تهران", status: "REJECTED", createdAt: now },
    { province: "تهران", status: "IN_REVIEW", createdAt: now },
  ], 30);
  assert.equal(stats.total, 4);
  assert.equal(stats.published, 2);
  assert.equal(stats.rejected, 1);
  assert.equal(stats.inReview, 1);
  assert.equal(stats.publicationRate, 67);
});

test("buildProvinceMapPayload groups by province name", () => {
  const now = new Date();
  const payload = buildProvinceMapPayload(
    [
      { province: "تهران", status: "SUBMITTED", createdAt: now },
      { province: "اصفهان", status: "PUBLISHED", createdAt: now },
      { province: "تهران", status: "PUBLISHED", createdAt: now },
    ],
    1405,
    30,
  );
  assert.equal(payload.year, 1405);
  assert.equal(payload.national.total, 3);
  assert.equal(payload.provinces.length, 2);
  assert.equal(payload.provinces[0]?.province, "تهران");
  assert.equal(payload.provinces[0]?.total, 2);
});
