/**
 * فیلتر جغرافیا بر اساس سطح دسترسی سازمانی.
 * اصل: هر نقش فقط سطوح زیرمجموعهٔ خود را می‌بیند.
 *
 * - مدیر مدرسه: بدون استان/منطقه/مدرسه (خودش در سطح مدرسه است)
 * - کارشناس منطقه: فقط مدرسه
 * - کارشناس استان: منطقه + مدرسه
 * - ستاد / مدیر اپ: استان + منطقه + مدرسه
 */
function resolveGeoFilterAccess(user) {
  var empty = { showProvince: false, showRegion: false, showSchool: false };
  if (!user || typeof ROLES === 'undefined') return empty;

  if (user.__isAppManager || user.role === ROLES.HQ) {
    return { showProvince: true, showRegion: true, showSchool: true };
  }
  if (user.role === ROLES.PROVINCE_EXPERT) {
    return { showProvince: false, showRegion: true, showSchool: true };
  }
  if (user.role === ROLES.REGION_EXPERT) {
    return { showProvince: false, showRegion: false, showSchool: true };
  }
  return empty;
}

if (typeof window !== 'undefined') {
  window.resolveGeoFilterAccess = resolveGeoFilterAccess;
}
