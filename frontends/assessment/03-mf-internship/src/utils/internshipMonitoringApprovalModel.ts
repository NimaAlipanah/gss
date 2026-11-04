import type { InternshipMonitoringCaseDetail, InternshipMonitoringFlowTimelineData } from '../api/monitoring';
import { resolveMonitoringActionLabel, resolveMonitoringActorDisplayClient } from './internshipFlowActorDisplay';
import {
  formatPersianDateTime,
  toPersianDigits,
  compareInstantsAsc,
  earliestInstant,
  parseInstantToUtcIso,
  parseInstantToUtcMs,
} from './persianDigits';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type ApprovalLevelStatus =
  | 'approved'
  | 'rejected'
  | 'returned'
  | 'pending'
  | 'waiting'
  | 'viewed';

export type ApprovalRequestStatus = 'in_progress' | 'approved' | 'rejected' | 'returned';

export type MonitoringApprovalLevel = {
  role: string;
  label: string;
  status: ApprovalLevelStatus;
  comment: string;
  decidedAt: string | null;
  assignedAt: string | null;
};

export type MonitoringApprovalEntry = {
  id: string;
  action: string;
  actionLabel: string;
  fromLevel: number;
  toLevel: number;
  actorName: string;
  comment: string;
  timestamp: string | null;
};

export type MonitoringApprovalRequest = {
  id: string;
  levels: MonitoringApprovalLevel[];
  currentLevel: number;
  status: ApprovalRequestStatus;
  returnTarget?: 'creator' | null;
};

export type MonitoringApprovalSummary = {
  title: string;
  subtitle: string;
  note: string;
  icon: string;
  tone: 'info' | 'success' | 'error' | 'warning';
};

const STAGE_DEFS = [
  { key: 'region' as const, role: 'region_expert', label: 'کارشناس منطقه', node: 'region_review', index: 0 },
  { key: 'province' as const, role: 'province_expert', label: 'کارشناس استان', node: 'province_review', index: 1 },
  { key: 'hq' as const, role: 'hq', label: 'کارشناس ستاد', node: 'hq_expert_review', index: 2 },
];

function nodeToStageIndex(node: string | null | undefined): number {
  const n = String(node ?? '').trim().toLowerCase();
  if (n.includes('region_review')) return 0;
  if (n.includes('province_review')) return 1;
  if (n.includes('hq_expert')) return 2;
  if (n.includes('school_edit')) return -1;
  if (n.includes('end_rejected')) return 2;
  if (n.includes('end_issued') || n.includes('end_no_permit')) return 3;
  return 0;
}

function decisionToLevelStatus(decision: string | null | undefined): ApprovalLevelStatus | null {
  const d = String(decision ?? '').trim().toUpperCase();
  if (!d) return null;
  if (d === 'APPROVE' || d === 'APPROVED') return 'approved';
  if (d === 'REJECT' || d === 'REJECTED') return 'rejected';
  if (d.includes('RETURN')) return 'returned';
  return null;
}

function permitStatusToRequestStatus(status: string | null | undefined, currentNode: string | null | undefined): ApprovalRequestStatus {
  const s = String(status ?? '').trim().toUpperCase();
  const node = String(currentNode ?? '').toLowerCase();
  if (s === 'ISSUED' || s === 'COMPLETED' || s === 'NO_PERMIT_REQUIRED') return 'approved';
  if (s === 'REJECTED' || node.includes('end_rejected')) return 'rejected';
  if (node.includes('school_edit')) return 'returned';
  return 'in_progress';
}

