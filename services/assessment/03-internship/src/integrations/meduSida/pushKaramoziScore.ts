import { getMeduSidaConfig, resolveSidaUpstreamPath } from './config.js';
import {
  interpretSidaKaramoziHttp,
  type SidaKaramoziPushOutcome,
  type SidaKaramoziScoreBody,
} from '../../lib/sidaGradeExportPlan.js';

const SIDA_KARAMOZI_SCORE_PATH = '/services/sida/api/StudentInfo/GetScoresFromNewKaramozi';

export async function pushKaramoziScoreToSida(
  body: SidaKaramoziScoreBody,
  fetchFn: typeof fetch = fetch,
): Promise<SidaKaramoziPushOutcome> {
  const cfg = getMeduSidaConfig();
  const path = resolveSidaUpstreamPath(SIDA_KARAMOZI_SCORE_PATH, cfg.baseUrl);
  const url = `${cfg.baseUrl}${path}`;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), cfg.requestTimeoutMs);
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
      body: JSON.stringify(body),
      signal: ac.signal,
    });
    const text = await res.text();
    return interpretSidaKaramoziHttp(res.status, text);
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      return { ok: false, code: 'SIDA_TIMEOUT', message: 'زمان درخواست به سیدا تمام شد.' };
    }
    return { ok: false, code: 'SIDA_UNREACHABLE', message: 'ارتباط با سیدا قطع است.' };
  } finally {
    clearTimeout(timer);
  }
}
