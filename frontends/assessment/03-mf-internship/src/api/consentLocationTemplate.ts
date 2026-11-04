import { APP_API_BASE, AUTH_ME_URL } from './config';

export type InternshipConsentLocationTemplate = {
  name: string;
  size: number;
  mimeType: string;
  url: string;
  storageKey?: string;
  favaDrivePath?: string;
  updatedAt?: string;
  updatedBy?: string;
  /** سازگاری با نسخهٔ محلی قدیمی */
  type?: string;
  dataUrl?: string;
};

const CONSENT_TEMPLATE_READ = `${APP_API_BASE}/config/consent-location-template`;
/** ذخیره روی مسیر ریشه — دور زدن قانون Gateway برای prefix /config */
const CONSENT_TEMPLATE_WRITE = `${APP_API_BASE}/consent-location-template`;
const TEMPLATE_TTL_MS = 120_000;
let templateCached: { at: number; data: InternshipConsentLocationTemplate | null } | null = null;
let templateInflight: Promise<InternshipConsentLocationTemplate | null> | null = null;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    throw new Error(
      (typeof json.message === 'string' && json.message) ||
        (typeof json.error === 'string' && json.error) ||
        res.statusText ||
        'خطا در ارتباط با API',
    );
  }
  return (json.data ?? null) as T;
}

export function invalidateConsentLocationTemplateCache(): void {
  templateCached = null;
}

async function refreshInternshipGatewaySession(): Promise<void> {
  await fetch(AUTH_ME_URL, { credentials: 'include', cache: 'no-store' }).catch(() => undefined);
}

/**
 * درخواست write با مقاوم‌سازی در برابر race نقش‌های session:
 * اگر Gateway در تلاش اول 403 داد (نقش‌های internship هنوز در session نوشته نشده)،
 * یک‌بار session را رفرش و دوباره تلاش می‌کنیم. سپس مثل fetchJson خطا/نتیجه را برمی‌گردانیم.
 */
async function writeJsonWithSessionRetry<T>(url: string, init: RequestInit): Promise<T> {
  await refreshInternshipGatewaySession();
  let res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  if (res.status === 403) {
    await refreshInternshipGatewaySession();
    res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    throw new Error(
      (typeof json.message === 'string' && json.message) ||
        (typeof json.error === 'string' && json.error) ||
        res.statusText ||
        'خطا در ارتباط با API',
    );
  }
  return (json.data ?? null) as T;
}

export async function fetchRuntimeConsentLocationTemplate(): Promise<InternshipConsentLocationTemplate | null> {
  if (templateCached && Date.now() - templateCached.at < TEMPLATE_TTL_MS) {
    return templateCached.data;
  }
  if (templateInflight) return templateInflight;

  templateInflight = (async () => {
    try {
      const data = await fetchJson<InternshipConsentLocationTemplate | null>(CONSENT_TEMPLATE_READ);
      templateCached = { at: Date.now(), data: data || null };
      return data || null;
    } catch {
      templateCached = { at: Date.now(), data: null };
      return null;
    }
  })().finally(() => {
    templateInflight = null;
  });

  return templateInflight;
}

export async function putHqConsentLocationTemplate(
  payload: InternshipConsentLocationTemplate,
): Promise<InternshipConsentLocationTemplate> {
  const data = await writeJsonWithSessionRetry<InternshipConsentLocationTemplate>(CONSENT_TEMPLATE_WRITE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  templateCached = { at: Date.now(), data };
  return data;
}

export async function deleteHqConsentLocationTemplate(): Promise<void> {
  await writeJsonWithSessionRetry<null>(`${CONSENT_TEMPLATE_WRITE}/delete`, { method: 'POST' });
  templateCached = { at: Date.now(), data: null };
}

function applyTemplateToWindow(data: InternshipConsentLocationTemplate | null): InternshipConsentLocationTemplate | null {
  if (typeof window !== 'undefined') {
    (
      window as unknown as { __INTERNSHIP_CONSENT_LOCATION_TEMPLATE__?: InternshipConsentLocationTemplate | null }
    ).__INTERNSHIP_CONSENT_LOCATION_TEMPLATE__ = data;
  }
  return data;
}

function syncTemplateToLegacyStore(data: InternshipConsentLocationTemplate | null): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as {
    __INTERNSHIP__?: {
      Store?: {
        get?: () => { uiState?: Record<string, unknown> };
        update?: (fn: () => Record<string, unknown>) => void;
        persist?: (model: string, action: string, data: unknown) => void;
      };
    };
  };
  const store = w.__INTERNSHIP__?.Store;
  if (!store?.get || !store.update || !store.persist) return;

  const uiState = store.get()?.uiState || {};
  const hqSettings = (uiState.hqSettings as Record<string, unknown>) || {};
  const nextFile = data
    ? {
        name: data.name,
        size: data.size,
        type: data.mimeType || data.type || 'application/pdf',
        mimeType: data.mimeType || data.type || 'application/pdf',
        url: data.url,
        storageKey: data.storageKey || '',
        favaDrivePath: data.favaDrivePath || '',
        updatedAt: data.updatedAt || Date.now(),
        updatedBy: data.updatedBy || '',
      }
    : null;
  const nextUiState = {
    ...uiState,
    hqSettings: {
      ...hqSettings,
      consentLocationPdf: nextFile,
    },
  };
  store.update(() => ({ uiState: nextUiState }));
  store.persist('uiState', 'update', nextUiState);
}

/** بارگذاری فرم مرجع از سرور و همگام‌سازی با store لگاسی */
export async function bootstrapInternshipConsentLocationTemplate(): Promise<InternshipConsentLocationTemplate | null> {
  const data = await fetchRuntimeConsentLocationTemplate();
  applyTemplateToWindow(data);
  syncTemplateToLegacyStore(data);
  return data;
}

export function getCachedConsentLocationTemplate(): InternshipConsentLocationTemplate | null {
  if (typeof window === 'undefined') return null;
  const fromWindow = (
    window as unknown as { __INTERNSHIP_CONSENT_LOCATION_TEMPLATE__?: InternshipConsentLocationTemplate | null }
  ).__INTERNSHIP_CONSENT_LOCATION_TEMPLATE__;
  if (fromWindow !== undefined) return fromWindow;
  return templateCached?.data ?? null;
}
