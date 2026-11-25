import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../common/errors";
import type { AuthUser } from "../common/request";
import { runPargarInboundLifecycle } from "./pargarInboundLifecycle";

const user: AuthUser = {
  id: "user_system",
  username: "system",
  fullName: "سامانه",
  role: "ADMIN",
  scope: "NATIONAL",
  province: null,
  sessionId: "pargar-inbound",
};

const inquiry = {
  id: "inq_1",
  trackingCode: "INQ-1405-000001",
  province: "تهران",
  title: "نامه پرگار",
};

describe("runPargarInboundLifecycle", () => {
  it("create starts lifecycle once with PARGAR source and subject id", async () => {
    let starts = 0;
    let seenSubject: string | undefined;
    let seenSource: string | undefined;
    const out = await runPargarInboundLifecycle({
      mode: "create",
      user,
      inquiry,
      start: async (_u, data) => {
        starts += 1;
        seenSubject = data.inquiryId;
        seenSource = data.source;
        return { instanceId: "inst_1" };
      },
      ensure: async () => {
        throw new Error("ensure must not run on create");
      },
      compensate: async () => {
        throw new Error("compensate must not run on success");
      },
    });
    assert.equal(out.instanceId, "inst_1");
    assert.equal(starts, 1);
    assert.equal(seenSubject, "inq_1");
    assert.equal(seenSource, "PARGAR");
  });

  it("duplicate ensures instance and does not call start", async () => {
    let starts = 0;
    let ensures = 0;
    const out = await runPargarInboundLifecycle({
      mode: "duplicate",
      user,
      inquiry,
      start: async () => {
        starts += 1;
        return { instanceId: "x" };
      },
      ensure: async () => {
        ensures += 1;
        return "inst_existing";
      },
      compensate: async () => {},
    });
    assert.equal(out.instanceId, "inst_existing");
    assert.equal(starts, 0);
    assert.equal(ensures, 1);
  });

  it("create flow failure compensates then rethrows — no silent orphan ok", async () => {
    let compensated = false;
    await assert.rejects(
      () =>
        runPargarInboundLifecycle({
          mode: "create",
          user,
          inquiry,
          start: async () => {
            throw new DomainError("موتور در دسترس نیست", 503, "FLOW_RUNTIME_UNAVAILABLE");
          },
          ensure: async () => "x",
          compensate: async (id) => {
            assert.equal(id, "inq_1");
            compensated = true;
          },
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "FLOW_RUNTIME_UNAVAILABLE" && err.status === 503,
    );
    assert.equal(compensated, true);
  });
});
