import { query } from '../db/index.js';

/**
 * فازبندی لانچ تدریجی — قابل ویرایش از بک‌آفیس.
 * پیش‌فرض: location_registration = فاز ۱ (مجوز دوره) + فاز ۲ (ثبت محل کارورزی)
 */
export const INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY = 'hq_internship_launch_phases';

export type InternshipNavVisibility = 'dimmed' | 'hidden';

export type InternshipLaunchPhasesDocument = {
  currentLaunchPhase: string;
  unlaunchedNavVisibility: InternshipNavVisibility;
  launchDisabledHint: string;
  /** صدور و چاپ معرفینامه محل کارورزی خارج از هنرستان — قابل فعال‌سازی از مدیر اپ */
  introductionLetterEnabled: boolean;
  launchedRoutesByPhase: Record<string, Record<string, string[]>>;
  phaseLabels: Record<string, string>;
};

export const HQ_ADMIN_WORKFLOW_ROUTES = [
  'workflows/hq-runtime',
  'workflows/hq-impersonate',
  'workflows/hq-role-access',
  'workflows/hq-reset',
] as const;

export const HQ_ANALYTICS_WORKFLOW_ROUTES = ['workflows/hq-analytics'] as const;

export const PERMIT_MONITORING_WORKFLOW_ROUTES = ['workflows/permit-monitoring'] as const;

export const HQ_TERRITORY_WORKFLOW_ROUTES = ['workflows/hq-users'] as const;

export const IMPLIED_LAUNCH_CHILD_ROUTES: Record<string, string | string[]> = {
  'timing-approvals-detail': 'timing-approvals',
  'timing-permission-create': 'timing-permission',
  'class-classification': 'classes',
  'class-detail': 'classes',
  'admin-staff-assignment': 'hr',
  'admin-staff-assignment-form': 'admin-staff-assignment',
  'reports-create': 'reports',
  'reports-detail': ['reports', 'reports-review', 'reports-list'],
  'centers-detail': 'centers',
  'centers-experiences-queue': 'centers',
  'experiences-review': 'centers',
  'course-experience': ['location', 'centers'],
  experiences: ['location', 'centers'],
};

function unionRoutes(base: string[], extra: readonly string[]): string[] {
  const seen = new Set(base);
  const out = [...base];
  for (const route of extra) {
    if (!seen.has(route)) {
      seen.add(route);
      out.push(route);
    }
  }
  return out;
}

const DAILY_REPORTS_ROUTES_BY_ROLE: Record<string, readonly string[]> = {
  student: ['reports', 'reports-create', 'reports-detail'],
  manager: ['reports-review', 'reports-detail'],
  supervisor: ['reports-review', 'reports-detail'],
  workshop_expert: ['reports-review', 'reports-detail'],
  region_expert: ['reports-list', 'reports-detail'],
  province_expert: ['reports-list', 'reports-detail'],
  hq: ['reports-list', 'reports-detail'],
};

const SURVEY_RESULTS_ROUTES_BY_ROLE: Record<string, readonly string[]> = {
  manager: ['survey-results'],
  supervisor: ['survey-results'],
  workshop_expert: ['survey-results'],
  region_expert: ['survey-results'],
  province_expert: ['survey-results'],
  hq: ['survey-results'],
};

