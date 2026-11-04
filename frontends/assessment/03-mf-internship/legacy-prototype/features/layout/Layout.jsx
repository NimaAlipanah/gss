// ===================== LAYOUT =====================

var ANALYTICS_NAV_CHILDREN = [
  { suffix: "overview", query: { report: "overview" }, label: "گزارش جامع", icon: "analytics" },
  { suffix: "performance", query: { report: "performance" }, label: "گزارش عملکردی", icon: "speed" },
  { suffix: "location", query: { report: "location" }, label: "گزارش ثبت محل کارورزی", icon: "location_on" },
  { suffix: "permit", query: { report: "permit" }, label: "گزارش مجوز", icon: "description" },
  { suffix: "classification", query: { report: "classification" }, label: "گزارش کلاس‌بندی", icon: "school" },
  { suffix: "staff", query: { report: "staff_assignment" }, label: "گزارش تخصیص عوامل", icon: "manage_accounts" },
  { suffix: "grade", query: { report: "grade_certificate" }, label: "گزارش ثبت نمره و گواهینامه", icon: "workspace_premium" },
];

function analyticsNavItem(idPrefix) {
  return {
    id: idPrefix,
    route: "workflows/hq-analytics",
    label: "گزارش‌های تحلیلی",
    icon: "insert_chart",
    children: ANALYTICS_NAV_CHILDREN.map(function (child) {
      return {
        id: idPrefix + "_" + child.suffix,
        route: "workflows/hq-analytics",
        query: child.query,
        label: child.label,
        icon: child.icon,
      };
    }),
  };
}

function applyAnalyticsAccessToNav(items, user) {
  var role = user && user.role ? String(user.role) : "";
  var gated = role === "region_expert" || role === "province_expert" || role === "hq";
  if (!gated) return items;
  var access = typeof window !== "undefined" ? window.__INTERNSHIP_ANALYTICS_ACCESS__ : null;
  var ready = !!(access && access.ready);
  var next = [];
  (items || []).forEach(function (item) {
    if (!item || item.route !== "workflows/hq-analytics" || !Array.isArray(item.children)) {
      next.push(item);
      return;
    }
    if (!ready) return;
    if (access.unrestricted) {
      next.push(item);
      return;
    }
    var children = [];
    item.children.forEach(function (child) {
      var report = child && child.query && child.query.report ? String(child.query.report) : "";
      var grant = access.reports && access.reports[report];
      if (!grant || grant.enabled) {
        children.push(child);
        return;
      }
      if (grant.closedPresentation === "disabled") {
        children.push(Object.assign({}, child, {
          launchDisabled: true,
          analyticsClosed: true,
          launchHint: "این گزارش برای نقش شما بسته است",
        }));
      }
    });
    if (!children.length) return;
    next.push(Object.assign({}, item, { children: children }));
  });
  return next;
}