function buildLevels(caseDetail: InternshipMonitoringCaseDetail, currentNode: string | null | undefined): {
  levels: MonitoringApprovalLevel[];
  currentLevel: number;
} {
  const stageIndex = nodeToStageIndex(currentNode ?? caseDetail.currentNode);
  const reqStatus = permitStatusToRequestStatus(caseDetail.status, currentNode ?? caseDetail.currentNode);

  const levels = STAGE_DEFS.map((def) => {
    const dec = caseDetail.decisions[def.key];
    const fromDecision = decisionToLevelStatus(dec?.decision);
    let status: ApprovalLevelStatus = 'waiting';

    if (fromDecision) {
      status = fromDecision;
    } else if (reqStatus === 'approved') {
      status = 'approved';
    } else if (reqStatus === 'rejected' && def.index === Math.max(stageIndex, 0)) {
      status = 'rejected';
    } else if (def.index < stageIndex) {
      status = 'approved';
    } else if (def.index === stageIndex && reqStatus === 'in_progress') {
      status = 'pending';
    } else if (def.index === stageIndex && reqStatus === 'returned') {
      status = 'returned';
    }

    return {
      role: def.role,
      label: def.label,
      status,
      comment: String(dec?.comment ?? '').trim(),
      decidedAt: normalizeEntryTimestamp(dec?.decidedAt ?? null),
      assignedAt: normalizeEntryTimestamp(caseDetail.submittedAt ?? caseDetail.createdAt ?? null),
    };
  });

  let currentLevel = Math.max(stageIndex, 0);
  if (stageIndex < 0) currentLevel = 0;
  if (reqStatus === 'approved') currentLevel = STAGE_DEFS.length - 1;
  if (reqStatus === 'rejected') {
    const rejectedIdx = levels.findIndex((l) => l.status === 'rejected');
    if (rejectedIdx >= 0) currentLevel = rejectedIdx;
  }

  return { levels, currentLevel };
}

function historyActionToEntryAction(action: string): string {
  const u = String(action ?? '').trim().toLowerCase().replace(/-/g, '_');
  if (u === 'submit') return 'submit';
  if (u.includes('approve')) return 'approve';
  if (u.includes('reject')) return 'reject';
  if (u.includes('return')) return 'return';
  if (u === 'next') return 'approve';
  if (u === 'save' || u === 'save_draft') return 'created';
  if (u === 'start') return 'created';
  if (u === 'advance' || u === 'continue' || u === 'auto_advance') return 'submit';
  return 'submit';
}

export type MonitoringApprovalBuildContext = {
  organNames?: Record<string, string>;
  roleTitleFromIam?: (notation: string) => string;
};

function resolveEntryActorName(
  ev: {
    actorId?: string | null;
    actorRole?: string | null;
    actorDisplayFa?: string | null;
    createdAt?: string | null;
  },
  caseDetail: InternshipMonitoringCaseDetail,
  ctx: MonitoringApprovalBuildContext,
): string {
  const fromApi = str(ev.actorDisplayFa);
  if (fromApi) return fromApi;

  const ts = str(ev.createdAt);
  const actorId = str(ev.actorId);
  const histMatch =
    caseDetail.actionHistory?.find(
      (h) =>
        (ts && str(h.createdAt) === ts) ||
        (actorId && str(h.actorId) === actorId) ||
        (actorId && str(h.actorRole) === actorId),
    ) ?? null;
  if (str(histMatch?.actorDisplayFa)) return str(histMatch?.actorDisplayFa);

  return resolveMonitoringActorDisplayClient(
    ev.actorId,
    ev.actorRole,
    caseDetail,
    ctx.organNames ?? {},
    ctx.roleTitleFromIam,
  );
}

function stageIndexFromHistoryEvent(ev: {
  action?: string | null;
  fromNode?: string | null;
  toNode?: string | null;
  actorRole?: string | null;
}): number {
  const action = String(ev.action ?? '').toUpperCase();
  if (action.includes('REGION')) return 0;
  if (action.includes('PROVINCE')) return 1;
  if (action.includes('HQ')) return 2;
  const role = String(ev.actorRole ?? '').toUpperCase();
  if (role.includes('REGION')) return 0;
  if (role.includes('PROVINCE')) return 1;
  if (role.includes('HQ')) return 2;
  const nodeIdx = nodeToStageIndex(ev.toNode || ev.fromNode);
  return nodeIdx >= 0 ? nodeIdx : 0;
}

function normalizeEntryTimestamp(value: string | null | undefined): string | null {
  if (!value) return null;
  return parseInstantToUtcIso(value) ?? value;
}