const LOCATION_REGISTRATION_BASE: Record<string, string[]> = {
  manager: [
    'dashboard',
    'location-review',
    'students-directory',
    'classes',
    'class-classification',
    'class-detail',
    'hr',
    'admin-staff-assignment',
    'admin-staff-assignment-form',
    'reports-review',
    'reports-detail',
    'timing-permission',
    'timing-permission-create',
    'timing-approvals',
    'timing-approvals-detail',
    ...PERMIT_MONITORING_WORKFLOW_ROUTES,
    'workflows/permit-verify',
    'action-feedback',
  ],
  region_expert: [
    'dashboard',
    ...PERMIT_MONITORING_WORKFLOW_ROUTES,
    'workflows/permit-verify',
    'timing-approvals',
    'timing-approvals-detail',
    'admin-staff-region-review',
    ...HQ_TERRITORY_WORKFLOW_ROUTES,
    'centers',
    'centers-detail',
    'survey-results',
    'reports-list',
    'action-feedback',
  ],
  province_expert: [
    'dashboard',
    ...PERMIT_MONITORING_WORKFLOW_ROUTES,
    'workflows/permit-verify',
    'timing-approvals',
    'timing-approvals-detail',
    ...HQ_TERRITORY_WORKFLOW_ROUTES,
    'centers',
    'centers-detail',
    'survey-results',
    'reports-list',
    'action-feedback',
  ],
  hq: [
    'dashboard',
    'timing-approvals',
    'timing-approvals-detail',
    ...HQ_ANALYTICS_WORKFLOW_ROUTES,
    ...PERMIT_MONITORING_WORKFLOW_ROUTES,
    'workflows/permit-verify',
    ...HQ_ADMIN_WORKFLOW_ROUTES,
    ...HQ_TERRITORY_WORKFLOW_ROUTES,
    'centers',
    'centers-detail',
    'survey-results',
    'reports-list',
    'action-feedback',
  ],
  student: ['dashboard', 'location', 'reports', 'reports-create', 'reports-detail', 'experiences'],
  supervisor: ['dashboard', 'reports-review', 'reports-detail'],
  workshop_expert: ['dashboard', 'reports-review', 'reports-detail'],
};

const MANAGER_CLASS_STAFF_ROUTES = [
  'classes',
  'class-classification',
  'class-detail',
  'hr',
  'admin-staff-assignment',
  'admin-staff-assignment-form',
  'reports-review',
  'reports-detail',
] as const;

/** پیش‌فرض — هم‌تراز با legacy-prototype/helper/config/launchPhases.js */
export const DEFAULT_INTERNSHIP_LAUNCH_PHASES: InternshipLaunchPhasesDocument = {
  currentLaunchPhase: 'location_registration',
  unlaunchedNavVisibility: 'dimmed',
  launchDisabledHint: 'به‌زودی — در فاز بعدی فعال می‌شود',
  introductionLetterEnabled: false,
  phaseLabels: {
    timing_permission: 'فاز ۱ — مجوز دوره کارآموزی',
    location_registration: 'فاز ۲ — ثبت محل کارورزی',
    class_classification: 'فاز ۳ — کلاس‌بندی و تخصیص نیرو',
    full: 'همهٔ بخش‌ها فعال',
  },
  launchedRoutesByPhase: {
    location_registration: {
      ...LOCATION_REGISTRATION_BASE,
    },
    class_classification: {
      ...LOCATION_REGISTRATION_BASE,
      manager: unionRoutes(LOCATION_REGISTRATION_BASE.manager, MANAGER_CLASS_STAFF_ROUTES),
    },
    timing_permission: {
      manager: [
        'dashboard',
        'timing-permission',
        'timing-permission-create',
        'timing-approvals',
        'timing-approvals-detail',
        ...PERMIT_MONITORING_WORKFLOW_ROUTES,
        'workflows/permit-verify',
        'action-feedback',
      ],
      region_expert: [
        'dashboard',
        ...PERMIT_MONITORING_WORKFLOW_ROUTES,
        'workflows/permit-verify',
        'timing-approvals',
        'timing-approvals-detail',
        ...HQ_TERRITORY_WORKFLOW_ROUTES,
        'action-feedback',
      ],
      province_expert: [
        'dashboard',
        ...PERMIT_MONITORING_WORKFLOW_ROUTES,
        'workflows/permit-verify',
        'timing-approvals',
        'timing-approvals-detail',
        ...HQ_TERRITORY_WORKFLOW_ROUTES,
        'action-feedback',
      ],
      hq: [
        'dashboard',
        'timing-approvals',
        'timing-approvals-detail',
        ...HQ_ANALYTICS_WORKFLOW_ROUTES,
        ...PERMIT_MONITORING_WORKFLOW_ROUTES,
        'workflows/permit-verify',
        ...HQ_ADMIN_WORKFLOW_ROUTES,
        ...HQ_TERRITORY_WORKFLOW_ROUTES,
        'action-feedback',
      ],
      student: ['dashboard'],
      supervisor: ['dashboard'],
      workshop_expert: ['dashboard'],
    },
    full: {
      manager: ['*'],
      region_expert: ['*'],
      province_expert: ['*'],
      hq: ['*'],
      student: ['*'],
      supervisor: ['*'],
      workshop_expert: ['*'],
    },
  },
};

