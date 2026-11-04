import { sequelize } from '../config/database';
import { QueryTypes } from 'sequelize';

export interface PathPatternConfig {
  prefix: string;
  paramName: string;
}

let cache: PathPatternConfig[] = [];
const CACHE_REFRESH_MS = 60 * 1000; // ۱ دقیقه

/**
 * بارگذاری الگوهای مسیر از دیتابیس SSO و به‌روزرسانی کش
 */
export async function loadPathPatternConfigs(): Promise<PathPatternConfig[]> {
  try {
    const rows = await sequelize.query<{ prefix: string; param_name: string }>(
      `SELECT prefix, param_name FROM gateway_path_patterns ORDER BY LENGTH(prefix) DESC, sort_order ASC NULLS LAST, id ASC`,
      { type: QueryTypes.SELECT }
    );
    const list = (Array.isArray(rows) ? rows : [rows]).map((r) => ({
      prefix: r.prefix,
      paramName: r.param_name,
    }));
    cache = list;
    return list;
  } catch (err) {
    console.error('Gateway: load path patterns from DB failed', err);
    return cache;
  }
}

/**
 * برگرداندن کش الگوها (همگام)
 */
export function getPathPatternConfigs(): PathPatternConfig[] {
  return cache;
}

/**
 * شروع رفرش دوره‌ای کش (بعد از اولین بارگذاری فراخوانی شود)
 */
export function startPathPatternsRefreshInterval(): void {
  setInterval(() => {
    loadPathPatternConfigs().catch(() => {});
  }, CACHE_REFRESH_MS);
}
