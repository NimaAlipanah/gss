// ===================== MANAGER DASHBOARD =====================

function ManagerDashboard({ user }) {
  const users = useStore((s) => s.users || []);
  const { locations, classes, reports, certificates } = useStore((s) => ({
    locations: s.locations || [],
    classes: s.classes || [],
    reports: s.reports || [],
    certificates: s.certificates || [],
  }));

  const scopedStudentIds = React.useMemo(
    function () {
      const managerSchool = String((user && user.school) || "").trim();
      return new Set(
        users
          .filter(function (u) {
            if (u.role !== ROLES.STUDENT) return false;
            return String(u.school || "").trim() === managerSchool;
          })
          .map(function (u) {
            return String(u.id);
          }),
      );
    },
    [users, user],
  );

  const scopedLocations = React.useMemo(
    function () {
      return locations.filter(function (l) {
        return scopedStudentIds.has(String(l.studentId));
      });
    },
    [locations, scopedStudentIds],
  );

  const scopedReports = React.useMemo(
    function () {
      return reports.filter(function (r) {
        return scopedStudentIds.has(String(r.studentId));
      });
    },
    [reports, scopedStudentIds],
  );

  const scopedClasses = React.useMemo(
    function () {
      const managerSchool = String((user && user.school) || "").trim();
      return classes.filter(function (cls) {
        const clsSchool = String((cls && cls.school) || "").trim();
        if (clsSchool && clsSchool === managerSchool) return true;
        return (
          Array.isArray(cls.studentIds) &&
          cls.studentIds.some(function (sid) {
            return scopedStudentIds.has(String(sid));
          })
        );
      });
    },
    [classes, scopedStudentIds, user],
  );

  const scopedCertificates = React.useMemo(
    function () {
      return certificates.filter(function (c) {
        return scopedStudentIds.has(String(c.studentId));
      });
    },
    [certificates, scopedStudentIds],
  );

  const pendingLocs = scopedLocations.filter(function (l) {
    return l.status === "submitted";
  }).length;
  const pendingReports = scopedReports.filter(function (r) {
    return r.status === "submitted";
  }).length;
  const approvedLocations = scopedLocations.filter(function (l) {
    return l.status === "approved";
  }).length;
  const latestLocations = scopedLocations.slice(0, 4);
  const pendingTasks = pendingLocs + pendingReports;
  const totalStudents = scopedStudentIds.size;

  const quickActions = decorateLaunchedQuickActions(user.role, [
    {
      route: "location-review",
      label: "بررسی محل کارورزی",
      description: "درخواست‌های ثبت‌شده را سریع مرور و تعیین تکلیف کنید.",
      icon: "fact_check",
      badge: pendingLocs,
      meta: pendingLocs > 0 ? "نیازمند رسیدگی" : "بدون صف",
      tone: pendingLocs > 0 ? "warning" : "primary",
      onClick: function () {
        Actions.navigate("location-review");
      },
    },
    {
      route: "students-directory",
      label: "لیست هنرجویان",
      description: "نمای کلی هنرجویان، پیشرفت و وضعیت جاری هر نفر.",
      icon: "school",
      meta: totalStudents + " هنرجو",
      tone: "primary",
      onClick: function () {
        Actions.navigate("students-directory");
      },
    },
    {
      route: "classes",
      label: "فهرست کلاس‌ها",
      description: "مشاهده کلاس‌ها و شروع کلاس‌بندی از همان صفحه.",
      icon: "groups",
      meta: scopedClasses.length + " کلاس",
      tone: "info",
      onClick: function () {
        Actions.navigate("classes");
      },
    },
    {
      route: "hr",
      label: "نیروی انسانی",
      description: "بررسی هنرآموزان، استادکاران و وضعیت تخصیص کلاس.",
      icon: "manage_accounts",
      meta: "پرسنل آموزشی",
      tone: "primary",
      onClick: function () {
        Actions.navigate("hr");
      },
    },
    {
      route: "reports-review",
      label: "گزارشات روزانه",
      description: "گزارش‌های ارسالی هنرجویان را بررسی و پیگیری کنید.",
      icon: "book_2",
      badge: pendingReports,
      meta: pendingReports > 0 ? "گزارش در صف" : "همه بررسی شده",
      tone: pendingReports > 0 ? "warning" : "success",
      onClick: function () {
        Actions.navigate("reports-review");
      },
    },
    {
      route: "timing-permission",
      label: "مجوز دوره کارآموزی",
      description: "مجوزهای زمان‌بندی و اجرای دوره را از همین‌جا پیگیری کنید.",
      icon: "schedule",
      meta: "ورود به فرایند",
      tone: "success",
      onClick: function () {
        Actions.navigate("timing-permission");
      },
    },
    {
      route: "timing-approvals",
      label: "گردش تایید مجوزها",
      description: "پیگیری وضعیت تایید مجوزهای دوره در سطوح مختلف.",
      icon: "fact_check",
      meta: "کارتابل تایید",
      tone: "primary",
      onClick: function () {
        Actions.navigate("timing-approvals");
      },
    },
  ]);

  const overviewItems = [
    {
      label: "هنرجویان تحت پوشش",
      value: totalStudents + " نفر",
      hint: "تمام هنرجویان همین مدرسه",
      icon: "groups",
      tone: "primary",
    },
    {
      label: "محل‌های تاییدشده",
      value: approvedLocations + " مورد",
      hint: "آماده شروع یا ادامه کارورزی",
      icon: "verified",
      tone: "success",
    },
    {
      label: "گواهی‌های صادرشده",
      value: scopedCertificates.length + " مورد",
      hint: "خروجی رسمی تکمیل فرایند",
      icon: "workspace_premium",
      tone: "info",
    },
  ];

  const focusItems = [
    {
      label: "صف رسیدگی مدرسه",
      value:
        pendingTasks > 0
          ? pendingTasks + " مورد نیازمند اقدام"
          : "هیچ مورد معوقی وجود ندارد",
      hint:
        pendingTasks > 0
          ? "اولویت با محل‌های کارورزی و گزارش‌های تازه ثبت‌شده است."
          : "می‌توانید روی بهینه‌سازی کلاس‌ها و پیگیری پیشرفت تمرکز کنید.",
      icon: pendingTasks > 0 ? "pending_actions" : "task_alt",
      tone: pendingTasks > 0 ? "warning" : "success",
    },
    {
      label: "پوشش اجرایی",
      value:
        scopedClasses.length > 0
          ? "کلاس‌ها فعال و قابل رهگیری هستند"
          : "هنوز کلاسی برای این مدرسه ثبت نشده",
      hint:
        scopedClasses.length > 0
          ? "ورود به کلاس‌بندی برای بازبینی ترکیب کلاس‌ها"
          : "ابتدا از بخش کلاس‌بندی ساختار اجرایی را ایجاد کنید.",
      icon: "view_kanban",
      tone: scopedClasses.length > 0 ? "primary" : "neutral",
    },
  ];

  return (
    <div className="dashboard-page space-y-5 fade-in">
      <div
        className="internship-school-profile-embed-root w-full"
        data-org-path={String((user && (user.path || user.orgPath || user._orgPath)) || "")}
        data-manager-name={String((user && user.name) || "")}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="درخواست‌های محل در انتظار"
          value={pendingLocs}
          icon="pending_actions"
          color="amber"
        />
        <StatCard
          label="کلاس‌های فعال"
          value={scopedClasses.length}
          icon="groups"
          color="blue"
        />
        <StatCard
          label="گزارش‌های تاییدنشده"
          value={pendingReports}
          icon="fact_check"
          color="purple"
        />
        <StatCard
          label="گواهی‌های صادرشده"
          value={scopedCertificates.length}
          icon="workspace_premium"
          color="green"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-5">
          <Card
            title="دسترسی سریع"
            subtitle="مسیرهای پرتکرار مدرسه با طراحی سبک‌تر و زنده‌تر"
          >
            <DashboardQuickActionGrid items={quickActions} />
          </Card>

          <Card
            title="آخرین درخواست‌های محل کارآموزی"
            subtitle={
              isRouteLaunched(user.role, "location-review")
                ? "چهار درخواست آخر همین مدرسه"
                : "این بخش به‌زودی فعال می‌شود"
            }
            actions={
              <Btn
                variant="ghost"
                size="sm"
                disabled={!isRouteLaunched(user.role, "location-review")}
                onClick={() => Actions.navigate("location-review")}
              >
                مشاهده همه
              </Btn>
            }
          >
            {!isRouteLaunched(user.role, "location-review") ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-soft)] px-4 py-8 text-center text-sm text-slate-400">
                این بخش در فاز بعدی لانچ فعال می‌شود.
              </div>
            ) : latestLocations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-soft)] px-4 py-8 text-center text-sm text-slate-500">
                هنوز محل کارورزی جدیدی برای این مدرسه ثبت نشده است.
              </div>
            ) : (
              <Table
                columns={[
                  { key: "studentName", label: "هنرجو" },
                  { key: "orgName", label: "محل" },
                  {
                    key: "orgType",
                    label: "نوع",
                    render: (v) => (v === "private" ? "خصوصی" : "دولتی"),
                  },
                  {
                    key: "status",
                    label: "وضعیت",
                    render: (v) => <StatusBadge status={v} />,
                  },
                ]}
                data={latestLocations}
              />
            )}
          </Card>
        </div>

        <div className="xl:col-span-4 space-y-5">
          <Card
            title="نمای کلی عملیات"
            subtitle="وضعیت جاری مدرسه در یک نگاه"
          >
            <DashboardInfoList items={overviewItems} />
          </Card>

          <Card
            title="کانون تمرکز"
            subtitle="اولویت‌های توصیه‌شده بر اساس داده‌های همین داشبورد"
          >
            <DashboardInfoList items={focusItems} />
          </Card>
        </div>
      </div>
    </div>
  );
}
