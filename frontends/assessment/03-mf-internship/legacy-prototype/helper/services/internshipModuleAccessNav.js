/**
 * فیلتر سایدبار بر اساس ماتریس moduleAccess (منبع: React bridge در window)
 */

var MODULE_ACCESS_READ_ONLY_FA =
  "دسترسی شما به این بخش فقط مشاهده است و امکان ثبت یا تغییر وجود ندارد.";

var MODULE_ACCESS_LOADING_FA =
  "تنظیمات دسترسی هنوز بارگذاری نشده است. لطفاً چند ثانیه بعد دوباره تلاش کنید.";

function getModuleAccessApi() {
  if (typeof window === "undefined") return null;
  return window.__INTERNSHIP_MODULE_ACCESS_API__ || null;
}

/** پس از launch phase — ماتریس دسترسی HQ */
function applyModuleAccessNavFilter(items, user) {
  var list = Array.isArray(items) ? items : [];
  var api = getModuleAccessApi();
  if (!api || !api.ready || typeof api.filterNavItems !== "function") {
    return sortNavItemsActiveFirst(list);
  }
  var roleKey = user && user.role ? String(user.role) : "";
  return sortNavItemsActiveFirst(api.filterNavItems(list, roleKey));
}

/** فعال‌ها پشت‌سرهم، سپس موارد «به‌زودی» — ترتیب نسبی هر گروه حفظ می‌شود. */
function sortNavItemsActiveFirst(items) {
  var list = Array.isArray(items) ? items : [];
  var active = [];
  var disabled = [];
  list.forEach(function (item) {
    if (!item) return;
    if (item.launchDisabled) disabled.push(item);
    else active.push(item);
  });
  return active.concat(disabled);
}

function canAccessLegacyRouteForUser(route, user) {
  var api = getModuleAccessApi();
  if (!api || !api.ready || typeof api.canAccessRoute !== "function") {
    return true;
  }
  var roleKey = user && user.role ? String(user.role) : "";
  return api.canAccessRoute(String(route || ""), roleKey);
}

function canWriteLegacyRouteForUser(route, user) {
  var api = getModuleAccessApi();
  if (!api || !api.ready || typeof api.canWriteRoute !== "function") {
    return false;
  }
  var roleKey = user && user.role ? String(user.role) : "";
  return api.canWriteRoute(String(route || ""), roleKey);
}

function assertLegacyRouteWrite(route, user) {
  if (!user) {
    return { ok: false, reason: "کاربر نامعتبر است" };
  }
  var api = getModuleAccessApi();
  if (!api || !api.ready || typeof api.canWriteRoute !== "function") {
    return { ok: false, reason: MODULE_ACCESS_LOADING_FA };
  }
  if (!canWriteLegacyRouteForUser(route, user)) {
    return { ok: false, reason: MODULE_ACCESS_READ_ONLY_FA };
  }
  return { ok: true };
}

function fallbackRouteForModuleAccess(user) {
  var api = getModuleAccessApi();
  var roleKey = user && user.role ? String(user.role) : "dashboard";
  if (!api || !api.ready || typeof api.fallbackRoute !== "function") {
    return "dashboard";
  }
  return api.fallbackRoute(roleKey) || "dashboard";
}
