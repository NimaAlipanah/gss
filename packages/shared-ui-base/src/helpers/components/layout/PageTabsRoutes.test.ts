import { describe, expect, it } from 'vitest';
import type { PageTabsConfig } from '../../../types';
import {
  isStandaloneErrorPath,
  pathnameMatchesAllowedRoutes,
} from './PageTabsRoutes';

const pages: PageTabsConfig[] = [
  {
    name: 'workdesk',
    path_pattern: '/workdesk',
    title: 'workdesk',
    description: null,
    sort_order: 1,
    routes: [
      { name: 'inbox', path: '/inbox', element: null, tabView: true },
      { name: 'done', path: '/done', element: null, tabView: true },
    ],
  },
];

describe('PageTabsRoutes helpers', () => {
  it('treats standalone error paths as special', () => {
    expect(isStandaloneErrorPath('/403')).toBe(true);
    expect(isStandaloneErrorPath('/404/')).toBe(true);
    expect(isStandaloneErrorPath('/500')).toBe(true);
    expect(isStandaloneErrorPath('/502')).toBe(true);
    expect(isStandaloneErrorPath('/503')).toBe(true);
    expect(isStandaloneErrorPath('/504')).toBe(true);
    expect(isStandaloneErrorPath('/workdesk/inbox')).toBe(false);
  });

  it('allows index and page base paths', () => {
    expect(pathnameMatchesAllowedRoutes(pages, '/')).toBe(true);
    expect(pathnameMatchesAllowedRoutes(pages, '/workdesk')).toBe(true);
    expect(pathnameMatchesAllowedRoutes(pages, '/workdesk/inbox')).toBe(true);
  });

  it('denies unknown paths', () => {
    expect(pathnameMatchesAllowedRoutes(pages, '/secret/admin')).toBe(false);
    expect(pathnameMatchesAllowedRoutes(pages, '/workdesk/unknown')).toBe(false);
  });
});
