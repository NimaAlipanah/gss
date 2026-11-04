// ===================== SURVEY RESULTS PAGE =====================
// گزارش آماری + گزارش اسمی نتایج نظرسنجی کیفیت دوره
// Redesign Presentation: فقط نقش مدیر واحد (ROLES.MANAGER) — سایر نقش‌ها UI قبلی

function surveyScoreTone(avg) {
  var n = Number(avg) || 0;
  if (n >= 3) return { bar: 'green', chip: 'bg-emerald-50 text-emerald-800 ring-emerald-200', status: 'مطلوب' };
  if (n >= 2) return { bar: 'amber', chip: 'bg-amber-50 text-amber-900 ring-amber-200', status: 'نیازمند توجه' };
  if (n > 0) return { bar: 'red', chip: 'bg-rose-50 text-rose-800 ring-rose-200', status: 'بحرانی' };
  return { bar: 'blue', chip: 'bg-slate-50 text-slate-700 ring-slate-200', status: 'بدون داده' };
}

function surveyOptionTone(value) {
  var v = String(value || '');
  if (v === 'excellent' || v === '3_per_week') return 'bg-emerald-500';
  if (v === 'good' || v === '2_per_week') return 'bg-sky-500';
  if (v === 'average' || v === '1_per_week') return 'bg-amber-500';
  if (v === 'poor' || v === 'not_done') return 'bg-rose-500';
  return 'bg-[var(--primary)]';
}

var SURVEY_CENTER_ACTIVITY_OPTIONS = [
  'بهداشت',
  'صنعت',
  'فناوری اطلاعات',
  'مالی',
  'مهندسی',
  'هنر',
  'کشاورزی',
];

function surveyGenderBucket(raw) {
  var g = String(raw || '')
    .trim()
    .toLowerCase();
  if (!g) return '';
  if (g === 'female' || g === 'f' || g === '2' || g.indexOf('دختر') >= 0) return 'female';
  if (g === 'male' || g === 'm' || g === '1' || g.indexOf('پسر') >= 0) return 'male';
  return '';
}

function surveyLocationScopeBucket(raw) {
  var s = String(raw || '')
    .trim()
    .toLowerCase();
  if (!s) return '';
  if (s.indexOf('inside') >= 0 || s.indexOf('داخل') >= 0) return 'inside';
  if (s.indexOf('outside') >= 0 || s.indexOf('خارج') >= 0) return 'outside';
  return '';
}

function surveyOrgTypeBucket(raw) {
  var t = String(raw || '')
    .trim()
    .toLowerCase();
  if (!t) return '';
  if (t === 'private' || t.indexOf('خصوص') >= 0) return 'private';
  if (t === 'governmental' || t === 'public' || t.indexOf('دولت') >= 0) return 'governmental';
  return t;
}

function labelForAnswer(item, questionKey, value, catalog) {
  var v = String(value || '').trim();
  if (!v) return '—';
  var pools = [];
  if (Array.isArray(item && item.responses)) pools.push(item.responses);
  if (Array.isArray(catalog)) pools.push(catalog);
  for (var p = 0; p < pools.length; p++) {
    for (var i = 0; i < pools[p].length; i++) {
      var q = pools[p][i];
      if (!q || String(q.key) !== String(questionKey)) continue;
      var options = Array.isArray(q.options) ? q.options : [];
      for (var j = 0; j < options.length; j++) {
        if (String(options[j].value) === v) return options[j].label || v;
      }
    }
  }
  return v;
}

function exportSurveyExcelFile(payload) {
  var api =
    typeof window !== 'undefined' &&
    window.__INTERNSHIP__ &&
    window.__INTERNSHIP__.downloadSurveyResultsExcel;
  if (!api) {
    if (typeof Actions !== 'undefined' && Actions.showToast) {
      Actions.showToast('خروجی اکسل آماده نیست. صفحه را یک‌بار تازه‌سازی کنید.', 'error');
    }
    return;
  }
  Promise.resolve(api(payload)).catch(function (err) {
    if (typeof Actions !== 'undefined' && Actions.showToast) {
      Actions.showToast((err && err.message) || 'خروجی اکسل انجام نشد', 'error');
    }
  });
}

/** UI ریدیزاین نتایج نظرسنجی: مدیر مدرسه + کارشناس منطقه/استان/ستاد (ناظر روی UI قبلی می‌ماند). */
function isSurveyResultsStaffRedesign(user) {
  if (!user || typeof ROLES === 'undefined') return false;
  if (user.__isAppManager) return true;
  return (
    user.role === ROLES.MANAGER ||
    user.role === ROLES.REGION_EXPERT ||
    user.role === ROLES.PROVINCE_EXPERT ||
    user.role === ROLES.HQ
  );
}

/** @deprecated نام قدیمی — از isSurveyResultsStaffRedesign استفاده کنید */
function isManagerUnitSurveyResultsRedesign(user) {
  return isSurveyResultsStaffRedesign(user);
}

