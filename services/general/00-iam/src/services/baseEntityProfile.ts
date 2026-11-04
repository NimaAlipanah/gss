/**
 * فراخوانی سرویس base-entity برای ایجاد پروفایل شخص-سازمان (پس از تایید درخواست).
 */
// const BASE_ENTITY_URL = process.env.BASE_ENTITY_URL || 'http://localhost:4001';
// const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET || 'change-me-internal';

// export interface CreateProfilePayload {
//   pr_rand_id: string;
//   or_rand_id: string;
//   branch?: string;
//   or_path?: string[] | null;
//   or_path?: string[] | null;
//   status?: number;
//   meta?: Record<string, unknown> | null;
// }

// export async function createProfileInBaseEntity(payload: CreateProfilePayload): Promise<{ ok: boolean; data?: unknown; message?: string }> {
//   const url = `${BASE_ENTITY_URL.replace(/\/+$/, '')}/api/v1/base-entity/internal/profiles`;
//   try {
//     const today = new Date().toISOString().slice(0, 10);

//     const res = await fetch(url, {
//       method: 'POST',
//       headers: {
//         'Content-Type': 'application/json',
//         'X-Internal-Secret': INTERNAL_SECRET,
//       },
//       body: JSON.stringify({
//         pr_rand_id: payload.pr_rand_id,
//         or_rand_id: payload.or_rand_id,
//         branch: payload.branch ?? 'default',
//         or_path: payload.or_path ?? null,
//         status: payload.status ?? 1,
//         start_date: today,
//         meta: payload.meta ?? null,
//       }),
//     });
//     const json = await res.json().catch(() => ({}));
//     if (!res.ok) {
//       return { ok: false, message: (json as { message?: string }).message || res.statusText };
//     }
//     return { ok: true, data: (json as { data?: unknown }).data };
//   } catch (err) {
//     const msg = err instanceof Error ? err.message : String(err);
//     console.error('createProfileInBaseEntity error:', msg);
//     return { ok: false, message: msg };
//   }
// }
