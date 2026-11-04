/**
 * فازبندی لانچ تدریجی سامانه کارورزی.
 * فاز فعال: location_registration = مجوز دوره (فاز ۱) + ثبت محل کارورزی (فاز ۲)
 *
 * UNLAUNCHED_NAV_VISIBILITY:
 *   - 'dimmed'  → همه آیتم‌ها دیده می‌شوند؛ غیرفعال‌ها کم‌رنگ و غیرقابل کلیک (پیش‌فرض)
 *   - 'hidden'  → غیرفعال‌ها کاملاً مخفی می‌شوند
 */

var HARDCODED_CURRENT_LAUNCH_PHASE = 'location_registration';
var HARDCODED_UNLAUNCHED_NAV_VISIBILITY = 'dimmed';
var HARDCODED_LAUNCH_DISABLED_HINT = 'به‌زودی — در فاز بعدی فعال می‌شود';
var HARDCODED_INTRODUCTION_LETTER_ENABLED = false;

/** مسیرهای فرزند که با فعال بودن مسیر والد باید قابل دسترس باشند */
var IMPLIED_LAUNCH_CHILD_ROUTES = {
  'timing-approvals-detail': 'timing-approvals',
  'timing-permission-create': 'timing-permission',
  'class-classification': 'classes',
  'class-detail': 'classes',
  'admin-staff-assignment': 'hr',
  'admin-staff-assignment-form': 'admin-staff-assignment',
  'reports-create': 'reports',
  'reports-detail': ['reports', 'reports-review', 'reports-list'],
  'centers-detail': 'centers',
  'centers-experiences-queue': 'centers',
  'experiences-review': 'centers',
  'course-experience': ['location', 'centers'],
  experiences: ['location', 'centers'],
};

/** مسیرهای فعال در فاز جاری — fallback اگر API لود نشده */
var HARDCODED_LAUNCHED_ROUTES_BY_PHASE = {
  location_registration: {
    manager: [
      'dashboard',
      'location-review',
      'students-directory',
      'classes',
      'class-classification',
      'class-detail',
      'hr',
      'admin-staff-assignment',
      'admin-staff-assignment-form',
      'reports-review',
      'reports-detail',
      'timing-permission',
      'timing-permission-create',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'action-feedback',
    ],
    region_expert: [
      'dashboard',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'timing-approvals',
      'timing-approvals-detail',
      'admin-staff-region-review',
      'workflows/hq-users',
      'centers',
      'centers-detail',
      'survey-results',
      'reports-list',
      'reports-detail',
      'action-feedback',
    ],
    province_expert: [
      'dashboard',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-users',
      'centers',
      'centers-detail',
      'survey-results',
      'reports-list',
      'reports-detail',
      'action-feedback',
    ],
    hq: [
      'dashboard',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-analytics',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'workflows/hq-runtime',
      'workflows/hq-impersonate',
      'workflows/hq-role-access',
      'workflows/hq-reset',
      'workflows/hq-users',
      'centers',
      'centers-detail',
      'survey-results',
      'reports-list',
      'reports-detail',
      'action-feedback',
    ],
    student: ['dashboard', 'location', 'reports', 'reports-create', 'reports-detail', 'experiences'],
    supervisor: ['dashboard', 'reports-review', 'reports-detail'],
    workshop_expert: ['dashboard', 'reports-review', 'reports-detail'],
  },
  timing_permission: {
    manager: [
      'dashboard',
      'timing-permission',
      'timing-permission-create',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'action-feedback',
    ],
    region_expert: [
      'dashboard',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-users',
      'action-feedback',
    ],
    province_expert: [
      'dashboard',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-users',
      'action-feedback',
    ],
    hq: [
      'dashboard',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-analytics',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'workflows/hq-runtime',
      'workflows/hq-impersonate',
      'workflows/hq-role-access',
      'workflows/hq-reset',
      'workflows/hq-users',
      'action-feedback',
    ],
    student: ['dashboard'],
    supervisor: ['dashboard'],
    workshop_expert: ['dashboard'],
  },
};

function readLaunchConfig() {
  try {
    var cfg =
      typeof window !== 'undefined' && window.__INTERNSHIP_LAUNCH_CONFIG__
        ? window.__INTERNSHIP_LAUNCH_CONFIG__
        : null;
    if (cfg && cfg.currentLaunchPhase) return cfg;
  } catch (e) {
    /* noop */
  }
  return {
    currentLaunchPhase: HARDCODED_CURRENT_LAUNCH_PHASE,
    unlaunchedNavVisibility: HARDCODED_UNLAUNCHED_NAV_VISIBILITY,
    launchDisabledHint: HARDCODED_LAUNCH_DISABLED_HINT,
    introductionLetterEnabled: HARDCODED_INTRODUCTION_LETTER_ENABLED,
    launchedRoutesByPhase: HARDCODED_LAUNCHED_ROUTES_BY_PHASE,
  };
}

