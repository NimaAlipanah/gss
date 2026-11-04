// ===================== EXPERT REPORTS PAGE =====================

function ExpertReportsPage() {
  const [summary, setSummary] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(function () {
    setLoading(true);
    Actions.loadDailyReportsAnalytics()
      .then(function (data) {
        setSummary(data);
        setError('');
      })
      .catch(function (err) {
        setError((err && err.message) || 'خطا در بارگذاری آمار گزارشات');
      })
      .finally(function () {
        setLoading(false);
      });
  }, []);

  var recent = (summary && summary.recentReports) || [];

  return (
    <div className="fade-in space-y-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-l from-slate-50 to-white p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">گزارشات روزانه</h1>
        <p className="mt-1 text-sm text-slate-500">نمای آماری قلمرو شما از دفتر گزارشات هنرجویان</p>
      </div>
      {loading ? <p className="text-sm text-slate-500">در حال بارگذاری…</p> : null}
      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="کل گزارشات"
          value={(summary && summary.totalReports) || 0}
          icon="book"
          color="purple"
        />
        <StatCard
          label="هنرجویان دارای گزارش"
          value={(summary && summary.distinctStudents) || 0}
          icon="school"
          color="blue"
        />
        <StatCard
          label="مدارس"
          value={(summary && summary.distinctSchools) || 0}
          icon="apartment"
          color="green"
        />
        <StatCard
          label="کامنت‌ها"
          value={(summary && summary.commentsCount) || 0}
          icon="chat"
          color="teal"
        />
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-800">آخرین گزارش‌ها</h2>
        </div>
        <Table
          columns={[
            { key: 'studentName', label: 'هنرجو' },
            { key: 'reportDate', label: 'تاریخ' },
            { key: 'title', label: 'عنوان' },
            { key: 'schoolOrgPath', label: 'مسیر مدرسه' },
          ]}
          data={recent}
          emptyMessage={loading ? '…' : 'گزارشی ثبت نشده است'}
        />
      </div>
    </div>
  );
}
