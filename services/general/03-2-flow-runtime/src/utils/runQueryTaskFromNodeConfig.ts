/**
 * اجرای تسک استعلام از روی config نود فلو
 * - حالت قبلی: queryType period_check | access_check
 * - حالت جدید: sourceType inline | api با validity و output
 */

import { runQueryTask, type RunQueryTaskResult, type QueryTaskSpec } from './runQueryTask.js';

export interface QueryNodeConfig {
  queryType?: string;
  periodKey?: string;
  allowedRoles?: string[];
  sourceType?: 'inline' | 'api';
  query?: string;
  dataSource?: Record<string, unknown>;
  validityType?: string;
  validityConditions?: unknown[];
  validityScript?: string;
  outputMapping?: Record<string, string>;
  outputType?: string;
  outputScript?: string;
  outputKey?: string;
  validityOutputKey?: string;
  [key: string]: unknown;
}

export interface RunQueryFromNodeConfigInput {
  config: QueryNodeConfig;
  /** دادهٔ خام (برای حالت API باید از بیرون fetch شده و پاس داده شود) */
  data?: unknown;
  /** context فلو؛ برای access_check از startedByRole استفاده می‌شود */
  context?: Record<string, unknown>;
  /** نقش کاربر فعلی (برای access_check) */
  userRole?: string;
  /** برای period_check: تابع اختیاری بررسی دوره؛ اگر نباشد به‌صورت پیش‌فرض true برمی‌گردد */
  periodCheck?: (periodKey: string) => Promise<boolean> | boolean;
}

/**
 * نتیجهٔ استعلام را از config نود محاسبه می‌کند.
 * حالت قبلی (queryType): period_check، access_check.
 * حالت جدید (sourceType): از runQueryTask با spec = config و data استفاده می‌کند.
 */
export async function runQueryTaskFromNodeConfig(
  input: RunQueryFromNodeConfigInput
): Promise<RunQueryTaskResult> {
  const { config, data = null, context = {}, userRole, periodCheck } = input;

  // ---------- حالت قبلی: queryType از پیش‌تعریف ----------
  if (config.queryType === 'period_check') {
    const periodKey = config.periodKey as string | undefined;
    let valid = true;
    if (periodKey && periodCheck) {
      valid = await Promise.resolve(periodCheck(periodKey));
    }
    return {
      data: null,
      valid,
      outputVars: {
        queryValid: valid,
        ...(config.validityOutputKey && { [config.validityOutputKey as string]: valid }),
      },
    };
  }

  if (config.queryType === 'access_check') {
    const allowedRoles = (config.allowedRoles || []) as string[];
    const role = userRole ?? (context.startedByRole as string) ?? '';
    const valid = allowedRoles.length === 0 || allowedRoles.includes(role);
    return {
      data: null,
      valid,
      outputVars: {
        queryValid: valid,
        ...(config.validityOutputKey && { [config.validityOutputKey as string]: valid }),
      },
    };
  }

  // ---------- حالت جدید: spec با sourceType / validity / output ----------
  const spec = config as unknown as QueryTaskSpec;
  return runQueryTask({
    spec,
    data: data ?? {},
    context,
  });
}
