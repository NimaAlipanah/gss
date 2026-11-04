// ===================== CLASS MANAGEMENT PAGE =====================

var CLASS_DISPLAY_MODES = [
  { key: 'default', label: 'پیش\u200cفرض', icon: 'view_agenda' },
  { key: 'table', label: 'جدولی', icon: 'table_rows' },
  { key: 'box', label: 'جعبه\u200cای', icon: 'dashboard' },
];

function classLocationScopeLabel(value) {
  if (value === 'inside_school') return 'داخل هنرستان';
  if (value === 'outside_school') return 'خارج هنرستان';
  return value || '—';
}

function classPeriodTypeLabel(value) {
  if (value === 'during_year') return 'ضمن\u200cسال';
  if (value === 'summer') return 'تابستان';
  return value || '—';
}

function classFlowStatusLabel(cls) {
  if (cls && cls.gradesFinalized === true) {
    return { text: 'نمرات نهایی‌شده', tone: 'warning', variant: 'warning' };
  }
  var state = String(cls.flowBusinessState || cls.currentNode || '').trim();
  // اگر کلاس‌بندی واقعاً تکمیل شده، state کهنهٔ draft را نادیده بگیر
  if (
    cls.classificationComplete === true ||
    state === 'classification_complete' ||
    state === 'end_classification_complete' ||
    state === 'ready_for_staff' ||
    state === 'end_class_ready_for_staff'
  ) {
    if (state === 'ready_for_staff' || state === 'end_class_ready_for_staff') {
      // نیازمند اقدام بعدی — هشدار
      return { text: 'آماده تخصیص نیرو', tone: 'warning', variant: 'warning' };
    }
    // تکمیل موفق
    return { text: 'کلاس‌بندی تکمیل‌شده', tone: 'success', variant: 'success' };
  }
  if (String(cls.status || '') === 'draft' || state === 'draft' || state === 'end_draft_saved') {
    return { text: 'پیش‌نویس', tone: 'neutral', variant: 'default' };
  }
  if (String(cls.status || '') === 'active') {
    return { text: 'فعال', tone: 'info', variant: 'info' };
  }
  return { text: cls.status || '—', tone: 'neutral', variant: 'secondary' };
}

function isClassificationDraft(cls) {
  if (!cls) return false;
  if (String(cls.status || '') === 'draft') return true;
  var state = String(cls.flowBusinessState || cls.currentNode || '').trim();
  return cls.classificationComplete === false && (state === 'draft' || state === 'end_draft_saved');
}

function classStudentCount(cls) {
  return Array.isArray(cls.studentIds) ? cls.studentIds.length : 0;
}

function classSearchHaystack(cls) {
  return [
    cls.name,
    cls.className,
    cls.major,
    cls.majorLabel,
    cls.majorGroup,
    cls.majorGroupLabel,
    cls.grade,
    cls.academicYear,
    cls.trackingCode,
    cls.permitNumber,
    cls.coursePermissionId,
    cls.locationScope,
    cls.periodType,
    cls.flowBusinessState,
    cls.currentNode,
  ]
    .map(function (v) { return String(v || '').trim().toLowerCase(); })
    .filter(Boolean)
    .join(' ');
}

function classLooksLikeCatalogCode(value) {
  var v = String(value || '').trim();
  if (!v || v === '—') return true;
  if (/^grp[_-]/i.test(v)) return true;
  if (/^[\d._\-]+$/.test(v)) return true;
  if (/^[a-z0-9_\-]+$/i.test(v) && !/[\u0600-\u06FF]/.test(v)) return true;
  return false;
}

function classResolveMajorLabel(cls) {
  var raw = String((cls && (cls.majorLabel || cls.major)) || '').trim();
  if (!raw || raw === '—') return '';
  if (/^\d+$/.test(raw) && typeof getSidaMajorLabel === 'function') {
    var fromCatalog = getSidaMajorLabel(raw);
    var placeholder = 'رشته ' + raw;
    if (fromCatalog && fromCatalog !== placeholder) return fromCatalog;
  }
  if (classLooksLikeCatalogCode(raw) && cls && cls.major && String(cls.major) !== raw) {
    return classResolveMajorLabel({ majorLabel: cls.major, major: cls.major });
  }
  return classLooksLikeCatalogCode(raw) ? '' : raw;
}

function classResolveMajorGroupLabel(cls) {
  var labeled = String((cls && cls.majorGroupLabel) || '').trim();
  if (labeled && !classLooksLikeCatalogCode(labeled)) return labeled;
  var majorId = String((cls && (cls.major || cls.majorLabel)) || '').trim();
  if (/^\d+$/.test(majorId) && typeof getSidaMajorBranch === 'function') {
    var branch = String(getSidaMajorBranch(majorId) || '').trim();
    if (branch && !classLooksLikeCatalogCode(branch)) return branch;
  }
  return '';
}