function isIntroductionLetterEnabled() {
  var cfg = readLaunchConfig();
  if (typeof cfg.introductionLetterEnabled === 'boolean') {
    return cfg.introductionLetterEnabled;
  }
  return HARDCODED_INTRODUCTION_LETTER_ENABLED;
}

function launchedRoutesForRole(role) {
  var cfg = readLaunchConfig();
  var phaseRoutes = cfg.launchedRoutesByPhase[cfg.currentLaunchPhase];
  if (!phaseRoutes) return ['dashboard'];
  var routes = phaseRoutes[role] || ['dashboard'];
  if (routes.indexOf('*') >= 0) return phaseRoutes[role] || ['dashboard'];
  return routes;
}

function isHqAdminWorkflowRoute(route) {
  return (
    route === 'workflows/hq-impersonate' ||
    route === 'workflows/hq-runtime' ||
    route === 'workflows/hq-role-access' ||
    route === 'workflows/hq-reset' ||
    route === 'workflows/hq-analytics'
  );
}

function isHqAlwaysLaunchedRoute(route) {
  return isHqAdminWorkflowRoute(route) || route === 'workflows/permit-monitoring' || route === 'workflows/permit-verify';
}

function isActiveInternshipAppManager(user) {
  return !!(user && user.__isAppManager && user.role === 'hq');
}

function isRouteLaunched(role, route, user) {
  if (!route) return true;
  if (
    route === 'workflows/hq-analytics' &&
    (role === 'hq' || role === 'region_expert' || role === 'province_expert' || isActiveInternshipAppManager(user))
  ) {
    return true;
  }
  if (role === 'hq' && isHqAlwaysLaunchedRoute(route)) return true;
  if (isActiveInternshipAppManager(user) && isHqAdminWorkflowRoute(route)) return true;
  var cfg = readLaunchConfig();
  var phaseRoutes = cfg.launchedRoutesByPhase[cfg.currentLaunchPhase];
  if (!phaseRoutes) return true;
  var routes = phaseRoutes[role] || ['dashboard'];
  if (routes.indexOf('*') >= 0) return true;
  if (routes.indexOf(route) >= 0) return true;
  var parentRoute = IMPLIED_LAUNCH_CHILD_ROUTES[route];
  if (Array.isArray(parentRoute)) {
    return parentRoute.some(function (p) {
      return routes.indexOf(p) >= 0;
    });
  }
  return !!(parentRoute && routes.indexOf(parentRoute) >= 0);
}

function isNavItemAccessRestricted(role, route, user) {
  if (route === 'workflows/hq-analytics') return false;
  if (isHqAdminWorkflowRoute(route)) {
    return !isActiveInternshipAppManager(user);
  }
  return false;
}

function prepareNavItemsForLaunch(role, items, user) {
  var cfg = readLaunchConfig();
  var visibility = cfg.unlaunchedNavVisibility || HARDCODED_UNLAUNCHED_NAV_VISIBILITY;
  var disabledHint = cfg.launchDisabledHint || HARDCODED_LAUNCH_DISABLED_HINT;
  return (Array.isArray(items) ? items : []).reduce(function (acc, item) {
    if (!item || !item.route) return acc;
    var route = item.route;
    if (isNavItemAccessRestricted(role, route, user)) {
      return acc;
    }
    if (isRouteLaunched(role, route, user)) {
      acc.push(item);
      return acc;
    }
    if (visibility === 'hidden') return acc;
    acc.push(
      Object.assign({}, item, {
        launchDisabled: true,
        launchHint: disabledHint,
      }),
    );
    return acc;
  }, []);
}

function decorateLaunchedQuickActions(role, actions) {
  var cfg = readLaunchConfig();
  var disabledHint = cfg.launchDisabledHint || HARDCODED_LAUNCH_DISABLED_HINT;
  return (Array.isArray(actions) ? actions : []).map(function (action) {
    if (!action) return action;
    if (!action.route || isRouteLaunched(role, action.route)) return action;
    return Object.assign({}, action, {
      disabled: true,
      launchDisabled: true,
      meta: disabledHint,
      onClick: function () {},
    });
  });
}

/** @deprecated */
function filterLaunchedNavItems(role, items, user) {
  return prepareNavItemsForLaunch(role, items, user);
}

/** @deprecated */
function filterLaunchedQuickActions(role, actions) {
  return decorateLaunchedQuickActions(role, actions);
}
