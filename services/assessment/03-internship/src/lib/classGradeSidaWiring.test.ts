import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));

function src(name: string): string {
  return readFileSync(join(dir, name), 'utf8');
}

test('GET نمره هویت سیدا را صدا نمی‌زند؛ ذخیره قبل از قفل prefetch می‌کند', () => {
  const flow = src('classGradeFlowService.ts');
  const loadFn = flow.slice(
    flow.indexOf('export async function loadClassGradeBundle'),
    flow.indexOf('export async function loadClassGradeBundleForActor'),
  );
  assert.match(loadFn, /syncStudentGradeRows/);
  assert.doesNotMatch(loadFn, /loadStudentGradeSidaSources/);
  assert.doesNotMatch(loadFn, /fillStudentGradeSidaIdentity/);
  assert.doesNotMatch(loadFn, /applyStudentGradeSidaPlan/);

  const persistFn = flow.slice(
    flow.indexOf('async function persistGradeDataOnly'),
    flow.indexOf('export async function loadClassGradeBundle'),
  );
  const prefetchAt = persistFn.indexOf('loadStudentGradeSidaSources');
  const lockAt = persistFn.indexOf('runWithLockedClassGradeByOperationalClass');
  const applyAt = persistFn.indexOf('applyStudentGradeSidaPlan');
  assert.ok(prefetchAt > 0 && lockAt > prefetchAt, 'prefetch باید قبل از قفل باشد');
  assert.ok(applyAt > lockAt, 'apply باید داخل قفل بعد از prefetch باشد');
});

test('نهایی‌سازی مدیر HTTP را بدون client تراکنش می‌گیرد', () => {
  const effects = src('classGradeFlowDomainEffects.ts');
  const finalizeFn = effects.slice(
    effects.indexOf('export async function applyManagerFinalizeDomain'),
    effects.indexOf('/** وضعیت کارتابل مدیر'),
  );
  const loadAt = finalizeFn.indexOf('loadStudentGradeSidaSources');
  const applyAt = finalizeFn.indexOf('applyStudentGradeSidaPlan');
  assert.ok(loadAt > 0 && applyAt > loadAt);
  assert.doesNotMatch(finalizeFn, /fillStudentGradeSidaIdentity\(\{[\s\S]*client,/);
});

test('syncStudentGradeRows دیگر HTTP هویت سیدا ندارد', () => {
  const repo = src('classGradeRepo.ts');
  const syncFn = repo.slice(
    repo.indexOf('export async function syncStudentGradeRows'),
    repo.indexOf('export async function listActiveStudentsForClass'),
  );
  assert.doesNotMatch(syncFn, /loadStudentGradeSidaSources/);
  assert.doesNotMatch(syncFn, /fillStudentGradeSidaIdentity/);
});

test('عضویت مهمان نمره با مدرسهٔ میزبان کلاس محدود می‌شود', () => {
  const repo = src('guestStudentMembershipsRepo.ts');
  const fn = repo.slice(
    repo.indexOf('export async function listGuestMembershipsForGradeIdentity'),
    repo.indexOf('export async function listActiveGuestMembershipsForHost'),
  );
  assert.match(fn, /host_school_org_path = \$3/);
  assert.match(fn, /if \(!ids\.length \|\| !host\) return \[]/);
});

test('lookup داخلی base-entity مهلت دارد', () => {
  const client = src('baseEntityInternalClient.ts');
  assert.match(client, /AbortSignal\.timeout\(this\.timeoutMs\)/);
  assert.match(client, /BASE_ENTITY_INTERNAL_TIMEOUT_MS/);
});