function SurveyResultsPage() {
  var display =
    typeof Formatters !== 'undefined' && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === '' ? '—' : String(v);
        };
  var formatDate =
    typeof Formatters !== 'undefined' && Formatters.date
      ? function (v) {
          return Formatters.date(v) || '—';
        }
      : function (v) {
          if (!v) return '—';
          try {
            return new Date(v).toLocaleDateString('fa-IR');
          } catch (e) {
            return String(v);
          }
        };

  var currentUser = useStore(function (s) {
    return s.currentUser;
  });

  var geoAccess =
    typeof resolveGeoFilterAccess === 'function'
      ? resolveGeoFilterAccess(currentUser)
      : { showProvince: false, showRegion: false, showSchool: false };

  var [loading, setLoading] = React.useState(true);
  var [error, setError] = React.useState('');
  var [reportMode, setReportMode] = React.useState('statistical');
  var [selectedId, setSelectedId] = React.useState('');
  var [search, setSearch] = React.useState('');
  // فیلترهای کلاسیک (ناظر / کارشناس کارگاه — UI قبلی)
  var [classFilter, setClassFilter] = React.useState('');
  var [locationFilter, setLocationFilter] = React.useState('');
  var [coursePermissionFilter, setCoursePermissionFilter] = React.useState('');
  // فیلترهای مرکز/جغرافیا (ریدیزاین مدیر واحد)
  var [genderFilter, setGenderFilter] = React.useState('');
  var [locationScopeFilter, setLocationScopeFilter] = React.useState('');
  var [orgTypeFilter, setOrgTypeFilter] = React.useState('');
  var [activityFieldFilter, setActivityFieldFilter] = React.useState('');
  var [provinceFilter, setProvinceFilter] = React.useState('');
  var [regionFilter, setRegionFilter] = React.useState('');
  var [schoolFilter, setSchoolFilter] = React.useState('');
  var [regionQuery, setRegionQuery] = React.useState('');
  var [schoolQuery, setSchoolQuery] = React.useState('');
  var [selectedQuestionKey, setSelectedQuestionKey] = React.useState('');
  var [breakdownTab, setBreakdownTab] = React.useState('class');
  var [filtersMenuOpen, setFiltersMenuOpen] = React.useState(false);
  var filtersMenuRef = React.useRef(null);
  var [listPage, setListPage] = React.useState(1);
  var [listPageSize, setListPageSize] = React.useState(10);
  var [classBreakdownPage, setClassBreakdownPage] = React.useState(1);
  var [locationBreakdownPage, setLocationBreakdownPage] = React.useState(1);
  var [breakdownPageSize, setBreakdownPageSize] = React.useState(10);
  var [payload, setPayload] = React.useState({
    items: [],
    respondentCount: 0,
    overallAvg: 0,
    strongCount: 0,
    weakCount: 0,
    averages: [],
    distributions: [],
    byClass: [],
    byLocation: [],
    catalog: [],
    filterOptions: { classes: [], locations: [], coursePermissions: [] },
  });

  var load = React.useCallback(function () {
    setLoading(true);
    setError('');
    return Actions.loadCourseSurveyResults({})
      .then(function (data) {
        setPayload({
          items: (data && data.items) || [],
          respondentCount: (data && data.respondentCount) || 0,
          overallAvg: (data && data.overallAvg) || 0,
          strongCount: (data && data.strongCount) || 0,
          weakCount: (data && data.weakCount) || 0,
          averages: (data && data.averages) || [],
          distributions: (data && data.distributions) || [],
          byClass: (data && data.byClass) || [],
          byLocation: (data && data.byLocation) || [],
          catalog: (data && data.catalog) || [],
          filterOptions: (data && data.filterOptions) || {
            classes: [],
            locations: [],
            coursePermissions: [],
          },
        });
        setLoading(false);
      })
      .catch(function (err) {
        setError((err && err.message) || 'خطا در بارگذاری نتایج');
        setPayload({
          items: [],
          respondentCount: 0,
          overallAvg: 0,
          strongCount: 0,
          weakCount: 0,
          averages: [],
          distributions: [],
          byClass: [],
          byLocation: [],
          catalog: [],
          filterOptions: { classes: [], locations: [], coursePermissions: [] },
        });
        setLoading(false);
      });
  }, []);

  React.useEffect(function () {
    load();
  }, [load]);

  var filterOptions = React.useMemo(
    function () {
      var classes = new Map();
      var locations = new Map();
      var permissions = new Map();
      (payload.items || []).forEach(function (item) {
        if (item.operationalClassId) {
          classes.set(item.operationalClassId, item.className || 'کلاس بدون نام');
        }
        if (item.locationRegistrationId) {
          locations.set(item.locationRegistrationId, item.locationOrgName || 'محل بدون نام');
        }
        if (item.coursePermissionId) {
          permissions.set(
            item.coursePermissionId,
            item.coursePermissionTitle || item.coursePermissionId,
          );
        }
      });
      var fromApi = payload.filterOptions || {};
      (fromApi.classes || []).forEach(function (o) {
        if (o && o.value) classes.set(o.value, o.label || o.value);
      });
      (fromApi.locations || []).forEach(function (o) {
        if (o && o.value) locations.set(o.value, o.label || o.value);
      });
      (fromApi.coursePermissions || []).forEach(function (o) {
        if (o && o.value) permissions.set(o.value, o.label || o.value);
      });
      return {
        classes: Array.from(classes.entries()).map(function (pair) {
          return { value: pair[0], label: pair[1] };
        }),
        locations: Array.from(locations.entries()).map(function (pair) {
          return { value: pair[0], label: pair[1] };
        }),
        coursePermissions: Array.from(permissions.entries()).map(function (pair) {
          return { value: pair[0], label: pair[1] };
        }),
      };
    },
    [payload],
  );

  React.useEffect(
    function () {
      if (!geoAccess.showProvince && provinceFilter) setProvinceFilter('');
      if (!geoAccess.showRegion && regionFilter) {
        setRegionFilter('');
        setRegionQuery('');
      }
      if (!geoAccess.showSchool && schoolFilter) {
        setSchoolFilter('');
        setSchoolQuery('');
      }
    },
    [geoAccess.showProvince, geoAccess.showRegion, geoAccess.showSchool],
  );

  React.useEffect(
    function () {
      if (!filtersMenuOpen) return undefined;
      function handleClickOutside(event) {
        var root = filtersMenuRef.current;
        if (root && event.target && !root.contains(event.target)) {
          setFiltersMenuOpen(false);
        }
      }
      function handleEscape(event) {
        if (event.key === 'Escape') setFiltersMenuOpen(false);
      }
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
      return function () {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('keydown', handleEscape);
      };
    },
    [filtersMenuOpen],
  );

  var geoFilterOptions = React.useMemo(
    function () {
      var provinces = {};
      var regions = {};
      var schools = {};
      var provinceSelected =
        geoAccess.showProvince && String(provinceFilter || '').trim()
          ? String(provinceFilter).trim()
          : '';
      var regionSelected =
        geoAccess.showRegion && String(regionFilter || '').trim()
          ? String(regionFilter).trim()
          : '';
      (payload.items || []).forEach(function (item) {
        var p = String(item.province || '').trim();
        var r = String(item.region || '').trim();
        var schoolKey = String(item.schoolOrgPath || item.school || '').trim();
        var schoolLabel = String(item.school || item.schoolOrgPath || '').trim();
        if (geoAccess.showProvince && p) provinces[p] = p;
        if (geoAccess.showRegion && r) {
          if (geoAccess.showProvince) {
            if (provinceSelected && p === provinceSelected) regions[r] = r;
          } else {
            regions[r] = r;
          }
        }
        if (!geoAccess.showSchool || !schoolKey) return;
        if (geoAccess.showProvince) {
          if (!provinceSelected) return;
          if (p !== provinceSelected) return;
        }
        if (geoAccess.showRegion) {
          if (!regionSelected) return;
          if (r !== regionSelected) return;
        }
        schools[schoolKey] = schoolLabel || schoolKey;
      });
      function toOpts(map) {
        return Object.keys(map)
          .sort(function (a, b) {
            return String(map[a]).localeCompare(String(map[b]), 'fa', {
              numeric: true,
              sensitivity: 'base',
            });
          })
          .map(function (k) {
            return { value: k, label: map[k] };
          });
      }
      return {
        provinces: toOpts(provinces),
        regions: toOpts(regions),
        schools: toOpts(schools),
      };
    },
    [
      payload.items,
      provinceFilter,
      regionFilter,
      geoAccess.showProvince,
      geoAccess.showRegion,
      geoAccess.showSchool,
    ],
  );

  var visibleRegionOptions = React.useMemo(
    function () {
      var q = String(regionQuery || '')
        .trim()
        .toLowerCase();
      if (!q) return geoFilterOptions.regions;
      return geoFilterOptions.regions.filter(function (o) {
        return String(o.label || '')
          .toLowerCase()
          .indexOf(q) >= 0;
      });
    },
    [geoFilterOptions.regions, regionQuery],
  );

  var visibleSchoolOptions = React.useMemo(
    function () {
      var q = String(schoolQuery || '')
        .trim()
        .toLowerCase();
      if (!q) return geoFilterOptions.schools;
      return geoFilterOptions.schools.filter(function (o) {
        return String(o.label || '')
          .toLowerCase()
          .indexOf(q) >= 0;
      });
    },
    [geoFilterOptions.schools, schoolQuery],
  );

  function setProvinceFilterCascaded(next) {
    var v = next || '';
    setProvinceFilter(v);
    setRegionFilter('');
    setSchoolFilter('');
    setClassFilter('');
    setRegionQuery('');
    setSchoolQuery('');
  }

  function setRegionFilterCascaded(next) {
    var v = next || '';
    setRegionFilter(v);
    setSchoolFilter('');
    setClassFilter('');
    setSchoolQuery('');
  }

  function setSchoolFilterCascaded(next) {
    setSchoolFilter(next || '');
    setClassFilter('');
  }

  var activityFieldOptions = React.useMemo(
    function () {
      var seen = {};
      var out = [];
      SURVEY_CENTER_ACTIVITY_OPTIONS.forEach(function (f) {
        var v = String(f || '').trim();
        if (!v || seen[v]) return;
        seen[v] = true;
        out.push(v);
      });
      (payload.items || []).forEach(function (item) {
        var v = String((item && item.activityField) || '').trim();
        if (!v || seen[v]) return;
        seen[v] = true;
        out.push(v);
      });
      return out.sort(function (a, b) {
        return String(a).localeCompare(String(b), 'fa', { numeric: true, sensitivity: 'base' });
      });
    },
    [payload.items],
  );

  var filteredItems = React.useMemo(
    function () {
      var q = String(search || '').trim();
      return (payload.items || []).filter(function (item) {
        if (classFilter && String(item.operationalClassId) !== String(classFilter)) return false;
        if (locationFilter && String(item.locationRegistrationId) !== String(locationFilter))
          return false;
        if (
          coursePermissionFilter &&
          String(item.coursePermissionId) !== String(coursePermissionFilter)
        )
          return false;
        if (genderFilter && surveyGenderBucket(item.gender) !== genderFilter) return false;
        if (locationScopeFilter && surveyLocationScopeBucket(item.locationScope) !== locationScopeFilter)
          return false;
        if (orgTypeFilter && surveyOrgTypeBucket(item.orgType) !== orgTypeFilter) return false;
        if (
          activityFieldFilter &&
          String(item.activityField || '').trim() !== String(activityFieldFilter).trim()
        )
          return false;
        if (geoAccess.showProvince && provinceFilter && String(item.province || '') !== String(provinceFilter))
          return false;
        if (geoAccess.showRegion && regionFilter && String(item.region || '') !== String(regionFilter))
          return false;
        if (geoAccess.showSchool && schoolFilter) {
          var schoolKey = String(item.schoolOrgPath || item.school || '');
          if (schoolKey !== String(schoolFilter)) return false;
        }
        if (!q) return true;
        return (
          String(item.studentName || '').indexOf(q) >= 0 ||
          String(item.className || '').indexOf(q) >= 0 ||
          String(item.locationOrgName || '').indexOf(q) >= 0 ||
          String(item.coursePermissionTitle || '').indexOf(q) >= 0 ||
          String(item.coursePermissionId || '').indexOf(q) >= 0 ||
          String(item.activityField || '').indexOf(q) >= 0 ||
          String(item.province || '').indexOf(q) >= 0 ||
          String(item.region || '').indexOf(q) >= 0 ||
          String(item.school || '').indexOf(q) >= 0
        );
      });
    },
    [
      payload.items,
      search,
      classFilter,
      locationFilter,
      coursePermissionFilter,
      genderFilter,
      locationScopeFilter,
      orgTypeFilter,
      activityFieldFilter,
      provinceFilter,
      regionFilter,
      schoolFilter,
      geoAccess.showProvince,
      geoAccess.showRegion,
      geoAccess.showSchool,
    ],
  );

  var hasClientFilter = Boolean(
    search ||
      classFilter ||
      locationFilter ||
      coursePermissionFilter ||
      genderFilter ||
      locationScopeFilter ||
      orgTypeFilter ||
      activityFieldFilter ||
      (geoAccess.showProvince && provinceFilter) ||
      (geoAccess.showRegion && regionFilter) ||
      (geoAccess.showSchool && schoolFilter),
  );

  // فیلتر/جستجو فقط فهرست اسمی را محدود می‌کند؛ آمار همیشه روی کل پاسخ‌هاست.
  var analytics = React.useMemo(
    function () {
      return {
        respondentCount: payload.respondentCount,
        overallAvg: payload.overallAvg,
        strongCount: payload.strongCount,
        weakCount: payload.weakCount,
        averages: payload.averages || [],
        distributions: payload.distributions || [],
        byClass: payload.byClass || [],
        byLocation: payload.byLocation || [],
      };
    },
    [payload],
  );

  React.useEffect(
    function () {
      setListPage(1);
    },
    [
      search,
      classFilter,
      locationFilter,
      coursePermissionFilter,
      genderFilter,
      locationScopeFilter,
      orgTypeFilter,
      activityFieldFilter,
      provinceFilter,
      regionFilter,
      schoolFilter,
      listPageSize,
      reportMode,
    ],
  );

  React.useEffect(
    function () {
      setClassBreakdownPage(1);
    },
    [breakdownPageSize, reportMode],
  );

  React.useEffect(
    function () {
      setLocationBreakdownPage(1);
    },
    [breakdownPageSize, reportMode],
  );

  var listTotalPages = Math.max(1, Math.ceil(filteredItems.length / listPageSize) || 1);
  var listSafePage = Math.min(Math.max(1, listPage), listTotalPages);
  var listPageStart = (listSafePage - 1) * listPageSize;
  var pagedItems = filteredItems.slice(listPageStart, listPageStart + listPageSize);

  var classGroups = analytics.byClass || [];
  var classTotalPages = Math.max(1, Math.ceil(classGroups.length / breakdownPageSize) || 1);
  var classSafePage = Math.min(Math.max(1, classBreakdownPage), classTotalPages);
  var classPageStart = (classSafePage - 1) * breakdownPageSize;
  var pagedClassGroups = classGroups.slice(classPageStart, classPageStart + breakdownPageSize);

  var locationGroups = analytics.byLocation || [];
  var locationTotalPages = Math.max(1, Math.ceil(locationGroups.length / breakdownPageSize) || 1);
  var locationSafePage = Math.min(Math.max(1, locationBreakdownPage), locationTotalPages);
  var locationPageStart = (locationSafePage - 1) * breakdownPageSize;
  var pagedLocationGroups = locationGroups.slice(
    locationPageStart,
    locationPageStart + breakdownPageSize,
  );

  var selectedItem =
    pagedItems.find(function (item) {
      return String(item.id) === String(selectedId);
    }) ||
    filteredItems.find(function (item) {
      return String(item.id) === String(selectedId);
    });

  React.useEffect(
    function () {
      if (selectedId && !selectedItem) setSelectedId('');
    },
    [selectedId, selectedItem],
  );

  // Master–Detail: اولین سؤال (ترتیب فعلی) یا حفظ انتخاب معتبر پس از فیلتر
  React.useEffect(
    function () {
      var avgs = analytics.averages || [];
      if (!avgs.length) {
        setSelectedQuestionKey('');
        return;
      }
      setSelectedQuestionKey(function (prev) {
        var stillValid = avgs.some(function (a) {
          return String(a.key) === String(prev);
        });
        return stillValid ? prev : avgs[0].key;
      });
    },
    [analytics.averages],
  );

  var clearFilters = function () {
    setSearch('');
    setClassFilter('');
    setLocationFilter('');
    setCoursePermissionFilter('');
    setGenderFilter('');
    setLocationScopeFilter('');
    setOrgTypeFilter('');
    setActivityFieldFilter('');
    setProvinceFilter('');
    setRegionFilter('');
    setSchoolFilter('');
    setRegionQuery('');
    setSchoolQuery('');
  };

  var exportSurveyExcel = function () {
    var catalog =
      payload.catalog && payload.catalog.length
        ? payload.catalog
        : typeof SURVEY_QUESTIONS !== 'undefined'
          ? SURVEY_QUESTIONS
          : [];
    var labelOf = function (id, idKeys, labelKey) {
      if (!id) return '';
      var found = (payload.items || []).find(function (item) {
        return idKeys.some(function (key) {
          return String((item && item[key]) || '') === String(id);
        });
      });
      return found ? String(found[labelKey] || '') : '';
    };
    exportSurveyExcelFile({
      items: payload.items || [],
      catalog: catalog,
      initialFilters: {
        province: provinceFilter || '',
        region: regionFilter || '',
        school: labelOf(schoolFilter, ['schoolOrgPath', 'school'], 'school'),
        className: labelOf(classFilter, ['operationalClassId'], 'className'),
        location: labelOf(locationFilter, ['locationRegistrationId'], 'locationOrgName'),
        permit: labelOf(coursePermissionFilter, ['coursePermissionId'], 'coursePermissionTitle'),
        gender: genderFilter === 'female' ? 'دختر' : genderFilter === 'male' ? 'پسر' : '',
        scope:
          locationScopeFilter === 'inside'
            ? 'داخل هنرستان'
            : locationScopeFilter === 'outside'
              ? 'خارج هنرستان'
              : '',
        orgType: orgTypeFilter === 'private' ? 'خصوصی' : orgTypeFilter === 'governmental' ? 'دولتی' : '',
        activity: activityFieldFilter || '',
        search: String(search || '').trim(),
      },
    });
  };

  var modeTab = function (key, label, icon, compact) {
    var active = reportMode === key;
    return (
      <button
        key={key}
        type="button"
        onClick={function () {
          setReportMode(key);
          if (key !== 'nominal') setSelectedId('');
        }}
        className={
          (compact
            ? 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors '
            : 'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ') +
          (active
            ? 'border-[var(--role-200)] bg-[var(--role-50)] text-[var(--role-800)] shadow-sm'
            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')
        }
      >
        <span className="material-symbols-outlined text-base leading-none">{icon}</span>
        {label}
      </button>
    );
  };

  var selectedQuestionAvg = (analytics.averages || []).find(function (a) {
    return String(a.key) === String(selectedQuestionKey);
  });
  var selectedQuestionDist = (analytics.distributions || []).find(function (d) {
    return String(d.key) === String(selectedQuestionKey);
  });
  var selectedQuestionTone = selectedQuestionDist
    ? surveyScoreTone(
        selectedQuestionAvg ? selectedQuestionAvg.avg : selectedQuestionDist.avg,
      )
    : null;

  var genderFilterLabel =
    genderFilter === 'female' ? 'دخترانه' : genderFilter === 'male' ? 'پسرانه' : genderFilter;
  var locationScopeFilterLabel =
    locationScopeFilter === 'inside'
      ? 'داخل'
      : locationScopeFilter === 'outside'
        ? 'خارج'
        : locationScopeFilter;
  var orgTypeFilterLabel =
    orgTypeFilter === 'private'
      ? 'خصوصی'
      : orgTypeFilter === 'governmental'
        ? 'دولتی'
        : orgTypeFilter;
  var activityFieldFilterLabel = activityFieldFilter;
  var provinceFilterLabel = provinceFilter;
  var regionFilterLabel = regionFilter;
  var schoolFilterLabel = (geoFilterOptions.schools || []).reduce(function (acc, o) {
    return String(o.value) === String(schoolFilter) ? o.label : acc;
  }, schoolFilter);

  var regionReady = geoAccess.showRegion && (!geoAccess.showProvince || !!provinceFilter);
  var schoolReady =
    geoAccess.showSchool &&
    (!geoAccess.showProvince || !!provinceFilter) &&
    (!geoAccess.showRegion || !!regionFilter);
  var classReady = schoolReady && (!geoAccess.showSchool || !!schoolFilter);
  var usesTerritoryHierarchy =
    !!(geoAccess.showProvince || geoAccess.showRegion || geoAccess.showSchool);

  var regionSelectOptions = !geoAccess.showRegion
    ? [{ value: '', label: '—' }]
    : regionReady
      ? [
          {
            value: '',
            label: geoAccess.showProvince ? 'همه منطقه‌های این استان' : 'همه منطقه‌ها',
          },
        ].concat(visibleRegionOptions)
      : [{ value: '', label: 'ابتدا استان را انتخاب کنید' }];
  var schoolSelectOptions = !geoAccess.showSchool
    ? [{ value: '', label: '—' }]
    : schoolReady
      ? [
          {
            value: '',
            label: 'همه مدارس این سطح',
          },
        ].concat(visibleSchoolOptions)
      : [
          {
            value: '',
            label: !regionReady && geoAccess.showProvince
              ? 'ابتدا استان را انتخاب کنید'
              : geoAccess.showRegion
                ? 'ابتدا منطقه را انتخاب کنید'
                : 'همه مدارس',
          },
        ];

  var classSelectOptions = React.useMemo(
    function () {
      if (!usesTerritoryHierarchy || !classReady) return [];
      var map = {};
      (payload.items || []).forEach(function (item) {
        if (!item || !item.operationalClassId) return;
        if (geoAccess.showProvince && provinceFilter && String(item.province || '') !== String(provinceFilter))
          return;
        if (geoAccess.showRegion && regionFilter && String(item.region || '') !== String(regionFilter))
          return;
        if (geoAccess.showSchool && schoolFilter) {
          var schoolKey = String(item.schoolOrgPath || item.school || '');
          if (schoolKey !== String(schoolFilter)) return;
        }
        map[item.operationalClassId] = item.className || 'کلاس بدون نام';
      });
      return Object.keys(map)
        .sort(function (a, b) {
          return String(map[a]).localeCompare(String(map[b]), 'fa', {
            numeric: true,
            sensitivity: 'base',
          });
        })
        .map(function (k) {
          return { value: k, label: map[k] };
        });
    },
    [
      payload.items,
      usesTerritoryHierarchy,
      classReady,
      provinceFilter,
      regionFilter,
      schoolFilter,
      geoAccess.showProvince,
      geoAccess.showRegion,
      geoAccess.showSchool,
    ],
  );

  var renderBreakdownGroupList = function (groups, emptyText, onPick, pagerProps) {
    if (!groups.length) {
      return <p className="text-sm text-slate-500 px-1 py-2">{emptyText}</p>;
    }
    return (
      <div>
        <div className="divide-y divide-slate-100">
          {groups.map(function (group) {
            var tone = surveyScoreTone(group.overallAvg);
            return (
              <button
                key={group.id}
                type="button"
                onClick={function () {
                  onPick(group.id);
                }}
                className="flex w-full items-center gap-3 px-2 py-2.5 text-right transition hover:bg-slate-50"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{group.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {display(group.respondentCount)} پاسخ
                  </p>
                </div>
                <div className="w-28 shrink-0">
                  {softProgressBar(Math.round((Number(group.overallAvg) / 4) * 100), tone.bar)}
                </div>
                <span
                  className={
                    'inline-flex shrink-0 flex-col items-end rounded-md px-2 py-1 text-[11px] font-semibold ' +
                    String(tone.chip || '').replace(/ring-\S+/g, '').replace(/\s+/g, ' ').trim()
                  }
                >
                  <span>{display(group.overallAvg)}</span>
                  <span className="font-medium opacity-80">{tone.status}</span>
                </span>
              </button>
            );
          })}
        </div>
        {pagerProps && typeof ClassificationTablePager === 'function'
          ? React.createElement(ClassificationTablePager, pagerProps)
          : null}
      </div>
    );
  };

  var renderNominalListTable = function () {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-2.5">
          <h2 className="text-sm font-bold text-slate-900">فهرست اسمی پاسخ‌دهندگان</h2>
          <p className="text-[11px] text-slate-500">
            فیلتر و جستجو فقط همین فهرست را محدود می‌کند؛ آمار بالای صفحه از کل پاسخ‌هاست.
            {filteredItems.length
              ? ' (' +
                display(filteredItems.length) +
                ' مورد پس از فیلتر از ' +
                display((payload.items || []).length) +
                ')'
              : ''}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-right font-semibold text-[11px]">ردیف</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[11px]">هنرجو</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[11px]">کلاس</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[11px]">محل</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[11px]">تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {pagedItems.map(function (item, idx) {
                var active = String(item.id) === String(selectedId);
                var rowNo = listPageStart + idx + 1;
                return (
                  <tr
                    key={item.id}
                    onClick={function () {
                      setSelectedId(item.id);
                    }}
                    className={
                      'cursor-pointer border-t border-slate-100 transition ' +
                      (active ? 'bg-[var(--role-50)]' : 'bg-white hover:bg-slate-50')
                    }
                  >
                    <td className="px-4 py-2.5 tabular-nums text-slate-500">{display(rowNo)}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800">
                      {display(item.studentName)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{display(item.className)}</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {display(item.locationOrgName)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {formatDate(item.submittedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!filteredItems.length ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">
              موردی با این فیلتر پیدا نشد.
            </div>
          ) : null}
        </div>
        {filteredItems.length && typeof ClassificationTablePager === 'function'
          ? React.createElement(ClassificationTablePager, {
              total: filteredItems.length,
              page: listSafePage,
              pageSize: listPageSize,
              pageSizes: [10, 20, 30, 50, 100],
              onPageChange: setListPage,
              onPageSizeChange: function (size) {
                setListPageSize(size);
                setListPage(1);
              },
            })
          : null}
      </div>
    );
  };

  var softProgressBar = function (pct, barTone) {
    var fill =
      barTone === 'green'
        ? 'bg-emerald-500'
        : barTone === 'amber'
          ? 'bg-amber-500'
          : barTone === 'red'
            ? 'bg-rose-500'
            : 'bg-sky-500';
    return (
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={'h-full rounded-full transition-all ' + fill}
          style={{ width: Math.max(0, Math.min(100, Number(pct) || 0)) + '%' }}
        />
      </div>
    );
  };

  var activeSelectFilterCount =
    (genderFilter ? 1 : 0) +
    (locationScopeFilter ? 1 : 0) +
    (orgTypeFilter ? 1 : 0) +
    (activityFieldFilter ? 1 : 0) +
    (geoAccess.showProvince && provinceFilter ? 1 : 0) +
    (geoAccess.showRegion && regionFilter ? 1 : 0) +
    (geoAccess.showSchool && schoolFilter ? 1 : 0) +
    (usesTerritoryHierarchy && classFilter ? 1 : 0);

  if (loading) {
    return (
      <div className="fade-in flex min-h-[40vh] items-center justify-center text-slate-500 text-sm">
        در حال بارگذاری نتایج نظرسنجی…
      </div>
    );
  }

  var readOnlyBanner =
    typeof LegacyModuleReadOnlyBanner === 'function'
      ? React.createElement(LegacyModuleReadOnlyBanner, { route: 'survey-results', user: currentUser })
      : null;

  var managerGeoFilters = [
    {
      key: 'gender',
      label: 'جنسیت',
      type: 'select',
      value: genderFilter,
      options: [
        { value: '', label: 'همه' },
        { value: 'female', label: 'دخترانه' },
        { value: 'male', label: 'پسرانه' },
      ],
    },
    {
      key: 'locationScope',
      label: 'موقعیت مرکز',
      type: 'select',
      value: locationScopeFilter,
      options: [
        { value: '', label: 'همه' },
        { value: 'inside', label: 'داخل' },
        { value: 'outside', label: 'خارج' },
      ],
    },
    {
      key: 'orgType',
      label: 'نوع مرکز',
      type: 'select',
      value: orgTypeFilter,
      options: [
        { value: '', label: 'همه' },
        { value: 'private', label: 'خصوصی' },
        { value: 'governmental', label: 'دولتی' },
      ],
    },
    {
      key: 'activityField',
      label: 'حوزه فعالیت',
      type: 'select',
      value: activityFieldFilter,
      options: [{ value: '', label: 'همه حوزه‌ها' }].concat(
        activityFieldOptions.map(function (f) {
          return { value: f, label: f };
        }),
      ),
    },
  ];
  if (geoAccess.showProvince) {
    managerGeoFilters.push({
      key: 'province',
      label: 'استان',
      type: 'select',
      value: provinceFilter,
      options: [{ value: '', label: 'همه استان‌ها' }].concat(geoFilterOptions.provinces),
    });
  }
  if (geoAccess.showRegion) {
    managerGeoFilters.push({
      key: 'region',
      label: 'منطقه',
      type: 'select',
      value: regionFilter,
      options: regionSelectOptions,
      disabled: geoAccess.showProvince && !provinceFilter,
    });
  }
  if (geoAccess.showSchool) {
    managerGeoFilters.push({
      key: 'school',
      label: 'مدرسه',
      type: 'select',
      value: schoolFilter,
      options: schoolSelectOptions,
      disabled: geoAccess.showProvince && !provinceFilter,
    });
  }

  var managerGeoSubtitleParts = ['جنسیت', 'موقعیت', 'نوع مرکز', 'حوزه فعالیت'];
  if (geoAccess.showProvince) managerGeoSubtitleParts.push('استان');
  if (geoAccess.showRegion) managerGeoSubtitleParts.push('منطقه');
  if (geoAccess.showSchool) managerGeoSubtitleParts.push('مدرسه');

  var managerGeoFilterPanel = (
    <AdvancedFilterPanel
      title="فیلتر فهرست اسمی"
      subtitle={
        'فقط فهرست پاسخ‌دهندگان را محدود می‌کند؛ آمار از کل پاسخ‌هاست. پالایش: ' +
        managerGeoSubtitleParts.join('، ')
      }
      searchValue={search}
      onSearchChange={setSearch}
      defaultOpen={false}
      totalCount={payload.items.length}
      filteredCount={filteredItems.length}
      onReset={clearFilters}
      filters={managerGeoFilters}
      onFilterChange={function (key, value) {
        if (key === 'gender') setGenderFilter(value || '');
        else if (key === 'locationScope') setLocationScopeFilter(value || '');
        else if (key === 'orgType') setOrgTypeFilter(value || '');
        else if (key === 'activityField') setActivityFieldFilter(value || '');
        else if (key === 'province') setProvinceFilterCascaded(value || '');
        else if (key === 'region') setRegionFilterCascaded(value || '');
        else if (key === 'school') setSchoolFilterCascaded(value || '');
      }}
    />
  );

  var legacyFilterPanel = (
    <AdvancedFilterPanel
      title="فیلتر فهرست اسمی"
      subtitle="فقط فهرست پاسخ‌دهندگان را محدود می‌کند؛ آمار از کل پاسخ‌هاست"
      searchValue={search}
      onSearchChange={setSearch}
      defaultOpen={false}
      totalCount={payload.items.length}
      filteredCount={filteredItems.length}
      onReset={clearFilters}
      filters={[
        {
          key: 'class',
          label: 'کلاس',
          type: 'select',
          value: classFilter,
          options: [{ value: '', label: 'همه کلاس‌ها' }].concat(filterOptions.classes),
        },
        {
          key: 'location',
          label: 'محل کارآموزی',
          type: 'select',
          value: locationFilter,
          options: [{ value: '', label: 'همه محل‌ها' }].concat(filterOptions.locations),
        },
        {
          key: 'coursePermission',
          label: 'مجوز دوره',
          type: 'select',
          value: coursePermissionFilter,
          options: [{ value: '', label: 'همه مجوزها' }].concat(filterOptions.coursePermissions),
        },
      ]}
      onFilterChange={function (key, value) {
        if (key === 'class') setClassFilter(value || '');
        else if (key === 'location') setLocationFilter(value || '');
        else if (key === 'coursePermission') setCoursePermissionFilter(value || '');
      }}
    />
  );

  var filterPanel = isManagerUnitSurveyResultsRedesign(currentUser)
    ? managerGeoFilterPanel
    : legacyFilterPanel;

  var errorBlock = error ? (
    <Card
      state="error"
      stateTitle="خطا در بارگذاری نتایج"
      stateMessage={error}
      stateAction={
        <Btn icon="refresh" onClick={function () { load(); }}>
          تلاش مجدد
        </Btn>
      }
    />
  ) : null;

  var emptyBlock =
    !error && !analytics.respondentCount ? (
      <EmptyState
        icon="bar_chart"
        title="هنوز نظرسنجی ثبت نشده"
        description="پس از تکمیل نظرسنجی توسط هنرجویان، گزارش آماری و اسمی اینجا نمایش داده می‌شود."
      />
    ) : null;

  // ——— Redesign: مدیر مدرسه + کارشناس منطقه/استان/ستاد ———
  if (isSurveyResultsStaffRedesign(currentUser)) {
    var statusTagClass = function (chip) {
      return (
        'inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ' +
        String(chip || '').replace(/ring-\S+/g, '').replace(/\s+/g, ' ').trim()
      );
    };

    var readOnlyAccess =
      typeof resolveLegacyRouteWriteAccess === 'function'
        ? resolveLegacyRouteWriteAccess('survey-results', currentUser)
        : null;
    var readOnlyNote =
      readOnlyAccess && !readOnlyAccess.canWrite && !readOnlyAccess.loading
        ? readOnlyAccess.message ||
          (typeof MODULE_ACCESS_READ_ONLY_FA !== 'undefined'
            ? MODULE_ACCESS_READ_ONLY_FA
            : 'دسترسی شما به این بخش فقط مشاهده است و امکان ثبت یا تغییر وجود ندارد.')
        : '';

    return (
      <div className="dashboard-page space-y-4 fade-in">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">نتایج نظرسنجی کیفیت دوره</h1>
              {readOnlyNote ? (
                <span
                  className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
                  title={readOnlyNote}
                >
                  فقط مشاهده
                </span>
              ) : null}
            </div>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">
              {usesTerritoryHierarchy
                ? 'ابتدا قلمرو را به‌صورت سلسله‌مراتبی انتخاب کنید؛ سپس گزارش آماری و اسمی (ریز پاسخ هر هنرجو) را ببینید.'
                : 'گزارش آماری (میانگین، توزیع گزینه‌ها، کلاس و محل) و گزارش اسمی (ریز پاسخ هر هنرجو) در یک صفحه.'}
            </p>
          </div>
        </div>

        {usesTerritoryHierarchy ? (
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800">مسیر بررسی سلسله‌مراتبی</p>
              <p className="text-[11px] text-slate-500">
                {geoAccess.showProvince
                  ? 'استان ← منطقه ← مدرسه ← کلاس ← هنرجو'
                  : geoAccess.showRegion
                    ? 'منطقه ← مدرسه ← کلاس ← هنرجو'
                    : 'مدرسه ← کلاس ← هنرجو'}
              </p>
            </div>
            <div
              className={
                'grid grid-cols-1 gap-2 ' +
                (geoAccess.showProvince
                  ? 'sm:grid-cols-2 lg:grid-cols-4'
                  : geoAccess.showRegion
                    ? 'sm:grid-cols-3'
                    : 'sm:grid-cols-2')
              }
            >
              {geoAccess.showProvince ? (
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">۱. استان</label>
                  <select
                    value={provinceFilter}
                    onChange={function (e) {
                      setProvinceFilterCascaded(e.target.value || '');
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700"
                  >
                    <option value="">انتخاب استان…</option>
                    {geoFilterOptions.provinces.map(function (o) {
                      return (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : null}
              {geoAccess.showRegion ? (
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {geoAccess.showProvince ? '۲. منطقه' : '۱. منطقه'}
                  </label>
                  <select
                    value={regionFilter}
                    disabled={!regionReady}
                    onChange={function (e) {
                      setRegionFilterCascaded(e.target.value || '');
                    }}
                    className={
                      'w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm ' +
                      (regionReady
                        ? 'bg-white text-slate-700'
                        : 'cursor-not-allowed bg-slate-50 text-slate-400')
                    }
                  >
                    {regionSelectOptions.map(function (o) {
                      return (
                        <option key={o.value || '__all_region_h'} value={o.value}>
                          {o.value ? o.label : regionReady ? 'انتخاب منطقه…' : o.label}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : null}
              {geoAccess.showSchool ? (
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {geoAccess.showProvince ? '۳. مدرسه' : geoAccess.showRegion ? '۲. مدرسه' : '۱. مدرسه'}
                  </label>
                  <select
                    value={schoolFilter}
                    disabled={!schoolReady}
                    onChange={function (e) {
                      setSchoolFilterCascaded(e.target.value || '');
                    }}
                    className={
                      'w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm ' +
                      (schoolReady
                        ? 'bg-white text-slate-700'
                        : 'cursor-not-allowed bg-slate-50 text-slate-400')
                    }
                  >
                    {schoolSelectOptions.map(function (o) {
                      return (
                        <option key={o.value || '__all_school_h'} value={o.value}>
                          {o.value ? o.label : schoolReady ? 'انتخاب مدرسه…' : o.label}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : null}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600">
                  {geoAccess.showProvince ? '۴. کلاس' : geoAccess.showRegion ? '۳. کلاس' : '۲. کلاس'}
                </label>
                <select
                  value={classFilter}
                  disabled={!classReady}
                  onChange={function (e) {
                    setClassFilter(e.target.value || '');
                  }}
                  className={
                    'w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm ' +
                    (classReady
                      ? 'bg-white text-slate-700'
                      : 'cursor-not-allowed bg-slate-50 text-slate-400')
                  }
                >
                  <option value="">
                    {classReady ? 'همه کلاس‌های این مدرسه' : 'ابتدا مدرسه را انتخاب کنید'}
                  </option>
                  {classSelectOptions.map(function (o) {
                    return (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              برای دیدن جزئیات هر هنرجو، تب «گزارش اسمی» را باز کنید یا در جستجو نام هنرجو را بنویسید.
            </p>
          </div>
        ) : null}

        {!error && analytics.respondentCount > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="پاسخ‌دهندگان"
              value={display(analytics.respondentCount)}
              icon="poll"
              color="blue"
            />
            <StatCard
              label="میانگین کل"
              value={display(analytics.overallAvg || '—')}
              icon="insights"
              color="teal"
            />
            <StatCard
              label="شاخص‌های قوی"
              value={display(analytics.strongCount)}
              icon="thumb_up"
              color="green"
            />
            <StatCard
              label="نیازمند بهبود"
              value={display(analytics.weakCount)}
              icon="priority_high"
              color="amber"
            />
          </div>
        ) : null}

        <div className="border-b border-slate-200">
          <div className="flex gap-1" role="tablist" aria-label="نوع گزارش">
            <button
              type="button"
              role="tab"
              aria-selected={reportMode === 'statistical'}
              onClick={function () {
                setReportMode('statistical');
                setSelectedId('');
              }}
              className={
                '-mb-px inline-flex items-center border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ' +
                (reportMode === 'statistical'
                  ? 'border-[var(--role-600)] text-[var(--role-800)]'
                  : 'border-transparent text-slate-500 hover:text-slate-700')
              }
            >
              گزارش آماری
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reportMode === 'nominal'}
              onClick={function () {
                setReportMode('nominal');
              }}
              className={
                '-mb-px inline-flex items-center border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ' +
                (reportMode === 'nominal'
                  ? 'border-[var(--role-600)] text-[var(--role-800)]'
                  : 'border-transparent text-slate-500 hover:text-slate-700')
              }
            >
              گزارش اسمی
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex w-full flex-nowrap items-center justify-between gap-3">
            <div className="relative w-72 sm:w-96 shrink min-w-0">
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center text-slate-400">
                <span className="material-symbols-outlined text-[18px] leading-none">search</span>
              </span>
              <input
                type="text"
                value={search}
                placeholder="جستجو کنید"
                onChange={function (e) {
                  setSearch(e.target.value);
                }}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-9 pl-3 text-sm text-slate-700 outline-none transition focus:border-[var(--role-300)] focus:ring-2 focus:ring-[var(--role-100)]"
              />
            </div>
            <div className="flex shrink-0 items-center gap-2" dir="ltr">
            <div className="relative" dir="rtl" ref={filtersMenuRef}>
              <button
                type="button"
                onClick={function () {
                  setFiltersMenuOpen(function (v) {
                    return !v;
                  });
                }}
                className={
                  'relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition ' +
                  (filtersMenuOpen || activeSelectFilterCount
                    ? 'border-[var(--role-700)] bg-[var(--role-600)] text-white shadow-sm'
                    : 'border-[var(--role-200)] bg-[var(--role-50)] text-[var(--role-800)] hover:bg-[var(--role-100)]')
                }
                title="فیلترها"
                aria-expanded={filtersMenuOpen}
              >
                <span className="material-symbols-outlined text-lg leading-none">filter_alt</span>
                فیلترها
                {activeSelectFilterCount ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/25 px-1.5 text-[11px] font-bold">
                    {display(activeSelectFilterCount)}
                  </span>
                ) : null}
              </button>
              {filtersMenuOpen ? (
                <div className="absolute left-0 z-30 mt-2 max-h-[75vh] w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-lg" dir="rtl">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">فیلترها</p>
                    <button
                      type="button"
                      onClick={function () {
                        setFiltersMenuOpen(false);
                      }}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <span className="material-symbols-outlined text-base">close</span>
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600">جنسیت</label>
                      <select
                        value={genderFilter}
                        onChange={function (e) {
                          setGenderFilter(e.target.value || '');
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700"
                      >
                        <option value="">همه</option>
                        <option value="female">دخترانه</option>
                        <option value="male">پسرانه</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600">موقعیت مرکز</label>
                      <select
                        value={locationScopeFilter}
                        onChange={function (e) {
                          setLocationScopeFilter(e.target.value || '');
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700"
                      >
                        <option value="">همه</option>
                        <option value="inside">داخل</option>
                        <option value="outside">خارج</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600">نوع مرکز</label>
                      <select
                        value={orgTypeFilter}
                        onChange={function (e) {
                          setOrgTypeFilter(e.target.value || '');
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700"
                      >
                        <option value="">همه</option>
                        <option value="private">خصوصی</option>
                        <option value="governmental">دولتی</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600">حوزه فعالیت</label>
                      <select
                        value={activityFieldFilter}
                        onChange={function (e) {
                          setActivityFieldFilter(e.target.value || '');
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700"
                      >
                        <option value="">همه حوزه‌ها</option>
                        {activityFieldOptions.map(function (f) {
                          return (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    {geoAccess.showProvince ? (
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-600">استان</label>
                        <select
                          value={provinceFilter}
                          onChange={function (e) {
                            setProvinceFilterCascaded(e.target.value || '');
                          }}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700"
                        >
                          <option value="">همه استان‌ها</option>
                          {geoFilterOptions.provinces.map(function (o) {
                            return (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    ) : null}
                    {geoAccess.showRegion ? (
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-600">منطقه</label>
                        {regionReady ? (
                          <input
                            type="text"
                            value={regionQuery}
                            onChange={function (e) {
                              setRegionQuery(e.target.value);
                            }}
                            placeholder="جست‌وجوی منطقه…"
                            className="mb-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700"
                          />
                        ) : null}
                        <select
                          value={regionFilter}
                          disabled={!regionReady}
                          onChange={function (e) {
                            setRegionFilterCascaded(e.target.value || '');
                          }}
                          className={
                            'w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm ' +
                            (regionReady
                              ? 'bg-white text-slate-700'
                              : 'cursor-not-allowed bg-slate-50 text-slate-400')
                          }
                        >
                          {regionSelectOptions.map(function (o) {
                            return (
                              <option key={o.value || '__all_region'} value={o.value}>
                                {o.label}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    ) : null}
                    {geoAccess.showSchool ? (
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-600">مدرسه</label>
                        {schoolReady ? (
                          <input
                            type="text"
                            value={schoolQuery}
                            onChange={function (e) {
                              setSchoolQuery(e.target.value);
                            }}
                            placeholder="جست‌وجوی مدرسه…"
                            className="mb-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700"
                          />
                        ) : null}
                        <select
                          value={schoolFilter}
                          disabled={!schoolReady}
                          onChange={function (e) {
                            setSchoolFilterCascaded(e.target.value || '');
                          }}
                          className={
                            'w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm ' +
                            (schoolReady
                              ? 'bg-white text-slate-700'
                              : 'cursor-not-allowed bg-slate-50 text-slate-400')
                          }
                        >
                          {schoolSelectOptions.map(function (o) {
                            return (
                              <option key={o.value || '__all_school'} value={o.value}>
                                {o.label}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    ) : null}
                    {usesTerritoryHierarchy ? (
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-600">کلاس</label>
                        <select
                          value={classFilter}
                          disabled={!classReady}
                          onChange={function (e) {
                            setClassFilter(e.target.value || '');
                          }}
                          className={
                            'w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm ' +
                            (classReady
                              ? 'bg-white text-slate-700'
                              : 'cursor-not-allowed bg-slate-50 text-slate-400')
                          }
                        >
                          <option value="">
                            {classReady ? 'همه کلاس‌ها' : 'ابتدا مدرسه را انتخاب کنید'}
                          </option>
                          {classSelectOptions.map(function (o) {
                            return (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    ) : null}
                  </div>
                  {hasClientFilter ? (
                    <button
                      type="button"
                      onClick={function () {
                        clearFilters();
                      }}
                      className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <span className="material-symbols-outlined text-base leading-none">filter_alt_off</span>
                      پاک کردن فیلترها
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
            <span dir="rtl">
            <Btn
              variant="secondary"
              icon="download"
              size="sm"
              onClick={exportSurveyExcel}
              disabled={!analytics.respondentCount}
            >
              خروجی اکسل
            </Btn>
            </span>
            </div>
          </div>
          {hasClientFilter ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {search ? (
                <button
                  type="button"
                  onClick={function () {
                    setSearch('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  جستجو: {search}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
              {genderFilter ? (
                <button
                  type="button"
                  onClick={function () {
                    setGenderFilter('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  جنسیت: {genderFilterLabel}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
              {locationScopeFilter ? (
                <button
                  type="button"
                  onClick={function () {
                    setLocationScopeFilter('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  موقعیت: {locationScopeFilterLabel}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
              {orgTypeFilter ? (
                <button
                  type="button"
                  onClick={function () {
                    setOrgTypeFilter('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  نوع: {orgTypeFilterLabel}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
              {activityFieldFilter ? (
                <button
                  type="button"
                  onClick={function () {
                    setActivityFieldFilter('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  حوزه: {activityFieldFilterLabel}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
              {geoAccess.showProvince && provinceFilter ? (
                <button
                  type="button"
                  onClick={function () {
                    setProvinceFilterCascaded('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  استان: {provinceFilterLabel}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
              {geoAccess.showRegion && regionFilter ? (
                <button
                  type="button"
                  onClick={function () {
                    setRegionFilterCascaded('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  منطقه: {regionFilterLabel}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
              {geoAccess.showSchool && schoolFilter ? (
                <button
                  type="button"
                  onClick={function () {
                    setSchoolFilterCascaded('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  مدرسه: {schoolFilterLabel}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
              {usesTerritoryHierarchy && classFilter ? (
                <button
                  type="button"
                  onClick={function () {
                    setClassFilter('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  کلاس:{' '}
                  {(classSelectOptions.find(function (o) {
                    return String(o.value) === String(classFilter);
                  }) || {}).label || classFilter}
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {errorBlock}
        {emptyBlock}

        {!error && analytics.respondentCount > 0 && reportMode === 'statistical' ? (
          <>
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="grid grid-cols-1 xl:grid-cols-5 xl:divide-x xl:divide-x-reverse xl:divide-slate-100">
                <div className="xl:col-span-3 min-w-0">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <h2 className="text-sm font-bold text-slate-900">میانگین امتیازات به تفکیک سؤال</h2>
                    <p className="text-[11px] text-slate-500">
                      بر اساس {display(analytics.respondentCount)} پاسخ ثبت‌شده
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="bg-slate-50 text-[11px] text-slate-500">
                          <th className="px-4 py-2 text-right font-semibold">سؤال</th>
                          <th className="px-3 py-2 text-right font-semibold w-24">میانگین</th>
                          <th className="px-3 py-2 text-right font-semibold w-28">وضعیت</th>
                          <th className="px-4 py-2 text-right font-semibold w-36">نمایش</th>
                          <th className="w-8 px-2" aria-hidden="true" />
                        </tr>
                      </thead>
                      <tbody>
                        {(analytics.averages || []).map(function (item) {
                          var tone = surveyScoreTone(item.avg);
                          var selected = String(item.key) === String(selectedQuestionKey);
                          return (
                            <tr
                              key={item.key}
                              onClick={function () {
                                setSelectedQuestionKey(item.key);
                              }}
                              className={
                                'cursor-pointer border-t border-slate-100 transition ' +
                                (selected
                                  ? 'bg-[var(--role-50)]'
                                  : 'hover:bg-slate-50')
                              }
                              aria-selected={selected}
                            >
                              <td className="px-4 py-2.5 font-medium text-slate-800">{item.label}</td>
                              <td className="px-3 py-2.5 tabular-nums font-semibold text-slate-900">
                                {display(item.avg)} / ۴
                              </td>
                              <td className="px-3 py-2.5">
                                <span className={statusTagClass(tone.chip)}>{tone.status}</span>
                              </td>
                              <td className="px-4 py-2.5">
                                {softProgressBar(item.pct, tone.bar)}
                              </td>
                              <td className="px-2 py-2.5 text-slate-400">
                                <span className="material-symbols-outlined text-base leading-none">
                                  chevron_left
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-2 min-w-0 border-t border-slate-100 xl:border-t-0">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <h2 className="text-sm font-bold text-slate-900">توزیع پاسخ‌ها</h2>
                    <p className="text-[11px] text-slate-500">جزئیات سؤال انتخاب‌شده</p>
                  </div>
                  {!selectedQuestionDist ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      سؤالی برای نمایش جزئیات انتخاب نشده است.
                    </div>
                  ) : (
                    <div className="px-4 py-4">
                      <p className="text-sm font-bold leading-6 text-slate-900">
                        {selectedQuestionDist.label}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="text-xs tabular-nums text-slate-500">
                          میانگین {display(selectedQuestionDist.avg)} از ۴
                        </span>
                        {selectedQuestionTone ? (
                          <span className={statusTagClass(selectedQuestionTone.chip)}>
                            {selectedQuestionTone.status}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-5 space-y-4">
                        {(selectedQuestionDist.options || []).map(function (opt) {
                          return (
                            <div key={opt.value} className="space-y-1.5">
                              <div className="flex items-baseline justify-between gap-3">
                                <span className="text-sm font-medium text-slate-700">
                                  {opt.label}
                                </span>
                                <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-slate-500">
                                  {display(opt.count)} نفر
                                  <span className="mx-1.5 text-slate-300">·</span>
                                  {display(opt.pct)}٪
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={
                                    'h-full rounded-full ' + surveyOptionTone(opt.value)
                                  }
                                  style={{
                                    width:
                                      Math.max(0, Math.min(100, Number(opt.pct) || 0)) + '%',
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              <section className="overflow-hidden rounded-xl border border-sky-200 bg-white">
                <div className="border-b border-sky-100 bg-sky-50/80 px-4 py-2.5">
                  <h2 className="text-sm font-bold text-slate-900">تفکیک بر اساس کلاس</h2>
                  <p className="text-[11px] text-slate-500">میانگین کلی هر کلاس عملیاتی</p>
                </div>
                <div className="px-2 py-1">
                  {renderBreakdownGroupList(
                    pagedClassGroups,
                    'کلاسی برای تجمیع وجود ندارد.',
                    function (id) {
                      var group = classGroups.find(function (g) {
                        return String(g.id) === String(id);
                      });
                      setSearch((group && group.label) || '');
                      setReportMode('nominal');
                    },
                    {
                      total: classGroups.length,
                      page: classSafePage,
                      pageSize: breakdownPageSize,
                      pageSizes: [10, 20, 30, 50],
                      onPageChange: setClassBreakdownPage,
                      onPageSizeChange: function (size) {
                        setBreakdownPageSize(size);
                        setClassBreakdownPage(1);
                        setLocationBreakdownPage(1);
                      },
                    },
                  )}
                </div>
              </section>
              <section className="overflow-hidden rounded-xl border border-violet-200 bg-white">
                <div className="border-b border-violet-100 bg-violet-50/80 px-4 py-2.5">
                  <h2 className="text-sm font-bold text-slate-900">تفکیک بر اساس محل کارآموزی</h2>
                  <p className="text-[11px] text-slate-500">میانگین کلی هر محل</p>
                </div>
                <div className="px-2 py-1">
                  {renderBreakdownGroupList(
                    pagedLocationGroups,
                    'محلی برای تجمیع وجود ندارد.',
                    function (id) {
                      var group = locationGroups.find(function (g) {
                        return String(g.id) === String(id);
                      });
                      setSearch((group && group.label) || '');
                      setReportMode('nominal');
                    },
                    {
                      total: locationGroups.length,
                      page: locationSafePage,
                      pageSize: breakdownPageSize,
                      pageSizes: [10, 20, 30, 50],
                      onPageChange: setLocationBreakdownPage,
                      onPageSizeChange: function (size) {
                        setBreakdownPageSize(size);
                        setClassBreakdownPage(1);
                        setLocationBreakdownPage(1);
                      },
                    },
                  )}
                </div>
              </section>
            </div>
          </>
        ) : null}

        {!error && analytics.respondentCount > 0 && reportMode === 'nominal' ? (
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-3">
            <div className="xl:col-span-3">{renderNominalListTable()}</div>

            <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
              {!selectedItem ? (
                <div className="p-4">
                  <h2 className="text-sm font-bold text-slate-900 mb-3">جزئیات پاسخ</h2>
                  <EmptyState
                    icon="person_search"
                    title="هنرجویی انتخاب نشده"
                    description="از فهرست اسمی یک هنرجو را انتخاب کنید تا پاسخ‌های او نمایش داده شود."
                  />
                </div>
              ) : (
                <div>
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <h2 className="text-sm font-bold text-slate-900">
                      {display(selectedItem.studentName)}
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {'ثبت‌شده در ' +
                        formatDate(selectedItem.submittedAt) +
                        (selectedItem.className ? ' — ' + selectedItem.className : '')}
                    </p>
                  </div>
                  <div className="px-4 pt-3 flex flex-wrap gap-2">
                    {selectedItem.locationOrgName ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-1 text-[11px] font-medium text-sky-800 ring-1 ring-sky-100">
                        <span className="material-symbols-outlined text-sm">location_on</span>
                        محل: {selectedItem.locationOrgName}
                      </span>
                    ) : null}
                    {selectedItem.coursePermissionTitle || selectedItem.coursePermissionId ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 text-[11px] font-medium text-violet-800 ring-1 ring-violet-100">
                        <span className="material-symbols-outlined text-sm">badge</span>
                        مجوز: {selectedItem.coursePermissionTitle || selectedItem.coursePermissionId}
                      </span>
                    ) : null}
                  </div>
                  <div className="divide-y divide-slate-100 px-2 py-2">
                    {(Array.isArray(selectedItem.responses) && selectedItem.responses.length
                      ? selectedItem.responses
                      : payload.catalog || []
                    ).map(function (q) {
                      var answerValue =
                        (selectedItem.answers && selectedItem.answers[q.key]) ||
                        q.answer ||
                        '';
                      var answerLabel = labelForAnswer(
                        selectedItem,
                        q.key,
                        answerValue,
                        payload.catalog,
                      );
                      return (
                        <div key={q.key} className="px-2 py-2.5">
                          <p className="text-[11px] font-semibold text-slate-500">{q.label}</p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900">
                            {display(answerLabel)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  // ——— UI قبلی برای supervisor / workshop_expert و سایر نقش‌ها ———
  return (
    <div className="dashboard-page space-y-5 fade-in">
      {readOnlyBanner}

      <div className="overflow-hidden rounded-2xl border border-[var(--role-100)] bg-gradient-to-l from-[var(--role-50)] via-white to-white p-5 shadow-sm relative">
        <div className="pointer-events-none absolute -top-8 left-8 h-24 w-24 rounded-full bg-[var(--primary)]/10 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-[var(--role-700)]">
              تحلیل بازخورد هنرجویان
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">نتایج نظرسنجی کیفیت دوره</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-xs text-[var(--role-800)] ring-1 ring-[var(--role-100)]">
                <span className="material-symbols-outlined text-sm">bar_chart</span>
                {display(analytics.respondentCount)} پاسخ‌دهنده
              </span>
            </div>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
              گزارش آماری (میانگین، توزیع گزینه‌ها، کلاس و محل) و گزارش اسمی (ریز پاسخ هر هنرجو) در
              یک صفحه.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Btn
              variant="secondary"
              icon="download"
              size="sm"
              onClick={exportSurveyExcel}
              disabled={!analytics.respondentCount}
            >
              خروجی اکسل
            </Btn>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {modeTab('statistical', 'گزارش آماری', 'analytics')}
        {modeTab('nominal', 'گزارش اسمی', 'format_list_bulleted')}
      </div>

      {filterPanel}

      {errorBlock}
      {emptyBlock}

      {!error && analytics.respondentCount > 0 && reportMode === 'statistical' ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="پاسخ‌دهندگان"
              value={display(analytics.respondentCount)}
              icon="poll"
              color="blue"
            />
            <StatCard
              label="میانگین کل"
              value={display(analytics.overallAvg || '—')}
              icon="insights"
              color="teal"
            />
            <StatCard
              label="شاخص‌های قوی"
              value={display(analytics.strongCount)}
              icon="thumb_up"
              color="green"
            />
            <StatCard
              label="نیازمند بهبود"
              value={display(analytics.weakCount)}
              icon="priority_high"
              color="amber"
            />
          </div>

          <Card
            title="میانگین امتیازات به تفکیک سؤال"
            subtitle={'بر اساس ' + display(analytics.respondentCount) + ' پاسخ ثبت‌شده'}
          >
            <div className="space-y-4">
              {(analytics.averages || []).map(function (item) {
                var tone = surveyScoreTone(item.avg);
                return (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-[var(--border)] bg-white p-4"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                      <span
                        className={
                          'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ' +
                          tone.chip
                        }
                      >
                        {display(item.avg)} / ۴
                      </span>
                    </div>
                    <ProgressBar value={item.pct} max={100} color={tone.bar} />
                  </div>
                );
              })}
            </div>
          </Card>

          <Card
            title="توزیع پاسخ‌ها"
            subtitle="درصد انتخاب هر گزینه برای هر سؤال"
          >
            <div className="space-y-5">
              {(analytics.distributions || []).map(function (dist) {
                return (
                  <div
                    key={dist.key}
                    className="rounded-2xl border border-[var(--border)] bg-slate-50/60 p-4"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-800">{dist.label}</h3>
                      <span className="text-xs text-slate-500">
                        میانگین {display(dist.avg)} از ۴
                      </span>
                    </div>
                    <div className="mb-3 flex h-3 overflow-hidden rounded-full bg-white ring-1 ring-slate-200">
                      {(dist.options || []).map(function (opt) {
                        if (!opt.count) return null;
                        return (
                          <div
                            key={opt.value}
                            title={opt.label + ': ' + opt.count}
                            className={surveyOptionTone(opt.value)}
                            style={{ width: Math.max(opt.pct, 0) + '%' }}
                          />
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {(dist.options || []).map(function (opt) {
                        return (
                          <div
                            key={opt.value}
                            className="rounded-xl border border-white bg-white px-3 py-2 shadow-sm"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={'h-2.5 w-2.5 rounded-full ' + surveyOptionTone(opt.value)}
                              />
                              <span className="text-xs font-medium text-slate-700">{opt.label}</span>
                            </div>
                            <p className="mt-1 text-sm font-bold text-slate-900">
                              {display(opt.count)}{' '}
                              <span className="text-xs font-medium text-slate-500">
                                ({display(opt.pct)}٪)
                              </span>
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Card title="تفکیک بر اساس کلاس" subtitle="میانگین کلی هر کلاس عملیاتی">
              {!classGroups.length ? (
                <p className="text-sm text-slate-500">کلاسی برای تجمیع وجود ندارد.</p>
              ) : (
                <div className="space-y-3">
                  {pagedClassGroups.map(function (group) {
                    var tone = surveyScoreTone(group.overallAvg);
                    return (
                      <button
                        key={group.id}
                        type="button"
                        onClick={function () {
                          setSearch(group.label || '');
                          setReportMode('nominal');
                        }}
                        className="w-full rounded-2xl border border-[var(--border)] bg-white p-3 text-right transition hover:border-[var(--role-200)] hover:bg-[var(--role-50)]/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{group.label}</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {display(group.respondentCount)} پاسخ
                            </p>
                          </div>
                          <span
                            className={
                              'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ' +
                              tone.chip
                            }
                          >
                            {display(group.overallAvg)}
                          </span>
                        </div>
                        <div className="mt-2">
                          <ProgressBar
                            value={Math.round((Number(group.overallAvg) / 4) * 100)}
                            max={100}
                            color={tone.bar}
                          />
                        </div>
                      </button>
                    );
                  })}
                  {typeof ClassificationTablePager === 'function'
                    ? React.createElement(ClassificationTablePager, {
                        total: classGroups.length,
                        page: classSafePage,
                        pageSize: breakdownPageSize,
                        pageSizes: [10, 20, 30, 50],
                        onPageChange: setClassBreakdownPage,
                        onPageSizeChange: function (size) {
                          setBreakdownPageSize(size);
                          setClassBreakdownPage(1);
                          setLocationBreakdownPage(1);
                        },
                      })
                    : null}
                </div>
              )}
            </Card>

            <Card title="تفکیک بر اساس محل کارآموزی" subtitle="میانگین کلی هر محل">
              {!locationGroups.length ? (
                <p className="text-sm text-slate-500">محلی برای تجمیع وجود ندارد.</p>
              ) : (
                <div className="space-y-3">
                  {pagedLocationGroups.map(function (group) {
                    var tone = surveyScoreTone(group.overallAvg);
                    return (
                      <button
                        key={group.id}
                        type="button"
                        onClick={function () {
                          setSearch(group.label || '');
                          setReportMode('nominal');
                        }}
                        className="w-full rounded-2xl border border-[var(--border)] bg-white p-3 text-right transition hover:border-[var(--role-200)] hover:bg-[var(--role-50)]/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{group.label}</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {display(group.respondentCount)} پاسخ
                            </p>
                          </div>
                          <span
                            className={
                              'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ' +
                              tone.chip
                            }
                          >
                            {display(group.overallAvg)}
                          </span>
                        </div>
                        <div className="mt-2">
                          <ProgressBar
                            value={Math.round((Number(group.overallAvg) / 4) * 100)}
                            max={100}
                            color={tone.bar}
                          />
                        </div>
                      </button>
                    );
                  })}
                  {typeof ClassificationTablePager === 'function'
                    ? React.createElement(ClassificationTablePager, {
                        total: locationGroups.length,
                        page: locationSafePage,
                        pageSize: breakdownPageSize,
                        pageSizes: [10, 20, 30, 50],
                        onPageChange: setLocationBreakdownPage,
                        onPageSizeChange: function (size) {
                          setBreakdownPageSize(size);
                          setClassBreakdownPage(1);
                          setLocationBreakdownPage(1);
                        },
                      })
                    : null}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}

      {!error && analytics.respondentCount > 0 && reportMode === 'nominal' ? (
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
          <div className="xl:col-span-3 space-y-4">{renderNominalListTable()}</div>

          <div className="xl:col-span-2">
            {!selectedItem ? (
              <Card title="جزئیات پاسخ">
                <EmptyState
                  icon="person_search"
                  title="هنرجویی انتخاب نشده"
                  description="از فهرست اسمی یک هنرجو را انتخاب کنید تا پاسخ‌های او نمایش داده شود."
                />
              </Card>
            ) : (
              <Card
                title={display(selectedItem.studentName)}
                subtitle={
                  'ثبت‌شده در ' +
                  formatDate(selectedItem.submittedAt) +
                  (selectedItem.className ? ' — ' + selectedItem.className : '')
                }
              >
                <div className="mb-4 flex flex-wrap gap-2">
                  {selectedItem.locationOrgName ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-800 ring-1 ring-sky-100">
                      <span className="material-symbols-outlined text-sm">location_on</span>
                      محل: {selectedItem.locationOrgName}
                    </span>
                  ) : null}
                  {selectedItem.coursePermissionTitle || selectedItem.coursePermissionId ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-medium text-violet-800 ring-1 ring-violet-100">
                      <span className="material-symbols-outlined text-sm">badge</span>
                      مجوز: {selectedItem.coursePermissionTitle || selectedItem.coursePermissionId}
                    </span>
                  ) : null}
                </div>
                <div className="space-y-3">
                  {(Array.isArray(selectedItem.responses) && selectedItem.responses.length
                    ? selectedItem.responses
                    : payload.catalog || []
                  ).map(function (q) {
                    var answerValue =
                      (selectedItem.answers && selectedItem.answers[q.key]) ||
                      q.answer ||
                      '';
                    var answerLabel = labelForAnswer(
                      selectedItem,
                      q.key,
                      answerValue,
                      payload.catalog,
                    );
                    return (
                      <div
                        key={q.key}
                        className="rounded-2xl border border-[var(--border)] bg-slate-50/70 p-3"
                      >
                        <p className="text-xs font-semibold text-slate-500">{q.label}</p>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {display(answerLabel)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
