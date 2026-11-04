// ===================== GRADE CLASS LIST UI (shared) =====================

var GRADE_CLASS_DISPLAY_MODES = [
  { key: 'default', label: 'پیش\u200cفرض', icon: 'view_agenda' },
  { key: 'table', label: 'جدولی', icon: 'table_rows' },
  { key: 'box', label: 'جعبه\u200cای', icon: 'dashboard' },
];

function gradeFa(value) {
  return typeof fa === 'function' ? fa(value) : String(value);
}

function gradeShowToast(message, type) {
  if (typeof Actions !== 'undefined' && Actions && typeof Actions.showToast === 'function') {
    Actions.showToast(message, type || 'success');
    return;
  }
  console.warn('[grade]', message);
}

function gradeWriteAccess(route, user) {
  if (typeof resolveLegacyRouteWriteAccess === 'function') {
    return resolveLegacyRouteWriteAccess(route, user);
  }
  return { canWrite: true, readOnly: false, loading: false, message: null };
}

function gradeWorkflowBadge(row) {
  if (!row) return { variant: 'secondary', text: '—' };
  if (row.pendingManagerReview) return { variant: 'warning', text: 'در دست بررسی مدیر' };
  if (row.workflowStatus === 'manager_approved') return { variant: 'success', text: 'نهایی شده' };
  if (row.supervisorSubmitted) return { variant: 'info', text: 'ثبت‌شده توسط مربی' };
  if (row.workshopSubmitted) return { variant: 'info', text: 'ثبت‌شده توسط کارگاه' };
  return { variant: 'secondary', text: row.workflowStatusLabel || row.workflowStatus || 'شروع نشده' };
}

var GRADE_WORKFLOW_STATUS_LABELS = {
  not_started: 'شروع نشده',
  supervisor_draft: 'پیش\u200cنویس مربی',
  in_progress: 'در حال ثبت',
  pending_manager_review: 'در دست بررسی مدیر',
  returned_to_supervisor: 'بازگشت به مربی',
  manager_in_progress: 'در حال ثبت مدیر',
  manager_approved: 'تأیید نهایی',
  supervisor_submitted: 'در دست بررسی مدیر',
  supervisor_returned: 'بازگشت به مربی',
  workshop_submitted: 'ارسال کارشناس کارگاه',
  both_submitted: 'در دست بررسی مدیر',
  workshop_returned: 'بازگشت بخش کارشناس',
  workshop_draft: 'پیش\u200cنویس کارشناس',
};

function gradeDefaultAdvancedFilters() {
  return {
    workflowStatus: 'all',
    academicYear: 'all',
    coursePermission: 'all',
    major: 'all',
    grade: 'all',
    locationScope: 'all',
    periodType: 'all',
    supervisorSubmit: 'all',
    progress: 'all',
  };
}

function buildGradeSelectFilterOptions(rows, field, labelFn) {
  var seen = {};
  var options = [{ value: 'all', label: 'همه' }];
  (rows || []).forEach(function (row) {
    var val = String((row && row[field]) || '').trim();
    if (!val || seen[val]) return;
    seen[val] = true;
    options.push({
      value: val,
      label: labelFn ? labelFn(row, val) : val,
    });
  });
  return options;
}

function gradeResolveMajorLabel(row) {
  var raw = String((row && (row.majorLabel || row.major)) || '').trim();
  if (!raw) return '';
  if (typeof getSidaMajorLabel === 'function' && /^\d+$/.test(raw)) {
    return String(getSidaMajorLabel(raw) || raw).trim();
  }
  return raw;
}

function gradeResolveMajorGroupLabel(row) {
  var labeled = String((row && row.majorGroupLabel) || '').trim();
  if (labeled && !gradeLooksLikeCatalogCode(labeled)) return labeled;
  var majorId = String((row && (row.major || row.majorLabel)) || '').trim();
  if (/^\d+$/.test(majorId) && typeof getSidaMajorBranch === 'function') {
    var branch = String(getSidaMajorBranch(majorId) || '').trim();
    if (branch && !gradeLooksLikeCatalogCode(branch)) return branch;
  }
  return '';
}

function gradeResolveCoursePermissionLabel(row, id) {
  var fromRow = String(
    (row && (row.courseDisplayName || row.planTitle)) || '',
  ).trim();
  if (fromRow) return fromRow;
  var key = String(id || (row && row.coursePermissionId) || '').trim();
  if (key && GRADE_COURSE_PERMISSION_LABELS[key]) {
    return GRADE_COURSE_PERMISSION_LABELS[key];
  }
  return key || '—';
}

