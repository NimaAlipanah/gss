import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInRouterContext, useLocation } from 'react-router-dom';
import { Box, DialogTitle, DialogContent, DialogActions, Typography } from '@mui/material';
import { Dialog } from './Dialog';
import { Button } from './Button';
import { TextField } from './TextField';
import { Select } from './Select';

const UI_MARK = 'data-frontend-inspector-ui';

/** برای اسپرد روی روت UI که می‌خواهید در حالت بازرسی قابل انتخاب باشد. */
export const FRONTEND_INSPECTOR_UI_ATTR = UI_MARK;

/**
 * روی هر المنت DOM که می‌خواهید در حالت بازرسی به‌عنوان کامپوننت IAM شناسایی شود بگذارید
 * (هم‌نام با `meta.components[].name` در Entity-Core و `componentName` در RequireComponentAccess).
 */
export function dataComponentNameProps(name: string): { 'data-component-name': string } {
  return { 'data-component-name': name };
}

/**
 * برای تب‌ها و دکمه‌هایی که با `navigate()` جابه‌جا می‌شوند (بدون `<a href>`).
 * مسیر باید همان مسیر نسبی SPA زیر basename باشد (مثل `/person-profile-assign/direct`).
 */
export function dataSpaPathProps(spaPath: string): { 'data-spa-path': string } {
  return { 'data-spa-path': spaPath };
}

/** مسیر کامل در نوار آدرس از مسیر نسبی SPA و basename اپ. */
export function spaPathToFullBrowserPath(appBasename: string, spaPath: string): string {
  const b = appBasename.replace(/\/+$/, '') || '';
  const s = spaPath.trim();
  const path = s.startsWith('/') ? s : `/${s}`;
  return `${b}${path}`;
}

export type FrontendInspectorRouteUiComponent = {
  id: string;
  name: string;
  kind: string;
  label?: string;
  sort_order: number;
};

type FrontendPageRoute = {
  id: number;
  frontend_page_id: number;
  path: string;
  name: string;
  title: string | null;
  meta: Record<string, unknown> | null;
  function_type: string;
  sort_order: number;
};

type FrontendPage = {
  id: number;
  name: string;
  title: string | null;
  path_pattern: string | null;
  sort_order: number;
  FrontendPageRoutes?: FrontendPageRoute[];
};

type Frontend = {
  id: number;
  name: string;
  slug: string | null;
  base_url: string | null;
  FrontendPages?: FrontendPage[];
};

const ROUTE_COMPONENT_KIND_OPTIONS: { value: string; label: string }[] = [
  { value: 'form', label: 'فرم' },
  { value: 'action_button', label: 'دکمهٔ اکشن' },
  { value: 'delete_button', label: 'دکمهٔ حذف' },
  { value: 'submit_button', label: 'دکمهٔ ارسال' },
  { value: 'table', label: 'جدول' },
  { value: 'dialog', label: 'دیالوگ' },
  { value: 'custom', label: 'سفارشی' },
];

