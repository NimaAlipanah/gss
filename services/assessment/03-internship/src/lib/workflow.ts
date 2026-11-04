/**
 * منطق گردش‌کار مجوز زمان‌بندی — هم‌تراز با اسپک فلو internship.request.approval
 * و فرم موجود (periodType + locationScope).
 *
 * زنجیرهٔ تایید بر اساس نوع دوره/محل اجرا:
 *  - تابستان + خارج هنرستان → مستقیم (بدون تایید بالادستی)
 *  - تابستان + داخل هنرستان → منطقه، استان
 *  - ضمن سال (هر محل) → منطقه، استان، ستاد
 */
export type StageRole = 'region' | 'province' | 'hq';

export function getStageChain(periodType: string, locationScope: string): StageRole[] {
  const pt = String(periodType || '').trim();
  const ls = String(locationScope || '').trim();
  if (pt === 'summer' && ls === 'outside_school') return [];
  if (pt === 'summer') return ['region', 'province'];
  return ['region', 'province', 'hq'];
}

export function isDirectMode(periodType: string, locationScope: string): boolean {
  return getStageChain(periodType, locationScope).length === 0;
}

export interface PermissionItem {
  id: string;
  state: string;
  currentStage: number;
  isLocked?: boolean;
  periodType: string;
  locationScope: string;
  [key: string]: unknown;
}

/** وضعیت اولیهٔ آیتم هنگام ارسال پرونده */
export function initialItemState(item: PermissionItem): { state: string; currentStage: number; isLocked: boolean } {
  const chain = getStageChain(item.periodType, item.locationScope);
  if (chain.length === 0) return { state: 'approved_final', currentStage: 0, isLocked: true };
  return { state: 'pending_stage_1', currentStage: 1, isLocked: false };
}

/** اعمال تصمیم یک کارشناس روی یک آیتم و برگرداندن وضعیت بعدی */
export function applyDecision(
  item: PermissionItem,
  decision: 'approve' | 'reject' | 'return',
): { state: string; currentStage: number; isLocked: boolean } {
  const chain = getStageChain(item.periodType, item.locationScope);
  const stage = Number(item.currentStage || 1);

  if (decision === 'reject') {
    return { state: 'rejected_at_any_stage', currentStage: stage, isLocked: true };
  }
  if (decision === 'return') {
    if (stage <= 1) return { state: 'needs_manager_correction', currentStage: 1, isLocked: false };
    return { state: `needs_correction_stage_${stage - 1}`, currentStage: stage - 1, isLocked: false };
  }
  // approve
  if (stage >= chain.length) {
    return { state: 'approved_final', currentStage: chain.length, isLocked: true };
  }
  return { state: `pending_stage_${stage + 1}`, currentStage: stage + 1, isLocked: false };
}

/** نقش گردش‌کاری که الان مسئول این آیتم است (برای فیلتر کارتابل) */
export function currentStageRole(item: PermissionItem): StageRole | null {
  const chain = getStageChain(item.periodType, item.locationScope);
  const stage = Number(item.currentStage || 1);
  if (item.isLocked) return null;
  if (stage < 1 || stage > chain.length) return null;
  return chain[stage - 1] ?? null;
}
