// ===================== ADMIN STAFF ASSIGNMENT — REGION REVIEW =====================
// کارتابل کارشناس منطقه — هم‌سبک LocationReview / کامپوننت‌های مشترک سامانه

function asaRegionFa(value) {
  if (value == null || value === '') return '—';
  if (typeof Formatters !== 'undefined' && Formatters.toPersianDigits) {
    return Formatters.toPersianDigits(value);
  }
  return typeof fa === 'function' ? fa(value) : String(value);
}

var ASA_REGION_POSITION_LABELS_FA = {
  MANAGER: 'مدیر',
  DEPUTY_TECHNICAL: 'معاون فنی',
  DEPUTY_EDUCATIONAL: 'معاون آموزشی',
  DEPUTY_EXECUTIVE: 'معاون اجرایی',
  DEPUTY: 'معاون',
  DEPARTMENT_HEAD: 'سرپرست',
  JANITOR: 'خدمتگزار',
  ADMINISTRATIVE: 'عامل اداری',
};

function asaRegionPositionLabel(line) {
  var label = String(
    (line && (line.personnelPositionLabel || line.personnel_position_label)) || '',
  ).trim();
  if (label && /[\u0600-\u06FF]/.test(label)) return label;
  if (label === 'مشخص نشده') return label;
  return 'مشخص نشده';
}

function asaRegionWorkflowLabel(status) {
  var map = {
    submitted_to_region: 'در انتظار بررسی منطقه',
    region_returned: 'بازگشت برای اصلاح',
    region_rejected: 'رد شده',
    region_approved: 'تأیید و ثبت‌شده',
    submitted_to_hrm: 'تأیید و ثبت‌شده',
    hrm_approved_locked: 'تأیید و ثبت‌شده',
    hrm_rejected: 'ردشده',
    admin_draft: 'پیش‌نویس مدرسه',
    eligible: 'واجد شرایط',
  };
  return map[String(status || '')] || status || '—';
}

/** چیپ وضعیت — همان قرارداد TimingPermission (table-chip + کلاس‌های tone) */
function asaRegionDecisionTone(status, isInbox) {
  if (isInbox) {
    return {
      badgeVariant: 'warning',
      chipClass: 'border-blue-200 bg-blue-50 text-blue-700',
      label: 'نیازمند اقدام شما',
    };
  }
  if (status === 'region_approved' || status === 'submitted_to_hrm' || status === 'hrm_approved_locked') {
    return {
      badgeVariant: 'success',
      chipClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      label: asaRegionWorkflowLabel(status),
    };
  }
  if (status === 'region_returned') {
    return {
      badgeVariant: 'warning',
      chipClass: 'border-amber-200 bg-amber-50 text-amber-700',
      label: asaRegionWorkflowLabel(status),
    };
  }
  if (status === 'region_rejected' || status === 'hrm_rejected') {
    return {
      badgeVariant: 'danger',
      chipClass: 'border-rose-200 bg-rose-50 text-rose-700',
      label: asaRegionWorkflowLabel(status),
    };
  }
  return {
    badgeVariant: 'default',
    chipClass: 'border-slate-200 bg-slate-50 text-slate-700',
    label: asaRegionWorkflowLabel(status),
  };
}

function asaRegionFmtDateTime(v) {
  if (!v) return '—';
  if (typeof DateUtils !== 'undefined' && DateUtils.formatDisplayDateTime) {
    return asaRegionFa(DateUtils.formatDisplayDateTime(v));
  }
  return asaRegionFa(String(v));
}

function asaRegionNationalId(value) {
  var raw = String(value == null ? '' : value).replace(/\D/g, '');
  if (!raw && value) {
    raw = String(value)
      .replace(/[۰-۹]/g, function (d) {
        return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
      })
      .replace(/\D/g, '');
  }
  if (!raw) return '—';
  var faDigits = raw.replace(/\d/g, function (d) {
    return '۰۱۲۳۴۵۶۷۸۹'[Number(d)] || d;
  });
  return React.createElement(
    'span',
    {
      className: 'inline-block w-full tabular-nums tracking-wide',
      dir: 'ltr',
      style: { unicodeBidi: 'isolate', direction: 'ltr', textAlign: 'right', width: '100%' },
    },
    faDigits,
  );
}

