/**
 * Maps the prototype's remote models (timingPermissions / approvalRequests)
 * to the real internship service API — without touching prototype UI code.
 */
import { splitOrgPath } from '../roles';
import type { LegacyGateway } from './shims';
import {
  cancelCase,
  decideItem,
  decideLocation,
  deleteCase,
  getCase,
  listKartabl,
  listKartablOutbox,
  listMyCases,
  listMyLocations,
  listSchoolLocations,
  listSchoolOperationalClasses,
  listSchoolStudents,
  fetchMyStudentProfile,
  requestPermitItemRevision,
  revokePermitItem,
  saveCase,
  saveLocation,
  assignLocationByManager,
  reviseApprovedLocationByManager,
  fetchLocationPostCompletionActions,
  saveOperationalClass,
  deleteOperationalClass,
  type PermissionItem,
  type TimingPermissionCase,
} from '../api/internship';
import {
  coalesceTimingCasesFetch,
  invalidateTimingCasesCache,
  timingCasesCacheKey,
  timingCasesUserKey,
  type TimingCasesScope,
} from './timingCasesCache';
import { mergeStudentProfileFields } from './studentProfileMerge';
import { enrichRowsWithSchoolLocalId } from '../utils/enrichSchoolLocalIds';

const EXPERT_ROLES = new Set(['region_expert', 'province_expert', 'hq']);

function orgPathTier(path: unknown): 'hq' | 'province' | 'region' | 'school' | 'unknown' {
  const raw = String(path || '').trim().replace(/\u200c/g, '').replace(/\s+/g, '');
  if (!raw) return 'unknown';
  const p = raw.replace(/^ir2o2/i, 'IR2O2');
  if (p === 'IR2O2') return 'hq';
  if (!/^IR2O2/i.test(raw)) return 'unknown';
  const tail = p.slice(5);
  const segments: string[] = [];
  const re = /O[a-z0-9]*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(tail)) !== null) {
    segments.push(match[0]!);
  }
  if (segments.length === 1) return 'province';
  if (segments.length === 2) return 'region';
  if (segments.length >= 3) return 'school';
  return 'unknown';
}

function shouldUseKartabl(ctx: { state: Record<string, unknown> }): boolean {
  const user = (ctx.state.currentUser as { role?: string; path?: string; orgPath?: string; _orgPath?: string } | null | undefined) || null;
  const role = String(user?.role || '');
  if (EXPERT_ROLES.has(role)) return true;
  const tier = orgPathTier(user?.path || user?.orgPath || user?._orgPath || '');
  return tier === 'region' || tier === 'province' || tier === 'hq';
}

function mapCaseStatus(status: string): string {
  const s = String(status || '').toLowerCase();
  if (s === 'draft') return 'draft';
  if (s === 'in_progress') return 'in_progress';
  // تابستان-خارج و مسیرهای نهایی‌شده — یک وضعیت نمایشی «تأیید نهایی»
  if (s === 'approved' || s === 'issued' || s === 'registered') return 'approved';
  if (s === 'rejected') return 'rejected';
  return s || 'draft';
}

function mapArStatus(caseStatus: string): string {
  const s = mapCaseStatus(caseStatus);
  if (s === 'approved') return 'approved';
  if (s === 'rejected') return 'rejected';
  return 'in_progress';
}

function defaultStageDecisions() {
  const waiting = { status: 'waiting', viewedAt: null, decidedAt: null, comment: '' };
  return { '1': { ...waiting }, '2': { ...waiting }, '3': { ...waiting } };
}

function apiItemToPrototype(item: PermissionItem) {
  const state = String(item.state || 'draft_stage_1');
  const currentStage = Number(item.currentStage ?? 1);
  const workflowBase = (item.workflow as Record<string, unknown> | undefined) || {};
  const permitNumber = String(item.permitNumber ?? '').trim() || null;
  const issuedAt = String(item.issuedAt ?? '').trim() || null;
  // In backend responses, `item.state/currentStage` are authoritative and may be ahead of
  // a stale nested workflow object. Keep workflow in sync to avoid wrong inbox/outbox split.
  const workflow = {
    ...workflowBase,
    state,
    currentStage,
    locked: item.isLocked ?? Boolean(workflowBase.locked),
    finalDecision: workflowBase.finalDecision ?? null,
    stageDecisions: (workflowBase.stageDecisions as Record<string, unknown> | undefined) || defaultStageDecisions(),
  } as Record<string, unknown>;
  return {
    id: item.id,
    periodType: item.periodType || '',
    locationScope: item.locationScope || '',
    major: item.major || '',
    majorBranch: item.majorBranch || '',
    grade: item.grade || '',
    courseHours: item.courseHours ?? null,
    operationalPlan: item.operationalPlan || {},
    state,
    currentStage,
    isLocked: item.isLocked ?? false,
    workflow,
    flowInstanceId: item.flowInstanceId,
    updatedAt: item.updatedAt,
    permitNumber,
    issuedAt,
    authCode: permitNumber,
    postCompletion: item.postCompletion ?? null,
    postCompletionRevision: item.postCompletionRevision ?? false,
  };
}