const NAV_ITEMS = {
  student: [
    { route: "dashboard", label: "داشبورد", icon: "dashboard" },
    { route: "requests", label: "مدیریت درخواست‌ها", icon: "inbox" },
    { route: "location", label: "محل کارآموزی", icon: "location_on" },
    { route: "reports", label: "دفتر گزارشات", icon: "book" },
    { route: "survey", label: "نظرسنجی", icon: "poll" },
    { route: "centers", label: "بانک مراکز", icon: "business" },
    { route: "experiences", label: "ثبت تجربه", icon: "auto_stories" },
    { route: "certificate", label: "گواهی پایان دوره", icon: "workspace_premium" },
  ],
  manager: [
    { route: "dashboard", label: "داشبورد", icon: "dashboard" },
    { route: "requests", label: "مدیریت درخواست‌ها", icon: "inbox" },
    { route: "timing-permission", label: "مجوز دوره کارآموزی", icon: "schedule" },
    { route: "timing-approvals", label: "گردش تایید مجوزها", icon: "fact_check" },
    { id: "manager_monitoring", route: "workflows/permit-monitoring", label: "رصد مجوز کارآموزی", icon: "travel_explore" },
    { id: "permit_verification", route: "workflows/permit-verify", label: "راستی‌آزمایی مجوز", icon: "qr_code_scanner" },
    { route: "location-review", label: "بررسی محل کارورزی", icon: "fact_check" },
    { route: "classes", label: "لیست کلاس\u200cها", icon: "groups" },
    { route: "students-directory", label: "لیست هنرجویان", icon: "school" },
    { route: "hr", label: "نیروی انسانی", icon: "manage_accounts" },
    { route: "admin-staff-assignment", label: "تخصیص عوامل اداری", icon: "assignment_ind" },
    { route: "reports-review", label: "گزارشات روزانه", icon: "book" },
    { route: "survey-results", label: "نتایج نظرسنجی", icon: "bar_chart" },
    { route: "grades", label: "ارزیابی و نمرات", icon: "grade" },
    { route: "certificate-issue", label: "صدور گواهی", icon: "workspace_premium" },
    { route: "centers", label: "بانک مراکز", icon: "business" },
    { route: "experiences-review", label: "تجربیات هنرجویان", icon: "forum" },
  ],
  supervisor: [
    { route: "dashboard", label: "داشبورد", icon: "dashboard" },
    { route: "requests", label: "مدیریت درخواست‌ها", icon: "inbox" },
    { route: "my-classes", label: "کلاس‌های من", icon: "groups" },
    { route: "reports-review", label: "گزارشات روزانه", icon: "book" },
    { route: "grade-entry", label: "ثبت نمرات", icon: "grade" },
    { route: "survey-results", label: "نتایج نظرسنجی", icon: "bar_chart" },
    { route: "location-verify", label: "تأیید محل کارآموزی", icon: "verified" },
  ],
  workshop_expert: [
    { route: "dashboard", label: "داشبورد", icon: "dashboard" },
    { route: "requests", label: "مدیریت درخواست‌ها", icon: "inbox" },
    { route: "my-classes", label: "کلاس‌های من", icon: "groups" },
    { route: "reports-review", label: "گزارشات روزانه", icon: "book" },
    { route: "grade-entry", label: "ثبت نمرات", icon: "grade" },
    { route: "survey-results", label: "نتایج نظرسنجی", icon: "bar_chart" },
    { route: "location-verify", label: "تأیید محل کارآموزی", icon: "verified" },
  ],
  region_expert: [
    { route: "dashboard", label: "داشبورد", icon: "dashboard" },
    analyticsNavItem("region_analytics"),
    { id: "region_monitoring", route: "workflows/permit-monitoring", label: "رصد مجوز کارآموزی", icon: "travel_explore" },
    { id: "permit_verification", route: "workflows/permit-verify", label: "راستی‌آزمایی مجوز", icon: "qr_code_scanner" },
    { route: "requests", label: "مدیریت درخواست‌ها", icon: "inbox" },
    { route: "timing-approvals", label: "مجوز دوره کارآموزی", icon: "schedule" },
    { route: "admin-staff-region-review", label: "بررسی و تأیید نیروی اداری", icon: "assignment_turned_in" },
    { route: "course-approval", label: "تأیید دوره‌ها", icon: "approval" },
    { route: "certificate-approve", label: "تأیید گواهی‌ها", icon: "workspace_premium" },
    { route: "centers", label: "مدیریت مراکز", icon: "business" },
    { route: "experiences-review", label: "تجربیات هنرجویان", icon: "forum" },
    { route: "survey-results", label: "نتایج نظرسنجی", icon: "bar_chart" },
    { route: "reports-list", label: "دفتر گزارشات", icon: "book" },
  ],
  province_expert: [
    { route: "dashboard", label: "داشبورد", icon: "dashboard" },
    analyticsNavItem("province_analytics"),
    { id: "province_monitoring", route: "workflows/permit-monitoring", label: "رصد مجوز کارآموزی", icon: "travel_explore" },
    { id: "permit_verification", route: "workflows/permit-verify", label: "راستی‌آزمایی مجوز", icon: "qr_code_scanner" },
    { route: "requests", label: "مدیریت درخواست‌ها", icon: "inbox" },
    { route: "timing-approvals", label: "مجوز دوره کارآموزی", icon: "schedule" },
    { route: "course-approval", label: "تأیید دوره‌ها", icon: "approval" },
    { route: "certificate-approve", label: "تأیید گواهی‌ها", icon: "workspace_premium" },
    { route: "centers", label: "مدیریت مراکز", icon: "business" },
    { route: "experiences-review", label: "تجربیات هنرجویان", icon: "forum" },
    { route: "survey-results", label: "نتایج نظرسنجی", icon: "bar_chart" },
    { route: "reports-list", label: "دفتر گزارشات استان", icon: "book" },
  ],
  hq: [
    { route: "dashboard", label: "داشبورد", icon: "dashboard" },
    analyticsNavItem("hq_analytics"),
    { id: "hq_monitoring", route: "workflows/permit-monitoring", label: "رصد فرآیندهای کارآموزی", icon: "travel_explore" },
    { id: "permit_verification", route: "workflows/permit-verify", label: "راستی‌آزمایی مجوز", icon: "qr_code_scanner" },
    { id: "hq_runtime", route: "workflows/hq-runtime", label: "تنظیمات زمان اجرا", icon: "tune" },
    { id: "hq_users", route: "workflows/hq-users", label: "مدیریت کاربران", icon: "manage_accounts" },
    { id: "hq_impersonate", route: "workflows/hq-impersonate", label: "ورود نمایشی (پایلوت)", icon: "visibility" },
    { id: "hq_role_access", route: "workflows/hq-role-access", label: "مدیریت نقش‌ها و دسترسی", icon: "admin_panel_settings" },
    { id: "hq_reset", route: "workflows/hq-reset", label: "ریست فرایند", icon: "restart_alt" },
    { route: "requests", label: "مدیریت درخواست‌ها", icon: "inbox" },
    { route: "hq-settings", label: "تنظیمات", icon: "settings" },
    { route: "timing-approvals", label: "مجوز دوره کارآموزی", icon: "schedule" },
    { route: "course-approval", label: "تأیید دوره‌ها", icon: "approval" },
    { route: "certificate-approve", label: "تأیید گواهی‌ها", icon: "workspace_premium" },
    { route: "centers", label: "مدیریت مراکز", icon: "business" },
    { route: "experiences-review", label: "تجربیات هنرجویان", icon: "forum" },
    { route: "survey-results", label: "نتایج نظرسنجی", icon: "bar_chart" },
    { route: "reports-list", label: "دفتر گزارشات کل", icon: "book" },
  ],
};

