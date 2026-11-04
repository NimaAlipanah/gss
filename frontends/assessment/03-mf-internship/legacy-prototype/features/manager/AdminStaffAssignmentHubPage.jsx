// ===================== ADMIN STAFF ASSIGNMENT — MANAGER HUB =====================

function asaHubFa(value) {
  if (value == null || value === '') return '—';
  return typeof fa === 'function' ? fa(value) : String(value);
}

function asaStaffHourCapNeedsReview(row) {
  return !!(row && (row.hourCapNeedsReview || row.classificationRosterStaleActive));
}

function asaStaffHourCapNeedsReviewMessage(row) {
  if (!row) return '';
  var msg = String(row.hourCapNeedsReviewMessage || '').trim();
  if (msg) return msg;
  if (!asaStaffHourCapNeedsReview(row)) return '';
  return 'ساعت‌هایی که تخصیص داده‌اید با سقف مجاز فعلی فرق دارد. تخصیص عوامل را بازبینی و اصلاح کنید.';
}

function asaStaffHourCapReviewAlert(row) {
  var text = asaStaffHourCapNeedsReviewMessage(row);
  if (!text) return null;
  return React.createElement(
    'div',
    {
      className: 'rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 space-y-1',
    },
    React.createElement('div', { className: 'font-medium' }, 'سقف ساعت نیازمند بازبینی است'),
    React.createElement('div', { className: 'text-xs leading-relaxed' }, text),
  );
}

function asaHubWorkflowLabel(status) {
  var map = {
    not_started: 'شروع نشده',
    eligible: 'واجد شرایط',
    admin_draft: 'پیش\u200cنویس',
    submitted_to_region: 'در انتظار تأیید کارشناس منطقه',
    region_returned: 'ردشده توسط منطقه — قابل اصلاح',
    region_rejected: 'ردشده توسط منطقه',
    region_approved: 'تأیید و ثبت‌شده',
    submitted_to_hrm: 'تأیید و ثبت‌شده',
    hrm_approved_locked: 'تأیید و ثبت‌شده',
    hrm_rejected: 'ردشده',
  };
  return map[String(status || '')] || status || 'بدون تخصیص';
}

function asaHubWorkflowVariant(status, hasAssignment) {
  if (!hasAssignment) return 'default';
  var st = String(status || '');
  if (st === 'region_approved' || st === 'hrm_approved_locked' || st === 'submitted_to_hrm') return 'success';
  if (st === 'region_returned' || st === 'region_rejected' || st === 'hrm_rejected') return 'danger';
  if (st === 'submitted_to_region') return 'warning';
  if (st === 'admin_draft' || st === 'eligible') return 'info';
  return 'default';
}

/**
 * هاب مدیر — فهرست دوره‌ها + آمار؛ ورود به فرم تخصیص ساعت از اینجا.
 * برای هر دوره تحصیلی فقط یک تخصیص؛ بعد از شروع فقط ویرایش.
 */
