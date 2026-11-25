import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "./api";
import {
  cellFromReportError,
  isEmptyReportPayload,
  isReportAuthDenial,
  summarizeReportDashCells,
  type ReportDashCell,
} from "./reportsDashFetch";
import type { ReportPayload } from "./reportsDashFetch";

describe("isReportAuthDenial", () => {
  it("403 FORBIDDEN is auth denial — not silent empty", () => {
    assert.equal(isReportAuthDenial(new ApiError("گزارش‌ها برای این نقش در دسترس نیست", 403, "FORBIDDEN")), true);
  });

  it("other errors are not auth denial", () => {
    assert.equal(isReportAuthDenial(new ApiError("boom", 500)), false);
    assert.equal(isReportAuthDenial(new Error("network")), false);
  });
});

describe("cellFromReportError / summarize", () => {
  it("mock 403 → forbidden cell; banner not null-KPI", () => {
    const cell = cellFromReportError(new ApiError("گزارش‌ها برای این نقش در دسترس نیست", 403, "FORBIDDEN"));
    assert.equal(cell.kind, "forbidden");
    const summary = summarizeReportDashCells([cell, cell, cell]);
    assert.equal(summary.allForbidden, true);
    assert.equal(summary.authDenied, true);
    assert.ok(summary.banner);
    assert.match(summary.banner!, /نقش|مجاز|دسترس/);
  });

  it("200 empty payload stays empty data shape, not forbidden", () => {
    const empty: ReportPayload = {
      title: "t",
      chart: null,
      columns: [],
      rows: [],
      summary: { count: 0 },
    };
    assert.equal(isEmptyReportPayload(empty), true);
    const cells: ReportDashCell[] = [{ kind: "data", report: empty }];
    const summary = summarizeReportDashCells(cells);
    assert.equal(summary.authDenied, false);
    assert.equal(summary.banner, null);
  });
});