function gradeCoursePermissionFilterLabel(row, id) {
  return gradeResolveCoursePermissionLabel(row, id);
}

var GRADE_LOCATION_SCOPE_LABELS = {
  inside_school: 'داخل هنرستان',
  outside_school: 'خارج هنرستان',
};

var GRADE_PERIOD_TYPE_LABELS = {
  during_year: 'ضمن\u200cسال',
  summer: 'تابستان',
};

var GRADE_COURSE_PERMISSION_LABELS = {};

function setGradeCoursePermissionLabels(labels) {
  if (!labels || typeof labels !== 'object') return;
  Object.assign(GRADE_COURSE_PERMISSION_LABELS, labels);
}

function buildGradeWorkflowFilterOptions(rows) {
  var seen = {};
  var options = [{ value: 'all', label: 'همه' }];
  (rows || []).forEach(function (row) {
    var st = String((row && row.workflowStatus) || 'not_started');
    if (seen[st]) return;
    seen[st] = true;
    options.push({
      value: st,
      label: (row && row.workflowStatusLabel) || GRADE_WORKFLOW_STATUS_LABELS[st] || st,
    });
  });
  return options;
}

function buildGradeAcademicYearFilterOptions(rows) {
  var seen = {};
  var options = [{ value: 'all', label: 'همه' }];
  (rows || []).forEach(function (row) {
    var year = String((row && row.academicYear) || '').trim();
    if (!year || seen[year]) return;
    seen[year] = true;
    options.push({ value: year, label: year });
  });
  return options;
}

function gradeClassMatchesAdvancedFilters(row, search, filters) {
  if (!row) return false;
  var f = filters || gradeDefaultAdvancedFilters();
  var needle = String(search || '').trim().toLowerCase();
  if (needle) {
    var hay = [
      row.className,
      row.academicYear,
      row.workflowStatusLabel,
      row.workflowStatus,
      row.coursePermissionId,
      row.permissionItemId,
      row.courseDisplayName,
      row.planTitle,
      gradeResolveCoursePermissionLabel(row),
      row.major,
      row.majorGroup,
      gradeResolveMajorLabel(row),
      gradeResolveMajorGroupLabel(row),
      row.grade,
      GRADE_LOCATION_SCOPE_LABELS[String(row.locationScope || '')],
      GRADE_PERIOD_TYPE_LABELS[String(row.periodType || '')],
      GRADE_WORKFLOW_STATUS_LABELS[String(row.workflowStatus || '')],
    ].join(' ').toLowerCase();
    if (hay.indexOf(needle) < 0) return false;
  }
  if (f.workflowStatus !== 'all' && String(row.workflowStatus || 'not_started') !== String(f.workflowStatus)) {
    return false;
  }
  if (f.academicYear !== 'all' && String(row.academicYear || '') !== String(f.academicYear)) {
    return false;
  }
  if (f.coursePermission !== 'all' && String(row.coursePermissionId || '') !== String(f.coursePermission)) {
    return false;
  }
  if (f.major !== 'all' && String(row.major || '') !== String(f.major)) {
    return false;
  }
  if (f.grade !== 'all' && String(row.grade || '') !== String(f.grade)) {
    return false;
  }
  if (f.locationScope !== 'all' && String(row.locationScope || '') !== String(f.locationScope)) {
    return false;
  }
  if (f.periodType !== 'all' && String(row.periodType || '') !== String(f.periodType)) {
    return false;
  }
  if (f.supervisorSubmit === 'submitted') {
    if (String(row.supervisorSubmitStatus || 'none') !== 'submitted' && !row.supervisorSubmitted) return false;
  }
  if (f.supervisorSubmit === 'none') {
    if (String(row.supervisorSubmitStatus || 'none') !== 'none') return false;
  }
  if (f.supervisorSubmit === 'returned') {
    var supReturned =
      String(row.workflowStatus || '').indexOf('returned') >= 0 ||
      String(row.supervisorSubmitStatus || '') === 'returned';
    if (!supReturned) return false;
  }
  var complete = Number(row.studentsCompleteCount || 0);
  var total = Number(row.studentCount || 0);
  if (f.progress === 'complete' && (row.gradesIncomplete || !(total > 0 && complete >= total))) return false;
  if (f.progress === 'partial' && !(row.gradesIncomplete || (complete > 0 && complete < total))) return false;
  if (f.progress === 'empty' && complete > 0) return false;
  return true;
}

