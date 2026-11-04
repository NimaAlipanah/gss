/**
 * Application Router
 * Handles hash-based routing and page rendering
 */

function AppRouter({ user }) {
  const route = useStore((s) => s.activeRoute);
  var _hashRevision = React.useState(0);
  var hashRevision = _hashRevision[0];
  var setHashRevision = _hashRevision[1];

  React.useEffect(function () {
    function bumpHashRevision() {
      setHashRevision(function (n) { return n + 1; });
    }
    window.addEventListener("hashchange", bumpHashRevision);
    return function () {
      window.removeEventListener("hashchange", bumpHashRevision);
    };
  }, []);

  const safeRoute = resolveAllowedRoute(
    user.role,
    getRouteFromHash() || route || getDefaultRouteForRole(user.role),
    user,
  );
  var hashQuery = typeof getHashQueryParams === "function" ? getHashQueryParams() : {};
  const pageKey =
    String(user && user.id ? user.id : "anonymous") +
    ":" +
    String(safeRoute || "dashboard") +
    ":" +
    String(hashRevision);

  React.useEffect(
    function () {
      if (!user || !user.role) return;

      function applyResolvedRoute(candidate) {
        var currentStateRoute = Store.get().activeRoute || "";
        var currentHashRoute = getRouteFromHash() || "";
        var requestedRoute =
          candidate ||
          currentHashRoute ||
          currentStateRoute ||
          getDefaultRouteForRole(user.role);
        var nextRoute = resolveAllowedRoute(user.role, requestedRoute, user);
        if (!canAccessLegacyRouteForUser(nextRoute, user)) {
          nextRoute = fallbackRouteForModuleAccess(user);
        }

        if (currentStateRoute !== nextRoute) {
          Store.update(function () {
            return { activeRoute: nextRoute };
          });
          Store.persist("activeRoute", "update", nextRoute);
        }

        if (currentHashRoute !== nextRoute) {
          var preservedQuery = "";
          var fullHash = window.location.hash || "";
          if (fullHash.indexOf("?") >= 0) {
            preservedQuery = fullHash.slice(fullHash.indexOf("?"));
          }
          window.location.hash = "#/" + nextRoute + preservedQuery;
        }

        return nextRoute;
      }

      function handleHash() {
        applyResolvedRoute(getRouteFromHash());
      }

      function handleModuleAccessReady() {
        applyResolvedRoute(getRouteFromHash());
      }

      function handleLaunchConfigReady() {
        applyResolvedRoute(getRouteFromHash());
      }

      window.addEventListener("hashchange", handleHash);
      window.addEventListener("internship:module-access-ready", handleModuleAccessReady);
      window.addEventListener("internship:launch-config-ready", handleLaunchConfigReady);
      applyResolvedRoute(
        getRouteFromHash() ||
          route ||
          Store.get().activeRoute ||
          getDefaultRouteForRole(user.role),
      );

      return function () {
        window.removeEventListener("hashchange", handleHash);
        window.removeEventListener("internship:module-access-ready", handleModuleAccessReady);
        window.removeEventListener("internship:launch-config-ready", handleLaunchConfigReady);
      };
    },
    [user.role],
  );

  var routeAccessDenied =
    safeRoute &&
    user &&
    typeof canAccessLegacyRouteForUser === "function" &&
    !canAccessLegacyRouteForUser(safeRoute, user);

  const r = user.role;

  const renderPage = () => {
    if (routeAccessDenied) {
      return null;
    }
    if (
      safeRoute === "workflows/hq-analytics" ||
      safeRoute === "workflows/permit-monitoring" ||
      safeRoute === "workflows/permit-verify" ||
      safeRoute === "workflows/hq-runtime" ||
      safeRoute === "workflows/hq-impersonate" ||
      safeRoute === "workflows/hq-role-access" ||
      safeRoute === "workflows/hq-reset" ||
      safeRoute === "workflows/hq-users"
    ) {
      return null;
    }
    if (safeRoute === "action-feedback") {
      if (typeof ActionFeedbackPage === "function") {
        return <ActionFeedbackPage user={user} />;
      }
      return (
        <div className="text-center py-20 text-gray-500">
          {"\u062f\u0631 \u062d\u0627\u0644 \u0628\u0627\u0631\u06af\u0630\u0627\u0631\u06cc \u0646\u062a\u06cc\u062c\u0647 \u0639\u0645\u0644\u06cc\u0627\u062a..."}
        </div>
      );
    }
    if (safeRoute === "notifications") {
      return <NotificationsPage user={user} />;
    }
    if (safeRoute === "requests") {
      return <RequestManagementPage user={user} />;
    }
    if (safeRoute === "timing-approvals" &&
        (r === ROLES.MANAGER || r === ROLES.REGION_EXPERT || r === ROLES.PROVINCE_EXPERT || r === ROLES.HQ ||
         r === ROLES.SUPERVISOR || r === ROLES.WORKSHOP_EXPERT)) {
      return <TimingPermissionApprovalPage user={user} />;
    }
    if (safeRoute === "timing-approvals-detail" &&
        (r === ROLES.MANAGER || r === ROLES.REGION_EXPERT || r === ROLES.PROVINCE_EXPERT || r === ROLES.HQ ||
         r === ROLES.SUPERVISOR || r === ROLES.WORKSHOP_EXPERT)) {
      return <TimingPermissionApprovalDetailPage user={user} />;
    }

    // Student routes
    if (r === ROLES.STUDENT) {
      switch (safeRoute) {
        case "dashboard":
          return <StudentDashboard user={user} />;
        case "location":
          return <InternshipLocationPage user={user} />;
        case "reports":
          return <DailyReportsPage user={user} />;
        case "reports-create":
          return <DailyReportCreatePage user={user} />;
        case "reports-detail":
          return <DailyReportDetailPage user={user} />;
        case "survey":
          return <SurveyPage user={user} />;
        case "centers":
          return <TrainingCentersPage user={user} />;
        case "centers-detail":
          return <TrainingCenterDetailPage user={user} />;
        case "course-experience":
        case "experiences":
          return <StudentExperiencesPage user={user} />;
        case "certificate":
          return React.createElement("div", {
            id: "internship-certificate-embed-root",
            className: "w-full min-h-[120px]",
          });
        default:
          return <StudentDashboard user={user} />;
      }
    }
    // Manager routes
    if (r === ROLES.MANAGER) {
      switch (safeRoute) {
        case "dashboard":
          return <ManagerDashboard user={user} />;
        case "location-review":
          return <LocationReviewPage user={user} />;
        case "students-directory":
          return <StudentsDirectoryPage user={user} />;
        case "classes":
          return <ClassManagementPage user={user} />;
        case "class-classification":
          return <ClassClassificationPage user={user} />;
        case "class-detail":
          return <ClassDetailPage user={user} />;
        case "hr":
          return <HRManagementPage user={user} />;
        case "admin-staff-assignment":
          return <AdminStaffAssignmentHubPage user={user} />;
        case "admin-staff-assignment-form":
          return <AdminStaffAssignmentManagerPage user={user} />;
        case "reports-review":
          return <ReportsReviewPage user={user} />;
        case "reports-detail":
          return <DailyReportDetailPage user={user} />;
        case "survey-results":
          return <SurveyResultsPage user={user} />;
        case "grades":
          return <GradeManagementPage user={user} />;
        case "certificate-issue":
          return React.createElement("div", {
            id: "internship-certificate-embed-root",
            className: "w-full min-h-[120px]",
          });
        case "centers":
          return <TrainingCentersPage user={user} />;
        case "centers-detail":
          return <TrainingCenterDetailPage user={user} />;
        case "centers-experiences-queue":
          return <WorkplaceExperiencesQueuePage user={user} />;
        case "experiences-review":
          return <ExperiencesReviewPage user={user} />;
        case "timing-permission":
          return <TimingPermissionPage user={user} />;
        case "timing-permission-create":
          return <TimingPermissionCreatePage user={user} />;
        case "timing-approvals":
          return <TimingPermissionApprovalPage user={user} />;
        case "timing-approvals-detail":
          return <TimingPermissionApprovalDetailPage user={user} />;
        default:
          return <ManagerDashboard user={user} />;
      }
    }
    // Supervisor and Workshop Expert routes
    if (r === ROLES.SUPERVISOR || r === ROLES.WORKSHOP_EXPERT) {
      switch (safeRoute) {
        case "dashboard":
          return <SupervisorDashboard user={user} />;
        case "my-classes":
          return <SupervisorDashboard user={user} />;
        case "reports-review":
          return <SupervisorReportsPage user={user} />;
        case "reports-detail":
          return <DailyReportDetailPage user={user} />;
        case "grade-entry":
          return <SupervisorGradeEntry user={user} />;
        case "survey-results":
          return <SurveyResultsPage user={user} />;
        case "location-verify":
          return <LocationVerificationPage user={user} />;
        default:
          return <SupervisorDashboard user={user} />;
      }
    }
    // Region Expert, Province Expert, HQ
    if ([ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].includes(r)) {
      switch (safeRoute) {
        case "dashboard":
          return <ExpertDashboard user={user} />;
        case "course-approval":
          return <CourseApprovalPage user={user} />;
        case "certificate-approve":
          return <CertificateApprovePage user={user} />;
        case "centers":
          return <TrainingCentersPage user={user} />;
        case "centers-detail":
          return <TrainingCenterDetailPage user={user} />;
        case "experiences-review":
          return <ExperiencesReviewPage user={user} />;
        case "survey-results":
          return <SurveyResultsPage user={user} />;
        case "reports-list":
          return <ReportsReviewPage user={user} />;
        case "reports-detail":
          return <DailyReportDetailPage user={user} />;
        case "timing-approvals":
          return <TimingPermissionApprovalPage user={user} />;
        case "timing-approvals-detail":
          return <TimingPermissionApprovalDetailPage user={user} />;
        case "admin-staff-region-review":
          return <AdminStaffAssignmentRegionReviewPage user={user} />;
        case "hq-settings":
          return <HqSettingsPage user={user} />;
        default:
          return <ExpertDashboard user={user} />;
      }
    }
    return null;
  };

  if (routeAccessDenied) {
    return (
      <StandaloneForbiddenPage
        message="سطح دسترسی نقش شما در ماتریس مدیریت دسترسی (HQ) اجازهٔ مشاهده این صفحه را نمی‌دهد."
      />
    );
  }

  // این روت‌ها در Layout اسلات embed دارند و صفحه React جدا (HqEmbedController) mount می‌شود.
  // null از renderPage یعنی «محتوای legacy نیست» — نه ۴۰۴.
  var isHqEmbedRoute =
    safeRoute === "workflows/hq-analytics" ||
    safeRoute === "workflows/permit-monitoring" ||
    safeRoute === "workflows/permit-verify" ||
    safeRoute === "workflows/hq-runtime" ||
    safeRoute === "workflows/hq-impersonate" ||
    safeRoute === "workflows/hq-role-access" ||
    safeRoute === "workflows/hq-reset" ||
    safeRoute === "workflows/hq-users";

  const page = renderPage();
  if (!page && !isHqEmbedRoute) {
    return <StandaloneNotFoundPage />;
  }

  return (
    <Layout user={user} activeRoute={safeRoute}>
      <React.Fragment key={pageKey}>{page}</React.Fragment>
    </Layout>
  );
}
