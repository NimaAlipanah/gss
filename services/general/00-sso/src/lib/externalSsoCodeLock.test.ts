import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acquireExternalSsoCodeLock,
  markExternalSsoCodeFail,
  markExternalSsoCodeOk,
  waitForExternalSsoDoneKey,
} from './externalSsoCodeLock';
import {
  buildExternalSsoDoneOk,
  externalSsoCodeDoneKey,
  externalSsoCodeLockKey,
} from './externalSsoLoginHelpers';

type MemoryRedis = {
  strings: Map<string, string>;
  set: (
    key: string,
    value: string,
    mode?: 'EX',
    ttl?: number,
    flag?: 'NX',
  ) => Promise<string | null>;
  get: (key: string) => Promise<string | null>;
  del: (key: string) => Promise<number>;
};

function createMemoryRedis(): MemoryRedis {
  const strings = new Map<string, string>();
  return {
    strings,
    async set(key, value, _mode, _ttl, flag) {
      if (flag === 'NX' && strings.has(key)) return null;
      strings.set(key, value);
      return 'OK';
    },
    async get(key) {
      return strings.has(key) ? strings.get(key)! : null;
    },
    async del(key) {
      return strings.delete(key) ? 1 : 0;
    },
  };
}

test('acquireExternalSsoCodeLock grants first caller and dedupes success', async () => {
  const redis = createMemoryRedis();
  const provider = 'my-medu';
  const code = 'code-1';

  const first = await acquireExternalSsoCodeLock(redis, provider, code);
  assert.equal(first.kind, 'acquired');

  await markExternalSsoCodeOk(redis, provider, code, '/report-card/');

  const second = await acquireExternalSsoCodeLock(redis, provider, code);
  assert.deepEqual(second, { kind: 'duplicate_success', returnTo: '/report-card/' });
});

test('acquireExternalSsoCodeLock asks retry when prior attempt failed', async () => {
  const redis = createMemoryRedis();
  const provider = 'my-medu';
  const code = 'code-2';

  assert.equal((await acquireExternalSsoCodeLock(redis, provider, code)).kind, 'acquired');
  await markExternalSsoCodeFail(redis, provider, code);

  const second = await acquireExternalSsoCodeLock(redis, provider, code);
  assert.equal(second.kind, 'duplicate_retry');
});

test('waitForExternalSsoDoneKey resolves after marker appears', async () => {
  const redis = createMemoryRedis();
  const doneKey = externalSsoCodeDoneKey('my-medu', 'code-3');
  const lockKey = externalSsoCodeLockKey('my-medu', 'code-3');
  await redis.set(lockKey, '1', 'EX', 120, 'NX');

  setTimeout(() => {
    void redis.set(doneKey, buildExternalSsoDoneOk('/internship/'), 'EX', 300);
  }, 30);

  const waited = await waitForExternalSsoDoneKey(() => redis.get(doneKey), 500, 10);
  assert.deepEqual(waited, { status: 'ok', returnTo: '/internship/' });
});