function gradeAdvancedFilterFields(scopedRows, filters) {
  return [
    {
      key: 'workflowStatus',
      label: 'وضعیت فرایند',
      type: 'select',
      value: filters.workflowStatus,
      options: buildGradeWorkflowFilterOptions(scopedRows),
    },
    {
      key: 'academicYear',
      label: 'سال تحصیلی',
      type: 'select',
      value: filters.academicYear,
      options: buildGradeAcademicYearFilterOptions(scopedRows),
    },
    {
      key: 'coursePermission',
      label: 'مجوز دوره',
      type: 'select',
      value: filters.coursePermission,
      options: buildGradeSelectFilterOptions(scopedRows, 'coursePermissionId', gradeCoursePermissionFilterLabel),
    },
    {
      key: 'major',
      label: 'رشته',
      type: 'select',
      value: filters.major,
      options: buildGradeSelectFilterOptions(scopedRows, 'major', function (row, val) {
        return gradeResolveMajorLabel(row) || val;
      }),
    },
    {
      key: 'grade',
      label: 'پایه',
      type: 'select',
      value: filters.grade,
      options: buildGradeSelectFilterOptions(scopedRows, 'grade'),
    },
    {
      key: 'locationScope',
      label: 'محل اجرا',
      type: 'select',
      value: filters.locationScope,
      options: [{ value: 'all', label: 'همه' }].concat(
        buildGradeSelectFilterOptions(scopedRows, 'locationScope', function (_row, val) {
          return GRADE_LOCATION_SCOPE_LABELS[val] || val;
        }).filter(function (opt) { return opt.value !== 'all'; }),
      ),
    },
    {
      key: 'periodType',
      label: 'نوع دوره',
      type: 'select',
      value: filters.periodType,
      options: [{ value: 'all', label: 'همه' }].concat(
        buildGradeSelectFilterOptions(scopedRows, 'periodType', function (_row, val) {
          return GRADE_PERIOD_TYPE_LABELS[val] || val;
        }).filter(function (opt) { return opt.value !== 'all'; }),
      ),
    },
    {
      key: 'supervisorSubmit',
      label: 'ارسال مربی',
      type: 'select',
      value: filters.supervisorSubmit,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'submitted', label: 'ارسال\u200cشده' },
        { value: 'none', label: 'ارسال نشده' },
        { value: 'returned', label: 'بازگشت\u200cخورده' },
      ],
    },
    {
      key: 'progress',
      label: 'پیشرفت ثبت نمرات',
      type: 'select',
      value: filters.progress,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'complete', label: 'تکمیل\u200cشده' },
        { value: 'partial', label: 'ناقص' },
        { value: 'empty', label: 'بدون ثبت' },
      ],
    },
  ];
}

function gradeClassNeedsManagerIncompleteEdit(row) {
  if (!row) return false;
  if (row.gradesIncomplete || row.classificationRosterStaleActive) return true;
  if (row.workflowStatus === 'manager_approved') {
    var total = Number(row.studentCount || 0);
    var complete = Number(row.studentsCompleteCount || 0);
    return total > 0 && complete < total;
  }
  return false;
}

function gradeClassIsKartabl(row) {
  if (!row) return false;
  if (gradeClassNeedsManagerIncompleteEdit(row)) return true;
  if (row.workflowStatus === 'manager_approved') return false;
  if (row.pendingManagerReview || row.supervisorSubmitted) return true;
  var ws = String(row.workflowStatus || 'not_started');
  if (['pending_manager_review', 'supervisor_submitted', 'both_submitted'].indexOf(ws) >= 0) {
    return true;
  }
  if (
    ['not_started', 'supervisor_draft', 'in_progress'].indexOf(ws) >= 0 &&
    !row.supervisorSubmitted &&
    String(row.supervisorSubmitStatus || 'none') === 'none' &&
    String(row.workshopSubmitStatus || 'none') === 'none'
  ) {
    return false;
  }
  return false;
}

function gradeClassIsSupervisorKartabl(row) {
  if (!row) return false;
  if (row.workflowStatus === 'manager_approved') return false;
  if (row.pendingManagerReview || row.supervisorSubmitted) return false;
  var ws = String(row.workflowStatus || 'not_started');
  if (['pending_manager_review', 'supervisor_submitted', 'both_submitted'].indexOf(ws) >= 0) {
    return false;
  }
  if (['returned_to_supervisor', 'supervisor_returned'].indexOf(ws) >= 0) return true;
  if (String(row.supervisorSubmitStatus || 'none') === 'returned') return true;
  return String(row.supervisorSubmitStatus || 'none') !== 'submitted';
}