function AdminStaffAssignmentRegionReviewPage() {
  var currentUser = useStore(function (s) {
    return s.currentUser;
  });

  var DISPLAY_MODES = [
    { key: 'default', label: 'پیش‌فرض', icon: 'view_agenda' },
    { key: 'table', label: 'جدولی', icon: 'table_rows' },
    { key: 'box', label: 'جعبه‌ای', icon: 'dashboard' },
  ];

  var _items = React.useState([]);
  var items = _items[0];
  var setItems = _items[1];
  var _loading = React.useState(true);
  var loading = _loading[0];
  var setLoading = _loading[1];
  var _activeTab = React.useState('inbox');
  var activeTab = _activeTab[0];
  var setActiveTab = _activeTab[1];
  var _displayModeByTab = React.useState({ inbox: 'default', outbox: 'default' });
  var displayModeByTab = _displayModeByTab[0];
  var setDisplayModeByTab = _displayModeByTab[1];
  var _selectedId = React.useState('');
  var selectedId = _selectedId[0];
  var setSelectedId = _selectedId[1];
  var _detail = React.useState(null);
  var detail = _detail[0];
  var setDetail = _detail[1];
  var _detailLoading = React.useState(false);
  var detailLoading = _detailLoading[0];
  var setDetailLoading = _detailLoading[1];
  var _returnPopup = React.useState({ open: false, note: '' });
  var returnPopup = _returnPopup[0];
  var setReturnPopup = _returnPopup[1];
  var _busy = React.useState(false);
  var busy = _busy[0];
  var setBusy = _busy[1];

  var canWrite =
    legacyCanRenderWriteActions('timing_kartabl', currentUser) ||
    legacyCanRenderWriteActions('admin-staff-region-review', currentUser) ||
    legacyCanRenderWriteActions('hr_management', currentUser);

  var displayMode = displayModeByTab[activeTab] || 'default';

  function readProfileIdFromHash() {
    try {
      var hash = String((typeof window !== 'undefined' && window.location && window.location.hash) || '');
      var qIndex = hash.indexOf('?');
      if (qIndex < 0) return '';
      return String(new URLSearchParams(hash.slice(qIndex + 1)).get('profileId') || '').trim();
    } catch (_e) {
      return '';
    }
  }

  function writeProfileIdToHash(profileId) {
    try {
      if (typeof window === 'undefined' || !window.location) return;
      var base =
        String(window.location.hash || '#/admin-staff-region-review').split('?')[0] ||
        '#/admin-staff-region-review';
      if (!profileId) {
        window.history.replaceState(null, '', base);
        return;
      }
      window.history.replaceState(
        null,
        '',
        base + '?profileId=' + encodeURIComponent(String(profileId)),
      );
    } catch (_e) {
      /* ignore */
    }
  }

  function isInboxRow(row) {
    return String((row && row.workflowStatus) || '') === 'submitted_to_region';
  }

  function getPresentation(row) {
    var status = String((row && row.workflowStatus) || '');
    var inbox = isInboxRow(row);
    var tone = asaRegionDecisionTone(status, inbox);
    var lines = Array.isArray(row && row.adminStaffLines) ? row.adminStaffLines : [];
    var capTotal = Number((row && row.hourCapTotal) || 0);
    var capAllocated = Number((row && row.hourCapAllocated) || 0);
    var remaining = Math.round((capTotal - capAllocated) * 100) / 100;
    var province = String((row && row.province) || '').trim();
    var region = String((row && row.region) || '').trim();
    var tracking = String((row && row.trackingCode) || '').trim();
    return {
      raw: row,
      id: String((row && row.id) || ''),
      // نام‌ها از سرویس — بدون بازنویسی
      schoolLabel: (row && row.school) || '—',
      provinceLabel: province || '—',
      regionOnlyLabel: region || '—',
      placeLabel: [province, region].filter(Boolean).join(' · ') || '—',
      academicYearLabel: asaRegionFa((row && row.academicYear) || '—'),
      hourCapTotal: capTotal,
      hourCapAllocated: capAllocated,
      hourCapRemaining: remaining,
      staffCount: lines.length,
      trackingCode: tracking || '',
      createdAtLabel: asaRegionFmtDateTime((row && row.createdAt) || ''),
      updatedAtLabel: asaRegionFmtDateTime(
        (row && row.updatedAt) || (row && row.regionDecidedAt) || (row && row.createdAt) || '',
      ),
      isInbox: inbox,
      approvalBadgeVariant: tone.badgeVariant,
      approvalChipClass: tone.chipClass,
      approvalChipLabel: tone.label,
      statusLabel: asaRegionWorkflowLabel(status),
      regionComment: (row && row.regionComment) || '',
    };
  }

  function reload() {
    if (typeof StaffAssignmentFlowApi === 'undefined') {
      setLoading(false);
      return;
    }
    setLoading(true);
    StaffAssignmentFlowApi.listKartabl()
      .then(function (rows) {
        setItems(Array.isArray(rows) ? rows : []);
      })
      .catch(function (err) {
        Actions.showToast(err.message || 'خطا در بارگذاری کارتابل', 'error');
        setItems([]);
      })
      .finally(function () {
        setLoading(false);
      });
  }

  function openDetail(id) {
    var profileId = String(id || '').trim();
    setSelectedId(profileId);
    setReturnPopup({ open: false, note: '' });
    setDetail(null);
    writeProfileIdToHash(profileId);
    if (!profileId || typeof StaffAssignmentFlowApi === 'undefined') return;
    setDetailLoading(true);
    StaffAssignmentFlowApi.loadProfile(profileId)
      .then(function (prof) {
        setDetail(prof);
      })
      .catch(function (err) {
        Actions.showToast(err.message || 'خطا در بارگذاری پرونده', 'error');
      })
      .finally(function () {
        setDetailLoading(false);
      });
  }

  function backToList(preferOutbox) {
    setSelectedId('');
    setDetail(null);
    setReturnPopup({ open: false, note: '' });
    writeProfileIdToHash('');
    if (preferOutbox) setActiveTab('outbox');
  }

  function openReturnPopup() {
    if (!canWrite || !detail || String(detail.workflowStatus || '') !== 'submitted_to_region') {
      Actions.showToast('این پرونده در وضعیت قابل بررسی نیست.', 'error');
      return;
    }
    setReturnPopup({ open: true, note: '' });
    Actions.showToast('دلیل بازگشت را در پنجره بازشده وارد کنید.', 'info', {
      mirrorToNotifications: false,
    });
  }

  function closeReturnPopup() {
    if (busy) return;
    setReturnPopup({ open: false, note: '' });
  }

  function submitReturnPopup() {
    var note = String((returnPopup && returnPopup.note) || '').trim();
    if (!note) {
      Actions.showToast('برای بازگشت جهت اصلاح، نوشتن دلیل الزامی است.', 'warning', {
        mirrorToNotifications: false,
      });
      return;
    }
    decide('RETURN', note);
  }

  function decide(decision, noteOverride) {
    if (!canWrite || !selectedId) return;
    var note =
      decision === 'RETURN'
        ? String(noteOverride != null ? noteOverride : '').trim()
        : '';
    if (decision === 'RETURN' && !note) {
      Actions.showToast('برای بازگشت جهت اصلاح، نوشتن دلیل الزامی است.', 'warning');
      return;
    }
    setBusy(true);
    StaffAssignmentFlowApi.regionDecision(selectedId, decision, note)
      .then(function () {
        Actions.showToast(
          decision === 'APPROVE'
            ? 'تأیید شد و تخصیص عوامل اداری برای این مدرسه ثبت نهایی شد.'
            : 'برای اصلاح به مدرسه بازگردانده شد.',
          'success',
        );
        setReturnPopup({ open: false, note: '' });
        backToList(true);
        reload();
      })
      .catch(function (err) {
        Actions.showToast(err.message || 'خطا در ثبت تصمیم', 'error');
      })
      .finally(function () {
        setBusy(false);
      });
  }

  React.useEffect(function () {
    reload();
  }, []);

  React.useEffect(function () {
    var fromHash = readProfileIdFromHash();
    if (fromHash && fromHash !== selectedId) {
      openDetail(fromHash);
    }
  }, []);

  var inboxItems = (items || []).filter(isInboxRow);
  var outboxItems = (items || []).filter(function (row) {
    return !isInboxRow(row);
  });
  var visibleRaw = activeTab === 'inbox' ? inboxItems : outboxItems;
  var visible = visibleRaw.map(getPresentation);

  function renderDetailField(icon, label, value) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-white p-3.5 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="material-symbols-outlined text-base text-[var(--text-soft)] leading-none">
            {icon}
          </span>
          <p className="text-[11px] font-semibold text-[var(--text-soft)]">{label}</p>
        </div>
        <div className="text-sm font-semibold text-slate-800 leading-snug break-words">{value}</div>
      </div>
    );
  }

  /**
   * کارت کارتابل — دادهٔ بیزینسی:
   * school / province / region / academicYear / hourCap* / staffCount / tracking / createdAt / workflow
   */
  function renderKartablCard(ui) {
    var metaChip =
      'inline-flex items-center rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs sm:text-[13px] font-semibold text-slate-700 shadow-sm';
    var metaChipAccent =
      'inline-flex items-center rounded-full border border-orange-200/80 bg-orange-50/70 px-3.5 py-1.5 text-xs sm:text-[13px] font-semibold text-orange-800 shadow-sm';

    return (
      <article
        key={ui.id}
        className={
          'group relative w-full overflow-hidden rounded-3xl border text-right transition-all duration-200 p-4 md:p-5 ' +
          (ui.isInbox
            ? 'border-orange-100 bg-gradient-to-br from-orange-50/40 via-white to-slate-50/80 shadow-[0_10px_30px_rgba(15,23,42,0.05)] hover:border-orange-200 hover:shadow-[0_14px_36px_rgba(15,23,42,0.07)]'
            : 'border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:bg-slate-50/40')
        }
      >
        {ui.isInbox ? (
          <div className="pointer-events-none absolute -top-16 left-10 h-32 w-32 rounded-full bg-orange-300/10 blur-3xl" />
        ) : null}

        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug tracking-tight">
                {ui.schoolLabel}
              </h3>
              <span className={'table-chip ' + ui.approvalChipClass}>{ui.statusLabel}</span>
            </div>
            <p className="mt-1 text-xs sm:text-[13px] text-slate-500 leading-5">
              تخصیص عوامل اداری · نیروی اداری مدرسه
            </p>
            <p className="mt-2 text-xs text-slate-600 leading-5 line-clamp-2 break-words">
              {ui.placeLabel}
            </p>
          </div>

          {ui.createdAtLabel && ui.createdAtLabel !== '—' ? (
            <div className="text-left flex-shrink-0">
              <span className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 tabular-nums shadow-sm">
                {ui.createdAtLabel}
              </span>
            </div>
          ) : null}
        </div>

        <div className="relative my-4 h-px bg-gradient-to-l from-transparent via-slate-200 to-transparent" />

        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={metaChip}>{'دوره ' + ui.academicYearLabel}</span>
            <span className={metaChip}>
              {'سقف ' + asaRegionFa(ui.hourCapTotal) + ' ساعت'}
            </span>
            <span className={metaChipAccent}>
              {'تخصیص ' + asaRegionFa(ui.hourCapAllocated) + ' ساعت'}
            </span>
            <span className={metaChip}>{asaRegionFa(ui.staffCount) + ' نفر'}</span>
            {ui.hourCapRemaining !== 0 ? (
              <span className={metaChip}>
                {'باقی‌مانده ' + asaRegionFa(ui.hourCapRemaining) + ' ساعت'}
              </span>
            ) : null}
            {ui.trackingCode ? (
              <span className={metaChip + ' tabular-nums'}>
                {'پیگیری ' + asaRegionFa(ui.trackingCode)}
              </span>
            ) : null}
          </div>
          <Btn
            size="sm"
            variant="outline"
            icon="visibility"
            onClick={function (e) {
              if (e && e.stopPropagation) e.stopPropagation();
              openDetail(ui.id);
            }}
          >
            مشاهده پرونده
          </Btn>
        </div>
      </article>
    );
  }

  /** نمای جعبه‌ای — تایل عمودی جدا از کارت افقی پیش‌فرض */
  function renderBoxCard(ui) {
    return (
      <article
        key={ui.id}
        className={
          'flex h-full flex-col rounded-2xl border p-4 text-right transition-all shadow-sm min-w-0 ' +
          (ui.isInbox
            ? 'border-orange-100 bg-gradient-to-b from-orange-50/50 via-white to-white hover:border-orange-200'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50')
        }
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
              {ui.schoolLabel}
            </h3>
            <p className="mt-1 text-[11px] text-slate-500">تخصیص عوامل اداری</p>
          </div>
          <span className={'table-chip flex-shrink-0 ' + ui.approvalChipClass}>{ui.statusLabel}</span>
        </div>

        <p className="mt-2 text-[11px] text-slate-600 leading-5 line-clamp-2 break-words">
          {ui.placeLabel}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-2 py-2.5 text-center">
            <p className="text-[10px] font-medium text-slate-500">سقف</p>
            <p className="mt-1 text-base font-black tabular-nums text-slate-900 leading-none">
              {asaRegionFa(ui.hourCapTotal)}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">ساعت</p>
          </div>
          <div className="rounded-xl border border-orange-200/80 bg-orange-50/60 px-2 py-2.5 text-center">
            <p className="text-[10px] font-medium text-orange-700">تخصیص</p>
            <p className="mt-1 text-base font-black tabular-nums text-orange-900 leading-none">
              {asaRegionFa(ui.hourCapAllocated)}
            </p>
            <p className="mt-1 text-[10px] text-orange-600/80">ساعت</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-2 py-2.5 text-center">
            <p className="text-[10px] font-medium text-slate-500">نفرات</p>
            <p className="mt-1 text-base font-black tabular-nums text-slate-900 leading-none">
              {asaRegionFa(ui.staffCount)}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">نفر</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="table-chip border border-slate-200 bg-slate-50 text-slate-700">
            {'دوره ' + ui.academicYearLabel}
          </span>
          {ui.trackingCode ? (
            <span className="table-chip border border-slate-200 bg-slate-50 text-slate-700 tabular-nums">
              {asaRegionFa(ui.trackingCode)}
            </span>
          ) : null}
        </div>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-slate-100">
          <span className="text-[11px] text-slate-500 tabular-nums">
            {ui.createdAtLabel && ui.createdAtLabel !== '—' ? ui.createdAtLabel : '—'}
          </span>
          <Btn
            size="sm"
            variant="outline"
            icon="visibility"
            onClick={function (e) {
              if (e && e.stopPropagation) e.stopPropagation();
              openDetail(ui.id);
            }}
          >
            مشاهده
          </Btn>
        </div>
      </article>
    );
  }

  // ---------- جزئیات پرونده ----------
  if (selectedId) {
    var lines = detail && Array.isArray(detail.adminStaffLines) ? detail.adminStaffLines : [];
    var canAct = canWrite && detail && String(detail.workflowStatus || '') === 'submitted_to_region';
    var detailTone = asaRegionDecisionTone(detail && detail.workflowStatus, canAct);
    var detailCapTotal = Number((detail && detail.hourCapTotal) || 0);
    var detailCapAllocated = Number((detail && detail.hourCapAllocated) || 0);
    var detailRemaining = Math.round((detailCapTotal - detailCapAllocated) * 100) / 100;
    var detailPlace =
      [detail && detail.province, detail && detail.region].filter(Boolean).join(' — ') || '—';
    var detailCreated = asaRegionFmtDateTime((detail && detail.createdAt) || '');
    var detailTracking = String((detail && detail.trackingCode) || '').trim();

    return (
      <div className="space-y-4 fade-in" dir="rtl">
        <LegacyModuleReadOnlyBanner route="admin-staff-region-review" user={currentUser} />

        <Btn
          variant="secondary"
          size="sm"
          icon="arrow_forward"
          onClick={function () {
            backToList(false);
          }}
        >
          بازگشت به کارتابل
        </Btn>

        {asaStaffHourCapReviewAlert(detail)}

        <section className="relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 shadow-sm">
          <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base md:text-lg font-bold text-slate-900">
                جزئیات تخصیص عوامل اداری
              </h2>
              <p className="text-[11px] text-[var(--text-soft)] mt-0.5">
                پیشنهاد مدرسه را بررسی کنید؛ با تأیید، ساعت‌ها و عوامل اداری در سامانه ثبت نهایی می‌شوند و با بازگشت با دلیل به مدرسه می‌رسند.
              </p>
            </div>
            {detail ? (
              <span className={'table-chip ' + detailTone.chipClass}>
                {asaRegionWorkflowLabel(detail.workflowStatus)}
              </span>
            ) : null}
          </div>
        </section>

        {detailLoading ? (
          <p className="text-sm text-slate-500">در حال بارگذاری جزئیات…</p>
        ) : !detail ? (
          <EmptyState
            icon="error"
            title="پرونده بارگذاری نشد"
            description="ممکن است پرونده حذف شده یا خارج از محدوده شما باشد."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {renderDetailField('school', 'مدرسه', detail.school || '—')}
              {renderDetailField('map', 'استان / منطقه', detailPlace)}
              {renderDetailField(
                'calendar_month',
                'دوره تحصیلی',
                asaRegionFa(detail.academicYear || '—'),
              )}
              {renderDetailField(
                'timelapse',
                'سقف کل',
                asaRegionFa(detailCapTotal) + ' ساعت',
              )}
              {renderDetailField(
                'schedule',
                'تخصیص‌یافته',
                asaRegionFa(detailCapAllocated) + ' ساعت',
              )}
              {renderDetailField(
                'hourglass_empty',
                'باقی‌مانده',
                asaRegionFa(detailRemaining) + ' ساعت',
              )}
              {renderDetailField('groups', 'تعداد نفرات', asaRegionFa(lines.length) + ' نفر')}
              {renderDetailField(
                'flag',
                'وضعیت',
                React.createElement(
                  Badge,
                  { variant: detailTone.badgeVariant },
                  asaRegionWorkflowLabel(detail.workflowStatus),
                ),
              )}
              {renderDetailField(
                'tag',
                'کد پیگیری',
                detailTracking ? asaRegionFa(detailTracking) : '—',
              )}
              {renderDetailField(
                'event',
                'تاریخ ثبت',
                detailCreated && detailCreated !== '—' ? detailCreated : '—',
              )}
            </div>

            <Card title={'جدول ساعات پیشنهادی (' + asaRegionFa(lines.length) + ' نفر)'} padding={false}>
              {(function () {
                var lead = typeof hrmUnbackedPeopleLead === 'function' ? hrmUnbackedPeopleLead(lines) : '';
                if (!lead || typeof hrmWageWarningBanner !== 'function') return null;
                return <div className="p-4 pb-0">{hrmWageWarningBanner(lead)}</div>;
              })()}
              {!lines.length ? (
                <p className="text-sm text-slate-500 p-4">ردیفی ثبت نشده است.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table w-full min-w-[36rem] text-sm">
                    <thead>
                      <tr>
                        <th className="text-right">نام</th>
                        <th className="text-right">کد ملی</th>
                        <th className="text-right">سمت</th>
                        <th className="text-right">ساعت تخصیصی</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map(function (line, idx) {
                        var name = String(
                          (line && (line.displayName || line.fullName || line.name)) || '',
                        ).trim();
                        var national =
                          (line &&
                            (line.nationalId || line.national_id || line.nationalCode || line.natCode)) ||
                          '';
                        return (
                          <tr key={String(line.personnel_id || line.personnelId || idx)}>
                            <td className="font-medium">
                              {name || '—'}
                              {typeof rosterOriginNote === 'function' ? rosterOriginNote(line) : null}
                            </td>
                            <td className="min-w-[8rem]">{asaRegionNationalId(national)}</td>
                            <td>{asaRegionPositionLabel(line)}</td>
                            <td className="tabular-nums font-semibold">
                              {asaRegionFa(line.allocated_hours || line.allocatedHours || 0)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {detail.regionComment ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                <div className="font-medium">آخرین توضیح منطقه</div>
                <div className="mt-1">{detail.regionComment}</div>
              </div>
            ) : null}

            {canAct ? (
              <Card title="ثبت تصمیم کارشناس منطقه" padding>
                <div className="flex flex-col-reverse sm:flex-row gap-2">
                  <Btn
                    variant="secondary"
                    icon="undo"
                    className="flex-1 w-full justify-center"
                    onClick={openReturnPopup}
                    disabled={busy}
                  >
                    بازگشت جهت اصلاح
                  </Btn>
                  <Btn
                    variant="success"
                    icon="check_circle"
                    className="flex-1 w-full justify-center"
                    onClick={function () {
                      decide('APPROVE');
                    }}
                    disabled={busy}
                  >
                    {busy ? 'در حال ثبت…' : 'تأیید و ثبت نهایی'}
                  </Btn>
                </div>
              </Card>
            ) : (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-slate-600">
                این پرونده در وضعیت «{asaRegionWorkflowLabel(detail.workflowStatus)}» است و فعلاً قابل اقدام نیست.
              </div>
            )}

            <Card title="گردش کار" padding={true} subtitle="مدیر هنرستان → کارشناس منطقه">
              <div
                className="internship-staff-assignment-flow-timeline-embed min-h-[8rem]"
                data-staff-assignment-profile-id={String(selectedId)}
              />
            </Card>
          </>
        )}

        {returnPopup.open ? (
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-3 sm:p-4"
            style={{ zIndex: 'var(--z-layout-overlay)' }}
            onClick={function (e) {
              if (e.target === e.currentTarget) closeReturnPopup();
            }}
          >
            <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-white shadow-2xl overflow-hidden slide-up">
              <div className="px-4 py-3 border-b border-[var(--border)] bg-slate-50 flex items-center justify-between">
                <div className="font-bold text-slate-800 text-sm">بازگشت جهت اصلاح</div>
                <button
                  type="button"
                  onClick={closeReturnPopup}
                  className="focus-ring w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center"
                  aria-label="بستن"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>
              <div className="p-4 space-y-3">
                <p className="text-sm text-slate-600">دلیل بازگشت برای اصلاح را بنویسید:</p>
                <textarea
                  value={returnPopup.note}
                  onChange={function (e) {
                    var value = e.target.value;
                    setReturnPopup(function (prev) {
                      return Object.assign({}, prev, { note: value });
                    });
                  }}
                  placeholder="توضیحات اصلاح را بنویسید…"
                  className="focus-ring w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm resize-none outline-none bg-white"
                  rows={4}
                  maxLength={400}
                  disabled={busy}
                />
                <div className="flex items-center justify-end gap-2">
                  <Btn variant="secondary" onClick={closeReturnPopup} disabled={busy}>
                    انصراف
                  </Btn>
                  <Btn variant="outline" onClick={submitReturnPopup} disabled={busy}>
                    {busy ? 'در حال ثبت…' : 'ثبت بازگشت'}
                  </Btn>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  // ---------- فهرست کارتابل ----------
  return (
    <div className="space-y-4 fade-in" dir="rtl">
      <LegacyModuleReadOnlyBanner route="admin-staff-region-review" user={currentUser} />

      <section className="relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 shadow-sm">
        <div className="pointer-events-none absolute -top-8 right-10 h-20 w-20 rounded-full bg-[var(--primary)]/8 blur-2xl" />
        <div className="relative flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3 min-w-0 text-right">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border)] bg-white text-[var(--primary)] shadow-sm flex-shrink-0">
              <span className="material-symbols-outlined text-[18px] leading-none">groups</span>
            </span>
            <div className="min-w-0">
              <h2 className="text-base md:text-lg font-bold text-slate-900 truncate">
                بررسی و تأیید نیروی اداری
              </h2>
              <p className="text-[11px] text-[var(--text-soft)] mt-0.5 truncate">
                کارتابل کارشناس منطقه برای تخصیص ساعات اداری مدارس
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap text-xs font-semibold text-[var(--text-soft)]">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1">
              <span className="material-symbols-outlined text-[14px] leading-none text-[var(--primary)]">
                move_to_inbox
              </span>
              {asaRegionFa(inboxItems.length) + ' ورودی'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1">
              <span className="material-symbols-outlined text-[14px] leading-none text-[var(--primary)]">
                outbox
              </span>
              {asaRegionFa(outboxItems.length) + ' خروجی'}
            </span>
          </div>
        </div>
      </section>

      <section className="space-y-2.5">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'inbox', label: 'صندوق ورودی', count: inboxItems.length, icon: 'move_to_inbox' },
            { key: 'outbox', label: 'صندوق خروجی', count: outboxItems.length, icon: 'outbox' },
          ].map(function (tab) {
            var isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={function () {
                  setActiveTab(tab.key);
                }}
                className={
                  'inline-flex items-center gap-2 rounded-full border px-3 py-2 text-right transition-all ' +
                  (isActive
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm'
                    : 'border-[var(--border)] bg-white text-slate-700 hover:border-[var(--border-strong)] hover:bg-[var(--surface-soft)]')
                }
              >
                <span
                  className={
                    'inline-flex h-7 w-7 items-center justify-center rounded-full flex-shrink-0 ' +
                    (isActive
                      ? 'bg-white text-[var(--primary)] border border-[var(--border)]'
                      : 'bg-[var(--surface-soft)] text-[var(--text-soft)] border border-transparent')
                  }
                >
                  <span className="material-symbols-outlined text-[15px] leading-none">{tab.icon}</span>
                </span>
                <span className="text-sm font-semibold">{tab.label}</span>
                <span
                  className={
                    'inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ' +
                    (isActive
                      ? 'bg-white text-[var(--primary)]'
                      : 'bg-[var(--surface-soft)] text-[var(--text-soft)]')
                  }
                >
                  {asaRegionFa(tab.count)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-between gap-3 flex-wrap rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm">
        <div className="text-xs text-slate-500">
          {visible.length
            ? 'نمایش ' + asaRegionFa(visible.length) + ' پرونده'
            : 'موردی برای نمایش یافت نشد'}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {DISPLAY_MODES.map(function (item) {
            var isActive = displayMode === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={function () {
                  setDisplayModeByTab(function (prev) {
                    var next = Object.assign({}, prev);
                    next[activeTab] = item.key;
                    return next;
                  });
                }}
                className={
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ' +
                  (isActive
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'border-[var(--border)] bg-white text-slate-600 hover:bg-[var(--surface-soft)]')
                }
              >
                <span className="material-symbols-outlined text-base leading-none">{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <Card padding={false}>
        <div className="p-4">
          {loading ? (
            <p className="text-sm text-slate-500">در حال بارگذاری کارتابل…</p>
          ) : visible.length === 0 ? (
            <EmptyState
              icon="groups"
              title={
                activeTab === 'inbox'
                  ? 'پرونده‌ای در صندوق ورودی نیست'
                  : 'پرونده‌ای در صندوق خروجی نیست'
              }
              description={
                activeTab === 'inbox'
                  ? 'هنوز تخصیص عوامل اداری از مدارس برای بررسی ارسال نشده است.'
                  : 'هنوز تصمیم تأیید یا بازگشتی برای عوامل اداری ثبت نشده است.'
              }
            />
          ) : displayMode === 'table' ? (
            <Table
              columns={[
                {
                  key: 'school',
                  label: 'مدرسه',
                  render: function (_, row) {
                    return <span className="table-cell-title">{row.schoolLabel}</span>;
                  },
                },
                {
                  key: 'place',
                  label: 'استان / منطقه',
                  render: function (_, row) {
                    return <span className="table-cell-muted">{row.placeLabel}</span>;
                  },
                },
                {
                  key: 'year',
                  label: 'دوره',
                  render: function (_, row) {
                    return <span className="table-cell-muted">{row.academicYearLabel}</span>;
                  },
                },
                {
                  key: 'cap',
                  label: 'سقف / تخصیص',
                  render: function (_, row) {
                    return (
                      <span className="table-cell-muted whitespace-nowrap">
                        {asaRegionFa(row.hourCapTotal) +
                          ' / ' +
                          asaRegionFa(row.hourCapAllocated) +
                          ' ساعت'}
                      </span>
                    );
                  },
                },
                {
                  key: 'updated',
                  label: 'به‌روزرسانی',
                  render: function (_, row) {
                    return (
                      <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {row.updatedAtLabel}
                      </span>
                    );
                  },
                },
                {
                  key: 'status',
                  label: 'وضعیت',
                  render: function (_, row) {
                    return (
                      <span className={'table-chip ' + row.approvalChipClass}>
                        {row.statusLabel}
                      </span>
                    );
                  },
                },
                {
                  key: 'open',
                  label: 'اقدامات',
                  sortable: false,
                  render: function (_, row) {
                    return (
                      <Btn
                        size="sm"
                        variant="outline"
                        icon="visibility"
                        onClick={function () {
                          openDetail(row.id);
                        }}
                      >
                        مشاهده
                      </Btn>
                    );
                  },
                },
              ]}
              data={visible}
              emptyMessage="درخواستی برای نمایش وجود ندارد"
            />
          ) : displayMode === 'box' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {visible.map(function (ui) {
                return renderBoxCard(ui);
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map(function (ui) {
                return renderKartablCard(ui);
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