function resolveCaseIssuanceMeta(items: ReturnType<typeof apiItemToPrototype>[]) {
  const issuedItems = items.filter((it) => {
    const state = String(it.state || '');
    const wfState = String((it.workflow as Record<string, unknown> | undefined)?.state || '');
    return (
      state === 'approved_final' ||
      state === 'issued' ||
      state === 'registered' ||
      wfState === 'approved_final' ||
      wfState === 'issued' ||
      wfState === 'registered'
    );
  });
  const primary = issuedItems[0] ?? null;
  const authCode = String(primary?.permitNumber || primary?.authCode || '').trim() || null;
  const authIssuedAt = String(primary?.issuedAt || '').trim() || null;
  return { issuedItems, authCode, authIssuedAt };
}

function apiCaseToPrototype(row: TimingPermissionCase) {
  const items = (Array.isArray(row.items) ? row.items : []).map(apiItemToPrototype);
  const first = items[0];
  const schoolOrgPath = String(row.school_org_path || '').trim();
  const issuance = resolveCaseIssuanceMeta(items);
  const status = mapCaseStatus(row.status);
  return {
    id: row.id,
    managerId: row.manager_id,
    managerName: row.manager_name,
    school: row.school,
    region: row.region,
    province: row.province,
    schoolOrgPath,
    schoolLocalId: String((row as { school_local_id?: string }).school_local_id || '').trim() || undefined,
    schoolStageTypeLabel: String(row.school_stage_type_label || '').trim() || null,
    periodType: first?.periodType || '',
    locationScope: first?.locationScope || '',
    academicYear: row.academic_year,
    major: first?.major || '',
    majorBranch: first?.majorBranch || '',
    grade: first?.grade || '',
    courseHours: first?.courseHours ?? null,
    operationalPlan: first?.operationalPlan || {},
    caseTitle: row.case_title,
    caseDescription: row.case_description,
    items,
    issuedItems: issuance.issuedItems,
    authCode: issuance.authCode,
    authIssuedAt: issuance.authIssuedAt,
    status,
    approvalRequestId: `ar_${row.id}`,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    history: Array.isArray((row as TimingPermissionCase).history)
      ? (row as TimingPermissionCase).history
      : [],
  };
}

function synthesizeApprovalRequests(
  cases: ReturnType<typeof apiCaseToPrototype>[],
): Record<string, unknown>[] {
  return cases
    .filter((c) => c.status !== 'draft')
    .map((c) => {
      const geo = splitOrgPath(c.schoolOrgPath || '');
      return {
        id: c.approvalRequestId || `ar_${c.id}`,
        type: 'timing_permission',
        entityId: c.id,
        currentLevel: 0,
        levels: [],
        status: mapArStatus(c.status),
        createdBy: c.managerId,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        sourcePath: c.schoolOrgPath || null,
        sourceRegionPath: geo.regionPath,
        sourceProvincePath: geo.provincePath,
        _inExpertOutbox: lastExpertOutboxCaseIds.has(String(c.id)),
      };
    });
}

type PrototypeTimingCase = ReturnType<typeof apiCaseToPrototype>;

/** ids returned by scope=kartabl-outbox for the last expert kartabl fetch (shared with approvalRequests). */
let lastExpertOutboxCaseIds = new Set<string>();

async function loadExpertKartablCasesFromApi(): Promise<TimingPermissionCase[]> {
  const [inbox, outbox] = await Promise.all([listKartabl(), listKartablOutbox()]);
  lastExpertOutboxCaseIds = new Set(outbox.map((row) => String(row.id)));
  const merged = mergeTimingCaseRowsFromApi(inbox, outbox);
  return merged;
}

