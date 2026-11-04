import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

/**
 * P0: GET /permits/print-data must never call persistDirectIssueHealForCase
 * before assertPermitPrintAccess — unauthorized callers must not mutate state.
 */
test('print-data authorizes before direct-issue heal mutation', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(path.join(here, 'permitVerification.ts'), 'utf8').replace(/\r\n/g, '\n');
  const handlerStart = src.indexOf("router.get(\n  '/print-data'");
  assert.ok(handlerStart >= 0, 'print-data handler not found');
  const handlerSlice = src.slice(handlerStart, handlerStart + 3500);

  const accessIdx = handlerSlice.indexOf('assertPermitPrintAccess(');
  const healIdx = handlerSlice.indexOf('persistDirectIssueHealForCase(');
  assert.ok(accessIdx >= 0, 'assertPermitPrintAccess missing in print-data');
  assert.ok(healIdx >= 0, 'persistDirectIssueHealForCase missing in print-data');
  assert.ok(
    accessIdx < healIdx,
    'persistDirectIssueHealForCase must run only after assertPermitPrintAccess',
  );
});
