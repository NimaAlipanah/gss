/**
 * تعریف داینامیک فرایندهای رصد — از runtime policies + پیش‌فرض‌های ماژول.
 */
import { query } from '../db/index.js';
import {
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  type InternshipRuntimePoliciesDocument,
} from './internshipRuntimePolicies.js';

export type MonitoringLookupKind = 'school_local_id' | 'student_national_id';

export type InternshipMonitoringProcessDefinition = {
  processKey: string;
  flowKey: string;
  tabLabel: string;
  enabled: boolean;
  dataSource:
    | 'permit_requests'
    | 'location_registrations'
    | 'operational_classes'
    | 'course_staff_assignment_profiles'
    | 'class_grade_profiles'
    | 'daily_reports';
  lookup?: {
    kind: MonitoringLookupKind;
    label: string;
    minDigits?: number;
  };
  treeEnabled: boolean;
};

const DEFAULT_PROCESSES: InternshipMonitoringProcessDefinition[] = [
  {
    processKey: 'permit',
    flowKey: 'internship.request.approval.v1',
    tabLabel: 'مجوز کارورزی',
    enabled: true,
    dataSource: 'permit_requests',
    lookup: { kind: 'school_local_id', label: 'جستجوی سریع با کد مدرسه', minDigits: 4 },
    treeEnabled: true,
  },
  {
    processKey: 'location',
    flowKey: 'internship.location.registration.v1',
    tabLabel: 'ثبت محل کارورزی',
    enabled: true,
    dataSource: 'location_registrations',
    lookup: { kind: 'student_national_id', label: 'جستجو با کد ملی هنرجو', minDigits: 10 },
    treeEnabled: true,
  },
  {
    processKey: 'classification',
    flowKey: 'internship.classification.v1',
    tabLabel: 'کلاس‌بندی',
    enabled: true,
    dataSource: 'operational_classes',
    lookup: { kind: 'school_local_id', label: 'جستجو با کد مدرسه', minDigits: 4 },
    treeEnabled: true,
  },
  {
    processKey: 'staff_assignment',
    flowKey: 'internship.staff.assignment.v1',
    tabLabel: 'تخصیص نیروی اداری',
    enabled: true,
    dataSource: 'course_staff_assignment_profiles',
    lookup: { kind: 'school_local_id', label: 'جستجو با کد مدرسه', minDigits: 4 },
    treeEnabled: true,
  },
  {
    processKey: 'grade_certificate',
    flowKey: 'internship.grade.submission.v1',
    tabLabel: 'نمرات و گواهی',
    enabled: true,
    dataSource: 'class_grade_profiles',
    lookup: { kind: 'school_local_id', label: 'جستجو با کد مدرسه', minDigits: 4 },
    treeEnabled: true,
  },
];

type RuntimePolicyDoc = InternshipRuntimePoliciesDocument;

async function loadRuntimePolicies(): Promise<RuntimePolicyDoc> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data);
  } catch {
    return mergeInternshipRuntimePoliciesFromDb(null);
  }
}

function mergeProcess(
  base: InternshipMonitoringProcessDefinition,
  policy?: RuntimePolicyDoc[string],
): InternshipMonitoringProcessDefinition | null {
  const mon = policy?.monitoring;
  const enabled = typeof mon?.enabled === 'boolean' ? mon.enabled : base.enabled;
  if (enabled === false) return null;
  return {
    ...base,
    ...mon,
    processKey: base.processKey,
    flowKey: (mon as { flowKey?: string } | undefined)?.flowKey || base.flowKey,
    dataSource: mon?.dataSource || base.dataSource,
    lookup: mon?.lookup
      ? ({ ...base.lookup, ...mon.lookup } as InternshipMonitoringProcessDefinition['lookup'])
      : base.lookup,
    treeEnabled: typeof mon?.treeEnabled === 'boolean' ? mon.treeEnabled : base.treeEnabled,
    enabled: true,
  };
}

export async function listInternshipMonitoringProcesses(): Promise<InternshipMonitoringProcessDefinition[]> {
  const policies = await loadRuntimePolicies();
  const out: InternshipMonitoringProcessDefinition[] = [];
  for (const base of DEFAULT_PROCESSES) {
    const merged = mergeProcess(base, policies[base.flowKey]);
    if (merged?.enabled) out.push(merged);
  }
  for (const [flowKey, policy] of Object.entries(policies)) {
    if (DEFAULT_PROCESSES.some((p) => p.flowKey === flowKey)) continue;
    const mon = policy?.monitoring;
    if (!mon || mon.enabled === false) continue;
    out.push({
      processKey: mon.processKey || flowKey.replace(/\./g, '_'),
      flowKey,
      tabLabel: mon.tabLabel || flowKey,
      enabled: true,
      dataSource: mon.dataSource || 'permit_requests',
      lookup: mon.lookup,
      treeEnabled: mon.treeEnabled !== false,
    });
  }

  // فرایند بدون فلو — سیاست ماژولی جدا
  try {
    const { loadDailyReportsPolicy, DAILY_REPORTS_MODULE_POLICY_KEY } = await import(
      './dailyReportsPolicy.js'
    );
    const dailyPolicy = await loadDailyReportsPolicy();
    if (dailyPolicy.monitoring.enabled !== false) {
      const already = out.some((p) => p.processKey === dailyPolicy.monitoring.processKey);
      if (!already) {
        out.push({
          processKey: dailyPolicy.monitoring.processKey,
          flowKey: DAILY_REPORTS_MODULE_POLICY_KEY,
          tabLabel: dailyPolicy.monitoring.tabLabel,
          enabled: true,
          dataSource: 'daily_reports',
          treeEnabled: dailyPolicy.monitoring.treeEnabled === true,
        });
      }
    }
  } catch {
    /* ignore */
  }

  return out;
}

export async function getMonitoringProcessByKey(
  processKey: string,
): Promise<InternshipMonitoringProcessDefinition | null> {
  const all = await listInternshipMonitoringProcesses();
  return all.find((p) => p.processKey === processKey) ?? null;
}

export const LOCATION_STATUS_FA: Record<string, string> = {
  draft: 'پیش‌نویس',
  submitted: 'ارسال شده',
  returned: 'بازگشت جهت اصلاح',
  approved: 'تایید شده',
  rejected: 'رد شده',
};

export function normalizeNationalIdDigits(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  let out = '';
  for (const ch of s) {
    const i = fa.indexOf(ch);
    if (i >= 0) out += String(i);
    else if (ch >= '0' && ch <= '9') out += ch;
  }
  return out.length === 10 && /^[0-9]+$/.test(out) ? out : null;
}