function gradeClassIsWorkshopKartabl(row) {
  if (!row) return false;
  if (row.workflowStatus === 'manager_approved') return false;
  var ws = String(row.workflowStatus || 'not_started');
  if (ws === 'workshop_returned') return true;
  if (String(row.workshopSubmitStatus || 'none') === 'returned') return true;
  if (row.workshopSubmitted || String(row.workshopSubmitStatus || 'none') === 'submitted') return false;
  return String(row.workshopSubmitStatus || 'none') !== 'submitted';
}

function gradeClassIsActorKartabl(row, actorRole) {
  if (actorRole === 'workshop_expert') return gradeClassIsWorkshopKartabl(row);
  if (actorRole === 'supervisor') return gradeClassIsSupervisorKartabl(row);
  return gradeClassIsKartabl(row);
}

function gradeClassPresentation(row, actorRole) {
  var badge = gradeWorkflowBadge(row);
  var complete = Number(row.studentsCompleteCount || 0);
  var total = Number(row.studentCount || 0);
  var gradesIncomplete = gradeClassNeedsManagerIncompleteEdit(row);
  var gradesIncompleteMessage = String(row.gradesIncompleteMessage || '').trim() ||
    (gradesIncomplete
      ? (row.classificationRosterStaleActive
        ? 'فهرست هنرجویان کلاس تغییر کرده و نمرات ناقص است. مدیر باید نمرات را ویرایش و سپس دوباره تأیید کند.'
        : 'نمرات این کلاس ناقص است. مدیر باید نمرات را ویرایش و تکمیل کند.')
      : '');
  var gradeLabel = row.grade ? ('پایه ' + gradeFa(row.grade)) : '—';
  var locationScopeLabel =
    GRADE_LOCATION_SCOPE_LABELS[String(row.locationScope || '')] || row.locationScope || '—';
  var periodTypeLabel =
    GRADE_PERIOD_TYPE_LABELS[String(row.periodType || '')] || row.periodType || '—';
  var permitLabel = gradeResolveCoursePermissionLabel(row) || '—';
  return {
    id: row.operationalClassId,
    title: row.className || 'بدون نام',
    studentLabel: gradeFa(complete) + '/' + gradeFa(total) + ' تکمیل',
    studentCount: total,
    studentsCompleteCount: complete,
    progressPercent: total > 0 ? Math.round((complete / total) * 100) : 0,
    gradesIncomplete: gradesIncomplete,
    gradesIncompleteMessage: gradesIncompleteMessage,
    academicYear: row.academicYear || '—',
    coursePermissionId: row.coursePermissionId || '—',
    coursePermissionLabel: permitLabel,
    permissionItemId: row.permissionItemId || '',
    courseDisplayName: row.courseDisplayName || row.planTitle || '',
    planTitle: row.planTitle || row.courseDisplayName || '',
    majorLabel: gradeResolveMajorLabel(row) || '—',
    majorGroupLabel: gradeResolveMajorGroupLabel(row) || '—',
    gradeLabel: gradeLabel,
    locationScope: locationScopeLabel,
    periodType: periodTypeLabel,
    permitLabel: permitLabel,
    workflowStatusLabel: row.workflowStatusLabel || row.workflowStatus || '—',
    badge: badge,
    pendingManagerReview: !!row.pendingManagerReview,
    supervisorSubmitted: !!row.supervisorSubmitted,
    workshopSubmitted: !!row.workshopSubmitted,
    isKartablItem: gradeClassIsActorKartabl(row, actorRole || 'manager'),
    raw: row,
  };
}

function GradePageHeader(props) {
  return React.createElement('div', { className: 'page-header' },
    React.createElement('div', null,
      React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, props.title),
      props.subtitle
        ? React.createElement('p', { className: 'text-gray-500 text-sm mt-1' }, props.subtitle)
        : null,
    ),
    props.actions
      ? React.createElement('div', { className: 'page-header-actions' }, props.actions)
      : null,
  );
}

