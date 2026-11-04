import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import http from 'node:http';
import https from 'node:https';
import { WhereOptions } from 'sequelize';
import { randomBytes } from 'crypto';
import { Persons, User } from '../models';
import type { UserAttributes } from '../models/User';
import { loadMergedRolesForPerson } from '../lib/personRoles';
import { redisClient } from '../config/session';
import {
  acquireExternalSsoCodeLock,
  markExternalSsoCodeFail,
  markExternalSsoCodeOk,
  releaseExternalSsoCodeLock,
  type ExternalSsoCodeLockStore,
} from '../lib/externalSsoCodeLock';
import {
  DEFAULT_NATIONAL_CODE_KEYS,
  type ExternalUserInfo,
  decideExternalLoginSessionAction,
  extractNationalCode,
  externalSsoLogUserInfoFailuresEnabled,
  externalSsoRestartUrl,
  maskCodePrefix,
  MY_MEDU_PUBLIC_LOGIN_URL,
  resolveBrowserLoginUrl,
  summarizeUserInfoFailure,
  truncateForLog,
} from '../lib/externalSsoLoginHelpers';

const router = Router();

const DEFAULT_RETURN_TO = '/student-pre-registration/dashboard';
const DEFAULT_RETURN_TO_PREFIXES = ['/student-pre-registration'];
const DEFAULT_MOBILE_KEYS = ['mobile', 'cellphone', 'phone', 'mobileno'];
const DEFAULT_EMAIL_KEYS = ['email'];
const USERINFO_FETCH_TIMEOUT_MS = 30_000;
const codeLockStore = redisClient as unknown as ExternalSsoCodeLockStore;

type ProviderConfig = {
  provider: string;
  displayName: string;
  loginUrl: string;
  userInfoUrl: string;
  siteName: string;
  siteNameByHost: string[];
  allowedHosts: string[];
  defaultReturnTo: string;
  returnToPrefixes: string[];
  requireState: boolean;
  loginSiteNameParam: string;
  loginStateParam: string;
  callbackCodeQueryParam: string;
  callbackCodeHeader: string;
  userInfoMethod: 'GET' | 'POST';
  userInfoCodePlacement: 'header' | 'query' | 'body';
  userInfoCodeParam: string;
  userInfoAuthorization: string;
  userInfoHost: string;
  nationalCodeKeys: string[];
  mobileKeys: string[];
  emailKeys: string[];
};

function normalizeDigits(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
    .replace(/\D/g, '');
}

