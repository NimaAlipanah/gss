// ===================== ADMIN STAFF ASSIGNMENT — MANAGER (SCHOOL-LEVEL) =====================

function asaFa(value) {
  if (value == null || value === '') return '—';
  return typeof fa === 'function' ? fa(value) : String(value);
}

/** جمع/گرد کردن ساعت با دقت ۲ رقم — جلوگیری از خطای اعشار JS (مثلاً ۰٫۱+۰٫۲) */
function asaHoursToCents(value) {
  var n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function asaCentsToHours(cents) {
  var c = Math.round(Number(cents) || 0);
  return c / 100;
}

function asaRoundHours(value) {
  return asaCentsToHours(asaHoursToCents(value));
}

function asaFormatHours(value) {
  var n = asaRoundHours(value);
  if (Object.is(n, -0)) n = 0;
  if (Number.isInteger(n)) return String(n);
  return String(n);
}

function asaToFaDigits(value) {
  var s = String(value == null ? '' : value);
  if (typeof Formatters !== 'undefined' && Formatters.toPersianDigits) {
    return Formatters.toPersianDigits(s);
  }
  return s.replace(/\d/g, function (d) {
    return '۰۱۲۳۴۵۶۷۸۹'[Number(d)];
  });
}

function asaToEnDigits(value) {
  var s = String(value == null ? '' : value);
  if (typeof Formatters !== 'undefined' && Formatters.toEnglishDigits) {
    return Formatters.toEnglishDigits(s);
  }
  return s
    .replace(/[۰-۹]/g, function (d) {
      return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    })
    .replace(/[٠-٩]/g, function (d) {
      return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    });
}

/** نمایش کد ملی با ارقام فارسی و تراز راست در جدول RTL */
function asaNationalIdDisplay(value) {
  var raw = asaToEnDigits(value).replace(/\D/g, '');
  if (!raw) return '—';
  // همیشه با نگاشت محلی — وابسته به Formatters نباش
  return String(raw).replace(/\d/g, function (d) {
    return '۰۱۲۳۴۵۶۷۸۹'[Number(d)] || d;
  });
}

/** سلول/متن کد ملی: ترتیب ارقام درست + چسبیده به راست ستون در UI راست‌به‌چپ */
function asaNationalIdCell(value, className) {
  var display = asaNationalIdDisplay(value);
  return React.createElement(
    'span',
    {
      className: String(className || '') + ' inline-block w-full tabular-nums tracking-wide',
      dir: 'ltr',
      style: {
        unicodeBidi: 'isolate',
        direction: 'ltr',
        textAlign: 'right',
        width: '100%',
      },
    },
    display,
  );
}

var ASA_POSITION_LABELS_FA = {
  MANAGER: 'مدیر',
  DEPUTY_TECHNICAL: 'معاون فنی',
  DEPUTY_EDUCATIONAL: 'معاون آموزشی',
  DEPUTY_EXECUTIVE: 'معاون اجرایی',
  DEPUTY: 'معاون',
  DEPARTMENT_HEAD: 'سرپرست',
  JANITOR: 'خدمتگزار',
  ADMINISTRATIVE: 'عامل اداری',
};

var ASA_INDIVIDUAL_CAP_DEFAULT = 146;

function asaPositionLabel(line) {
  var label = String((line && (line.personnelPositionLabel || line.personnel_position_label)) || '').trim();
  if (label && /[\u0600-\u06FF]/.test(label)) return label;
  if (label === 'مشخص نشده') return label;
  return 'مشخص نشده';
}

function asaWorkflowLabel(status) {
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
  return map[String(status || '')] || status || '—';
}

function asaWorkflowBadgeVariant(status, hasAssignment) {
  if (!hasAssignment) return 'default';
  var st = String(status || '');
  if (st === 'region_approved' || st === 'hrm_approved_locked' || st === 'submitted_to_hrm') return 'success';
  if (st === 'region_returned' || st === 'region_rejected' || st === 'hrm_rejected') return 'danger';
  if (st === 'submitted_to_region') return 'warning';
  if (st === 'admin_draft' || st === 'eligible') return 'info';
  return 'default';
}

function asaDetailField(key, label, value) {
  return React.createElement(
    'div',
    {
      key: key,
      className: 'rounded-lg bg-white/90 border border-slate-100 px-3 py-2.5',
    },
    React.createElement('div', { className: 'text-[11px] text-slate-500' }, label),
    React.createElement(
      'div',
      {
        className: 'font-semibold text-slate-900 mt-0.5 break-words text-sm',
        title: String(value == null || value === '' ? '—' : value),
      },
      value == null || value === '' ? '—' : value,
    ),
  );
}

/**
 * کارتابل تخصیص عوامل اداری «یک‌بار به‌ازای دوره تحصیلی / آموزشگاه»
 * — ابتدا انتخاب دوره تحصیلی (ضمن‌سال + تابستان همان سال)
 * — جدول خالی + جستجو/افزودن
 * — سقف کل از فرمول دانش‌آموز داخل×۰٫۹ + خارج×۱٫۱۵
 * — سقف فردی ۱۴۶
 */
function AdminStaffAssignmentManagerPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });

  function readAcademicYearFromHash() {
    try {
      var hash = String((typeof window !== 'undefined' && window.location && window.location.hash) || '');
      var qIndex = hash.indexOf('?');
      if (qIndex < 0) return '';
      var params = new URLSearchParams(hash.slice(qIndex + 1));
      return String(params.get('academicYear') || '').trim();
    } catch (_e) {
      return '';
    }
  }

  function writeAcademicYearToHash(ay) {
    try {
      if (typeof window === 'undefined' || !window.location) return;
      var base =
        String(window.location.hash || '#/admin-staff-assignment-form').split('?')[0] ||
        '#/admin-staff-assignment-form';
      if (!ay) {
        window.history.replaceState(null, '', base);
        return;
      }
      window.history.replaceState(null, '', base + '?academicYear=' + encodeURIComponent(ay));
    } catch (_e) {
      /* ignore */
    }
  }

  var _periods = React.useState([]);
  var periods = _periods[0];
  var setPeriods = _periods[1];
  var _academicYear = React.useState(function () {
    return readAcademicYearFromHash();
  });
  var academicYear = _academicYear[0];
  var setAcademicYear = _academicYear[1];
  var _profile = React.useState(null);
  var profile = _profile[0];
  var setProfile = _profile[1];
  var _summary = React.useState(null);
  var summary = _summary[0];
  var setSummary = _summary[1];
  var _catalog = React.useState([]);
  var catalog = _catalog[0];
  var setCatalog = _catalog[1];
  var _tableRows = React.useState([]);
  var tableRows = _tableRows[0];
  var setTableRows = _tableRows[1];
  var _search = React.useState('');
  var search = _search[0];
  var setSearch = _search[1];
  var _pickerOpen = React.useState(false);
  var pickerOpen = _pickerOpen[0];
  var setPickerOpen = _pickerOpen[1];
  var _pickerSelected = React.useState({});
  var pickerSelected = _pickerSelected[0];
  var setPickerSelected = _pickerSelected[1];
  var _loadingPeriods = React.useState(true);
  var loadingPeriods = _loadingPeriods[0];
  var setLoadingPeriods = _loadingPeriods[1];
  var _loading = React.useState(false);
  var loading = _loading[0];
  var setLoading = _loading[1];
  var _saving = React.useState(false);
  var saving = _saving[0];
  var setSaving = _saving[1];
  var _submitting = React.useState(false);
  var submitting = _submitting[0];
  var setSubmitting = _submitting[1];
  var _revisionModal = React.useState({
    open: false,
    reason: '',
    guidance: '',
    submitting: false,
  });
  var revisionModal = _revisionModal[0];
  var setRevisionModal = _revisionModal[1];

  var canWrite =
    legacyCanRenderWriteActions('hr_management', currentUser) ||
    legacyCanRenderWriteActions('hr', currentUser);

  var isReturned = profile && String(profile.workflowStatus || '') === 'region_returned';
  var isPendingRegionEditable =
    profile &&
    String(profile.workflowStatus || '') === 'submitted_to_region' &&
    !String(profile.regionDecision || '').trim();
  var isLocked =
    profile &&
    !isReturned &&
    !isPendingRegionEditable &&
    (String(profile.workflowStatus || '') === 'region_approved' ||
      String(profile.workflowStatus || '') === 'submitted_to_hrm' ||
      String(profile.workflowStatus || '') === 'hrm_approved_locked' ||
      (!!String(profile.regionDecision || '').trim() &&
        String(profile.workflowStatus || '') === 'submitted_to_region'));
  var postCompletion = profile && profile.postCompletion;
  var canRequestRevision =
    canWrite &&
    isLocked &&
    postCompletion &&
    postCompletion.canRequestRevision &&
    postCompletion.canRequestRevision.allowed === true;
  var revisionOpen =
    (profile &&
      profile.formData &&
      profile.formData.postApprovalRevision &&
      profile.formData.postApprovalRevision.active === true) ||
    (postCompletion && postCompletion.lifecycle === 'revision_open');

  var individualCap = asaRoundHours(
    Number((summary && summary.individualHourCap) || ASA_INDIVIDUAL_CAP_DEFAULT) || ASA_INDIVIDUAL_CAP_DEFAULT,
  );
  var capTotal = asaRoundHours(
    Number((summary && summary.hourCapTotal) || (profile && profile.hourCapTotal) || 0),
  );
  var capInside = asaRoundHours(
    Number((summary && summary.hourCapInside) || (profile && profile.hourCapInside) || 0),
  );
  var capOutside = asaRoundHours(
    Number((summary && summary.hourCapOutside) || (profile && profile.hourCapOutside) || 0),
  );
  var studentsInside = Number((summary && summary.studentCountInside) || 0);
  var studentsOutside = Number((summary && summary.studentCountOutside) || 0);

  function totalHours() {
    var cents = (tableRows || []).reduce(function (sum, row) {
      return sum + asaHoursToCents(row.allocatedHours);
    }, 0);
    return asaCentsToHours(cents);
  }

  var allocated = totalHours();
  var remaining = asaCentsToHours(
    Math.max(0, asaHoursToCents(capTotal) - asaHoursToCents(allocated)),
  );

  function mergeFromProfile(full, personnelRows) {
    var existing = Array.isArray(full && full.adminStaffLines) ? full.adminStaffLines : [];
    if (!existing.length) return [];
    var byId = {};
    (personnelRows || []).forEach(function (p) {
      byId[String(p.personnelId || p.id)] = p;
    });
    return existing.map(function (row) {
      var pid = String(row.personnel_id || row.personnelId);
      var p = byId[pid] || {};
      return {
        personnelId: pid,
        personnelPosition: row.personnel_position || row.personnelPosition || p.personnelPosition || 'ADMINISTRATIVE',
        personnelPositionLabel:
          p.personnelPositionLabel ||
          asaPositionLabel({
            personnelPosition: row.personnel_position || row.personnelPosition,
            personnelPositionLabel: row.personnelPositionLabel,
          }),
        allocatedHours: asaRoundHours(row.allocated_hours || row.allocatedHours),
        employeeId: row.employee_id || row.employeeId || p.employeeId || '',
        displayName: p.displayName || p.fullName || row.displayName || pid,
        nationalId: p.nationalId || row.nationalId || '',
        source: p.source || row.source || '',
        hrmBacked: (p.managerGrantActive === true || row.managerGrantActive === true)
          ? true
          : (row.hrmBacked === false || p.hrmBacked === false ? false : true),
        managerGrantActive: p.managerGrantActive === true || row.managerGrantActive === true || row.manualRosterAdd === true,
        hrmSignificationHours:
          p.hrmSignificationHours || row.hrmSignificationHours || row.hrm_signification_hours || null,
      };
    });
  }

  function loadPeriods() {
    if (typeof StaffAssignmentFlowApi === 'undefined' || typeof StaffAssignmentFlowApi.listAcademicPeriods !== 'function') {
      setLoadingPeriods(false);
      Actions.showToast('سرویس تخصیص عوامل اداری در دسترس نیست.', 'error');
      return;
    }
    setLoadingPeriods(true);
    StaffAssignmentFlowApi.listAcademicPeriods()
      .then(function (rows) {
        var list = Array.isArray(rows) ? rows : [];
        setPeriods(list);
        var fromHash = readAcademicYearFromHash();
        if (fromHash) {
          var hit = list.find(function (p) {
            return String(p.academicYear || '') === fromHash;
          });
          if (hit) {
            setAcademicYear(String(hit.academicYear));
            return;
          }
        }
        if (list.length === 1) {
          setAcademicYear(String(list[0].academicYear || ''));
        }
      })
      .catch(function (err) {
        Actions.showToast(err.message || 'خطا در بارگذاری دوره‌های تحصیلی', 'error');
      })
      .finally(function () {
        setLoadingPeriods(false);
      });
  }

  function reload(ayOverride) {
    var ay = String(ayOverride != null ? ayOverride : academicYear || '').trim();
    if (!ay) {
      setProfile(null);
      setSummary(null);
      setTableRows([]);
      setLoading(false);
      return;
    }
    if (typeof StaffAssignmentFlowApi === 'undefined') {
      setLoading(false);
      return;
    }
    setLoading(true);
    writeAcademicYearToHash(ay);
    StaffAssignmentFlowApi.ensureSchoolProfile(ay)
      .then(function (prof) {
        setProfile(prof);
        var profileId = String(prof.id || '');
        if (!profileId) return null;
        return Promise.all([
          StaffAssignmentFlowApi.loadSummary(profileId),
          StaffAssignmentFlowApi.loadAdministrativePersonnel(),
          StaffAssignmentFlowApi.loadProfile(profileId),
        ]).then(function (parts) {
          setSummary(parts[0] || null);
          var personnel = Array.isArray(parts[1]) ? parts[1] : [];
          setCatalog(personnel);
          var full = parts[2] || prof;
          var lockedStatus =
            full &&
            (String(full.workflowStatus || '') === 'region_approved' ||
              String(full.workflowStatus || '') === 'submitted_to_hrm' ||
              String(full.workflowStatus || '') === 'hrm_approved_locked');
          if (
            lockedStatus &&
            !full.postCompletion &&
            typeof StaffAssignmentFlowApi.loadPostCompletion === 'function'
          ) {
            return StaffAssignmentFlowApi.loadPostCompletion(profileId)
              .then(function (pc) {
                full.postCompletion = pc || full.postCompletion;
                if (pc && pc.latestSnapshotVersion != null) {
                  full.latestSnapshotVersion = pc.latestSnapshotVersion;
                }
                if (pc && pc.canRequestRevision) {
                  full.canRequestStaffRevision = pc.canRequestRevision.allowed === true;
                }
                setProfile(full);
                setTableRows(mergeFromProfile(full, personnel));
              })
              .catch(function () {
                setProfile(full);
                setTableRows(mergeFromProfile(full, personnel));
              });
          }
          setProfile(full);
          setTableRows(mergeFromProfile(full, personnel));
        });
      })
      .catch(function (err) {
        Actions.showToast(err.message || 'خطا در بارگذاری تخصیص عوامل اداری', 'error');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(function () {
    loadPeriods();
  }, []);

  React.useEffect(function () {
    if (!academicYear) {
      setProfile(null);
      setSummary(null);
      setTableRows([]);
      return;
    }
    reload(academicYear);
  }, [academicYear]);

  function selectAcademicYear(ay) {
    var next = String(ay || '').trim();
    if (next === String(academicYear || '')) {
      reload(next);
      return;
    }
    setAcademicYear(next);
  }

  var selectedPeriod = (periods || []).find(function (p) {
    return String(p.academicYear || '') === String(academicYear || '');
  });

  var searchNeedle = String(search || '').trim().toLowerCase();
  var inTableIds = {};
  (tableRows || []).forEach(function (row) {
    inTableIds[String(row.personnelId)] = true;
  });
  var pickerHits = !(catalog || []).length
    ? []
    : (catalog || [])
        .filter(function (p) {
          if (!searchNeedle) return true;
          var hay = [p.displayName, p.fullName, p.nationalId, p.personnelPositionLabel, p.personnelPosition]
            .map(function (x) { return String(x || '').toLowerCase(); })
            .join(' ');
          return hay.indexOf(searchNeedle) >= 0;
        })
        .slice(0, 80);
  var pickerSelectedCount = Object.keys(pickerSelected || {}).filter(function (id) {
    return pickerSelected[id];
  }).length;

  function openStaffPicker() {
    if (!canWrite || isLocked) return;
    if (!(catalog || []).length) {
      Actions.showToast(
        'فهرست عوامل اداری این مدرسه خالی است. ابتدا مدیریت نیروی انسانی را بررسی کنید.',
        'warning',
      );
      return;
    }
    var initial = {};
    (tableRows || []).forEach(function (row) {
      initial[String(row.personnelId)] = true;
    });
    setPickerSelected(initial);
    setSearch('');
    setPickerOpen(true);
  }

  function togglePickerPerson(personnelId) {
    var pid = String(personnelId || '');
    if (!pid) return;
    setPickerSelected(function (prev) {
      var next = Object.assign({}, prev || {});
      if (next[pid]) delete next[pid];
      else next[pid] = true;
      return next;
    });
  }

  function confirmStaffPicker() {
    var selectedIds = Object.keys(pickerSelected || {}).filter(function (id) {
      return pickerSelected[id];
    });
    if (!selectedIds.length) {
      Actions.showToast('حداقل یک عامل اداری را انتخاب کنید.', 'warning');
      return;
    }
    var byId = {};
    (catalog || []).forEach(function (p) {
      byId[String(p.personnelId || p.id)] = p;
    });
    var existingById = {};
    (tableRows || []).forEach(function (row) {
      existingById[String(row.personnelId)] = row;
    });
    var nextRows = selectedIds
      .map(function (pid) {
        if (existingById[pid]) return existingById[pid];
        var person = byId[pid];
        if (!person) return null;
        return {
          personnelId: pid,
          personnelPosition: person.personnelPosition || 'ADMINISTRATIVE',
          personnelPositionLabel: person.personnelPositionLabel || asaPositionLabel(person),
          allocatedHours: 0,
          employeeId: person.employeeId || '',
          displayName: person.displayName || person.fullName || pid,
          nationalId: person.nationalId || '',
          source: person.source || '',
          hrmBacked: person.managerGrantActive === true ? true : person.hrmBacked !== false,
          managerGrantActive: person.managerGrantActive === true,
        };
      })
      .filter(Boolean);
    setTableRows(nextRows);
    setPickerOpen(false);
    Actions.showToast(
      asaFa(nextRows.length) + ' نفر برای تخصیص ساعت انتخاب شد.',
      'success',
    );
  }

function parseHoursInput(raw) {
  var s = asaToEnDigits(raw).replace(/[^\d.]/g, '');
  var firstDot = s.indexOf('.');
  if (firstDot >= 0) {
    var intPart = s.slice(0, firstDot);
    var decPart = s
      .slice(firstDot + 1)
      .replace(/\./g, '')
      .slice(0, 2);
    s = intPart + '.' + decPart;
  }
  if (s === '' || s === '.') return { text: s, value: 0 };
  var n = Number(s);
  if (!Number.isFinite(n) || n < 0) n = 0;
  n = asaRoundHours(n);
  if (n > individualCap) {
    n = individualCap;
    s = asaFormatHours(individualCap);
  }
  return { text: s, value: n };
}

  function hoursFieldDisplay(row) {
    var canonical =
      row.hoursText != null
        ? String(row.hoursText)
        : Number(row.allocatedHours) > 0
          ? asaFormatHours(row.allocatedHours)
          : '';
    return canonical ? asaToFaDigits(canonical) : '';
  }

  function togglePickerAllVisible(selectAll) {
    setPickerSelected(function (prev) {
      var next = Object.assign({}, prev || {});
      (pickerHits || []).forEach(function (p) {
        var pid = String(p.personnelId || p.id);
        if (!pid) return;
        if (selectAll) next[pid] = true;
        else delete next[pid];
      });
      return next;
    });
  }

  function updateRow(personnelId, patch) {
    setTableRows(function (prev) {
      return (prev || []).map(function (row) {
        if (String(row.personnelId) !== String(personnelId)) return row;
        return Object.assign({}, row, patch);
      });
    });
  }

  function removeRow(personnelId) {
    if (!canWrite || isLocked) return;
    setTableRows(function (prev) {
      return (prev || []).filter(function (row) {
        return String(row.personnelId) !== String(personnelId);
      });
    });
  }

  function validateBeforeSubmit(requireHours) {
    var rows = tableRows || [];
    var activeRows = requireHours
      ? rows.filter(function (row) {
          return Number(row.allocatedHours) > 0;
        })
      : rows;
    if (requireHours && !activeRows.length) {
      Actions.showToast('حداقل برای یک عامل اداری ساعت بزرگ‌تر از صفر وارد کنید.', 'warning');
      return false;
    }
    if (!requireHours && !rows.length) {
      Actions.showToast('حداقل یک عامل اداری را از فهرست به جدول اضافه کنید.', 'warning');
      return false;
    }
    var sumCents = 0;
    for (var i = 0; i < activeRows.length; i += 1) {
      var hours = asaRoundHours(activeRows[i].allocatedHours);
      if (hours > individualCap) {
        Actions.showToast(
          'حداکثر تخصیص ساعت به هر نفر ' + asaFa(individualCap) + ' ساعت است.',
          'error',
        );
        return false;
      }
      sumCents += asaHoursToCents(hours);
    }
    var sum = asaCentsToHours(sumCents);
    if (capTotal > 0 && sumCents > asaHoursToCents(capTotal)) {
      Actions.showToast(
        'مجموع ساعات جدول (' +
          asaFa(sum) +
          ') از سقف کل دوره (' +
          asaFa(capTotal) +
          ') بیشتر است.',
        'error',
      );
      return false;
    }
    return true;
  }

  function buildPayload(extra) {
    return Object.assign(
      {
        profileId: profile && profile.id,
        adminStaffTable: (tableRows || [])
          .filter(function (row) {
            return asaRoundHours(row.allocatedHours) > 0;
          })
          .map(function (row) {
            return {
              personnelId: row.personnelId,
              personnelPosition: row.personnelPosition,
              employeeId: row.employeeId || '',
              allocatedHours: asaRoundHours(row.allocatedHours),
              selected: true,
            };
          }),
      },
      extra || {},
    );
  }

  function handleSave() {
    if (!canWrite || isLocked || !profile || !profile.id) return;
    if (!validateBeforeSubmit(false)) return;
    setSaving(true);
    StaffAssignmentFlowApi.saveProfile(profile.id, buildPayload({ saveMode: 'draft' }))
      .then(function (updated) {
        if (updated) setProfile(updated);
        Actions.showToast(
          isPendingRegionEditable ? 'اصلاحات ذخیره شد.' : 'پیش\u200cنویس ذخیره شد.',
          'success',
        );
        reload(academicYear);
      })
      .catch(function (err) {
        Actions.showToast(err.message || 'خطا در ذخیره', 'error');
      })
      .finally(function () {
        setSaving(false);
      });
  }

  function openRevisionModal() {
    if (!canRequestRevision || !profile || !profile.id) return;
    setRevisionModal({
      open: true,
      reason: '',
      guidance:
        (postCompletion && postCompletion.guidance && postCompletion.guidance.edit) ||
        'با تأیید این درخواست، تخصیص ساعت برای اصلاح باز می‌شود. نسخهٔ تأییدشدهٔ قبلی حفظ می‌شود و پس از اصلاح باید دوباره به کارشناس منطقه ارسال کنید.',
      submitting: false,
    });
  }

  function closeRevisionModal() {
    if (revisionModal.submitting) return;
    setRevisionModal({ open: false, reason: '', guidance: '', submitting: false });
  }

  function submitRevisionModal() {
    if (!canRequestRevision || !profile || !profile.id) return;
    var reason = String(revisionModal.reason || '').trim();
    if (reason.length < 3) {
      Actions.showToast('علت باید حداقل ۳ نویسه باشد', 'warning');
      return;
    }
    setRevisionModal(Object.assign({}, revisionModal, { submitting: true }));
    StaffAssignmentFlowApi.requestRevision(profile.id, reason)
      .then(function (data) {
        setRevisionModal({ open: false, reason: '', guidance: '', submitting: false });
        if (data) setProfile(data);
        Actions.showToast((data && data.message) || 'تخصیص برای اصلاح باز شد.', 'success');
        reload(academicYear);
      })
      .catch(function (err) {
        setRevisionModal(Object.assign({}, revisionModal, { submitting: false }));
        Actions.showToast(err.message || 'درخواست ویرایش ناموفق بود', 'error');
      });
  }

  function renderRevisionModal() {
    if (!revisionModal.open) return null;
    return React.createElement(
      Modal,
      {
        open: !!revisionModal.open,
        onClose: closeRevisionModal,
        title: 'ویرایش تخصیص ساعت پس از تأیید',
        size: 'md',
        footer: React.createElement(
          React.Fragment,
          null,
          React.createElement(
            'button',
            {
              type: 'button',
              disabled: !!revisionModal.submitting,
              onClick: closeRevisionModal,
              className:
                'px-4 py-2 text-sm border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors',
            },
            'انصراف',
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              disabled: !!revisionModal.submitting,
              onClick: submitRevisionModal,
              className:
                'px-4 py-2 text-sm text-white rounded-lg bg-blue-600 hover:bg-blue-700 transition-colors',
            },
            revisionModal.submitting ? 'در حال ثبت...' : 'ادامه و باز کردن ویرایش',
          ),
        ),
      },
      React.createElement(
        'div',
        { className: 'space-y-4' },
        React.createElement(
          'div',
          {
            className:
              'rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-700',
          },
          revisionModal.guidance || '',
        ),
        React.createElement(
          'div',
          null,
          React.createElement(
            'label',
            { className: 'block text-sm font-semibold text-slate-800 mb-1.5' },
            'علت ویرایش (الزامی)',
          ),
          React.createElement('textarea', {
            rows: 4,
            value: revisionModal.reason || '',
            disabled: !!revisionModal.submitting,
            onChange: function (e) {
              setRevisionModal(Object.assign({}, revisionModal, { reason: e.target.value }));
            },
            placeholder: 'مثلاً اصلاح سقف ساعت یا جابه‌جایی عامل اداری…',
            className:
              'w-full rounded-2xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-400',
          }),
          React.createElement(
            'p',
            { className: 'mt-1.5 text-xs text-slate-500' },
            'حداقل ۳ نویسه',
          ),
        ),
      ),
    );
  }

  function handleSubmit() {
    if (!canWrite || isLocked || !profile || !profile.id) return;
    if (!validateBeforeSubmit(true)) return;
    setSubmitting(true);
    StaffAssignmentFlowApi.submitToRegion(profile.id, buildPayload())
      .then(function (updated) {
        if (updated) setProfile(updated);
        Actions.showToast('ثبت شد و برای تأیید کارشناس منطقه ارسال شد.', 'success');
        var profileId = String((updated && updated.id) || (profile && profile.id) || '');
        if (!profileId) return;
        // بعد از submit فقط خلاصه را تازه کن — از ensure کامل و لیست پرسنل پرهیز کن
        return StaffAssignmentFlowApi.loadSummary(profileId).then(function (sum) {
          setSummary(sum || null);
          return StaffAssignmentFlowApi.loadProfile(profileId).then(function (full) {
            if (full) {
              setProfile(full);
              setTableRows(mergeFromProfile(full, catalog));
            }
          });
        });
      })
      .catch(function (err) {
        Actions.showToast(err.message || 'خطا در ارسال', 'error');
      })
      .finally(function () {
        setSubmitting(false);
      });
  }

  return React.createElement(
    'div',
    { className: 'space-y-5 fade-in w-full', dir: 'rtl' },
    LegacyModuleReadOnlyBanner({ route: 'admin-staff-assignment-form', user: currentUser }),
    React.createElement(
      'div',
      { className: 'page-header !mb-1' },
      React.createElement(
        'div',
        null,
        React.createElement('p', { className: 'text-sm font-semibold text-slate-800' }, 'تخصیص عوامل اداری دوره'),
        React.createElement(
          'p',
          { className: 'text-xs text-slate-500 mt-0.5' },
          (profile && profile.school ? profile.school + ' · ' : '') +
            (academicYear ? 'دوره تحصیلی ' + asaFa(academicYear) + ' · ' : '') +
            'یک‌بار برای کل هنرجویان کلاس‌بندی‌شده همان دوره (ضمن‌سال + تابستان)',
        ),
      ),
      React.createElement(
        'div',
        { className: 'page-header-actions' },
        React.createElement(
          Btn,
          {
            variant: 'secondary',
            size: 'sm',
            icon: 'arrow_forward',
            onClick: function () {
              Actions.navigate('admin-staff-assignment');
            },
          },
          'بازگشت',
        ),
      ),
    ),

    React.createElement(
      Card,
      {
        title: 'انتخاب دوره تحصیلی',
        padding: true,
        subtitle: academicYear
          ? 'دوره انتخاب‌شده: ' + asaFa(academicYear)
          : 'یک دوره را برای تخصیص ساعت انتخاب کنید',
      },
      React.createElement(
        'p',
        { className: 'text-xs text-slate-500 mb-4' },
        'برای هر دوره تحصیلی فقط یک پرونده تخصیص ثبت می‌شود. سقف ساعات از مجموع کلاس‌های کلاس‌بندی‌شده همان سال (ضمن‌سال + تابستان) محاسبه می‌گردد.',
      ),
      loadingPeriods
        ? React.createElement('p', { className: 'text-sm text-slate-500' }, 'در حال بارگذاری دوره‌ها…')
        : !(periods || []).length
          ? React.createElement(
              'p',
              { className: 'text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2' },
              'هنوز دوره تحصیلی با کلاس کلاس‌بندی‌شده برای این آموزشگاه یافت نشد. ابتدا کلاس‌بندی را تکمیل کنید.',
            )
          : React.createElement(
              'div',
              { className: 'grid grid-cols-1 md:grid-cols-2 gap-3' },
              (periods || []).map(function (period) {
                var ay = String(period.academicYear || '');
                var selected = ay === String(academicYear || '');
                var hasAssignment = !!period.hasAssignment;
                var periodBits = [];
                if (period.hasDuringYear) periodBits.push('ضمن‌سال');
                if (period.hasSummer) periodBits.push('تابستان');
                var classInside = Number(period.classCountInside) || 0;
                var classOutside = Number(period.classCountOutside) || 0;
                var classTotal =
                  classInside + classOutside || Number(period.classifiedClassCount) || 0;
                return React.createElement(
                  'button',
                  {
                    key: ay,
                    type: 'button',
                    onClick: function () {
                      selectAcademicYear(ay);
                    },
                    className:
                      'text-right rounded-2xl border px-4 py-4 transition-all ' +
                      (selected
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50 shadow-sm ring-1 ring-[var(--primary)]/30'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'),
                  },
                  React.createElement(
                    'div',
                    { className: 'flex items-start justify-between gap-3' },
                    React.createElement(
                      'div',
                      { className: 'min-w-0 space-y-2' },
                      React.createElement(
                        'div',
                        { className: 'flex flex-wrap items-center gap-2' },
                        React.createElement(
                          'span',
                          {
                            className:
                              'inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border ' +
                              (selected
                                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                                : 'border-slate-300 bg-white text-transparent'),
                          },
                          selected
                            ? React.createElement(
                                'span',
                                { className: 'material-symbols-outlined text-[14px] leading-none' },
                                'check',
                              )
                            : null,
                        ),
                        React.createElement(
                          'span',
                          { className: 'font-bold text-sm text-slate-900' },
                          period.label || ('دوره تحصیلی ' + asaFa(ay)),
                        ),
                      ),
                      React.createElement(
                        'div',
                        { className: 'flex flex-wrap gap-1.5' },
                        periodBits.map(function (bit) {
                          return React.createElement(
                            'span',
                            {
                              key: bit,
                              className:
                                'inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600',
                            },
                            bit,
                          );
                        }),
                        React.createElement(
                          'span',
                          {
                            className:
                              'inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600',
                          },
                          asaFa(classTotal) + ' کلاس',
                        ),
                      ),
                      React.createElement(
                        'p',
                        { className: 'text-[11px] text-slate-500 leading-relaxed' },
                        'داخل ' +
                          asaFa(classInside) +
                          ' · خارج ' +
                          asaFa(classOutside) +
                          ' · سقف ' +
                          asaFa(period.hourCapTotal) +
                          ' س · تخصیص‌شده ' +
                          asaFa(period.hourCapAllocated) +
                          ' · مانده ' +
                          asaFa(period.hourCapRemaining),
                      ),
                    ),
                    React.createElement(
                      'div',
                      { className: 'flex flex-col items-end gap-1 shrink-0' },
                      React.createElement(Badge, {
                        variant: asaWorkflowBadgeVariant(period.workflowStatus, hasAssignment),
                      }, hasAssignment
                        ? asaWorkflowLabel(period.workflowStatus)
                        : 'بدون تخصیص'),
                      asaStaffHourCapNeedsReview(period)
                        ? React.createElement(Badge, { variant: 'warning' }, 'سقف نیازمند بازبینی')
                        : null,
                    ),
                  ),
                );
              }),
            ),
    ),

    !academicYear
      ? null
      : loading
        ? React.createElement('p', { className: 'text-sm text-slate-500' }, 'در حال محاسبه سقف و بارگذاری…')
        : React.createElement(
          React.Fragment,
          null,
          React.createElement(
            Card,
            {
              title: 'جزئیات آموزشگاه و دوره',
              padding: true,
              subtitle: 'خلاصه وضعیت پرونده تخصیص عوامل اداری',
            },
            React.createElement(
              'div',
              { className: 'rounded-2xl border border-slate-200 bg-slate-50/70 p-4' },
              React.createElement(
                'div',
                { className: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2' },
                [
                  asaDetailField('school', 'آموزشگاه', (profile && profile.school) || '—'),
                  asaDetailField('province', 'استان', (profile && profile.province) || '—'),
                  asaDetailField('region', 'منطقه', (profile && profile.region) || '—'),
                  asaDetailField('ay', 'دوره تحصیلی', asaFa(academicYear)),
                  asaDetailField(
                    'workflow',
                    'وضعیت پرونده',
                    asaWorkflowLabel(profile && profile.workflowStatus),
                  ),
                  asaDetailField(
                    'classes',
                    'کلاس کلاس‌بندی‌شده',
                    asaFa((summary && summary.classifiedClassCount) || 0),
                  ),
                  asaDetailField(
                    'studentsIn',
                    'هنرجوی داخل → ساعت',
                    asaFa(studentsInside) + ' نفر → ' + asaFa(capInside) + ' س',
                  ),
                  asaDetailField(
                    'studentsOut',
                    'هنرجوی خارج → ساعت',
                    asaFa(studentsOutside) + ' نفر → ' + asaFa(capOutside) + ' س',
                  ),
                  asaDetailField(
                    'individual',
                    'سقف فردی هر نفر',
                    asaFa(individualCap) + ' ساعت',
                  ),
                  asaDetailField(
                    'tracking',
                    'کد پیگیری',
                    asaFa((profile && profile.trackingCode) || '—'),
                  ),
                ].filter(Boolean),
              ),
            ),
          ),

          React.createElement(
            'div',
            { className: 'grid grid-cols-1 sm:grid-cols-3 gap-4' },
            React.createElement(StatCard, {
              label: 'ساعت کل (سقف دوره)',
              value: asaFa(capTotal),
              icon: 'schedule',
              color: 'purple',
              hint:
                'هنرجوی داخل ' +
                asaFa(studentsInside) +
                ' × ۰٫۹ + خارج ' +
                asaFa(studentsOutside) +
                ' × ۱٫۱۵',
            }),
            React.createElement(StatCard, {
              label: 'ساعت تخصیص‌داده‌شده',
              value: asaFa(allocated),
              icon: 'assignment_ind',
              color: asaHoursToCents(allocated) > asaHoursToCents(capTotal) && capTotal > 0 ? 'red' : 'amber',
              hint: 'مجموع ساعات جدول عوامل اداری',
            }),
            React.createElement(StatCard, {
              label: 'ساعت باقیمانده',
              value: asaFa(remaining),
              icon: 'hourglass_empty',
              color: remaining <= 0 && capTotal > 0 ? 'red' : 'teal',
              hint: 'سقف فردی هر نفر: ' + asaFa(individualCap) + ' ساعت',
            }),
          ),

          asaStaffHourCapReviewAlert(Object.assign({}, profile || {}, summary || {})),

          isPendingRegionEditable
            ? React.createElement(
                'div',
                { className: 'rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950 space-y-1' },
                React.createElement('div', { className: 'font-medium' }, 'در انتظار بررسی کارشناس منطقه'),
                React.createElement(
                  'div',
                  { className: 'text-xs leading-relaxed' },
                  'تا قبل از تأیید یا بازگشت کارشناس منطقه می\u200cتوانید جدول عوامل و ساعت\u200cها را اصلاح و ذخیره کنید.',
                ),
              )
            : null,

          isReturned
            ? React.createElement(
                'div',
                { className: 'rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 space-y-1' },
                React.createElement('div', { className: 'font-medium' }, 'درخواست توسط کارشناس منطقه رد شده است.'),
                profile.regionComment
                  ? React.createElement('div', null, 'دلیل مخالفت: ', profile.regionComment)
                  : null,
                React.createElement('div', { className: 'text-xs' }, 'می‌توانید جدول را اصلاح کرده و دوباره ارسال کنید.'),
              )
            : null,

          isLocked
            ? React.createElement(
                'div',
                {
                  className: canRequestRevision
                    ? 'rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 space-y-2'
                    : 'rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 space-y-2',
                },
                React.createElement(
                  'div',
                  { className: 'font-medium' },
                  canRequestRevision
                    ? 'این تخصیص تأیید و ثبت شده است'
                    : 'این فرم در وضعیت «' +
                        asaWorkflowLabel(profile.workflowStatus) +
                        '» قفل است.',
                ),
                React.createElement(
                  'div',
                  { className: 'text-xs leading-relaxed' },
                  canRequestRevision
                    ? (postCompletion && postCompletion.guidance && postCompletion.guidance.edit) ||
                      'برای اصلاح ساعت، ابتدا درخواست ویرایش بزنید. نسخهٔ تأییدشده حفظ می‌شود و بعد از اصلاح باید دوباره به کارشناس منطقه ارسال شود.'
                    : (postCompletion &&
                        postCompletion.canRequestRevision &&
                        postCompletion.canRequestRevision.message) ||
                      (canWrite
                        ? 'تا وقتی ستاد «ویرایش پس از تأیید منطقه» را ذخیره کند، جدول قابل تغییر نیست.'
                        : 'فقط مدیر مدرسه می‌تواند درخواست ویرایش بدهد.'),
                ),
                profile.latestSnapshotVersion
                  ? React.createElement(
                      'div',
                      { className: 'text-xs text-slate-500' },
                      'نسخهٔ تأییدشدهٔ فعلی: ' + asaFa(profile.latestSnapshotVersion),
                    )
                  : null,
                canRequestRevision
                  ? React.createElement(Btn, {
                      size: 'sm',
                      variant: 'primary',
                      icon: 'edit',
                      onClick: openRevisionModal,
                      disabled: saving || revisionModal.submitting,
                    }, 'درخواست ویرایش تخصیص')
                  : null,
              )
            : null,

          revisionOpen
            ? React.createElement(
                'div',
                { className: 'rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 space-y-1' },
                React.createElement('div', { className: 'font-medium' }, 'بازنگری پس از تأیید منطقه'),
                React.createElement(
                  'div',
                  { className: 'text-xs leading-relaxed' },
                  'نسخهٔ تأییدشدهٔ قبلی حفظ شده است. ساعت را اصلاح کنید و دوباره به کارشناس منطقه ارسال کنید تا نسخهٔ جدید مهر شود.',
                ),
              )
            : null,

          (function () {
            var lead = typeof hrmUnbackedPeopleLead === 'function' ? hrmUnbackedPeopleLead(tableRows || []) : '';
            if (!lead || typeof hrmWageWarningBanner !== 'function') return null;
            return React.createElement('div', { className: 'mb-3' }, hrmWageWarningBanner(lead));
          })(),

          React.createElement(
            Card,
            {
              title: 'جدول تخصیص ساعت (' + asaFa((tableRows || []).length) + ' نفر)',
              padding: false,
              actions:
                !isLocked && canWrite
                  ? React.createElement(
                      Btn,
                      {
                        size: 'sm',
                        variant: 'secondary',
                        icon: 'person_add',
                        onClick: openStaffPicker,
                      },
                      'افزودن عوامل اداری',
                    )
                  : null,
            },
            !(tableRows || []).length
              ? React.createElement(
                  'div',
                  { className: 'py-10 px-4 space-y-4' },
                  React.createElement(EmptyState, {
                    icon: 'table_rows',
                    title: 'جدول خالی است',
                    description: (catalog || []).length
                      ? 'روی «افزودن عوامل اداری» بزنید و افرادی را که می‌خواهید ساعت بدهید انتخاب کنید.'
                      : 'فهرست عوامل اداری مدرسه خالی است؛ ابتدا پرسنل اداری را در مدیریت نیروی انسانی بررسی کنید.',
                  }),
                  !isLocked && canWrite && (catalog || []).length
                    ? React.createElement(
                        'div',
                        { className: 'flex justify-center' },
                        React.createElement(
                          Btn,
                          { icon: 'person_add', onClick: openStaffPicker },
                          'افزودن عوامل اداری',
                        ),
                      )
                    : null,
                )
              : React.createElement(
                  'div',
                  { className: 'overflow-x-auto' },
                  React.createElement(
                    'table',
                    { className: 'w-full text-sm' },
                    React.createElement(
                      'thead',
                      null,
                      React.createElement(
                        'tr',
                        { className: 'text-xs text-slate-500 border-b bg-slate-50' },
                        React.createElement('th', { className: 'text-right py-2.5 px-3' }, 'نام'),
                        React.createElement('th', { className: 'text-right py-2.5 px-3' }, 'سمت'),
                        React.createElement('th', { className: 'text-right py-2.5 px-3 w-40' }, 'ساعت تخصیصی'),
                        !isLocked
                          ? React.createElement('th', { className: 'text-right py-2.5 px-3 w-20' }, '')
                          : null,
                      ),
                    ),
                    React.createElement(
                      'tbody',
                      null,
                      tableRows.map(function (row) {
                        return React.createElement(
                          'tr',
                          { key: row.personnelId, className: 'border-b border-slate-100' },
                          React.createElement(
                            'td',
                            { className: 'py-2.5 px-3' },
                            React.createElement('div', { className: 'font-medium' }, row.displayName || row.personnelId),
                            typeof rosterOriginNote === 'function' ? rosterOriginNote(row) : null,
                            row.nationalId
                              ? React.createElement(
                                  'div',
                                  { className: 'text-[11px] text-slate-500 mt-0.5' },
                                  asaNationalIdCell(row.nationalId),
                                )
                              : null,
                            row.employeeId
                              ? React.createElement(
                                  'div',
                                  { className: 'text-[11px] text-slate-400 mt-0.5' },
                                  'کد پرسنلی: ',
                                  asaToFaDigits(String(row.employeeId)),
                                )
                              : null,
                          ),
                          React.createElement('td', { className: 'py-2.5 px-3' }, asaPositionLabel(row)),
                          React.createElement(
                            'td',
                            { className: 'py-2.5 px-3' },
                            React.createElement('input', {
                              type: 'text',
                              inputMode: 'decimal',
                              dir: 'rtl',
                              className:
                                'focus-ring w-full max-w-[7rem] px-3 py-2 text-sm rounded-xl border border-[var(--border)] bg-white text-slate-800 text-center disabled:bg-slate-100',
                              value: hoursFieldDisplay(row),
                              disabled: !canWrite || isLocked,
                              placeholder: asaToFaDigits('0'),
                              onChange: function (e) {
                                var parsed = parseHoursInput(e.target.value);
                                updateRow(row.personnelId, {
                                  allocatedHours: parsed.value,
                                  hoursText: parsed.text,
                                });
                              },
                            }),
                          ),
                          !isLocked
                            ? React.createElement(
                                'td',
                                { className: 'py-2.5 px-3' },
                                React.createElement(
                                  Btn,
                                  {
                                    size: 'sm',
                                    variant: 'ghost',
                                    icon: 'delete',
                                    disabled: !canWrite,
                                    onClick: function () {
                                      removeRow(row.personnelId);
                                    },
                                  },
                                  'حذف',
                                ),
                              )
                            : null,
                        );
                      }),
                    ),
                  ),
                ),
            React.createElement(
              'div',
              { className: 'px-4 py-3 border-t text-xs text-slate-600 flex flex-wrap gap-4' },
              React.createElement('span', null, 'مجموع جدول: ', React.createElement('strong', null, asaFa(allocated), ' ساعت')),
              React.createElement('span', null, 'سقف دوره: ', React.createElement('strong', null, asaFa(capTotal), ' ساعت')),
              asaHoursToCents(allocated) > asaHoursToCents(capTotal) && capTotal > 0
                ? React.createElement(
                    'span',
                    { className: 'text-red-600 font-medium' },
                    'مجموع از سقف کل فراتر رفته است.',
                  )
                : null,
            ),
          ),

          React.createElement(
            Modal,
            {
              open: pickerOpen,
              onClose: function () {
                setPickerOpen(false);
              },
              title: 'انتخاب عوامل اداری',
              size: 'lg',
              footer: React.createElement(
                React.Fragment,
                null,
                React.createElement(
                  Btn,
                  {
                    variant: 'secondary',
                    onClick: function () {
                      setPickerOpen(false);
                    },
                  },
                  'انصراف',
                ),
                React.createElement(
                  Btn,
                  {
                    icon: 'check',
                    onClick: confirmStaffPicker,
                    disabled: !pickerSelectedCount,
                  },
                  'تأیید انتخاب (' + asaFa(pickerSelectedCount) + ')',
                ),
              ),
            },
            React.createElement(
              'div',
              { className: 'space-y-3' },
              React.createElement(
                'p',
                { className: 'text-xs text-slate-500' },
                'افرادی را که می‌خواهید در جدول تخصیص ساعت باشند انتخاب کنید. کادر اداری هنرستان و کسانی که دستی به این فهرست اضافه شده‌اند نمایش داده می‌شوند. سقف ساعت هر فرد رعایت می‌شود.',
              ),
              (function () {
                var picked = (catalog || []).filter(function (p) {
                  var pid = String(p.personnelId || p.id);
                  return pickerSelected && pickerSelected[pid] && typeof personLacksHrmBacking === 'function' && personLacksHrmBacking(p);
                });
                var lead = typeof hrmUnbackedPeopleLead === 'function' ? hrmUnbackedPeopleLead(picked) : '';
                if (!lead || typeof hrmWageWarningBanner !== 'function') return null;
                return hrmWageWarningBanner(lead);
              })(),
              React.createElement(Input, {
                label: 'جستجو با نام یا کد ملی',
                value: search,
                onChange: setSearch,
                placeholder: 'نام یا کد ملی…',
              }),
              pickerHits.length
                ? React.createElement(
                    'div',
                    { className: 'flex flex-wrap gap-2' },
                    React.createElement(
                      Btn,
                      {
                        size: 'sm',
                        variant: 'secondary',
                        onClick: function () {
                          togglePickerAllVisible(true);
                        },
                      },
                      'انتخاب همهٔ نمایش‌داده‌شده',
                    ),
                    React.createElement(
                      Btn,
                      {
                        size: 'sm',
                        variant: 'ghost',
                        onClick: function () {
                          togglePickerAllVisible(false);
                        },
                      },
                      'لغو انتخاب نمایش‌داده‌شده',
                    ),
                  )
                : null,
              !(catalog || []).length
                ? React.createElement(
                    'p',
                    { className: 'text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2' },
                    'فهرست عوامل اداری خالی است.',
                  )
                : !pickerHits.length
                  ? React.createElement(
                      'p',
                      { className: 'text-sm text-slate-500' },
                      'موردی با این جستجو یافت نشد.',
                    )
                  : React.createElement(
                      'div',
                      { className: 'overflow-x-auto rounded-xl border border-slate-200 max-h-[50vh] overflow-y-auto' },
                      React.createElement(
                        'table',
                        { className: 'w-full text-sm' },
                        React.createElement(
                          'thead',
                          null,
                          React.createElement(
                            'tr',
                            { className: 'text-xs text-slate-500 border-b bg-slate-50 sticky top-0' },
                            React.createElement('th', { className: 'text-right py-2.5 px-3 w-12' }, 'انتخاب'),
                            React.createElement('th', { className: 'text-right py-2.5 px-3' }, 'نام'),
                            React.createElement('th', { className: 'text-right py-2.5 px-3' }, 'کد ملی'),
                            React.createElement('th', { className: 'text-right py-2.5 px-3' }, 'سمت'),
                            React.createElement('th', { className: 'text-right py-2.5 px-3' }, 'وضعیت'),
                          ),
                        ),
                        React.createElement(
                          'tbody',
                          null,
                          pickerHits.map(function (p) {
                            var pid = String(p.personnelId || p.id);
                            var checked = !!pickerSelected[pid];
                            return React.createElement(
                              'tr',
                              {
                                key: pid,
                                className:
                                  'border-b border-slate-100 cursor-pointer ' +
                                  (checked ? 'bg-slate-50' : 'bg-white hover:bg-slate-50'),
                                onClick: function () {
                                  togglePickerPerson(pid);
                                },
                              },
                              React.createElement(
                                'td',
                                { className: 'py-2.5 px-3' },
                                React.createElement('input', {
                                  type: 'checkbox',
                                  className: 'w-4 h-4 accent-slate-800',
                                  checked: checked,
                                  onChange: function () {
                                    togglePickerPerson(pid);
                                  },
                                  onClick: function (e) {
                                    e.stopPropagation();
                                  },
                                }),
                              ),
                              React.createElement(
                                'td',
                                { className: 'py-2.5 px-3 font-medium' },
                                p.displayName || p.fullName || pid,
                                typeof rosterOriginNote === 'function' ? rosterOriginNote(p) : null,
                              ),
                              React.createElement(
                                'td',
                                { className: 'py-2.5 px-3 text-slate-700 min-w-[8.5rem]' },
                                asaNationalIdCell(p.nationalId),
                              ),
                              React.createElement(
                                'td',
                                { className: 'py-2.5 px-3 text-slate-700' },
                                asaPositionLabel(p),
                              ),
                              React.createElement(
                                'td',
                                { className: 'py-2.5 px-3 text-[11px] text-slate-500' },
                                inTableIds[pid] ? 'در جدول تخصیص' : 'قابل افزودن',
                              ),
                            );
                          }),
                        ),
                      ),
                    ),
            ),
          ),

          canWrite && !isLocked
            ? React.createElement(
                'div',
                { className: 'flex flex-wrap justify-end gap-2' },
                React.createElement(
                  Btn,
                  {
                    variant: 'secondary',
                    icon: 'draft',
                    onClick: handleSave,
                    disabled: saving || submitting,
                  },
                  saving
                    ? 'در حال ذخیره…'
                    : isPendingRegionEditable
                      ? 'ذخیره اصلاحات'
                      : 'ذخیره پیش\u200cنویس',
                ),
                !isPendingRegionEditable
                  ? React.createElement(
                      Btn,
                      {
                        icon: 'send',
                        onClick: handleSubmit,
                        disabled: saving || submitting || asaHoursToCents(allocated) > asaHoursToCents(capTotal),
                      },
                      submitting
                        ? 'در حال ارسال…'
                        : isReturned
                          ? 'ثبت و ارسال مجدد به منطقه'
                          : 'ثبت و ارسال به کارشناس منطقه',
                    )
                  : null,
              )
            : null,

          profile && profile.id
            ? React.createElement(
              Card,
              {
                title: 'گردش کار',
                padding: true,
                subtitle: 'مدیر هنرستان → کارشناس منطقه',
              },
              React.createElement('div', {
                className: 'internship-staff-assignment-flow-timeline-embed min-h-[8rem]',
                'data-staff-assignment-profile-id': String(profile.id),
              }),
            )
            : null,
        ),
        renderRevisionModal(),
  );
}
