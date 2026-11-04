/**
 * الگوی ویزارد کارورزی — ذخیره پیش‌نویس از طریق submit-form + SAVE_DRAFT
 * (مثل پیش‌ثبت‌نام؛ history در flow_instance_history ثبت می‌شود).
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { ensureHumanTask, getInstance, type InstanceView } from './flowRuntime.js';

export const LEGACY_DRAFT_TERMINAL_NODES = new Set(['end_draft_saved']);

export async function afterWizardDraftSubmit(
  req: AuthenticatedRequest,
  instanceId: string,
  view: InstanceView | null,
): Promise<InstanceView | null> {
  if (!view) return null;
  await ensureHumanTask(req, instanceId);
  return (await getInstance(req, instanceId)) ?? view;
}