function csv(value: unknown): string[] {
  return String(value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function csvEnv(provider: string, key: string): string[] {
  return csv(env(provider, key));
}

function normalizeProvider(provider: unknown): string {
  return String(provider ?? '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

function providerEnvPart(provider: string): string {
  return provider.toUpperCase().replace(/-/g, '_');
}

function env(provider: string, key: string): string {
  const generic = process.env[`EXTERNAL_SSO_${providerEnvPart(provider)}_${key}`];
  if (generic != null && String(generic).trim() !== '') return String(generic);

  if (provider === 'my-medu') {
    const legacy = process.env[`MY_MEDU_${key}`];
    if (legacy != null && String(legacy).trim() !== '') return String(legacy);
  }
  return '';
}

function boolEnv(provider: string, key: string, fallback = false): boolean {
  const raw = env(provider, key).trim().toLowerCase();
  if (!raw) return fallback;
  return raw === 'true' || raw === '1' || raw === 'yes';
}

function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, '');
}

function requestHost(req: Request): string {
  const forwarded = String(req.headers['x-forwarded-host'] ?? '').split(',')[0]?.trim();
  const host = forwarded || req.get('host') || '';
  return normalizeHost(host);
}

function requestOrigin(req: Request): string {
  const proto =
    String(req.headers['x-forwarded-proto'] ?? '').split(',')[0]?.trim() ||
    (req.secure ? 'https' : 'http');
  const host =
    String(req.headers['x-forwarded-host'] ?? '').split(',')[0]?.trim() ||
    req.get('host') ||
    '';
  return `${proto}://${host}`;
}

function isProviderAllowed(provider: string): boolean {
  const configured = csv(process.env.EXTERNAL_SSO_PROVIDERS);
  if (configured.length > 0) return configured.map(normalizeProvider).includes(provider);

  if (provider === 'my-medu') return true;
  return Boolean(env(provider, 'LOGIN_URL') && env(provider, 'USERINFO_URL'));
}

function isUserInfoAuthSkipped(provider: string): boolean {
  const full = env(provider, 'USERINFO_AUTHORIZATION').trim().toLowerCase();
  return full === '-' || full === 'none' || full === 'skip';
}

function authorizationHeader(provider: string): string {
  if (isUserInfoAuthSkipped(provider)) return '';
  const full = env(provider, 'USERINFO_AUTHORIZATION').trim();
  if (full) return full;
  const basic = env(provider, 'USERINFO_BASIC').trim();
  if (basic) return basic.toLowerCase().startsWith('basic ') ? basic : `Basic ${basic}`;
  const username = env(provider, 'USERINFO_USERNAME').trim();
  const password = env(provider, 'USERINFO_PASSWORD').trim();
  if (username || password) {
    return `Basic ${Buffer.from(`${username}:${password}`, 'utf8').toString('base64')}`;
  }
  return '';
}

function providerDefaults(provider: string): Pick<ProviderConfig, 'loginUrl' | 'userInfoUrl' | 'siteName'> {
  if (provider === 'my-medu') {
    return {
      loginUrl: MY_MEDU_PUBLIC_LOGIN_URL,
      userInfoUrl: 'https://my1.medu.ir/api/sso/UserInfo',
      siteName: 'registrationNew',
    };
  }
  return { loginUrl: '', userInfoUrl: '', siteName: '' };
}

function browserLoginUrlForProvider(provider: string, defaults: Pick<ProviderConfig, 'loginUrl'>): string {
  const configured = env(provider, 'LOGIN_URL').trim();
  const browserOverride = env(provider, 'LOGIN_URL_BROWSER').trim();
  return resolveBrowserLoginUrl(configured || defaults.loginUrl, browserOverride, defaults.loginUrl);
}

function loadProviderConfig(provider: string): ProviderConfig | null {
  if (!isProviderAllowed(provider)) return null;
  const defaults = providerDefaults(provider);
  const method = env(provider, 'USERINFO_METHOD').trim().toUpperCase();
  const placement = env(provider, 'USERINFO_CODE_PLACEMENT').trim().toLowerCase();
  const returnToPrefixes = csvEnv(provider, 'RETURN_TO_PREFIXES');
  const nationalCodeKeys = csvEnv(provider, 'NATIONAL_CODE_KEYS');
  const mobileKeys = csvEnv(provider, 'MOBILE_KEYS');
  const emailKeys = csvEnv(provider, 'EMAIL_KEYS');

  return {
    provider,
    displayName: env(provider, 'DISPLAY_NAME').trim() || provider,
    loginUrl: browserLoginUrlForProvider(provider, defaults),
    userInfoUrl: env(provider, 'USERINFO_URL').trim() || defaults.userInfoUrl,
    siteName: env(provider, 'SITE_NAME').trim() || defaults.siteName,
    siteNameByHost: csvEnv(provider, 'SITE_NAME_BY_HOST'),
    allowedHosts: csvEnv(provider, 'ALLOWED_HOSTS').map(normalizeHost),
    defaultReturnTo: env(provider, 'DEFAULT_RETURN_TO').trim() || DEFAULT_RETURN_TO,
    returnToPrefixes: returnToPrefixes.length > 0 ? returnToPrefixes : DEFAULT_RETURN_TO_PREFIXES,
    requireState: boolEnv(provider, 'REQUIRE_STATE', false),
    loginSiteNameParam: env(provider, 'LOGIN_SITE_NAME_PARAM').trim() || 'siteName',
    loginStateParam: env(provider, 'LOGIN_STATE_PARAM').trim() || 'state',
    callbackCodeQueryParam: env(provider, 'CALLBACK_CODE_QUERY_PARAM').trim() || 'code',
    callbackCodeHeader: env(provider, 'CALLBACK_CODE_HEADER').trim() || 'code',
    userInfoMethod: method === 'POST' ? 'POST' : 'GET',
    userInfoCodePlacement:
      placement === 'query' || placement === 'body' || placement === 'header' ? placement : 'header',
    userInfoCodeParam: env(provider, 'USERINFO_CODE_PARAM').trim() || 'code',
    userInfoAuthorization: authorizationHeader(provider),
    userInfoHost: env(provider, 'USERINFO_HOST').trim(),
    nationalCodeKeys: nationalCodeKeys.length > 0 ? nationalCodeKeys : DEFAULT_NATIONAL_CODE_KEYS,
    mobileKeys: mobileKeys.length > 0 ? mobileKeys : DEFAULT_MOBILE_KEYS,
    emailKeys: emailKeys.length > 0 ? emailKeys : DEFAULT_EMAIL_KEYS,
  };
}

function assertAllowedHost(req: Request, res: Response, cfg: ProviderConfig): boolean {
  if (cfg.allowedHosts.length === 0) return true;
  const host = requestHost(req);
  if (cfg.allowedHosts.includes(host)) return true;
  res.status(400).json({ ok: false, message: 'دامنه درخواست برای ورود بیرونی مجاز نیست.' });
  return false;
}

function siteNameForHost(req: Request, cfg: ProviderConfig): string {
  const host = requestHost(req);
  for (const item of cfg.siteNameByHost) {
    const [rawHost, rawSiteName] = item.split('=');
    const h = normalizeHost(rawHost ?? '');
    const siteName = String(rawSiteName ?? '').trim();
    if (h && siteName && h === host) return siteName;
  }
  return cfg.siteName;
}

function normalizeReturnTo(req: Request, cfg: ProviderConfig, raw: unknown): string {
  const fallback = cfg.defaultReturnTo;
  const candidate = typeof raw === 'string' && raw.trim() ? raw.trim() : fallback;

  const toPath = (value: string): string | null => {
    if (value.startsWith('/') && !value.startsWith('//')) return value;
    try {
      const u = new URL(value);
      if (normalizeHost(u.host) !== requestHost(req)) return null;
      return `${u.pathname}${u.search}${u.hash}`;
    } catch {
      return null;
    }
  };

  const path = toPath(candidate) ?? fallback;
  return cfg.returnToPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix.replace(/\/+$/, '')}/`))
    ? path
    : fallback;
}

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

function loginUrl(req: Request, cfg: ProviderConfig, state: string): string {
  const url = new URL(cfg.loginUrl);
  const siteName = siteNameForHost(req, cfg);
  if (cfg.loginSiteNameParam && siteName) url.searchParams.set(cfg.loginSiteNameParam, siteName);
  if (cfg.loginStateParam) url.searchParams.set(cfg.loginStateParam, state);
  return url.toString();
}

function getQueryValue(req: Request, name: string): string {
  const raw = req.query[name] ?? req.query[name.toLowerCase()] ?? req.query[name.toUpperCase()];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value.trim() : '';
}

function extractMyMeduStartToken(req: Request, cfg: ProviderConfig): string {
  const keys = csvEnv(cfg.provider, 'START_TOKEN_QUERY_PARAMS');
  const names = keys.length > 0 ? keys : ['token', 'code', 'access_token', 'accessToken'];
  for (const name of names) {
    const v = getQueryValue(req, name);
    if (v) return v;
  }
  const headerNames = ['token', 'code', cfg.callbackCodeHeader.toLowerCase()];
  for (const h of headerNames) {
    const raw = req.headers[h];
    const v = Array.isArray(raw) ? raw[0] : raw;
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function callbackCode(req: Request, cfg: ProviderConfig): string {
  const fromQuery = getQueryValue(req, cfg.callbackCodeQueryParam);
  if (fromQuery) return fromQuery;
  const fromHeader = req.headers[cfg.callbackCodeHeader.toLowerCase()];
  const raw = Array.isArray(fromHeader) ? fromHeader[0] : fromHeader;
  return typeof raw === 'string' ? raw.trim() : '';
}

function sessionState(req: Request, provider: string) {
  return req.session.externalSso?.[provider];
}

function validateState(req: Request, cfg: ProviderConfig): { ok: boolean; returnTo: string } {
  const saved = sessionState(req, cfg.provider);
  const returnTo = saved?.returnTo || cfg.defaultReturnTo;
  const received = getQueryValue(req, cfg.loginStateParam || 'state');
  if (received) {
    return { ok: Boolean(saved?.state && received === saved.state), returnTo };
  }
  return { ok: !cfg.requireState, returnTo };
}

function isIpLiteral(hostname: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);
}

function needsUserInfoHostOverride(url: URL, virtualHost: string): boolean {
  return Boolean(virtualHost) && isIpLiteral(url.hostname);
}

function fetchUserInfoWithVirtualHost(
  url: URL,
  virtualHost: string,
  headers: Record<string, string>,
  method: 'GET' | 'POST',
  body?: string,
): Promise<{ status: number; text: string }> {
  const lib = url.protocol === 'https:' ? https : http;
  const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;
  const requestHeaders: Record<string, string> = {
    ...headers,
    Host: virtualHost,
  };
  if (body != null) {
    requestHeaders['Content-Length'] = String(Buffer.byteLength(body, 'utf8'));
  }

  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        hostname: url.hostname,
        port,
        path: `${url.pathname}${url.search}`,
        method,
        headers: requestHeaders,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({ status: res.statusCode ?? 502, text: Buffer.concat(chunks).toString('utf8') });
        });
      },
    );
    req.on('error', reject);
    req.setTimeout(USERINFO_FETCH_TIMEOUT_MS, () => {
      req.destroy(new Error('UserInfo request timeout'));
    });
    if (body) req.write(body);
    req.end();
  });
}

async function fetchUserInfo(cfg: ProviderConfig, code: string): Promise<ExternalUserInfo> {
  if (!cfg.userInfoUrl) {
    throw new Error(`EXTERNAL_SSO_${providerEnvPart(cfg.provider)}_USERINFO_URL تنظیم نشده است.`);
  }
  if (!cfg.userInfoAuthorization && cfg.userInfoCodePlacement === 'header') {
    throw new Error(`Authorization برای provider ${cfg.provider} تنظیم نشده است.`);
  }

  const url = new URL(cfg.userInfoUrl);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (cfg.userInfoAuthorization) {
    headers.Authorization = cfg.userInfoAuthorization;
  }
  let body: string | undefined;

  if (cfg.userInfoCodePlacement === 'query') {
    url.searchParams.set(cfg.userInfoCodeParam, code);
  } else if (cfg.userInfoCodePlacement === 'body') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify({ [cfg.userInfoCodeParam]: code });
  } else {
    headers[cfg.userInfoCodeParam] = code;
  }

  const resp = needsUserInfoHostOverride(url, cfg.userInfoHost)
    ? await fetchUserInfoWithVirtualHost(url, cfg.userInfoHost, headers, cfg.userInfoMethod, body)
    : await (async () => {
        const r = await fetch(url, { method: cfg.userInfoMethod, headers, body });
        return { status: r.status, text: await r.text() };
      })();

  const text = resp.text;
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }

  if (resp.status < 200 || resp.status >= 300) {
    const detail = truncateForLog(text);
    console.error(`[external-sso] ${cfg.provider} UserInfo HTTP ${resp.status}`, {
      url: maskTokenInUrl(url.toString()),
      body: detail,
    });
    throw new Error(`${cfg.provider} UserInfo failed: ${resp.status}${detail ? ` — ${detail}` : ''}`);
  }
  if (!json || typeof json !== 'object') {
    throw new Error(`پاسخ UserInfo از ${cfg.displayName} معتبر نیست.`);
  }
  return json as ExternalUserInfo;
}

function maskTokenInUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    for (const key of ['token', 'code', 'access_token', 'accessToken']) {
      if (u.searchParams.has(key)) u.searchParams.set(key, '***');
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

function externalSsoDebugErrorsEnabled(): boolean {
  const raw = String(process.env.EXTERNAL_SSO_DEBUG_ERRORS ?? '').trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'yes';
}

function normalizeKey(key: string): string {
  return key.replace(/[_\-\s]/g, '').toLowerCase();
}

function findValueByKey(input: unknown, allowedKeys: string[]): unknown {
  const normalized = new Set(allowedKeys.map(normalizeKey));
  const walk = (value: unknown): unknown => {
    if (!value || typeof value !== 'object') return undefined;
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = walk(item);
        if (found !== undefined) return found;
      }
      return undefined;
    }
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (normalized.has(normalizeKey(key))) return nested;
      const found = walk(nested);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return walk(input);
}

function extractContact(info: ExternalUserInfo, cfg: ProviderConfig): { cellphone?: string; email?: string } {
  const mobile = normalizeDigits(findValueByKey(info, cfg.mobileKeys));
  const emailRaw = findValueByKey(info, cfg.emailKeys);
  const email = typeof emailRaw === 'string' && emailRaw.includes('@') ? emailRaw.trim() : undefined;
  return {
    ...(mobile ? { cellphone: mobile } : {}),
    ...(email ? { email } : {}),
  };
}

function personDisplayName(person: { fname?: string | null; lname?: string | null; rand_id: string }): string {
  return [person.fname, person.lname].filter(Boolean).join(' ').trim() || person.rand_id;
}

async function ensureActiveSsoUserForPerson(
  provider: string,
  person: {
    rand_id: string;
    fname?: string | null;
    lname?: string | null;
  },
): Promise<User> {
  const displayName = personDisplayName(person);
  const existing = await User.findOne({
    where: { persons_ucid: person.rand_id } as WhereOptions<UserAttributes>,
  });
  if (existing) {
    const updates: Partial<UserAttributes> = {};
    if (existing.status !== 1) updates.status = 1;
    if (!String(existing.display_name ?? '').trim() && displayName) {
      updates.display_name = displayName;
    }
    if (Object.keys(updates).length > 0) {
      await existing.update(updates);
    }
    return existing;
  }

  const passwordHash = await bcrypt.hash(
    `external-sso:${provider}:${person.rand_id}:${randomBytes(24).toString('hex')}`,
    10,
  );
  return User.create({
    status: 1,
    persons_ucid: person.rand_id,
    password_hash: passwordHash,
    display_name: displayName,
  });
}

function hasPreRegisterAccessRole(roles: string[]): boolean {
  return roles.some((r) => {
    const branch = String(r || '').split('@')[0]?.trim().toLowerCase() ?? '';
    return (
      branch.startsWith('apps.pre-register.roles.') ||
      branch.startsWith('roles.admin') ||
      branch.startsWith('roles.student')
    );
  });
}

function hasPersonnelAccessRole(roles: string[]): boolean {
  return roles.some((r) => {
    const branch = String(r || '').split('@')[0]?.trim().toLowerCase() ?? '';
    return (
      branch.startsWith('roles.admin') ||
      branch.startsWith('roles.expert') ||
      branch.startsWith('roles.teacher') ||
      branch.startsWith('apps.myprofile.roles.')
    );
  });
}

function hasInternshipAccessRole(roles: string[]): boolean {
  return roles.some((r) => {
    const branch = String(r || '').split('@')[0]?.trim().toLowerCase() ?? '';
    return (
      branch.startsWith('apps.internship.roles.') ||
      branch.startsWith('roles.admin') ||
      branch.startsWith('roles.student')
    );
  });
}

function rolesForExternalLogin(rawRoles: string[]): string[] {
  const roles = [...new Set(rawRoles.map((r) => String(r || '').trim()).filter(Boolean))];
  if (hasPreRegisterAccessRole(roles) || hasPersonnelAccessRole(roles) || hasInternshipAccessRole(roles)) {
    return roles;
  }
  return [...roles, 'roles.student'];
}

function providerFromReq(req: Request, res: Response): ProviderConfig | null {
  const provider = normalizeProvider(req.params.provider);
  if (!provider) {
    res.status(400).json({ ok: false, message: 'provider ورود بیرونی مشخص نیست.' });
    return null;
  }
  const cfg = loadProviderConfig(provider);
  if (!cfg?.loginUrl || !cfg.userInfoUrl) {
    res.status(404).json({ ok: false, message: 'provider ورود بیرونی پیکربندی نشده است.' });
    return null;
  }
  return cfg;
}

function logExternalSsoNoNatcode(cfg: ProviderConfig, code: string, userInfo: ExternalUserInfo): void {
  if (!externalSsoLogUserInfoFailuresEnabled()) return;
  const summary = summarizeUserInfoFailure(userInfo);
  console.error('[external-sso] no natcode in UserInfo', {
    provider: cfg.provider,
    codePrefix: maskCodePrefix(code),
    resultCode: summary.resultCode,
    body: summary.snippet,
  });
}

function redirectToReturnTo(req: Request, res: Response, returnTo: string): void {
  res.redirect(`${requestOrigin(req)}${returnTo}`);
}

function redirectToExternalRestart(req: Request, res: Response, cfg: ProviderConfig, returnTo: string): void {
  res.redirect(externalSsoRestartUrl(requestOrigin(req), cfg.provider, returnTo));
}

async function persistExternalLoginSession(
  req: Request,
  cfg: ProviderConfig,
  userInfo: ExternalUserInfo,
  person: { rand_id: string; fname?: string | null; lname?: string | null },
  ssoUser: User,
  roles: string[],
): Promise<void> {
  const displayName = ssoUser.display_name || personDisplayName(person);
  req.session.user = {
    row_id: Number(ssoUser.id),
    id: person.rand_id,
    contact: extractContact(userInfo, cfg),
    username: person.rand_id,
    displayName,
    roles,
  };
  delete req.session.impersonation;
  delete req.session.activeRoleByApp;
  delete req.session.externalSso;
  await saveSession(req);
}

async function completeExternalLogin(
  req: Request,
  res: Response,
  cfg: ProviderConfig,
  code: string,
  returnTo: string,
): Promise<void> {
  const origin = requestOrigin(req);

  const lock = await acquireExternalSsoCodeLock(codeLockStore, cfg.provider, code);
  if (lock.kind === 'duplicate_success') {
    redirectToReturnTo(req, res, lock.returnTo);
    return;
  }
  if (lock.kind === 'duplicate_retry') {
    redirectToExternalRestart(req, res, cfg, returnTo);
    return;
  }

  try {
    const userInfo = await fetchUserInfo(cfg, code);
    const nationalCode = extractNationalCode(userInfo, cfg.nationalCodeKeys);
    if (!nationalCode) {
      logExternalSsoNoNatcode(cfg, code, userInfo);
      await markExternalSsoCodeFail(codeLockStore, cfg.provider, code);
      redirectToExternalRestart(req, res, cfg, returnTo);
      return;
    }

    const person = await Persons.findOne({ where: { natcode: nationalCode } });
    if (!person) {
      await markExternalSsoCodeFail(codeLockStore, cfg.provider, code);
      res.status(404).json({ ok: false, message: 'پروفایل شخص در سامانه اشخاص یافت نشد.' });
      return;
    }

    const sessionAction = decideExternalLoginSessionAction({
      existingUserId: req.session.user?.id,
      incomingPersonId: person.rand_id,
      impersonationActive: Boolean(req.session.impersonation),
    });
    if (sessionAction === 'keep') {
      delete req.session.externalSso;
      await saveSession(req);
      await markExternalSsoCodeOk(codeLockStore, cfg.provider, code, returnTo);
      redirectToReturnTo(req, res, returnTo);
      return;
    }

    const ssoUser = await ensureActiveSsoUserForPerson(cfg.provider, person);
    const roles = rolesForExternalLogin(await loadMergedRolesForPerson(person.rand_id));
    await persistExternalLoginSession(req, cfg, userInfo, person, ssoUser, roles);
    await markExternalSsoCodeOk(codeLockStore, cfg.provider, code, returnTo);
    res.redirect(`${origin}${returnTo}`);
  } catch (err) {
    await releaseExternalSsoCodeLock(codeLockStore, cfg.provider, code);
    throw err;
  }
}

router.get('/:provider/start', async (req: Request, res: Response) => {
  try {
    const cfg = providerFromReq(req, res);
    if (!cfg || !assertAllowedHost(req, res, cfg)) return;

    const state = randomBytes(24).toString('hex');
    const returnTo = normalizeReturnTo(req, cfg, req.query.returnTo);
    req.session.externalSso = {
      ...(req.session.externalSso ?? {}),
      [cfg.provider]: {
        provider: cfg.provider,
        state,
        returnTo,
        host: requestHost(req),
        createdAt: new Date().toISOString(),
      },
    };
    await saveSession(req);

    const meduToken = extractMyMeduStartToken(req, cfg);
    if (meduToken) {
      await completeExternalLogin(req, res, cfg, meduToken, returnTo);
      return;
    }

    if (externalSsoLogUserInfoFailuresEnabled()) {
      const queryKeys = Object.keys(req.query ?? {});
      console.warn('[external-sso] start without token', {
        provider: cfg.provider,
        queryKeys,
        hasCodeParam: Boolean(getQueryValue(req, cfg.callbackCodeQueryParam || 'code')),
        hasTokenParam: Boolean(getQueryValue(req, 'token')),
      });
    }

    res.redirect(loginUrl(req, cfg, state));
  } catch (err) {
    console.error('External SSO start failed:', err);
    res.status(500).json({ ok: false, message: 'خطا در شروع ورود بیرونی.' });
  }
});

router.all('/:provider/callback', async (req: Request, res: Response) => {
  try {
    const cfg = providerFromReq(req, res);
    if (!cfg || !assertAllowedHost(req, res, cfg)) return;

    const stateCheck = validateState(req, cfg);
    if (!stateCheck.ok) {
      res.status(400).json({ ok: false, message: 'درخواست ورود بیرونی معتبر نیست.' });
      return;
    }

    const code = callbackCode(req, cfg);
    if (!code) {
      res.status(400).json({ ok: false, message: 'کد ورود بیرونی در callback ارسال نشده است.' });
      return;
    }

    await completeExternalLogin(req, res, cfg, code, stateCheck.returnTo);
  } catch (err) {
    console.error('External SSO callback failed:', err);
    const debug = externalSsoDebugErrorsEnabled();
    const detail = err instanceof Error ? err.message : String(err);
    res.status(500).json({
      ok: false,
      message: debug ? detail : 'خطا در تکمیل ورود بیرونی.',
    });
  }
});

export default router;
