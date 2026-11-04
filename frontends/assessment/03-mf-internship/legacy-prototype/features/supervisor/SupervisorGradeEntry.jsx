// ===================== SUPERVISOR / WORKSHOP GRADE ENTRY =====================

function SupervisorGradeEntry() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var route = 'grade-entry';
  var _moduleAccessTick = React.useState(0);
  var moduleAccessTick = _moduleAccessTick[0];
  var setModuleAccessTick = _moduleAccessTick[1];
  var writeAccess = gradeWriteAccess(route, currentUser);
  var canWriteGrades = writeAccess.canWrite;
  void moduleAccessTick;

  React.useEffect(function () {
    function onModuleAccessReady() {
      setModuleAccessTick(function (n) { return n + 1; });
    }
    window.addEventListener('internship:module-access-ready', onModuleAccessReady);
    return function () {
      window.removeEventListener('internship:module-access-ready', onModuleAccessReady);
    };
  }, []);

  var _state = React.useState({
    listScope: 'kartabl',
    allClasses: [],
    loading: true,
    error: '',
    selectedClassId: '',
    selectedClassTitle: '',
    profile: null,
    classSummary: null,
    students: [],
    draft: {},
    actorRole: '',
    displayMode: 'default',
  });
  var state = _state[0];
  var setState = _state[1];
  var _advancedSearch = React.useState('');
  var advancedSearch = _advancedSearch[0];
  var setAdvancedSearch = _advancedSearch[1];
  var _advancedFilters = React.useState(gradeDefaultAdvancedFilters());
  var advancedFilters = _advancedFilters[0];
  var setAdvancedFilters = _advancedFilters[1];
  var _busy = React.useState(false);
  var busy = _busy[0];
  var setBusy = _busy[1];
  var _majorLabelsTick = React.useState(0);
  var majorLabelsTick = _majorLabelsTick[0];
  var setMajorLabelsTick = _majorLabelsTick[1];
  var _permissionLabelsTick = React.useState(0);
  var permissionLabelsTick = _permissionLabelsTick[0];
  var setPermissionLabelsTick = _permissionLabelsTick[1];

  function actorLabel(role) {
    if (role === 'workshop_expert') return 'کارشناس کارگاه';
    if (role === 'supervisor') return 'مربی ناظر';
    return 'ثبت نمرات';
  }

  function hydrateGradeCoursePermissionLabels() {
    if (typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.loadApprovedCourses) {
      return Promise.resolve();
    }
    return ClassificationFlowApi.loadApprovedCourses()
      .then(function (courses) {
        var map = {};
        (Array.isArray(courses) ? courses : []).forEach(function (course) {
          var id = String((course && (course.coursePermissionId || course.id)) || '').trim();
          if (!id) return;
          var label = String(
            (course && (course.displayName || course.planTitle)) || '',
          ).trim();
          if (label) map[id] = label;
        });
        if (typeof setGradeCoursePermissionLabels === 'function') {
          setGradeCoursePermissionLabels(map);
        }
        setPermissionLabelsTick(function (n) { return n + 1; });
      })
      .catch(function () { /* optional catalog */ });
  }

  function loadClasses() {
    if (!window.ClassGradesApi) return;
    setState(function (p) { return Object.assign({}, p, { loading: true, error: '' }); });
    window.ClassGradesApi.listClasses('all')
      .then(function (payload) {
        var classes = payload && payload.classes ? payload.classes : (Array.isArray(payload) ? payload : []);
        setState(function (p) {
          return Object.assign({}, p, {
            loading: false,
            allClasses: classes,
            actorRole: payload && payload.actorRole ? payload.actorRole : p.actorRole,
            error: '',
          });
        });
        if (typeof fetchSidaMajorLabels === 'function') {
          var majorIds = classes
            .map(function (row) { return String((row && row.major) || '').trim(); })
            .filter(function (code) { return /^\d+$/.test(code); });
          if (majorIds.length) {
            fetchSidaMajorLabels(majorIds)
              .then(function () { setMajorLabelsTick(function (n) { return n + 1; }); })
              .catch(function () { /* optional */ });
          }
        }
      })
      .catch(function (err) {
        setState(function (p) { return Object.assign({}, p, { loading: false, error: err.message || 'خطا' }); });
      });
  }

  React.useEffect(function () { loadClasses(); hydrateGradeCoursePermissionLabels(); }, []);

  function scopedClasses() {
    var list = state.allClasses || [];
    var role = state.actorRole || 'supervisor';
    if (state.listScope === 'kartabl') {
      return list.filter(function (row) { return gradeClassIsActorKartabl(row, role); });
    }
    return list;
  }

  function filteredPresented() {
    var role = state.actorRole || 'supervisor';
    var scoped = scopedClasses();
    var filteredRows = scoped.filter(function (row) {
      return gradeClassMatchesAdvancedFilters(row, advancedSearch, advancedFilters);
    });
    return filteredRows.map(function (row) { return gradeClassPresentation(row, role); });
  }

  function resetGradeFilters() {
    setAdvancedSearch('');
    setAdvancedFilters(gradeDefaultAdvancedFilters());
  }

  function gradeStats() {
    var all = state.allClasses || [];
    var role = state.actorRole || 'supervisor';
    return {
      total: all.length,
      kartabl: all.filter(function (row) { return gradeClassIsActorKartabl(row, role); }).length,
    };
  }

  function openClass(classId, presentation) {
    if (!window.ClassGradesApi) return;
    setBusy(true);
    window.ClassGradesApi.loadStudents(classId)
      .then(function (data) {
        setState(function (p) {
          return Object.assign({}, p, {
            selectedClassId: classId,
            selectedClassTitle: (presentation && presentation.title) || p.selectedClassTitle,
            profile: data.profile,
          classSummary: data.classSummary || null,
          students: data.students || [],
            draft: initGradeDraftFromStudents(data.students || []),
            actorRole: data.actorRole || p.actorRole,
            error: '',
          });
        });
      })
      .catch(function (err) {
        setState(function (p) { return Object.assign({}, p, { error: err.message || 'خطا' }); });
      })
      .finally(function () { setBusy(false); });
  }

  function closeClassDetail() {
    setState(function (p) {
      return Object.assign({}, p, {
        selectedClassId: '',
        selectedClassTitle: '',
        profile: null,
        classSummary: null,
        students: [],
      });
    });
  }

  function persistDraft(thenSubmit) {
    if (!state.selectedClassId || !window.ClassGradesApi) return;
    var lines = buildGradeLinesFromDraft(state.students, state.draft);
    setBusy(true);
    var chain = thenSubmit
      ? window.ClassGradesApi.submit(state.selectedClassId, lines)
      : window.ClassGradesApi.saveDraft(state.selectedClassId, lines);
    chain
      .then(function () { return window.ClassGradesApi.loadStudents(state.selectedClassId); })
      .then(function (data) {
        setState(function (p) {
          return Object.assign({}, p, {
            profile: data.profile,
            classSummary: data.classSummary || p.classSummary,
            students: data.students || [],
            draft: initGradeDraftFromStudents(data.students || []),
            error: '',
          });
        });
        loadClasses();
        if (thenSubmit) gradeShowToast('نمرات با موفقیت برای مدیر ارسال شد.', 'success');
        else gradeShowToast('پیش‌نویس ذخیره شد.', 'success');
        gradeDispatchTimelineResync(state.selectedClassId);
      })
      .catch(function (err) { gradeShowToast(err.message || 'خطا', 'error'); })
      .finally(function () { setBusy(false); });
  }

  function isSectionLocked(profile, actorRole) {
    if (!profile || profile.isFinalized) return true;
    if (actorRole === 'supervisor') {
      return profile.supervisorSubmitStatus === 'submitted' && !profile.returnedToSupervisor;
    }
    if (actorRole === 'workshop_expert') {
      return profile.workshopSubmitStatus === 'submitted';
    }
    return false;
  }

  if (state.selectedClassId) {
    var profile = state.profile || {};
    var locked = isSectionLocked(profile, state.actorRole);
    var canEdit = canWriteGrades && !locked;
    var writeBlocked = writeAccess.readOnly || writeAccess.loading;
    var writeBlockedTitle = writeAccess.message || '';
    var detailTitle = state.selectedClassTitle || profile.className || 'ثبت نمرات';
    var roleText = actorLabel(state.actorRole);

    return React.createElement('div', { className: 'space-y-6 fade-in' },
      LegacyModuleReadOnlyBanner({ route: route, user: currentUser }),
      GradePageHeader({
        title: detailTitle,
        subtitle: roleText + ' — ثبت و ارسال نمرات بخش خود',
        actions: React.createElement(Btn, {
          variant: 'secondary',
          icon: 'arrow_back',
          size: 'sm',
          onClick: closeClassDetail,
        }, 'بازگشت به فهرست'),
      }),
      state.error && React.createElement(Alert, { variant: 'error' }, state.error),
      React.createElement(GradeClassDetailPanel, {
        classSummary: state.classSummary,
        profile: profile,
        actorRole: state.actorRole,
        showSupervisorSubmittedAlert: false,
        returnedAlert: profile.returnedToSupervisor && profile.managerComment
          ? React.createElement(Alert, { variant: 'warning', className: 'mb-3' },
              React.createElement('strong', null, 'برگشت از مدیر: '),
              profile.managerComment,
            )
          : null,
        sectionLockedAlert: locked
          ? React.createElement(Alert, { variant: 'info', className: 'mt-3' },
              'نمرات ارسال شده و قفل است. پس از برگشت مدیر می\u200cتوانید ویرایش کنید.',
            )
          : null,
      }),
      React.createElement(Card, { title: React.createElement(GradeTableTitleWithGuide), padding: true },
        busy && React.createElement('div', { className: 'pb-4 flex justify-center' }, React.createElement(Spinner, { size: 'sm' })),
        GradeEntryTable({
          actorRole: state.actorRole,
          profile: profile,
          students: state.students,
          draft: state.draft,
          onDraftChange: function (d) { setState(function (p) { return Object.assign({}, p, { draft: d }); }); },
          canWrite: canEdit,
        }),
        !profile.isFinalized && React.createElement('div', { className: 'flex gap-3 mt-6 justify-end' },
          React.createElement(Btn, {
            variant: 'secondary',
            disabled: busy || writeBlocked || locked,
            title: writeBlockedTitle || (locked ? 'نمرات ارسال‌شده قفل است' : undefined),
            onClick: function () { persistDraft(false); },
          }, 'ذخیره پیش‌نویس'),
          (state.actorRole === 'supervisor' || state.actorRole === 'workshop_expert') &&
            React.createElement(Btn, {
              disabled: busy || writeBlocked || locked,
              title: writeBlockedTitle || (locked ? 'نمرات ارسال‌شده قفل است' : undefined),
              onClick: function () { persistDraft(true); },
            }, 'ثبت و ارسال برای مدیر'),
        ),
      ),
      React.createElement(Card, { title: 'تاریخچه گردش\u200cکار', padding: true },
        renderGradeFlowTimelineEmbed(state.selectedClassId),
      ),
    );
  }

  var stats = gradeStats();
  var tabbedRows = scopedClasses();
  var presented = filteredPresented();
  void majorLabelsTick;
  void permissionLabelsTick;
  var roleText = actorLabel(state.actorRole);
  var advancedFilterFields = gradeAdvancedFilterFields(tabbedRows, advancedFilters);
  var gradeTabConfigs = [
    {
      key: 'kartabl',
      label: 'نیاز به اقدام',
      count: stats.kartabl,
      icon: 'inbox',
      description: state.actorRole === 'workshop_expert'
        ? 'کلاس\u200cهایی که هنوز ارسال نشده یا از مدیر برگشت خورده\u200cاند'
        : 'کلاس\u200cهایی که باید نمره ثبت یا پس از برگشت مدیر اصلاح شوند',
      sectionTitle: 'کارتابل ثبت نمرات',
      statusBadge: 'نیازمند اقدام',
    },
    {
      key: 'all',
      label: 'همه کلاس\u200cها',
      count: stats.total,
      icon: 'groups',
      description: 'تمام کلاس\u200cهای فعال تخصیص\u200cیافته — شامل موارد ارسال\u200cشده و نهایی',
      sectionTitle: 'فهرست کلاس\u200cها',
      statusBadge: 'فهرست کامل',
    },
  ];
  var activeTabMeta = gradeTabConfigs.find(function (item) { return item.key === state.listScope; }) || gradeTabConfigs[0];

  return React.createElement('div', { className: 'space-y-4 fade-in' },
    LegacyModuleReadOnlyBanner({ route: route, user: currentUser }),
    GradeUnifiedListHeader({
      icon: 'edit_note',
      title: 'ثبت نمرات',
      subtitle: roleText + ' — ثبت و ارسال نمرات شایستگی برای کلاس\u200cهای تخصیص\u200cیافته',
      hint: 'پیش\u200cنویس ذخیره کنید یا پس از تکمیل برای بررسی مدیر ارسال نمایید',
      pills: [
        React.createElement('span', {
          key: 'kartabl',
          className: 'inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1',
        },
          React.createElement('span', { className: 'material-symbols-outlined text-[14px] leading-none text-[var(--primary)]' }, 'inbox'),
          gradeFa(stats.kartabl) + ' نیاز به اقدام',
        ),
        React.createElement('span', {
          key: 'all',
          className: 'inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1',
        },
          React.createElement('span', { className: 'material-symbols-outlined text-[14px] leading-none text-[var(--primary)]' }, 'groups'),
          gradeFa(stats.total) + ' کلاس من',
        ),
      ],
    }),
    state.error && React.createElement(Alert, { variant: 'error' }, state.error),
    GradeScopeTabs({
      activeKey: state.listScope,
      onChange: function (key) { setState(function (p) { return Object.assign({}, p, { listScope: key }); }); },
      tabs: gradeTabConfigs,
    }),
    typeof AdvancedFilterPanel === 'function' && React.createElement(AdvancedFilterPanel, {
      title: 'فیلتر پیشرفته نمرات',
      subtitle: 'جست\u200cوجو و پالایش بر اساس مجوز، رشته، پایه، محل اجرا، نوع دوره و وضعیت فرایند',
      searchValue: advancedSearch,
      onSearchChange: setAdvancedSearch,
      filters: advancedFilterFields,
      onFilterChange: function (key, value) {
        setAdvancedFilters(function (prev) {
          var next = Object.assign({}, prev);
          next[key] = value;
          return next;
        });
      },
      onReset: resetGradeFilters,
      totalCount: tabbedRows.length,
      filteredCount: presented.length,
      defaultOpen: false,
    }),
    GradeListSection({
      title: activeTabMeta.sectionTitle,
      subtitle: activeTabMeta.description + ' | ' + gradeFa(presented.length) + ' مورد',
      statusBadge: activeTabMeta.statusBadge,
      children: React.createElement('div', { className: 'space-y-4' },
        GradeDisplayModeBar({
          displayMode: state.displayMode,
          visibleCount: presented.length,
          onChange: function (mode) { setState(function (p) { return Object.assign({}, p, { displayMode: mode }); }); },
        }),
        renderGradeClassListContent({
          items: presented,
          displayMode: state.displayMode,
          loading: state.loading,
          emptyTitle: state.listScope === 'kartabl' ? 'موردی در کارتابل نیست' : 'کلاسی یافت نشد',
          emptyDescription: state.listScope === 'kartabl'
            ? 'کلاس\u200cهایی که باید نمره ثبت یا اصلاح شوند اینجا نمایش داده می\u200cشوند.'
            : 'باید در کلاس\u200cبندی به\u200cعنوان ' + roleText + ' تخصیص داده شده باشید.',
          actionLabel: 'ثبت نمره',
          onOpen: function (classId, row) { openClass(classId, row); },
        }),
      ),
    }),
  );
}