function Sidebar({ user, activeRoute, mobileOpen, onClose }) {
  var _navTickState = React.useState(0);
  var navTick = _navTickState[0];
  var bumpNavTick = _navTickState[1];
  var _analyticsOpen = React.useState(activeRoute === "workflows/hq-analytics");
  var analyticsOpen = _analyticsOpen[0];
  var setAnalyticsOpen = _analyticsOpen[1];

  React.useEffect(function () {
    if (activeRoute === "workflows/hq-analytics") setAnalyticsOpen(true);
  }, [activeRoute]);

  React.useEffect(function () {
    function onNavRefresh() {
      bumpNavTick(function (n) {
        return n + 1;
      });
    }
    window.addEventListener("internship:module-access-ready", onNavRefresh);
    window.addEventListener("internship:legacy-session-ready", onNavRefresh);
    window.addEventListener("internship:permissions-updated", onNavRefresh);
    window.addEventListener("internship:launch-config-ready", onNavRefresh);
    window.addEventListener("internship:analytics-access-ready", onNavRefresh);
    window.addEventListener("hashchange", onNavRefresh);
    return function () {
      window.removeEventListener("internship:module-access-ready", onNavRefresh);
      window.removeEventListener("internship:legacy-session-ready", onNavRefresh);
      window.removeEventListener("internship:permissions-updated", onNavRefresh);
      window.removeEventListener("internship:launch-config-ready", onNavRefresh);
      window.removeEventListener("internship:analytics-access-ready", onNavRefresh);
      window.removeEventListener("hashchange", onNavRefresh);
    };
  }, []);

  var launchedItems = prepareNavItemsForLaunch(user.role, NAV_ITEMS[user.role] || [], user);
  var items = applyAnalyticsAccessToNav(applyModuleAccessNavFilter(launchedItems, user), user);
  void navTick;
  const storeData = useStore(function (s) {
    return {
      timingPermissions: s.timingPermissions || [],
      approvalRequests: s.approvalRequests || [],
      uiState: s.uiState || {},
    };
  });
  const timingPermissions = storeData.timingPermissions || [];
  const approvalRequests = storeData.approvalRequests || [];
  const uiState = storeData.uiState || {};
  const roleColors = {
    student: { grad: "from-blue-600 to-blue-700", soft: "bg-blue-50 text-blue-700 border-blue-200" },
    manager: { grad: "from-purple-600 to-fuchsia-600", soft: "bg-purple-50 text-purple-700 border-purple-200" },
    supervisor: { grad: "from-teal-600 to-emerald-600", soft: "bg-teal-50 text-teal-700 border-teal-200" },
    workshop_expert: { grad: "from-cyan-600 to-sky-600", soft: "bg-cyan-50 text-cyan-700 border-cyan-200" },
    region_expert: { grad: "from-amber-500 to-orange-500", soft: "bg-amber-50 text-amber-700 border-amber-200" },
    province_expert: { grad: "from-orange-500 to-red-500", soft: "bg-orange-50 text-orange-700 border-orange-200" },
    hq: { grad: "from-rose-600 to-red-700", soft: "bg-red-50 text-red-700 border-red-200" },
  };
  const roleTone = roleColors[user.role] || roleColors.student;
  const userLocation =
    (user.school
      ? (typeof Formatters !== "undefined" && Formatters.formatSchoolNameWithLocalId
          ? Formatters.formatSchoolNameWithLocalId(user.school, user.schoolLocalId)
          : user.school)
      : "") ||
    [user.province, user.region].filter(Boolean).join(" | ") ||
    "بدون محل";

  const activeGrad = roleTone.grad || "from-blue-600 to-blue-700";
  const itemBase =
    "focus-ring group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[0.84rem] font-semibold border transition-all duration-200";
  const activeItem =
    "bg-gradient-to-r from-white to-slate-50 text-slate-900 border-[var(--border-strong)] shadow-sm";
  const idleItem =
    "text-[var(--text-soft)] border-transparent hover:bg-white hover:text-slate-900 hover:border-[var(--border)]";
  const _nowState = React.useState(function () {
    return new Date();
  });
  const now = _nowState[0];
  const setNow = _nowState[1];

  React.useEffect(function () {
    var timer = setInterval(function () {
      setNow(new Date());
    }, 30000);
    return function () {
      clearInterval(timer);
    };
  }, []);

  const weekDays = [
    "یکشنبه",
    "دوشنبه",
    "سه‌شنبه",
    "چهارشنبه",
    "پنجشنبه",
    "جمعه",
    "شنبه",
  ];
  const weekDayLabel = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "Asia/Tehran",
    weekday: "long",
  }).format(now);
  const jalaliDate = DateUtils.formatDisplayDate(now);
  const hhmm = DateUtils.formatDisplayTime(now);

  function getTimingInboxCountForRoute(route) {
    if (!user || !route) return 0;
    if (route === "timing-permission" && user.role === ROLES.MANAGER) {
      var readMapByUser = (uiState && uiState.timingPermissionInboxRead) || {};
      var currentUserReadMap =
        readMapByUser[String((user && user.id) || "")] || {};
      var myRequests = timingPermissions.filter(function (tp) {
        return String(tp && tp.managerId) === String(user.id || "");
      });
      return myRequests.filter(function (tp) {
        if (!tp || !tp.approvalRequestId) return false;
        var ar = approvalRequests.find(function (item) {
          return String(item && item.id) === String(tp.approvalRequestId);
        });
        return !!(
          ar &&
          (ar.status === "rejected" ||
            (ar.status === "returned" && ar.returnTarget === "creator"))
        ) && !currentUserReadMap[String(tp.id)];
      }).length;
    }
    if (
      route === "timing-approvals" &&
      [ROLES.MANAGER, ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].includes(user.role)
    ) {
      return approvalRequests.filter(function (ar) {
        if (!ar || ar.type !== "timing_permission" || ar.status === "cancelled")
          return false;
        var levels = Array.isArray(ar.levels) ? ar.levels : [];
        if (
          !levels.some(function (l) {
            return String((l && l.userId) || "") === String(user.id || "");
          })
        ) {
          return false;
        }
        var idx = Number(ar.currentLevel);
        var current =
          Number.isInteger(idx) && idx >= 0 && idx < levels.length
            ? levels[idx]
            : null;
        if (!current) return false;
        return (
          String(current.userId || "") === String(user.id || "") &&
          String(current.status || "") === "pending" &&
          !current.viewedAt
        );
      }).length;
    }
    return 0;
  }

  return React.createElement(
    "aside",
    {
      className: `shell-sidebar w-[17.6rem] flex flex-col h-full ${mobileOpen ? "fixed inset-y-0 right-0 z-50 shadow-2xl" : "hidden lg:flex"}`,
    },
    mobileOpen &&
      React.createElement(
        "button",
        {
          onClick: onClose,
          className:
            "focus-ring lg:hidden absolute top-3 left-3 w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center",
          "aria-label": "بستن منو",
        },
        React.createElement("span", { className: "material-symbols-outlined" }, "close"),
      ),

    React.createElement(
      "div",
      { className: "p-4 border-b border-[var(--border)]" },
      React.createElement(
        "div",
        { className: "flex items-center gap-3" },
        React.createElement(
          "div",
          {
            className: `w-11 h-11 rounded-2xl bg-gradient-to-br ${roleTone.grad} shadow-sm flex items-center justify-center`,
          },
          React.createElement("span", { className: "material-symbols-outlined text-xl text-white" }, "school"),
        ),
        React.createElement(
          "div",
          null,
          React.createElement("div", { className: "text-xs font-bold text-slate-900 leading-5" }, INTERNSHIP_BINA_PLATFORM_TITLE_FA),
          React.createElement("div", { className: "text-xs text-slate-500" }, "نسخه مدیریتی هوشمند"),
        ),
      ),
    ),

    React.createElement(
      "nav",
      {
        className: "flex-1 overflow-y-auto px-3 py-3 space-y-1.5",
        role: "navigation",
        "aria-label": "منوی اصلی",
      },
      (function () {
        var navRouteSet = {};
        items.forEach(function (navItem) {
          if (navItem && navItem.route) navRouteSet[navItem.route] = true;
        });
        var hashQuery =
          typeof getHashQueryParams === "function" ? getHashQueryParams() : {};
        function currentAnalyticsReport() {
          return hashQuery && hashQuery.report ? String(hashQuery.report) : "overview";
        }
        function isLeafActive(item) {
          if (!item || !item.route) return false;
          var parentRoute =
            typeof IMPLIED_CHILD_ROUTES !== "undefined"
              ? IMPLIED_CHILD_ROUTES[activeRoute]
              : null;
          var routeActive =
            activeRoute === item.route ||
            (!!parentRoute &&
              parentRoute === item.route &&
              !navRouteSet[activeRoute]);
          if (!routeActive) return false;
          if (item.route !== "workflows/hq-analytics") return true;
          var report = item.query && item.query.report ? String(item.query.report) : "";
          if (!report) return false;
          return currentAnalyticsReport() === report;
        }
        function renderNavButton(item, nested) {
          var children = Array.isArray(item.children) ? item.children : [];
          var isGroup = children.length > 0;
          var isActive = isGroup ? false : isLeafActive(item);
          var launchDisabled = !!item.launchDisabled;
          var readOnlyAccess = !!item.moduleAccessReadOnly;
          var inboxCount = launchDisabled ? 0 : getTimingInboxCountForRoute(item.route);
          var hasInbox = inboxCount > 0;
          var disabledItem =
            "opacity-40 cursor-not-allowed text-slate-400 border-transparent hover:bg-transparent hover:text-slate-400 hover:border-transparent";
          var nestedPad = nested ? " pr-6" : "";
          return React.createElement(
          "button",
          {
            key: item.id || item.route + (item.query && item.query.report ? ":" + item.query.report : ""),
            type: "button",
            disabled: launchDisabled,
            title: launchDisabled
              ? item.launchHint || LAUNCH_DISABLED_HINT
              : readOnlyAccess
                ? item.launchHint || "فقط مشاهده — بدون امکان ثبت یا تأیید"
                : undefined,
            className: `${itemBase}${nestedPad} ${launchDisabled ? disabledItem : isActive ? activeItem + " pr-5" : idleItem}`,
            onClick: function () {
              if (launchDisabled) return;
              if (isGroup) {
                var nextOpen = !analyticsOpen;
                setAnalyticsOpen(nextOpen);
                if (nextOpen) {
                  var firstOpen = children.find(function (child) {
                    return child && !child.launchDisabled;
                  });
                  if (firstOpen && firstOpen.query) Actions.navigate(firstOpen.route, firstOpen.query);
                  onClose && onClose();
                }
                return;
              }
              if (item.query) {
                Actions.navigate(item.route, item.query);
              } else {
                Actions.navigate(item.route);
              }
              onClose && onClose();
            },
            "aria-current": isActive ? "page" : undefined,
            "aria-expanded": isGroup ? (analyticsOpen ? true : false) : undefined,
            "aria-disabled": launchDisabled ? true : undefined,
          },
          isActive &&
            React.createElement("span", {
              className: `absolute right-1 top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-full bg-gradient-to-b ${activeGrad}`,
            }),
          React.createElement(
            "span",
            {
              className: `material-symbols-outlined text-[1.1rem] transition-colors ${isActive ? "text-[var(--primary)]" : "text-slate-400 group-hover:text-slate-700"}`,
            },
            item.icon,
          ),
          React.createElement(
            "span",
            { className: "truncate flex-1 text-right" },
            item.label,
            launchDisabled &&
              React.createElement(
                "span",
                {
                  className:
                    "mr-1.5 inline-flex rounded-md border border-slate-200/80 bg-slate-100/80 px-1.5 py-0.5 text-[0.62rem] font-semibold text-slate-500",
                },
                launchDisabled ? (item.analyticsClosed ? "بسته" : "به‌زودی") : null,
              ),
            !launchDisabled &&
              readOnlyAccess &&
              React.createElement(
                "span",
                {
                  className:
                    "mr-1.5 inline-flex rounded-md border border-sky-200/80 bg-sky-50/90 px-1.5 py-0.5 text-[0.62rem] font-semibold text-sky-700",
                },
                "مشاهده",
              ),
          ),
          hasInbox &&
            React.createElement(
              "span",
              {
                className:
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white shadow-sm",
                title: "درخواست‌های خوانده‌نشده",
              },
              String(inboxCount),
            ),
          isGroup &&
            React.createElement(
              "span",
              {
                className: `material-symbols-outlined text-[1.1rem] transition-colors ${isActive ? "text-[var(--primary)]" : "text-slate-400 group-hover:text-slate-700"}`,
              },
              analyticsOpen ? "expand_less" : "expand_more",
            ),
        );
        }
        var nodes = [];
        items.forEach(function (item) {
          if (!item) return;
          nodes.push(renderNavButton(item, false));
          if (Array.isArray(item.children) && item.children.length && analyticsOpen) {
            item.children.forEach(function (child) {
              nodes.push(renderNavButton(child, true));
            });
          }
        });
        return nodes;
      })(),
    ),

    React.createElement(
      "div",
      { className: "p-3 border-t border-[var(--border)]" },
      React.createElement(
        "div",
        {
          className:
            "rounded-2xl border border-[var(--border)] bg-gradient-to-b from-white to-slate-50 px-3 py-3 space-y-2.5",
        },
        React.createElement(
          "div",
          {
            className:
              "inline-flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100/80 px-2.5 py-1.5 text-slate-600",
          },
          React.createElement(
            "div",
            { className: "min-w-0 text-right leading-tight" },
            React.createElement("div", { className: "text-[10px] font-semibold truncate" }, weekDayLabel),
            React.createElement("div", { className: "text-[10px] truncate" }, jalaliDate + " | " + hhmm),
          ),
          React.createElement("span", { className: "material-symbols-outlined text-sm text-slate-500 flex-shrink-0" }, "schedule"),
        ),
        React.createElement(
          "div",
          { className: "flex items-center gap-2.5 min-w-0" },
          React.createElement(
            "div",
            {
              className: `w-9 h-9 rounded-xl bg-gradient-to-br ${roleTone.grad} shadow-sm flex items-center justify-center text-white text-xs font-bold flex-shrink-0`,
            },
            user.name ? user.name[0] : "?",
          ),
          React.createElement(
            "div",
            { className: "min-w-0 flex-1" },
            React.createElement("div", { className: "text-sm font-bold text-slate-900 truncate" }, user.name),
            React.createElement("div", { className: "text-[0.72rem] text-slate-500 truncate" }, userLocation),
          ),
          React.createElement(
            "button",
            {
              onClick: Actions.logout,
              className:
                "focus-ring inline-flex items-center justify-center w-9 h-9 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 transition-colors",
              "aria-label": "خروج از سامانه",
            },
            React.createElement("span", { className: "material-symbols-outlined text-[1.05rem]" }, "logout"),
          ),
        ),
        React.createElement(
          "div",
          {
            className: `inline-flex items-center rounded-full border px-2.5 py-1 text-[0.72rem] font-semibold ${roleTone.soft}`,
          },
          internshipActiveRoleLabel(user),
        ),
      ),
    ),
  );
}