function entryStageIndex(entry: MonitoringApprovalEntry): number {
  if (entry.action === 'created' || entry.action === 'submit' || entry.action === 'resubmit') {
    return entry.toLevel >= 0 ? entry.toLevel : 0;
  }
  if (entry.fromLevel >= 0) return entry.fromLevel;
  if (entry.toLevel >= 0) return entry.toLevel;
  return 0;
}

function timestampMs(value: string | null | undefined): number | null {
  if (!value) return null;
  return parseInstantToUtcMs(value);
}

function isGenericActionLabel(label: string, action: string): boolean {
  const l = String(label || '').trim();
  if (action === 'approve') {
    return l === APPROVAL_ENTRY_ACTION_FA.approve || /^ت[آا]یید\s*مرحله$/i.test(l);
  }
  if (action === 'reject') return l === APPROVAL_ENTRY_ACTION_FA.reject;
  if (action === 'return') return l === APPROVAL_ENTRY_ACTION_FA.return;
  return false;
}

function preferRicherEntry(a: MonitoringApprovalEntry, b: MonitoringApprovalEntry): MonitoringApprovalEntry {
  const aGeneric = isGenericActionLabel(a.actionLabel, a.action);
  const bGeneric = isGenericActionLabel(b.actionLabel, b.action);
  if (aGeneric && !bGeneric) return b;
  if (!aGeneric && bGeneric) return a;
  if ((a.actorName?.length ?? 0) > (b.actorName?.length ?? 0)) return a;
  if ((b.actorName?.length ?? 0) > (a.actorName?.length ?? 0)) return b;
  if (a.comment && !b.comment) return a;
  if (b.comment && !a.comment) return b;
  return a;
}

function enrichGenericActionLabel(entry: MonitoringApprovalEntry): MonitoringApprovalEntry {
  if (!isGenericActionLabel(entry.actionLabel, entry.action)) return entry;
  const stage = entryStageIndex(entry);
  const def = STAGE_DEFS[stage];
  if (!def) return entry;
  if (entry.action === 'approve') return { ...entry, actionLabel: `تأیید ${def.label}` };
  if (entry.action === 'reject') return { ...entry, actionLabel: `رد توسط ${def.label}` };
  if (entry.action === 'return') return { ...entry, actionLabel: `بازگشت توسط ${def.label}` };
  return entry;
}

function stageHasActionEntry(
  entries: MonitoringApprovalEntry[],
  stageIndex: number,
  action: string,
  decidedAt: string | null,
): boolean {
  const decisionMs = timestampMs(decidedAt);
  return entries.some((e) => {
    if (e.action !== action) return false;
    if (entryStageIndex(e) !== stageIndex) return false;
    if (decisionMs == null) return true;
    const eMs = timestampMs(e.timestamp);
    if (eMs == null) return true;
    return Math.abs(eMs - decisionMs) < 600_000;
  });
}

function dedupeMonitoringApprovalEntries(entries: MonitoringApprovalEntry[]): MonitoringApprovalEntry[] {
  const result: MonitoringApprovalEntry[] = [];
  for (const entry of entries) {
    const stage = entryStageIndex(entry);
    const dupIdx = result.findIndex((k) => {
      if (k.action !== entry.action) return false;
      if (entryStageIndex(k) !== stage) return false;
      const kMs = timestampMs(k.timestamp);
      const eMs = timestampMs(entry.timestamp);
      if (kMs != null && eMs != null) return Math.abs(kMs - eMs) < 600_000;
      return true;
    });
    if (dupIdx >= 0) {
      result[dupIdx] = preferRicherEntry(result[dupIdx]!, entry);
      if (!result[dupIdx]!.comment && entry.comment) {
        result[dupIdx] = { ...result[dupIdx]!, comment: entry.comment };
      }
    } else {
      result.push(entry);
    }
  }
  return result.map(enrichGenericActionLabel).sort((a, b) => compareInstantsAsc(a.timestamp, b.timestamp));
}

function extractComment(ev: { data?: unknown }): string {
  if (!ev.data || typeof ev.data !== 'object') return '';
  const d = ev.data as Record<string, unknown>;
  return String(d.comment ?? d.note ?? '').trim();
}

