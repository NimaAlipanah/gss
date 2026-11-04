// ===================== SUPERVISOR / WORKSHOP REPORTS — student-first =====================

function SupervisorReportsPage() {
  var currentUser = useStore(function (s) {
    return s.currentUser;
  });
  var hashQuery = typeof getHashQueryParams === 'function' ? getHashQueryParams() : {};
  var initialStudentId = String(hashQuery.studentId || '').trim();

  var [reports, setReports] = React.useState([]);
  var [loading, setLoading] = React.useState(true);
  var [selectedStudentId, setSelectedStudentId] = React.useState(initialStudentId);
  var [studentQuery, setStudentQuery] = React.useState('');

  function reload() {
    setLoading(true);
    return Actions.loadScopedDailyReports()
      .then(function (rows) {
        setReports(Array.isArray(rows) ? rows : []);
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'خطا در بارگذاری گزارشات', 'error');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(function () {
    reload();
  }, []);

  React.useEffect(
    function () {
      if (initialStudentId) setSelectedStudentId(initialStudentId);
    },
    [initialStudentId],
  );

  var students = React.useMemo(
    function () {
      var map = {};
      reports.forEach(function (r) {
        var sid = String(r.studentId || '');
        if (!sid) return;
        if (!map[sid]) {
          map[sid] = {
            id: sid,
            name: r.studentName || 'هنرجو',
            count: 0,
            lastDate: r.reportDate || '',
            commentCount: 0,
            className: r.className || '',
          };
        }
        map[sid].count += 1;
        map[sid].commentCount += Number(r.commentCount || 0) || 0;
        if (r.className) map[sid].className = r.className;
        if (String(r.reportDate || '') > String(map[sid].lastDate || '')) {
          map[sid].lastDate = r.reportDate;
        }
      });
      return Object.keys(map)
        .map(function (k) {
          return map[k];
        })
        .sort(function (a, b) {
          return String(a.name).localeCompare(String(b.name), 'fa');
        });
    },
    [reports],
  );

  var filteredStudents = React.useMemo(
    function () {
      var q = String(studentQuery || '').trim();
      if (!q) return students;
      return students.filter(function (s) {
        return (
          String(s.name || '').indexOf(q) >= 0 ||
          String(s.className || '').indexOf(q) >= 0
        );
      });
    },
    [students, studentQuery],
  );

  var selectedStudent = students.find(function (s) {
    return String(s.id) === String(selectedStudentId);
  });

  var studentReports = React.useMemo(
    function () {
      if (!selectedStudentId) return [];
      return reports
        .filter(function (r) {
          return String(r.studentId) === String(selectedStudentId);
        })
        .slice()
        .sort(function (a, b) {
          return String(b.reportDate || '').localeCompare(String(a.reportDate || ''));
        });
    },
    [reports, selectedStudentId],
  );

  var totalComments = reports.reduce(function (sum, r) {
    return sum + (Number(r.commentCount) || 0);
  }, 0);

  return (
    <div className="fade-in space-y-6">
      <LegacyModuleReadOnlyBanner route="reports-review" user={currentUser} />

      <div className="overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 via-white to-white p-5 shadow-sm">
        <p className="text-xs font-semibold tracking-wide text-teal-700">دفتر گزارشات</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">گزارشات روزانه کلاس</h1>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          هنرجو را انتخاب کنید تا گزارش‌های همان نفر را ببینید و کامنت بگذارید.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="هنرجویان" value={students.length} icon="group" color="teal" />
        <StatCard label="گزارش‌ها" value={reports.length} icon="menu_book" color="blue" />
        <StatCard label="کامنت‌ها" value={totalComments} icon="chat" color="amber" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Card title="هنرجویان کلاس" subtitle="جستجو و انتخاب هنرجو" padding={false}>
            <div className="border-b border-[var(--border)] px-4 py-3">
              <input
                type="search"
                value={studentQuery}
                onChange={function (e) {
                  setStudentQuery(e.target.value);
                }}
                placeholder="جستجوی نام یا کلاس…"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div className="max-h-[28rem] overflow-y-auto">
              {loading ? (
                <p className="p-4 text-sm text-slate-500">در حال بارگذاری…</p>
              ) : filteredStudents.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">هنرجویی یافت نشد.</p>
              ) : (
                filteredStudents.map(function (s) {
                  var active = String(s.id) === String(selectedStudentId);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={function () {
                        setSelectedStudentId(s.id);
                        if (typeof window !== 'undefined') {
                          window.location.hash =
                            '#/reports-review?studentId=' + encodeURIComponent(s.id);
                        }
                      }}
                      className={
                        'flex w-full items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 text-right transition ' +
                        (active ? 'bg-[var(--primary-soft)]' : 'hover:bg-slate-50')
                      }
                    >
                      <div className="min-w-0">
                        <p
                          className={
                            'truncate text-sm font-bold ' +
                            (active ? 'text-[var(--primary)]' : 'text-slate-900')
                          }
                        >
                          {s.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {s.className ? s.className + ' — ' : ''}
                          آخرین: {s.lastDate || '—'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {s.commentCount || 0} کامنت روی گزارش‌ها
                        </p>
                      </div>
                      <span
                        className={
                          'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ' +
                          (active
                            ? 'bg-[var(--primary)] text-white'
                            : 'bg-slate-100 text-slate-700')
                        }
                      >
                        {s.count}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-8">
          {!selectedStudentId ? (
            <Card
              state="empty"
              stateTitle="هنرجو را انتخاب کنید"
              stateMessage="فهرست سمت راست فقط نام هنرجویان دارای گزارش را نشان می‌دهد."
            />
          ) : (
            <Card
              title={(selectedStudent && selectedStudent.name) || 'هنرجو'}
              subtitle={
                studentReports.length +
                ' گزارش' +
                (selectedStudent && selectedStudent.className
                  ? ' — ' + selectedStudent.className
                  : '') +
                ' — ' +
                ((selectedStudent && selectedStudent.commentCount) || 0) +
                ' کامنت'
              }
            >
              {studentReports.length === 0 ? (
                <EmptyState
                  icon="menu_book"
                  title="گزارشی برای این هنرجو نیست"
                  description="هنوز گزارشی از این هنرجو ثبت نشده است."
                />
              ) : (
                <div className="space-y-3">
                  {studentReports.map(function (rep) {
                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={function () {
                          Actions.navigate('reports-detail', { id: rep.id });
                        }}
                        className="card card-hover flex w-full overflow-hidden text-right"
                      >
                        <div className="w-1.5 shrink-0 bg-[var(--primary)]/70" />
                        <div className="flex flex-1 flex-wrap items-center justify-between gap-3 px-4 py-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-bold text-slate-900">{rep.title || '—'}</h3>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                {rep.reportDate || '—'}
                              </span>
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-800">
                                منتشرشده
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                              {Utils.truncate(rep.description || rep.body || '', 100)}
                            </p>
                            {rep.className ? (
                              <p className="mt-1.5 text-[11px] text-slate-400">
                                کلاس: {rep.className}
                              </p>
                            ) : null}
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-xs text-[var(--primary)]">
                            <span className="material-symbols-outlined text-sm">chat_bubble</span>
                            {rep.commentCount || 0}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