function GradeUnifiedListHeader(props) {
  return React.createElement('section', {
    className: 'relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-4 shadow-sm',
  },
    React.createElement('div', { className: 'pointer-events-none absolute -top-8 right-10 h-20 w-20 rounded-full bg-[var(--primary)]/8 blur-2xl' }),
    React.createElement('div', { className: 'relative flex items-start justify-between gap-4 flex-wrap' },
      React.createElement('div', { className: 'flex items-start gap-3 min-w-0 text-right flex-1' },
        React.createElement('span', {
          className: 'inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-white text-[var(--primary)] shadow-sm flex-shrink-0',
        },
          React.createElement('span', { className: 'material-symbols-outlined text-[20px] leading-none' }, props.icon || 'grade'),
        ),
        React.createElement('div', { className: 'min-w-0 space-y-1' },
          React.createElement('h1', { className: 'text-xl md:text-2xl font-bold text-slate-900' }, props.title),
          props.subtitle
            ? React.createElement('p', { className: 'text-sm text-slate-600 leading-6' }, props.subtitle)
            : null,
          props.hint
            ? React.createElement('p', { className: 'text-xs text-[var(--text-soft)] leading-5' }, props.hint)
            : null,
        ),
      ),
      props.pills
        ? React.createElement('div', { className: 'flex items-center gap-2 flex-wrap text-xs font-semibold text-[var(--text-soft)] shrink-0' }, props.pills)
        : null,
    ),
  );
}

function GradeHeroSection(props) {
  return GradeUnifiedListHeader(props);
}

function GradeScopeTabs(props) {
  var tabs = props.tabs || [];
  var activeKey = props.activeKey;
  var onChange = props.onChange || function () {};
  return React.createElement('section', { className: 'space-y-2.5' },
    React.createElement('div', { className: 'flex flex-wrap gap-2' },
      tabs.map(function (tab) {
        var isActive = activeKey === tab.key;
        return React.createElement('button', {
          key: tab.key,
          type: 'button',
          onClick: function () { onChange(tab.key); },
          className:
            'inline-flex items-center gap-2 rounded-full border px-3 py-2 text-right transition-all ' +
            (isActive
              ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm'
              : 'border-[var(--border)] bg-white text-slate-700 hover:border-[var(--border-strong)] hover:bg-[var(--surface-soft)]'),
        },
          React.createElement('span', {
            className:
              'inline-flex h-7 w-7 items-center justify-center rounded-full flex-shrink-0 ' +
              (isActive
                ? 'bg-white text-[var(--primary)] border border-[var(--border)]'
                : 'bg-[var(--surface-soft)] text-[var(--text-soft)] border border-transparent'),
          },
            React.createElement('span', { className: 'material-symbols-outlined text-[15px] leading-none' }, tab.icon || 'folder'),
          ),
          React.createElement('span', { className: 'text-sm font-semibold' }, tab.label),
          React.createElement('span', {
            className:
              'inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ' +
              (isActive
                ? 'bg-white text-[var(--primary)]'
                : 'bg-[var(--surface-soft)] text-[var(--text-soft)]'),
          }, gradeFa(tab.count)),
        );
      }),
    ),
  );
}

function GradeListSection(props) {
  return React.createElement('section', {
    className: 'space-y-4 rounded-[28px] border border-slate-200/90 bg-white/90 p-4 md:p-5 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.28)]',
  },
    React.createElement('div', { className: 'flex items-start justify-between gap-3 flex-wrap' },
      React.createElement('div', null,
        React.createElement('h3', { className: 'text-sm font-bold text-slate-800' }, props.title || 'فهرست کلاس\u200cها'),
        React.createElement('p', { className: 'text-xs text-slate-500 mt-1' }, props.subtitle || ''),
      ),
      props.statusBadge
        ? React.createElement('div', {
            className: 'inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-500',
          }, props.statusBadge)
        : null,
    ),
    props.children,
  );
}

