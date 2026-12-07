# Yellow Zone — Flow Runtime `task.send` fail-open → fail-closed (B-51)

**Bug ref:** B-51 · **Severity:** WARN / Could · **Do not apply in the product PR.**
**Proposed branch:** `platform/flow-runtime-send-fail-closed` · **Scope:** `services/general/03-2-flow-runtime` — ~2 files, ≤ ~15 lines diff.

## Red Zone scope (files that would change)

| File | Change |
|---|---|
| `services/general/03-2-flow-runtime/src/utils/runSendTaskFromNodeConfig.ts` | fail-closed / loud-warn on empty base URL (main diff) |
| `services/general/03-2-flow-runtime/src/utils/runSendTaskFromNodeConfig.test.ts` | add tests: relative endpoint + no baseUrl → non-success (or `skipped_unconfigured`) |

## Root cause — decisive code

Fail-open path (`src/utils/runSendTaskFromNodeConfig.ts`):

```ts
91:160:services/general/03-2-flow-runtime/src/utils/runSendTaskFromNodeConfig.ts
  const resolvedUrl = replacePathParams(resolveUrl(endpoint, baseUrl), subjectId);
  if (!resolvedUrl.startsWith('http')) {
    // پایهٔ URL تنظیم نشده — فراخوانی انجام نمی‌شود، فقط lastSent ثبت و advance انجام می‌شود (سازگار با رفتار قبلی)
    return { success: true, outputVars: { lastSent } };
  }
```

When `endpoint` in the node config is a **relative path** (all KMS callbacks are, e.g. `/api/v1/kms/internal/flow/knowledge-submitted`) and the base URL is empty, `resolveUrl` returns just the path (`/api/v1/kms/internal/flow/...` — not starting with `http`), so the function returns **`success: true` with no HTTP call and no log**. The caller then advances the flow:

```ts
179:270:services/general/03-2-flow-runtime/src/actions/flowInstance/AdvanceInstance.action.ts
      const result = await runSendTaskFromNodeConfig({
        config,
        context: ctx,
        subjectId: instance.subjectId ?? undefined,
        baseUrl: SEND_BASE_URL || undefined,
      });
      if (!result.success) { /* fail node only when result.success === false */ }
```

with `SEND_BASE_URL` resolved once at module load:

```ts
13:13:services/general/03-2-flow-runtime/src/actions/flowInstance/AdvanceInstance.action.ts
const SEND_BASE_URL = process.env.FLOW_RUNTIME_SEND_BASE_URL || process.env.GATEWAY_URL || '';
```

Net effect: empty/unset `FLOW_RUNTIME_SEND_BASE_URL` → every relative-endpoint `task.send` node silently "succeeds", the product service never receives the callback, and the flow instance keeps advancing. This is exactly the B-44 incident mode (misconfiguration was only caught because KMS knowledge rows stayed `DRAFT`, not because the runtime complained).

Note: a separate earlier skip at lines 86–88 (`!endpoint || !endpoint.trim()` → `success: true`) is **by design**: a `task.send` node with no endpoint is a notification-less no-op, not a misconfiguration. That branch stays.

## Decision — (b) loud-warn, not (a) hard fail

**Strategy: (b)** — do not break advance; emit a `WARN`-level log (`envVar: FLOW_RUNTIME_SEND_BASE_URL`, `flowKey`, `nodeId`, `endpoint`) and mark the send outcome as `skipped_unconfigured` in `lastSent` so Flow Monitor / `lastSent` context shows it.

Rationale from the code:
1. `SEND_BASE_URL` has a documented **optional fallback chain** (`FLOW_RUNTIME_SEND_BASE_URL || GATEWAY_URL || ''`) and the inline comment on line 93 explicitly preserves "advance anyway" as intentional legacy-compatible behavior — the URL resolution is genuinely optional per existing design (internship pattern: some callbacks target absolute URLs, where `baseUrl` is irrelevant).
2. Hard-failing (a) would break **any** flow whose `task.send` nodes use absolute endpoints or are purely informational the moment env is missing — a worse failure mode than a loud warning.
3. `continueOnError: true` exists in the config as the explicit per-node opt-in to degrade; a *global* env problem should not be silently equivalent to that opt-in — hence the log + `skipped_unconfigured` marker.

