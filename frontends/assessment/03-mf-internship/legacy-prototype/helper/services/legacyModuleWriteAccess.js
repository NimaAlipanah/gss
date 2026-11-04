/**
 * UI helper — مخفی/غیرفعال‌سازی اکشن‌های write در legacy بر اساس ماتریس moduleAccess.
 * منطق write در actions.js (_denyStaffWrite) قطعی است؛ این فایل فقط UX است.
 *
 * @see internshipModuleAccessNav.js — canWriteLegacyRouteForUser, assertLegacyRouteWrite
 */

function _legacyActor(user) {
  if (user) return user;
  if (typeof Store !== "undefined" && Store.get) {
    return Store.get().currentUser || null;
  }
  return null;
}

/** هنرجو و نقش‌های بدون enforcement staff از ماتریس staff مستثنا هستند */
function _skipStaffWriteMatrix(actor) {
  if (!actor || !actor.role) return true;
  if (typeof ROLES !== "undefined" && actor.role === ROLES.STUDENT) return true;
  return false;
}

/**
 * @param {string} route — hash route legacy (مثلاً timing-approvals)
 * @param {object|null|undefined} user
 * @returns {{ state: 'write'|'read'|'loading', canWrite: boolean, readOnly: boolean, loading: boolean, message: string|null }}
 */
function resolveLegacyRouteWriteAccess(route, user) {
  var actor = _legacyActor(user);
  if (_skipStaffWriteMatrix(actor)) {
    return { state: "write", canWrite: true, readOnly: false, loading: false, message: null };
  }
  var api =
    typeof getModuleAccessApi === "function"
      ? getModuleAccessApi()
      : typeof window !== "undefined"
        ? window.__INTERNSHIP_MODULE_ACCESS_API__ || null
        : null;
  // قبل از آماده بودن ماتریس، false از canWrite را با «فقط مشاهده» اشتباه نگیر
  if (!api || !api.ready || typeof canWriteLegacyRouteForUser !== "function") {
    return {
      state: "loading",
      canWrite: false,
      readOnly: true,
      loading: true,
      message: MODULE_ACCESS_LOADING_FA,
    };
  }
  var canWrite = canWriteLegacyRouteForUser(String(route || ""), actor);
  if (canWrite) {
    return { state: "write", canWrite: true, readOnly: false, loading: false, message: null };
  }
  return {
    state: "read",
    canWrite: false,
    readOnly: true,
    loading: false,
    message: MODULE_ACCESS_READ_ONLY_FA,
  };
}

/** آیا دکمه/فرم write در JSX رندر شود؟ */
function legacyCanRenderWriteActions(route, user) {
  return resolveLegacyRouteWriteAccess(route, user).canWrite;
}

/**
 * props برای دکمه write — hidden وقتی readOnly؛ disabled وقتی loading
 * @param {string} route
 * @param {object|null|undefined} user
 * @param {boolean} [extraDisabled]
 */
function legacyWriteButtonProps(route, user, extraDisabled) {
  var access = resolveLegacyRouteWriteAccess(route, user);
  if (access.readOnly) {
    return {
      hidden: true,
      disabled: true,
      title: access.message || MODULE_ACCESS_READ_ONLY_FA,
    };
  }
  if (access.loading) {
    return {
      hidden: false,
      disabled: true,
      title: access.message || MODULE_ACCESS_LOADING_FA,
    };
  }
  return { hidden: false, disabled: !!extraDisabled, title: null };
}

/** بنر «فقط مشاهده» — بالای صفحه legacy */
function LegacyModuleReadOnlyBanner(props) {
  var route = props && props.route;
  var user = props && props.user;
  var className = (props && props.className) || "mb-4";
  var access = resolveLegacyRouteWriteAccess(route, user);
  if (access.canWrite || access.loading) return null;
  return React.createElement(
    "div",
    {
      role: "note",
      className:
        "rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900 " +
        className,
    },
    access.message || MODULE_ACCESS_READ_ONLY_FA,
  );
}

/** نگاشت task در RequestManagementPage → legacy route برای write */
function legacyWriteRouteForRequestKind(kind, userRole) {
  var k = String(kind || "");
  if (k === "report_review") return "reports-review";
  if (k === "timing_permission") {
    if (typeof ROLES !== "undefined" && userRole === ROLES.MANAGER) return "timing-permission";
    return "timing-approvals";
  }
  if (k === "certificate_approval") return "certificate-approve";
  if (k === "location_review") return "location-review";
  return "requests";
}

function legacyCanWriteRequestTask(task, user) {
  var actor = _legacyActor(user);
  if (!task) return false;
  var route = legacyWriteRouteForRequestKind(task.kind, actor && actor.role);
  return legacyCanRenderWriteActions(route, actor);
}