function AdminStaffAssignmentHubPage() {
  var currentUser = useStore(function (s) {
    return s.currentUser;
  });

  var _periods = React.useState([]);
  var periods = _periods[0];
  var setPeriods = _periods[1];
  var _loading = React.useState(true);
  var loading = _loading[0];
  var setLoading = _loading[1];
  var _error = React.useState('');
  var error = _error[0];
  var setError = _error[1];
  var _selectedAy = React.useState('');
  var selectedAy = _selectedAy[0];
  var setSelectedAy = _selectedAy[1];

  var canWrite =
    legacyCanRenderWriteActions('hr_management', currentUser) ||
    legacyCanRenderWriteActions('hr', currentUser);

  function loadPeriods() {
    if (
      typeof StaffAssignmentFlowApi === 'undefined' ||
      typeof StaffAssignmentFlowApi.listAcademicPeriods !== 'function'
    ) {
      setPeriods([]);
      setLoading(false);
      setError('سرویس تخصیص عوامل اداری در دسترس نیست.');
      return;
    }
    setLoading(true);
    setError('');
    StaffAssignmentFlowApi.listAcademicPeriods()
      .then(function (rows) {
        var list = Array.isArray(rows) ? rows : [];
        setPeriods(list);
        setSelectedAy(function (prev) {
          if (prev && list.some(function (p) {
            return String(p.academicYear || '') === String(prev);
          })) {
            return prev;
          }
          return list.length ? String(list[0].academicYear || '') : '';
        });
      })
      .catch(function (err) {
        setPeriods([]);
        setError((err && err.message) || 'خطا در بارگذاری دوره‌های تحصیلی');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(function () {
    loadPeriods();
  }, []);

  var selectedPeriod = React.useMemo(
    function () {
      return (periods || []).find(function (p) {
        return String(p.academicYear || '') === String(selectedAy || '');
      }) || null;
    },
    [periods, selectedAy],
  );

  var openForm = React.useCallback(function (academicYear) {
    var ay = String(academicYear || '').trim();
    if (!ay) return;
    Actions.navigate('admin-staff-assignment-form', { academicYear: ay });
  }, []);

  function handleNewAssignment() {
    var free = (periods || []).filter(function (p) {
      return !p.hasAssignment;
    });
    if (!free.length) {
      Actions.showToast(
        'برای هر دوره تحصیلی فقط یک‌بار می‌توان تخصیص عوامل اداری ثبت کرد. برای تغییر از دکمه ویرایش استفاده کنید.',
        'warning',
      );
      return;
    }
    if (free.length === 1) {
      openForm(free[0].academicYear);
      return;
    }
    var preferred =
      free.find(function (p) {
        return String(p.academicYear || '') === String(selectedAy || '');
      }) || free[0];
    openForm(preferred.academicYear);
  }

  var stats = selectedPeriod
    ? {
        classCountInside: Number(selectedPeriod.classCountInside) || 0,
        classCountOutside: Number(selectedPeriod.classCountOutside) || 0,
        hourCapTotal: Number(selectedPeriod.hourCapTotal) || 0,
        hourCapAllocated: Number(selectedPeriod.hourCapAllocated) || 0,
        hourCapRemaining: Number(selectedPeriod.hourCapRemaining) || 0,
        workflowLabel: asaHubWorkflowLabel(
          selectedPeriod.hasAssignment ? selectedPeriod.workflowStatus : '',
        ),
      }
    : {
        classCountInside: 0,
        classCountOutside: 0,
        hourCapTotal: 0,
        hourCapAllocated: 0,
        hourCapRemaining: 0,
        workflowLabel: '—',
      };

  function renderPeriodCard(period) {
    var ay = String(period.academicYear || '');
    var isSelected = ay === String(selectedAy || '');
    var hasAssignment = !!period.hasAssignment;
    var statusLabel = hasAssignment
      ? asaHubWorkflowLabel(period.workflowStatus)
      : 'بدون تخصیص';
    var statusVariant = asaHubWorkflowVariant(period.workflowStatus, hasAssignment);
    var classTotal =
      (Number(period.classCountInside) || 0) + (Number(period.classCountOutside) || 0);

    return React.createElement(
      'div',
      {
        key: ay || period.coursePermissionId,
        role: 'button',
        tabIndex: 0,
        onClick: function () {
          setSelectedAy(ay);
        },
        onKeyDown: function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedAy(ay);
          }
        },
        className:
          'rounded-2xl border p-4 transition-colors cursor-pointer ' +
          (isSelected
            ? 'border-[var(--primary)] bg-[var(--primary-soft)]/40 shadow-sm'
            : 'border-slate-200 bg-white hover:border-slate-300'),
      },
      React.createElement(
        'div',
        { className: 'flex flex-wrap items-start justify-between gap-3' },
        React.createElement(
          'div',
          { className: 'min-w-0 space-y-1' },
          React.createElement(
            'p',
            { className: 'text-sm font-bold text-slate-900' },
            period.label || ('دوره تحصیلی ' + asaHubFa(ay)),
          ),
          React.createElement(
            'p',
            { className: 'text-xs text-slate-500' },
            asaHubFa(classTotal) +
              ' کلاس کلاس‌بندی‌شده · داخل ' +
              asaHubFa(period.classCountInside) +
              ' · خارج ' +
              asaHubFa(period.classCountOutside),
          ),
          React.createElement(
            'p',
            { className: 'text-xs text-slate-500' },
            'سقف ' +
              asaHubFa(period.hourCapTotal) +
              ' · تخصیص‌شده ' +
              asaHubFa(period.hourCapAllocated) +
              ' · باقیمانده ' +
              asaHubFa(period.hourCapRemaining),
          ),
          asaStaffHourCapNeedsReview(period)
            ? React.createElement(
                'p',
                { className: 'text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5 leading-5' },
                asaStaffHourCapNeedsReviewMessage(period),
              )
            : null,
          React.createElement(
            'div',
            { className: 'pt-1 flex flex-wrap items-center gap-2' },
            React.createElement(Badge, { variant: statusVariant }, statusLabel),
            asaStaffHourCapNeedsReview(period)
              ? React.createElement(Badge, { variant: 'warning' }, 'سقف ساعت نیازمند بازبینی')
              : null,
            hasAssignment && String(period.trackingCode || '').trim()
              ? React.createElement(
                  'span',
                  { className: 'text-[11px] font-mono text-slate-600 bg-slate-100 rounded-lg px-2 py-0.5' },
                  'کد پیگیری: ' + asaHubFa(period.trackingCode),
                )
              : null,
          ),
        ),
        React.createElement(
          'div',
          {
            className: 'flex items-center gap-2 flex-shrink-0',
            onClick: function (e) {
              e.stopPropagation();
            },
          },
          hasAssignment
            ? React.createElement(
                Btn,
                {
                  size: 'sm',
                  variant: 'secondary',
                  icon: 'edit',
                  onClick: function () {
                    openForm(ay);
                  },
                },
                'ویرایش',
              )
            : canWrite
              ? React.createElement(
                  Btn,
                  {
                    size: 'sm',
                    icon: 'add',
                    onClick: function () {
                      openForm(ay);
                    },
                  },
                  'شروع تخصیص',
                )
              : React.createElement(
                  Btn,
                  {
                    size: 'sm',
                    variant: 'secondary',
                    icon: 'visibility',
                    onClick: function () {
                      openForm(ay);
                    },
                  },
                  'مشاهده',
                ),
        ),
      ),
    );
  }

  return React.createElement(
    'div',
    { className: 'space-y-6 fade-in', dir: 'rtl' },
    LegacyModuleReadOnlyBanner({ route: 'admin-staff-assignment', user: currentUser }),
    React.createElement(
      'div',
      { className: 'page-header' },
      React.createElement(
        'div',
        null,
        React.createElement(
          'h1',
          { className: 'text-2xl font-bold text-gray-900' },
          'تخصیص عوامل اداری',
        ),
        React.createElement(
          'p',
          { className: 'text-gray-500 text-sm mt-1' },
          'برای هر دوره تحصیلی فقط یک‌بار تخصیص ثبت می‌شود؛ پس از شروع می‌توانید همان دوره را ویرایش کنید.',
        ),
      ),
      React.createElement(
        'div',
        { className: 'page-header-actions' },
        canWrite
          ? React.createElement(
              Btn,
              { icon: 'add', onClick: handleNewAssignment, disabled: loading },
              'تخصیص عوامل اداری جدید',
            )
          : null,
      ),
    ),
    error
      ? React.createElement(
          'div',
          {
            className:
              'rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800',
          },
          error,
        )
      : null,
    (function () {
      var reviewCount = (periods || []).filter(asaStaffHourCapNeedsReview).length;
      if (!reviewCount) return null;
      return React.createElement(
        'div',
        {
          className: 'rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950',
        },
        'سقف ساعت ' +
          asaHubFa(reviewCount) +
          ' دوره با ساعت تخصیص‌داده‌شده فرق دارد. تخصیص عوامل را بازبینی و اصلاح کنید.',
      );
    })(),
    React.createElement(
      'div',
      { className: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4' },
      React.createElement(StatCard, {
        label: 'تعداد کلاس داخلی',
        value: asaHubFa(stats.classCountInside),
        icon: 'school',
        color: 'blue',
      }),
      React.createElement(StatCard, {
        label: 'تعداد کلاس خارجی',
        value: asaHubFa(stats.classCountOutside),
        icon: 'domain',
        color: 'green',
      }),
      React.createElement(StatCard, {
        label: 'مجموع ساعت',
        value: asaHubFa(stats.hourCapTotal),
        icon: 'schedule',
        color: 'purple',
      }),
      React.createElement(StatCard, {
        label: 'ساعت تخصیص‌داده‌شده',
        value: asaHubFa(stats.hourCapAllocated),
        icon: 'assignment_ind',
        color: 'amber',
      }),
      React.createElement(StatCard, {
        label: 'ساعت باقیمانده',
        value: asaHubFa(stats.hourCapRemaining),
        icon: 'hourglass_empty',
        color: 'teal',
      }),
      React.createElement(StatCard, {
        label: 'وضعیت گردش‌کار',
        value: stats.workflowLabel,
        icon: 'timeline',
        color: 'purple',
      }),
    ),
    React.createElement(
      Card,
      {
        title: 'فهرست دوره‌های تحصیلی',
        padding: true,
        subtitle: selectedAy
          ? 'آمار بالا مربوط به دوره ' + asaHubFa(selectedAy) + ' است'
          : 'یک دوره را انتخاب کنید',
      },
      loading
        ? React.createElement(
            'p',
            { className: 'text-sm text-slate-500' },
            'در حال بارگذاری دوره‌ها…',
          )
        : !(periods || []).length
          ? React.createElement(
              'p',
              { className: 'text-sm text-slate-500' },
              'هنوز دوره تحصیلی واجد شرایطی برای تخصیص عوامل اداری ثبت نشده است.',
            )
          : React.createElement(
              'div',
              { className: 'grid grid-cols-1 gap-3' },
              (periods || []).map(renderPeriodCard),
            ),
    ),
  );
}
