// ===================== COURSE APPROVAL PAGE =====================

function CourseApprovalPage({ user }) {
  const courses = useStore(function (s) {
    return s.courses || [];
  });
  const users = useStore(function (s) {
    return s.users || [];
  });

  const usersById = React.useMemo(
    function () {
      var map = {};
      users.forEach(function (u) {
        map[String(u.id)] = u;
      });
      return map;
    },
    [users],
  );

  const scopedCourses = React.useMemo(
    function () {
      if (!user || user.role === ROLES.HQ) return courses;
      return courses.filter(function (course) {
        var owner = usersById[String(course.createdBy || "")];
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
            String(course.province || "").trim() ===
            String(user.province || "").trim()
          );
        }
        return (
          String(course.province || "").trim() ===
            String(user.province || "").trim() &&
          String(course.region || "").trim() ===
            String(user.region || "").trim()
        );
      });
    },
    [courses, usersById, user],
  );

  return (
    <div className="space-y-6 fade-in">
      <LegacyModuleReadOnlyBanner route="course-approval" user={user} />
      <h1 className="text-2xl font-bold text-gray-900">
        تأیید دوره‌های کارآموزی
      </h1>
      <Card padding={false}>
        <Table
          columns={[
            { key: "id", label: "شناسه" },
            {
              key: "periodType",
              label: "شیوه اجرای دوره",
              render: function (v) {
                return v === "during_year" ? "ضمن سال" : "تابستان";
              },
            },
            {
              key: "locationScope",
              label: "محل",
              render: function (v) {
                return v === "inside_school" ? "داخل هنرستان" : "خارج هنرستان";
              },
            },
            { key: "startDate", label: "شروع" },
            { key: "endDate", label: "پایان" },
            {
              key: "totalHours",
              label: "ساعت",
              render: function (v) {
                return v + " ساعت";
              },
            },
            {
              key: "approvalStatus",
              label: "وضعیت",
              render: function (v) {
                return <StatusBadge status={v} />;
              },
            },
            {
              key: "id",
              label: "عملیات",
              render: function (id, row) {
                return row.approvalStatus !== "approved" && legacyCanRenderWriteActions("course-approval", user) ? (
                  <Btn
                    size="sm"
                    variant="success"
                    icon="check"
                    onClick={function () {
                      Actions.approveCourse(id);
                    }}
                  >
                    تأیید
                  </Btn>
                ) : (
                  <Badge variant="success">تأیید شده</Badge>
                );
              },
            },
          ]}
          data={scopedCourses}
          emptyMessage="دوره‌ای برای تأیید وجود ندارد"
        />
      </Card>
    </div>
  );
}