function GradeDisplayModeBar(props) {
  var displayMode = props.displayMode || 'default';
  var onChange = props.onChange || function () {};
  var visibleCount = props.visibleCount || 0;
  return React.createElement('div', { className: 'flex items-center justify-between gap-3 flex-wrap rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm' },
    React.createElement('div', { className: 'text-xs text-slate-500' },
      visibleCount
        ? ('نمایش ' + gradeFa(visibleCount) + ' مورد')
        : 'موردی برای نمایش یافت نشد',
    ),
    React.createElement('div', { className: 'flex items-center gap-2 flex-wrap' },
      GRADE_CLASS_DISPLAY_MODES.map(function (item) {
        var isActive = displayMode === item.key;
        return React.createElement('button', {
          key: item.key,
          type: 'button',
          onClick: function () { onChange(item.key); },
          className:
            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ' +
            (isActive
              ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'),
        },
          React.createElement('span', { className: 'material-symbols-outlined text-base leading-none' }, item.icon),
          item.label,
        );
      }),
    ),
  );
}

function gradeMetaTile(label, value, colSpan) {
  return React.createElement('div', {
    key: label,
    className:
      'rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-2' +
      (colSpan ? ' ' + colSpan : ''),
  },
    React.createElement('p', { className: 'text-[10px] text-slate-400 mb-0.5' }, label),
    React.createElement('p', {
      className: 'font-semibold text-slate-700 truncate',
      title: String(value || ''),
    }, value || '—'),
  );
}

function renderGradeClassStatusBadges(p) {
  return React.createElement('div', { className: 'flex items-center gap-1.5 flex-wrap' },
    p.isKartablItem && React.createElement('span', {
      className: 'table-chip border border-[var(--primary)]/25 bg-[var(--primary-soft)] text-[var(--primary)]',
    }, 'نیاز به اقدام'),
    p.gradesIncomplete && React.createElement(Badge, { variant: 'warning' }, 'نمرات ناقص'),
    React.createElement(Badge, { variant: p.badge.variant }, p.badge.text),
    p.supervisorSubmitted && React.createElement(Badge, { variant: 'info' }, 'ارسال مربی'),
    p.workshopSubmitted && React.createElement(Badge, { variant: 'info' }, 'کارگاه'),
  );
}

function renderGradeProgressSummary(p) {
  var toneClass = p.progressPercent >= 100 ? ' table-item-summary--success' : '';
  return React.createElement('div', { className: 'table-item-summary' + toneClass },
    React.createElement('span', { className: 'table-item-summary__total' },
      gradeFa(p.studentsCompleteCount) + ' از ' + gradeFa(p.studentCount) + ' هنرجو',
    ),
    React.createElement('span', { className: 'table-item-summary__stat' },
      'تکمیل ',
      React.createElement('b', null, gradeFa(p.progressPercent) + '%'),
    ),
    React.createElement('span', { className: 'table-item-summary__stat' },
      'ثبت ',
      React.createElement('b', null, p.studentLabel),
    ),
  );
}

function renderGradeClassActions(p, onOpen, actionLabel) {
  return React.createElement('div', {
    className: 'mt-3 flex items-center justify-end gap-2 pt-3 border-t border-slate-100',
  },
    React.createElement(Btn, {
      size: 'sm',
      variant: 'primary',
      icon: 'edit_note',
      onClick: function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        onOpen(p.id, p);
      },
    }, actionLabel || 'ورود / ثبت نمره'),
  );
}

function renderGradeClassTitleButton(p, onOpen) {
  return React.createElement('button', {
    type: 'button',
    className: 'text-sm font-semibold text-slate-800 leading-snug truncate text-right hover:text-[var(--primary)] transition-colors',
    title: p.title,
    onClick: function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      onOpen(p.id, p);
    },
  }, p.title);
}

