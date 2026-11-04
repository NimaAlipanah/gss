// ===================== DAILY REPORT CREATE PAGE =====================

function DailyReportCreatePage({ user }) {
  const display =
    typeof Formatters !== 'undefined' && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === '' ? '—' : String(v);
        };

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
      .replace(/[٠-٩]/g, function (ch) {
        return String(ch.charCodeAt(0) - 0x0660);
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

  const [reportAccess, setReportAccess] = React.useState({
    allowed: false,
    reason: '',
    window: null,
    membership: null,
  });
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    title: '',
    description: '',
    reportDate: todayEn(),
  });
  const [errors, setErrors] = React.useState({});

  function clampDateToWindow(dateStr, windowInfo) {
    if (!windowInfo || !windowInfo.startDate) return toEnDate(dateStr) || todayEn();
    var start = toEnDate(windowInfo.startDate);
    var end = selectableEnd(windowInfo);
    var d = toEnDate(dateStr);
    if (!d) return start || todayEn();
    if (start && d < start) return start;
    if (end && d > end) return end;
    return d;
  }

  React.useEffect(
    function () {
      setLoading(true);
      Actions.getStudentReportAccessState(user.id)
        .then(function (access) {
          var next = access || { allowed: false, reason: '' };
          setReportAccess(next);
          if (next.window) {
            setForm(function (f) {
              return Object.assign({}, f, {
                reportDate: clampDateToWindow(f.reportDate || todayEn(), next.window),
              });
            });
          }
        })
        .catch(function (err) {
          setReportAccess({
            allowed: false,
            reason: (err && err.message) || 'خطا در بررسی دسترسی',
          });
        })
        .finally(function () {
          setLoading(false);
        });
    },
    [user && user.id],
  );

  function validate(asDraft) {
    var e = {};
    var windowInfo = reportAccess.window;
    var maxSelectable = selectableEnd(windowInfo);
    if (!asDraft) {
      if (!form.title) e.title = 'عنوان الزامی است';
      else if (form.title.length > 50) e.title = 'حداکثر ۵۰ کاراکتر';
      if (!form.description) e.description = 'شرح الزامی است';
      else if (form.description.length > 300) e.description = 'حداکثر ۳۰۰ کاراکتر';
    } else {
      if (!form.title && !form.description) {
        e.title = 'برای پیش‌نویس حداقل عنوان یا شرح را وارد کنید';
      }
      if (form.title && form.title.length > 50) e.title = 'حداکثر ۵۰ کاراکتر';
      if (form.description && form.description.length > 300) e.description = 'حداکثر ۳۰۰ کاراکتر';
    }
    if (!form.reportDate) {
      e.reportDate = 'تاریخ الزامی است';
    } else if (windowInfo && windowInfo.startDate) {
      var d = toEnDate(form.reportDate);
      var start = toEnDate(windowInfo.startDate);
      if ((start && d < start) || (maxSelectable && d > maxSelectable)) {
        e.reportDate =
          'تاریخ باید بین ' +
          display(start) +
          ' و ' +
          display(maxSelectable) +
          ' باشد (حداکثر تا امروز).';
      }
    } else if (maxSelectable && toEnDate(form.reportDate) > maxSelectable) {
      e.reportDate = 'ثبت گزارش برای روزهای آینده مجاز نیست.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSave(action) {
    var asDraft = action === 'SAVE';
    if (!reportAccess.allowed) {
      Actions.showToast(reportAccess.reason || 'امکان ثبت گزارش وجود ندارد', 'warning');
      return;
    }
    if (!validate(asDraft)) return;
    setSaving(true);
    Promise.resolve(
      Actions.addReport({
        studentId: user.id,
        studentName: user.name,
        title: form.title,
        description: form.description,
        reportDate: toEnDate(form.reportDate),
        action: action,
      }),
    )
      .then(function (saved) {
        if (!saved) return;
        Actions.navigate('reports-detail', { id: saved.id });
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

  var membership = reportAccess.membership || null;
  var windowInfo = reportAccess.window || null;
  var titleLen = String(form.title || '').length;
  var bodyLen = String(form.description || '').length;
  var maxSelectable = selectableEnd(windowInfo);
  var windowLabel = windowInfo
    ? display(windowInfo.startDate) + ' تا ' + display(windowInfo.endDate)
    : '—';
  var minDate = windowInfo ? toEnDate(windowInfo.startDate) : undefined;
  var maxDate = maxSelectable || undefined;

  function InfoChip(props) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5">
        <p className="text-[11px] text-slate-500">{props.label}</p>
        <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">{props.value}</p>
      </div>
    );
  }

  return (
    <div className="fade-in space-y-6">
      <div className="overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 via-white to-white p-5 shadow-sm">
        <button
          type="button"
          className="mb-2 inline-flex items-center gap-1 text-sm text-teal-700 hover:text-teal-900"
          onClick={function () {
            Actions.navigate('reports');
          }}
        >
          <span className="material-symbols-outlined text-base">arrow_forward</span>
          بازگشت به دفتر گزارشات
        </button>
        <h1 className="text-2xl font-bold text-slate-900">ثبت گزارش روزانه</h1>
        <p className="mt-1 text-sm text-slate-500">
          می‌توانید پیش‌نویس ذخیره کنید (فقط خودتان می‌بینید) یا گزارش را نهایی کنید. تاریخ فقط از
          بازه مجوز کلاس‌بندی و حداکثر تا امروز قابل انتخاب است.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <InfoChip label="هنرجو" value={display(user && user.name)} />
        <InfoChip
          label="کلاس عملیاتی"
          value={display((membership && membership.className) || '—')}
        />
        <InfoChip label="بازه مجوز دوره" value={windowLabel} />
      </div>

      {!reportAccess.allowed ? (
        <Card
          state="error"
          stateTitle="امکان ثبت وجود ندارد"
          stateMessage={reportAccess.reason || 'شرایط لازم برای ثبت گزارش برقرار نیست.'}
        />
      ) : (
        <Card title="اطلاعات گزارش" subtitle="عنوان حداکثر ۵۰ و شرح حداکثر ۳۰۰ کاراکتر">
          <div className="space-y-4">
            <DateInput
              label="تاریخ گزارش"
              name="reportDate"
              value={form.reportDate}
              minDate={minDate}
              maxDate={maxDate}
              onChange={function (v) {
                setForm(function (f) {
                  return Object.assign({}, f, {
                    reportDate: clampDateToWindow(v, windowInfo),
                  });
                });
              }}
              error={errors.reportDate}
              hint={
                windowInfo
                  ? 'فقط تاریخ‌های بین ' +
                    display(windowInfo.startDate) +
                    ' و ' +
                    display(maxSelectable) +
                    ' (حداکثر تا امروز، داخل بازه مجوز) قابل انتخاب است.'
                  : 'ثبت گزارش برای روزهای آینده مجاز نیست.'
              }
              required
            />
            <div>
              <Input
                label="عنوان گزارش"
                name="title"
                value={form.title}
                onChange={function (v) {
                  setForm(function (f) {
                    return Object.assign({}, f, { title: v.replace(/[<>]/g, '') });
                  });
                }}
                placeholder="مثلاً: فعالیت کارگاهی روز یکشنبه"
                maxLength={50}
                error={errors.title}
              />
            </div>
            <div>
              <Textarea
                label="شرح فعالیت‌های روزانه"
                name="description"
                value={form.description}
                onChange={function (v) {
                  setForm(function (f) {
                    return Object.assign({}, f, { description: v.replace(/[<>]/g, '') });
                  });
                }}
                placeholder="خلاصهٔ کارها، ابزارها و یادگیری امروز (حداکثر ۳۰۰ کاراکتر)"
                maxLength={300}
                error={errors.description}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border)] pt-4">
              <Btn
                variant="ghost"
                onClick={function () {
                  Actions.navigate('reports');
                }}
              >
                انصراف
              </Btn>
              <Btn
                variant="secondary"
                icon="save"
                onClick={function () {
                  handleSave('SAVE');
                }}
                disabled={saving}
              >
                {saving ? '…' : 'ذخیره پیش‌نویس'}
              </Btn>
              <Btn
                icon="send"
                onClick={function () {
                  handleSave('SUBMIT');
                }}
                disabled={saving}
              >
                {saving ? 'در حال ثبت…' : 'ثبت نهایی گزارش'}
              </Btn>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
