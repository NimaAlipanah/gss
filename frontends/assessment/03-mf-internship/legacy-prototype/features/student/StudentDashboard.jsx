// ===================== STUDENT DASHBOARD =====================

function StudentDashboard({ user }) {
  const display =
    typeof Formatters !== "undefined" && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === "" ? "—" : String(v);
        };

  const users = useStore(function (s) {
    return s.users || [];
  });
  const currentUser = useStore(function (s) {
    return s.currentUser;
  });
  const profileUser = React.useMemo(
    function () {
      return (
        users.find(function (item) {
          return String(item.id) === String(user.id);
        }) ||
        currentUser ||
        user
      );
    },
    [users, currentUser, user],
  );

  const {
    locations,
    reports,
    surveys,
    certificates,
    notifications,
  } = useStore((s) => ({
    locations: s.locations || [],
    reports: s.reports || [],
    surveys: s.surveys || [],
    certificates: s.certificates || [],
    notifications: s.notifications || [],
  }));

  const myNotifs = notifications.filter(
    (n) => n.recipientId === user.id && !n.isRead,
  );
  const myLoc = locations.find((l) => l.studentId === user.id);
  const myReports = reports.filter((r) => r.studentId === user.id);
  const myCert = certificates.find((c) => c.studentId === user.id);
  const mySurvey = surveys.find((s) => s.studentId === user.id);
  const mySurveyId = mySurvey && mySurvey.id ? String(mySurvey.id) : '';

  const [surveyDone, setSurveyDone] = React.useState(Boolean(mySurveyId));
  const [submittedExperienceCount, setSubmittedExperienceCount] = React.useState(0);

  // Sync from store without refetching (primitive id — avoid object-ref loops).
  React.useEffect(() => {
    if (mySurveyId) setSurveyDone(true);
  }, [mySurveyId]);

  // Fetch once per student; do not depend on mySurvey object (Store.update creates new refs).
  React.useEffect(() => {
    let cancelled = false;
    if (typeof Actions.loadMyCourseSurvey === 'function') {
      Actions.loadMyCourseSurvey()
        .then(function (row) {
          if (cancelled) return;
          setSurveyDone(Boolean(row && row.id));
        })
        .catch(function () {
          if (!cancelled) setSurveyDone(Boolean(mySurveyId));
        });
    }
    if (window.WorkplacesApi && typeof window.WorkplacesApi.listMine === 'function') {
      window.WorkplacesApi.listMine()
        .then(function (data) {
          if (cancelled) return;
          var rows = (data && data.items) || [];
          setSubmittedExperienceCount(
            rows.filter(function (item) {
              var s = item && item.status ? String(item.status).toLowerCase() : '';
              return s && s !== 'draft' && s !== 'withdrawn';
            }).length,
          );
        })
        .catch(function () {
          if (!cancelled) setSubmittedExperienceCount(0);
        });
    }
    return function () {
      cancelled = true;
    };
  }, [user.id]);

  const steps = [
    {
      label: "ثبت محل کارآموزی",
      done: myLoc?.status === "submitted" || myLoc?.status === "approved",
      route: "location",
      icon: "location_on",
    },
    {
      label: "تایید محل توسط مدیر",
      done: myLoc?.status === "approved",
      icon: "check_circle",
    },
    {
      label: "ثبت گزارشات روزانه",
      done: myReports.length > 0,
      route: "reports",
      icon: "book",
    },
    {
      label: "ثبت تجربه",
      done: submittedExperienceCount > 0,
      route: "experiences",
      icon: "auto_stories",
    },
    {
      label: "تکمیل نظرسنجی",
      done: surveyDone,
      route: "survey",
      icon: "poll",
    },
    {
      label: "دریافت گواهی",
      done: !!myCert?.stage2Approved,
      route: "certificate",
      icon: "workspace_premium",
    },
  ];
  const progress = steps.filter((s) => s.done).length;
  const progressPercent = Math.round((progress / steps.length) * 100);
  const majorLabel = profileUser.major || "—";
  const gradeLabel =
    profileUser.grade != null && profileUser.grade !== ""
      ? display(profileUser.grade)
      : "—";
  const nationalIdLabel = display(
    profileUser.natCode || profileUser.nationalId || "",
  );
  const courseHoursLabel =
    profileUser.courseHours != null && profileUser.courseHours !== ""
      ? display(profileUser.courseHours)
      : "—";

  const quickActions = decorateLaunchedQuickActions(user.role, [
    {
      route: "location",
      label: "محل کارآموزی",
      description: "ثبت یا بازبینی وضعیت محل انتخاب‌شده.",
      icon: "location_on",
      meta: myLoc ? STATUS_LABELS[myLoc.status] || myLoc.status : "هنوز ثبت نشده",
      tone: myLoc?.status === "approved" ? "success" : "primary",
      onClick: function () {
        Actions.navigate("location");
      },
    },
    {
      route: "reports",
      label: "دفتر گزارشات",
      description: "ثبت و پیگیری گزارش‌های روزانه‌ی دوره.",
      icon: "book_2",
      meta: myReports.length + " گزارش",
      tone: "primary",
      onClick: function () {
        Actions.navigate("reports");
      },
    },
    {
      route: "centers",
      label: "بانک مراکز",
      description: "مشاهده مراکز کارورزی و جزئیات آن‌ها.",
      icon: "business",
      meta: "فهرست مراکز",
      tone: "info",
      onClick: function () {
        Actions.navigate("centers");
      },
    },
    {
      route: "experiences",
      label: "ثبت تجربه",
      description: "تجربهٔ خود از دوره یا مرکز کارورزی را ثبت کنید.",
      icon: "auto_stories",
      meta:
        submittedExperienceCount > 0
          ? submittedExperienceCount + " تجربه ثبت‌شده"
          : "مرتبط با محل کارورزی",
      tone: "primary",
      onClick: function () {
        Actions.navigate("experiences");
      },
    },
    {
      route: "survey",
      label: "نظرسنجی",
      description: "ارزیابی کیفیت اجرای دوره و محل کارآموزی.",
      icon: "poll",
      meta: surveyDone ? "تکمیل شده" : "در انتظار تکمیل",
      tone: surveyDone ? "success" : "warning",
      onClick: function () {
        Actions.navigate("survey");
      },
    },
  ]);

  const processItems = steps.map(function (step) {
    var routeDisabled = !!(step.route && !isRouteLaunched(user.role, step.route));
    return {
      label: step.label,
      value: step.done
        ? "تکمیل شده"
        : routeDisabled
          ? "به‌زودی فعال می‌شود"
          : step.route
            ? "برای ادامه روی این مرحله کلیک کنید"
            : "در انتظار مرحله قبل",
      hint: routeDisabled
        ? "این مرحله در فاز بعدی لانچ باز می‌شود"
        : step.route
          ? "مسیر مستقیم از داشبورد"
          : "به‌صورت خودکار تکمیل می‌شود",
      icon: step.done ? "task_alt" : step.icon,
      tone: step.done ? "success" : routeDisabled ? "neutral" : step.route ? "primary" : "neutral",
      route: routeDisabled ? null : step.route,
      launchDisabled: routeDisabled,
    };
  });

  return (
    <div className="dashboard-page space-y-5 fade-in">
      <DashboardHero
        eyebrow="داشبورد هنرجو"
        title={`خوش آمدید ${profileUser.name || user.name}`}
        subtitle={`${
          typeof Formatters !== "undefined" && Formatters.formatSchoolNameWithLocalId
            ? Formatters.formatSchoolNameWithLocalId(
                profileUser.school || user.school,
                profileUser.schoolLocalId || user.schoolLocalId,
              ) || "—"
            : profileUser.school || user.school || "—"
        } | رشته: ${majorLabel} | پایه ${gradeLabel}`}
        chips={[
          nationalIdLabel && nationalIdLabel !== "—"
            ? `کد ملی ${nationalIdLabel}`
            : null,
          `${courseHoursLabel} ساعت دوره`,
          `${display(progressPercent)}٪ پیشرفت کل`,
        ].filter(Boolean)}
        accent={{
          label: "میزان پیشرفت",
          value: `${display(progress)}/${display(steps.length)}`,
          hint: `${display(progressPercent)}٪ از فرایند تکمیل شده است`,
          icon: "track_changes",
        }}
      >
        <div className="max-w-xl">
          <div className="mt-1 rounded-full bg-slate-900/90 p-[3px]">
            <ProgressBar value={progress} max={steps.length} color="blue" />
          </div>
        </div>
      </DashboardHero>

      {(profileUser.internshipGuestActive || profileUser.internshipHostSchool) &&
      (profileUser.internshipGuestOriginSchool || profileUser.internshipHostSchool) ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 leading-7">
          شما برای کارورزی مهمان هنرستان «{profileUser.internshipHostSchool || "میزبان"}» هستید.
          هنرستان مبدأ شما «{profileUser.internshipGuestOriginSchool || profileUser.school || "—"}» است.
          کارهای کارورزی با مدیر هنرستان میزبان انجام می‌شود.
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="گزارشات ثبت‌شده"
          value={myReports.length}
          icon="book"
          color="blue"
        />
        <StatCard
          label="گزارشات تاییدشده"
          value={myReports.filter((r) => r.status === "approved").length}
          icon="check_circle"
          color="green"
        />
        <StatCard
          label="وضعیت محل"
          value={myLoc ? STATUS_LABELS[myLoc.status] || myLoc.status : "ثبت نشده"}
          icon="location_on"
          color={myLoc?.status === "approved" ? "green" : "purple"}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          <Card
            title="دسترسی سریع"
            subtitle="مسیرهای اصلی که بیشتر از همه به آن‌ها برمی‌گردید"
          >
            <DashboardQuickActionGrid items={quickActions} />
          </Card>

          <Card
            title="مراحل فرایند کارآموزی"
            subtitle="همه گام‌های لازم برای تکمیل دوره در یک نگاه"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {processItems.map(function (item, index) {
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={item.route ? function () {
                      Actions.navigate(item.route);
                    } : undefined}
                    disabled={!item.route || !!item.launchDisabled}
                    className={`focus-ring dashboard-quick-card text-right ${item.route && !item.launchDisabled ? "" : "cursor-default"} ${item.launchDisabled ? "opacity-45" : ""}`}
                    style={{ "--delay": String(index * 35) + "ms" }}
                  >
                    <div className="dashboard-quick-card-top">
                      <div
                        className={
                          item.tone === "success"
                            ? "dashboard-quick-card-icon dashboard-quick-card-icon-success"
                            : item.tone === "primary"
                              ? "dashboard-quick-card-icon dashboard-quick-card-icon-primary"
                              : "dashboard-quick-card-icon dashboard-info-icon-neutral"
                        }
                      >
                        <span className="material-symbols-outlined text-[1.2rem] leading-none">
                          {item.icon}
                        </span>
                      </div>
                    </div>
                    <div className="dashboard-quick-card-title">
                      {dashboardFaText(item.label)}
                    </div>
                    <div className="dashboard-quick-card-description">
                      {dashboardFaText(item.value)}
                    </div>
                    <div className="dashboard-quick-card-footer">
                      <span className="text-[11px] text-slate-500">
                        {dashboardFaText(item.hint)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="xl:col-span-5 space-y-5">
          {myNotifs.length > 0 && (
            <Card
              title="اعلان‌های جدید"
              subtitle="مواردی که نیاز است سریع‌تر ببینید"
            >
              <DashboardInfoList
                items={myNotifs.slice(0, 3).map(function (n) {
                  return {
                    label: "اعلان جدید",
                    value: n.message,
                    hint: "از مرکز اطلاع‌رسانی",
                    icon: "notifications",
                    tone: "primary",
                  };
                })}
              />
            </Card>
          )}

          <Card
            title="وضعیت پیشرفت"
            subtitle="برداشت سریع از جایگاه فعلی شما در مسیر دوره"
          >
            <DashboardInfoList
              items={[
                {
                  label: "پیشرفت کل",
                  value: `${progressPercent}٪`,
                  hint: `${progress} مرحله از ${steps.length} مرحله`,
                  icon: "insights",
                  tone: "primary",
                },
                {
                  label: "گواهی پایان دوره",
                  value: myCert?.stage2Approved ? "آماده دریافت" : "هنوز نهایی نشده",
                  hint: myCert ? "پس از تکمیل تاییدها فعال می‌شود" : "بعد از فرایند ارزیابی صادر می‌شود",
                  icon: "workspace_premium",
                  tone: myCert?.stage2Approved ? "success" : "warning",
                },
                {
                  label: "نظرسنجی",
                  value: surveyDone ? "تکمیل شده" : "در انتظار تکمیل",
                  hint: surveyDone ? "بازخورد شما ثبت شده است" : "برای جمع‌بندی تجربه دوره لازم است",
                  icon: "rate_review",
                  tone: surveyDone ? "success" : "warning",
                },
              ]}
            />
          </Card>
        </div>
      </div>

      {myReports.length > 0 && (
        <Card
          title="آخرین گزارشات روزانه"
          subtitle="مرور سریع آخرین ثبت‌های شما"
          actions={
            <Btn
              variant="ghost"
              size="sm"
              icon="open_in_new"
              onClick={() => Actions.navigate("reports")}
            >
              مشاهده همه
            </Btn>
          }
        >
          <Table
            columns={[
              { key: "reportDate", label: "تاریخ" },
              { key: "title", label: "عنوان" },
              {
                key: "status",
                label: "وضعیت",
                render: (v) => <StatusBadge status={v} />,
              },
            ]}
            data={myReports.slice(0, 3)}
          />
        </Card>
      )}
    </div>
  );
}
