/**
 * After Pargar inbound domain create: same lifecycle start as portal create.
 * Fail-closed: flow failure compensates (deletes) the orphan row — no silent 201.
 * Duplicate letter: ensure instance once (idempotent; no second start when present).
 */
import type { AuthUser } from "../common/request";
import { DomainError } from "../common/errors";

export type PargarLifecycleInquiry = {
  id: string;
  trackingCode: string;
  province: string;
  title: string;
};

export async function runPargarInboundLifecycle(input: {
  mode: "create" | "duplicate";
  user: AuthUser;
  inquiry: PargarLifecycleInquiry;
  start: (user: AuthUser, data: {
    inquiryId: string;
    trackingCode: string;
    province: string;
    source: string;
    title: string;
  }) => Promise<{ instanceId: string }>;
  ensure: (user: AuthUser, inquiry: {
    id: string;
    trackingCode: string;
    province: string;
    source: string;
    title: string;
  }) => Promise<string>;
  /** Only for create-mode failure — remove DB orphan so operators never see silent SUBMITTED without flow. */
  compensate: (inquiryId: string) => Promise<void>;
}): Promise<{ instanceId: string }> {
  const payload = {
    inquiryId: input.inquiry.id,
    trackingCode: input.inquiry.trackingCode,
    province: input.inquiry.province,
    source: "PARGAR",
    title: input.inquiry.title,
  };
  const ensurePayload = {
    id: input.inquiry.id,
    trackingCode: input.inquiry.trackingCode,
    province: input.inquiry.province,
    source: "PARGAR",
    title: input.inquiry.title,
  };

  if (input.mode === "duplicate") {
    return { instanceId: await input.ensure(input.user, ensurePayload) };
  }

  try {
    return await input.start(input.user, payload);
  } catch (error) {
    try {
      await input.compensate(input.inquiry.id);
    } catch (compensateError) {
      const msg = error instanceof Error ? error.message : "flow start failed";
      const cmsg = compensateError instanceof Error ? compensateError.message : "compensate failed";
      throw new DomainError(
        `شروع گردش‌کار پرگار ناموفق بود و پاک‌سازی یتیم هم شکست خورد: ${msg} / ${cmsg}`,
        503,
        "FLOW_START_COMPENSATE_FAILED",
      );
    }
    throw error;
  }
}