function mergeTimingCaseRowsFromApi(
  inbox: TimingPermissionCase[],
  outbox: TimingPermissionCase[],
): TimingPermissionCase[] {
  const byId = new Map<string, TimingPermissionCase>();
  for (const row of [...inbox, ...outbox]) {
    const id = String(row.id);
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, row);
      continue;
    }
    const seen = new Set((existing.items || []).map((it) => String(it.id)));
    const mergedItems = [...(existing.items || [])];
    for (const it of row.items || []) {
      const itemId = String(it.id);
      if (!seen.has(itemId)) {
        mergedItems.push(it);
        seen.add(itemId);
      }
    }
    byId.set(id, { ...existing, ...row, items: mergedItems });
  }
  return [...byId.values()];
}

async function loadTimingCasesFromApi(ctx: { state: Record<string, unknown> }): Promise<PrototypeTimingCase[]> {
  let rows: TimingPermissionCase[];
  if (shouldUseKartabl(ctx)) {
    rows = await loadExpertKartablCasesFromApi();
  } else {
    lastExpertOutboxCaseIds = new Set();
    rows = await listMyCases();
  }
  const mapped = rows.map(apiCaseToPrototype);
  return enrichRowsWithSchoolLocalId(mapped);
}

async function fetchTimingCases(ctx: { state: Record<string, unknown> }): Promise<PrototypeTimingCase[]> {
  const scope: TimingCasesScope = shouldUseKartabl(ctx) ? 'kartabl' : 'mine';
  const userKey = timingCasesUserKey(ctx);
  const key = timingCasesCacheKey(scope, userKey);
  return coalesceTimingCasesFetch(key, () => loadTimingCasesFromApi(ctx));
}

function invalidateTimingCasesAfterMutation(): void {
  invalidateTimingCasesCache();
}

