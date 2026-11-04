import type { PermissionItem } from './workflow.js';

/** در پیش‌نویس، فیلدهای workflow از کلاینت نادیده گرفته می‌شوند. */
export function sanitizeTimingPermissionDraftItems(items: PermissionItem[]): PermissionItem[] {
  return items.map((it) => ({
    ...it,
    state: 'draft_stage_1',
    currentStage: 1,
    isLocked: false,
    permitNumber: undefined,
    issuedAt: undefined,
  }));
}
