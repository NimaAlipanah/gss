/**
 * تابستان + خارج هنرستان: کارتابل کارشناسی ندارد، ولی مجوز باید مثل مسیرهای دیگر
 * نهایی و صادر شود (کد مجوز، ISSUED، قابل چاپ و قابل استفاده در کلاس‌بندی).
 */
import { query } from '../db/index.js';
import { buildInternshipPermitNumber } from './permitNumber.js';
import { isDirectMode, type PermissionItem } from './workflow.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

const TERMINAL_FAIL = new Set(['rejected_at_any_stage', 'cancelled_by_manager', 'revoked']);
const TERMINAL_OK = new Set(['approved_final', 'issued', 'registered']);

export function isDirectIssueRoute(periodType: unknown, locationScope: unknown): boolean {
  return isDirectMode(str(periodType), str(locationScope));
}

/** آیتم تابستان-خارج که مدیر آن را ارسال کرده — از نظر بیزینس نهایی است. */
export function isDirectSubmittedTimingItem(
  item: PermissionItem | Record<string, unknown> | null | undefined,
): boolean {
  if (!item || typeof item !== 'object') return false;
  const rec = item as PermissionItem;
  if (!isDirectIssueRoute(rec.periodType, rec.locationScope)) return false;
  const state = str(rec.state);
  if (TERMINAL_FAIL.has(state)) return false;
  if (state === 'draft_stage_1' && !str(rec.flowInstanceId)) return false;
  return Boolean(str(rec.flowInstanceId)) || Boolean(rec.isLocked) || TERMINAL_OK.has(state);
}

export function applyDirectIssueFinalization(
  item: PermissionItem,
  input: { caseId: string; issuedAt?: string },
): PermissionItem {
  if (!isDirectIssueRoute(item.periodType, item.locationScope)) return item;
  const state = str(item.state);
  if (TERMINAL_FAIL.has(state)) return item;
  const issuedAt = str(item.issuedAt) || str(input.issuedAt) || new Date().toISOString();
  const permitNumber = str(item.permitNumber) || buildInternshipPermitNumber(input.caseId, str(item.id));
  return {
    ...item,
    state: 'approved_final',
    currentStage: 0,
    isLocked: true,
    permitNumber,
    issuedAt,
  };
}

export function needsDirectIssueHeal(item: PermissionItem): boolean {
  if (!isDirectSubmittedTimingItem(item)) return false;
  return (
    str(item.state) !== 'approved_final' ||
    !item.isLocked ||
    !str(item.permitNumber) ||
    !str(item.issuedAt)
  );
}

export function isPermitBusinessIssued(status: unknown): boolean {
  const s = str(status).toUpperCase();
  return s === 'ISSUED' || s === 'COMPLETED' || s === 'NO_PERMIT_REQUIRED';
}

export function deriveTimingCaseStatus(items: PermissionItem[]): string {
  if (!items.length) return 'submitted';
  const allLocked = items.every((it) => it.isLocked);
  if (!allLocked) return 'in_progress';
  const anyApproved = items.some((it) => str(it.state) === 'approved_final');
  return anyApproved ? 'approved' : 'rejected';
}

export async function persistDirectIssueHealForCase<T extends { id: string; status: string; items: PermissionItem[] }>(
  row: T,
): Promise<T> {
  const caseStatus = str(row.status).toLowerCase();
  if (caseStatus === 'draft' || caseStatus === 'cancelled' || caseStatus === 'rejected') {
    return row;
  }
  const items = Array.isArray(row.items) ? row.items : [];
  if (!items.some(needsDirectIssueHeal) && !(await permitMirrorsNeedDirectIssueHeal(row.id, items))) {
    return row;
  }

  const nextItems = items.map((it) =>
    isDirectSubmittedTimingItem(it) ? applyDirectIssueFinalization(it, { caseId: row.id }) : it,
  );
  const nextStatus = deriveTimingCaseStatus(nextItems);
  await query(
    `UPDATE internship.timing_permission_cases
     SET items = $2::jsonb, status = $3, updated_at = NOW()
     WHERE id = $1::uuid`,
    [row.id, JSON.stringify(nextItems), nextStatus],
  );
  await healDirectIssuePermitMirrors(row.id, nextItems);
  return { ...row, items: nextItems, status: nextStatus };
}

export async function persistDirectIssueHealForCases<T extends { id: string; status: string; items: PermissionItem[] }>(
  cases: T[],
): Promise<T[]> {
  const out: T[] = [];
  for (const row of cases) {
    out.push(await persistDirectIssueHealForCase(row));
  }
  return out;
}

async function permitMirrorsNeedDirectIssueHeal(caseId: string, items: PermissionItem[]): Promise<boolean> {
  const directIds = items.filter(isDirectSubmittedTimingItem).map((it) => str(it.id)).filter(Boolean);
  if (!directIds.length) return false;
  const r = await query<{ status: string; tracking_code: string | null; issued_at: string | null }>(
    `SELECT status, tracking_code, issued_at
     FROM internship.permit_requests
     WHERE case_id = $1::uuid AND item_id = ANY($2::text[])`,
    [caseId, directIds],
  );
  return r.rows.some((row) => {
    const st = str(row.status).toUpperCase();
    if (st === 'REJECTED' || st === 'REVOKED' || st === 'CANCELLED') return false;
    return !isPermitBusinessIssued(st) || !str(row.tracking_code) || !row.issued_at;
  });
}

async function healDirectIssuePermitMirrors(caseId: string, items: PermissionItem[]): Promise<void> {
  for (const item of items) {
    if (!isDirectSubmittedTimingItem(item)) continue;
    const itemId = str(item.id);
    const permitNumber = str(item.permitNumber);
    const issuedAt = str(item.issuedAt) || new Date().toISOString();
    if (!itemId || !permitNumber) continue;
    await query(
      `UPDATE internship.permit_requests
       SET status = 'ISSUED',
           tracking_code = COALESCE(NULLIF(BTRIM(tracking_code), ''), $3),
           issued_at = COALESCE(issued_at, $4::timestamptz),
           updated_at = NOW()
       WHERE case_id = $1::uuid
         AND item_id = $2
         AND UPPER(BTRIM(COALESCE(status, ''))) NOT IN ('REJECTED', 'REVOKED', 'CANCELLED')`,
      [caseId, itemId, permitNumber, issuedAt],
    );
  }
}
