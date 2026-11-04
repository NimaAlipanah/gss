/**
 * سیاست ماژولی دفتر گزارشات (بدون flowKey منتشرشده).
 */
import { query } from '../db/index.js';
import {
  evaluatePolicyWindow,
  validatePolicyWindowRange,
  type PolicyWindowLike,
} from './internshipPolicyWindow.js';

export const DAILY_REPORTS_POLICY_CONFIG_KEY = 'hq_internship_daily_reports_policy';
export const DAILY_REPORTS_PROCESS_KEY = 'daily_reports';
export const DAILY_REPORTS_MODULE_POLICY_KEY = 'internship.daily.reports';

export type DailyReportsModulePolicy = {
  availability: {
    useWindow: boolean;
    startAt: string;
    endAt: string;
    outsideWindowMessageFa: string;
  };
  monitoring: {
    enabled: boolean;
    tabLabel: string;
    processKey: string;
    dataSource: 'daily_reports';
    treeEnabled: boolean;
  };
};

export const DEFAULT_DAILY_REPORTS_POLICY: DailyReportsModulePolicy = {
  availability: {
    useWindow: false,
    startAt: '',
    endAt: '',
    outsideWindowMessageFa: 'در حال حاضر امکان ثبت گزارش روزانه وجود ندارد.',
  },
  monitoring: {
    enabled: true,
    tabLabel: 'گزارشات روزانه',
    processKey: DAILY_REPORTS_PROCESS_KEY,
    dataSource: 'daily_reports',
    treeEnabled: false,
  },
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function mergeDailyReportsPolicyFromDb(raw: unknown): DailyReportsModulePolicy {
  const base: DailyReportsModulePolicy = JSON.parse(JSON.stringify(DEFAULT_DAILY_REPORTS_POLICY));
  if (!raw || typeof raw !== 'object') return base;
  const p = raw as Record<string, unknown>;
  if (p.availability && typeof p.availability === 'object') {
    const a = p.availability as Record<string, unknown>;
    base.availability = {
      useWindow: typeof a.useWindow === 'boolean' ? a.useWindow : base.availability.useWindow,
      startAt: typeof a.startAt === 'string' ? a.startAt : base.availability.startAt,
      endAt: typeof a.endAt === 'string' ? a.endAt : base.availability.endAt,
      outsideWindowMessageFa:
        typeof a.outsideWindowMessageFa === 'string'
          ? a.outsideWindowMessageFa
          : base.availability.outsideWindowMessageFa,
    };
  }
  if (p.monitoring && typeof p.monitoring === 'object') {
    const m = p.monitoring as Record<string, unknown>;
    base.monitoring = {
      enabled: typeof m.enabled === 'boolean' ? m.enabled : base.monitoring.enabled,
      tabLabel: typeof m.tabLabel === 'string' && m.tabLabel.trim() ? m.tabLabel : base.monitoring.tabLabel,
      processKey: DAILY_REPORTS_PROCESS_KEY,
      dataSource: 'daily_reports',
      treeEnabled: typeof m.treeEnabled === 'boolean' ? m.treeEnabled : base.monitoring.treeEnabled,
    };
  }
  return base;
}

export function validateDailyReportsPolicy(policy: DailyReportsModulePolicy): void {
  if (policy.availability.useWindow) {
    validatePolicyWindowRange(
      policy.availability.startAt,
      policy.availability.endAt,
      'بازهٔ فعال بودن دفتر گزارشات',
    );
  }
}

export async function loadDailyReportsPolicy(): Promise<DailyReportsModulePolicy> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [DAILY_REPORTS_POLICY_CONFIG_KEY],
    );
    return mergeDailyReportsPolicyFromDb(r.rows[0]?.config_data);
  } catch {
    return mergeDailyReportsPolicyFromDb(null);
  }
}

export function evaluateDailyReportsAvailability(
  policy: DailyReportsModulePolicy,
  nowMs = Date.now(),
): { ok: true } | { ok: false; message: string } {
  return evaluatePolicyWindow(
    policy.availability as PolicyWindowLike,
    nowMs,
    str(policy.availability.outsideWindowMessageFa) ||
      DEFAULT_DAILY_REPORTS_POLICY.availability.outsideWindowMessageFa,
  );
}
