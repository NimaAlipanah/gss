import assert from "node:assert/strict";
import test from "node:test";
import { defaultFaqDetail, defaultFaqList } from "./defaultFaqs";
import { isGuestReadableApiPath } from "@/lib/api";

test("default FAQ list mirrors seeded public items (DEMO helper only)", () => {
  const list = defaultFaqList();
  assert.equal(list.total, 3);
  assert.ok(list.items.some((item) => item.id === "inq_published"));
  assert.ok(list.items.some((item) => item.id === "inq_loop"));
  const filtered = defaultFaqList({ categoryCode: "DISCIPLINARY" });
  assert.equal(filtered.total, 1);
  assert.equal(filtered.items[0].categoryName, "انضباطی");
});

test("default FAQ detail has public fields only", () => {
  const detail = defaultFaqDetail("inq_published");
  assert.ok(detail);
  assert.equal(detail?.title, "غیبت در امتحان پایانی و شورا");
  assert.ok(detail?.response.includes("شورای انضباطی"));
  assert.equal(defaultFaqDetail("missing"), null);
});

test("empty search shape is empty items (200-empty), not filler seed", () => {
  const empty = defaultFaqList({ q: "no-such-faq-zzzz" });
  assert.equal(empty.items.length, 0);
  assert.equal(empty.total, 0);
});

test("guest-readable API paths skip login redirect", () => {
  assert.equal(isGuestReadableApiPath("/api/faq"), true);
  assert.equal(isGuestReadableApiPath("/api/faq?q=1"), true);
  assert.equal(isGuestReadableApiPath("/api/faq/inq_published"), true);
  assert.equal(isGuestReadableApiPath("/api/inquiries"), false);
  assert.equal(isGuestReadableApiPath("/api/track/INQ-1"), false);
});
