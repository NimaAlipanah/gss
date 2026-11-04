/** اعلام ناسازگاری سقف ساعت تخصیص عوامل پس از تغییر هنرجویان کلاس. */

function roundHours(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function asObject(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function hoursDiffer(a: unknown, b: unknown): boolean {
  return Math.abs(roundHours(a) - roundHours(b)) > 0.009;
}

export function isStaffClassificationRosterStaleActive(formData: unknown): boolean {
  return asObject(asObject(formData).classificationRosterStale).active === true;
}

export const STAFF_HOUR_CAP_MISMATCH_FA =
  'ساعت‌هایی که تخصیص داده‌اید با سقف مجاز فعلی فرق دارد. تخصیص عوامل را بازبینی و اصلاح کنید.';

export type StaffHourCapMismatchAnnouncement = {
  classificationRosterStaleActive: boolean;
  hourCapNeedsReview: boolean;
  hourCapNeedsReviewMessage: string;
  allocatedHours: number;
  currentHourCapTotal: number;
  storedHourCapTotal: number;
};

export function resolveStaffHourCapMismatchAnnouncement(input: {
  hasAssignment?: boolean;
  allocatedHours?: number | null;
  storedHourCapTotal?: number | null;
  liveHourCapTotal?: number | null;
  formData?: unknown;
  classificationRosterStaleActive?: boolean;
}): StaffHourCapMismatchAnnouncement {
  const classificationRosterStaleActive =
    input.classificationRosterStaleActive === true ||
    isStaffClassificationRosterStaleActive(input.formData);
  const allocatedHours = roundHours(input.allocatedHours);
  const currentHourCapTotal = roundHours(input.liveHourCapTotal);
  const storedHourCapTotal = roundHours(input.storedHourCapTotal);
  const hasAssignment = input.hasAssignment === true || allocatedHours > 0;
  const capChanged =
    hasAssignment && storedHourCapTotal > 0 && hoursDiffer(storedHourCapTotal, currentHourCapTotal);
  const overCap = hasAssignment && allocatedHours > currentHourCapTotal + 0.009;
  const hourCapNeedsReview = classificationRosterStaleActive || capChanged || overCap;

  let hourCapNeedsReviewMessage = '';
  if (hourCapNeedsReview) {
    if (storedHourCapTotal > 0 && hoursDiffer(storedHourCapTotal, currentHourCapTotal)) {
      hourCapNeedsReviewMessage =
        `ساعت تخصیص‌داده‌شده (${allocatedHours}) با سقف مجاز فعلی (${currentHourCapTotal}) فرق دارد. سقف قبلی ${storedHourCapTotal} ساعت بود؛ تخصیص عوامل نیازمند بازبینی است.`;
    } else {
      hourCapNeedsReviewMessage =
        `ساعت تخصیص‌داده‌شده (${allocatedHours}) با سقف مجاز فعلی (${currentHourCapTotal}) فرق دارد. تخصیص عوامل را بازبینی و اصلاح کنید.`;
    }
  }

  return {
    classificationRosterStaleActive,
    hourCapNeedsReview,
    hourCapNeedsReviewMessage,
    allocatedHours,
    currentHourCapTotal,
    storedHourCapTotal,
  };
}

export function staffHourCapMismatchApiFields(
  input: Parameters<typeof resolveStaffHourCapMismatchAnnouncement>[0],
): Pick<
  StaffHourCapMismatchAnnouncement,
  | 'classificationRosterStaleActive'
  | 'hourCapNeedsReview'
  | 'hourCapNeedsReviewMessage'
  | 'storedHourCapTotal'
> {
  const ann = resolveStaffHourCapMismatchAnnouncement(input);
  return {
    classificationRosterStaleActive: ann.classificationRosterStaleActive,
    hourCapNeedsReview: ann.hourCapNeedsReview,
    hourCapNeedsReviewMessage: ann.hourCapNeedsReviewMessage,
    storedHourCapTotal: ann.storedHourCapTotal,
  };
}

export function stripClientStaffHourCapMeta(body: Record<string, unknown>): Record<string, unknown> {
  const next = { ...body };
  delete next.classificationRosterStale;
  delete next.hourCapNeedsReview;
  delete next.hourCapNeedsReviewMessage;
  delete next.storedHourCapTotal;
  return next;
}

export function clearStaffClassificationRosterStale(
  formData: Record<string, unknown>,
): Record<string, unknown> {
  const prev = asObject(formData.classificationRosterStale);
  if (!prev.active) return formData;
  return {
    ...formData,
    classificationRosterStale: {
      ...prev,
      active: false,
      clearedAt: new Date().toISOString(),
      clearedOnSave: true,
    },
  };
}

export function prepareStaffAssignmentFormDataForPersist(
  existing: Record<string, unknown> | null | undefined,
  body: Record<string, unknown>,
  mergeFn: (
    existing: Record<string, unknown> | null | undefined,
    patch: Record<string, unknown> | null | undefined,
  ) => Record<string, unknown>,
): Record<string, unknown> {
  return clearStaffClassificationRosterStale(mergeFn(existing, stripClientStaffHourCapMeta(body)));
}
