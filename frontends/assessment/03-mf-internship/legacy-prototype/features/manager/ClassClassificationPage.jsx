// ===================== CLASS CLASSIFICATION PAGE =====================

var CLASSIFICATION_LOCATION_SCOPE_FA = {
  inside_school: 'داخل هنرستان',
  outside_school: 'خارج هنرستان',
};

// انتخاب کارشناس کارگاه فعلاً در کلاس‌بندی غیرفعال است.
var CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED = false;

var CLASSIFICATION_PERIOD_TYPE_FA = {
  during_year: 'ضمن\u200cسال',
  summer: 'تابستان',
};

function classificationLocationScopeLabel(value) {
  var raw = String(value || '').trim();
  if (CLASSIFICATION_LOCATION_SCOPE_FA[raw]) return CLASSIFICATION_LOCATION_SCOPE_FA[raw];
  if (typeof ClassificationFormSpecApi !== 'undefined') {
    var fromSpec = ClassificationFormSpecApi.getOptionLabel('step_course_selection', 'locationScope', raw, '');
    if (fromSpec && fromSpec !== raw) return fromSpec;
  }
  return raw || '—';
}

function classificationPeriodTypeLabel(value) {
  var raw = String(value || '').trim();
  if (CLASSIFICATION_PERIOD_TYPE_FA[raw]) return CLASSIFICATION_PERIOD_TYPE_FA[raw];
  if (typeof ClassificationFormSpecApi !== 'undefined') {
    var fromSpec = ClassificationFormSpecApi.getOptionLabel('step_course_selection', 'periodType', raw, '');
    if (fromSpec && fromSpec !== raw) return fromSpec;
  }
  return raw || '—';
}

function classificationFaDigits(value) {
  if (value == null || value === '') return '—';
  return typeof fa === 'function' ? fa(value) : String(value);
}

function classificationGradeLabel(grade) {
  var g = String(grade || '').trim();
  if (!g) return '—';
  return 'پایه ' + classificationFaDigits(g);
}

/** اولویت نمایشی از امتیاز تطبیق: ۱۰۰ بالا، ۸۰ متوسط، کمتر پایین */
function classificationMatchPriority(student) {
  var score = Number(student && student.matchScore) || 0;
  if (score >= 100) {
    return { level: 'high', label: 'بالا', variant: 'success' };
  }
  if (score >= 80) {
    return { level: 'medium', label: 'متوسط', variant: 'warning' };
  }
  return { level: 'low', label: 'پایین', variant: 'info' };
}

function classificationMatchPriorityTip(student) {
  var bd = student && student.matchBreakdown;
  if (!bd) return '';
  return 'گروه ' + (bd.majorGroup || 0) +
    ' · رشته ' + (bd.major || 0) +
    ' · پایه ' + (bd.grade || 0);
}

function classificationStudentNationalCode(student) {
  if (!student) return '';
  var national = String(student.nationalCode || '').trim();
  if (national && national !== '—') return national;
  return String(student.studentCode || '').trim();
}

function classificationStudentMajorGroup(student) {
  if (!student) return '—';
  return String(
    student.majorGroupLabel || student.majorGroup || student.professionalGroupKey || ''
  ).trim() || '—';
}

/** برچسب کوتاه وضعیت برای ستون تیبل؛ متن کامل در title می‌ماند */
function classificationStudentStatusTag(student) {
  if (!student) return { tone: 'neutral', label: 'فقط نمایشی', tip: '' };
  if (student.selectable) {
    if (student.missingApprovedLocation) {
      return { tone: 'warning', label: 'بدون محل', tip: 'قابل انتخاب · بدون محل تأییدشده' };
    }
    return { tone: 'success', label: 'قابل انتخاب', tip: '' };
  }
  var reason = String(student.ineligibilityReason || '').trim();
  var tip = reason || 'این هنرجو واجد شرایط انتخاب نیست';
  if (reason.indexOf('گروه رشته') >= 0) {
    return { tone: 'neutral', label: 'ناهم‌خوان با مجوز', tip: tip };
  }
  if (reason.indexOf('کلاس') >= 0) {
    return { tone: 'neutral', label: 'در کلاس دیگر', tip: tip };
  }
  if (reason.indexOf('انتخاب واحد') >= 0) {
    return { tone: 'neutral', label: 'بدون انتخاب واحد', tip: tip };
  }
  return { tone: 'neutral', label: reason || 'فقط نمایشی', tip: tip };
}

function ClassificationInfoTile(props) {
  return React.createElement('div', {
    className: 'rounded-xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/80 px-3 py-2.5',
  },
    React.createElement('div', { className: 'flex items-center gap-2 text-slate-500' },
      props.icon
        ? React.createElement('span', { className: 'material-symbols-outlined text-base leading-none' }, props.icon)
        : null,
      React.createElement('span', { className: 'text-[11px] font-semibold' }, props.label)
    ),
    React.createElement('div', { className: 'mt-1 text-sm font-bold text-slate-900 truncate', title: String(props.value || '') },
      props.value || '—'
    )
  );
}

function ClassificationStepHint() {
  return null;
}

function ClassificationPermitSummary(props) {
  var course = props.course;
  var _open = React.useState(false);
  var open = _open[0];
  var setOpen = _open[1];
  if (!course) return null;
  var title = classificationPermitTitle(course) || course.displayName || 'مجوز انتخاب‌شده';
  var code = classificationPermitVerifyCode(course) || classificationPermitCode(course);
  var major = String(course.majorLabel || course.major || '').trim() || '—';
  var mode = props.mode || 'selected';
  var showDetails = mode === 'context';
  var meta = [
    major,
    classificationGradeLabel(course.grade),
    classificationPeriodTypeLabel(course.periodType),
    mode === 'selected' ? classificationLocationScopeLabel(course.locationScope) : '',
  ].filter(function (part) { return part && part !== '—'; }).join(' · ');
  return React.createElement(React.Fragment, null,
    React.createElement(ClassificationContextBar, {
      kicker: mode === 'selected' ? 'مجوز انتخاب‌شده' : 'مجوز',
      title: title + (code ? (' · ' + classificationFaDigits(code)) : ''),
      meta: meta,
      detailsLabel: showDetails ? 'مشاهده جزئیات' : undefined,
      onDetails: showDetails ? function () { setOpen(true); } : undefined,
    }),
    showDetails && open && typeof Modal === 'function'
      ? React.createElement(Modal, {
          open: true,
          onClose: function () { setOpen(false); },
          title: 'جزئیات مجوز',
          size: 'md',
        },
          React.createElement(ClassificationKvGrid, {
            items: [
              { label: 'عنوان', value: title },
              { label: 'کد مجوز', value: classificationFaDigits(code || '—') },
              { label: 'رشته', value: major },
              { label: 'گروه رشته', value: course.majorGroupLabel || course.majorGroup || course.vocationalGroupKey || '—' },
              { label: 'پایه', value: classificationGradeLabel(course.grade) },
              { label: 'نوع دوره', value: classificationPeriodTypeLabel(course.periodType) },
              { label: 'محل اجرا', value: classificationLocationScopeLabel(course.locationScope) },
              { label: 'سال تحصیلی', value: classificationFaDigits(course.academicYear) },
              { label: 'ساعت کل', value: course.totalHours ? classificationFaDigits(course.totalHours) + ' ساعت' : '—' },
            ],
          })
        )
      : null
  );
}

function ClassificationClassInfoAccordion(props) {
  var course = props.course;
  var _open = React.useState(props.defaultOpen === true);
  var open = _open[0];
  var setOpen = _open[1];
  if (!course) return null;
  var title = classificationPermitTitle(course) || course.displayName || '—';
  var code = classificationPermitVerifyCode(course) || classificationPermitCode(course);
  var lead = title + (code ? (' · ' + classificationFaDigits(code)) : '');
  return React.createElement('section', {
    className: 'clsf-form-card clsf-accordion' + (open ? ' is-open' : ''),
  },
    React.createElement('button', {
      type: 'button',
      className: 'clsf-accordion__trigger',
      'aria-expanded': open ? 'true' : 'false',
      onClick: function () { setOpen(function (v) { return !v; }); },
    },
      React.createElement('span', { className: 'clsf-accordion__title' }, 'اطلاعات کلاس'),
      React.createElement('span', {
        className: 'material-symbols-outlined clsf-accordion__icon',
        'aria-hidden': 'true',
      }, open ? 'expand_less' : 'expand_more')
    ),
    open
      ? React.createElement('div', { className: 'clsf-form-card__body' },
          React.createElement('p', { className: 'clsf-form-card__lead' }, lead),
          React.createElement(ClassificationKvGrid, {
            items: [
              { label: 'پایه', value: classificationGradeLabel(course.grade) },
              { label: 'گروه رشته', value: course.majorGroupLabel || course.majorGroup || course.vocationalGroupKey || '—' },
              { label: 'رشته', value: String(course.majorLabel || course.major || '').trim() || '—' },
              { label: 'محل اجرا', value: classificationLocationScopeLabel(course.locationScope) },
              { label: 'نوع دوره', value: classificationPeriodTypeLabel(course.periodType) },
              { label: 'سال تحصیلی', value: classificationFaDigits(course.academicYear) || '—' },
              { label: 'ساعت کل', value: course.totalHours ? (classificationFaDigits(course.totalHours) + ' ساعت') : '—' },
            ],
          })
        )
      : null
  );
}

function classificationPermitTitle(course) {
  if (!course) return '';
  return String(course.planTitle || course.displayName || course.majorLabel || course.major || '').trim();
}

function classificationPermitCode(course) {
  if (!course) return '';
  return String(course.coursePermissionId || course.id || '').trim();
}

/** کد مجوز راستی‌آزمایی (INT-…) — نه شناسه داخلی case:item */
function classificationPermitVerifyCode(course) {
  if (!course) return '';
  return String(course.permitNumber || '').trim();
}

function classificationPermitMatchesQuery(course, query) {
  var q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  var hay = [
    classificationPermitTitle(course),
    classificationPermitCode(course),
    classificationPermitVerifyCode(course),
    course && course.displayName,
    course && course.major,
    course && course.majorLabel,
    course && course.majorGroup,
    course && course.majorGroupLabel,
    course && course.academicYear,
    course && course.grade,
    classificationLocationScopeLabel(course && course.locationScope),
    classificationPeriodTypeLabel(course && course.periodType),
  ]
    .map(function (x) { return String(x || '').toLowerCase(); })
    .join(' ');
  return hay.indexOf(q) >= 0;
}