function classResolvePermitLabel(cls) {
  var permit = String((cls && cls.permitNumber) || '').trim();
  if (permit) return permit;
  var tracking = String((cls && cls.trackingCode) || '').trim();
  if (tracking) return tracking;
  return '';
}

function classPresentation(cls, users) {
  var count = classStudentCount(cls);
  var max = cls.maxStudents || 30;
  var flow = classFlowStatusLabel(cls);
  var supervisorFromUsers = cls.supervisorId
    ? (users || []).find(function (u) { return String(u.id) === String(cls.supervisorId); })
    : null;
  var supervisorName = String(
    (cls && cls.internalMentorName) ||
    (supervisorFromUsers && supervisorFromUsers.name) ||
    ''
  ).trim();
  if (supervisorName && cls.supervisorId && supervisorName === String(cls.supervisorId)) {
    supervisorName = '';
  }
  var readyForStaff =
    cls.flowBusinessState === 'ready_for_staff' ||
    cls.currentNode === 'end_class_ready_for_staff';
  var staffPending = !cls.supervisorId;
  var majorLabel = classResolveMajorLabel(cls) || '—';
  var majorGroupLabel = classResolveMajorGroupLabel(cls) || '—';
  var gradeLabel = cls.grade ? ('پایه ' + cls.grade) : '—';
  var permitLabel = classResolvePermitLabel(cls);
  return {
    id: cls.id,
    title: cls.name || cls.className || 'بدون نام',
    gradeLabel: gradeLabel,
    majorLabel: majorLabel,
    majorGroupLabel: majorGroupLabel,
    subtitle: gradeLabel,
    studentLabel: count + '/' + max + ' هنرجو',
    count: count,
    max: max,
    locationScope: classLocationScopeLabel(cls.locationScope),
    periodType: classPeriodTypeLabel(cls.periodType),
    academicYear: cls.academicYear || '—',
    coursePermissionId: cls.coursePermissionId || '—',
    permitLabel: permitLabel,
    trackingCode: cls.trackingCode || '—',
    updatedAt: cls.updatedAt || cls.createdAt || '—',
    flow: flow,
    supervisorName: supervisorName || null,
    staffPending: staffPending,
    readyForStaff: readyForStaff,
    /** کلاس‌بندی تمام شده و هنوز مربی ندارد */
    needsStaffAssignment: !!(readyForStaff && staffPending),
    raw: cls,
  };
}