function TopBar({ user, onMenuClick, activeRoute }) {
  const roleGradients = {
    student: "from-blue-600 to-blue-700",
    manager: "from-purple-600 to-fuchsia-600",
    supervisor: "from-teal-600 to-emerald-600",
    workshop_expert: "from-cyan-600 to-sky-600",
    region_expert: "from-amber-500 to-orange-500",
    province_expert: "from-orange-500 to-red-500",
    hq: "from-rose-600 to-red-700",
  };
  var _hashTick = React.useState(0);
  var hashTick = _hashTick[0];
  var setHashTick = _hashTick[1];
  React.useEffect(function () {
    function bump() {
      setHashTick(function (n) { return n + 1; });
    }
    window.addEventListener("hashchange", bump);
    return function () {
      window.removeEventListener("hashchange", bump);
    };
  }, []);
  void hashTick;
  var routeTitle = ROUTE_LABELS[activeRoute] || "داشبورد";
  if (activeRoute === "workflows/hq-analytics") {
    var analyticsQuery = typeof getHashQueryParams === "function" ? getHashQueryParams() : {};
    var analyticsTitles = {
      overview: "گزارش جامع",
      performance: "گزارش عملکردی",
      location: "گزارش ثبت محل کارورزی",
      permit: "گزارش مجوز",
      classification: "گزارش کلاس‌بندی",
      staff_assignment: "گزارش تخصیص عوامل",
      grade_certificate: "گزارش ثبت نمره و گواهینامه",
    };
    var reportKey = analyticsQuery && analyticsQuery.report ? analyticsQuery.report : "overview";
    if (analyticsTitles[reportKey]) routeTitle = analyticsTitles[reportKey];
  }

  return React.createElement(
    "header",
    {
      className:
        "shell-topbar relative min-h-[72px] px-3 md:px-4 lg:px-5 flex items-center justify-between gap-3",
    },
    React.createElement("div", { className: "shell-topbar-glass" }),
    React.createElement(
      "div",
      { className: "shell-topbar-content flex items-center justify-between gap-3 w-full" },
      React.createElement(
        "div",
        { className: "flex items-center gap-3 min-w-0" },
        React.createElement(
          "button",
          {
            onClick: onMenuClick,
            className:
              "focus-ring lg:hidden w-9 h-9 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center",
            "aria-label": "باز کردن منو",
          },
          React.createElement("span", { className: "material-symbols-outlined" }, "menu"),
        ),
        React.createElement(
          "div",
          { className: "flex items-center gap-2 min-w-0" },
          React.createElement(
            "div",
            {
              className: `w-8 h-8 rounded-xl bg-gradient-to-br ${roleGradients[user.role] || "from-blue-600 to-blue-700"} shadow-sm flex items-center justify-center flex-shrink-0`,
            },
            React.createElement("span", { className: "material-symbols-outlined text-sm text-white" }, "space_dashboard"),
          ),
          React.createElement(
            "div",
            { className: "min-w-0" },
            React.createElement("div", { className: "text-[0.96rem] font-bold text-slate-900 truncate" }, routeTitle),
            React.createElement(
              "div",
              { className: "text-[0.72rem] text-slate-500 truncate" },
              INTERNSHIP_BINA_PLATFORM_TITLE_FA,
            ),
          ),
        ),
      ),
      React.createElement(
        "div",
        { className: "flex items-center gap-2.5 flex-shrink-0" },
        React.createElement(NotificationBell, { userId: user.id }),
      ),
    ),
  );
}

