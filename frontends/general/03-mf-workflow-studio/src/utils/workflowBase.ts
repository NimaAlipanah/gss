/**
 * ریشهٔ URL اپ روی دامنه — همان `import.meta.env.BASE_URL` که Vite از `base` در `vite.config.ts` می‌سازد
 * (پیش‌فرض و env اورراید فقط آنجا تعریف می‌شود).
 */
export const WORKFLOW_BASE = import.meta.env.BASE_URL.replace(/\/$/, '') || ''

/** مسیر داخل اپ؛ خالی یعنی ریشهٔ داشبورد. */
export function workflowHref(path = ''): string {
  const p = path.replace(/^\//, '')
  if (!p) return WORKFLOW_BASE
  return `${WORKFLOW_BASE}/${p}`
}

/**
 * صفحهٔ ورود SSO با بازگشت به آدرس فعلی. پیش‌فرض `/login` روی همان دامنه (پشت Gateway)؛
 * در اجرای محلی چندپورتی `VITE_LOGIN_URL` را به آدرس MF-SSO بدهید.
 */
export function workflowLoginHref(): string {
  const loginUrl = (import.meta.env.VITE_LOGIN_URL as string | undefined)?.trim() || '/login'
  const separator = loginUrl.includes('?') ? '&' : '?'
  return `${loginUrl}${separator}returnUrl=${encodeURIComponent(window.location.href)}`
}

/**
 * `location.pathname` را به مسیر نسبی زیر ریشهٔ اپ تبدیل می‌کند، مثل `specs/flows/uuid/edit`.
 */
export function workflowRelativePath(pathname: string): string {
  const baseSlash = import.meta.env.BASE_URL
  if (pathname.startsWith(baseSlash)) {
    return pathname.slice(baseSlash.length)
  }
  if (pathname === WORKFLOW_BASE) return ''
  if (pathname.startsWith(`${WORKFLOW_BASE}/`)) {
    return pathname.slice(WORKFLOW_BASE.length + 1)
  }
  return pathname.replace(/^\//, '')
}
