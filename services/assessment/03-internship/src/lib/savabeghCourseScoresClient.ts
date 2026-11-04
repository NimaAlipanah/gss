import type { AuthenticatedRequest } from '../middleware/auth.js';

const SAVABEGH_SERVICE = (process.env.SAVABEGH_URL || 'http://localhost:4015').replace(/\/+$/, '');

export type SavabeghCourseScoreDto = {
  courseCode: string | null;
  majorCode: string | null;
  majorProcess?: string | null;
  gradeTypeId: number | null;
  score: number | null;
  scoreProcess?: number | null;
  timeYear: string | null;
  registerType?: string | null;
  /** 1=حاضر، 0=غیبت غیرموجه، 2=غیبت موجه */
  absence?: number | null;
};

type SavabeghCourseScoresResponse = {
  ok?: boolean;
  data?: Array<{
    courseCode?: string | null;
    majorCode?: string | null;
    majorProcess?: string | null;
    gradeTypeId?: number | null;
    score?: number | null;
    scoreProcess?: number | null;
    timeYear?: string | null;
    registerType?: string | null;
    absence?: number | null;
  }>;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function parseNullableNumber(raw: unknown): number | null {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function gatewayHeaders(req: AuthenticatedRequest): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/json' };
  const uid = str(req.headers['x-user-id'] ?? req.user?.id);
  if (uid) h['X-User-Id'] = uid;
  const roles = str(req.headers['x-user-roles']);
  if (roles) h['X-User-Roles'] = roles;
  const active = str(req.headers['x-active-role'] ?? req.user?.activeRole);
  if (active) h['X-Active-Role'] = active;
  const auth = str(req.headers.authorization);
  if (auth) h.authorization = auth;
  return h;
}

function mapScoreRow(r: NonNullable<SavabeghCourseScoresResponse['data']>[number]): SavabeghCourseScoreDto {
  return {
    courseCode: r.courseCode ? str(r.courseCode) : null,
    majorCode:
      r.majorCode != null && str(r.majorCode)
        ? str(r.majorCode)
        : r.majorProcess != null && str(r.majorProcess)
          ? str(r.majorProcess)
          : null,
    majorProcess: r.majorProcess != null ? str(r.majorProcess) : null,
    gradeTypeId: r.gradeTypeId ?? null,
    score:
      r.score != null && Number.isFinite(Number(r.score))
        ? Number(r.score)
        : r.scoreProcess != null && Number.isFinite(Number(r.scoreProcess))
          ? Number(r.scoreProcess)
          : null,
    scoreProcess:
      r.scoreProcess != null && Number.isFinite(Number(r.scoreProcess)) ? Number(r.scoreProcess) : null,
    timeYear: r.timeYear ? str(r.timeYear) : null,
    registerType: r.registerType ? str(r.registerType) : null,
    absence: parseNullableNumber(r.absence),
  };
}

export type SavabeghCourseScoreQuery = {
  timeYear?: string;
  courseCode?: string;
  gradeTypeId?: number;
};

type ScoresCacheEntry = { expiresAt: number; scores: SavabeghCourseScoreDto[] };

const scoresMemCache = new Map<string, ScoresCacheEntry>();

function scoresCacheTtlMs(): number {
  const raw = Number(String(process.env.SAVABEGH_COURSE_SCORES_MEM_CACHE_TTL_SEC ?? '300').trim());
  const sec = Number.isFinite(raw) && raw > 0 ? Math.min(Math.floor(raw), 3600) : 300;
  return sec * 1000;
}

export function savabeghCourseScoresCacheKey(
  natProcess: string,
  filters?: SavabeghCourseScoreQuery,
): string {
  const nat = str(natProcess).replace(/\D/g, '');
  return [
    nat,
    str(filters?.timeYear),
    str(filters?.courseCode),
    filters?.gradeTypeId != null ? String(filters.gradeTypeId) : '',
  ].join(':');
}

function readScoresCache(key: string): SavabeghCourseScoreDto[] | null {
  const hit = scoresMemCache.get(key);
  if (!hit) return null;
  if (Date.now() >= hit.expiresAt) {
    scoresMemCache.delete(key);
    return null;
  }
  return hit.scores;
}

function writeScoresCache(key: string, scores: SavabeghCourseScoreDto[]): void {
  scoresMemCache.set(key, { expiresAt: Date.now() + scoresCacheTtlMs(), scores });
}

export async function fetchSavabeghCourseScores(
  req: AuthenticatedRequest,
  natProcess: string,
  filters?: SavabeghCourseScoreQuery,
): Promise<SavabeghCourseScoreDto[]> {
  const nat = str(natProcess).replace(/\D/g, '');
  if (nat.length !== 10) return [];

  const cacheKey = savabeghCourseScoresCacheKey(nat, filters);
  const cached = readScoresCache(cacheKey);
  if (cached) return cached;

  const q = new URLSearchParams({ natprocess: nat });
  if (filters?.timeYear) q.set('timeYear', str(filters.timeYear));
  if (filters?.courseCode) q.set('courseCode', str(filters.courseCode));
  if (filters?.gradeTypeId != null && Number.isFinite(filters.gradeTypeId)) {
    q.set('gradeTypeId', String(filters.gradeTypeId));
  }

  try {
    const res = await fetch(`${SAVABEGH_SERVICE}/api/v1/savabegh/course-scores?${q}`, {
      method: 'GET',
      headers: gatewayHeaders(req),
    });
    if (!res.ok) return [];
    const json = (await res.json().catch(() => ({}))) as SavabeghCourseScoresResponse;
    const rows = Array.isArray(json.data) ? json.data : [];
    const scores = rows.map(mapScoreRow);
    writeScoresCache(cacheKey, scores);
    return scores;
  } catch {
    return [];
  }
}
