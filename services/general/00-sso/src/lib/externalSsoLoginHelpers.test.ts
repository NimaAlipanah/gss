import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExternalSsoDoneOk,
  extractIranianFlag,
  extractNationalCode,
  extractUserInfoResultCode,
  externalSsoCodeDoneKey,
  externalSsoCodeLockKey,
  externalSsoRestartUrl,
  isPrivateOrLoopbackHost,
  maskCodePrefix,
  MY_MEDU_PUBLIC_LOGIN_URL,
  natnameFilterForIranian,
  parseExternalSsoDoneValue,
  decideExternalLoginSessionAction,
  personWhereSpecForExternalLogin,
  resolveBrowserLoginUrl,
  summarizeUserInfoFailure,
} from './externalSsoLoginHelpers';

test('extractNationalCode reads nested nationalID', () => {
  const code = extractNationalCode({
    resultCode: 200,
    data: { nationalID: '9990005001' },
  });
  assert.equal(code, '9990005001');
});

test('extractNationalCode rejects resultCode 1 payload without natcode', () => {
  const code = extractNationalCode({
    resultCode: 1,
    errorMessage: 'کد ارسالی صحیح نمی باشد .',
  });
  assert.equal(code, '');
});

test('extractIranianFlag reads nested boolean and string forms', () => {
  assert.equal(extractIranianFlag({ resultCode: 200, data: { iranian: true } }), true);
  assert.equal(extractIranianFlag({ resultCode: 200, data: { iranian: false } }), false);
  assert.equal(extractIranianFlag({ data: { iranian: 'true' } }), true);
  assert.equal(extractIranianFlag({ data: { iranian: '0' } }), false);
  assert.equal(extractIranianFlag({ data: { iranian: 1 } }), true);
});

test('extractIranianFlag returns null when missing or invalid', () => {
  assert.equal(extractIranianFlag({ data: { nationalID: '9990005001' } }), null);
  assert.equal(extractIranianFlag({ data: { iranian: 'maybe' } }), null);
});

test('natnameFilterForIranian — ir exact vs not-ir', () => {
  assert.deepEqual(natnameFilterForIranian(true), { kind: 'eq', value: 'ir' });
  assert.deepEqual(natnameFilterForIranian(false), { kind: 'ne', value: 'ir' });
});

test('external login keeps the same person and replaces a different one', () => {
  assert.equal(
    decideExternalLoginSessionAction({ existingUserId: null, incomingPersonId: 'P-new' }),
    'establish',
  );
  assert.equal(
    decideExternalLoginSessionAction({ existingUserId: '  ', incomingPersonId: 'P-new' }),
    'establish',
  );
  assert.equal(
    decideExternalLoginSessionAction({
      existingUserId: 'P-old',
      incomingPersonId: 'P-old',
      impersonationActive: false,
    }),
    'keep',
  );
  assert.equal(
    decideExternalLoginSessionAction({
      existingUserId: ' P-old ',
      incomingPersonId: 'P-old',
    }),
    'keep',
  );
  assert.equal(
    decideExternalLoginSessionAction({
      existingUserId: 'P-old',
      incomingPersonId: 'P-new',
    }),
    'replace',
  );
  assert.equal(
    decideExternalLoginSessionAction({
      existingUserId: 'P-target',
      incomingPersonId: 'P-target',
      impersonationActive: true,
    }),
    'replace',
  );
  assert.equal(
    decideExternalLoginSessionAction({
      existingUserId: 'P-actor',
      incomingPersonId: 'P-actor',
      impersonationActive: true,
    }),
    'replace',
  );
});

test('personWhereSpecForExternalLogin — optional iranian', () => {
  assert.deepEqual(personWhereSpecForExternalLogin('9990005001', true), {
    natcode: '9990005001',
    natnameEq: 'ir',
  });
  assert.deepEqual(personWhereSpecForExternalLogin('9990005001', false), {
    natcode: '9990005001',
    natnameNe: 'ir',
  });
  assert.deepEqual(personWhereSpecForExternalLogin('9990005001', null), {
    natcode: '9990005001',
  });
});

test('extractUserInfoResultCode parses numeric and string codes', () => {
  assert.equal(extractUserInfoResultCode({ resultCode: 200 }), 200);
  assert.equal(extractUserInfoResultCode({ resultCode: '1' }), 1);
  assert.equal(extractUserInfoResultCode({ data: { ok: true } }), null);
});

test('externalSsoRestartUrl preserves returnTo path', () => {
  const url = externalSsoRestartUrl('https://bina.medu.ir', 'my-medu', '/report-card/');
  assert.equal(url, 'https://bina.medu.ir/api/v1/sso/external/my-medu/start?returnTo=%2Freport-card%2F');
});

test('parseExternalSsoDoneValue round-trips ok marker', () => {
  const raw = buildExternalSsoDoneOk('/internship/');
  assert.deepEqual(parseExternalSsoDoneValue(raw), { status: 'ok', returnTo: '/internship/' });
  assert.deepEqual(parseExternalSsoDoneValue('fail'), { status: 'fail' });
  assert.equal(parseExternalSsoDoneValue('ok://evil'), null);
});

test('code lock keys are stable per provider and code', () => {
  assert.equal(
    externalSsoCodeLockKey('my-medu', 'abc123'),
    'external-sso:lock:my-medu:abc123',
  );
  assert.equal(
    externalSsoCodeDoneKey('my-medu', 'abc123'),
    'external-sso:done:my-medu:abc123',
  );
});

test('maskCodePrefix hides most of the token', () => {
  assert.equal(maskCodePrefix('9188b114cbaf4a399ddb6347d3b260f6'), '9188b114…');
  assert.equal(maskCodePrefix('short'), '***');
});

test('isPrivateOrLoopbackHost detects RFC1918 addresses', () => {
  assert.equal(isPrivateOrLoopbackHost('192.168.100.10'), true);
  assert.equal(isPrivateOrLoopbackHost('my.medu.ir'), false);
});

test('resolveBrowserLoginUrl never keeps internal LOGIN_URL for browser', () => {
  const resolved = resolveBrowserLoginUrl(
    'http://192.168.100.10:8000/api/sso/LoginSSO',
    '',
    MY_MEDU_PUBLIC_LOGIN_URL,
  );
  assert.equal(resolved, MY_MEDU_PUBLIC_LOGIN_URL);
});

test('resolveBrowserLoginUrl honors LOGIN_URL_BROWSER override', () => {
  const resolved = resolveBrowserLoginUrl(
    'http://192.168.100.10:8000/api/sso/LoginSSO',
    'https://my1.medu.ir/api/sso/LoginSSO',
    MY_MEDU_PUBLIC_LOGIN_URL,
  );
  assert.equal(resolved, 'https://my1.medu.ir/api/sso/LoginSSO');
});

test('resolveBrowserLoginUrl keeps public configured URL', () => {
  const resolved = resolveBrowserLoginUrl(
    'https://my.medu.ir/api/sso/LoginSSO',
    '',
    MY_MEDU_PUBLIC_LOGIN_URL,
  );
  assert.equal(resolved, 'https://my.medu.ir/api/sso/LoginSSO');
});

test('summarizeUserInfoFailure includes resultCode and snippet', () => {
  const summary = summarizeUserInfoFailure({
    resultCode: 1,
    errorMessage: 'invalid',
  });
  assert.equal(summary.resultCode, 1);
  assert.match(summary.snippet, /invalid/);
});