export function buildMonitoringApprovalEntries(
  caseDetail: InternshipMonitoringCaseDetail,
  flowData: InternshipMonitoringFlowTimelineData | null,
  ctx: MonitoringApprovalBuildContext = {},
): MonitoringApprovalEntry[] {
  const entries: MonitoringApprovalEntry[] = [];
  const history = [...(flowData?.history ?? [])].sort((a, b) =>
    compareInstantsAsc(a.createdAt, b.createdAt),
  );

  for (const ev of history) {
    const rawAction = String(ev.action ?? '');
    const action = historyActionToEntryAction(rawAction);
    const level = stageIndexFromHistoryEvent(ev);
    entries.push({
      id: String(ev.id ?? `${level}_${ev.createdAt ?? entries.length}`),
      action,
      actionLabel: resolveMonitoringActionLabel(rawAction, ev.actionFa),
      fromLevel: action === 'submit' || action === 'created' ? -1 : level,
      toLevel: action === 'submit' || action === 'created' ? 0 : level,
      actorName: resolveEntryActorName(ev, caseDetail, ctx),
      comment: extractComment(ev),
      timestamp: normalizeEntryTimestamp(ev.createdAt ?? null),
    });
  }

  if (caseDetail.createdAt || caseDetail.submittedAt) {
    const ts = caseDetail.submittedAt || caseDetail.createdAt;
    const hasCreated = entries.some((e) => e.action === 'created' || e.action === 'submit');
    if (!hasCreated && ts) {
      const managerName = str(caseDetail.participants?.managerName);
      const schoolName = str(caseDetail.summary?.schoolName);
      const schoolCode = str(caseDetail.summary?.schoolLocalId);
      const actorParts = [
        managerName,
        'مدیر هنرستان',
        schoolName,
        schoolCode ? `کد ${toPersianDigits(schoolCode)}` : '',
      ].filter(Boolean);
      entries.push({
        id: `${caseDetail.instanceId}_created`,
        action: 'created',
        actionLabel: 'ایجاد مجوز',
        fromLevel: -1,
        toLevel: 0,
        actorName: actorParts.join(' · ') || 'مدیر هنرستان',
        comment: '',
        timestamp: normalizeEntryTimestamp(ts),
      });
    }
  }

  for (const def of STAGE_DEFS) {
    const dec = caseDetail.decisions[def.key];
    const st = decisionToLevelStatus(dec?.decision);
    if (!st || !dec?.decidedAt) continue;
    const action = st === 'approved' ? 'approve' : st === 'rejected' ? 'reject' : 'return';
    const decidedAt = normalizeEntryTimestamp(dec.decidedAt);
    if (stageHasActionEntry(entries, def.index, action, decidedAt)) continue;
      const actionLabel =
        st === 'approved'
          ? `تأیید ${def.label}`
          : st === 'rejected'
            ? `رد توسط ${def.label}`
            : `بازگشت توسط ${def.label}`;
      const stageNum = def.index + 1;
      const histMatch =
        caseDetail.actionHistory?.find(
          (h) =>
            Number(h.stage) === stageNum &&
            (h.action === action ||
              (action === 'approve' && h.action === 'approve') ||
              (action === 'reject' && h.action === 'reject') ||
              (action === 'return' && h.action === 'return')),
        ) ?? null;
      const actorName =
        str(histMatch?.actorDisplayFa) ||
        resolveMonitoringActorDisplayClient(
          histMatch?.actorId,
          histMatch?.actorRole,
          caseDetail,
          ctx.organNames ?? {},
          ctx.roleTitleFromIam,
        ) ||
        def.label;
      entries.push({
        id: `${caseDetail.instanceId}_${def.key}_${action}`,
        action,
        actionLabel,
        fromLevel: def.index,
        toLevel: st === 'returned' ? -1 : def.index + 1,
        actorName,
        comment: String(dec.comment ?? histMatch?.comment ?? '').trim(),
        timestamp: decidedAt,
      });
  }

  return dedupeMonitoringApprovalEntries(entries);
}

