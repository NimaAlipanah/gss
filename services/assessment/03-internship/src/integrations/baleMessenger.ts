import { resolveMeduUpstreamPath } from './meduUpstream.js';
import { getMeduMessengerToken } from '../lib/meduTokenCache.js';

type BaleSendMessagePayload = {
  phone: string;
  message: string;
};

type MessengerSendMessageResult = {
  attempted: boolean;
  skippedReason?: string;
};

function env(primary: string, fallback?: string): string {
  const v = String(process.env[primary] ?? '').trim();
  if (v) return v;
  return fallback ? String(process.env[fallback] ?? '').trim() : '';
}

function baleEnabled(): boolean {
  const v = env('INTERNSHIP_BALE_MESSENGER_ENABLED', 'PREREG_BALE_MESSENGER_ENABLED').toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function shaadEnabled(): boolean {
  const raw = env('INTERNSHIP_SHAAD_MESSENGER_ENABLED', 'PREREG_SHAAD_MESSENGER_ENABLED');
  const v = (raw || env('INTERNSHIP_BALE_MESSENGER_ENABLED', 'PREREG_BALE_MESSENGER_ENABLED')).toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function baseUrl(): string {
  return (
    env('INTERNSHIP_BALE_MESSENGER_BASE_URL', 'PREREG_BALE_MESSENGER_BASE_URL') ||
    env('INTERNSHIP_MEDU_SERVICES_BASE_URL', 'PREREG_MEDU_SERVICES_BASE_URL')
  ).replace(/\/+$/, '');
}

function shaadBaseUrl(): string {
  return (env('INTERNSHIP_SHAAD_MESSENGER_BASE_URL', 'PREREG_SHAAD_MESSENGER_BASE_URL') || baseUrl()).replace(
    /\/+$/,
    '',
  );
}

function timeoutMs(): number {
  const n = Number(env('INTERNSHIP_BALE_MESSENGER_TIMEOUT_MS', 'PREREG_BALE_MESSENGER_TIMEOUT_MS'));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 15000;
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs());
  try {
    return await fetch(url, { ...init, signal: ac.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveToken(): Promise<string> {
  return env('INTERNSHIP_BALE_MESSENGER_TOKEN', 'PREREG_BALE_MESSENGER_TOKEN') || getMeduMessengerToken();
}

export async function sendBaleMessengerMessage(
  payload: BaleSendMessagePayload,
): Promise<MessengerSendMessageResult> {
  if (!baleEnabled()) return { attempted: false, skippedReason: 'disabled' };

  const phone = String(payload.phone ?? '').replace(/\D/g, '');
  const message = String(payload.message ?? '').trim();
  const base = baseUrl();
  if (!base) return { attempted: false, skippedReason: 'missing_base_url' };
  if (!phone || !message) return { attempted: false, skippedReason: 'missing_phone_or_message' };

  const token = await resolveToken();
  if (!token) return { attempted: false, skippedReason: 'missing_token_or_credentials' };

  const cookie = env('INTERNSHIP_BALE_MESSENGER_COOKIE', 'PREREG_BALE_MESSENGER_COOKIE');
  const headers: Record<string, string> = {
    Token: token,
    'Content-Type': 'application/json',
  };
  if (cookie) headers.Cookie = cookie;

  const res = await fetchWithTimeout(`${base}${resolveMeduUpstreamPath('/services/api/BaleMessenger/sendMessage', base)}`, {
    method: 'POST',
    headers,
    body: JSON.stringify([
      {
        Phone: phone,
        Message: message,
        SendType: env('INTERNSHIP_BALE_MESSENGER_SEND_TYPE', 'PREREG_BALE_MESSENGER_SEND_TYPE') || '1',
      },
    ]),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Bale sendMessage failed with HTTP ${res.status}${body ? `: ${body}` : ''}`);
  }

  return { attempted: true };
}

function shaadPhone(phone: string): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0098')) return digits.slice(2);
  if (digits.startsWith('98')) return digits;
  if (digits.startsWith('0')) return `98${digits.slice(1)}`;
  if (digits.startsWith('9')) return `98${digits}`;
  return digits;
}

export async function sendShaadMessengerMessage(
  payload: BaleSendMessagePayload,
): Promise<MessengerSendMessageResult> {
  if (!shaadEnabled()) return { attempted: false, skippedReason: 'disabled' };

  const phone = shaadPhone(payload.phone);
  const message = String(payload.message ?? '').trim();
  const base = shaadBaseUrl();
  if (!base) return { attempted: false, skippedReason: 'missing_base_url' };
  if (!phone || !message) return { attempted: false, skippedReason: 'missing_phone_or_message' };

  const token =
    env('INTERNSHIP_SHAAD_MESSENGER_TOKEN', 'PREREG_SHAAD_MESSENGER_TOKEN') || (await resolveToken());
  if (!token) return { attempted: false, skippedReason: 'missing_token_or_credentials' };

  const cookie =
    env('INTERNSHIP_SHAAD_MESSENGER_COOKIE', 'PREREG_SHAAD_MESSENGER_COOKIE') ||
    env('INTERNSHIP_BALE_MESSENGER_COOKIE', 'PREREG_BALE_MESSENGER_COOKIE');
  const headers: Record<string, string> = {
    Token: token,
    'Content-Type': 'application/json',
  };
  if (cookie) headers.Cookie = cookie;

  const sendTypeRaw = env('INTERNSHIP_SHAAD_MESSENGER_SEND_TYPE', 'PREREG_SHAAD_MESSENGER_SEND_TYPE') || '2';
  const sendTypeNum = Number(sendTypeRaw);
  const sendType = Number.isFinite(sendTypeNum) ? sendTypeNum : sendTypeRaw;

  const res = await fetchWithTimeout(`${base}${resolveMeduUpstreamPath('/services/api/ShaadMessenger/sendMessage', base)}`, {
    method: 'POST',
    headers,
    body: JSON.stringify([
      {
        phone: Number(phone),
        message,
        sendType,
        schedule: null,
      },
    ]),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Shaad sendMessage failed with HTTP ${res.status}${body ? `: ${body}` : ''}`);
  }

  return { attempted: true };
}
