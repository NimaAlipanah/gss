/** Shared SSO session payload so legacy bootstrap does not re-fetch `/me/internship`. */

export type InternshipSessionUser = {
  id?: number | string;
  username?: string;
  displayName?: string;
  roles?: string[];
  activeRole?: string | null;
};

export type InternshipSessionPayload = {
  ok?: boolean;
  user?: InternshipSessionUser;
  impersonation?: unknown;
  internshipAccess?: { code?: string; message?: string } | null;
};

export type InternshipSessionSnapshot = {
  fetchedAt: number;
  payload: InternshipSessionPayload;
};

const SNAPSHOT_KEY = '__INTERNSHIP_SESSION_SNAPSHOT__';
const DEFAULT_MAX_AGE_MS = 120_000;

function readWindowSnapshot(): InternshipSessionSnapshot | null {
  if (typeof window === 'undefined') return null;
  const snap = (window as unknown as Record<string, unknown>)[SNAPSHOT_KEY];
  if (!snap || typeof snap !== 'object') return null;
  const row = snap as InternshipSessionSnapshot;
  if (!row.payload || typeof row.fetchedAt !== 'number') return null;
  return row;
}

export function publishInternshipSessionSnapshot(payload: InternshipSessionPayload): void {
  if (typeof window === 'undefined') return;
  (window as unknown as Record<string, unknown>)[SNAPSHOT_KEY] = {
    fetchedAt: Date.now(),
    payload,
  } satisfies InternshipSessionSnapshot;
}

/** Drop cached `/me/internship` payload — required after impersonation start/stop. */
export function clearInternshipSessionSnapshot(): void {
  if (typeof window === 'undefined') return;
  delete (window as unknown as Record<string, unknown>)[SNAPSHOT_KEY];
}

export function consumeInternshipSessionSnapshot(
  maxAgeMs = DEFAULT_MAX_AGE_MS,
): InternshipSessionPayload | null {
  if (maxAgeMs <= 0) return null;
  const snap = readWindowSnapshot();
  if (!snap) return null;
  if (Date.now() - snap.fetchedAt > maxAgeMs) return null;
  return snap.payload;
}

export async function fetchInternshipSessionOrSnapshot(
  url: string,
  init?: RequestInit,
  maxAgeMs = DEFAULT_MAX_AGE_MS,
): Promise<{ payload: InternshipSessionPayload; fromSnapshot: boolean }> {
  const cached = consumeInternshipSessionSnapshot(maxAgeMs);
  if (cached?.ok && cached.user) {
    return { payload: cached, fromSnapshot: true };
  }

  const res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  const payload = (await res.json().catch(() => null)) as InternshipSessionPayload | null;
  if (!res.ok || !payload?.ok || !payload.user) {
    throw new Error('auth_failed');
  }
  publishInternshipSessionSnapshot(payload);
  return { payload, fromSnapshot: false };
}