function Layout({ children, user: userProp, activeRoute: activeRouteProp }) {
  const { currentUser: storeUser, activeRoute } = useStore(function (s) {
    return { currentUser: s.currentUser, activeRoute: s.activeRoute };
  });
  const user = userProp || storeUser;
  const currentRoute = activeRouteProp || activeRoute;
  const isHqEmbedRoute =
    currentRoute === "workflows/hq-analytics" ||
    currentRoute === "workflows/permit-monitoring" ||
    currentRoute === "workflows/permit-verify" ||
    currentRoute === "workflows/hq-runtime" ||
    currentRoute === "workflows/hq-impersonate" ||
    currentRoute === "workflows/hq-role-access" ||
    currentRoute === "workflows/hq-reset" ||
    currentRoute === "workflows/hq-users";
  const [mobileOpen, setMobileOpen] = React.useState(false);
  if (!user) return null;

  return React.createElement(
    "div",
    { className: "app-shell-bg h-screen overflow-hidden p-2 md:p-3", "data-role": user.role || "" },
    React.createElement(
      "div",
      { className: "app-window flex h-[calc(100vh-1rem)] md:h-[calc(100vh-1.5rem)]" },
      React.createElement(Sidebar, {
        user: user,
        activeRoute: currentRoute,
        mobileOpen: mobileOpen,
        onClose: function () {
          setMobileOpen(false);
        },
      }),
      mobileOpen &&
        React.createElement("div", {
          className: "fixed inset-0 bg-slate-900/30 backdrop-blur-[1.5px] z-40 lg:hidden",
          onClick: function () {
            setMobileOpen(false);
          },
        }),
      React.createElement(
        "div",
        { className: "flex-1 flex flex-col min-w-0 shell-content" },
        React.createElement(TopBar, {
          user: user,
          activeRoute: currentRoute,
          onMenuClick: function () {
            setMobileOpen(true);
          },
        }),
        React.createElement(
          "main",
          {
            className: "flex-1 overflow-y-auto p-2 md:p-3 lg:p-4",
            id: "main-content",
            tabIndex: -1,
          },
          React.createElement(
            "div",
            { className: "w-full mx-auto" },
            React.createElement(
              "div",
              {
                className:
                  currentRoute === "workflows/hq-analytics"
                    ? "w-full min-h-[calc(100vh-8rem)]"
                    : "bg-white/90 border border-[var(--border)] rounded-[1rem] shadow-sm p-2.5 md:p-3.5 min-h-[calc(100vh-8rem)]",
              },
              isHqEmbedRoute
                ? React.createElement("div", {
                    id: "internship-hq-embed-root",
                    className: "w-full min-h-[320px]",
                  })
                : children,
            ),
          ),
        ),
      ),
    ),
  );
}



