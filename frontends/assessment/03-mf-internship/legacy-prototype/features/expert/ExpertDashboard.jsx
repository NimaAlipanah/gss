// ===================== EXPERT DASHBOARD =====================

function ExpertDashboard({ user }) {
  var isRealSession = !!(user && user.__sso);

  var workflow =
    typeof ApprovalWorkflow !== "undefined" && ApprovalWorkflow
      ? ApprovalWorkflow
      : {
          PENDING_STATUSES: ["pending", "viewed"],
          countInboxByType: function (
            approvalRequests,
            userId,
            type,
            pendingStatuses,
          ) {
            var statuses = Array.isArray(pendingStatuses)
              ? pendingStatuses
              : ["pending", "viewed"];
            return (Array.isArray(approvalRequests) ? approvalRequests : []).filter(
              function (ar) {
                if (!ar) return false;
                if (String(ar.type || "") !== String(type || "")) return false;
                var levels = Array.isArray(ar.levels) ? ar.levels : [];
                var idx = Number(ar.currentLevel);
                var current =
                  Number.isInteger(idx) && idx >= 0 && idx < levels.length
                    ? levels[idx]
                    : null;
                if (!current) return false;
                return (
                  String(current.userId || "") === String(userId || "") &&
                  statuses.indexOf(String(current.status || "")) >= 0
                );
              },
            ).length;
          },
        };

  const users = useStore((s) => s.users || []);
  const storeSlices = useStore(
    (s) => ({
      courses: s.courses || [],
      certificates: s.certificates || [],
      locations: s.locations || [],
      approvalRequests: s.approvalRequests || [],
      timingPermissions: s.timingPermissions || [],
    }),
  );
  var courses = isRealSession ? [] : storeSlices.courses;
  var certificates = isRealSession ? [] : storeSlices.certificates;
  var locations = isRealSession ? [] : storeSlices.locations;
  var approvalRequests = storeSlices.approvalRequests;
  var timingPermissions = storeSlices.timingPermissions;
  var rosterUsers = React.useMemo(
    function () {
      if (isRealSession) {
        return (users || []).filter(function (u) { return u && u.__sso && u.role === ROLES.STUDENT; });
      }
      return users || [];
    },
    [users, isRealSession],
  );

  const scopedStudentIds = React.useMemo(
    function () {
      if (user.role === ROLES.HQ) {
        return new Set(
          rosterUsers
            .filter(function (u) {
              return u.role === ROLES.STUDENT;
            })
            .map(function (u) {
              return String(u.id);
            }),
        );
      }
      if (user.role === ROLES.PROVINCE_EXPERT) {
        return new Set(
          rosterUsers
            .filter(function (u) {
              return (
                u.role === ROLES.STUDENT &&
                String(u.province || "").trim() ===
                  String(user.province || "").trim()
              );
            })
            .map(function (u) {
              return String(u.id);
            }),
        );
      }
      return new Set(
        rosterUsers
          .filter(function (u) {
            return (
              u.role === ROLES.STUDENT &&
              String(u.province || "").trim() ===
                String(user.province || "").trim() &&
              String(u.region || "").trim() === String(user.region || "").trim()
            );
          })
          .map(function (u) {
            return String(u.id);
          }),
      );
    },
    [rosterUsers, user],
  );

  const usersById = React.useMemo(
    function () {
      var map = {};
      rosterUsers.forEach(function (u) {
        map[String(u.id)] = u;
      });
      return map;
    },
    [rosterUsers],
  );

  const scopedLocations = React.useMemo(
    function () {
      return locations.filter(function (l) {
        return scopedStudentIds.has(String(l.studentId));
      });
    },
    [locations, scopedStudentIds],
  );

  const scopedCertificates = React.useMemo(
    function () {
      return certificates.filter(function (c) {
        return scopedStudentIds.has(String(c.studentId));
      });
    },
    [certificates, scopedStudentIds],
  );

  const scopedCourses = React.useMemo(
    function () {
      if (user.role === ROLES.HQ) return courses;
      return courses.filter(function (c) {
        var owner = usersById[String(c.createdBy || "")];
        if (owner && owner.role === ROLES.MANAGER) {
          if (user.role === ROLES.PROVINCE_EXPERT) {
            return (
              String(owner.province || "").trim() ===
              String(user.province || "").trim()
            );
          }
          return (
            String(owner.province || "").trim() ===
              String(user.province || "").trim() &&
            String(owner.region || "").trim() ===
              String(user.region || "").trim()
          );
        }
        if (user.role === ROLES.PROVINCE_EXPERT) {
          return (
            String(c.province || "").trim() ===
            String(user.province || "").trim()
          );
        }
        return (
          String(c.province || "").trim() ===
            String(user.province || "").trim() &&
          String(c.region || "").trim() === String(user.region || "").trim()
        );
      });
    },
    [courses, usersById, user],
  );

  var pendingTiming = React.useMemo(function () {
    var ars = Array.isArray(approvalRequests) ? approvalRequests : [];
    var tps = Array.isArray(timingPermissions) ? timingPermissions : [];
    var userId = user && user.id ? user.id : "";
    if (!userId) return 0;
    var count = 0;
    ars.forEach(function (ar) {
      if (!ar || String(ar.type || "") !== "timing_permission") return;
      var tp =
        tps.find(function (item) {
          return String(item && item.id) === String(ar.entityId || "");
        }) || ar.timingPermission || null;
      var items = Array.isArray(tp && tp.items) ? tp.items : [];
      items.forEach(function (it) {
        var access = Actions.canActOnTimingPermissionItem(ar.id, it && it.id, userId);
        if (access && access.canAct) count += 1;
      });
    });
    return count;
  }, [approvalRequests, timingPermissions, user]);
  var pendingCert = workflow.countInboxByType(
    approvalRequests,
    user && user.id,
    "certificate",
    workflow.PENDING_STATUSES,
  );
  var pendingCourseReviews = scopedCourses.filter(function (c) {
    return c.approvalStatus && c.approvalStatus !== "approved";
  }).length;
  var approvedCertificates = scopedCertificates.filter(function (c) {
    return !!c.stage2Approved;
  }).length;
  var pendingInboxTotal = pendingTiming + pendingCert;
  var scopeLabel =
    user.role === ROLES.HQ
      ? "سطح ملی"
      : user.role === ROLES.PROVINCE_EXPERT
        ? user.province || "سطح استانی"
        : [user.province, user.region].filter(Boolean).join(" | ");

  var quickActions = decorateLaunchedQuickActions(user.role, [
    {
      route: "course-approval",
      label: "تایید دوره‌ها",
      description: "بررسی برنامه‌ها و دوره‌های ارسالی در سطح حوزه مسئولیت شما.",
      icon: "approval",
      badge: pendingCourseReviews,
      meta:
        pendingCourseReviews > 0
          ? pendingCourseReviews + " دوره نیازمند بازبینی"
          : "لیست دوره‌ها به‌روز است",
      tone: pendingCourseReviews > 0 ? "warning" : "primary",
      onClick: function () {
        Actions.navigate("course-approval");
      },
    },
    {
      route: "certificate-approve",
      label: "تایید گواهی‌ها",
      description: "رسیدگی به گواهی‌های معلق و آماده نهایی‌سازی.",
      icon: "workspace_premium",
      badge: pendingCert,
      meta:
        pendingCert > 0
          ? pendingCert + " گواهی در انتظار"
          : "صف گواهی خالی است",
      tone: pendingCert > 0 ? "warning" : "success",
      onClick: function () {
        Actions.navigate("certificate-approve");
      },
    },
    {
      route: "survey-results",
      label: "نتایج نظرسنجی",
      description: "مشاهده نتایج تجمیعی نظرسنجی کیفیت دوره در قلمرو شما.",
      icon: "bar_chart",
      meta: "فقط مشاهده",
      tone: "info",
      onClick: function () {
        Actions.navigate("survey-results");
      },
    },
    {
      route: "reports-list",
      label: "دفتر گزارشات",
      description: "گزارشات روزانه هنرجویان با انتخاب سلسله‌مراتبی قلمرو و سپس هنرجو.",
      icon: "book",
      meta: "مشاهده گزارش‌های حوزه",
      tone: "info",
      onClick: function () {
        Actions.navigate("reports-list");
      },
    },
    {
      route: "timing-approvals",
      label: "مجوز دوره کارآموزی",
      description: "درخواست‌های زمان‌بندی و اجرای دوره را مرحله‌به‌مرحله بررسی کنید.",
      icon: "schedule",
      badge: pendingTiming,
      meta:
        pendingTiming > 0
          ? pendingTiming + " درخواست در انتظار"
          : "همه درخواست‌ها تعیین تکلیف شده‌اند",
      tone: pendingTiming > 0 ? "warning" : "primary",
      onClick: function () {
        Actions.navigate("timing-approvals");
      },
    },
    user.role === ROLES.REGION_EXPERT ||
    user.role === ROLES.PROVINCE_EXPERT ||
    user.role === ROLES.HQ
      ? {
          route: "centers",
          label: "مدیریت مراکز",
          description:
            user.role === ROLES.HQ
              ? "مشاهده و مدیریت بانک مراکز در سطح کشور."
              : user.role === ROLES.PROVINCE_EXPERT
                ? "کنترل مراکز، ظرفیت‌ها و پوشش جغرافیایی در سطح استان."
                : "کنترل مراکز، ظرفیت‌ها و پوشش جغرافیایی در سطح منطقه.",
          icon: "business",
          meta: "ورود به بانک مراکز",
          tone: "primary",
          onClick: function () {
            Actions.navigate("centers");
          },
        }
      : null,
  ].filter(Boolean));

  var overviewItems = [
    {
      label: "دامنه پوشش",
      value: scopeLabel || "بدون حوزه مشخص",
      hint:
        user.role === ROLES.HQ
          ? "نمای تجمیعی کل سامانه"
          : "داده‌ها فقط از همین حوزه محاسبه می‌شوند",
      icon: "travel_explore",
      tone: "primary",
    },
    {
      label: "هنرجویان در حوزه شما",
      value: scopedStudentIds.size + " نفر",
      hint: "مبنای شمارش برای محل‌ها، گواهی‌ها و گزارش‌ها",
      icon: "groups",
      tone: "info",
    },
    {
      label: "گواهی‌های نهایی‌شده",
      value: approvedCertificates + " مورد",
      hint: "گواهی‌های تکمیل‌شده در همین محدوده",
      icon: "verified",
      tone: "success",
    },
  ];

  var inboxItems = [
    {
      label: "صف بررسی فعلی",
      value:
        pendingInboxTotal > 0
          ? pendingInboxTotal + " مورد نیازمند تصمیم"
          : "هیچ مورد معوقی در صف شما نیست",
      hint:
        pendingInboxTotal > 0
          ? "گواهی‌ها و مجوزها از همین بخش‌ها قابل پیگیری هستند."
          : "می‌توانید روی پایش روندها و گزارش‌های حوزه تمرکز کنید.",
      icon: pendingInboxTotal > 0 ? "mark_email_unread" : "task_alt",
      tone: pendingInboxTotal > 0 ? "warning" : "success",
    },
    {
      label: "دوره‌های غیرنهایی",
      value:
        pendingCourseReviews > 0
          ? pendingCourseReviews + " دوره منتظر تایید"
          : "همه دوره‌ها در وضعیت نهایی هستند",
      hint: "بررسی از مسیر تایید دوره‌ها",
      icon: "menu_book",
      tone: pendingCourseReviews > 0 ? "warning" : "primary",
    },
  ];

  return (
    <div className="dashboard-page space-y-5 fade-in">
      <DashboardHero
        eyebrow={user.__isAppManager ? "داشبورد ستاد" : "داشبورد کارشناسی"}
        title={`پنل ${internshipActiveRoleLabel(user)} | ${user.name}`}
        subtitle={scopeLabel || internshipActiveRoleLabel(user)}
        chips={[
          internshipActiveRoleLabel(user),
          `${scopedStudentIds.size} هنرجو در حوزه`,
          pendingInboxTotal > 0
            ? `${pendingInboxTotal} کارتابل فعال`
            : "کارتابل فعلا خالی است",
        ]}
        accent={{
          label: "کارتابل در انتظار",
          value: pendingInboxTotal,
          hint: "جمع مجوزهای زمان‌بندی و گواهی‌های نیازمند تصمیم",
          icon: "inventory",
        }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="هنرجویان حوزه"
          value={scopedStudentIds.size}
          icon="groups"
          color="blue"
        />
        <StatCard
          label="محل‌های ثبت‌شده"
          value={scopedLocations.length}
          icon="location_on"
          color="purple"
        />
        <StatCard
          label="دوره‌های قابل بررسی"
          value={scopedCourses.length}
          icon="approval"
          color="amber"
        />
        <StatCard
          label="گواهی‌های نهایی‌شده"
          value={approvedCertificates}
          icon="workspace_premium"
          color="green"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-5">
          <Card
            title="دسترسی سریع"
            subtitle="مسیرهای کلیدی برای پیگیری فرایندهای کارشناسی"
          >
            <DashboardQuickActionGrid items={quickActions} />
          </Card>

          <Card
            title="صف رسیدگی شما"
            subtitle="خلاصه کارتابل فعال در این لحظه"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  label: "مجوزهای زمان‌بندی",
                  value: pendingTiming + " مورد",
                  hint: !isRouteLaunched(user.role, "timing-approvals")
                    ? "به‌زودی فعال می‌شود"
                    : pendingTiming > 0
                      ? "برای رسیدگی وارد بخش مجوز دوره کارآموزی شوید."
                      : "مورد معوقی در این بخش وجود ندارد.",
                  icon: "schedule",
                  tone: !isRouteLaunched(user.role, "timing-approvals")
                    ? "neutral"
                    : pendingTiming > 0
                      ? "warning"
                      : "success",
                  launchDisabled: !isRouteLaunched(user.role, "timing-approvals"),
                },
                {
                  label: "گواهی‌های نیازمند تایید",
                  value: pendingCert + " مورد",
                  hint: !isRouteLaunched(user.role, "certificate-approve")
                    ? "به‌زودی فعال می‌شود"
                    : pendingCert > 0
                      ? "برای تصمیم‌گیری وارد بخش تایید گواهی‌ها شوید."
                      : "همه گواهی‌های حوزه شما به‌روز هستند.",
                  icon: "workspace_premium",
                  tone: !isRouteLaunched(user.role, "certificate-approve")
                    ? "neutral"
                    : pendingCert > 0
                      ? "warning"
                      : "success",
                  launchDisabled: !isRouteLaunched(user.role, "certificate-approve"),
                },
              ].map(function (item, index) {
                return (
                  <div
                    key={index}
                    className={
                      "dashboard-info-item" + (item.launchDisabled ? " opacity-45" : "")
                    }
                  >
                    <div
                      className={
                        item.tone === "warning"
                          ? "dashboard-info-icon dashboard-info-icon-warning"
                          : "dashboard-info-icon dashboard-info-icon-success"
                      }
                    >
                      <span className="material-symbols-outlined text-[1.05rem] leading-none">
                        {item.icon}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="dashboard-info-label">
                        {dashboardFaText(item.label)}
                      </div>
                      <div className="dashboard-info-value">
                        {dashboardFaText(item.value)}
                      </div>
                      <div className="dashboard-info-hint">
                        {dashboardFaText(item.hint)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="xl:col-span-4 space-y-5">
          <Card
            title="نمای کلی حوزه"
            subtitle="مرور سریع پوشش و خروجی‌ها"
          >
            <DashboardInfoList items={overviewItems} />
          </Card>

          <Card
            title="نقاط نیازمند توجه"
            subtitle="اولویت‌هایی که بهتر است ابتدا بررسی شوند"
          >
            <DashboardInfoList items={inboxItems} />
          </Card>
        </div>
      </div>
    </div>
  );
}