/** انتخاب مجوز: جدول + جستجو + صفحه‌بندی بدون اسکرول عمودی */
function ClassificationPermitPicker(props) {
  var courses = Array.isArray(props.courses) ? props.courses : [];
  var value = String(props.value || '');
  var onChange = props.onChange;
  var disabled = !!props.disabled;
  var pageSizeOptions = [10, 20, 30, 50, 100];

  var _query = React.useState('');
  var query = _query[0];
  var setQuery = _query[1];
  var _page = React.useState(1);
  var page = _page[0];
  var setPage = _page[1];
  var _pageSize = React.useState(10);
  var pageSize = _pageSize[0];
  var setPageSize = _pageSize[1];
  var _detail = React.useState(null);
  var detailCourse = _detail[0];
  var setDetailCourse = _detail[1];
  var tableWrapRef = React.useRef(null);

  var filtered = React.useMemo(function () {
    return courses.filter(function (c) {
      return classificationPermitMatchesQuery(c, query);
    });
  }, [courses, query]);

  var totalPages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1);
  var safePage = Math.min(page, totalPages);
  var pageRows = React.useMemo(function () {
    var start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  React.useEffect(function () {
    setPage(1);
  }, [query, pageSize]);

  React.useEffect(function () {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  function openPermitDetail(course, e) {
    if (e && e.stopPropagation) e.stopPropagation();
    setDetailCourse(course || null);
  }

  function handlePageSizeChange(size) {
    setPageSize(Number(size) || 10);
    setPage(1);
  }

  return React.createElement('div', { className: 'clsf-permit-panel' },
    React.createElement(ClassificationSearch, {
      label: 'جستجوی مجوز',
      value: query,
      disabled: disabled,
      onChange: setQuery,
      placeholder: 'جستجو با عنوان یا کد مجوز',
    }),
    React.createElement('div', {
      className: 'clsf-table-wrap clsf-table-wrap--paged',
      ref: tableWrapRef,
    },
      React.createElement('div', { className: 'clsf-table-scroll' },
        React.createElement('table', { className: 'clsf-table clsf-table--compact' },
          React.createElement('thead', null,
            React.createElement('tr', null,
              React.createElement('th', { className: 'clsf-col-check' }, 'انتخاب'),
              React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
              React.createElement('th', null, 'عنوان'),
              React.createElement('th', null, 'کد مجوز'),
              React.createElement('th', null, 'گروه'),
              React.createElement('th', null, 'رشته'),
              React.createElement('th', null, 'پایه'),
              React.createElement('th', null, 'محل اجرا'),
              React.createElement('th', null, 'نوع دوره'),
              React.createElement('th', null, 'سال'),
              React.createElement('th', { className: 'clsf-col-actions' }, 'عملیات')
            )
          ),
          React.createElement('tbody', null,
            pageRows.length === 0
              ? React.createElement('tr', null,
                  React.createElement('td', {
                    colSpan: 11,
                    className: 'clsf-table-empty',
                  }, query ? 'مجوزی با این جستجو یافت نشد.' : 'مجوزی برای نمایش نیست.')
                )
              : pageRows.map(function (c, idx) {
                  var id = classificationPermitCode(c);
                  var verifyCode = classificationPermitVerifyCode(c);
                  var selected = id === value;
                  var groupLabel = String(c.majorGroupLabel || c.majorGroup || c.vocationalGroupKey || '').trim() || '—';
                  var majorLabel = String(c.majorLabel || c.major || '').trim() || '—';
                  var rowNo = (safePage - 1) * pageSize + idx + 1;
                  return React.createElement('tr', {
                    key: id,
                    className: 'cursor-pointer ' +
                      (selected ? 'is-selected ' : '') +
                      (disabled ? ' is-muted' : ''),
                    onClick: function () {
                      if (disabled || typeof onChange !== 'function') return;
                      onChange(id);
                    },
                  },
                    React.createElement('td', { className: 'clsf-col-check' },
                      React.createElement('input', {
                        type: 'checkbox',
                        name: 'classification-course-permission',
                        disabled: disabled,
                        checked: selected,
                        onChange: function () {
                          if (disabled || typeof onChange !== 'function') return;
                          onChange(id);
                        },
                        onClick: function (e) { e.stopPropagation(); },
                      })
                    ),
                    React.createElement('td', { className: 'clsf-row-num' },
                      classificationFaDigits(rowNo)
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-title',
                      title: classificationPermitTitle(c) || '—',
                    },
                      React.createElement('div', { className: 'truncate' }, classificationPermitTitle(c) || '—')
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-code',
                      title: verifyCode || id,
                    }, classificationFaDigits(verifyCode || '—')),
                    React.createElement('td', {
                      className: 'clsf-cell-clip',
                      title: groupLabel,
                    },
                      React.createElement('div', { className: 'truncate' }, groupLabel)
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-clip',
                      title: majorLabel,
                    },
                      React.createElement('div', { className: 'truncate' }, majorLabel)
                    ),
                    React.createElement('td', { className: 'whitespace-nowrap' }, classificationGradeLabel(c.grade)),
                    React.createElement('td', { className: 'whitespace-nowrap' }, classificationLocationScopeLabel(c.locationScope)),
                    React.createElement('td', { className: 'whitespace-nowrap' }, classificationPeriodTypeLabel(c.periodType)),
                    React.createElement('td', { className: 'whitespace-nowrap' }, classificationFaDigits(c.academicYear)),
                    React.createElement('td', { className: 'clsf-col-actions' },
                      React.createElement(ClassificationIconBtn, {
                        icon: 'visibility',
                        label: 'مشاهده مجوز',
                        tone: 'info',
                        onClick: function (e) { openPermitDetail(c, e); },
                      })
                    )
                  );
                })
          )
        )
      ),
      React.createElement(ClassificationTablePager, {
        total: filtered.length,
        page: safePage,
        pageSize: pageSize,
        pageSizes: pageSizeOptions,
        onPageChange: setPage,
        onPageSizeChange: handlePageSizeChange,
      })
    ),
    detailCourse && typeof Modal === 'function'
      ? React.createElement(Modal, {
          open: true,
          onClose: function () { setDetailCourse(null); },
          title: 'جزئیات مجوز',
          size: 'md',
        },
          React.createElement(ClassificationKvGrid, {
            items: [
              { label: 'عنوان', value: classificationPermitTitle(detailCourse) || '—' },
              {
                label: 'کد مجوز',
                value: classificationFaDigits(
                  classificationPermitVerifyCode(detailCourse) || classificationPermitCode(detailCourse) || '—'
                ),
              },
              { label: 'رشته', value: String(detailCourse.majorLabel || detailCourse.major || '').trim() || '—' },
              {
                label: 'گروه رشته',
                value: detailCourse.majorGroupLabel || detailCourse.majorGroup || detailCourse.vocationalGroupKey || '—',
              },
              { label: 'پایه', value: classificationGradeLabel(detailCourse.grade) },
              { label: 'نوع دوره', value: classificationPeriodTypeLabel(detailCourse.periodType) },
              { label: 'محل اجرا', value: classificationLocationScopeLabel(detailCourse.locationScope) },
              { label: 'سال تحصیلی', value: classificationFaDigits(detailCourse.academicYear) },
              {
                label: 'ساعت کل',
                value: detailCourse.totalHours
                  ? classificationFaDigits(detailCourse.totalHours) + ' ساعت'
                  : '—',
              },
            ],
          })
        )
      : null
  );
}

function classificationStaffId(row) {
  if (!row) return '';
  return String(row.personnelId || row.id || '').trim();
}

function classificationStaffName(row) {
  if (!row) return '';
  return String(row.displayName || row.fullName || '').trim();
}

function classificationStaffMatchesQuery(row, query) {
  var q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  var hay = [
    classificationStaffName(row),
    row && row.nationalId,
    row && row.nationalCode,
    row && row.personnelPosition,
    row && row.major,
    row && row.majorLabel,
    row && row.majorGroup,
    row && row.majorGroupLabel,
    row && row.ineligibilityReason,
  ]
    .map(function (x) { return String(x || '').toLowerCase(); })
    .join(' ');
  return hay.indexOf(q) >= 0;
}

/** انتخاب مربی/کارشناس: جدول + تب مطابق/همه — مثل هنرجو و مجوز */
function ClassificationStaffPicker(props) {
  var rows = Array.isArray(props.rows) ? props.rows : [];
  var value = String(props.value || '');
  var onChange = props.onChange;
  var disabled = !!props.disabled;
  var label = props.label || 'پرسنل';
  var hideLabel = !!props.hideLabel;
  var required = props.required !== false;
  var allowClear = !!props.allowClear;
  var radioName = props.radioName || 'classification-staff';
  var excludeId = String(props.excludeId || '');

  var _tab = React.useState('matching');
  var listTab = _tab[0];
  var setListTab = _tab[1];
  var _query = React.useState('');
  var query = _query[0];
  var setQuery = _query[1];
  var _page = React.useState(1);
  var page = _page[0];
  var setPage = _page[1];
  var _pageSize = React.useState(10);
  var pageSize = _pageSize[0];
  var setPageSize = _pageSize[1];

  var pool = React.useMemo(function () {
    return (rows || []).filter(function (row) {
      var id = classificationStaffId(row);
      if (!id) return false;
      if (excludeId && id === excludeId) return false;
      return true;
    });
  }, [rows, excludeId]);

  var matchingPool = React.useMemo(function () {
    return pool.filter(function (row) {
      return row.selectable !== false || classificationStaffId(row) === value;
    });
  }, [pool, value]);

  var tabPool = listTab === 'matching' ? matchingPool : pool;

  var visible = React.useMemo(function () {
    return tabPool.filter(function (row) {
      return classificationStaffMatchesQuery(row, query);
    });
  }, [tabPool, query]);

  var totalPages = Math.max(1, Math.ceil(visible.length / pageSize) || 1);
  var safePage = Math.min(page, totalPages);
  var pageRows = React.useMemo(function () {
    var start = (safePage - 1) * pageSize;
    return visible.slice(start, start + pageSize);
  }, [visible, safePage, pageSize]);

  React.useEffect(function () {
    setPage(1);
  }, [query, listTab, pageSize, excludeId]);

  React.useEffect(function () {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  function handlePageSizeChange(size) {
    setPageSize(Number(size) || 10);
    setPage(1);
  }

  var selectedRow = React.useMemo(function () {
    return pool.find(function (row) {
      return classificationStaffId(row) === value;
    }) || null;
  }, [pool, value]);

  function staffStatusTag(row, isSelectable) {
    if (isSelectable) {
      return { tone: 'success', label: 'قابل انتخاب', tip: '' };
    }
    var reason = String(row && row.ineligibilityReason || '').trim();
    var tip = reason || 'فقط نمایشی';
    if (reason.indexOf('گروه رشته') >= 0) {
      return { tone: 'neutral', label: 'ناهم‌خوان با مجوز', tip: tip };
    }
    if (reason.indexOf('تخصیص') >= 0 || reason.indexOf('کلاس') >= 0) {
      return { tone: 'neutral', label: 'در کلاس دیگر', tip: tip };
    }
    return { tone: 'neutral', label: reason || 'فقط نمایشی', tip: tip };
  }

  return React.createElement('div', { className: 'space-y-3' },
    !hideLabel || (allowClear && value)
      ? React.createElement('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
          !hideLabel
            ? React.createElement('label', { className: 'text-sm font-semibold text-slate-700 block' },
                label,
                required
                  ? React.createElement('span', { className: 'text-red-500 mr-1' }, '*')
                  : React.createElement('span', { className: 'text-slate-400 font-normal mr-1 text-xs' }, '(اختیاری)')
              )
            : React.createElement('span', null),
          allowClear && value
            ? React.createElement('button', {
                type: 'button',
                disabled: disabled,
                onClick: function () {
                  if (disabled || typeof onChange !== 'function') return;
                  onChange('');
                },
                className: 'text-xs text-slate-600 hover:text-slate-900 underline disabled:opacity-50',
              }, 'پاک کردن انتخاب')
            : null
        )
      : null,
    React.createElement(ClassificationSegment, {
      value: listTab,
      onChange: setListTab,
      options: [
        { key: 'matching', label: 'مرتبط با کلاس', count: matchingPool.length },
        { key: 'all', label: 'همه', count: pool.length },
      ],
    }),
    React.createElement('div', { className: 'clsf-toolbar' },
      React.createElement(ClassificationSearch, {
        label: label,
        value: query,
        disabled: disabled,
        onChange: setQuery,
        placeholder: 'جستجو بر اساس نام، کد ملی یا سمت',
      })
    ),
    React.createElement('div', { className: 'clsf-table-wrap clsf-table-wrap--paged' },
      React.createElement('div', { className: 'clsf-table-scroll' },
        React.createElement('table', { className: 'clsf-table clsf-table--compact' },
          React.createElement('thead', null,
            React.createElement('tr', null,
              React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
              React.createElement('th', { className: 'clsf-col-check' }, 'انتخاب'),
              React.createElement('th', null, 'نام'),
              React.createElement('th', null, 'کد ملی'),
              React.createElement('th', null, 'سمت'),
              React.createElement('th', null, 'گروه رشته'),
              React.createElement('th', null, 'رشته'),
              React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت')
            )
          ),
          React.createElement('tbody', null,
            pageRows.length === 0
              ? React.createElement('tr', null,
                  React.createElement('td', {
                    colSpan: 8,
                    className: 'clsf-table-empty',
                  }, query
                    ? 'موردی با این جستجو یافت نشد.'
                    : (listTab === 'matching'
                      ? 'مربی ناظری با شرایط انتخاب‌شده پیدا نشد.'
                      : 'مربی ناظری برای نمایش نیست.'))
                )
              : pageRows.map(function (row, idx) {
                  var id = classificationStaffId(row);
                  var selected = id === value;
                  var isSelectable = row.selectable !== false || selected;
                  var groupLabel = String(row.majorGroupLabel || row.majorGroup || '').trim() || '—';
                  var majorLabel = String(row.majorLabel || row.major || '').trim() || '—';
                  var national = String(row.nationalCode || row.nationalId || '').trim();
                  var status = staffStatusTag(row, isSelectable);
                  var rowNo = (safePage - 1) * pageSize + idx + 1;
                  return React.createElement('tr', {
                    key: id,
                    className:
                      (selected ? 'is-selected ' : '') +
                      (isSelectable && !disabled
                        ? ''
                        : 'is-muted'),
                    onClick: function () {
                      if (disabled || !isSelectable || typeof onChange !== 'function') return;
                      onChange(id);
                    },
                  },
                    React.createElement('td', { className: 'clsf-row-num' },
                      classificationFaDigits(rowNo)
                    ),
                    React.createElement('td', { className: 'clsf-col-check' },
                      React.createElement('input', {
                        type: 'radio',
                        name: radioName,
                        disabled: disabled || !isSelectable,
                        checked: selected,
                        onChange: function () {
                          if (disabled || !isSelectable || typeof onChange !== 'function') return;
                          onChange(id);
                        },
                        onClick: function (e) { e.stopPropagation(); },
                      })
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-title',
                      title: classificationStaffName(row) || '—',
                    },
                      React.createElement('div', { className: 'truncate' }, classificationStaffName(row) || '—')
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-code whitespace-nowrap',
                    }, classificationFaDigits(national || '—')),
                    React.createElement('td', { className: 'whitespace-nowrap' },
                      row.personnelPosition || '—'
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-clip',
                      title: groupLabel,
                    },
                      React.createElement('div', { className: 'truncate' }, groupLabel)
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-clip',
                      title: majorLabel,
                    },
                      React.createElement('div', { className: 'truncate' }, majorLabel)
                    ),
                    React.createElement('td', { className: 'clsf-col-status' },
                      React.createElement('span', { title: status.tip || undefined },
                        React.createElement(ClassificationStatusTag, { tone: status.tone }, status.label)
                      )
                    )
                  );
                })
          )
        )
      ),
      React.createElement(ClassificationTablePager, {
        total: visible.length,
        page: safePage,
        pageSize: pageSize,
        pageSizes: [10, 20, 30, 50, 100],
        onPageChange: setPage,
        onPageSizeChange: handlePageSizeChange,
      })
    ),
    selectedRow
      ? React.createElement(ClassificationContextBar, {
          kicker: 'مربی انتخاب‌شده',
          title: classificationStaffName(selectedRow) || '—',
          meta: [
            selectedRow.personnelPosition,
            selectedRow.nationalCode || selectedRow.nationalId
              ? ('کد ملی ' + classificationFaDigits(selectedRow.nationalCode || selectedRow.nationalId))
              : '',
          ].filter(Boolean).join(' · '),
        })
      : null
  );
}