export function buildMonitoringApprovalRequest(
  caseDetail: InternshipMonitoringCaseDetail,
  flowData: InternshipMonitoringFlowTimelineData | null,
): MonitoringApprovalRequest {
  const currentNode = flowData?.currentNode ?? caseDetail.currentNode;
  const { levels, currentLevel } = buildLevels(caseDetail, currentNode);
  const status = permitStatusToRequestStatus(caseDetail.status, currentNode);
  const returnTarget =
    status === 'returned' && String(currentNode ?? '').includes('school_edit') ? 'creator' : null;

  return {
    id: caseDetail.instanceId,
    levels,
    currentLevel,
    status,
    returnTarget,
  };
}

export function buildMonitoringApprovalSummary(
  request: MonitoringApprovalRequest,
  caseDetail: InternshipMonitoringCaseDetail,
  entries: MonitoringApprovalEntry[],
): MonitoringApprovalSummary {
  const latest = entries.length ? entries[entries.length - 1]! : null;
  const currentLevel = request.levels[request.currentLevel] ?? null;

  if (request.status === 'approved') {
    return {
      title: 'مجوز تایید نهایی شده است',
      subtitle: 'همه مراحل بررسی با موفقیت طی شده‌اند.',
      note: caseDetail.issuedAt
        ? `تاریخ صدور: ${formatPersianDateTime(caseDetail.issuedAt)}`
        : 'کد پیگیری و تاییدیه نهایی در همین پرونده ثبت شده است.',
      icon: 'verified',
      tone: 'success',
    };
  }
  if (request.status === 'rejected') {
    return {
      title: 'درخواست در یکی از مراحل رد شده است',
      subtitle: 'فرایند تایید در این مرحله متوقف شده است.',
      note: latest?.comment || 'برای مشاهده علت رد، تاریخچه مجوز را بررسی کنید.',
      icon: 'cancel',
      tone: 'error',
    };
  }
  if (request.status === 'returned' && request.returnTarget === 'creator') {
    return {
      title: 'پرونده برای اصلاح به مدیر بازگشته است',
      subtitle: 'اکنون فقط مدیر می‌تواند فرم را ویرایش و دوباره ارسال کند.',
      note: latest?.comment || 'توضیح بازگشت در تاریخچه ثبت شده است.',
      icon: 'assignment_return',
      tone: 'warning',
    };
  }
  if (request.status === 'returned') {
    return {
      title: 'پرونده در گردش کارشناسی بازگشت خورده است',
      subtitle: currentLevel
        ? `درخواست برای بررسی مجدد به ${currentLevel.label} ارجاع شده است.`
        : 'درخواست برای بررسی مجدد ارجاع شده است.',
      note: latest?.comment || 'مرحله فعلی باید درباره پرونده تصمیم‌گیری کند.',
      icon: 'sync_alt',
      tone: 'info',
    };
  }
  return {
    title: 'پرونده در حال بررسی است',
    subtitle: currentLevel ? `اکنون در کارتابل ${currentLevel.label} قرار دارد.` : 'پرونده در جریان بررسی است.',
    note: latest?.actorName ? `آخرین اقدام توسط ${latest.actorName} ثبت شده است.` : 'به محض ثبت اقدام جدید، گردش مجوز به‌روزرسانی می‌شود.',
    icon: 'fact_check',
    tone: 'info',
  };
}

export const APPROVAL_LEVEL_STATUS_FA: Record<ApprovalLevelStatus, string> = {
  approved: 'تایید شده',
  rejected: 'رد شده',
  returned: 'بازگشت برای اصلاح',
  pending: 'در انتظار بررسی',
  waiting: 'در صف',
  viewed: 'مشاهده شده',
};

export const APPROVAL_ENTRY_ACTION_FA: Record<string, string> = {
  created: 'ایجاد مجوز',
  submit: 'ارسال برای بررسی',
  resubmit: 'ارسال مجدد',
  approve: 'تایید مرحله',
  reject: 'رد درخواست',
  return: 'بازگشت برای اصلاح',
  recall: 'بازگردانی از کارتابل',
};

export function formatMonitoringDisplayValue(value: unknown): string {
  if (value == null || value === '') return '—';
  return toPersianDigits(String(value));
}
