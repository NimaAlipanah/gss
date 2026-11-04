import type { AuthenticatedRequest } from '../middleware/auth.js';
import { resolveInternshipPortraitDisplayUrl } from './internshipPortraitDisplayUrl.js';

const SAVABEGH_SERVICE = (process.env.SAVABEGH_URL || 'http://localhost:4015').replace(/\/+$/, '');

type SavabeghPersonImageResponse = {
  ok?: boolean;
  data?: {
    primary?: { displayUrl?: string | null; sourceType?: string | null; mimeType?: string | null } | null;
    images?: Array<{ displayUrl?: string | null; sourceType?: string | null; mimeType?: string | null }>;
  };
};

function str(v: unknown): string {
  return String(v ?? '').trim();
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

export type InternshipPortraitLookup = {
  displayUrl: string;
  mimeType: string;
  source: 'fava' | 'base64' | 'sida';
};

function mapSavabeghDisplayUrl(
  displayUrl: string,
  sourceType?: string | null,
  mimeType?: string | null,
): InternshipPortraitLookup | null {
  const resolved = resolveInternshipPortraitDisplayUrl(displayUrl);
  if (!resolved) return null;

  if (resolved.startsWith('data:image/')) {
    return {
      displayUrl: resolved,
      mimeType: mimeType || resolved.slice(5, resolved.indexOf(';')) || 'image/jpeg',
      source: 'base64',
    };
  }

  if (resolved.includes('/file-get/') || sourceType === 'dana_file') {
    return {
      displayUrl: resolved,
      mimeType: mimeType || 'image/jpeg',
      source: 'fava',
    };
  }

  if (/^https?:\/\//i.test(resolved) && /ImageStudent\//i.test(resolved)) {
    return {
      displayUrl: resolved,
      mimeType: mimeType || 'image/jpeg',
      source: 'sida',
    };
  }

  return {
    displayUrl: resolved,
    mimeType: mimeType || 'image/jpeg',
    source: resolved.startsWith('data:') ? 'base64' : 'fava',
  };
}

/** عکس پرسنلی از endpoint موجود سوابق — GET /person-image?prRandId= */
export async function fetchSavabeghPersonPortrait(
  req: AuthenticatedRequest,
  prRandId: string,
): Promise<InternshipPortraitLookup | null> {
  const id = str(prRandId);
  if (!id) return null;

  try {
    const res = await fetch(
      `${SAVABEGH_SERVICE}/api/v1/savabegh/person-image?prRandId=${encodeURIComponent(id)}`,
      { method: 'GET', headers: gatewayHeaders(req) },
    );
    if (!res.ok) return null;
    const json = (await res.json().catch(() => ({}))) as SavabeghPersonImageResponse;
    const primaryUrl = str(json?.data?.primary?.displayUrl);
    if (primaryUrl) {
      return mapSavabeghDisplayUrl(
        primaryUrl,
        json?.data?.primary?.sourceType,
        json?.data?.primary?.mimeType,
      );
    }
    const first = json?.data?.images?.find((x) => str(x?.displayUrl));
    if (!first) return null;
    return mapSavabeghDisplayUrl(str(first.displayUrl), first.sourceType, first.mimeType);
  } catch {
    return null;
  }
}