const ROLE_KEYS = ['manager', 'region_expert', 'province_expert', 'hq', 'student', 'supervisor', 'workshop_expert'] as const;

function normalizeRoutesList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((x) => String(x ?? '').trim()).filter(Boolean);
}

function ensureImplicitChildRoutes(routes: string[]): string[] {
  const out = [...routes];
  const seen = new Set(routes);
  for (const [child, parent] of Object.entries(IMPLIED_LAUNCH_CHILD_ROUTES)) {
    const parents = Array.isArray(parent) ? parent : [parent];
    if (parents.some((p) => seen.has(p)) && !seen.has(child)) {
      out.push(child);
      seen.add(child);
    }
  }
  return out;
}

const CENTERS_BANK_ROUTES = ['centers', 'centers-detail'] as const;

/** نقش‌های کارشناسی/ستاد که بانک مراکز در فاز ثبت محل باید باز باشد */
const CENTERS_LAUNCH_EXPERT_ROLES = ['region_expert', 'province_expert', 'hq'] as const;

/** فعال‌سازی دفتر گزارشات روی کانفیگ ذخیره‌شدهٔ فاز لانچ */
function normalizeDailyReportsLaunchRoutes(
  doc: InternshipLaunchPhasesDocument,
): InternshipLaunchPhasesDocument {
  for (const [phaseKey, phase] of Object.entries(doc.launchedRoutesByPhase)) {
    if (!phase || typeof phase !== 'object') continue;
    if (phaseKey === 'timing_permission') continue;
    for (const [role, extras] of Object.entries(DAILY_REPORTS_ROUTES_BY_ROLE)) {
      const list = phase[role];
      if (!Array.isArray(list) || list.includes('*')) continue;
      phase[role] = ensureImplicitChildRoutes(unionRoutes(list, extras));
    }
  }
  return doc;
}

/** فعال‌سازی نتایج نظرسنجی روی کانفیگ ذخیره‌شدهٔ فاز لانچ */
function normalizeSurveyResultsLaunchRoutes(
  doc: InternshipLaunchPhasesDocument,
): InternshipLaunchPhasesDocument {
  for (const [phaseKey, phase] of Object.entries(doc.launchedRoutesByPhase)) {
    if (!phase || typeof phase !== 'object') continue;
    if (phaseKey === 'timing_permission') continue;
    for (const [role, extras] of Object.entries(SURVEY_RESULTS_ROUTES_BY_ROLE)) {
      const list = phase[role];
      if (!Array.isArray(list) || list.includes('*')) continue;
      phase[role] = ensureImplicitChildRoutes(unionRoutes(list, extras));
    }
  }
  return doc;
}

/** بانک مراکز برای کارشناسان منطقه/استان و ستاد در فازهای پس از مجوز دوره */
function normalizeCentersBankLaunchRoutes(
  doc: InternshipLaunchPhasesDocument,
): InternshipLaunchPhasesDocument {
  for (const [phaseKey, phase] of Object.entries(doc.launchedRoutesByPhase)) {
    if (!phase || typeof phase !== 'object') continue;
    if (phaseKey === 'timing_permission') continue;
    for (const role of CENTERS_LAUNCH_EXPERT_ROLES) {
      const list = phase[role];
      if (!Array.isArray(list) || list.includes('*')) continue;
      phase[role] = ensureImplicitChildRoutes(unionRoutes(list, CENTERS_BANK_ROUTES));
    }
  }
  return doc;
}

/** مهاجرت مسیرهای قدیمی + فعال‌سازی مسیرهای جدید تخصیص عوامل اداری روی کانفیگ ذخیره‌شده */
function normalizeStaffAssignmentLaunchRoutes(
  doc: InternshipLaunchPhasesDocument,
): InternshipLaunchPhasesDocument {
  for (const phase of Object.values(doc.launchedRoutesByPhase)) {
    if (!phase || typeof phase !== 'object') continue;
    if (Array.isArray(phase.manager)) {
      phase.manager = phase.manager.map((r) =>
        r === 'staff-assignment' ? 'admin-staff-assignment' : r,
      );
      phase.manager = ensureImplicitChildRoutes(phase.manager);
      if (phase.manager.includes('hr') && !phase.manager.includes('admin-staff-assignment')) {
        phase.manager.push('admin-staff-assignment');
      }
    }
    if (Array.isArray(phase.region_expert)) {
      phase.region_expert = phase.region_expert.map((r) =>
        r === 'staff-assignment-region' ? 'admin-staff-region-review' : r,
      );
      if (
        !phase.region_expert.includes('*') &&
        phase.region_expert.includes('timing-approvals') &&
        !phase.region_expert.includes('admin-staff-region-review')
      ) {
        phase.region_expert.push('admin-staff-region-review');
      }
    }
  }
  return normalizeCentersBankLaunchRoutes(
    normalizeSurveyResultsLaunchRoutes(normalizeDailyReportsLaunchRoutes(doc)),
  );
}

