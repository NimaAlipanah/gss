/** تشخیص کد فنی کاتالوگ (grp_17 و …) — برای نمایش برچسب گروه/رشته در جدول نمره */
function gradeLooksLikeCatalogCode(value) {
  var v = String(value || '').trim();
  if (!v || v === '—') return true;
  if (/^grp[_-]/i.test(v)) return true;
  if (/^[\d._\-]+$/.test(v)) return true;
  if (/^[a-z0-9_\-]+$/i.test(v) && !/[\u0600-\u06FF]/.test(v)) return true;
  return false;
}