function ClassificationDisabledWorkshopExpertSkeleton() {
  return null;
}


function ClassClassificationPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var storeClasses = useStore(function (s) { return s.classes || []; });
  var hashQuery = typeof getHashQueryParams === 'function' ? getHashQueryParams() : {};
  var locationScopeFilter = String(hashQuery.locationScope || '').trim();
  var editClassId = String(hashQuery.id || hashQuery.classId || '').trim();
  var presetCourseId = String(hashQuery.coursePermissionId || '').trim();

  var wizardSteps = React.useMemo(function () {
    if (typeof ClassificationFormSpecApi !== 'undefined') {
      var fromSpec = ClassificationFormSpecApi.getWizardSteps();
      if (Array.isArray(fromSpec) && fromSpec.length >= 5) return fromSpec;
    }
    return [
      { key: 'course', title: 'انتخاب مجوز' },
      { key: 'className', title: 'نام کلاس' },
      { key: 'students', title: 'انتخاب هنرجو' },
      { key: 'supervisor', title: 'تخصیص مربی ناظر' },
      { key: 'summary', title: 'بازبینی' },
    ];
  }, []);

  var _activeStep = React.useState(0);
  var activeStep = _activeStep[0];
  var setActiveStep = _activeStep[1];

  var _courses = React.useState([]);
  var courses = _courses[0];
  var setCourses = _courses[1];
  var _loadingCourses = React.useState(true);
  var loadingCourses = _loadingCourses[0];
  var setLoadingCourses = _loadingCourses[1];

  var _selectedCourseId = React.useState('');
  var selectedCourseId = _selectedCourseId[0];
  var setSelectedCourseId = _selectedCourseId[1];

  var _students = React.useState([]);
  var students = _students[0];
  var setStudents = _students[1];
  var _loadingStudents = React.useState(false);
  var loadingStudents = _loadingStudents[0];
  var setLoadingStudents = _loadingStudents[1];

  var _selectedStudentIds = React.useState([]);
  var selectedStudentIds = _selectedStudentIds[0];
  var setSelectedStudentIds = _selectedStudentIds[1];

  var _className = React.useState('');
  var className = _className[0];
  var setClassName = _className[1];

  var _classNameError = React.useState('');
  var classNameError = _classNameError[0];
  var setClassNameError = _classNameError[1];

  var _confirmChecked = React.useState(false);
  var confirmChecked = _confirmChecked[0];
  var setConfirmChecked = _confirmChecked[1];

  var _dirty = React.useState(false);
  var dirty = _dirty[0];
  var setDirty = _dirty[1];
  var _leaveOpen = React.useState(false);
  var leaveOpen = _leaveOpen[0];
  var setLeaveOpen = _leaveOpen[1];
  var pendingLeaveRef = React.useRef(null);
  var returnToReviewRef = React.useRef(false);
  var _studentsEditUnlocked = React.useState(false);
  var studentsEditUnlocked = _studentsEditUnlocked[0];
  var setStudentsEditUnlocked = _studentsEditUnlocked[1];
  var _studentsEditConfirmOpen = React.useState(false);
  var studentsEditConfirmOpen = _studentsEditConfirmOpen[0];
  var setStudentsEditConfirmOpen = _studentsEditConfirmOpen[1];
  var pendingStudentsNavRef = React.useRef(null);
  var _maxReached = React.useState(0);
  var maxReached = _maxReached[0];
  var setMaxReached = _maxReached[1];
  var _studentFiltersOpen = React.useState(false);
  var studentFiltersOpen = _studentFiltersOpen[0];
  var setStudentFiltersOpen = _studentFiltersOpen[1];
  var studentFiltersMenuRef = React.useRef(null);
  var _reviewStudentsOpen = React.useState(false);
  var reviewStudentsOpen = _reviewStudentsOpen[0];
  var setReviewStudentsOpen = _reviewStudentsOpen[1];
  var _studentsError = React.useState('');
  var studentsError = _studentsError[0];
  var setStudentsError = _studentsError[1];
  var _studentsRetry = React.useState(0);
  var studentsRetry = _studentsRetry[0];
  var setStudentsRetry = _studentsRetry[1];

  var _saving = React.useState(false);
  var saving = _saving[0];
  var setSaving = _saving[1];

  var _savingDraft = React.useState(false);
  var savingDraft = _savingDraft[0];
  var setSavingDraft = _savingDraft[1];

  var _editingClassId = React.useState('');
  var editingClassId = _editingClassId[0];
  var setEditingClassId = _editingClassId[1];

  /** کلاس تکمیل‌شده: مجوز دوره قفل است؛ نام/هنرجو/مربی قابل ویرایش. */
  var _permitLocked = React.useState(false);
  var permitLocked = _permitLocked[0];
  var setPermitLocked = _permitLocked[1];

  /** پس از تأیید نهایی نمرات: کل ویرایش کلاس‌بندی ممنوع. */
  var _gradesFinalized = React.useState(false);
  var gradesFinalized = _gradesFinalized[0];
  var setGradesFinalized = _gradesFinalized[1];

  var _lockedCourseFallback = React.useState(null);
  var lockedCourseFallback = _lockedCourseFallback[0];
  var setLockedCourseFallback = _lockedCourseFallback[1];

  var _internalMentorId = React.useState('');
  var internalMentorId = _internalMentorId[0];
  var setInternalMentorId = _internalMentorId[1];

  var _workshopExpertId = React.useState('');
  var workshopExpertId = _workshopExpertId[0];
  var setWorkshopExpertId = _workshopExpertId[1];

  var _studentSearch = React.useState('');
  var studentSearch = _studentSearch[0];
  var setStudentSearch = _studentSearch[1];
  var _studentListTab = React.useState('matching');
  var studentListTab = _studentListTab[0];
  var setStudentListTab = _studentListTab[1];
  var _studentPage = React.useState(1);
  var studentPage = _studentPage[0];
  var setStudentPage = _studentPage[1];
  var _studentPageSize = React.useState(10);
  var studentPageSize = _studentPageSize[0];
  var setStudentPageSize = _studentPageSize[1];
  var _studentFilters = React.useState({
    grade: 'all',
    major: 'all',
    priority: 'all',
    location: 'all',
  });
  var studentFilters = _studentFilters[0];
  var setStudentFilters = _studentFilters[1];

  var _supervisors = React.useState([]);
  var supervisors = _supervisors[0];
  var setSupervisors = _supervisors[1];
  var _loadingSupervisors = React.useState(false);
  var loadingSupervisors = _loadingSupervisors[0];
  var setLoadingSupervisors = _loadingSupervisors[1];

  var canWrite = legacyCanRenderWriteActions('classes', currentUser);

  var workspaceEnsuredRef = React.useRef(false);
  /** فقط یک‌بار به‌ازای هر id هیدریت کن تا به‌روزرسانی store مرحله را به عقب نیندازد. */
  var hydratedEditClassIdRef = React.useRef('');
  var schoolClassesRef = React.useRef(storeClasses || []);

  React.useEffect(function () {
    schoolClassesRef.current = storeClasses || [];
  }, [storeClasses]);

  var filteredCourses = React.useMemo(function () {
    if (!locationScopeFilter) return courses;
    return (courses || []).filter(function (c) {
      return String(c.locationScope || '') === locationScopeFilter;
    });
  }, [courses, locationScopeFilter]);

  var selectedCourse = React.useMemo(function () {
    var fromList = (filteredCourses || []).find(function (c) {
      return String(c.coursePermissionId || c.id) === String(selectedCourseId);
    });
    if (fromList) return fromList;
    if (
      lockedCourseFallback &&
      String(lockedCourseFallback.coursePermissionId || '') === String(selectedCourseId)
    ) {
      return lockedCourseFallback;
    }
    return null;
  }, [filteredCourses, selectedCourseId, lockedCourseFallback]);

  var selectedStudentRows = React.useMemo(function () {
    return (students || []).filter(function (st) {
      return selectedStudentIds.indexOf(String(st.id)) >= 0;
    });
  }, [students, selectedStudentIds]);

  var matchingStudentsPool = React.useMemo(function () {
    return (students || []).filter(function (st) { return !!st.selectable; });
  }, [students]);

  var studentTabPool = React.useMemo(function () {
    return studentListTab === 'matching' ? matchingStudentsPool : (students || []);
  }, [studentListTab, matchingStudentsPool, students]);

  var studentGradeOptions = React.useMemo(function () {
    var set = {};
    (students || []).forEach(function (st) {
      var g = String(st.grade || '').trim();
      if (g) set[g] = true;
    });
    return [{ value: 'all', label: 'همه پایه‌ها' }].concat(
      Object.keys(set).sort().map(function (g) {
        return { value: g, label: 'پایه ' + (typeof fa === 'function' ? fa(g) : g) };
      })
    );
  }, [students]);

  var studentMajorOptions = React.useMemo(function () {
    var set = {};
    (students || []).forEach(function (st) {
      var m = String(st.major || st.majorLabel || '').trim();
      if (m) set[m] = true;
    });
    return [{ value: 'all', label: 'همه رشته‌ها' }].concat(
      Object.keys(set).sort().map(function (m) {
        return { value: m, label: m };
      })
    );
  }, [students]);

  var filteredStudents = React.useMemo(function () {
    var needle = String(studentSearch || '').trim().toLowerCase();
    return (studentTabPool || []).filter(function (st) {
      if (studentFilters.grade !== 'all' && String(st.grade || '') !== String(studentFilters.grade)) {
        return false;
      }
      if (studentFilters.major !== 'all') {
        var major = String(st.major || st.majorLabel || '').trim();
        if (major !== String(studentFilters.major)) return false;
      }
      if (studentFilters.priority !== 'all') {
        var priority = classificationMatchPriority(st);
        if (priority.level !== studentFilters.priority) return false;
      }
      if (studentFilters.location === 'ready' && !st.selectable) return false;
      if (studentFilters.location === 'with_location' && st.missingApprovedLocation) return false;
      if (studentFilters.location === 'missing_location' && !st.missingApprovedLocation) return false;
      if (!needle) return true;
      var hay = [
        st.fullName,
        st.nationalCode,
        st.studentCode,
        st.major,
        st.majorLabel,
        st.majorGroup,
        st.majorGroupLabel,
        st.internshipCenterName,
      ].map(function (x) { return String(x || '').toLowerCase(); }).join(' ');
      return hay.indexOf(needle) >= 0;
    });
  }, [studentTabPool, studentSearch, studentFilters]);

  var studentTotalPages = Math.max(1, Math.ceil(filteredStudents.length / studentPageSize) || 1);
  var studentSafePage = Math.min(studentPage, studentTotalPages);
  var studentPageRows = React.useMemo(function () {
    var start = (studentSafePage - 1) * studentPageSize;
    return filteredStudents.slice(start, start + studentPageSize);
  }, [filteredStudents, studentSafePage, studentPageSize]);

  React.useEffect(function () {
    setStudentPage(1);
  }, [studentSearch, studentFilters, studentListTab, studentPageSize]);

  React.useEffect(function () {
    if (studentPage !== studentSafePage) setStudentPage(studentSafePage);
  }, [studentPage, studentSafePage]);

  React.useEffect(function () {
    if (!studentFiltersOpen) return undefined;
    function onDocPointerDown(e) {
      var root = studentFiltersMenuRef.current;
      if (!root) return;
      if (e.target && root.contains(e.target)) return;
      setStudentFiltersOpen(false);
    }
    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('touchstart', onDocPointerDown);
    return function () {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('touchstart', onDocPointerDown);
    };
  }, [studentFiltersOpen]);

  function handleStudentPageSizeChange(size) {
    setStudentPageSize(Number(size) || 10);
    setStudentPage(1);
  }

  var studentAdvancedFilterFields = [
    {
      key: 'grade',
      label: 'پایه',
      type: 'select',
      value: studentFilters.grade,
      options: studentGradeOptions,
    },
    {
      key: 'major',
      label: 'رشته',
      type: 'select',
      value: studentFilters.major,
      options: studentMajorOptions,
    },
    {
      key: 'priority',
      label: 'اولویت تطبیق',
      type: 'select',
      value: studentFilters.priority,
      options: [
        { value: 'all', label: 'همه اولویت‌ها' },
        { value: 'high', label: 'بالا' },
        { value: 'medium', label: 'متوسط' },
        { value: 'low', label: 'پایین' },
      ],
    },
    {
      key: 'location',
      label: 'وضعیت محل',
      type: 'select',
      value: studentFilters.location,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'with_location', label: 'دارای محل تأییدشده' },
        { value: 'missing_location', label: 'بدون محل تأییدشده' },
        { value: 'ready', label: 'فقط واجد شرایط انتخاب' },
      ],
    },
  ];

  function resetStudentFilters() {
    setStudentSearch('');
    setStudentFilters({
      grade: 'all',
      major: 'all',
      priority: 'all',
      location: 'all',
    });
  }

  var isOutsidePermit = selectedCourse && String(selectedCourse.locationScope || '') === 'outside_school';

  React.useEffect(function () {
    if (typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.loadOperationalClasses) {
      return;
    }
    var cancelled = false;
    ClassificationFlowApi.loadOperationalClasses()
      .then(function (rows) {
        if (cancelled) return;
        var list = Array.isArray(rows) ? rows : [];
        schoolClassesRef.current = list;
        if (typeof Store !== 'undefined' && Store.update) {
          Store.update(function (prev) {
            // فقط اگر لیست خالی است پر کن؛ جایگزین کامل باعث ریست ویزارد نشود
            if ((prev.classes || []).length) return {};
            return { classes: list };
          });
        }
      })
      .catch(function (err) {
        if (cancelled) return;
        console.error('[ClassClassificationPage] school classes', err);
      });
    return function () { cancelled = true; };
  }, []);

  React.useEffect(function () {
    if (!canWrite || typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.ensureWorkspace) {
      return;
    }
    if (workspaceEnsuredRef.current) return;
    workspaceEnsuredRef.current = true;
    var cancelled = false;
    ClassificationFlowApi.ensureWorkspace({
      operationalClassId: editClassId || undefined,
      coursePermissionId: !editClassId && presetCourseId ? presetCourseId : undefined,
      locationScope: locationScopeFilter || undefined,
    }).then(function (row) {
      if (cancelled || !row || !row.id) return;
      var ensuredId = String(row.id);
      if (!editClassId) {
        setEditingClassId(ensuredId);
        // id را در URL بگذار تا remount / Strict Mode دوباره workspace خالی نسازد
        if (typeof Actions !== 'undefined' && Actions.navigate) {
          var navParams = { id: ensuredId };
          if (presetCourseId) navParams.coursePermissionId = presetCourseId;
          if (locationScopeFilter) navParams.locationScope = locationScopeFilter;
          Actions.navigate('class-classification', navParams);
        }
      }
      if (typeof Store !== 'undefined' && Store.update) {
        Store.update(function (prev) {
          var list = prev.classes || [];
          var merged = list.some(function (c) { return String(c.id) === ensuredId; })
            ? list.map(function (c) { return String(c.id) === ensuredId ? Object.assign({}, c, row) : c; })
            : list.concat([row]);
          return { classes: merged };
        });
      }
    }).catch(function (err) {
      if (cancelled) return;
      console.error('[ClassClassificationPage] workspace', err);
      Actions.showToast(err.message || 'خطا در آماده\u200cسازی گردش\u200cکار', 'error');
    });
    return function () { cancelled = true; };
  }, [canWrite, editClassId, presetCourseId, locationScopeFilter]);

  React.useEffect(function () {
    if (typeof ClassificationFlowApi === 'undefined') {
      setLoadingCourses(false);
      return;
    }
    setLoadingCourses(true);
    ClassificationFlowApi.loadApprovedCourses()
      .then(function (rows) {
        setCourses(Array.isArray(rows) ? rows : []);
      })
      .catch(function (err) {
        console.error('[ClassClassificationPage] courses', err);
        Actions.showToast(err.message || 'خطا در بارگذاری مجوزها', 'error');
        setCourses([]);
      })
      .finally(function () { setLoadingCourses(false); });
  }, []);

  React.useEffect(function () {
    if (!editClassId) {
      hydratedEditClassIdRef.current = '';
      return;
    }
    if (hydratedEditClassIdRef.current === editClassId) return;

    var cancelled = false;
    var existing = (storeClasses || []).find(function (c) { return String(c.id) === editClassId; });

    function hydrateFromClass(row, options) {
      if (cancelled || !row) return;
      var opts = options || {};
      if (opts.markHydrated !== false) {
        hydratedEditClassIdRef.current = editClassId;
      }
      setEditingClassId(editClassId);
      setClassName(String(row.name || row.className || ''));
      if (row.coursePermissionId) setSelectedCourseId(String(row.coursePermissionId));
      var studentIds = Array.isArray(row.studentIds)
        ? row.studentIds.map(String)
        : Array.isArray(row.selectedStudentIds)
          ? row.selectedStudentIds.map(String)
          : [];
      if (studentIds.length) {
        setSelectedStudentIds(studentIds);
      }
      if (row.supervisorId || row.internalMentorId) {
        setInternalMentorId(String(row.supervisorId || row.internalMentorId));
      }
      if (row.workshopExpertId) {
        setWorkshopExpertId(String(row.workshopExpertId));
      } else if (opts.clearWorkshop !== false) {
        setWorkshopExpertId('');
      }
      var completed = row.classificationComplete === true;
      setPermitLocked(completed);
      setGradesFinalized(row.gradesFinalized === true);
      if (completed && row.coursePermissionId) {
        setLockedCourseFallback({
          coursePermissionId: String(row.coursePermissionId),
          id: String(row.coursePermissionId),
          displayName: String(row.name || row.className || row.coursePermissionId),
          planTitle: String(row.name || row.className || ''),
          grade: String(row.grade || ''),
          major: String(row.major || ''),
          majorGroup: String(row.majorGroup || ''),
          locationScope: String(row.locationScope || row.classType || ''),
          periodType: String(row.periodType || ''),
          academicYear: String(row.academicYear || ''),
          timingPermissionId: String(row.timingPermissionId || ''),
          permissionItemId: String(row.permissionItemId || row.courseId || ''),
        });
      } else if (!completed) {
        setLockedCourseFallback(null);
      }
      // ویرایش کلاس تکمیل‌شده: از مرحله اول (مجوز — فقط نمایش)
      if (completed) {
        setActiveStep(0);
        setMaxReached(4);
      } else if (typeof row.wizardStep === 'number' && Number.isFinite(row.wizardStep)) {
        var storedStep = Math.trunc(row.wizardStep);
        var mappedStep = storedStep;
        // سرور اندیس چهارمرحله‌ای را نگه می‌دارد: ۰ مجوز، ۱ نام/هنرجو، ۲ مربی، ۳ بازبینی.
        if (Number(row.wizardStepSchema) !== 5) {
          if (storedStep <= 0) mappedStep = 0;
          else if (storedStep === 1) mappedStep = studentIds.length ? 2 : 1;
          else mappedStep = storedStep + 1;
        }
        mappedStep = Math.max(0, Math.min(4, mappedStep));
        setActiveStep(mappedStep);
        setMaxReached(mappedStep);
      } else if (row.classificationComplete === false || String(row.status || '') === 'draft') {
        var draftStep = 0;
        if (studentIds.length) draftStep = 2;
        else if (String(row.name || row.className || '').trim()) draftStep = 1;
        else if (row.coursePermissionId) draftStep = 0;
        setActiveStep(draftStep);
        setMaxReached(draftStep);
      }
    }

    // hydrate خوش‌بینانه از store — ولی همیشه از API هم می‌خوانیم تا studentIds کامل باشد
    if (existing) {
      hydrateFromClass(existing, { markHydrated: false });
    }
    if (typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.loadOperationalClassById) {
      if (existing) hydratedEditClassIdRef.current = editClassId;
      return function () { cancelled = true; };
    }
    ClassificationFlowApi.loadOperationalClassById(editClassId)
      .then(function (row) {
        if (cancelled || !row || !row.id) {
          if (existing) hydratedEditClassIdRef.current = editClassId;
          return;
        }
        hydrateFromClass(row, { markHydrated: true });
        if (row.gradesFinalized === true) {
          Actions.showToast(
            'کلاس تکمیل‌شده را می‌توانید ویرایش کنید. اگر هنرجو عوض شود و نمره نهایی باشد، خروجی تارگت تا تأیید مجدد نمره معتبر نیست.',
            'info',
          );
        }
        if (typeof Store !== 'undefined' && Store.update) {
          Store.update(function (prev) {
            var list = prev.classes || [];
            var merged = list.some(function (c) { return String(c.id) === String(row.id); })
              ? list.map(function (c) { return String(c.id) === String(row.id) ? Object.assign({}, c, row) : c; })
              : list.concat([row]);
            return { classes: merged };
          });
        }
      })
      .catch(function (err) {
        if (cancelled) return;
        if (existing) hydratedEditClassIdRef.current = editClassId;
        console.error('[ClassClassificationPage] load class', err);
        Actions.showToast(err.message || 'خطا در بارگذاری پیش\u200cنویس', 'error');
      });
    return function () { cancelled = true; };
  }, [editClassId]);

  React.useEffect(function () {
    if (!editClassId && presetCourseId && !selectedCourseId) {
      setSelectedCourseId(presetCourseId);
    }
  }, [presetCourseId, editClassId, selectedCourseId]);

  React.useEffect(function () {
    if (!selectedCourseId || typeof ClassificationFlowApi === 'undefined') {
      setStudents([]);
      if (!editingClassId) setSelectedStudentIds([]);
      return;
    }
    setLoadingStudents(true);
    setStudentsError('');
    ClassificationFlowApi.loadEligibleStudents(selectedCourseId, {
      excludeClassId: editingClassId || undefined,
    })
      .then(function (rows) {
        var list = Array.isArray(rows) ? rows : [];
        setStudents(list);
        var preselected = list
          .filter(function (s) { return s.selected; })
          .map(function (s) { return String(s.id); });
        if (editingClassId) {
          // ویرایش: هنرجویان فعلی کلاس باید انتخاب‌شده بمانند
          if (preselected.length) {
            setSelectedStudentIds(preselected);
          }
        } else if (preselected.length) {
          setSelectedStudentIds(preselected);
        }
      })
      .catch(function (err) {
        console.error('[ClassClassificationPage] students', err);
        setStudentsError(err.message || 'لیست هنرجویان دریافت نشد.');
        setStudents([]);
      })
      .finally(function () { setLoadingStudents(false); });
  }, [selectedCourseId, editingClassId, studentsRetry]);

  React.useEffect(function () {
    if (!selectedCourseId || typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.loadEducationalPersonnel) {
      setSupervisors([]);
      return;
    }
    setLoadingSupervisors(true);
    ClassificationFlowApi.loadEducationalPersonnel(selectedCourseId, {
      majorGroup: selectedCourse
        ? (selectedCourse.vocationalGroupKey || selectedCourse.majorGroup || '')
        : '',
    })
      .then(function (rows) {
        setSupervisors(Array.isArray(rows) ? rows : []);
      })
      .catch(function () { setSupervisors([]); })
      .finally(function () { setLoadingSupervisors(false); });
  }, [selectedCourseId, selectedCourse]);

  function toggleStudent(id) {
    if (permitLocked && !studentsEditUnlocked) {
      pendingStudentsNavRef.current = null;
      setStudentsEditConfirmOpen(true);
      return;
    }
    setDirty(true);
    setSelectedStudentIds(function (prev) {
      var sid = String(id);
      if (prev.indexOf(sid) >= 0) return prev.filter(function (x) { return x !== sid; });
      if (prev.length >= 30) {
        Actions.showToast('حداکثر انتخاب ۳۰ هنرجو مجاز است.', 'warning');
        return prev;
      }
      return prev.concat([sid]);
    });
  }

  /** انتخاب دسته‌ای از لیست فیلترشده — حداکثر ۳۰ نفر در مجموع */
  function selectFilteredStudentsBatch(mode) {
    if (permitLocked && !studentsEditUnlocked) {
      pendingStudentsNavRef.current = null;
      setStudentsEditConfirmOpen(true);
      return;
    }
    setDirty(true);
    var selectableIds = (filteredStudents || [])
      .filter(function (st) { return !!st.selectable; })
      .map(function (st) { return String(st.id); });
    if (!selectableIds.length) {
      Actions.showToast('هنرجوی قابل انتخابی در فهرست فیلترشده نیست.', 'warning');
      return;
    }
    var current = Array.isArray(selectedStudentIds) ? selectedStudentIds.slice() : [];
    if (mode === 'clear-filtered') {
      var drop = {};
      selectableIds.forEach(function (id) { drop[id] = true; });
      setSelectedStudentIds(current.filter(function (id) { return !drop[id]; }));
      return;
    }
    var have = {};
    current.forEach(function (id) { have[id] = true; });
    var next = current.slice();
    var added = 0;
    var skippedCap = false;
    for (var i = 0; i < selectableIds.length; i += 1) {
      var sid = selectableIds[i];
      if (have[sid]) continue;
      if (next.length >= 30) {
        skippedCap = true;
        break;
      }
      next.push(sid);
      have[sid] = true;
      added += 1;
    }
    setSelectedStudentIds(next);
    if (skippedCap) {
      Actions.showToast('حداکثر ۳۰ هنرجو انتخاب شد (سقف کلاس).', 'warning');
    } else if (added === 0) {
      Actions.showToast('همهٔ موارد قابل انتخاب این فهرست از قبل انتخاب شده‌اند.', 'info');
    }
  }

  function normalizeClassNameKey(value) {
    return String(value || '').trim().toLowerCase();
  }

  function findDuplicateSchoolClassName(name, excludeId, classesList) {
    var key = normalizeClassNameKey(name);
    if (!key) return null;
    var exclude = String(excludeId || '').trim();
    var list = Array.isArray(classesList) ? classesList : (storeClasses || []);
    for (var i = 0; i < list.length; i += 1) {
      var c = list[i];
      if (!c) continue;
      if (exclude && String(c.id) === exclude) continue;
      if (String(c.status || '') === 'archived') continue;
      var other = normalizeClassNameKey(c.name || c.className || '');
      if (!other) continue;
      // پیش‌نویس‌های خودکار workspace را نادیده بگیر
      if (other.indexOf('پیش\u200cنویس') === 0 || other.indexOf('پیشنویس') === 0) continue;
      if (other === key) return c;
    }
    return null;
  }

  function validateStep(stepIndex, classesList) {
    if (stepIndex === 0) {
      if (!selectedCourse) {
        Actions.showToast('مجوز دوره را انتخاب کنید.', 'warning');
        return false;
      }
      return true;
    }
    if (stepIndex === 1) {
      var trimmedName = String(className || '').trim();
      if (!trimmedName) {
        setClassNameError('نام کلاس الزامی است.');
        Actions.showToast('نام کلاس الزامی است.', 'warning');
        return false;
      }
      var dup = findDuplicateSchoolClassName(trimmedName, editingClassId, classesList);
      if (dup) {
        var dupMsg =
          'قبلاً کلاسی با این نام در این مدرسه ایجاد شده است. برای کلاس جدید نام دیگری انتخاب کنید.';
        setClassNameError(dupMsg);
        Actions.showToast(dupMsg, 'warning');
        return false;
      }
      setClassNameError('');
      return true;
    }
    if (stepIndex === 2) {
      if (!selectedStudentIds.length) {
        Actions.showToast('حداقل یک هنرجو انتخاب کنید.', 'warning');
        return false;
      }
      if (selectedStudentIds.length > 30) {
        Actions.showToast('حداکثر انتخاب ۳۰ هنرجو مجاز است.', 'warning');
        return false;
      }
      return true;
    }
    if (stepIndex === 3) {
      if (!String(internalMentorId || '').trim()) {
        Actions.showToast('انتخاب مربی ناظر الزامی است.', 'warning');
        return false;
      }
      return true;
    }
    if (stepIndex === 4) {
      if (!confirmChecked) {
        Actions.showToast('تأیید نهایی کلاس‌بندی را علامت بزنید.', 'warning');
        return false;
      }
      return true;
    }
    return true;
  }

  function validateDraftStep(stepIndex) {
    if (stepIndex === 0) {
      if (!selectedCourse) {
        Actions.showToast('مجوز دوره را انتخاب کنید.', 'warning');
        return false;
      }
      return true;
    }
    if (selectedStudentIds.length > 30) {
      Actions.showToast('حداکثر انتخاب ۳۰ هنرجو مجاز است.', 'warning');
      return false;
    }
    var trimmedDraftName = String(className || '').trim();
    if (trimmedDraftName) {
      var draftDup = findDuplicateSchoolClassName(trimmedDraftName, editingClassId, storeClasses);
      if (draftDup) {
        var draftDupMsg =
          'قبلاً کلاسی با این نام در این مدرسه ایجاد شده است. برای کلاس جدید نام دیگری انتخاب کنید.';
        setClassNameError(draftDupMsg);
        Actions.showToast(draftDupMsg, 'warning');
        return false;
      }
    }
    return true;
  }

  function needsStudentsEditConfirm() {
    return !!permitLocked && !studentsEditUnlocked;
  }

  // اندیس UI پنج‌مرحله‌ای را به قرارداد فعلی سرور (۰ تا ۳) برمی‌گرداند تا گره فلو جابه‌جا نشود.
  function toLegacyWizardStep(uiStep) {
    var step = Math.max(0, Math.min(4, Math.trunc(Number(uiStep) || 0)));
    if (step <= 0) return 0;
    if (step <= 2) return 1;
    if (step === 3) return 2;
    return 3;
  }

  function goToStep(index) {
    var next = Math.max(0, Math.min(Number(index) || 0, wizardSteps.length - 1));
    if (next > maxReached) {
      return;
    }
    if (next === 2 && needsStudentsEditConfirm()) {
      pendingStudentsNavRef.current = next;
      setStudentsEditConfirmOpen(true);
      return;
    }
    setActiveStep(next);
  }

  function unlockAndGoToStep(next) {
    var target = Math.max(0, Math.min(Number(next) || 0, wizardSteps.length - 1));
    if (target === 2 && needsStudentsEditConfirm()) {
      pendingStudentsNavRef.current = target;
      setStudentsEditConfirmOpen(true);
      return;
    }
    setMaxReached(function (m) { return Math.max(m, target); });
    setActiveStep(target);
  }

  function advanceStep() {
    var next;
    if (returnToReviewRef.current && activeStep < 4) {
      returnToReviewRef.current = false;
      next = 4;
    } else {
      next = Math.min(activeStep + 1, wizardSteps.length - 1);
    }
    unlockAndGoToStep(next);
  }

  function goNext() {
    if (activeStep === 1 && typeof ClassificationFlowApi !== 'undefined' && ClassificationFlowApi.loadOperationalClasses) {
      ClassificationFlowApi.loadOperationalClasses()
        .then(function (rows) {
          var list = Array.isArray(rows) ? rows : [];
          schoolClassesRef.current = list;
          if (!validateStep(1, list)) return;
          advanceStep();
        })
        .catch(function (err) {
          console.error('[ClassClassificationPage] class-name check', err);
          var fallback = schoolClassesRef.current.length ? schoolClassesRef.current : storeClasses;
          if (!validateStep(1, fallback)) return;
          advanceStep();
        });
      return;
    }
    if (!validateStep(activeStep)) return;
    advanceStep();
  }

  function goBack() {
    returnToReviewRef.current = false;
    goToStep(Math.max(0, activeStep - 1));
  }

  function jumpToStep(index) {
    returnToReviewRef.current = true;
    goToStep(index);
  }

  React.useEffect(function () {
    setStudentsEditUnlocked(false);
    setStudentsEditConfirmOpen(false);
    pendingStudentsNavRef.current = null;
  }, [editingClassId, permitLocked]);

  function requestLeave(action) {
    if (!dirty) {
      action();
      return;
    }
    pendingLeaveRef.current = action;
    setLeaveOpen(true);
  }
  function handleSaveDraft() {
    if (!canWrite) {
      Actions.showToast('دسترسی ثبت کلاس برای شما فعال نیست.', 'warning');
      return;
    }
    if (permitLocked) {
      Actions.showToast('کلاس تکمیل‌شده را نمی‌توان به پیش‌نویس برگرداند.', 'warning');
      return;
    }
    if (!validateDraftStep(activeStep)) return;
    setSavingDraft(true);
    Actions.saveClassificationDraft({
      id: editingClassId || undefined,
      className: String(className || '').trim(),
      course: selectedCourse,
      coursePermissionId: selectedCourseId,
      studentIds: selectedStudentIds.slice(),
      wizardStep: toLegacyWizardStep(activeStep),
      internalMentorId: String(internalMentorId || '').trim() || undefined,
      workshopExpertId: CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED
        ? String(workshopExpertId || '').trim() || undefined
        : undefined,
      createdBy: currentUser ? currentUser.id : '',
      updatedBy: currentUser ? currentUser.id : '',
    }).then(function (saved) {
      setSavingDraft(false);
      if (!saved) return;
      if (saved.id) setEditingClassId(String(saved.id));
      setDirty(false);
    }).catch(function () {
      setSavingDraft(false);
    });
  }

  function handleSave() {
    if (!canWrite) {
      Actions.showToast('دسترسی ثبت کلاس برای شما فعال نیست.', 'warning');
      return;
    }
    if (!validateStep(0) || !validateStep(1) || !validateStep(2) || !validateStep(3) || !validateStep(4)) return;
    setSaving(true);
    var wasUpdate = !!editingClassId && !!permitLocked;
    var savePromise = editingClassId
      ? Actions.updateOperationalClassClassification({
          id: editingClassId,
          className: String(className).trim(),
          studentIds: selectedStudentIds.slice(),
          coursePermissionId: selectedCourseId,
          internalMentorId: String(internalMentorId || '').trim(),
          workshopExpertId: CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED
            ? String(workshopExpertId || '').trim() || undefined
            : undefined,
          updatedBy: currentUser ? currentUser.id : '',
        })
      : Actions.createOperationalClass({
          className: String(className).trim(),
          course: selectedCourse,
          studentIds: selectedStudentIds.slice(),
          internalMentorId: String(internalMentorId || '').trim(),
          workshopExpertId: CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED
            ? String(workshopExpertId || '').trim() || undefined
            : undefined,
          createdBy: currentUser ? currentUser.id : '',
        });
    savePromise.then(function (saved) {
      setSaving(false);
      if (!saved) return;
      setDirty(false);
      setEditingClassId('');
      setConfirmChecked(false);
      Actions.showToast(wasUpdate ? 'تغییرات کلاس ذخیره شد.' : 'کلاس با موفقیت ایجاد شد.', 'success');
      if (saved.id) {
        Actions.navigate('class-detail', { id: saved.id });
      } else {
        Actions.navigate('classes');
      }
    }).catch(function () {
      setSaving(false);
    });
  }

  var stepTitle = wizardSteps[activeStep]
    ? (typeof ClassificationFormSpecApi !== 'undefined'
        ? ClassificationFormSpecApi.getSectionTitle(
            wizardSteps[activeStep].sectionId,
            wizardSteps[activeStep].title,
          )
        : wizardSteps[activeStep].title)
    : '';

  var allowDraftSave = canWrite && !permitLocked && !gradesFinalized;
  var canEditStudents = canWrite && (!permitLocked || studentsEditUnlocked);

  function renderStepActions() {
    return null;
  }

  function renderStepBody() {
    if (activeStep === 0) {
      if (permitLocked) {
        return React.createElement(React.Fragment, null,
          React.createElement(ClassificationStepHint, {
            icon: 'lock',
            title: 'مجوز قفل است',
            text: 'این کلاس تکمیل شده؛ مجوز دوره عوض نمی‌شود. فقط نام کلاس، هنرجویان و مربی را می‌توانید ویرایش کنید.',
          }),
          React.createElement(ClassificationPermitSummary, { course: selectedCourse }),
          renderStepActions('مرحله قبل', 'مرحله بعد', goNext, !selectedCourse, false)
        );
      }
      return React.createElement(React.Fragment, null,
        loadingCourses
          ? React.createElement(ClassificationTableSkeleton, null)
          : filteredCourses.length === 0
            ? React.createElement(EmptyState, {
                icon: 'event_busy',
                title: 'مجوز تأییدشده‌ای برای تشکیل کلاس وجود ندارد.',
                description: 'مجوز دوره باید در وضعیت تأیید نهایی، صادر یا ثبت‌شده باشد.',
              })
            : React.createElement(ClassificationPermitPicker, {
                courses: filteredCourses,
                value: selectedCourseId,
                disabled: !canWrite || permitLocked,
                onChange: function (v) {
                  if (permitLocked) return;
                  setDirty(true);
                  setSelectedCourseId(v);
                  setSelectedStudentIds([]);
                  setClassName('');
                },
              })
      );
    }
    if (activeStep === 1 && selectedCourse) {
      return React.createElement(React.Fragment, null,
        React.createElement(ClassificationClassInfoAccordion, { course: selectedCourse }),
        React.createElement('section', { className: 'clsf-form-card' },
          React.createElement('h3', { className: 'clsf-form-card__title' }, 'نام کلاس'),
          React.createElement('div', { className: 'clsf-form-card__body' },
            React.createElement('label', {
              className: 'clsf-outlined-field' + (classNameError ? ' is-error' : '') + (!canWrite ? ' is-disabled' : ''),
            },
              React.createElement('span', { className: 'clsf-outlined-field__label' }, 'نام کلاس'),
              React.createElement('input', {
                type: 'text',
                name: 'className',
                value: className || '',
                placeholder: 'مثلاً کلاس کارورزی ماشین‌ابزار پایه یازدهم',
                disabled: !canWrite,
                'aria-invalid': classNameError ? 'true' : undefined,
                onChange: function (e) {
                  setClassName(e.target.value);
                  setDirty(true);
                  if (classNameError) setClassNameError('');
                },
              })
            ),
            classNameError
              ? React.createElement('p', { className: 'clsf-outlined-field__error' }, classNameError)
              : null
          )
        )
      );
    }
    if (activeStep === 2 && selectedCourse) {
      function renderStudentTable(rows, emptyTitle) {
        if (!rows.length) {
          return React.createElement('p', { className: 'text-xs text-slate-500 py-3' }, emptyTitle || 'موردی نیست');
        }
        var selectableRows = rows.filter(function (st) { return !!st.selectable; });
        var selectableIds = selectableRows.map(function (st) { return String(st.id); });
        var selectedInView = selectableIds.filter(function (id) {
          return selectedStudentIds.indexOf(id) >= 0;
        });
        var allSelectableChecked =
          selectableIds.length > 0 && selectedInView.length === selectableIds.length;
        var someSelectableChecked = selectedInView.length > 0 && !allSelectableChecked;

        return React.createElement('div', { className: 'clsf-table-wrap clsf-table-wrap--paged' },
          React.createElement('div', { className: 'clsf-table-scroll' },
            React.createElement('table', { className: 'clsf-table clsf-table--compact' },
              React.createElement('thead', null,
                React.createElement('tr', null,
                  React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
                  React.createElement('th', { className: 'clsf-col-check' },
                    React.createElement('input', {
                      type: 'checkbox',
                      disabled: !canEditStudents || selectableIds.length === 0,
                      checked: allSelectableChecked,
                      ref: function (el) {
                        if (el) el.indeterminate = someSelectableChecked;
                      },
                      title: 'انتخاب دسته‌ای موارد قابل انتخاب این فهرست (حداکثر ۳۰)',
                      onChange: function () {
                        if (!canEditStudents) return;
                        if (allSelectableChecked) selectFilteredStudentsBatch('clear-filtered');
                        else selectFilteredStudentsBatch('all');
                      },
                    })
                  ),
                  React.createElement('th', null, 'نام'),
                  React.createElement('th', null, 'کد ملی'),
                  React.createElement('th', null, 'پایه'),
                  React.createElement('th', null, 'گروه رشته'),
                  React.createElement('th', null, 'رشته'),
                  React.createElement('th', { className: 'clsf-col-status' }, 'اولویت'),
                  React.createElement('th', null, 'محل کارورزی'),
                  React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت')
                )
              ),
              React.createElement('tbody', null,
                studentPageRows.map(function (st, rowIdx) {
                  var sid = String(st.id);
                  var checked = selectedStudentIds.indexOf(sid) >= 0;
                  var priority = classificationMatchPriority(st);
                  var tip = classificationMatchPriorityTip(st);
                  var nationalCode = classificationStudentNationalCode(st);
                  var majorGroupLabel = classificationStudentMajorGroup(st);
                  var rowNo = (studentSafePage - 1) * studentPageSize + rowIdx + 1;
                  return React.createElement('tr', {
                    key: sid,
                    className: (checked ? 'is-selected ' : '') + (
                      st.selectable
                        ? ''
                        : 'is-muted'
                    ),
                  },
                    React.createElement('td', { className: 'clsf-row-num' },
                      typeof fa === 'function' ? fa(rowNo) : String(rowNo)
                    ),
                    React.createElement('td', { className: 'clsf-col-check' },
                      React.createElement('input', {
                        type: 'checkbox',
                        disabled: !st.selectable || !canEditStudents,
                        checked: checked,
                        title: st.selectable ? '' : 'این هنرجو واجد شرایط انتخاب نیست',
                        onChange: function () { if (st.selectable && canEditStudents) toggleStudent(sid); },
                      })
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-title',
                      title: st.fullName || '—',
                    },
                      React.createElement('div', { className: 'truncate' }, st.fullName || '—')
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-code',
                      title: st.studentCode && st.studentCode !== nationalCode
                        ? ('کد دانش‌آموزی: ' + st.studentCode)
                        : '',
                    }, classificationFaDigits(nationalCode || '—')),
                    React.createElement('td', { className: 'whitespace-nowrap' }, classificationGradeLabel(st.grade)),
                    React.createElement('td', {
                      className: 'clsf-cell-clip',
                      title: majorGroupLabel,
                    },
                      React.createElement('div', { className: 'truncate' }, majorGroupLabel)
                    ),
                    React.createElement('td', {
                      className: 'clsf-cell-clip',
                      title: st.major || '—',
                    },
                      React.createElement('div', { className: 'truncate' }, st.major || '—')
                    ),
                    React.createElement('td', {
                      className: 'clsf-col-status',
                      title: tip,
                    }, React.createElement(ClassificationStatusTag, { tone: priority.level === 'high' ? 'success' : (priority.level === 'medium' ? 'warning' : 'info') }, priority.label)),
                    React.createElement('td', {
                      className: 'clsf-cell-clip',
                      title: st.internshipCenterName || '—',
                    },
                      React.createElement('div', { className: 'truncate' }, st.internshipCenterName || '—')
                    ),
                    React.createElement('td', { className: 'clsf-col-status' },
                      (function () {
                        var status = classificationStudentStatusTag(st);
                        return React.createElement('span', { title: status.tip || undefined },
                          React.createElement(ClassificationStatusTag, { tone: status.tone }, status.label)
                        );
                      })()
                    )
                  );
                })
              )
            )
          ),
          React.createElement(ClassificationTablePager, {
            total: rows.length,
            page: studentSafePage,
            pageSize: studentPageSize,
            pageSizes: [10, 20, 30, 50, 100],
            onPageChange: setStudentPage,
            onPageSizeChange: handleStudentPageSizeChange,
          })
        );
      }

      var activeStudentFilters = studentAdvancedFilterFields.filter(function (field) {
        return field.value && String(field.value) !== 'all';
      });
      return React.createElement(React.Fragment, null,
        React.createElement('section', { className: 'clsf-section' },
          React.createElement('div', { className: 'clsf-section__head' },
            React.createElement('h3', { className: 'clsf-section__title' }, 'انتخاب هنرجویان'),
            React.createElement('span', { className: 'clsf-count' },
              classificationFaDigits(selectedStudentIds.length) + ' از ۳۰ هنرجو انتخاب شده'
            )
          ),
          React.createElement('div', {
            className: 'clsf-notice',
            role: 'note',
          },
            React.createElement('span', {
              className: 'material-symbols-outlined clsf-notice__icon',
              'aria-hidden': 'true',
            }, 'info'),
            React.createElement('p', { className: 'clsf-notice__text' },
              'برای هر کلاس حداکثر ۳۰ هنرجو می‌توانید انتخاب کنید.'
            )
          ),
          React.createElement(ClassificationSegment, {
            value: studentListTab,
            onChange: setStudentListTab,
            options: [
              { key: 'matching', label: 'مرتبط با کلاس', count: matchingStudentsPool.length },
              { key: 'all', label: 'همه هنرجویان', count: (students || []).length },
            ],
          }),
          React.createElement('div', { className: 'clsf-toolbar' },
            React.createElement(ClassificationSearch, {
              label: 'جستجوی هنرجو',
              value: studentSearch,
              onChange: setStudentSearch,
              placeholder: 'جستجو با نام یا کد ملی',
            }),
            React.createElement('div', { className: 'clsf-filter-menu', ref: studentFiltersMenuRef },
              React.createElement('button', {
                type: 'button',
                className: 'clsf-filter-btn' + (studentFiltersOpen || activeStudentFilters.length ? ' is-active' : ''),
                title: 'فیلترها',
                'aria-expanded': studentFiltersOpen ? 'true' : 'false',
                onClick: function () { setStudentFiltersOpen(function (v) { return !v; }); },
              },
                React.createElement('span', {
                  className: 'material-symbols-outlined',
                  'aria-hidden': 'true',
                }, 'filter_alt'),
                'فیلترها',
                activeStudentFilters.length
                  ? React.createElement('span', { className: 'clsf-filter-btn__badge' },
                      classificationFaDigits(activeStudentFilters.length)
                    )
                  : null
              ),
              studentFiltersOpen
                ? React.createElement('div', { className: 'clsf-filter-panel', dir: 'rtl' },
                    React.createElement('div', { className: 'clsf-filter-panel__head' },
                      React.createElement('p', { className: 'clsf-filter-panel__title' }, 'فیلترها'),
                      React.createElement('button', {
                        type: 'button',
                        className: 'clsf-filter-panel__close',
                        'aria-label': 'بستن',
                        onClick: function () { setStudentFiltersOpen(false); },
                      }, React.createElement('span', { className: 'material-symbols-outlined' }, 'close'))
                    ),
                    studentAdvancedFilterFields.map(function (field) {
                      return React.createElement('label', { key: field.key, className: 'clsf-field' },
                        React.createElement('span', null, field.label),
                        React.createElement('select', {
                          value: field.value,
                          onChange: function (e) {
                            var value = e.target.value;
                            setStudentFilters(function (prev) {
                              var next = Object.assign({}, prev);
                              next[field.key] = value;
                              return next;
                            });
                          },
                        }, (field.options || []).map(function (opt) {
                          return React.createElement('option', { key: opt.value, value: opt.value }, opt.label);
                        }))
                      );
                    }),
                    activeStudentFilters.length
                      ? React.createElement('button', {
                          type: 'button',
                          className: 'clsf-filter-panel__clear',
                          onClick: resetStudentFilters,
                        },
                          React.createElement('span', {
                            className: 'material-symbols-outlined',
                            'aria-hidden': 'true',
                          }, 'filter_alt_off'),
                          'پاک کردن فیلترها'
                        )
                      : null
                  )
                : null
            )
          ),
          activeStudentFilters.length
            ? React.createElement('div', { className: 'clsf-chips' },
                activeStudentFilters.map(function (field) {
                  var opt = (field.options || []).find(function (item) { return item.value === field.value; });
                  return React.createElement('button', {
                    key: field.key,
                    type: 'button',
                    className: 'clsf-chip',
                    onClick: function () {
                      setStudentFilters(function (prev) {
                        var next = Object.assign({}, prev);
                        next[field.key] = 'all';
                        return next;
                      });
                    },
                  },
                    (field.label ? field.label + ': ' : '') + ((opt && opt.label) || field.value),
                    React.createElement('span', {
                      className: 'material-symbols-outlined',
                      'aria-hidden': 'true',
                    }, 'close')
                  );
                })
              )
            : null,
          studentsError
            ? React.createElement('div', { className: 'clsf-section' },
                React.createElement('p', { className: 'clsf-help' }, studentsError),
                React.createElement('button', {
                  type: 'button',
                  className: 'clsf-btn clsf-btn--quiet',
                  onClick: function () { setStudentsRetry(function (n) { return n + 1; }); },
                }, 'تلاش مجدد')
              )
            : loadingStudents
            ? React.createElement(ClassificationTableSkeleton, null)
            : students.length === 0
              ? React.createElement(EmptyState, {
                  icon: 'groups',
                  title: 'هنرجویی با شرایط این کلاس پیدا نشد.',
                  description: '',
                })
              : filteredStudents.length === 0
                ? React.createElement(EmptyState, {
                    icon: 'filter_alt_off',
                    title: 'نتیجه‌ای با این فیلترها پیدا نشد.',
                    description: '',
                    action: React.createElement('button', {
                      type: 'button',
                      className: 'clsf-btn clsf-btn--quiet',
                      onClick: resetStudentFilters,
                    }, 'پاک کردن فیلترها'),
                  })
                : renderStudentTable(filteredStudents, 'هنرجویی با این فیلترها پیدا نشد.')
        )
      );
    }
    if (activeStep === 3 && selectedCourse) {
      var selectedSupervisor = (supervisors || []).find(function (s) {
        return String(s.personnelId || s.id) === String(internalMentorId);
      });
      return React.createElement(React.Fragment, null,
        React.createElement('div', {
          className: 'clsf-notice',
          role: 'note',
        },
          React.createElement('span', {
            className: 'material-symbols-outlined clsf-notice__icon',
            'aria-hidden': 'true',
          }, 'info'),
          React.createElement('p', { className: 'clsf-notice__text' },
            'برای هر کلاس فقط یک هنرآموز می‌توانید انتخاب کنید؛ هر هنرآموز فقط در یک کلاس می‌تواند باشد.'
          )
        ),
        React.createElement('div', { className: 'mt-2' },
          loadingSupervisors
            ? React.createElement(ClassificationTableSkeleton, null)
            : React.createElement(React.Fragment, null,
                React.createElement(ClassificationStaffPicker, {
                  label: 'مربی ناظر',
                  hideLabel: true,
                  required: true,
                  radioName: 'classification-internal-mentor',
                  rows: supervisors,
                  value: internalMentorId,
                  excludeId: CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED
                    ? workshopExpertId
                    : '',
                  disabled: !canWrite,
                  onChange: function (v) {
                    setDirty(true);
                    setInternalMentorId(v);
                    if (
                      CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED &&
                      String(v) &&
                      String(v) === String(workshopExpertId)
                    ) {
                      setWorkshopExpertId('');
                    }
                  },
                }),
                selectedSupervisor && selectedSupervisor.majorWarning
                  ? React.createElement('p', { className: 'text-xs text-amber-700' }, selectedSupervisor.majorWarning)
                  : null,
                selectedSupervisor && typeof personLacksHrmBacking === 'function' && personLacksHrmBacking(selectedSupervisor)
                  ? hrmWageWarningBanner((selectedSupervisor.displayName || selectedSupervisor.fullName || '') + ':')
                  : null,
                typeof manualRosterHint === 'function' ? manualRosterHint(selectedSupervisor) : null,
                isOutsidePermit
                  ? (CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED
                    ? React.createElement(React.Fragment, null,
                      React.createElement(ClassificationStaffPicker, {
                        label: 'کارشناس کارگاه',
                        required: false,
                        allowClear: true,
                        radioName: 'classification-workshop-expert',
                        rows: supervisors,
                        value: workshopExpertId,
                        excludeId: internalMentorId,
                        disabled: !canWrite,
                        onChange: setWorkshopExpertId,
                      }),
                      React.createElement('p', { className: 'text-[11px] text-slate-500' },
                        'برای مجوز خارج هنرستان می‌توانید کارشناس کارگاه را اختیاری تخصیص دهید.'
                      ),
                      (function () {
                        var selectedWorkshop = (supervisors || []).find(function (s) {
                          return String(s.personnelId || s.id) === String(workshopExpertId);
                        });
                        if (!selectedWorkshop || typeof personLacksHrmBacking !== 'function' || !personLacksHrmBacking(selectedWorkshop)) {
                          return typeof manualRosterHint === 'function' ? manualRosterHint(selectedWorkshop) : null;
                        }
                        return hrmWageWarningBanner((selectedWorkshop.displayName || selectedWorkshop.fullName || '') + ':');
                      })()
                    )
                    : React.createElement(ClassificationDisabledWorkshopExpertSkeleton))
                  : null
              )
        ),
        renderStepActions('مرحله قبل', 'مرحله بعد', goNext, !internalMentorId, true)
      );
    }
    if (activeStep === 4 && selectedCourse) {
      var summarySupervisor = (supervisors || []).find(function (s) {
        return String(s.personnelId || s.id) === String(internalMentorId);
      });
      var summaryWorkshop = (supervisors || []).find(function (s) {
        return String(s.personnelId || s.id) === String(workshopExpertId);
      });
      var summaryMaxStudents = 30;
      var summaryStudentCount = selectedStudentIds.length;
      var summaryPermitCode = classificationPermitVerifyCode(selectedCourse) || classificationPermitCode(selectedCourse);
      var summaryMajorGroup = String(
        selectedCourse.majorGroupLabel || selectedCourse.majorGroup || selectedCourse.vocationalGroupKey || ''
      ).trim() || '—';
      var summaryMajor = String(selectedCourse.majorLabel || selectedCourse.major || '').trim() || '—';
      var summarySupervisorName = summarySupervisor
        ? (summarySupervisor.displayName || summarySupervisor.fullName)
        : (internalMentorId || '—');
      var summarySupervisorNat = summarySupervisor
        ? String(summarySupervisor.nationalCode || summarySupervisor.nationalId || '').trim()
        : '';
      var summaryWorkshopName = summaryWorkshop
        ? (summaryWorkshop.displayName || summaryWorkshop.fullName)
        : (workshopExpertId || 'تخصیص نشده');
      var summaryWorkshopNat = summaryWorkshop
        ? String(summaryWorkshop.nationalCode || summaryWorkshop.nationalId || '').trim()
        : '';

      return React.createElement('div', { className: 'clsf-review-stack' },
        React.createElement('section', { className: 'clsf-review-card' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h3', null, 'مجوز')
          ),
          React.createElement(ClassificationKvGrid, {
            items: [
              { label: 'عنوان', value: classificationPermitTitle(selectedCourse) || '—' },
              { label: 'کد', value: classificationFaDigits(summaryPermitCode || '—') },
              { label: 'رشته', value: summaryMajor },
              { label: 'پایه', value: classificationGradeLabel(selectedCourse.grade) },
              { label: 'نوع دوره', value: classificationPeriodTypeLabel(selectedCourse.periodType) },
              { label: 'محل اجرا', value: classificationLocationScopeLabel(selectedCourse.locationScope) },
            ],
          })
        ),
        React.createElement('section', { className: 'clsf-review-card' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h3', null, 'نام کلاس'),
            React.createElement('button', { type: 'button', className: 'clsf-link', onClick: function () { jumpToStep(1); } }, 'ویرایش')
          ),
          React.createElement(ClassificationKvGrid, {
            compact: true,
            items: [
              { label: 'نام کلاس', value: className || '—' },
            ],
          })
        ),
        React.createElement('section', { className: 'clsf-review-card' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h3', null, 'هنرجویان'),
            React.createElement('div', { className: 'clsf-review__actions' },
              React.createElement('button', { type: 'button', className: 'clsf-link', onClick: function () { jumpToStep(2); } }, 'ویرایش'),
              React.createElement('button', {
                type: 'button',
                className: 'clsf-link',
                onClick: function () { setReviewStudentsOpen(function (v) { return !v; }); },
              }, reviewStudentsOpen ? 'بستن فهرست' : 'مشاهده هنرجویان')
            )
          ),
          React.createElement(ClassificationKvGrid, {
            compact: true,
            items: [
              { label: 'تعداد هنرجویان', value: classificationFaDigits(summaryStudentCount) + ' از ' + classificationFaDigits(summaryMaxStudents) },
            ],
          }),
          reviewStudentsOpen
            ? React.createElement('div', { className: 'clsf-table-wrap clsf-table-wrap--inset' },
                selectedStudentRows.length
                  ? React.createElement('table', { className: 'clsf-table' },
                      React.createElement('thead', null,
                        React.createElement('tr', null,
                          React.createElement('th', null, 'ردیف'),
                          React.createElement('th', null, 'نام'),
                          React.createElement('th', null, 'کد ملی'),
                          React.createElement('th', null, 'پایه'),
                          React.createElement('th', null, 'رشته')
                        )
                      ),
                      React.createElement('tbody', null,
                        selectedStudentRows.map(function (st, idx) {
                          return React.createElement('tr', { key: st.id },
                            React.createElement('td', { className: 'clsf-row-num' }, classificationFaDigits(idx + 1)),
                            React.createElement('td', null, st.fullName || '—'),
                            React.createElement('td', null, classificationFaDigits(classificationStudentNationalCode(st) || '—')),
                            React.createElement('td', null, classificationGradeLabel(st.grade)),
                            React.createElement('td', null, st.major || '—')
                          );
                        })
                      )
                    )
                  : React.createElement('p', { className: 'clsf-help' }, 'هنرجویی انتخاب نشده است.')
              )
            : null
        ),
        React.createElement('section', { className: 'clsf-review-card' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h3', null, 'مربی ناظر'),
            React.createElement('button', { type: 'button', className: 'clsf-link', onClick: function () { jumpToStep(3); } }, 'ویرایش')
          ),
          React.createElement(ClassificationKvGrid, {
            compact: true,
            items: [
              { label: 'نام', value: summarySupervisorName },
              { label: 'کد ملی', value: classificationFaDigits(summarySupervisorNat || '—') },
              { label: 'سمت', value: (summarySupervisor && summarySupervisor.personnelPosition) || '—' },
              CLASSIFICATION_WORKSHOP_EXPERT_SELECTION_ENABLED && isOutsidePermit
                ? { label: 'کارشناس کارگاه', value: summaryWorkshopName + (summaryWorkshopNat ? (' · ' + classificationFaDigits(summaryWorkshopNat)) : '') }
                : null,
            ].filter(Boolean),
          })
        ),
        (typeof personLacksHrmBacking === 'function' &&
          (personLacksHrmBacking(summarySupervisor) || personLacksHrmBacking(summaryWorkshop)))
          ? hrmWageWarningBanner(hrmUnbackedPeopleLead([summarySupervisor, summaryWorkshop].filter(Boolean)))
          : null,
        canWrite
          ? React.createElement('label', { className: 'clsf-confirm' },
              React.createElement('input', {
                type: 'checkbox',
                checked: confirmChecked,
                onChange: function (e) { setConfirmChecked(!!e.target.checked); },
              }),
              typeof ClassificationFormSpecApi !== 'undefined'
                ? ClassificationFormSpecApi.getFieldLabel(
                    'step_classification_summary',
                    'classificationConfirmCheckbox',
                    'اطلاعات کلاس و فهرست هنرجویان را بررسی کردم و تأیید می‌کنم.'
                  )
                : 'اطلاعات کلاس و فهرست هنرجویان را بررسی کردم و تأیید می‌کنم.'
            )
          : null
      );
    }
    return null;
  }

  var isCompletedEdit = !!permitLocked;
  var isDraftEdit = !!editingClassId && !permitLocked;
  var wizardTitle = isCompletedEdit
    ? 'ویرایش کلاس'
    : isDraftEdit
      ? 'کلاس‌بندی'
      : (activeStep === 0
        ? 'انتخاب مجوز'
        : activeStep === 1
          ? 'نام کلاس'
          : activeStep === 2
            ? 'انتخاب هنرجو'
            : activeStep === 3
              ? 'تخصیص مربی ناظر'
              : 'بازبینی و تأیید کلاس');
  var wizardLead = gradesFinalized
    ? ''
    : isCompletedEdit
      ? ''
      : activeStep === 0
        ? 'یکی از مجوزهای تأییدشده را برای تشکیل کلاس انتخاب کنید.'
        : activeStep === 4
            ? 'اطلاعات را بررسی کنید و در صورت صحت، کلاس را ثبت کنید.'
            : '';
  var primaryLabel = 'ادامه';
  var primaryDisabled = false;
  var primaryReason = '';
  var onPrimary = goNext;
  if (activeStep === 0) {
    primaryLabel = 'مرحله بعدی';
    primaryDisabled = !selectedCourse;
    primaryReason = '';
  } else if (activeStep === 1) {
    primaryLabel = 'مرحله بعدی';
    var nameMissing = !String(className || '').trim();
    primaryDisabled = nameMissing || !!classNameError;
    primaryReason = '';
  } else if (activeStep === 2) {
    primaryLabel = 'ادامه با ' + classificationFaDigits(selectedStudentIds.length) + ' هنرجو';
    var studentsMissing = selectedStudentIds.length === 0;
    primaryDisabled = studentsMissing;
    primaryReason = '';
  } else if (activeStep === 3) {
    primaryLabel = 'ادامه با این مربی';
    primaryDisabled = !String(internalMentorId || '').trim();
    primaryReason = '';
  } else {
    primaryLabel = saving
      ? 'در حال ثبت…'
      : (isCompletedEdit ? 'ذخیره تغییرات' : 'ثبت کلاس');
    onPrimary = handleSave;
    primaryDisabled = !confirmChecked || !canWrite || saving || savingDraft;
    primaryReason = '';
  }
  var showStepBack = activeStep > 0;
  var handleLeaveToList = function () {
    requestLeave(function () { Actions.navigate('classes'); });
  };

  return React.createElement('div', {
    className: 'clsf-page fade-in' + (activeStep === 0 && !permitLocked ? ' clsf-page--viewport' : ''),
  },
    LegacyModuleReadOnlyBanner({ route: 'class-classification', user: currentUser }),
    React.createElement('header', { className: 'clsf-head' },
      React.createElement('div', null,
        activeStep === 0
          ? React.createElement('button', {
              type: 'button',
              className: 'clsf-back-link',
              onClick: handleLeaveToList,
            },
              React.createElement('span', {
                className: 'material-symbols-outlined',
                'aria-hidden': 'true',
              }, 'arrow_forward'),
              'بازگشت به لیست'
            )
          : null,
        React.createElement('h1', { className: 'clsf-title' }, wizardTitle),
        wizardLead
          ? React.createElement('p', { className: 'clsf-lead' }, wizardLead)
          : null
      )
    ),
    React.createElement(ClassificationStepper, {
      steps: wizardSteps.map(function (s) { return s.title; }),
      activeIndex: activeStep,
      maxReached: maxReached,
      flexible: false,
      onStepClick: function (index) {
        returnToReviewRef.current = false;
        goToStep(index);
      },
    }),
    isCompletedEdit && activeStep === 0
      ? React.createElement(ClassificationAlert, {
          tone: 'warning',
          icon: 'lock',
          text: 'مجوز پس از ایجاد کلاس قابل تغییر نیست.',
        })
      : null,
    gradesFinalized
      ? React.createElement(ClassificationAlert, {
          tone: 'warning',
          icon: 'info',
          text: 'نمرات تأیید نهایی شده است. ویرایش ممکن است؛ اگر هنرجو عوض شود، خروجی نمره تا تأیید مجدد معتبر نیست. حذف کلاس مجاز نیست.',
        })
      : null,
    renderStepBody(),
    React.createElement(ClassificationStickyBar, {
      backLabel: 'مرحله قبلی',
      onBack: showStepBack
        ? function () { goBack(); }
        : null,
      onDraft: allowDraftSave && activeStep > 0 ? handleSaveDraft : null,
      draftDisabled: savingDraft || saving,
      draftLabel: savingDraft ? 'در حال ذخیره…' : 'ذخیره پیش‌نویس',
      primaryLabel: primaryLabel,
      onPrimary: onPrimary,
      primaryDisabled: primaryDisabled,
      reason: primaryDisabled ? primaryReason : '',
    }),
    React.createElement(ClassificationConfirmDialog, {
      open: leaveOpen,
      title: 'تغییرات ذخیره نشده‌اند.',
      text: 'اگر خارج شوید، تغییراتی که ذخیره نکرده‌اید از بین می‌رود.',
      cancelLabel: 'ادامه ویرایش',
      confirmLabel: 'خروج بدون ذخیره',
      danger: true,
      onClose: function () { setLeaveOpen(false); },
      onCancel: function () { setLeaveOpen(false); },
      onConfirm: function () {
        var action = pendingLeaveRef.current;
        pendingLeaveRef.current = null;
        setLeaveOpen(false);
        setDirty(false);
        if (action) action();
      },
    }),
    React.createElement(ClassificationConfirmDialog, {
      open: studentsEditConfirmOpen,
      title: 'ویرایش هنرجویان کلاس',
      text: gradesFinalized
        ? 'تغییر فهرست هنرجویان روی عوامل و سقف ساعت اثر می‌گذارد و خروجی نمره تا تأیید مجدد معتبر نیست. برای ادامه، این پیام را تأیید کنید.'
        : 'تغییر فهرست هنرجویان روی عوامل و تخصیص ساعت اثر می‌گذارد. برای ادامه، این پیام را تأیید کنید.',
      cancelLabel: 'انصراف',
      confirmLabel: 'متوجه شدم، ادامه ویرایش',
      danger: true,
      onClose: function () {
        pendingStudentsNavRef.current = null;
        setStudentsEditConfirmOpen(false);
      },
      onCancel: function () {
        pendingStudentsNavRef.current = null;
        setStudentsEditConfirmOpen(false);
      },
      onConfirm: function () {
        var next = pendingStudentsNavRef.current;
        pendingStudentsNavRef.current = null;
        setStudentsEditUnlocked(true);
        setStudentsEditConfirmOpen(false);
        if (typeof next === 'number') {
          setMaxReached(function (m) { return Math.max(m, next); });
          setActiveStep(next);
        }
      },
    })
  );
}