function newRouteComponentId(): string {
  return `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function normalizePath(p: string): string {
  if (!p.startsWith('/')) p = '/' + p;
  const s = p.replace(/\/+$/, '');
  return s || '/';
}

function parseRouteComponents(meta: Record<string, unknown> | null | undefined): FrontendInspectorRouteUiComponent[] {
  const raw =
    meta && Array.isArray((meta as { components?: unknown }).components)
      ? (meta as { components: unknown[] }).components
      : [];
  return raw
    .filter((x): x is object => x != null && typeof x === 'object')
    .map((x, i) => {
      const o = x as Record<string, unknown>;
      return {
        id: typeof o.id === 'string' && o.id ? o.id : newRouteComponentId(),
        name: typeof o.name === 'string' ? o.name : '',
        kind: typeof o.kind === 'string' && o.kind.trim() ? o.kind : 'custom',
        label: typeof o.label === 'string' ? o.label : '',
        sort_order: typeof o.sort_order === 'number' ? o.sort_order : i,
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order);
}

function pathRelativeToFrontend(pathname: string, appBasename: string, baseUrl: string | null): string {
  let p = pathname;
  if (appBasename) {
    const b = normalizePath(appBasename);
    if (p.startsWith(b)) p = p.slice(b.length) || '/';
  }
  if (baseUrl) {
    const bu = normalizePath(baseUrl);
    if (p.startsWith(bu)) p = p.slice(bu.length) || '/';
  }
  return normalizePath(p);
}

/** تطابق مسیر نسبی با مسیر ثبت‌شده؛ از تطابق `/app` روی `/apps` جلوگیری می‌کند. */
function pathMatchesAppRoute(normalizedAppPath: string, routePath: string): boolean {
  const rp = normalizePath(routePath);
  if (normalizedAppPath === rp) return true;
  if (rp === '/') return normalizedAppPath !== '/';
  return normalizedAppPath === rp || normalizedAppPath.startsWith(`${rp}/`);
}

/** نام فنی پیشنهادی برای IAM (حروف کوچک، خط تیره). */
function slugifyComponentName(s: string): string {
  const t = s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return t || `component-${Date.now().toString(36)}`;
}

/**
 * از متن/ویژگی‌های المنت برای فیلد نام در meta.components (بدون نیاز به data-component-name).
 */
export function suggestComponentNameFromElement(el: HTMLElement): string {
  const explicit = el.getAttribute('data-component-name')?.trim();
  if (explicit) return explicit;
  const aria = el.getAttribute('aria-label')?.trim();
  if (aria) return slugifyComponentName(aria);
  const title = el.getAttribute('title')?.trim();
  if (title) return slugifyComponentName(title);
  const id = el.id?.trim();
  if (id && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(id)) return id.toLowerCase();
  const text = (el.textContent || '').trim().replace(/\s+/g, ' ');
  if (text) return slugifyComponentName(text.slice(0, 120));
  const nameAttr = el.getAttribute('name')?.trim();
  if (nameAttr) return slugifyComponentName(nameAttr);
  return `el-${el.tagName.toLowerCase()}-${Date.now().toString(36)}`;
}

function suggestLabelFromElement(el: HTMLElement): string {
  const t = (el.textContent || '').trim();
  if (t) return t.replace(/\s+/g, ' ').slice(0, 200);
  const aria = el.getAttribute('aria-label')?.trim();
  if (aria) return aria.slice(0, 200);
  return el.tagName.toLowerCase();
}

/**
 * مسیر کامل اپ از الگوی صفحه + مسیر مسیر.
 * اگر `routePath` از قبل مسیر کامل زیر اپ باشد (با `pagePattern` شروع می‌کند)، همان را برمی‌گرداند
 * تا مثل `/person-profile-assign` + `/person-profile-assign/profiles` دوباره به‌هم نچسبد.
 */
function joinPagePatternAndRoutePath(pagePattern: string, routePath: string): string {
  const b = normalizePath(pagePattern);
  const s = normalizePath(routePath);
  if (s === '/') return b;
  if (s === b || s.startsWith(`${b}/`)) return s;
  return normalizePath(`${b}/${s.replace(/^\//, '')}`);
}

/** بخش مسیر بعد از `path_pattern` صفحه؛ مثلاً برای `/person-profile-assign/profiles` → `/profiles`. */
function suffixAfterPagePattern(pagePatternNorm: string, normPath: string): string | null {
  if (normPath === pagePatternNorm) return null;
  if (!normPath.startsWith(`${pagePatternNorm}/`)) return null;
  return normalizePath(normPath.slice(pagePatternNorm.length));
}

/**
 * مسیر ذخیره‌شده در Entity-Core گاهی با basename شِل یا base_url فرانت است (مثلاً `/iam/...`).
 * برای مقایسه با مسیر نسبی SPA همان تابعی را استفاده می‌کنیم که برای URL فعلی به‌کار رفت.
 */
function normalizeStoredPathForSpa(pathStr: string, appBasename: string, baseUrl: string | null): string {
  const t = pathStr.trim();
  if (!t) return '';
  return pathRelativeToFrontend(normalizePath(t), appBasename, baseUrl);
}

/**
 * بهترین صفحه و مسیر برای مسیر نسبی فعلی (مثلاً `/person-profile-assign/profiles`).
 *
 * تطبیق صفحه: `path_pattern` + `route.path` (ترکیب، مسیر کامل در route، یا فقط بخش بعد از الگو مثل `/profiles`).
 */
function findBestMatchingRoute(
  frontend: Frontend,
  relativePath: string,
  matchCtx: { appBasename: string; baseUrl: string | null }
): { page: FrontendPage; route: FrontendPageRoute } | null {
  const norm = normalizePath(relativePath);
  const { appBasename, baseUrl } = matchCtx;

  // 1) صفحه با path_pattern + مسیرهای همان صفحه
  let bestPageRoute: { page: FrontendPage; route: FrontendPageRoute; score: number } | null = null;
  for (const page of frontend.FrontendPages ?? []) {
    const raw = page.path_pattern?.trim();
    if (!raw) continue;
    const ppn = normalizeStoredPathForSpa(raw, appBasename, baseUrl);
    if (!ppn) continue;
    if (!(norm === ppn || norm.startsWith(`${ppn}/`))) continue;

    const suffixNorm = suffixAfterPagePattern(ppn, norm);

    for (const route of page.FrontendPageRoutes ?? []) {
      const rp = normalizeStoredPathForSpa(route.path, appBasename, baseUrl);
      if (!rp) continue;
      const combined = joinPagePatternAndRoutePath(ppn, rp);

      let score = 0;
      if (combined === norm) score = 300_000 + ppn.length * 1_000 + norm.length;
      else if (rp === norm) score = 250_000 + rp.length;
      else if (suffixNorm != null && suffixNorm !== '/' && rp === suffixNorm) {
        score = 200_000 + ppn.length * 1_000 + rp.length;
      }

      if (score > 0 && (!bestPageRoute || score > bestPageRoute.score)) {
        bestPageRoute = { page, route, score };
      }
    }
  }
  if (bestPageRoute) return { page: bestPageRoute.page, route: bestPageRoute.route };

  // 2) route.path به‌تنهایی برابر norm (مسیر کامل در یک فیلد)
  let bestExact: { page: FrontendPage; route: FrontendPageRoute; len: number } | null = null;
  for (const page of frontend.FrontendPages ?? []) {
    for (const route of page.FrontendPageRoutes ?? []) {
      const rp = normalizeStoredPathForSpa(route.path, appBasename, baseUrl);
      if (!rp) continue;
      if (rp === norm) {
        const len = rp.length;
        if (!bestExact || len > bestExact.len) bestExact = { page, route, len };
      }
    }
  }
  if (bestExact) return { page: bestExact.page, route: bestExact.route };

  // 3) پیشوند (مثل /entity-types و /entity-types/:id) — فقط وقتی دقیقاً برابر نبودیم
  let bestPrefix: { page: FrontendPage; route: FrontendPageRoute; len: number } | null = null;
  for (const page of frontend.FrontendPages ?? []) {
    for (const route of page.FrontendPageRoutes ?? []) {
      const rp = normalizeStoredPathForSpa(route.path, appBasename, baseUrl);
      if (!rp) continue;
      if (rp === norm) continue;
      if (!pathMatchesAppRoute(norm, route.path)) continue;
      const len = rp.length;
      if (!bestPrefix || len > bestPrefix.len) bestPrefix = { page, route, len };
    }
  }
  if (bestPrefix) return { page: bestPrefix.page, route: bestPrefix.route };

  // 4) فقط صفحه با path_pattern منطبق و یک مسیر روی آن
  let bestPage: FrontendPage | null = null;
  let bestPageLen = -1;
  for (const page of frontend.FrontendPages ?? []) {
    const raw = page.path_pattern?.trim();
    if (!raw) continue;
    const ppn = normalizeStoredPathForSpa(raw, appBasename, baseUrl);
    if (!ppn) continue;
    if (norm === ppn || norm.startsWith(`${ppn}/`)) {
      if (ppn.length > bestPageLen) {
        bestPageLen = ppn.length;
        bestPage = page;
      }
    }
  }
  if (bestPage) {
    const routes = (bestPage.FrontendPageRoutes ?? []).slice().sort((a, b) => a.sort_order - b.sort_order);
    if (routes.length === 1) return { page: bestPage, route: routes[0] };
  }

  return null;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (!res.ok) {
    const message = (data as { error?: string } | undefined)?.error ?? text ?? res.statusText;
    throw new Error(message);
  }
  return data as T;
}

type RouteFunctionTypeItem = { code: string; label: string };

export type FrontendInspectorProps = {
  /** slug میکروفرانت در Entity-Core (مثلاً `01-mf-entity-core`) */
  frontendSlug: string;
  /** پیشوند API (پیش‌فرض: `/api/v1/entity-core`) */
  entityCoreApiBase?: string;
  /** پیشوند اپ در URL برای محاسبهٔ مسیر نسبی به `base_url` فرانت */
  appBasename?: string;
  /** اگر نیاز است مسیر را دستی بدهید (مثلاً از شِل دیگر) */
  currentPathname?: string;
  /** اگر false باشد، فقط میان‌بر ثبت می‌شود ولی رندر نمی‌کند */
  enabled?: boolean;
  /**
   * سند DOM برای بازرسی (پیش‌فرض: `document` همین صفحه).
   * برای iframe هم‌ریشه (مثلاً پایش میکروفرانت در Entity-Core) همان `iframe.contentDocument` را بدهید.
   */
  rootDocument?: Document | null;
};

type FrontendInspectorCoreProps = FrontendInspectorProps & {
  /** مسیر URL فعلی (از Router یا window) */
  resolvedPathname: string;
};

function FrontendInspectorCore({
  frontendSlug,
  entityCoreApiBase = '/api/v1/entity-core',
  appBasename = '',
  resolvedPathname: pathname,
  enabled = true,
  rootDocument: rootDocumentProp,
}: FrontendInspectorCoreProps) {
  const inspectDoc =
    rootDocumentProp ?? (typeof document !== 'undefined' ? document : (null as unknown as Document));
  const inspectWin = inspectDoc.defaultView ?? (typeof window !== 'undefined' ? window : undefined);
  const hostDoc = typeof document !== 'undefined' ? document : null;
  const iframeFrameEl =
    hostDoc && inspectDoc !== hostDoc ? (inspectDoc.defaultView?.frameElement as HTMLElement | null) : null;
  const elementRectToHostViewport = useCallback(
    (r: DOMRect) => {
      if (!iframeFrameEl) return r;
      const fr = iframeFrameEl.getBoundingClientRect();
      return new DOMRect(fr.left + r.left, fr.top + r.top, r.width, r.height);
    },
    [iframeFrameEl]
  );
  const [active, setActive] = useState(false);
  const [altHeld, setAltHeld] = useState(false);
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);

  const [frontend, setFrontend] = useState<Frontend | null>(null);
  const [loadingFrontend, setLoadingFrontend] = useState(false);
  const [defaultFunctionType, setDefaultFunctionType] = useState('custom');

  const [componentDialogOpen, setComponentDialogOpen] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [pickedComponentName, setPickedComponentName] = useState('');
  const [compKind, setCompKind] = useState('form');
  const [compLabel, setCompLabel] = useState('');
  const [targetPageId, setTargetPageId] = useState<number | null>(null);
  const [targetRouteId, setTargetRouteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [linkPath, setLinkPath] = useState('');
  const [linkName, setLinkName] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkPageId, setLinkPageId] = useState<number | null>(null);
  const [linkAsNewPage, setLinkAsNewPage] = useState(false);
  const [newPageName, setNewPageName] = useState('');
  const [newPagePathPattern, setNewPagePathPattern] = useState('');

  const base = entityCoreApiBase.replace(/\/+$/, '');

  const loadFrontend = useCallback(async () => {
    setLoadingFrontend(true);
    setError(null);
    try {
      const { data } = await fetchJson<{ data: Frontend[]; total: number }>(
        `${base}/frontends?slug=${encodeURIComponent(frontendSlug)}&limit=5`
      );
      const f = data[0];
      if (!f) throw new Error(`فرانتی با slug «${frontendSlug}» یافت نشد.`);
      const full = await fetchJson<Frontend>(`${base}/frontends/${f.id}`);
      setFrontend(full);
      const types = await fetchJson<{ data: RouteFunctionTypeItem[] }>(`${base}/route-function-types`);
      const first = types.data?.[0]?.code;
      if (first) setDefaultFunctionType(first);
    } catch (e) {
      setError((e as Error).message);
      setFrontend(null);
    } finally {
      setLoadingFrontend(false);
    }
  }, [base, frontendSlug]);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'F10') return;
      if (!(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      setActive((v) => !v);
    };
    window.addEventListener('keydown', onKey, true);
    if (inspectWin && inspectWin !== window) inspectWin.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (inspectWin && inspectWin !== window) inspectWin.removeEventListener('keydown', onKey, true);
    };
  }, [enabled, inspectWin]);

  useEffect(() => {
    if (!active) {
      setHighlightRect(null);
      return;
    }
    const onMove = (e: MouseEvent) => {
      setAltHeld(e.altKey);
      const el = inspectDoc.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      if (!el || el.closest(`[${UI_MARK}]`)) {
        setHighlightRect(null);
        return;
      }
      setHighlightRect(el.getBoundingClientRect());
    };
    inspectDoc.addEventListener('mousemove', onMove, true);
    return () => inspectDoc.removeEventListener('mousemove', onMove, true);
  }, [active, elementRectToHostViewport, inspectDoc]);

  useEffect(() => {
    if (!active) {
      setAltHeld(false);
      return;
    }
    const syncAlt = (ev: KeyboardEvent) => setAltHeld(ev.altKey);
    const w = inspectWin ?? window;
    w.addEventListener('keydown', syncAlt, true);
    w.addEventListener('keyup', syncAlt, true);
    if (inspectWin && inspectWin !== window) {
      window.addEventListener('keydown', syncAlt, true);
      window.addEventListener('keyup', syncAlt, true);
    }
    return () => {
      w.removeEventListener('keydown', syncAlt, true);
      w.removeEventListener('keyup', syncAlt, true);
      if (inspectWin && inspectWin !== window) {
        window.removeEventListener('keydown', syncAlt, true);
        window.removeEventListener('keyup', syncAlt, true);
      }
    };
  }, [active, inspectWin]);

  useEffect(() => {
    if (!active) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActive(false);
        setHighlightRect(null);
      }
    };
    const w = inspectWin ?? window;
    w.addEventListener('keydown', onEsc);
    if (inspectWin && inspectWin !== window) window.addEventListener('keydown', onEsc);
    return () => {
      w.removeEventListener('keydown', onEsc);
      if (inspectWin && inspectWin !== window) window.removeEventListener('keydown', onEsc);
    };
  }, [active, inspectWin]);

  /** همیشه با basename (و در صورت وجود base_url فرانت) نرمال شود؛ حتی قبل از لود frontend تا تطابق درست باشد. */
  const relativePath = useMemo(
    () => pathRelativeToFrontend(pathname, appBasename, frontend?.base_url ?? null),
    [frontend, pathname, appBasename]
  );

  const matchCtx = useMemo(
    () => ({ appBasename, baseUrl: frontend?.base_url ?? null }),
    [appBasename, frontend?.base_url]
  );

  const resolvedRouteMatch = useMemo(() => {
    if (!frontend) return null;
    return findBestMatchingRoute(frontend, relativePath, matchCtx);
  }, [frontend, relativePath, matchCtx]);

  const openComponentFlow = useCallback(
    (componentName: string, options?: { label?: string }) => {
      setPickedComponentName(componentName);
      setCompKind('form');
      setCompLabel(options?.label ?? '');
      setError(null);
      if (!frontend) void loadFrontend();
      setComponentDialogOpen(true);
    },
    [frontend, loadFrontend]
  );

  useEffect(() => {
    if (!componentDialogOpen || !frontend) return;
    const match = resolvedRouteMatch;
    setTargetPageId(match?.page.id ?? (frontend.FrontendPages?.[0]?.id ?? null));
    setTargetRouteId(match?.route.id ?? null);
  }, [componentDialogOpen, frontend, relativePath, resolvedRouteMatch]);

  const handleInspectClick = useCallback(
    (e: MouseEvent) => {
      if (!active) return;
      const el = inspectDoc.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      if (!el || el.closest(`[${UI_MARK}]`)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      let cur: HTMLElement | null = el;
      while (cur) {
        const cn = cur.getAttribute('data-component-name')?.trim();
        if (cn) {
          setActive(false);
          setHighlightRect(null);
          openComponentFlow(cn);
          return;
        }
        cur = cur.parentElement;
      }

      if (e.altKey) {
        const name = suggestComponentNameFromElement(el);
        const label = suggestLabelFromElement(el);
        setActive(false);
        setHighlightRect(null);
        openComponentFlow(name, { label });
        return;
      }

      cur = el;
      while (cur) {
        const spa = cur.getAttribute('data-spa-path')?.trim();
        if (spa) {
          const pathOnly = spaPathToFullBrowserPath(appBasename, spa);
          setActive(false);
          setHighlightRect(null);
          setLinkPath(pathOnly);
          setLinkName('');
          setLinkTitle(cur.textContent?.trim() || '');
          setLinkAsNewPage(false);
          setNewPageName('');
          setNewPagePathPattern(pathOnly);
          if (!frontend) void loadFrontend();
          setLinkDialogOpen(true);
          return;
        }
        cur = cur.parentElement;
      }

      const link = el.closest('a[href]') as HTMLAnchorElement | null;
      if (link) {
        const hrefAttr = link.getAttribute('href') || '';
        if (hrefAttr.startsWith('#') || hrefAttr.startsWith('javascript:')) return;
        try {
          const baseLoc = el.ownerDocument?.defaultView?.location ?? window.location;
          const u = new URL(link.href, baseLoc.href);
          const pathOnly = u.pathname + u.search;
          setActive(false);
          setHighlightRect(null);
          setLinkPath(pathOnly);
          setLinkName('');
          setLinkTitle(link.textContent?.trim() || '');
          setLinkAsNewPage(false);
          setNewPageName('');
          setNewPagePathPattern(pathOnly);
          if (!frontend) void loadFrontend();
          setLinkDialogOpen(true);
        } catch {
          /* ignore */
        }
      }
    },
    [active, appBasename, frontend, inspectDoc, loadFrontend, openComponentFlow]
  );

  useEffect(() => {
    if (!active) return;
    inspectDoc.addEventListener('click', handleInspectClick, true);
    return () => inspectDoc.removeEventListener('click', handleInspectClick, true);
  }, [active, handleInspectClick, inspectDoc]);

  useEffect(() => {
    if (linkDialogOpen && frontend) {
      const rel = pathRelativeToFrontend(linkPath, appBasename, frontend.base_url);
      const match = findBestMatchingRoute(frontend, rel, {
        appBasename,
        baseUrl: frontend.base_url ?? null,
      });
      setLinkPageId(match?.page.id ?? (frontend.FrontendPages?.[0]?.id ?? null));
    }
  }, [linkDialogOpen, frontend, linkPath, appBasename]);

  const pageOptions = useMemo(() => {
    if (!frontend?.FrontendPages) return [];
    return frontend.FrontendPages.map((p) => ({
      value: String(p.id),
      label: `${p.title ?? p.name}${p.path_pattern ? ` (${p.path_pattern})` : ''}`,
    }));
  }, [frontend]);

  const routeOptions = useMemo(() => {
    if (!frontend || targetPageId == null) return [];
    const page = frontend.FrontendPages?.find((p) => p.id === targetPageId);
    return (page?.FrontendPageRoutes ?? []).map((r) => ({
      value: String(r.id),
      label: `${r.path} — ${r.title ?? r.name}`,
    }));
  }, [frontend, targetPageId]);

  const saveComponent = async () => {
    if (!frontend || targetPageId == null || targetRouteId == null) {
      setError('صفحه و مسیر هدف را انتخاب کنید.');
      return;
    }
    const name = pickedComponentName.trim();
    if (!name) {
      setError('نام کامپوننت خالی است.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const page = frontend.FrontendPages?.find((p) => p.id === targetPageId);
      const route = page?.FrontendPageRoutes?.find((r) => r.id === targetRouteId);
      if (!route) throw new Error('مسیر یافت نشد.');
      const list = parseRouteComponents(route.meta);
      if (list.some((c) => c.name.trim() === name)) {
        throw new Error('این نام کامپوننت روی همین مسیر از قبل وجود دارد.');
      }
      const maxOrder = list.reduce((m, c) => Math.max(m, c.sort_order), -1);
      const nextList = [
        ...list,
        {
          id: newRouteComponentId(),
          name,
          kind: compKind,
          label: compLabel.trim(),
          sort_order: maxOrder + 1,
        },
      ];
      const prev =
        route.meta != null && typeof route.meta === 'object' && !Array.isArray(route.meta)
          ? { ...route.meta }
          : {};
      const nextMeta = { ...prev, components: nextList };
      await fetchJson(`${base}/frontends/${frontend.id}/pages/${targetPageId}/routes/${targetRouteId}`, {
        method: 'PUT',
        body: JSON.stringify({ meta: nextMeta }),
      });
      setComponentDialogOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveLinkAsRoute = async () => {
    if (!frontend) return;
    const path = linkPath.trim();
    const name = linkName.trim();
    if (!path || !name) {
      setError('مسیر و نام الزامی است.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let pageId = linkPageId;
      if (linkAsNewPage) {
        const pn = newPageName.trim() || 'page';
        const pp = newPagePathPattern.trim() || path;
        const created = await fetchJson<FrontendPage>(`${base}/frontends/${frontend.id}/pages`, {
          method: 'POST',
          body: JSON.stringify({
            name: pn,
            title: null,
            path_pattern: pp,
            sort_order: frontend.FrontendPages?.length ?? 0,
          }),
        });
        pageId = created.id;
        const reloaded = await fetchJson<Frontend>(`${base}/frontends/${frontend.id}`);
        setFrontend(reloaded);
      }
      if (pageId == null) throw new Error('صفحه مشخص نیست.');
      await fetchJson(`${base}/frontends/${frontend.id}/pages/${pageId}/routes`, {
        method: 'POST',
        body: JSON.stringify({
          path: normalizePath(path),
          name,
          title: linkTitle.trim() || null,
          function_type: defaultFunctionType,
          sort_order: 0,
        }),
      });
      setLinkDialogOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!enabled) return null;

  const overlay = active ? (
    <Box
      {...{ [UI_MARK]: '' } as Record<string, string>}
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        pointerEvents: 'none',
        cursor: 'crosshair',
      }}
    >
      {highlightRect && (
        <Box
          sx={{
            position: 'fixed',
            left: highlightRect.left,
            top: highlightRect.top,
            width: highlightRect.width,
            height: highlightRect.height,
            border: '2px solid',
            borderColor: 'warning.main',
            borderRadius: 1,
            boxSizing: 'border-box',
            pointerEvents: 'none',
            zIndex: 10001,
          }}
        />
      )}
    </Box>
  ) : null;

  const statusBar = active ? (
    <Box
      {...{ [UI_MARK]: '' } as Record<string, string>}
      sx={{
        position: 'fixed',
        bottom: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 10002,
        px: 2,
        py: 1,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        boxShadow: 2,
        pointerEvents: 'none',
      }}
    >
      <Typography variant="body2" component="div">
        {altHeld ? (
          <Typography component="span" color="warning.main" fontWeight={600} sx={{ mr: 0.5 }}>
            Alt+کلیک: هر المنت به‌عنوان کامپوننت مسیر —
          </Typography>
        ) : null}
        بازرسی فرانت — کلیک معمولی: <code>data-component-name</code>، <code>data-spa-path</code> یا لینک؛ با نگه داشتن{' '}
        <strong>Alt</strong> (⌥ در مک) روی هر المنت کلیک کنید تا به‌عنوان کامپوننت مسیر ثبت شود. Esc برای خروج.
      </Typography>
    </Box>
  ) : null;

  return (
    <>
      {typeof document !== 'undefined' && createPortal(
        <>
          {overlay}
          {statusBar}
        </>,
        document.body
      )}

      <Dialog
        open={componentDialogOpen}
        onClose={() => setComponentDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        slotProps={{
          paper: { 'data-frontend-inspector-ui': '' } as Record<string, unknown>,
        }}
      >
        <DialogTitle>ثبت کامپوننت در Entity-Core</DialogTitle>
        <DialogContent>
          {loadingFrontend && <Typography variant="body2">در حال بارگذاری…</Typography>}
          {error && (
            <Typography color="error" variant="body2" sx={{ mb: 1 }}>
              {error}
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            مسیر نسبی تشخیص‌داده‌شده: <code dir="ltr">{relativePath}</code>
          </Typography>
          {resolvedRouteMatch && (
            <Typography variant="body2" color="success.main" sx={{ mb: 2 }}>
              پیش‌فرض از روی این مسیر: صفحه «{resolvedRouteMatch.page.title ?? resolvedRouteMatch.page.name}» — مسیر{' '}
              <code dir="ltr">{resolvedRouteMatch.route.path}</code>
              {resolvedRouteMatch.route.title ? ` (${resolvedRouteMatch.route.title})` : ''}
            </Typography>
          )}
          {frontend && !loadingFrontend && !resolvedRouteMatch && (frontend.FrontendPages?.length ?? 0) > 0 && (
            <Typography variant="body2" color="warning.main" sx={{ mb: 2 }}>
              تطبیق خودکار با صفحه/مسیر در Entity-Core پیدا نشد؛ صفحه و مسیر را دستی انتخاب کنید.
            </Typography>
          )}
          <TextField
            label="نام فنی کامپوننت"
            value={pickedComponentName}
            onChange={(e) => setPickedComponentName(e.target.value)}
            fullWidth
            sx={{ mb: 2 }}
            inputProps={{ dir: 'ltr' }}
          />
          <Select
            label="نوع"
            value={compKind}
            onChange={(e) => setCompKind(e.target.value)}
            options={ROUTE_COMPONENT_KIND_OPTIONS}
            fullWidth
            sx={{ mb: 2 }}
          />
          <TextField label="برچسب / عنوان" value={compLabel} onChange={(e) => setCompLabel(e.target.value)} fullWidth sx={{ mb: 2 }} />
          <Select
            label="صفحه"
            value={targetPageId != null ? String(targetPageId) : ''}
            onChange={(e) => {
              setTargetPageId(Number(e.target.value));
              setTargetRouteId(null);
            }}
            options={pageOptions}
            fullWidth
            sx={{ mb: 2 }}
          />
          <Select
            label="مسیر"
            value={targetRouteId != null ? String(targetRouteId) : ''}
            onChange={(e) => setTargetRouteId(Number(e.target.value))}
            options={routeOptions}
            fullWidth
            sx={{ mb: 2 }}
          />
          <Button variant="secondary" size="small" onClick={() => void loadFrontend()} disabled={loadingFrontend}>
            تازه‌سازی فرانت
          </Button>
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setComponentDialogOpen(false)}>
            انصراف
          </Button>
          <Button onClick={() => void saveComponent()} disabled={saving || loadingFrontend || !frontend}>
            {saving ? 'در حال ذخیره…' : 'ذخیره در meta مسیر'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={linkDialogOpen}
        onClose={() => setLinkDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        slotProps={{
          paper: { 'data-frontend-inspector-ui': '' } as Record<string, unknown>,
        }}
      >
        <DialogTitle>ثبت مسیر از روی لینک</DialogTitle>
        <DialogContent>
          {error && (
            <Typography color="error" variant="body2" sx={{ mb: 1 }}>
              {error}
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            مسیر استخراج‌شده از لینک. می‌توانید زیر صفحهٔ موجود ثبت کنید یا صفحهٔ جدید بسازید.
          </Typography>
          <TextField label="مسیر" value={linkPath} onChange={(e) => setLinkPath(e.target.value)} fullWidth sx={{ mb: 2 }} inputProps={{ dir: 'ltr' }} />
          <TextField label="نام فنی مسیر *" value={linkName} onChange={(e) => setLinkName(e.target.value)} fullWidth sx={{ mb: 2 }} />
          <TextField label="عنوان" value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} fullWidth sx={{ mb: 2 }} />
          <Select
            label="حالت"
            value={linkAsNewPage ? 'new' : 'existing'}
            onChange={(e) => setLinkAsNewPage(e.target.value === 'new')}
            options={[
              { value: 'existing', label: 'افزودن مسیر به صفحهٔ موجود' },
              { value: 'new', label: 'ایجاد صفحهٔ جدید و سپس مسیر' },
            ]}
            fullWidth
            sx={{ mb: 2 }}
          />
          {linkAsNewPage ? (
            <>
              <TextField label="نام صفحه (فنی) *" value={newPageName} onChange={(e) => setNewPageName(e.target.value)} fullWidth sx={{ mb: 2 }} />
              <TextField
                label="الگوی مسیر صفحه"
                value={newPagePathPattern}
                onChange={(e) => setNewPagePathPattern(e.target.value)}
                fullWidth
                sx={{ mb: 2 }}
                inputProps={{ dir: 'ltr' }}
              />
            </>
          ) : (
            <Select
              label="صفحه"
              value={linkPageId != null ? String(linkPageId) : ''}
              onChange={(e) => setLinkPageId(Number(e.target.value))}
              options={pageOptions}
              fullWidth
              sx={{ mb: 2 }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setLinkDialogOpen(false)}>
            انصراف
          </Button>
          <Button onClick={() => void saveLinkAsRoute()} disabled={saving}>
            {saving ? 'در حال ذخیره…' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function FrontendInspectorWithRouter(props: FrontendInspectorProps) {
  const { pathname } = useLocation();
  return <FrontendInspectorCore {...props} resolvedPathname={props.currentPathname ?? pathname} />;
}

/**
 * بازرسی UI برای ثبت سریع کامپوننت/مسیر در Entity-Core.
 * میان‌بر: **⌘+F10** (macOS) یا **Ctrl+F10** (ویندوز/لینوکس).
 *
 * روی المنت‌ها `data-component-name` (یا helper `dataComponentNameProps`) بگذارید تا با کلیک،
 * در `meta.components` مسیر فعلی ثبت شود. روی لینک‌ها برای افزودن مسیر جدید.
 */
export function FrontendInspector(props: FrontendInspectorProps) {
  const inRouter = useInRouterContext();
  if (inRouter) return <FrontendInspectorWithRouter {...props} />;
  return (
    <FrontendInspectorCore
      {...props}
      resolvedPathname={
        props.currentPathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
      }
    />
  );
}
