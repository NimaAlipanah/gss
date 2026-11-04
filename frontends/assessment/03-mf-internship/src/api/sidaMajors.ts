import { internshipApiFetch } from './internshipApiFetch';

const majorLabelsInflight = new Map<string, Promise<Record<string, string>>>();

export async function fetchMajorLabels(ids: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(ids.map((id) => String(id).trim()).filter(Boolean))];
  if (!uniq.length) return {};
  const qs = uniq.map(encodeURIComponent).join(',');
  const inflight = majorLabelsInflight.get(qs);
  if (inflight) return inflight;

  const promise = (async () => {
  const res = await internshipApiFetch(`/majors/labels?ids=${qs}`, {
    headers: { Accept: 'application/json' },
  });
  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    data?: Record<string, string>;
    message?: string;
  };
  if (!res.ok || body.ok === false) {
    throw new Error(body.message || 'خطا در دریافت برچسب رشته‌ها');
  }
  return body.data ?? {};
  })().finally(() => {
    majorLabelsInflight.delete(qs);
  });

  majorLabelsInflight.set(qs, promise);
  return promise;
}