export function mergeInternshipLaunchPhasesFromDb(raw: unknown): InternshipLaunchPhasesDocument {
  const base = JSON.parse(JSON.stringify(DEFAULT_INTERNSHIP_LAUNCH_PHASES)) as InternshipLaunchPhasesDocument;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return normalizeStaffAssignmentLaunchRoutes(base);
  }
  const src = raw as Partial<InternshipLaunchPhasesDocument>;
  if (typeof src.currentLaunchPhase === 'string' && src.currentLaunchPhase.trim()) {
    base.currentLaunchPhase = src.currentLaunchPhase.trim();
  }
  if (src.unlaunchedNavVisibility === 'hidden' || src.unlaunchedNavVisibility === 'dimmed') {
    base.unlaunchedNavVisibility = src.unlaunchedNavVisibility;
  }
  if (typeof src.launchDisabledHint === 'string') {
    base.launchDisabledHint = src.launchDisabledHint;
  }
  if (typeof src.introductionLetterEnabled === 'boolean') {
    base.introductionLetterEnabled = src.introductionLetterEnabled;
  }
  if (src.phaseLabels && typeof src.phaseLabels === 'object') {
    base.phaseLabels = { ...base.phaseLabels, ...src.phaseLabels };
  }
  if (src.launchedRoutesByPhase && typeof src.launchedRoutesByPhase === 'object') {
    for (const [phase, roles] of Object.entries(src.launchedRoutesByPhase)) {
      if (!roles || typeof roles !== 'object') continue;
      base.launchedRoutesByPhase[phase] = base.launchedRoutesByPhase[phase] ?? {};
      for (const role of ROLE_KEYS) {
        const list = (roles as Record<string, unknown>)[role];
        if (list != null) {
          base.launchedRoutesByPhase[phase]![role] = ensureImplicitChildRoutes(normalizeRoutesList(list));
        }
      }
    }
  }
  return normalizeStaffAssignmentLaunchRoutes(base);
}

export function validateInternshipLaunchPhasesDocument(doc: InternshipLaunchPhasesDocument): void {
  if (!doc.currentLaunchPhase?.trim()) throw new Error('فاز جاری الزامی است.');
  const phase = doc.launchedRoutesByPhase[doc.currentLaunchPhase];
  if (!phase) throw new Error('فاز جاری در launchedRoutesByPhase تعریف نشده است.');
}

export function isRouteLaunchedInDoc(
  doc: InternshipLaunchPhasesDocument,
  role: string,
  route: string,
): boolean {
  const phase = doc.launchedRoutesByPhase[doc.currentLaunchPhase];
  if (!phase) return true;
  const routes = phase[role] ?? ['dashboard'];
  if (routes.includes('*')) return true;
  if (routes.includes(route)) return true;
  const parentRoute = IMPLIED_LAUNCH_CHILD_ROUTES[route];
  if (Array.isArray(parentRoute)) {
    return parentRoute.some((p) => routes.includes(p));
  }
  return !!(parentRoute && routes.includes(parentRoute));
}

export function isIntroductionLetterEnabledInDoc(doc: InternshipLaunchPhasesDocument): boolean {
  return doc.introductionLetterEnabled === true;
}

export async function loadInternshipLaunchPhasesDocument(): Promise<InternshipLaunchPhasesDocument> {
  const r = await query<{ config_data: unknown }>(
    `SELECT config_data FROM internship.app_config
     WHERE config_key = $1 AND is_active = true LIMIT 1`,
    [INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY],
  );
  return mergeInternshipLaunchPhasesFromDb(r.rows[0]?.config_data);
}