function isApiCaseId(id: unknown): id is string {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

function flattenPrototypeTimingItem(
  item: Record<string, unknown>,
  caseRec: Record<string, unknown>,
): Record<string, unknown> {
  const pd = (item.permissionData as Record<string, unknown> | undefined) || {};
  const pick = (key: string) => item[key] ?? pd[key] ?? caseRec[key];
  const op =
    item.operationalPlan ||
    pd.operationalPlan ||
    caseRec.operationalPlan ||
    {};
  const opRecord =
    op && typeof op === 'object' && !Array.isArray(op)
      ? { ...(op as Record<string, unknown>) }
      : {};
  const planTitle = String(
    opRecord.planTitle ??
      opRecord.title ??
      item.title ??
      item.planTitle ??
      caseRec.planTitle ??
      caseRec.title ??
      '',
  ).trim();
  if (planTitle) {
    if (!opRecord.planTitle) opRecord.planTitle = planTitle;
    if (!opRecord.title) opRecord.title = planTitle;
  }
  return {
    ...item,
    periodType: pick('periodType'),
    locationScope: pick('locationScope'),
    major: pick('major'),
    majorBranch: pick('majorBranch'),
    grade: pick('grade'),
    courseHours: item.courseHours ?? pd.courseHours ?? caseRec.courseHours,
    operationalPlan: opRecord,
    ...(planTitle ? { title: planTitle, planTitle } : {}),
  };
}

function prototypeRecordToApiPayload(rec: Record<string, unknown>) {
  const rawItems = Array.isArray(rec.items) ? rec.items : [];
  const mergedItems =
    rawItems.length > 0
      ? rawItems.map((it) => flattenPrototypeTimingItem(it as Record<string, unknown>, rec))
      : [
          {
            id: `item_${Date.now()}`,
            periodType: rec.periodType,
            locationScope: rec.locationScope,
            major: rec.major,
            majorBranch: rec.majorBranch,
            grade: rec.grade,
            courseHours: rec.courseHours,
            operationalPlan: rec.operationalPlan || {},
          },
        ];

  return {
    id: isApiCaseId(rec.id) ? rec.id : undefined,
    submitMode: rec.submitMode || 'submit',
    caseTitle: rec.caseTitle,
    caseDescription: rec.caseDescription,
    academicYear: rec.academicYear,
    managerName: rec.managerName,
    school: rec.school,
    region: rec.region,
    province: rec.province,
    items: mergedItems,
  };
}

function resolveCaseId(
  value: { requestId?: string; itemId?: string; id?: string },
  ctx: { state: Record<string, unknown> },
): string | null {
  if (value.id && isApiCaseId(value.id)) return String(value.id);
  const ars = (ctx.state.approvalRequests as { id?: string; entityId?: string }[]) || [];
  const ar = ars.find((r) => String(r.id) === String(value.requestId));
  if (ar?.entityId) return String(ar.entityId);
  const tps = (ctx.state.timingPermissions as { id?: string; items?: { id?: string }[] }[]) || [];
  for (const tp of tps) {
    if ((tp.items || []).some((it) => String(it.id) === String(value.itemId))) return String(tp.id);
    if (String(tp.id) === String(value.requestId || '').replace(/^ar_/, '')) return String(tp.id);
  }
  if (value.requestId && String(value.requestId).startsWith('ar_')) {
    return String(value.requestId).slice(3);
  }
  return null;
}

async function fetchLocations(ctx: { state: Record<string, unknown> }): Promise<Record<string, unknown>[]> {
  const user = (ctx.state.currentUser as { role?: string } | null | undefined) || null;
  const role = String(user?.role || '');
  if (role === 'manager') {
    return (await listSchoolLocations()) as Record<string, unknown>[];
  }
  if (role === 'student') {
    return (await listMyLocations()) as Record<string, unknown>[];
  }
  return [];
}

async function fetchUsers(ctx: { state: Record<string, unknown> }): Promise<Record<string, unknown>[]> {
  const user = (ctx.state.currentUser as Record<string, unknown> | null | undefined) || null;
  const role = String(user?.role || '');
  if (role === 'manager' || role === 'supervisor' || role === 'workshop_expert') {
    try {
      const roster = (await listSchoolStudents()) as Record<string, unknown>[];
      if (user?.id) {
        const meId = String(user.id);
        if (!roster.some((u) => String(u.id) === meId)) {
          return [user, ...roster];
        }
      }
      return roster;
    } catch {
      return user ? [user] : [];
    }
  }
  if (role === 'student' && user) {
    try {
      const profile = await fetchMyStudentProfile();
      return [mergeStudentProfileFields(user, profile || {})];
    } catch {
      return [user];
    }
  }
  return user ? [user] : [];
}

async function fetchOperationalClasses(ctx: { state: Record<string, unknown> }): Promise<Record<string, unknown>[]> {
  const user = (ctx.state.currentUser as { role?: string } | null | undefined) || null;
  const role = String(user?.role || '');
  if (role === 'manager' || role === 'supervisor' || role === 'workshop_expert') {
    return (await listSchoolOperationalClasses()) as Record<string, unknown>[];
  }
  return [];
}

export const internshipLegacyGateway: LegacyGateway = async (modelName, action, value, ctx) => {
  if (modelName === 'users') {
    if (action === 'fetch') {
      return fetchUsers(ctx);
    }
    return null;
  }

  if (modelName === 'locations') {
    if (action === 'fetch') {
      return fetchLocations(ctx);
    }
    if (action === 'create' || action === 'update') {
      const payload = (value || {}) as Record<string, unknown>;
      const { record: saved, warning } = await saveLocation(payload);
      const out = { ...(saved as Record<string, unknown>) };
      if (warning) out._persistWarning = warning;
      return out;
    }
    if (action === 'decide') {
      const v = (value || {}) as {
        id?: string;
        status?: string;
        note?: string;
        decisionMode?: string;
        addToLocationBank?: boolean;
        supervisorInquiryOutcome?: string;
        workshopExpertPersonnelId?: string;
        supervisorInquiryAt?: string;
        supervisorInquirySnapshot?: Record<string, unknown>;
      };
      if (!v.id || !v.status) throw new Error('شناسه یا وضعیت تصمیم محل کارآموزی نامعتبر است');
      const saved = await decideLocation(String(v.id), v.status as 'approved' | 'returned' | 'rejected', {
        note: v.note,
        decisionMode: v.decisionMode === 'inside_school_classify' ? 'inside_school_classify' : 'standard',
        addToLocationBank: v.addToLocationBank === true,
        supervisorInquiryOutcome: v.supervisorInquiryOutcome,
        workshopExpertPersonnelId: v.workshopExpertPersonnelId,
        supervisorInquiryAt: v.supervisorInquiryAt,
        supervisorInquirySnapshot: v.supervisorInquirySnapshot,
      });
      return saved as Record<string, unknown>;
    }
    if (action === 'assign') {
      const payload = (value || {}) as Record<string, unknown>;
      const saved = await assignLocationByManager(payload);
      return saved as Record<string, unknown>;
    }
    if (action === 'post-completion-actions') {
      const payload = (value || {}) as { id?: string };
      const id = String(payload.id || '').trim();
      if (!id) throw new Error('شناسه محل برای وضعیت ویرایش نامعتبر است');
      return (await fetchLocationPostCompletionActions(id)) as unknown as Record<string, unknown>;
    }
    if (action === 'post-approval-revise') {
      const payload = (value || {}) as Record<string, unknown>;
      const id = String(payload.id || payload.registrationId || '').trim();
      if (!id) throw new Error('شناسه محل برای ویرایش نامعتبر است');
      const body = { ...payload };
      delete body.id;
      delete body.registrationId;
      const saved = await reviseApprovedLocationByManager(id, body);
      return saved as Record<string, unknown>;
    }
    return null;
  }

  if (modelName === 'classes') {
    if (action === 'fetch') {
      return fetchOperationalClasses(ctx);
    }
    if (action === 'create' || action === 'update') {
      const payload = (value || {}) as Record<string, unknown>;
      if (Array.isArray(payload)) {
        return null;
      }
      const saved = await saveOperationalClass(payload);
      return saved as Record<string, unknown>;
    }
    if (action === 'delete') {
      const payload = (value || {}) as Record<string, unknown>;
      const classId = String(payload.id || '').trim();
      if (!classId) throw new Error('شناسه کلاس برای حذف یافت نشد');
      const result = await deleteOperationalClass(classId);
      return {
        id: classId,
        deleted: true,
        mode: result.mode ?? 'hard_draft',
        status: result.status,
      };
    }
    return null;
  }

  if (modelName === 'timingPermissions') {
    if (action === 'fetch') {
      return fetchTimingCases(ctx);
    }
    if (action === 'fetch-one') {
      const caseId = resolveCaseId(value || {}, ctx);
      if (!caseId) throw new Error('شناسه پرونده برای بارگذاری یافت نشد');
      const saved = await getCase(caseId);
      invalidateTimingCasesAfterMutation();
      return apiCaseToPrototype(saved);
    }
    if (action === 'create' || action === 'update') {
      const payload = prototypeRecordToApiPayload((value || {}) as Record<string, unknown>);
      const saved = await saveCase(payload);
      invalidateTimingCasesAfterMutation();
      return apiCaseToPrototype(saved);
    }
    if (action === 'cancel') {
      const caseId = resolveCaseId(value || {}, ctx);
      if (!caseId) throw new Error('شناسه پرونده برای ابطال یافت نشد');
      const saved = await cancelCase(caseId, (value as { reason?: string })?.reason);
      invalidateTimingCasesAfterMutation();
      return apiCaseToPrototype(saved);
    }
    if (action === 'delete') {
      const caseId = resolveCaseId(value || {}, ctx);
      if (!caseId) throw new Error('شناسه پرونده برای حذف یافت نشد');
      await deleteCase(caseId);
      invalidateTimingCasesAfterMutation();
      return { id: caseId, deleted: true };
    }
    if (action === 'approve-item' || action === 'reject-item' || action === 'return-item') {
      const v = (value || {}) as { requestId?: string; itemId?: string; comment?: string };
      const caseId = resolveCaseId(v, ctx);
      if (!caseId || !v.itemId) throw new Error('پرونده یا آیتم برای تصمیم‌گیری یافت نشد');
      const decision =
        action === 'approve-item' ? 'approve' : action === 'reject-item' ? 'reject' : 'return';
      const saved = await decideItem(caseId, String(v.itemId), decision, v.comment);
      invalidateTimingCasesAfterMutation();
      return apiCaseToPrototype(saved);
    }
    if (action === 'request-item-revision') {
      const v = (value || {}) as { id?: string; itemId?: string; reason?: string };
      const caseId = resolveCaseId(v, ctx);
      if (!caseId || !v.itemId) throw new Error('پرونده یا آیتم برای ویرایش یافت نشد');
      const result = await requestPermitItemRevision(caseId, String(v.itemId), String(v.reason || ''));
      invalidateTimingCasesAfterMutation();
      return {
        case: result.case ? apiCaseToPrototype(result.case) : null,
        message: result.message || 'مجوز برای ویرایش باز شد',
      };
    }
    if (action === 'revoke-item') {
      const v = (value || {}) as {
        id?: string;
        itemId?: string;
        reason?: string;
        confirmCascade?: boolean;
      };
      const caseId = resolveCaseId(v, ctx);
      if (!caseId || !v.itemId) throw new Error('پرونده یا آیتم برای ابطال یافت نشد');
      const result = await revokePermitItem(
        caseId,
        String(v.itemId),
        String(v.reason || ''),
        Boolean(v.confirmCascade),
      );
      invalidateTimingCasesAfterMutation();
      return {
        case: result.case ? apiCaseToPrototype(result.case) : null,
        message: result.message || 'مجوز ابطال شد',
        cascadedClassIds: result.cascadedClassIds || [],
      };
    }
    return null;
  }

  if (modelName === 'approvalRequests' && action === 'fetch') {
    const cases = await fetchTimingCases(ctx);
    return synthesizeApprovalRequests(cases);
  }

  return null;
};
