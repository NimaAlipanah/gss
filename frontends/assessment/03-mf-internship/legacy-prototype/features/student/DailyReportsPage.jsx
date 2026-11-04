// ===================== DAILY REPORTS LIST (student) =====================

var DAILY_REPORTS_DISPLAY_MODES = [
  { key: 'default', label: 'پیش‌فرض', icon: 'view_agenda' },
  { key: 'table', label: 'جدولی', icon: 'table_rows' },
  { key: 'box', label: 'جعبه‌ای', icon: 'dashboard' },
];

function DailyReportsPage({ user }) {
  const display =
    typeof Formatters !== 'undefined' && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === '' ? '—' : String(v);
        };

  const [reports, setReports] = React.useState([]);
  const [reportAccess, setReportAccess] = React.useState({
    allowed: false,
    reason: '',
    window: null,
    membership: null,
  });
  const [loading, setLoading] = React.useState(true);
  const [displayMode, setDisplayMode] = React.useState('default');

  function reload() {
    setLoading(true);
    return Promise.all([
      Actions.getStudentReportAccessState(user.id),
      Actions.loadMyDailyReports(),
    ])
      .then(function (pair) {
        setReportAccess(pair[0] || { allowed: false, reason: '' });
        setReports(Array.isArray(pair[1]) ? pair[1] : []);
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'خطا در بارگذاری گزارشات', 'error');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(
    function () {
      reload();
    },
    [user && user.id],
  );

  function openCreate() {
    if (!reportAccess.allowed) {
      Actions.showToast(reportAccess.reason || 'امکان ثبت نیست', 'warning');
      return;
    }
    Actions.navigate('reports-create');
  }

  function openDetail(id) {
    Actions.navigate('reports-detail', { id: id });
  }

  var totalComments = reports.reduce(function (sum, r) {
    return sum + (Number(r.commentCount) || 0);
  }, 0);
  var classLabel =
    (reportAccess.membership && reportAccess.membership.className) ||
    (reports[0] && reports[0].className) ||
    '—';
  var lastDate = reports[0] ? display(reports[0].reportDate) : '—';

  function statusBadge(rep) {
    var isDraft = String(rep.status || '').toLowerCase() === 'draft';
    if (isDraft) {
      return (
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900 ring-1 ring-amber-100">
          پیش‌نویس
        </span>
      );
    }
    return (
      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-100">
        منتشرشده
      </span>
    );
  }

  function renderDefaultList() {
    return (
      <div className="space-y-3">
        {reports.map(function (rep) {
          return (
            <button
              key={rep.id}
              type="button"
              onClick={function () {
                openDetail(rep.id);
              }}
              className="card card-hover flex w-full items-stretch overflow-hidden text-right"
            >
              <div className="w-1.5 shrink-0 bg-[var(--primary)]/70" />
              <div className="flex flex-1 flex-wrap items-center justify-between gap-3 px-4 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-bold text-slate-900">
                      {display(rep.title)}
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                      {display(rep.reportDate)}
                    </span>
                    {statusBadge(rep)}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-500">
                    {Utils.truncate(rep.description || rep.body || '', 110)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    {rep.className ? (
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">groups</span>
                        {display(rep.className)}
                      </span>
                    ) : null}
                    {rep.createdAt ? (
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">schedule</span>
                        ثبت: {display(rep.createdAt)}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-[var(--primary)]">
                    <span className="material-symbols-outlined text-sm">chat_bubble</span>
                    {display(rep.commentCount || 0)}
                  </span>
                  <span className="material-symbols-outlined text-slate-400">chevron_left</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  function renderTable() {
    return (
      <Table
        data={reports}
        emptyMessage="گزارشی یافت نشد"
        columns={[
          {
            key: 'reportDate',
            label: 'تاریخ',
            render: function (v) {
              return display(v);
            },
          },
          {
            key: 'title',
            label: 'عنوان',
            render: function (v, row) {
              return React.createElement(
                'button',
                {
                  type: 'button',
                  className: 'font-semibold text-[var(--primary)] hover:opacity-80',
                  onClick: function () {
                    openDetail(row.id);
                  },
                },
                display(v),
              );
            },
          },
          {
            key: 'className',
            label: 'کلاس',
            render: function (v) {
              return display(v || '—');
            },
          },
          {
            key: 'description',
            label: 'شرح',
            render: function (v, row) {
              return React.createElement(
                'span',
                { className: 'text-xs text-slate-500' },
                Utils.truncate(v || row.body || '', 60),
              );
            },
          },
            {
              key: 'status',
              label: 'وضعیت',
              sortable: false,
              render: function (v) {
                return String(v || '').toLowerCase() === 'draft' ? 'پیش‌نویس' : 'منتشرشده';
              },
            },
          {
            key: 'commentCount',
            label: 'کامنت',
            render: function (v) {
              return display(v || 0);
            },
          },
          {
            key: 'id',
            label: 'عملیات',
            sortable: false,
            render: function (id) {
              return React.createElement(
                Btn,
                {
                  size: 'sm',
                  variant: 'ghost',
                  onClick: function () {
                    openDetail(id);
                  },
                },
                'مشاهده',
              );
            },
          },
        ]}
      />
    );
  }

  function renderBoxGrid() {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {reports.map(function (rep) {
          return (
            <button
              key={rep.id}
              type="button"
              onClick={function () {
                openDetail(rep.id);
              }}
              className="card card-hover p-5 text-right"
            >
              <div className="mb-2 flex items-start justify-between gap-2">
                <h3 className="line-clamp-2 text-sm font-semibold text-slate-900">
                  {display(rep.title)}
                </h3>
                <span className="shrink-0 rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
                  {display(rep.commentCount || 0)} کامنت
                </span>
              </div>
              <div className="mb-2 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                  {display(rep.reportDate)}
                </span>
                {statusBadge(rep)}
              </div>
              {rep.className ? (
                <p className="mb-2 truncate text-[11px] text-slate-500">
                  کلاس: {display(rep.className)}
                </p>
              ) : null}
              <p className="line-clamp-3 text-xs leading-6 text-slate-600">
                {Utils.truncate(rep.description || rep.body || '', 140)}
              </p>
            </button>
          );
        })}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="fade-in flex min-h-[40vh] items-center justify-center text-slate-500">
        در حال بارگذاری…
      </div>
    );
  }

  if (!reportAccess.allowed && reports.length === 0) {
    return (
      <div className="fade-in space-y-6">
        <div className="page-header">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">گزارش‌های روزانه من</h1>
            <p className="mt-1 text-sm text-gray-500">دفتر گزارشات روزانه کارورزی</p>
          </div>
        </div>
        <Card state="error" stateTitle="دفتر گزارشات در دسترس نیست" stateMessage={
          reportAccess.reason ||
          'تا تکمیل محل کارورزی و کلاس‌بندی، امکان ثبت گزارش وجود ندارد.'
        } />
      </div>
    );
  }

  return (
    <div className="fade-in space-y-6">
      <div className="overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 via-white to-white p-5 shadow-sm">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-teal-700">دفتر گزارشات</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">گزارش‌های روزانه من</h1>
            {reportAccess.window ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-3 py-1 text-xs text-teal-800 ring-1 ring-teal-100">
                <span className="material-symbols-outlined text-sm">calendar_month</span>
                بازه مجاز: {display(reportAccess.window.startDate)} تا{' '}
                {display(reportAccess.window.endDate)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">
            فعالیت هر روز را ثبت کنید. پس از ثبت، گزارش نهایی است و مربی/مدیر می‌توانند کامنت
            بگذارند.
          </p>
          <div className="page-header-actions mt-4">
            <Btn icon="add" disabled={!reportAccess.allowed} onClick={openCreate}>
              ثبت گزارش جدید
            </Btn>
          </div>
        </div>
        {!reportAccess.allowed ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {reportAccess.reason}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="تعداد گزارش" value={reports.length} icon="menu_book" color="teal" />
        <StatCard label="مجموع کامنت" value={totalComments} icon="chat" color="blue" />
        <StatCard label="کلاس" value={classLabel} icon="groups" color="purple" />
        <StatCard label="آخرین ثبت" value={lastDate} icon="event" color="amber" />
      </div>

      <Card
        title="فهرست گزارش‌ها"
        subtitle={
          reports.length
            ? 'نمایش ' + display(reports.length) + ' گزارش'
            : 'موردی برای نمایش یافت نشد'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {DAILY_REPORTS_DISPLAY_MODES.map(function (item) {
              var isActive = displayMode === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={function () {
                    setDisplayMode(item.key);
                  }}
                  className={
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ' +
                    (isActive
                      ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')
                  }
                >
                  <span className="material-symbols-outlined text-base leading-none">
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>
        }
      >
        {reports.length === 0 ? (
          <EmptyState
            icon="menu_book"
            title="هنوز گزارشی ثبت نکرده‌اید"
            description="اولین گزارش روزانه‌تان را از دکمه بالا ثبت کنید."
            action={
              <Btn icon="add" disabled={!reportAccess.allowed} onClick={openCreate}>
                ثبت گزارش جدید
              </Btn>
            }
          />
        ) : displayMode === 'table' ? (
          renderTable()
        ) : displayMode === 'box' ? (
          renderBoxGrid()
        ) : (
          renderDefaultList()
        )}
      </Card>
    </div>
  );
}