function ClassManagementPage() {
  const currentUser = useStore(s => s.currentUser);
  const { classes, users } = useStore(s => ({ classes: s.classes || [], users: s.users || [] }));
  const [apiLoading, setApiLoading] = React.useState(true);
  const [apiError, setApiError] = React.useState('');
  const [displayMode, setDisplayMode] = React.useState('default');
  const [activeTab, setActiveTab] = React.useState('all');
  React.useEffect(function () {
    if (activeTab === 'needs_staff') setActiveTab('all');
  }, [activeTab]);
  const [advancedSearch, setAdvancedSearch] = React.useState('');
  const [moduleAccessTick, setModuleAccessTick] = React.useState(0);
  const [majorLabelsTick, setMajorLabelsTick] = React.useState(0);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const filtersMenuRef = React.useRef(null);
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const [listPage, setListPage] = React.useState(1);
  const [listPageSize, setListPageSize] = React.useState(10);
  const [advancedFilters, setAdvancedFilters] = React.useState({
    grade: 'all',
    locationScope: 'all',
    periodType: 'all',
    staffStatus: 'all',
    flowStatus: 'all',
  });

  React.useEffect(function () {
    function onModuleAccessReady() {
      setModuleAccessTick(function (n) { return n + 1; });
    }
    window.addEventListener('internship:module-access-ready', onModuleAccessReady);
    return function () {
      window.removeEventListener('internship:module-access-ready', onModuleAccessReady);
    };
  }, []);

  React.useEffect(function () {
    if (!filtersOpen) return undefined;
    function onDocPointerDown(e) {
      var root = filtersMenuRef.current;
      if (!root) return;
      if (e.target && root.contains(e.target)) return;
      setFiltersOpen(false);
    }
    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('touchstart', onDocPointerDown);
    return function () {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('touchstart', onDocPointerDown);
    };
  }, [filtersOpen]);

  const managerSchool = String((currentUser && currentUser.school) || '').trim();

  const studentsById = React.useMemo(function () {
    var map = {};
    users.forEach(function (u) { map[String(u.id)] = u; });
    return map;
  }, [users]);

  function resolveClassSchool(cls) {
    if (cls && cls.school) return String(cls.school || '').trim();
    var firstStudentId = cls && Array.isArray(cls.studentIds) ? cls.studentIds[0] : null;
    var st = firstStudentId ? studentsById[String(firstStudentId)] : null;
    return String((st && st.school) || '').trim();
  }

  React.useEffect(function () {
    var alive = true;
    var attempt = 0;
    var maxAttempts = 6;
    var retryTimer = null;
    var fallbackTimer = null;
    var started = false;

    function writeClassesToStore(rows) {
      if (typeof Store === 'undefined' || !Store.update) return;
      Store.update(function () {
        return { classes: Array.isArray(rows) ? rows : [] };
      });
    }

    function looksLikeSeedClasses(rows) {
      if (!Array.isArray(rows) || rows.length === 0) return false;
      return rows.every(function (row) {
        return /^cls\d+$/i.test(String((row && row.id) || ''));
      });
    }

    function scheduleRetry() {
      if (!alive || attempt >= maxAttempts) return;
      var delay = Math.min(1200, 250 * attempt);
      retryTimer = setTimeout(function () {
        retryTimer = null;
        loadOnce();
      }, delay);
    }

    function loadOnce() {
      if (!alive) return;
      attempt += 1;

      // مستقیم ClassificationFlowApi — نه refreshInternshipRemoteModel
      // تا با inflight خالیِ bootstrap قاطی نشود
      if (typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.loadOperationalClasses) {
        if (attempt < maxAttempts) {
          scheduleRetry();
          return;
        }
        setApiLoading(false);
        return;
      }

      setApiLoading(true);
      setApiError('');

      ClassificationFlowApi.loadOperationalClasses()
        .then(function (rows) {
          if (!alive) return;
          var list = Array.isArray(rows) ? rows : [];
          if (looksLikeSeedClasses(list)) list = [];
          writeClassesToStore(list);
          setApiLoading(false);
          if (typeof fetchSidaMajorLabels === 'function') {
            var majorIds = list
              .map(function (row) { return String((row && (row.major || row.majorLabel)) || '').trim(); })
              .filter(function (code) { return /^\d+$/.test(code); });
            if (majorIds.length) {
              fetchSidaMajorLabels(majorIds)
                .then(function () {
                  if (alive) setMajorLabelsTick(function (n) { return n + 1; });
                })
                .catch(function () { /* optional catalog */ });
            }
          }
          // خالی بودن ممکن است race نشست باشد — چند بار دیگر هم امتحان کن
          if (list.length === 0 && attempt < maxAttempts) {
            scheduleRetry();
          }
        })
        .catch(function (err) {
          if (!alive) return;
          console.error('[ClassManagementPage] load classes', err);
          if (attempt < maxAttempts) {
            scheduleRetry();
            return;
          }
          setApiError(err.message || 'خطا در بارگذاری کلاس‌ها از سرویس');
          setApiLoading(false);
        });
    }

    function kickoff() {
      if (!alive || started) return;
      started = true;
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      loadOnce();
    }

    function isBootstrapFresh() {
      if (typeof window === 'undefined') return false;
      var ts = window.__INTERNSHIP_REMOTE_MODELS_BOOTSTRAPPED__;
      return typeof ts === 'number' && (Date.now() - ts) < 60000;
    }

    if (isBootstrapFresh()) {
      kickoff();
    } else if (typeof window !== 'undefined') {
      window.addEventListener('internship:legacy-session-ready', kickoff);
      fallbackTimer = setTimeout(kickoff, 1500);
    } else {
      kickoff();
    }

    return function () {
      alive = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('internship:legacy-session-ready', kickoff);
      }
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  const scopedClasses = React.useMemo(function () {
    return classes.filter(function (cls) {
      var school = resolveClassSchool(cls);
      return !managerSchool || !school || school === managerSchool;
    });
  }, [classes, managerSchool, studentsById]);

  const presented = React.useMemo(function () {
    void majorLabelsTick;
    return scopedClasses.map(function (cls) { return classPresentation(cls, users); });
  }, [scopedClasses, users, majorLabelsTick]);

  const tabbed = React.useMemo(function () {
    if (activeTab === 'drafts') {
      return presented.filter(function (p) { return isClassificationDraft(p.raw); });
    }
    if (activeTab === 'done') {
      return presented.filter(function (p) {
        return p.raw && p.raw.classificationComplete === true && !isClassificationDraft(p.raw);
      });
    }
    return presented;
  }, [presented, activeTab]);

  const filtered = React.useMemo(function () {
    var needle = String(advancedSearch || '').trim().toLowerCase();
    return tabbed.filter(function (p) {
      var cls = p.raw;
      if (advancedFilters.grade !== 'all' && String(cls.grade || '') !== String(advancedFilters.grade)) return false;
      if (advancedFilters.locationScope !== 'all' && String(cls.locationScope || '') !== String(advancedFilters.locationScope)) return false;
      if (advancedFilters.periodType !== 'all' && String(cls.periodType || '') !== String(advancedFilters.periodType)) return false;
      if (advancedFilters.staffStatus === 'assigned' && p.staffPending) return false;
      if (advancedFilters.staffStatus === 'pending' && !p.needsStaffAssignment) return false;
      if (advancedFilters.flowStatus === 'ready_staff' && !p.needsStaffAssignment) return false;
      if (advancedFilters.flowStatus === 'in_progress' && p.readyForStaff) return false;
      if (needle && classSearchHaystack(cls).indexOf(needle) < 0) return false;
      return true;
    });
  }, [tabbed, advancedSearch, advancedFilters]);

  var listTotalPages = Math.max(1, Math.ceil(filtered.length / listPageSize) || 1);
  var listSafePage = Math.min(listPage, listTotalPages);
  var listPageRows = React.useMemo(function () {
    var start = (listSafePage - 1) * listPageSize;
    return filtered.slice(start, start + listPageSize);
  }, [filtered, listSafePage, listPageSize]);

  React.useEffect(function () {
    setListPage(1);
  }, [advancedSearch, advancedFilters, activeTab, listPageSize]);

  React.useEffect(function () {
    if (listPage !== listSafePage) setListPage(listSafePage);
  }, [listPage, listSafePage]);

  function handleListPageSizeChange(size) {
    setListPageSize(Number(size) || 10);
    setListPage(1);
  }

  const stats = React.useMemo(function () {
    var totalStudents = presented.reduce(function (sum, p) { return sum + p.count; }, 0);
    return {
      total: presented.length,
      totalStudents: totalStudents,
      drafts: presented.filter(function (p) { return isClassificationDraft(p.raw); }).length,
      needsStaff: presented.filter(function (p) { return p.needsStaffAssignment; }).length,
    };
  }, [presented]);

  const gradeOptions = React.useMemo(function () {
    var set = { all: true };
    presented.forEach(function (p) { if (p.raw.grade) set[String(p.raw.grade)] = true; });
    return [{ value: 'all', label: 'همه پایه\u200cها' }].concat(
      Object.keys(set).filter(function (k) { return k !== 'all'; }).sort().map(function (g) {
        return { value: g, label: 'پایه ' + g };
      })
    );
  }, [presented]);

  const advancedFilterFields = [
    { key: 'grade', label: 'پایه', type: 'select', value: advancedFilters.grade, options: gradeOptions },
    {
      key: 'locationScope', label: 'محل اجرا', type: 'select', value: advancedFilters.locationScope,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'inside_school', label: 'داخل هنرستان' },
        { value: 'outside_school', label: 'خارج هنرستان' },
      ],
    },
    {
      key: 'periodType', label: 'نوع دوره', type: 'select', value: advancedFilters.periodType,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'during_year', label: 'ضمن\u200cسال' },
        { value: 'summer', label: 'تابستان' },
      ],
    },
    {
      key: 'staffStatus', label: 'تخصیص مربی', type: 'select', value: advancedFilters.staffStatus,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'pending', label: 'در انتظار تخصیص مربی' },
        { value: 'assigned', label: 'دارای مربی' },
      ],
    },
    {
      key: 'flowStatus', label: 'وضعیت فرایند', type: 'select', value: advancedFilters.flowStatus,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'ready_staff', label: 'در انتظار تخصیص مربی' },
        { value: 'in_progress', label: 'در جریان کلاس\u200cبندی' },
      ],
    },
  ];

  const doneCount = presented.filter(function (p) {
    return p.raw && p.raw.classificationComplete === true && !isClassificationDraft(p.raw);
  }).length;
  const LIST_TABS = [
    { key: 'all', label: 'همه', count: presented.length },
    { key: 'drafts', label: 'پیش‌نویس', count: stats.drafts },
    { key: 'done', label: 'تکمیل‌شده', count: doneCount },
  ];

  void moduleAccessTick;
  var canWriteClasses = legacyCanRenderWriteActions('classes', currentUser);

  function openClassDetail(p) {
    if (!p || !p.id) return;
    Actions.navigate('class-detail', { id: p.id });
  }

  function resetFilters() {
    setAdvancedSearch('');
    setAdvancedFilters({
      grade: 'all',
      locationScope: 'all',
      periodType: 'all',
      staffStatus: 'all',
      flowStatus: 'all',
    });
  }

  function classRowAccess(cls) {
    var draft = isClassificationDraft(cls);
    var gradesFinalized = !!(cls && cls.gradesFinalized === true);
    var isCompletedActive =
      !draft &&
      cls.classificationComplete === true &&
      String(cls.status || '') === 'active';
    var serverAllowsEdit = !cls || cls.canEditClassification !== false;
    var serverAllowsDelete = !cls || cls.canDeleteClassification !== false;
    return {
      draft: draft,
      canDeleteClass:
        canWriteClasses &&
        serverAllowsDelete &&
        ((draft &&
          String(cls.status || '') === 'draft' &&
          cls.classificationComplete !== true) ||
          isCompletedActive) &&
        !gradesFinalized,
      canEditCompleted:
        canWriteClasses &&
        serverAllowsEdit &&
        !draft &&
        cls.classificationComplete !== false,
      canContinueDraft:
        canWriteClasses &&
        serverAllowsEdit &&
        draft &&
        !gradesFinalized,
    };
  }

  function renderClassActions(p) {
    var cls = p.raw;
    var access = classRowAccess(cls);
    var draft = access.draft;
    var canDeleteClass = access.canDeleteClass;
    return React.createElement('div', { className: 'flex flex-wrap gap-2 mt-3' },
      React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'visibility', onClick: function () { openClassDetail(p); } }, 'جزئیات'),
      access.canContinueDraft
        ? React.createElement(Btn, {
            size: 'sm',
            variant: 'secondary',
            icon: 'edit_note',
            onClick: function () {
              Actions.navigate('class-classification', {
                id: cls.id,
                coursePermissionId: cls.coursePermissionId || '',
              });
            },
          }, 'ادامه پیش\u200cنویس')
        : null,
      canDeleteClass
        ? React.createElement(Btn, {
            size: 'sm',
            variant: 'danger',
            icon: 'delete',
            onClick: function (e) {
              if (e && e.stopPropagation) e.stopPropagation();
              setDeleteTarget(cls);
            },
          }, draft ? 'حذف پیش\u200cنویس' : 'حذف کلاس')
        : null,
      access.canEditCompleted
        ? React.createElement(Btn, {
            size: 'sm',
            variant: 'secondary',
            icon: 'edit',
            onClick: function () {
              Actions.navigate('class-classification', {
                id: cls.id,
                coursePermissionId: cls.coursePermissionId || '',
              });
            },
          }, 'ویرایش')
        : null,
      canWriteClasses && p.readyForStaff && cls.coursePermissionId
        ? React.createElement(Btn, {
            size: 'sm',
            variant: 'primary',
            icon: 'assignment_ind',
            onClick: function () {
              Actions.navigate('admin-staff-assignment');
            },
          }, 'تخصیص نیرو')
        : null
    );
  }

  function renderDefaultCard(p) {
    return React.createElement('div', {
      key: p.id,
      className: 'rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm hover:border-blue-200 transition-colors',
    },
      React.createElement('div', { className: 'flex items-start justify-between gap-3 mb-3' },
        React.createElement('div', { className: 'min-w-0' },
          React.createElement('h3', { className: 'font-bold text-gray-900 truncate' }, p.title),
          React.createElement('p', { className: 'text-sm text-gray-500 mt-0.5' }, p.gradeLabel),
          React.createElement('p', {
            className: 'text-xs text-slate-600 mt-1 leading-5',
            title: 'گروه رشته: ' + p.majorGroupLabel + ' · رشته: ' + p.majorLabel,
          },
            React.createElement('span', { className: 'text-slate-500' }, 'گروه رشته: '),
            React.createElement('span', { className: 'font-medium text-slate-800' }, p.majorGroupLabel),
            React.createElement('span', { className: 'mx-1.5 text-slate-300' }, '·'),
            React.createElement('span', { className: 'text-slate-500' }, 'رشته: '),
            React.createElement('span', { className: 'font-medium text-slate-800' }, p.majorLabel)
          )
        ),
        React.createElement('div', { className: 'flex flex-col items-end gap-1 shrink-0' },
          React.createElement(Badge, { variant: p.flow.variant }, p.flow.text),
          React.createElement(Badge, { variant: 'primary' }, p.studentLabel)
        )
      ),
      React.createElement(ProgressBar, { value: p.count, max: p.max, label: 'ظرفیت' }),
      React.createElement('div', { className: 'mt-3 grid grid-cols-2 gap-2 text-xs' },
        [
          { label: 'محل اجرا', value: p.locationScope },
          { label: 'نوع دوره', value: p.periodType },
          { label: 'سال تحصیلی', value: p.academicYear },
          { label: 'هنرجویان', value: typeof fa === 'function' ? fa(p.count) : String(p.count) },
        ].map(function (item) {
          return React.createElement('div', { key: item.label, className: 'rounded-lg bg-slate-50 px-2.5 py-2' },
            React.createElement('div', { className: 'text-slate-500' }, item.label),
            React.createElement('div', { className: 'font-semibold text-slate-800 mt-0.5 truncate' }, item.value)
          );
        })
      ),
      p.permitLabel
        ? React.createElement('div', {
            className: 'mt-2 text-[11px] text-slate-500 truncate',
            title: p.permitLabel,
          },
            'کد مجوز: ',
            React.createElement('span', { className: 'font-medium text-slate-700 tabular-nums' },
              typeof fa === 'function' ? fa(p.permitLabel) : p.permitLabel
            )
          )
        : null,
      React.createElement('div', { className: 'mt-3 text-sm text-gray-600' },
        React.createElement('span', { className: 'flex items-center gap-1' },
          React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'supervisor_account'),
          p.supervisorName || 'مربی تخصیص نیافته'
        )
      ),
      renderClassActions(p)
    );
  }

  function renderBoxCard(p) {
    return React.createElement('button', {
      key: p.id,
      type: 'button',
      onClick: function () { openClassDetail(p); },
      className: 'rounded-xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-4 text-right hover:border-blue-300 transition-colors',
    },
      React.createElement('div', { className: 'font-bold text-slate-900 truncate' }, p.title),
      React.createElement('div', { className: 'text-xs text-slate-500 mt-1' }, p.gradeLabel),
      React.createElement('div', {
        className: 'text-[11px] text-slate-600 mt-1 truncate',
        title: 'گروه رشته: ' + p.majorGroupLabel + ' · رشته: ' + p.majorLabel,
      },
        'گروه رشته: ' + p.majorGroupLabel + ' · رشته: ' + p.majorLabel
      ),
      React.createElement('div', { className: 'mt-2 flex flex-wrap gap-1' },
        React.createElement(Badge, { variant: p.flow.variant }, p.flow.text),
        React.createElement(Badge, { variant: 'secondary' }, p.studentLabel)
      ),
      React.createElement('div', { className: 'text-[11px] text-slate-500 mt-2' }, p.locationScope + ' · ' + p.periodType)
    );
  }

  function listActiveFilters() {
    return advancedFilterFields.filter(function (field) {
      return field.value && String(field.value) !== 'all';
    });
  }

  function renderListContent() {
    var activeFilters = listActiveFilters();
    if (apiLoading && !presented.length) {
      return React.createElement(ClassificationTableSkeleton, null);
    }
    if (apiError && !presented.length) {
      return React.createElement(EmptyState, {
        icon: 'error',
        title: 'لیست کلاس‌ها دریافت نشد.',
        description: apiError,
      });
    }
    if (!filtered.length) {
      var filteredEmpty = String(advancedSearch || '').trim() || activeFilters.length || activeTab !== 'all';
      return React.createElement(EmptyState, {
        icon: 'groups',
        title: filteredEmpty ? 'نتیجه‌ای با این فیلترها پیدا نشد.' : 'کلاسی ثبت نشده است.',
        description: '',
        action: filteredEmpty
          ? React.createElement('button', { type: 'button', className: 'clsf-btn clsf-btn--quiet', onClick: resetFilters }, 'پاک کردن فیلترها')
          : (canWriteClasses
            ? React.createElement('button', {
                type: 'button',
                className: 'clsf-btn clsf-btn--primary',
                onClick: function () { Actions.navigate('class-classification'); },
              }, 'ثبت کلاس جدید')
            : null),
      });
    }
    return React.createElement('div', { className: 'clsf-table-wrap clsf-table-wrap--paged' },
      React.createElement('div', { className: 'clsf-table-scroll' },
        React.createElement('table', { className: 'clsf-table clsf-table--compact' },
          React.createElement('thead', null,
            React.createElement('tr', null,
              React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
              React.createElement('th', null, 'نام کلاس'),
              React.createElement('th', null, 'پایه'),
              React.createElement('th', null, 'رشته'),
              React.createElement('th', { className: 'clsf-col-count' }, 'هنرجویان'),
              React.createElement('th', null, 'محل اجرا'),
              React.createElement('th', null, 'نوع دوره'),
              React.createElement('th', null, 'سال تحصیلی'),
              React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت'),
              React.createElement('th', { className: 'clsf-col-actions' }, 'عملیات')
            )
          ),
          React.createElement('tbody', null,
            listPageRows.map(function (p, idx) {
              var cls = p.raw;
              var access = classRowAccess(cls);
              var canDeleteClass = access.canDeleteClass;
              var canEdit = access.canEditCompleted;
              var canContinueDraft = access.canContinueDraft;
              var rowNo = (listSafePage - 1) * listPageSize + idx + 1;
              var majorText = (p.majorGroupLabel && p.majorGroupLabel !== '—' ? p.majorGroupLabel + ' · ' : '') + (p.majorLabel || '—');
              return React.createElement('tr', { key: p.id },
                React.createElement('td', { className: 'clsf-row-num' }, typeof fa === 'function' ? fa(rowNo) : String(rowNo)),
                React.createElement('td', {
                  className: 'clsf-cell-title',
                  title: p.title || '',
                },
                  React.createElement('button', {
                    type: 'button',
                    className: 'clsf-name-btn truncate',
                    onClick: function () { openClassDetail(p); },
                  }, p.title)
                ),
                React.createElement('td', { className: 'whitespace-nowrap' }, p.gradeLabel),
                React.createElement('td', {
                  className: 'clsf-cell-clip',
                  title: majorText,
                },
                  React.createElement('div', { className: 'truncate' }, majorText)
                ),
                React.createElement('td', { className: 'clsf-col-count' }, typeof fa === 'function' ? fa(p.count) : String(p.count)),
                React.createElement('td', { className: 'whitespace-nowrap' }, p.locationScope),
                React.createElement('td', { className: 'whitespace-nowrap' }, p.periodType),
                React.createElement('td', { className: 'whitespace-nowrap' }, p.academicYear),
                React.createElement('td', { className: 'clsf-col-status' },
                  React.createElement(ClassificationStatusTag, { tone: p.flow.tone || 'neutral' }, p.flow.text)
                ),
                React.createElement('td', { className: 'clsf-col-actions' },
                  React.createElement('div', { className: 'clsf-row-actions' },
                    React.createElement(ClassificationIconBtn, {
                      icon: 'visibility',
                      label: 'مشاهده',
                      tone: 'info',
                      onClick: function () { openClassDetail(p); },
                    }),
                    canContinueDraft
                      ? React.createElement(ClassificationIconBtn, {
                          icon: 'edit_note',
                          label: 'ادامه کلاس‌بندی',
                          tone: 'primary',
                          onClick: function () {
                            Actions.navigate('class-classification', {
                              id: cls.id,
                              coursePermissionId: cls.coursePermissionId || '',
                            });
                          },
                        })
                      : null,
                    canEdit
                      ? React.createElement(ClassificationIconBtn, {
                          icon: 'edit',
                          label: 'ویرایش',
                          tone: 'primary',
                          onClick: function () {
                            Actions.navigate('class-classification', {
                              id: cls.id,
                              coursePermissionId: cls.coursePermissionId || '',
                            });
                          },
                        })
                      : null,
                    canDeleteClass
                      ? React.createElement(ClassificationIconBtn, {
                          icon: 'delete',
                          label: 'حذف',
                          tone: 'danger',
                          onClick: function () { setDeleteTarget(cls); },
                        })
                      : null
                  )
                )
              );
            })
          )
        )
      ),
      React.createElement(ClassificationTablePager, {
        total: filtered.length,
        page: listSafePage,
        pageSize: listPageSize,
        pageSizes: [10, 20, 30, 50, 100],
        onPageChange: setListPage,
        onPageSizeChange: handleListPageSizeChange,
      })
    );
  }

  var shownFilters = listActiveFilters();

  return React.createElement('div', { className: 'clsf-list fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'classes', user: currentUser }),
    React.createElement('header', { className: 'clsf-head' },
      React.createElement('h1', { className: 'clsf-title' }, 'لیست کلاس‌ها'),
      canWriteClasses
        ? React.createElement('button', {
            type: 'button',
            className: 'clsf-btn clsf-btn--primary',
            onClick: function () { Actions.navigate('class-classification'); },
          }, '+ ثبت کلاس جدید')
        : null
    ),
    React.createElement('div', { className: 'clsf-stat-grid' },
      React.createElement(StatCard, {
        label: 'کل کلاس‌ها',
        value: typeof fa === 'function' ? fa(stats.total) : stats.total,
        icon: 'class',
        color: 'purple',
      }),
      React.createElement(StatCard, {
        label: 'کل هنرجویان کلاس‌بندی‌شده',
        value: typeof fa === 'function' ? fa(stats.totalStudents) : stats.totalStudents,
        icon: 'groups',
        color: 'green',
      }),
      React.createElement(StatCard, {
        label: 'در انتظار تخصیص مربی',
        value: typeof fa === 'function' ? fa(stats.needsStaff) : stats.needsStaff,
        icon: 'assignment_ind',
        color: 'amber',
      })
    ),
    apiError
      ? React.createElement('p', { className: 'clsf-help' }, apiError)
      : null,
    React.createElement('div', { className: 'clsf-status-tabs', role: 'tablist' },
      LIST_TABS.map(function (tab) {
        var isActive = activeTab === tab.key;
        return React.createElement('button', {
          key: tab.key,
          type: 'button',
          role: 'tab',
          'aria-selected': isActive,
          className: isActive ? 'is-active' : '',
          onClick: function () { setActiveTab(tab.key); },
        }, tab.label, React.createElement('em', null, typeof fa === 'function' ? fa(tab.count) : tab.count));
      })
    ),
    React.createElement('div', { className: 'clsf-toolbar' },
      React.createElement(ClassificationSearch, {
        label: 'جستجوی کلاس',
        value: advancedSearch,
        onChange: setAdvancedSearch,
        placeholder: 'جستجوی نام کلاس یا کد مجوز',
      }),
      React.createElement('div', { className: 'clsf-filter-menu', ref: filtersMenuRef },
        React.createElement('button', {
          type: 'button',
          className: 'clsf-filter-btn' + (filtersOpen || shownFilters.length ? ' is-active' : ''),
          title: 'فیلترها',
          'aria-expanded': filtersOpen ? 'true' : 'false',
          onClick: function () { setFiltersOpen(function (v) { return !v; }); },
        },
          React.createElement('span', {
            className: 'material-symbols-outlined',
            'aria-hidden': 'true',
          }, 'filter_alt'),
          'فیلترها',
          shownFilters.length
            ? React.createElement('span', { className: 'clsf-filter-btn__badge' },
                typeof fa === 'function' ? fa(shownFilters.length) : shownFilters.length
              )
            : null
        ),
        filtersOpen
          ? React.createElement('div', { className: 'clsf-filter-panel', dir: 'rtl' },
              React.createElement('div', { className: 'clsf-filter-panel__head' },
                React.createElement('p', { className: 'clsf-filter-panel__title' }, 'فیلترها'),
                React.createElement('button', {
                  type: 'button',
                  className: 'clsf-filter-panel__close',
                  'aria-label': 'بستن',
                  onClick: function () { setFiltersOpen(false); },
                }, React.createElement('span', { className: 'material-symbols-outlined' }, 'close'))
              ),
              advancedFilterFields.map(function (field) {
                return React.createElement('label', { key: field.key, className: 'clsf-field' },
                  React.createElement('span', null, field.label),
                  React.createElement('select', {
                    value: field.value,
                    onChange: function (e) {
                      var value = e.target.value;
                      setAdvancedFilters(function (prev) {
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
              shownFilters.length
                ? React.createElement('button', {
                    type: 'button',
                    className: 'clsf-filter-panel__clear',
                    onClick: resetFilters,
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
    shownFilters.length
      ? React.createElement('div', { className: 'clsf-chips' },
          shownFilters.map(function (field) {
            var opt = (field.options || []).find(function (item) { return item.value === field.value; });
            return React.createElement('button', {
              key: field.key,
              type: 'button',
              className: 'clsf-chip',
              onClick: function () {
                setAdvancedFilters(function (prev) {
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
          }),
          React.createElement('button', { type: 'button', className: 'clsf-link', onClick: resetFilters }, 'پاک کردن همه')
        )
      : null,
    renderListContent(),
    React.createElement(ClassificationConfirmDialog, {
      open: !!deleteTarget,
      danger: true,
      title: 'حذف کلاس',
      text: 'هنرجویان از این کلاس آزاد می‌شوند و کلاس از فهرست حذف می‌شود.',
      confirmLabel: 'حذف کلاس',
      cancelLabel: 'انصراف',
      onClose: function () { setDeleteTarget(null); },
      onConfirm: function () {
        var cls = deleteTarget;
        var uid = currentUser && currentUser.id;
        setDeleteTarget(null);
        if (!cls || !uid) return;
        Actions.deleteClassificationClass(cls.id, uid);
      },
    })
  );
}