If the platform team prefers strictness, option (a) is a one-line swap: return `{ success: false, error: 'SEND_BASE_URL_UNCONFIGURED: set FLOW_RUNTIME_SEND_BASE_URL', code: 'SEND_BASE_URL_MISSING' }` — but per the above we do not recommend it as the default.

## Proposed patch (exact diff)

```diff
--- a/services/general/03-2-flow-runtime/src/utils/runSendTaskFromNodeConfig.ts
+++ b/services/general/03-2-flow-runtime/src/utils/runSendTaskFromNodeConfig.ts
@@
   const resolvedUrl = replacePathParams(resolveUrl(endpoint, baseUrl), subjectId);
   if (!resolvedUrl.startsWith('http')) {
-    // پایهٔ URL تنظیم نشده — فراخوانی انجام نمی‌شود، فقط lastSent ثبت و advance انجام می‌شود (سازگار با رفتار قبلی)
+    // پایهٔ URL تنظیم نشده — skip بی‌صدا مجاز نیست: WARN + علامت skipped_unconfigured در lastSent
+    console.warn(
+      `[task.send] FLOW_RUNTIME_SEND_BASE_URL is empty/unset — callback SKIPPED (skipped_unconfigured). ` +
+      `Set FLOW_RUNTIME_SEND_BASE_URL to the product service internal port. ` +
+      `flowKey=${(input as any).flowKey ?? 'n/a'} nodeId=${(input as any).nodeId ?? 'n/a'} endpoint=${endpoint}`
+    );
+    lastSent.outcome = 'skipped_unconfigured';
     return { success: true, outputVars: { lastSent } };
   }
```

(Optionally extend `RunSendTaskFromNodeConfigInput` with `flowKey?` / `nodeId?` passed from `AdvanceInstance.action.ts` where both are in scope — 3 extra lines; the `?? 'n/a'` form works without touching the caller.)

Companion test in `runSendTaskFromNodeConfig.test.ts`:

```ts
test('task.send with relative endpoint and no baseUrl → skipped_unconfigured, not silent', async () => {
  const result = await runSendTaskFromNodeConfig({
    config: { endpoint: '/api/v1/x/internal/flow/y' },
    context: {},
    baseUrl: undefined,
  });
  assert.equal(result.success, true);
  assert.equal(result.outputVars?.lastSent?.outcome, 'skipped_unconfigured');
});
```

## Why NOT a product-side workaround

- KMS already sets `FLOW_RUNTIME_SEND_BASE_URL=http://127.0.0.1:4032` correctly (B-44 fix, live E2E PASS) — there is nothing to fix on the product side.
- The defect is a **platform** behavior: the runtime lies about success. No KMS code can detect or repair a skipped callback, because the runtime reports `success: true` and writes no distinguishing marker. A product-side workaround (e.g. polling for missed callbacks) would add complexity to mask a one-line platform logging defect.
- Every future product onboarding hits the same silent trap; the fix belongs where the skip happens.

## Rollback plan

Single `git revert` of the one commit on `platform/flow-runtime-send-fail-closed` restores the original silent-skip line. No data migration, no env change, no contract change (`lastSent.outcome` is additive context; `success` semantics unchanged in strategy (b)).

## Risk to existing deployed flows

- **KMS: none.** All KMS `task.send` nodes have endpoints and `FLOW_RUNTIME_SEND_BASE_URL` is configured (`:4032`) — the new branch is never reached. Verified by live E2E (B-44 re-run: `cb_submit_standard` HTTP 200 on `:4032`).
- **Internship / other flows:** strategy (b) changes nothing behaviorally — same `success: true`, same advance; only a WARN log appears and `lastSent.outcome` is set for flows that were previously being skipped silently. No flow breaks.
- Only under strategy (a) would flows without configured URLs start failing — another reason (b) is the safe default.

## Platform Touch protocol

- This touches `services/general/03-2-flow-runtime` → **Red Zone**. Requires explicit **"Platform Touch"** approval from the user.
- Apply on separate branch `platform/flow-runtime-send-fail-closed`, standalone PR, ~2 files (util + test), ≤ ~15 lines. Product PR (KMS) stays Green-Zone-only.