function renderGradeClassDefaultCard(p, onOpen, actionLabel) {
  var cardClass =
    'rounded-2xl border p-4 transition-colors ' +
    (p.isKartablItem
      ? 'border-[var(--primary)]/35 bg-[var(--primary-soft)]'
      : 'border-slate-200/90 bg-white shadow-sm');
  return React.createElement('div', {
    key: p.id,
    className: cardClass,
  },
    React.createElement('div', { className: 'flex items-start justify-between gap-3 mb-3' },
      React.createElement('div', { className: 'min-w-0 flex-1' },
        renderGradeClassTitleButton(p, onOpen),
        React.createElement('p', { className: 'text-sm text-gray-500 mt-0.5' }, p.gradeLabel),
        React.createElement('p', {
          className: 'text-xs text-slate-600 mt-1 leading-5',
          title: 'گروه رشته: ' + p.majorGroupLabel + ' · رشته: ' + p.majorLabel,
        },
          React.createElement('span', { className: 'text-slate-500' }, 'گروه رشته: '),
          React.createElement('span', { className: 'font-medium text-slate-800' }, p.majorGroupLabel),
          React.createElement('span', { className: 'mx-1.5 text-slate-300' }, '·'),
          React.createElement('span', { className: 'text-slate-500' }, 'رشته: '),
          React.createElement('span', { className: 'font-medium text-slate-800' }, p.majorLabel),
        ),
      ),
      React.createElement('div', { className: 'flex flex-col items-end gap-1 shrink-0' },
        renderGradeClassStatusBadges(p),
        React.createElement(Badge, { variant: 'primary' }, p.studentLabel),
      ),
    ),
    React.createElement('p', {
      className: 'text-xs text-slate-600 mb-3 leading-5 truncate',
      title: p.permitLabel,
    },
      React.createElement('span', { className: 'text-slate-500' }, 'مجوز: '),
      React.createElement('span', { className: 'font-medium text-slate-800' }, p.permitLabel),
    ),
    p.gradesIncomplete && React.createElement('p', {
      className: 'mb-3 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900 leading-5',
    }, p.gradesIncompleteMessage || 'نمرات این کلاس ناقص است. مدیر باید نمرات را ویرایش و تکمیل کند.'),
    typeof ProgressBar === 'function' && p.studentCount > 0
      ? React.createElement(ProgressBar, {
          value: p.studentsCompleteCount,
          max: p.studentCount,
          label: 'پیشرفت ثبت نمرات',
        })
      : null,
    React.createElement('div', { className: 'mt-3 grid grid-cols-2 gap-2 text-xs' },
      [
        { label: 'محل اجرا', value: p.locationScope },
        { label: 'نوع دوره', value: p.periodType },
        { label: 'سال تحصیلی', value: p.academicYear },
        { label: 'پیشرفت', value: p.studentLabel },
      ].map(function (item) {
        return React.createElement('div', { key: item.label, className: 'rounded-lg bg-slate-50 px-2.5 py-2' },
          React.createElement('div', { className: 'text-slate-500' }, item.label),
          React.createElement('div', { className: 'font-semibold text-slate-800 mt-0.5 truncate' }, item.value),
        );
      }),
    ),
    renderGradeClassActions(p, onOpen, p.gradesIncomplete ? 'ویرایش نمرات ناقص' : actionLabel),
  );
}

function renderGradeClassBoxCard(p, onOpen) {
  return React.createElement('button', {
    key: p.id,
    type: 'button',
    onClick: function () { onOpen(p.id, p); },
    className:
      'rounded-2xl border p-4 text-right transition-colors ' +
      (p.isKartablItem
        ? 'border-[var(--primary)]/35 bg-[var(--primary-soft)] hover:bg-[var(--primary-soft)]'
        : 'border-slate-200 bg-[linear-gradient(140deg,#ffffff_0%,#f8fafc_100%)] hover:bg-slate-50'),
  },
    React.createElement('div', { className: 'flex items-start justify-between gap-3' },
      React.createElement('div', { className: 'min-w-0 flex-1' },
        React.createElement('p', { className: 'text-sm font-semibold text-slate-800 leading-snug truncate' }, p.title),
        React.createElement('p', { className: 'text-xs text-slate-500 mt-1' },
          p.gradeLabel + ' | ' + p.academicYear,
        ),
      ),
      React.createElement(Badge, { variant: p.badge.variant }, p.badge.text),
    ),
    React.createElement('div', { className: 'mt-3 grid grid-cols-2 gap-2 text-xs' },
      React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white px-3 py-2 col-span-2' },
        React.createElement('p', { className: 'text-slate-500' }, 'مجوز دوره'),
        React.createElement('p', { className: 'font-semibold text-slate-700 mt-1 truncate', title: p.permitLabel }, p.permitLabel),
      ),
      React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white px-3 py-2' },
        React.createElement('p', { className: 'text-slate-500' }, 'رشته'),
        React.createElement('p', { className: 'font-semibold text-slate-700 mt-1 truncate' }, p.majorLabel),
      ),
      React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white px-3 py-2' },
        React.createElement('p', { className: 'text-slate-500' }, 'پیشرفت'),
        React.createElement('p', { className: 'font-semibold text-slate-700 mt-1' }, p.studentLabel),
      ),
    ),
    React.createElement('div', { className: 'mt-2 flex flex-wrap gap-1' },
      p.isKartablItem && React.createElement(Badge, { variant: 'primary' }, 'کارتابل'),
      p.gradesIncomplete && React.createElement(Badge, { variant: 'warning' }, 'نمرات ناقص'),
      React.createElement(Badge, { variant: 'secondary' }, p.locationScope + ' · ' + p.periodType),
    ),
  );
}

function renderGradeClassBadges(p) {
  return renderGradeClassStatusBadges(p);
}

