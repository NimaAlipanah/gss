/**
 * نقشه مسیرهای Shell به میکروفرانت‌ها (مطابق docs/architecture/micro-frontends.md).
 * تا زمان پیاده‌سازی میکروفرانت‌ها، هر مسیر یک placeholder نمایش می‌دهد.
 */
export interface ShellRoute {
  path?: string;
  href?: string;
  label: string;
  icon: string; // نام آیکون Material Icons
}

export const shellRoutes: ShellRoute[] = [
  { path: '/', label: 'داشبورد', icon: 'dashboard' },
  { href: '/login', label: 'ورود', icon: 'login' },
  { href: '/iam', label: 'مدیریت دسترسی (IAM)', icon: 'security' },
  { path: '/md-viewer', label: 'نمایشگر Markdown', icon: 'description' },
  { href: '/base-entity', label: 'موجودیت پایه', icon: 'category' },
  { href: '/internship', label: 'کارورزی و کارآموزی', icon: 'engineering' },
  { href: '/legal-inquiry', label: 'استعلامات حقوقی', icon: 'gavel' },
  { href: '/kms', label: 'مدیریت دانش', icon: 'menu_book' },
  { href: '/workflow', label: 'گردش‌کار', icon: 'account_tree' },
  { href: '/flow-monitor', label: 'پایش فلوها', icon: 'monitoring' },
];

/** مسیرهای قابل نمایش در داشبورد Shell — در production لینک «ورود» مخفی است. */
export function shellRoutesForNavigation(): ShellRoute[] {
  if (import.meta.env.PROD) {
    return shellRoutes.filter((r) => r.href !== '/login');
  }
  return shellRoutes;
}
