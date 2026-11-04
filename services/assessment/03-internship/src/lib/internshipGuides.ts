export const INTERNSHIP_GUIDES_CONFIG_KEY = 'hq_internship_guides';

export type InternshipGuidePlacement = {
  surface: string;
  trigger?: 'info_icon' | 'field_focus' | 'page_top';
  flowKey?: string;
  formKey?: string;
  sectionId?: string;
  fieldId?: string;
  role?: string;
  route?: string;
};

export type InternshipGuideItem = {
  id: string;
  title: string;
  body: string;
  severity?: 'info' | 'warning' | 'success' | 'error';
  enabled: boolean;
  placement: InternshipGuidePlacement;
};

export type InternshipGuidesDocument = {
  guides: InternshipGuideItem[];
};

export const DEFAULT_INTERNSHIP_GUIDES: InternshipGuidesDocument = {
  guides: [
    {
      id: 'timing_permission_manager_intro',
      title: 'راهنمای ثبت مجوز دوره',
      body: 'پس از تکمیل اطلاعات هر آیتم مجوز، پرونده را ارسال کنید تا در کارتابل کارشناس منطقه بررسی شود.',
      severity: 'info',
      enabled: true,
      placement: {
        surface: 'legacy_page',
        trigger: 'page_top',
        role: 'manager',
        route: 'timing-permission',
        flowKey: 'internship.request.approval.v1',
      },
    },
    {
      id: 'timing_approvals_expert_intro',
      title: 'راهنمای کارتابل تایید',
      body: 'تصمیم شما پس از ثبت در موتور گردش‌کار اعمال می‌شود. در صورت بازگشت، مدیر هنرستان می‌تواند پرونده را اصلاح کند.',
      severity: 'info',
      enabled: true,
      placement: {
        surface: 'legacy_page',
        trigger: 'page_top',
        role: 'region_expert',
        route: 'timing-approvals',
        flowKey: 'internship.request.approval.v1',
      },
    },
  ],
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizePlacement(raw: unknown): InternshipGuidePlacement {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const surface = str(p.surface) || 'legacy_page';
  return {
    surface,
    trigger:
      str(p.trigger) === 'field_focus'
        ? 'field_focus'
        : str(p.trigger) === 'page_top'
          ? 'page_top'
          : 'info_icon',
    flowKey: str(p.flowKey) || undefined,
    formKey: str(p.formKey) || undefined,
    sectionId: str(p.sectionId) || undefined,
    fieldId: str(p.fieldId) || undefined,
    role: str(p.role) || undefined,
    route: str(p.route) || undefined,
  };
}

export function mergeInternshipGuidesFromDb(raw: unknown): InternshipGuidesDocument {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as { guides?: unknown }) : {};
  const rawGuides = Array.isArray(source.guides) ? source.guides : [];
  const defaultsById = new Map(DEFAULT_INTERNSHIP_GUIDES.guides.map((g) => [g.id, g]));
  const seen = new Set<string>();
  const guides: InternshipGuideItem[] = [];
  for (const item of rawGuides) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const g = item as Record<string, unknown>;
    const id = str(g.id);
    if (!id) continue;
    const base = defaultsById.get(id);
    guides.push({
      id,
      title: str(g.title) || base?.title || id,
      body: str(g.body) || base?.body || '',
      severity: ['info', 'warning', 'success', 'error'].includes(str(g.severity))
        ? (str(g.severity) as InternshipGuideItem['severity'])
        : base?.severity || 'info',
      enabled: g.enabled === false ? false : true,
      placement: normalizePlacement(g.placement ?? base?.placement),
    });
    seen.add(id);
  }
  for (const guide of DEFAULT_INTERNSHIP_GUIDES.guides) {
    if (!seen.has(guide.id)) guides.push(guide);
  }
  return { guides };
}

export function validateInternshipGuidesDocument(doc: InternshipGuidesDocument): void {
  if (!doc || !Array.isArray(doc.guides)) throw new Error('ساختار راهنماها نامعتبر است.');
  for (const guide of doc.guides) {
    if (!str(guide.id)) throw new Error('شناسه راهنما الزامی است.');
    if (!str(guide.title)) throw new Error('عنوان راهنما الزامی است.');
    if (!str(guide.placement?.surface)) throw new Error('محل نمایش راهنما الزامی است.');
  }
}
