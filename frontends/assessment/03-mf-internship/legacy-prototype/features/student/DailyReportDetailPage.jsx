// ===================== DAILY REPORT DETAIL PAGE =====================

function DailyReportDetailPage({ user }) {
  const display =
    typeof Formatters !== 'undefined' && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === '' ? '—' : String(v);
        };

  var hashQuery = typeof getHashQueryParams === 'function' ? getHashQueryParams() : {};
  var reportId = String(hashQuery.id || '').trim();
  var isStudent = user && user.role === ROLES.STUDENT;
  var isExpertRole =
    user &&
    [ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].indexOf(user.role) >= 0;
  var backRoute = isStudent ? 'reports' : isExpertRole ? 'reports-list' : 'reports-review';
  var commentAccessRoute = isExpertRole ? 'reports-list' : 'reports-review';
  var canComment =
    !isStudent &&
    typeof legacyCanRenderWriteActions === 'function' &&
    legacyCanRenderWriteActions(commentAccessRoute, user);

  const [detail, setDetail] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [commentText, setCommentText] = React.useState('');
  const [savingComment, setSavingComment] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [editForm, setEditForm] = React.useState({
    title: '',
    description: '',
    reportDate: '',
  });
  const [editErrors, setEditErrors] = React.useState({});
  const [dateWindow, setDateWindow] = React.useState(null);

  function toEnDate(value) {
    if (typeof Formatters !== 'undefined' && Formatters.toEnglishDigits) {
      return String(Formatters.toEnglishDigits(value || ''))
        .replace(/-/g, '/')
        .trim();
    }
    return String(value || '')
      .replace(/[۰-۹]/g, function (ch) {
        return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch));
      })
      .replace(/-/g, '/')
      .trim();
  }

  function todayEn() {
    return toEnDate(Utils.today());
  }

  function selectableEnd(windowInfo) {
    if (!windowInfo) return todayEn();
    if (windowInfo.selectableEndDate) return toEnDate(windowInfo.selectableEndDate);
    var end = toEnDate(windowInfo.endDate);
    var today = todayEn();
    if (!end) return today;
    if (!today) return end;
    return end <= today ? end : today;
  }

  function clampDateToWindow(dateStr, windowInfo) {
    if (!windowInfo || !windowInfo.startDate) {
      var d0 = toEnDate(dateStr) || todayEn();
      var t0 = todayEn();
      return t0 && d0 > t0 ? t0 : d0;
    }
    var start = toEnDate(windowInfo.startDate);
    var end = selectableEnd(windowInfo);
    var d = toEnDate(dateStr);
    if (!d) return start || todayEn();
    if (start && d < start) return start;
    if (end && d > end) return end;
    return d;
  }

  function authorRoleFa(role) {
    if (role === 'school_manager') return 'مدیر هنرستان';
    if (role === 'internal_mentor') return 'مربی ناظر';
    if (role === 'workshop_expert') return 'کارشناس کارگاه';
    return role || '—';
  }

  function authorRoleTone(role) {
    if (role === 'school_manager') return 'bg-indigo-50 text-indigo-800 ring-indigo-100';
    if (role === 'internal_mentor') return 'bg-teal-50 text-teal-800 ring-teal-100';
    if (role === 'workshop_expert') return 'bg-amber-50 text-amber-900 ring-amber-100';
    return 'bg-slate-50 text-slate-700 ring-slate-200';
  }

  function isDraftStatus(row) {
    return String((row && row.status) || '').toLowerCase() === 'draft';
  }

  function loadDetail() {
    if (!reportId) {
      setError('شناسه گزارش مشخص نیست.');
      setLoading(false);
      return Promise.resolve();
    }
    setLoading(true);
    setError('');
    var detailPromise = Actions.loadDailyReportDetail(reportId);
    var accessPromise =
      isStudent && typeof Actions.getStudentReportAccessState === 'function'
        ? Actions.getStudentReportAccessState(user.id).catch(function () {
            return null;
          })
        : Promise.resolve(null);
    return Promise.all([detailPromise, accessPromise])
      .then(function (pair) {
        var d = pair[0];
        var access = pair[1];
        var win = access && access.window ? access.window : null;
        setDateWindow(win);
        setDetail(d);
        setEditForm({
          title: (d && d.title) || '',
          description: (d && (d.description || d.body)) || '',
          reportDate: clampDateToWindow((d && d.reportDate) || todayEn(), win),
        });
      })
      .catch(function (err) {
        setDetail(null);
        setError((err && err.message) || 'خطا در دریافت جزئیات گزارش');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(
    function () {
      loadDetail();
    },
    [reportId],
  );

  function submitComment() {
    if (!reportId || !commentText.trim()) return;
    setSavingComment(true);
    Actions.addDailyReportComment(reportId, commentText.trim())
      .then(function (c) {
        if (!c) return;
        setCommentText('');
        return loadDetail();
      })
      .finally(function () {
        setSavingComment(false);
      });
  }

  function validateEdit(asDraft) {
    var e = {};
    if (!asDraft) {
      if (!editForm.title) e.title = 'عنوان الزامی است';
      if (!editForm.description) e.description = 'شرح الزامی است';
    } else if (!editForm.title && !editForm.description) {
      e.title = 'برای پیش‌نویس حداقل عنوان یا شرح را وارد کنید';
    }
    if (!editForm.reportDate) {
      e.reportDate = 'تاریخ الزامی است';
    } else {
      var d = toEnDate(editForm.reportDate);
      var maxSelectable = selectableEnd(dateWindow);
      var start = dateWindow ? toEnDate(dateWindow.startDate) : '';
      if ((start && d < start) || (maxSelectable && d > maxSelectable)) {
        e.reportDate =
          'تاریخ باید بین ' +
          display(start || '—') +
          ' و ' +
          display(maxSelectable) +
          ' باشد (حداکثر تا امروز).';
      }
    }
    setEditErrors(e);
    return Object.keys(e).length === 0;
  }

  function saveDraftAction(action) {
    if (!isStudent || !detail || !isDraftStatus(detail)) return;
    var asDraft = action === 'SAVE';
    if (!validateEdit(asDraft)) return;
    setSaving(true);
    Promise.resolve(
      Actions.addReport({
        id: detail.id,
        studentId: user.id,
        studentName: user.name,
        title: editForm.title,
        description: editForm.description,
        reportDate: toEnDate(editForm.reportDate),
        action: action,
      }),
    )
      .then(function (saved) {
        if (!saved) return;
        return loadDetail();
      })
      .finally(function () {
        setSaving(false);
      });
  }

  if (loading) {
    return (
      <div className="fade-in flex min-h-[40vh] items-center justify-center text-slate-500">
        در حال بارگذاری…
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="fade-in space-y-4">
        <div className="page-header">
          <div>
            <button
              type="button"
              className="mb-2 inline-flex items-center gap-1 text-sm text-[var(--primary)]"
              onClick={function () {
                Actions.navigate(backRoute);
              }}
            >
              <span className="material-symbols-outlined text-base">arrow_forward</span>
              بازگشت
            </button>
            <h1 className="text-2xl font-bold text-gray-900">جزئیات گزارش</h1>
          </div>
        </div>
        <Card
          state="error"
          stateTitle="گزارش یافت نشد"
          stateMessage={error || 'گزارش یافت نشد.'}
        />
      </div>
    );
  }

  var comments = Array.isArray(detail.comments) ? detail.comments : [];
  var bodyText = detail.description || detail.body || '';
  var draft = isDraftStatus(detail);
  var canEditDraft = isStudent && draft;

  return (
    <div className="fade-in space-y-6">
      <div className="overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 via-white to-white p-5 shadow-sm">
        <button
          type="button"
          className="mb-2 inline-flex items-center gap-1 text-sm text-teal-700 hover:text-teal-900"
          onClick={function () {
            var params = {};
            if (!isStudent && detail.studentId) params.studentId = detail.studentId;
            Actions.navigate(backRoute, params);
          }}
        >
          <span className="material-symbols-outlined text-base">arrow_forward</span>
          بازگشت
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold leading-snug text-slate-900">
              {display(detail.title || 'بدون عنوان')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {draft
                ? 'پیش‌نویس — فقط خودتان می‌بینید؛ دیگران تا ثبت نهایی دسترسی ندارند.'
                : 'جزئیات گزارش روزانه منتشرشده'}
            </p>
          </div>
          {draft ? (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-100">
              پیش‌نویس
            </span>
          ) : (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-100">
              منتشرشده
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5">
          <p className="text-[11px] text-slate-500">تاریخ گزارش</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-800">{display(detail.reportDate)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5">
          <p className="text-[11px] text-slate-500">هنرجو</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">
            {display(detail.studentName || (isStudent ? user.name : '—'))}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5">
          <p className="text-[11px] text-slate-500">کلاس</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">
            {display(detail.className || '—')}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5">
          <p className="text-[11px] text-slate-500">کامنت‌ها</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-800">
            {draft ? '—' : display(comments.length)}
          </p>
        </div>
      </div>

      {canEditDraft ? (
        <Card title="ویرایش پیش‌نویس" subtitle="تا قبل از ثبت نهایی فقط خودتان این گزارش را می‌بینید">
          <div className="space-y-4">
            <DateInput
              label="تاریخ گزارش"
              name="reportDate"
              value={editForm.reportDate}
              minDate={dateWindow ? toEnDate(dateWindow.startDate) : undefined}
              maxDate={selectableEnd(dateWindow) || undefined}
              onChange={function (v) {
                setEditForm(function (f) {
                  return Object.assign({}, f, {
                    reportDate: clampDateToWindow(v, dateWindow),
                  });
                });
              }}
              error={editErrors.reportDate}
              hint="تاریخ فقط داخل بازه مجوز کلاس و حداکثر تا امروز قابل انتخاب است."
              required
            />
            <Input
              label="عنوان گزارش"
              name="title"
              value={editForm.title}
              onChange={function (v) {
                setEditForm(function (f) {
                  return Object.assign({}, f, { title: v.replace(/[<>]/g, '') });
                });
              }}
              maxLength={50}
              error={editErrors.title}
            />
            <Textarea
              label="شرح فعالیت‌های روزانه"
              name="description"
              value={editForm.description}
              onChange={function (v) {
                setEditForm(function (f) {
                  return Object.assign({}, f, { description: v.replace(/[<>]/g, '') });
                });
              }}
              maxLength={300}
              error={editErrors.description}
            />
            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border)] pt-4">
              <Btn
                variant="secondary"
                icon="save"
                disabled={saving}
                onClick={function () {
                  saveDraftAction('SAVE');
                }}
              >
                {saving ? '…' : 'ذخیره پیش‌نویس'}
              </Btn>
              <Btn
                icon="send"
                disabled={saving}
                onClick={function () {
                  saveDraftAction('SUBMIT');
                }}
              >
                {saving ? '…' : 'ثبت نهایی گزارش'}
              </Btn>
            </div>
          </div>
        </Card>
      ) : (
        <Card title="شرح فعالیت" subtitle={String(bodyText).length + ' کاراکتر'}>
          <div className="text-sm leading-8 text-slate-700 whitespace-pre-wrap">
            {display(bodyText)}
          </div>
        </Card>
      )}

      {!draft ? (
        <Card title="کامنت‌ها و بازخورد" subtitle={comments.length + ' مورد'}>
          <div className="space-y-3">
            {comments.length === 0 ? (
              <EmptyState
                icon="forum"
                title="هنوز کامنتی ثبت نشده است"
                description={
                  isStudent
                    ? 'پس از بررسی مدیر یا مربی، بازخورد اینجا نمایش داده می‌شود.'
                    : 'اولین بازخورد را ثبت کنید.'
                }
              />
            ) : (
              comments.map(function (c) {
                return (
                  <div key={c.id} className="card p-4">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[11px] font-bold text-[var(--primary)]">
                        {String(c.authorName || 'ک').slice(0, 1)}
                      </span>
                      <span className="font-semibold text-slate-700">{display(c.authorName)}</span>
                      <span
                        className={
                          'rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ' +
                          authorRoleTone(c.authorRole)
                        }
                      >
                        {authorRoleFa(c.authorRole)}
                      </span>
                      <span className="tabular-nums">{display(c.createdAt)}</span>
                    </div>
                    <p className="text-sm leading-7 text-slate-700 whitespace-pre-wrap">
                      {display(c.body)}
                    </p>
                  </div>
                );
              })
            )}

            {canComment ? (
              <div className="space-y-3 border-t border-[var(--border)] pt-4">
                <Textarea
                  label="کامنت جدید"
                  value={commentText}
                  onChange={function (v) {
                    setCommentText(v.replace(/[<>]/g, ''));
                  }}
                  placeholder="نظر، راهنمایی یا بازخورد خود را بنویسید…"
                  maxLength={500}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {String(commentText || '').length}/۵۰۰
                  </p>
                  <Btn
                    icon="chat"
                    disabled={savingComment || !commentText.trim()}
                    onClick={submitComment}
                  >
                    {savingComment ? '…' : 'ثبت کامنت'}
                  </Btn>
                </div>
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
