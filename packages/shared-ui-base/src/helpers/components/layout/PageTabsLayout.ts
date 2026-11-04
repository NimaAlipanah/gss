import { matchPath } from 'react-router-dom';
import type { PageTabsConfig, PageTabsRoute } from '../../../types';

export function routePattern(pathPattern: string, routePath: string) {
  return `${pathPattern}${routePath}`;
}

export function findMatchingRoute(page: PageTabsConfig, pathname: string, routes: PageTabsRoute[]): PageTabsRoute | undefined {
  let best: PageTabsRoute | undefined;
  let bestScore = -1;
  for (const route of routes) {
    const pattern = routePattern(page.path_pattern, route.path);
    const m = matchPath({ path: pattern, end: true }, pathname);
    if (m) {
      const score = pattern.length;
      if (score > bestScore) {
        bestScore = score;
        best = route;
      }
    }
  }
  return best;
}


export function buildNavigatePath(
  page: PageTabsConfig,
  routeSuffix: string,
  pathname: string,
  paramsFromHooks: Record<string, string | undefined>,
  allRoutes: PageTabsRoute[],
): string {
  const pattern = routePattern(page.path_pattern, routeSuffix);
  if (!/:[^/]+/.test(routeSuffix)) return pattern;

  let result = pattern.replace(/:([A-Za-z0-9_]+)/g, (_m, key) => {
    const v = paramsFromHooks[key];
    if (v != null && v !== '') return encodeURIComponent(v);
    return `:${key}`;
  });
  if (!/:[^/]+/.test(result)) return result;

  for (const r of allRoutes) {
    const m = matchPath({ path: routePattern(page.path_pattern, r.path), end: true }, pathname);
    if (!m?.params) continue;
    const filled = pattern.replace(/:([A-Za-z0-9_]+)/g, (_m, key) => {
      const v = m.params![key];
      if (v != null && v !== '') return encodeURIComponent(String(v));
      return `:${key}`;
    });
    if (!/:[^/]+/.test(filled)) return filled;
  }

  return page.path_pattern.replace(/\/+$/, '') || '/';
}
