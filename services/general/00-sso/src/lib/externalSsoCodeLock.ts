import {
  EXTERNAL_SSO_CODE_DONE_TTL_SEC,
  EXTERNAL_SSO_CODE_LOCK_TTL_SEC,
  EXTERNAL_SSO_CODE_POLL_MS,
  EXTERNAL_SSO_CODE_WAIT_MS,
  DONE_FAIL_MARKER,
  buildExternalSsoDoneOk,
  externalSsoCodeDoneKey,
  externalSsoCodeLockKey,
  parseExternalSsoDoneValue,
  sleepMs,
} from './externalSsoLoginHelpers';

export type ExternalSsoCodeLockStore = {
  set(key: string, value: string, ...args: Array<string | number>): Promise<string | null>;
  get(key: string): Promise<string | null>;
  del(key: string): Promise<number>;
};

export type ExternalSsoCodeLockOutcome =
  | { kind: 'acquired' }
  | { kind: 'duplicate_success'; returnTo: string }
  | { kind: 'duplicate_retry' };

export async function waitForExternalSsoDoneKey(
  getDone: () => Promise<string | null>,
  waitMs = EXTERNAL_SSO_CODE_WAIT_MS,
  pollMs = EXTERNAL_SSO_CODE_POLL_MS,
): Promise<{ status: 'ok'; returnTo: string } | { status: 'fail' } | null> {
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    const parsed = parseExternalSsoDoneValue(await getDone());
    if (parsed) return parsed;
    await sleepMs(pollMs);
  }
  return parseExternalSsoDoneValue(await getDone());
}

export function resolveExternalSsoDoneOutcome(
  doneRaw: string | null | undefined,
): Extract<ExternalSsoCodeLockOutcome, { kind: 'duplicate_success' | 'duplicate_retry' }> | null {
  const parsed = parseExternalSsoDoneValue(doneRaw);
  if (parsed?.status === 'ok') {
    return { kind: 'duplicate_success', returnTo: parsed.returnTo };
  }
  if (parsed?.status === 'fail') {
    return { kind: 'duplicate_retry' };
  }
  return null;
}

export async function acquireExternalSsoCodeLock(
  redis: Pick<ExternalSsoCodeLockStore, 'set' | 'get'>,
  provider: string,
  code: string,
): Promise<ExternalSsoCodeLockOutcome> {
  const lockKey = externalSsoCodeLockKey(provider, code);
  const doneKey = externalSsoCodeDoneKey(provider, code);

  const existingDone = resolveExternalSsoDoneOutcome(await redis.get(doneKey));
  if (existingDone) return existingDone;

  const acquired = await redis.set(lockKey, '1', 'EX', EXTERNAL_SSO_CODE_LOCK_TTL_SEC, 'NX');
  if (acquired === 'OK') {
    return { kind: 'acquired' };
  }

  const waited = await waitForExternalSsoDoneKey(() => redis.get(doneKey));
  if (waited?.status === 'ok') {
    return { kind: 'duplicate_success', returnTo: waited.returnTo };
  }
  if (waited?.status === 'fail') {
    return { kind: 'duplicate_retry' };
  }
  return { kind: 'duplicate_retry' };
}

export async function markExternalSsoCodeOk(
  redis: Pick<ExternalSsoCodeLockStore, 'set' | 'del'>,
  provider: string,
  code: string,
  returnTo: string,
): Promise<void> {
  const lockKey = externalSsoCodeLockKey(provider, code);
  const doneKey = externalSsoCodeDoneKey(provider, code);
  await redis.set(doneKey, buildExternalSsoDoneOk(returnTo), 'EX', EXTERNAL_SSO_CODE_DONE_TTL_SEC);
  await redis.del(lockKey);
}

export async function markExternalSsoCodeFail(
  redis: Pick<ExternalSsoCodeLockStore, 'set' | 'del'>,
  provider: string,
  code: string,
): Promise<void> {
  const lockKey = externalSsoCodeLockKey(provider, code);
  const doneKey = externalSsoCodeDoneKey(provider, code);
  await redis.set(doneKey, DONE_FAIL_MARKER, 'EX', EXTERNAL_SSO_CODE_DONE_TTL_SEC);
  await redis.del(lockKey);
}

export async function releaseExternalSsoCodeLock(
  redis: Pick<ExternalSsoCodeLockStore, 'del'>,
  provider: string,
  code: string,
): Promise<void> {
  await redis.del(externalSsoCodeLockKey(provider, code));
}
