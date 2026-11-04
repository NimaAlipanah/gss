import {
  isRouteLaunched,
  sortNavItemsActiveFirst,
  UNLAUNCHED_NAV_VISIBILITY,
  type LaunchNavItem,
} from './launchPhases';

export type NavItem = LaunchNavItem;

const NAV_BY_ROLE: Record<string, NavItem[]> = {
  student: [
    { path: '/dashboard', label: 'داشبورد', icon: 'dashboard' },
    { path: '/location', label: 'محل کارآموزی', icon: 'place' },
    { path: '/reports', label: 'گزارش‌های روزانه', icon: 'edit_note' },
    { path: '/certificate', label: 'گواهی', icon: 'workspace_premium' },
  ],
  manager: [
    { path: '/dashboard', label: 'داشبورد', icon: 'dashboard' },
    { path: '/timing-permission', label: 'مجوز دوره کارآموزی', icon: 'event_available' },
    { path: '/timing-approvals', label: 'گردش تایید مجوزها', icon: 'fact_check' },
    { path: '/hr', label: 'مدیریت کاربران', icon: 'group' },
    { path: '/classes', label: 'کلاس‌ها', icon: 'class' },
    { path: '/certificate-issue', label: 'صدور گواهی', icon: 'workspace_premium' },
  ],
  supervisor: [
    { path: '/dashboard', label: 'داشبورد', icon: 'dashboard' },
    { path: '/my-classes', label: 'کلاس‌های من', icon: 'class' },
    { path: '/reports-review', label: 'بررسی گزارش‌ها', icon: 'fact_check' },
    { path: '/grade-entry', label: 'ثبت نمرات', icon: 'grade' },
  ],
  workshop_expert: [
    { path: '/dashboard', label: 'داشبورد', icon: 'dashboard' },
    { path: '/my-classes', label: 'کلاس‌های من', icon: 'class' },
    { path: '/reports-review', label: 'بررسی گزارش‌ها', icon: 'fact_check' },
    { path: '/grade-entry', label: 'ثبت نمرات', icon: 'grade' },
  ],
  region_expert: [
    { path: '/dashboard', label: 'داشبورد', icon: 'dashboard' },
    { path: '/kartabl', label: 'کارتابل بررسی', icon: 'fact_check' },
    { path: '/timing-approvals', label: 'مجوز دوره کارآموزی', icon: 'schedule' },
  ],
  province_expert: [
    { path: '/dashboard', label: 'داشبورد', icon: 'dashboard' },
    { path: '/kartabl', label: 'کارتابل بررسی', icon: 'fact_check' },
    { path: '/timing-approvals', label: 'مجوز دوره کارآموزی', icon: 'schedule' },
  ],
  hq: [
    { path: '/dashboard', label: 'داشبورد', icon: 'dashboard' },
    { path: '/kartabl', label: 'کارتابل بررسی', icon: 'fact_check' },
    { path: '/timing-approvals', label: 'مجوز دوره کارآموزی', icon: 'schedule' },
    { path: '/hq-settings', label: 'تنظیمات ستاد', icon: 'settings' },
  ],
};

const PATH_TO_ROUTE_KEY: Record<string, string> = {
  '/dashboard': 'dashboard',
  '/timing-permission': 'timing-permission',
  '/timing-approvals': 'timing-approvals',
  '/kartabl': 'timing-approvals',
  '/location': 'location',
  '/reports': 'reports',
  '/certificate': 'certificate',
  '/hr': 'hr',
  '/classes': 'classes',
  '/my-classes': 'my-classes',
  '/reports-review': 'reports-review',
  '/grade-entry': 'grade-entry',
  '/certificate-issue': 'certificate-issue',
  '/hq-settings': 'hq-settings',
};

function routeKeyFromPath(path: string): string {
  return PATH_TO_ROUTE_KEY[path] ?? path.replace(/^\//, '');
}

export function navItemsForRole(roleKey: string): NavItem[] {
  const items = NAV_BY_ROLE[roleKey] ?? NAV_BY_ROLE.manager!;
  const visibility = UNLAUNCHED_NAV_VISIBILITY;
  const result = items.flatMap((item) => {
    const routeKey = routeKeyFromPath(item.path);
    if (isRouteLaunched(roleKey, routeKey)) return [item];
    if (visibility === 'hidden') return [];
    return [
      {
        ...item,
        launchDisabled: true,
        launchHint: 'به‌زودی — در فاز بعدی فعال می‌شود',
      },
    ];
  });
  return sortNavItemsActiveFirst(result);
}
