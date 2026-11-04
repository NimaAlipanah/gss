// ===================== SUPERVISOR DASHBOARD =====================

function SupervisorDashboard({ user }) {
  const { classes, reports, locations } = useStore(function (s) {
    return {
      classes: s.classes || [],
      reports: s.reports || [],
      locations: s.locations || [],
    };
  });

  var _guestPlace = React.useState(null);
  var guestPlace = _guestPlace[0];
  var setGuestPlace = _guestPlace[1];

  React.useEffect(function () {
    if (typeof GuestTeacherApi === 'undefined' || !GuestTeacherApi.fetchMine) return;
    var cancelled = false;
    GuestTeacherApi.fetchMine()
      .then(function (data) {
        if (!cancelled) setGuestPlace(data && data.internshipGuestActive ? data : null);
      })
      .catch(function () {
        if (!cancelled) setGuestPlace(null);
      });
    return function () { cancelled = true; };
  }, [user && user.id]);

  var myClasses = classes.filter(function (c) {
    return c.supervisorId === user.id;
  });
  var myStudentIds = myClasses.flatMap(function (c) {
    return c.studentIds || [];
  });
  var pendingReports = reports.filter(function (r) {
    return myStudentIds.includes(r.studentId) && r.status === "submitted";
  });
  var pendingVerifications = locations.filter(function (l) {
    return (
      myStudentIds.includes(l.studentId) &&
      l.status === "approved" &&
      !l.verifiedBy
    );
  });
  var approvedLocations = locations.filter(function (l) {
    return myStudentIds.includes(l.studentId) && l.status === "approved";
  }).length;

  var quickActions = decorateLaunchedQuickActions(user.role, [
    {
      route: "reports-review",
      label: "بررسی گزارشات",
      description: "گزارش‌های روزانه هنرجویان تحت پوشش را مرور و تایید کنید.",
      icon: "fact_check",
      badge: pendingReports.length,
      meta:
        pendingReports.length > 0
          ? pendingReports.length + " گزارش در صف"
          : "صف گزارش خالی است",
      tone: pendingReports.length > 0 ? "warning" : "primary",
      onClick: function () {
        Actions.navigate("reports-review");
      },
    },
    {
      route: "location-verify",
      label: "تایید محل کارآموزی",
      description: "بازدیدهای میدانی و تاییدهای باقی‌مانده را از همین‌جا پیگیری کنید.",
      icon: "location_on",
      badge: pendingVerifications.length,
      meta:
        pendingVerifications.length > 0
          ? pendingVerifications.length + " مورد باقی‌مانده"
          : "همه محل‌ها تعیین تکلیف شده‌اند",
      tone: pendingVerifications.length > 0 ? "warning" : "success",
      onClick: function () {
        Actions.navigate("location-verify");
      },
    },
    {
      route: "grade-entry",
      label: "ثبت نمرات",
      description: "ارزیابی عملکرد هنرجویان و ثبت امتیازهای نهایی دوره.",
      icon: "grade",
      meta: "ورود به ارزیابی",
      tone: "primary",
      onClick: function () {
        Actions.navigate("grade-entry");
      },
    },
  ]);

  var supervisionItems = [
    {
      label: "تعداد هنرجویان تحت نظارت",
      value: myStudentIds.length + " نفر",
      hint: "مجموع هنرجویان کلاس‌های تخصیص‌یافته",
      icon: "school",
      tone: "primary",
    },
    {
      label: "محل‌های تاییدشده",
      value: approvedLocations + " مورد",
      hint: "آماده بازدید یا پایش میدانی",
      icon: "verified",
      tone: "success",
    },
    {
      label: "ریتم کاری امروز",
      value:
        pendingReports.length + pendingVerifications.length > 0
          ? "چند اقدام معوق وجود دارد"
          : "همه موارد فعلا به‌روز هستند",
      hint:
        pendingReports.length + pendingVerifications.length > 0
          ? "بهتر است ابتدا گزارش‌های تازه و سپس تایید محل‌ها را بررسی کنید."
          : "می‌توانید روی پایش کیفیت اجرا و ثبت نمرات تمرکز کنید.",
      icon: "monitoring",
      tone:
        pendingReports.length + pendingVerifications.length > 0
          ? "warning"
          : "success",
    },
  ];

  return (
    <div className="dashboard-page space-y-5 fade-in">
      <DashboardHero
        eyebrow="داشبورد مربی ناظر"
        title={`پنل مربی ناظر | ${user.name}`}
        subtitle={
          typeof Formatters !== "undefined" && Formatters.formatSchoolNameWithLocalId
            ? Formatters.formatSchoolNameWithLocalId(user.school, user.schoolLocalId) || user.school
            : user.school
        }
        chips={[
          `${myClasses.length} کلاس تحت پوشش`,
          `${myStudentIds.length} هنرجو`,
          pendingVerifications.length > 0
            ? `${pendingVerifications.length} تایید محل باقی‌مانده`
            : "همه تاییدهای محل به‌روز هستند",
        ]}
        accent={{
          label: "اولویت امروز",
          value: pendingReports.length + pendingVerifications.length,
          hint: "جمع گزارش‌های ارسالی و تاییدهای میدانی باقی‌مانده",
          icon: "supervisor_account",
        }}
      />

      {guestPlace ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 leading-7">
          شما برای کارورزی مهمان هنرستان «{guestPlace.internshipHostSchool || 'میزبان'}» هستید.
          هنرستان مبدأ شما «{guestPlace.internshipGuestOriginSchool || user.school || '—'}» است.
          کلاس و کارهای کارورزی با مدیر هنرستان میزبان انجام می‌شود.
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="کلاس‌های من"
          value={myClasses.length}
          icon="groups"
          color="teal"
        />
        <StatCard
          label="هنرجویان"
          value={myStudentIds.length}
          icon="school"
          color="blue"
        />
        <StatCard
          label="گزارش در انتظار"
          value={pendingReports.length}
          icon="pending_actions"
          color="amber"
        />
        <StatCard
          label="تایید محل باقی‌مانده"
          value={pendingVerifications.length}
          icon="location_on"
          color="purple"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          <Card
            title="دسترسی سریع"
            subtitle="کارهای پرکاربرد مربی ناظر با تمرکز بر پایش روزانه"
          >
            <DashboardQuickActionGrid items={quickActions} />
          </Card>

          {myClasses.length === 0 ? (
            <Card
              title="کلاس‌های تحت نظارت"
              subtitle="پس از تخصیص کلاس، اطلاعات این بخش فعال می‌شود"
              state="empty"
              stateTitle="کلاسی تخصیص نیافته"
              stateMessage="مدیر هنرستان باید شما را به‌عنوان مربی ناظر به کلاس‌ها اختصاص دهد."
            />
          ) : (
            <Card
              title="کلاس‌های تحت نظارت"
              subtitle="ترکیب کلاس‌ها و تعداد هنرجویان هر کلاس"
              padding={false}
            >
              <Table
                columns={[
                  { key: "name", label: "نام کلاس" },
                  { key: "major", label: "رشته" },
                  {
                    key: "grade",
                    label: "پایه",
                    render: function (v) {
                      return dashboardFaText("پایه " + v);
                    },
                  },
                  {
                    key: "studentIds",
                    label: "تعداد هنرجو",
                    render: function (v) {
                      return (
                        <Badge variant="primary">
                          {dashboardFaText(v.length + " نفر")}
                        </Badge>
                      );
                    },
                  },
                ]}
                data={myClasses}
              />
            </Card>
          )}
        </div>

        <div className="xl:col-span-5 space-y-5">
          <Card
            title="وضعیت نظارت"
            subtitle="شاخص‌های مهم برای مدیریت میدانی و آموزشی"
          >
            <DashboardInfoList items={supervisionItems} />
          </Card>

          <Card
            title="مسیر پیشنهادی اقدام"
            subtitle="چینش پیشنهادی برای رسیدگی سریع‌تر"
          >
            <DashboardInfoList
              items={[
                {
                  label: "گام اول",
                  value:
                    pendingReports.length > 0
                      ? "گزارش‌های در انتظار را تایید کنید"
                      : "گزارش معوقی وجود ندارد",
                  hint: "بخش بررسی گزارشات",
                  icon: "assignment_turned_in",
                  tone: pendingReports.length > 0 ? "warning" : "success",
                },
                {
                  label: "گام دوم",
                  value:
                    pendingVerifications.length > 0
                      ? "تاییدهای محل کارآموزی را تکمیل کنید"
                      : "همه تاییدهای محل انجام شده است",
                  hint: "بخش تایید محل کارآموزی",
                  icon: "pin_drop",
                  tone:
                    pendingVerifications.length > 0 ? "warning" : "success",
                },
                {
                  label: "گام سوم",
                  value: "در پایان، ثبت نمرات را نهایی کنید",
                  hint: "برای تکمیل چرخه ارزیابی",
                  icon: "grade",
                  tone: "primary",
                },
              ]}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