function renderGradeClassListContent(options) {
  var items = options.items || [];
  var displayMode = options.displayMode || 'default';
  var loading = !!options.loading;
  var emptyTitle = options.emptyTitle || 'کلاسی یافت نشد';
  var emptyDescription = options.emptyDescription || '';
  var onOpen = options.onOpen || function () {};
  var actionLabel = options.actionLabel || 'ورود / ثبت نمره';

  if (loading) {
    return React.createElement('div', { className: 'py-10 flex justify-center' }, React.createElement(Spinner, null));
  }
  if (!items.length) {
    return React.createElement(EmptyState, {
      icon: 'grade',
      title: emptyTitle,
      description: emptyDescription,
    });
  }

  if (displayMode === 'table') {
    return React.createElement(Table, {
      loading: false,
      data: items,
      emptyMessage: emptyTitle,
      columns: [
        {
          key: 'title',
          label: 'نام کلاس',
          render: function (v, row) {
            return React.createElement('div', { className: 'min-w-0' },
              React.createElement('button', {
                className: 'table-cell-title leading-snug text-right',
                onClick: function () { onOpen(row.id, row); },
              }, v),
              row.isKartablItem && React.createElement('span', {
                className: 'table-chip mt-1 border border-[var(--primary)]/25 bg-[var(--primary-soft)] text-[var(--primary)]',
              },
                React.createElement('span', { className: 'inline-block h-1.5 w-1.5 rounded-full bg-[var(--primary)] ml-1' }),
                'نیاز به اقدام',
              ),
              row.gradesIncomplete && React.createElement('span', {
                className: 'table-chip mt-1 border border-amber-200 bg-amber-50 text-amber-800',
              }, 'نمرات ناقص'),
            );
          },
          sortValue: function (v) { return String(v || ''); },
        },
        {
          key: 'gradeLabel',
          label: 'پایه',
          render: function (v) {
            return React.createElement('span', { className: 'table-cell-muted' }, v || '—');
          },
        },
        {
          key: 'majorGroupLabel',
          label: 'گروه رشته',
          render: function (v) {
            return React.createElement('span', { className: 'table-cell-muted' }, v || '—');
          },
        },
        {
          key: 'majorLabel',
          label: 'رشته',
          render: function (v) {
            return React.createElement('span', { className: 'table-cell-muted' }, v || '—');
          },
        },
        {
          key: 'studentLabel',
          label: 'پیشرفت نمرات',
          render: function (_v, row) {
            return React.createElement('span', { className: 'table-cell-muted font-medium text-cyan-700' }, row.studentLabel);
          },
          sortValue: function (_v, row) { return Number(row.studentsCompleteCount || 0); },
        },
        {
          key: 'locationScope',
          label: 'محل اجرا',
          render: function (v) {
            return React.createElement('span', { className: 'table-cell-muted' }, v || '—');
          },
        },
        {
          key: 'periodType',
          label: 'نوع دوره',
          render: function (v) {
            return React.createElement('span', { className: 'table-cell-muted' }, v || '—');
          },
        },
        {
          key: 'academicYear',
          label: 'سال تحصیلی',
          render: function (v) {
            return React.createElement('span', { className: 'table-cell-muted' }, v || '—');
          },
        },
        {
          key: 'permitLabel',
          label: 'مجوز دوره',
          render: function (v) {
            var text = String(v || '').trim();
            if (!text) return React.createElement('span', { className: 'table-cell-muted' }, '—');
            return React.createElement('span', {
              className: 'table-cell-muted truncate block max-w-[220px]',
              title: text,
            }, text);
          },
        },
        {
          key: 'badge',
          label: 'وضعیت',
          sortable: false,
          render: function (_v, row) {
            return renderGradeClassStatusBadges(row);
          },
        },
        {
          key: 'actions',
          label: 'عملیات',
          sortable: false,
          render: function (_v, row) {
            return React.createElement(Btn, {
              size: 'sm',
              icon: 'login',
              onClick: function () { onOpen(row.id, row); },
            }, row.gradesIncomplete ? 'ویرایش نمرات ناقص' : (actionLabel === 'ورود / ثبت نمره' ? 'ورود' : actionLabel));
          },
        },
      ],
    });
  }

  if (displayMode === 'box') {
    return React.createElement('div', { className: 'grid grid-cols-1 lg:grid-cols-2 gap-3' },
      items.map(function (p) { return renderGradeClassBoxCard(p, onOpen); }),
    );
  }

  return React.createElement('div', { className: 'grid grid-cols-1 xl:grid-cols-2 gap-4' },
    items.map(function (p) { return renderGradeClassDefaultCard(p, onOpen, actionLabel); }),
  );
}
