/**
 * پیشوند `linkBasePath` (مثل `base_url` فرانت‌اند در اسپک) را به `href`های نسبی اضافه می‌کند.
 * آدرس‌های مطلق (http/https)، mailto و hrefهایی که از قبل با همان base شروع می‌شوند دست نخورده می‌مانند.
 */
export function resolvePresentationHref(href: string, linkBasePath: string): string {
  const h = (href ?? '').trim();
  if (!h || h === '#') return h;
  if (h.startsWith('#')) return h;
  if (/^(https?:)?\/\//i.test(h) || /^mailto:/i.test(h)) return h;

  const b = linkBasePath.trim().replace(/\/+$/, '');
  if (!b) return h;

  if (h.startsWith('?')) return `${b}${h}`;

  if (h.startsWith('/')) {
    if (h === b || h.startsWith(`${b}/`)) return h;
    return `${b}${h}`;
  }

  return `${b}/${h}`;
}

/**
 * مسیر `to` برای React Router: `base_url` اسپک برای `<a href>` است، نه برای مسیرهای ثبت‌شده در `Routes`.
 * مسیر داخلی را دست نمی‌زند؛ اگر به‌اشتباه با همان `linkBasePath` شروع شود، پیشوند برداشته می‌شود
 * تا با `PageTabsRoutes` و `basename` روتر هم‌خوان بماند.
 */
export function resolvePresentationRouterTo(to: string, linkBasePath: string): string {
  const t = (to ?? '').trim();
  if (!t || t === '#') return t;
  if (t.startsWith('#')) return t;
  if (/^(https?:)?\/\//i.test(t) || /^mailto:/i.test(t)) return t;

  const b = linkBasePath.trim().replace(/\/+$/, '');
  if (!b) return t;

  if (t === b) return '/';
  if (t.startsWith(`${b}/`)) {
    const rest = t.slice(b.length);
    return rest === '' ? '/' : rest.startsWith('/') ? rest : `/${rest}`;
  }

  return t;
}
