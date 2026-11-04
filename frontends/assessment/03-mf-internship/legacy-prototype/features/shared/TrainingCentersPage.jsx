// ===================== TRAINING CENTERS PAGE =====================

var CENTERS_BANK_TABS = [
  { key: 'school', label: 'مراکز مدارس' },
  { key: 'nationwide', label: 'کل مراکز کشور' },
];

var CENTERS_DISPLAY_MODES = [
  { key: 'table', label: 'جدولی', icon: 'table_rows' },
  { key: 'card', label: 'کارتی', icon: 'view_agenda' },
];

var CENTERS_SORT_OPTIONS = [
  { key: 'ratingDesc', label: 'بیشترین امتیاز' },
  { key: 'ratingAsc', label: 'کمترین امتیاز' },
];

/** گزینه‌های ثابت فیلتر بانک مراکز (طبق درخواست محصول) */
var CENTERS_FILTER_ACTIVITY_OPTIONS = [
  'بهداشت',
  'صنعت',
  'فناوری اطلاعات',
  'مالی',
  'مهندسی',
  'هنر',
  'کشاورزی',
];

var CENTERS_FILTER_PERFORMANCE_OPTIONS = [
  { value: 'excellent', label: 'عالی (۴ و بالاتر)' },
  { value: 'good', label: 'خوب (۳ تا ۴)' },
  { value: 'average', label: 'متوسط (۲ تا ۳)' },
  { value: 'weak', label: 'ضعیف (کمتر از ۲)' },
  { value: 'unrated', label: 'بدون امتیاز' },
  { value: 'withExperience', label: 'دارای تجربه منتشرشده' },
  { value: 'withoutExperience', label: 'بدون تجربه منتشرشده' },
];

var CENTERS_FILTER_DEFAULTS = {
  gender: 'all',
  locationScope: 'all',
  orgType: 'all',
  activityField: 'all',
  performance: 'all',
  province: 'all',
  region: 'all',
  school: 'all',
  relatedToMe: 'all',
  withSurvey: 'all',
};

var TOP_CENTERS_LIMIT = 10;

function TrainingCentersPage({ user }) {
  var fa =
    typeof Formatters !== 'undefined' && Formatters.toPersianDigits
      ? Formatters.toPersianDigits.bind(Formatters)
      : function (v) {
          return v == null ? '' : String(v);
        };
  var display =
    typeof Formatters !== 'undefined' && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === '' ? '—' : String(v);
        };

  var isStudentBestAudience =
    typeof isStudentCentersBestModeAudience === 'function'
      ? isStudentCentersBestModeAudience(user)
      : !!(user && typeof ROLES !== 'undefined' && user.role === ROLES.STUDENT);
  var isManagerRedesign = isManagerUnitCentersBankRedesign(user);
  var isCentersRedesign =
    typeof isCentersBankUiRedesign === 'function'
      ? isCentersBankUiRedesign(user)
      : isManagerRedesign || !!(user && typeof ROLES !== 'undefined' && user.role === ROLES.STUDENT);

  var savedStudentState =
    isStudentBestAudience && typeof readStudentCentersBankState === 'function'
      ? readStudentCentersBankState()
      : null;

  var [centers, setCenters] = React.useState([]);
  var [scopeTotal, setScopeTotal] = React.useState(0);
  var [loading, setLoading] = React.useState(true);
  var [loadError, setLoadError] = React.useState('');
  var [advancedSearch, setAdvancedSearch] = React.useState('');
  var [advancedFilters, setAdvancedFilters] = React.useState(function () {
    var base = Object.assign({}, CENTERS_FILTER_DEFAULTS);
    if (savedStudentState && savedStudentState.advancedFilters) {
      var merged = Object.assign(base, savedStudentState.advancedFilters);
      // اگر آخرین بار در برترین نبودیم، فلگ‌های داخلی کشف را به حالت خنثی برگردان
      var savedMode = savedStudentState.listMode
        ? String(savedStudentState.listMode)
        : '';
      if (savedMode !== 'best') {
        merged.withSurvey = 'all';
        merged.relatedToMe = 'all';
      }
      return merged;
    }
    return base;
  });
  var [regionQuery, setRegionQuery] = React.useState('');
  var [schoolQuery, setSchoolQuery] = React.useState('');
  var [displayMode, setDisplayMode] = React.useState('table');
  var [listPage, setListPage] = React.useState(1);
  var [listPageSize, setListPageSize] = React.useState(10);
  var [sortMode, setSortMode] = React.useState('ratingDesc');
  var [sortMenuOpen, setSortMenuOpen] = React.useState(false);
  var [filtersMenuOpen, setFiltersMenuOpen] = React.useState(false);
  var [openFilterFieldKey, setOpenFilterFieldKey] = React.useState('');
  var hashListMode =
    typeof getHashQueryParams === 'function' ? getHashQueryParams().listMode : null;
  function resolveInitialListMode() {
    if (!isStudentBestAudience) return 'school';
    if (hashListMode === 'best' || hashListMode === 'school' || hashListMode === 'all') {
      return hashListMode;
    }
    if (savedStudentState && savedStudentState.listMode) {
      var savedMode = String(savedStudentState.listMode);
      if (savedMode === 'best' || savedMode === 'school' || savedMode === 'all') return savedMode;
    }
    return 'school';
  }
  var initialListMode = resolveInitialListMode();
  var [bankTab, setBankTab] = React.useState(function () {
    if (isStudentBestAudience) {
      return initialListMode === 'school' ? 'school' : 'nationwide';
    }
    return savedStudentState && savedStudentState.bankTab === 'nationwide'
      ? 'nationwide'
      : 'school';
  });
  var [listMode, setListMode] = React.useState(initialListMode);
  var [rankingMetric, setRankingMetric] = React.useState(function () {
    var saved =
      savedStudentState && savedStudentState.rankingMetric
        ? String(savedStudentState.rankingMetric)
        : 'overall';
    if (saved === 'q7') return 'overall';
    return saved;
  });
  var [personalizedApplied, setPersonalizedApplied] = React.useState(
    !!(savedStudentState && savedStudentState.personalizedApplied),
  );
  var filtersMenuRef = React.useRef(null);
  var sortMenuRef = React.useRef(null);
  var isBestMode = isStudentBestAudience && listMode === 'best';
  var studentGradeLabel =
    typeof resolveStudentGradeLabel === 'function' ? resolveStudentGradeLabel(user) : '';

  React.useEffect(
    function () {
      if (displayMode !== 'table' && displayMode !== 'card') setDisplayMode('table');
      if (sortMode !== 'ratingDesc' && sortMode !== 'ratingAsc') setSortMode('ratingDesc');
    },
    [displayMode, sortMode],
  );

  var roleGeoAccess =
    typeof resolveGeoFilterAccess === 'function'
      ? resolveGeoFilterAccess(user)
      : { showProvince: false, showRegion: false, showSchool: false };
  // در تب سراسری همه می‌توانند سطوح پایین‌تر (استان/منطقه/مدرسه) را فیلتر کنند
  var geoAccess =
    bankTab === 'nationwide'
      ? { showProvince: true, showRegion: true, showSchool: true }
      : roleGeoAccess;

  var [_accessTick, setAccessTick] = React.useState(0);
  React.useEffect(function () {
    function onModuleAccessReady() {
      setAccessTick(function (n) { return n + 1; });
    }
    window.addEventListener('internship:module-access-ready', onModuleAccessReady);
    return function () {
      window.removeEventListener('internship:module-access-ready', onModuleAccessReady);
    };
  }, []);

  var isExpertRole =
    user &&
    [ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].indexOf(user.role) >= 0;

  var routeWriteAccess =
    typeof resolveLegacyRouteWriteAccess === 'function'
      ? resolveLegacyRouteWriteAccess('centers', user)
      : { canWrite: true, loading: false };

  var isWriteForbidden = !routeWriteAccess.loading && !routeWriteAccess.canWrite;

  var canReviewQueue =
    user &&
    user.role === ROLES.MANAGER &&
    bankTab === 'school' &&
    !isWriteForbidden;

  var [serverCanManage, setServerCanManage] = React.useState(null);

  var canManage =
    isExpertRole &&
    !isWriteForbidden &&
    (serverCanManage !== null ? serverCanManage : false);

  var [catalogForm, setCatalogForm] = React.useState({
    open: false,
    mode: 'create',
    initial: null,
  });
  var [catalogBusy, setCatalogBusy] = React.useState(false);
  var [statusBusyId, setStatusBusyId] = React.useState('');

  var isStudent = user && user.role === ROLES.STUDENT;

  function openStudentExperienceEntry() {
    Actions.navigate('experiences');
  }

  function loadCenters() {
    if (typeof window === 'undefined' || !window.WorkplacesApi) {
      setLoadError('سرویس بانک مراکز در دسترس نیست');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    window.WorkplacesApi.list({
      bankScope: bankTab === 'nationwide' ? 'nationwide' : 'school',
      includeSurveyAggregates: isStudentBestAudience ? '1' : undefined,
      // هنرجو (رتبه‌بندی): cap کنترل‌شده — کارکنان قلمرو: بدون سقف (limit=all)
      limit: isStudentBestAudience ? 2000 : 'all',
    })
      .then(function (data) {
        var items = (data && data.items) || [];
        if (typeof data.canManage === 'boolean') {
          setServerCanManage(data.canManage);
        }
        var reportedTotal = Number(data && data.total);
        setScopeTotal(
          Number.isFinite(reportedTotal) && reportedTotal >= 0
            ? reportedTotal
            : items.length,
        );
        setCenters(
          items.map(function (c) {
            var schoolOrgPath = String(c.schoolOrgPath || '').trim();
            return {
              id: c.id,
              name: c.name || '',
              activityField: c.activityField || '',
              orgType: c.orgType || 'private',
              province: c.province || '',
              region: c.region || '',
              schoolOrgPath: schoolOrgPath,
              school: String(c.school || c.schoolName || schoolOrgPath || '').trim(),
              address: c.address || '',
              phone: c.phone || '',
              supervisorFirstName: c.supervisorFirstName || '',
              supervisorLastName: c.supervisorLastName || '',
              supervisorPhone: c.supervisorPhone || '',
              supervisorRole: c.supervisorRole || '',
              capacityTotal: c.capacityTotal,
              gender: c.gender || c.schoolTypeGender || c.schoolGender || '',
              locationScope:
                c.locationScope ||
                c.workplaceLocationScope ||
                (c.meta && (c.meta.workplaceLocationScope || c.meta.locationScope)) ||
                '',
              averageRating: c.averageRating,
              totalRatings: c.totalRatings || 0,
              approvedExperienceCount: c.approvedExperienceCount || 0,
              status: c.status || 'active',
              majors: Array.isArray(c.majors) ? c.majors : [],
              sourceRegistrationId: c.sourceRegistrationId || '',
              surveyAggregate: c.surveyAggregate || null,
            };
          }),
        );
      })
      .catch(function (err) {
        setLoadError((err && err.message) || 'خطا در بارگذاری بانک مراکز');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(
    function () {
      loadCenters();
    },
    [bankTab, isStudentBestAudience],
  );

  React.useEffect(
    function () {
      if (!isStudentBestAudience || typeof writeStudentCentersBankState !== 'function') return;
      writeStudentCentersBankState({
        listMode: listMode,
        rankingMetric: rankingMetric,
        bankTab: bankTab,
        advancedFilters: advancedFilters,
        personalizedApplied: personalizedApplied,
      });
    },
    [
      isStudentBestAudience,
      listMode,
      rankingMetric,
      bankTab,
      advancedFilters,
      personalizedApplied,
    ],
  );

  // در برترین مراکز: محدوده کل کشور (فیلترهای کشف را دست نزن)
  React.useEffect(
    function () {
      if (!isBestMode) return;
      if (bankTab !== 'nationwide') setBankTab('nationwide');
    },
    [isBestMode],
  );

  // فیلترهای خارج از سطح دسترسی را پاک کن (مثلاً مدیر نباید استان نگه دارد)
  React.useEffect(
    function () {
      setAdvancedFilters(function (prev) {
        var next = Object.assign({}, prev);
        var changed = false;
        if (!geoAccess.showProvince && next.province !== 'all') {
          next.province = 'all';
          changed = true;
        }
        if (!geoAccess.showRegion && next.region !== 'all') {
          next.region = 'all';
          changed = true;
        }
        if (!geoAccess.showSchool && next.school !== 'all') {
          next.school = 'all';
          changed = true;
        }
        return changed ? next : prev;
      });
      if (!geoAccess.showRegion) setRegionQuery('');
      if (!geoAccess.showSchool) setSchoolQuery('');
    },
    [geoAccess.showProvince, geoAccess.showRegion, geoAccess.showSchool],
  );

  React.useEffect(
    function () {
      if (!filtersMenuOpen) setOpenFilterFieldKey('');
    },
    [filtersMenuOpen],
  );

  React.useEffect(
    function () {
      if (!filtersMenuOpen && !sortMenuOpen) return undefined;
      function handleClickOutside(event) {
        var target = event.target;
        var filtersRoot = filtersMenuRef.current;
        var sortRoot = sortMenuRef.current;
        if (filtersMenuOpen && filtersRoot && target && !filtersRoot.contains(target)) {
          setFiltersMenuOpen(false);
        }
        if (sortMenuOpen && sortRoot && target && !sortRoot.contains(target)) {
          setSortMenuOpen(false);
        }
      }
      function handleEscape(event) {
        if (event.key !== 'Escape') return;
        if (openFilterFieldKey) {
          setOpenFilterFieldKey('');
          return;
        }
        setFiltersMenuOpen(false);
        setSortMenuOpen(false);
      }
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
      return function () {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('touchstart', handleClickOutside);
        document.removeEventListener('keydown', handleEscape);
      };
    },
    [filtersMenuOpen, sortMenuOpen, openFilterFieldKey],
  );

  function resetFilters() {
    setAdvancedSearch('');
    setAdvancedFilters(Object.assign({}, CENTERS_FILTER_DEFAULTS));
    setRegionQuery('');
    setSchoolQuery('');
    setListPage(1);
  }

  React.useEffect(
    function () {
      setListPage(1);
    },
    [
      advancedSearch,
      advancedFilters.gender,
      advancedFilters.locationScope,
      advancedFilters.orgType,
      advancedFilters.activityField,
      advancedFilters.performance,
      advancedFilters.province,
      advancedFilters.region,
      advancedFilters.school,
      advancedFilters.relatedToMe,
      advancedFilters.withSurvey,
      sortMode,
      bankTab,
      listMode,
      displayMode,
      listPageSize,
    ],
  );

  function selectBankTab(nextTab) {
    var key = nextTab === 'nationwide' ? 'nationwide' : 'school';
    if (key === bankTab) return;
    setBankTab(key);
    resetFilters();
  }

  function setProvinceFilterCascaded(next) {
    var v = next && next !== 'all' ? next : 'all';
    setAdvancedFilters(function (prev) {
      return Object.assign({}, prev, { province: v, region: 'all', school: 'all' });
    });
    setRegionQuery('');
    setSchoolQuery('');
  }

  function setRegionFilterCascaded(next) {
    var v = next && next !== 'all' ? next : 'all';
    setAdvancedFilters(function (prev) {
      return Object.assign({}, prev, { region: v, school: 'all' });
    });
    setSchoolQuery('');
  }

  function setSchoolFilterCascaded(next) {
    var v = next && next !== 'all' ? next : 'all';
    setAdvancedFilters(function (prev) {
      return Object.assign({}, prev, { school: v });
    });
  }

  function isGovernmentalOrg(orgType) {
    var t = String(orgType || '').toLowerCase();
    return t === 'governmental' || t === 'public';
  }

  function matchesOrgTypeFilter(center, filterValue) {
    if (filterValue === 'all') return true;
    if (filterValue === 'private') return center.orgType === 'private';
    if (filterValue === 'governmental') return isGovernmentalOrg(center.orgType);
    return center.orgType === filterValue;
  }

  function centerGenderBucket(center) {
    var raw = String(center.gender || '')
      .trim()
      .toLowerCase();
    if (!raw) return '';
    if (
      raw === 'female' ||
      raw === 'f' ||
      raw === '2' ||
      raw === 'girl' ||
      raw === 'girls' ||
      raw.indexOf('دختر') >= 0
    ) {
      return 'female';
    }
    if (
      raw === 'male' ||
      raw === 'm' ||
      raw === '1' ||
      raw === 'boy' ||
      raw === 'boys' ||
      raw.indexOf('پسر') >= 0
    ) {
      return 'male';
    }
    return '';
  }

  function centerLocationScopeBucket(center) {
    var raw = String(center.locationScope || '')
      .trim()
      .toLowerCase();
    if (!raw) return '';
    if (raw.indexOf('inside') >= 0 || raw === 'داخل' || raw.indexOf('داخل') >= 0) return 'inside';
    if (raw.indexOf('outside') >= 0 || raw === 'خارج' || raw.indexOf('خارج') >= 0) return 'outside';
    return '';
  }

  function matchesPerformanceFilter(center, filterValue) {
    if (!filterValue || filterValue === 'all') return true;
    var rating =
      center.averageRating == null || center.averageRating === ''
        ? null
        : Number(center.averageRating);
    var hasRating = rating != null && !isNaN(rating);
    var hasExperience = Number(center.approvedExperienceCount || 0) > 0;
    if (filterValue === 'unrated') return !hasRating;
    if (filterValue === 'withExperience') return hasExperience;
    if (filterValue === 'withoutExperience') return !hasExperience;
    if (!hasRating) return false;
    if (filterValue === 'excellent') return rating >= 4;
    if (filterValue === 'good') return rating >= 3 && rating < 4;
    if (filterValue === 'average') return rating >= 2 && rating < 3;
    if (filterValue === 'weak') return rating < 2;
    return true;
  }

  function centerHaystack(c) {
    return [
      c.name,
      c.activityField,
      c.province,
      c.region,
      c.school,
      c.schoolOrgPath,
      c.address,
      c.phone,
      c.orgType === 'private' ? 'خصوصی' : 'دولتی',
      centerGenderBucket(c) === 'female' ? 'دخترانه' : centerGenderBucket(c) === 'male' ? 'پسرانه' : '',
      centerLocationScopeBucket(c) === 'inside' ? 'داخل' : centerLocationScopeBucket(c) === 'outside' ? 'خارج' : '',
    ]
      .map(function (v) {
        return String(v || '')
          .trim()
          .toLowerCase();
      })
      .filter(Boolean)
      .join(' ');
  }

  var geoFilterOptions = React.useMemo(
    function () {
      var provinces = {};
      var regions = {};
      var schools = {};
      var provinceSelected =
        geoAccess.showProvince &&
        advancedFilters.province &&
        advancedFilters.province !== 'all'
          ? String(advancedFilters.province).trim()
          : '';
      var regionSelected =
        geoAccess.showRegion && advancedFilters.region && advancedFilters.region !== 'all'
          ? String(advancedFilters.region).trim()
          : '';
      centers.forEach(function (item) {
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
        if (regionSelected && r !== regionSelected) return;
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
      centers,
      advancedFilters.province,
      advancedFilters.region,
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
        return (
          String(o.label || '')
            .toLowerCase()
            .indexOf(q) >= 0
        );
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
        return (
          String(o.label || '')
            .toLowerCase()
            .indexOf(q) >= 0
        );
      });
    },
    [geoFilterOptions.schools, schoolQuery],
  );

  var provinceSelected =
    geoAccess.showProvince && advancedFilters.province && advancedFilters.province !== 'all'
      ? advancedFilters.province
      : '';
  var regionSelected =
    geoAccess.showRegion && advancedFilters.region && advancedFilters.region !== 'all'
      ? advancedFilters.region
      : '';

  var regionReady = geoAccess.showRegion && (!geoAccess.showProvince || !!provinceSelected);
  var schoolReady =
    geoAccess.showSchool &&
    (!geoAccess.showProvince || !!provinceSelected) &&
    (!geoAccess.showRegion || true);

  var regionSelectOptions = !geoAccess.showRegion
    ? [{ value: 'all', label: '—' }]
    : regionReady
      ? [{ value: 'all', label: geoAccess.showProvince ? 'همه منطقه‌های این استان' : 'همه منطقه‌ها' }].concat(
          visibleRegionOptions,
        )
      : [{ value: 'all', label: 'ابتدا استان را انتخاب کنید' }];

  var schoolSelectOptions = !geoAccess.showSchool
    ? [{ value: 'all', label: '—' }]
    : schoolReady
      ? [
          {
            value: 'all',
            label: regionSelected
              ? 'همه مدارس این منطقه'
              : geoAccess.showProvince
                ? 'همه مدارس این استان'
                : 'همه مدارس',
          },
        ].concat(visibleSchoolOptions)
      : [{ value: 'all', label: geoAccess.showProvince ? 'ابتدا استان را انتخاب کنید' : 'همه مدارس' }];

  var filtered = React.useMemo(
    function () {
      var needle = String(advancedSearch || '')
        .trim()
        .toLowerCase();
      return centers.filter(function (c) {
        if (
          advancedFilters.activityField !== 'all' &&
          String(c.activityField || '').trim() !== String(advancedFilters.activityField || '').trim()
        ) {
          return false;
        }
        if (!matchesOrgTypeFilter(c, advancedFilters.orgType)) {
          return false;
        }
        if (advancedFilters.gender !== 'all') {
          if (centerGenderBucket(c) !== advancedFilters.gender) return false;
        }
        if (advancedFilters.locationScope !== 'all') {
          if (centerLocationScopeBucket(c) !== advancedFilters.locationScope) return false;
        }
        if (geoAccess.showProvince && advancedFilters.province !== 'all') {
          if (String(c.province || '') !== String(advancedFilters.province)) return false;
        }
        if (geoAccess.showRegion && advancedFilters.region !== 'all') {
          if (String(c.region || '') !== String(advancedFilters.region)) return false;
        }
        if (geoAccess.showSchool && advancedFilters.school !== 'all') {
          var schoolKey = String(c.schoolOrgPath || c.school || '');
          if (schoolKey !== String(advancedFilters.school)) return false;
        }
        if (!matchesPerformanceFilter(c, advancedFilters.performance)) {
          return false;
        }
        if (isBestMode && advancedFilters.relatedToMe === 'yes') {
          var majorLabel =
            typeof resolveStudentMajorLabel === 'function' ? resolveStudentMajorLabel(user) : '';
          if (
            !(typeof centerMatchesStudentMajor === 'function'
              ? centerMatchesStudentMajor(c, majorLabel)
              : false)
          ) {
            return false;
          }
        }
        if (isBestMode && advancedFilters.withSurvey === 'yes') {
          var resp =
            typeof surveyRespondentCount === 'function' ? surveyRespondentCount(c) : 0;
          if (!(resp > 0)) return false;
        }
        if (!isBestMode && needle && centerHaystack(c).indexOf(needle) < 0) return false;
        return true;
      });
    },
    [
      centers,
      advancedSearch,
      advancedFilters,
      geoAccess.showProvince,
      geoAccess.showRegion,
      geoAccess.showSchool,
      isBestMode,
      user,
    ],
  );

  var filteredSorted = React.useMemo(
    function () {
      var dir = sortMode === 'ratingAsc' ? 1 : -1;
      return filtered.slice().sort(function (a, b) {
        var ra =
          a.averageRating == null || a.averageRating === '' ? null : Number(a.averageRating);
        var rb =
          b.averageRating == null || b.averageRating === '' ? null : Number(b.averageRating);
        var aHas = ra != null && !isNaN(ra);
        var bHas = rb != null && !isNaN(rb);
        if (!aHas && !bHas) return 0;
        if (!aHas) return 1;
        if (!bHas) return -1;
        if (ra === rb) {
          return String(a.name || '').localeCompare(String(b.name || ''), 'fa', {
            numeric: true,
            sensitivity: 'base',
          });
        }
        return ra > rb ? dir : -dir;
      });
    },
    [filtered, sortMode],
  );

  var centersListTotalPages = Math.max(1, Math.ceil(filteredSorted.length / listPageSize) || 1);
  var listSafePage = Math.min(Math.max(1, listPage), centersListTotalPages);
  var centersPageStart = (listSafePage - 1) * listPageSize;
  var centersPageRows = filteredSorted.slice(centersPageStart, centersPageStart + listPageSize);

  var rankedTop10 = React.useMemo(
    function () {
      if (!isBestMode || typeof topRankedCenters !== 'function') return [];
      // ۱۰ برتر بر اساس معیار انتخاب‌شده، روی نتیجهٔ فیلترها
      return topRankedCenters(filtered, rankingMetric, TOP_CENTERS_LIMIT);
    },
    [isBestMode, filtered, rankingMetric],
  );

  var metricOptions =
    typeof rankingMetricOptions === 'function'
      ? rankingMetricOptions()
      : [{ key: 'overall', label: 'امتیاز کلی' }];
  var rankingSelectedLabel =
    typeof rankingMetricLabel === 'function'
      ? rankingMetricLabel(rankingMetric)
      : metricOptions.reduce(function (acc, opt) {
          return String(opt.key) === String(rankingMetric) ? opt.label : acc;
        }, 'امتیاز کلی');
  var sortSelectedLabel = CENTERS_SORT_OPTIONS.reduce(function (acc, opt) {
    return opt.key === sortMode ? opt.label : acc;
  }, CENTERS_SORT_OPTIONS[0].label);

  var studentMajorLabel =
    typeof resolveStudentMajorLabel === 'function' ? resolveStudentMajorLabel(user) : '';
  var studentRegionLabel =
    typeof resolveStudentRegionLabel === 'function' ? resolveStudentRegionLabel(user) : '';
  var studentActivityGuess =
    typeof guessActivityFieldFromMajor === 'function'
      ? guessActivityFieldFromMajor(studentMajorLabel)
      : '';

  var activeFilterCount = React.useMemo(
    function () {
      var n = 0;
      if (!isBestMode && String(advancedSearch || '').trim()) n += 1;
      Object.keys(advancedFilters).forEach(function (key) {
        if (key === 'withSurvey' || key === 'relatedToMe') return;
        if (advancedFilters[key] !== 'all') n += 1;
      });
      return n;
    },
    [advancedSearch, advancedFilters, isBestMode],
  );

  var activeSelectFilterCount = React.useMemo(
    function () {
      var n = 0;
      var keys = isBestMode
        ? ['activityField', 'province', 'region']
        : Object.keys(advancedFilters);
      keys.forEach(function (key) {
        // فلگ‌های داخلی کشف (برترین مراکز) — در UI فیلتر school/all نیستند
        if (key === 'withSurvey' || key === 'relatedToMe') return;
        if (advancedFilters[key] !== 'all') n += 1;
      });
      return n;
    },
    [advancedFilters, isBestMode],
  );

  var filterChipMeta = [
    { key: 'gender', label: 'جنسیت' },
    { key: 'locationScope', label: 'موقعیت' },
    { key: 'orgType', label: 'نوع' },
    { key: 'activityField', label: 'حوزه' },
    { key: 'performance', label: 'عملکرد' },
  ]
    .concat(geoAccess.showProvince ? [{ key: 'province', label: 'استان' }] : [])
    .concat(geoAccess.showRegion ? [{ key: 'region', label: 'منطقه' }] : [])
    .concat(!isBestMode && geoAccess.showSchool ? [{ key: 'school', label: 'مدرسه' }] : []);

  function filterChipLabel(key, value) {
    if (key === 'orgType') {
      if (value === 'private') return 'خصوصی';
      if (value === 'governmental') return 'دولتی';
      return value;
    }
    if (key === 'gender') {
      if (value === 'female') return 'دخترانه';
      if (value === 'male') return 'پسرانه';
      return value;
    }
    if (key === 'locationScope') {
      if (value === 'inside') return 'داخل';
      if (value === 'outside') return 'خارج';
      return value;
    }
    if (key === 'relatedToMe') {
      return value === 'yes' ? 'فقط مرتبط با رشته من' : value;
    }
    if (key === 'withSurvey') {
      return value === 'yes' ? 'فقط دارای ارزیابی' : value;
    }
    if (key === 'school') {
      return (geoFilterOptions.schools || []).reduce(function (acc, o) {
        return String(o.value) === String(value) ? o.label : acc;
      }, value);
    }
    if (key === 'performance') {
      return CENTERS_FILTER_PERFORMANCE_OPTIONS.reduce(function (acc, o) {
        return String(o.value) === String(value) ? o.label : acc;
      }, value);
    }
    return value;
  }

  var stats = React.useMemo(
    function () {
      var privateCount = centers.filter(function (c) {
        return c.orgType === 'private';
      }).length;
      var withExp = centers.filter(function (c) {
        return Number(c.approvedExperienceCount || 0) > 0;
      }).length;
      // KPI روی کل قلمرو بارگذاری‌شده (نه فقط صفحهٔ فعلی pagination)
      var total = Math.max(Number(scopeTotal) || 0, centers.length);
      return {
        total: total,
        privateCount: privateCount,
        publicCount: Math.max(0, centers.length - privateCount),
        withExp: withExp,
        withoutExp: Math.max(0, centers.length - withExp),
      };
    },
    [centers, scopeTotal],
  );

  var activityFieldOptions = React.useMemo(
    function () {
      var seen = {};
      var out = [];
      CENTERS_FILTER_ACTIVITY_OPTIONS.forEach(function (f) {
        var v = String(f || '').trim();
        if (!v || seen[v]) return;
        seen[v] = true;
        out.push(v);
      });
      centers.forEach(function (c) {
        var v = String((c && c.activityField) || '').trim();
        if (!v || seen[v]) return;
        seen[v] = true;
        out.push(v);
      });
      return out.sort(function (a, b) {
        return String(a).localeCompare(String(b), 'fa', { numeric: true, sensitivity: 'base' });
      });
    },
    [centers],
  );

  var advancedFilterFields = [
    {
      key: 'gender',
      label: 'جنسیت',
      type: 'select',
      value: advancedFilters.gender,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'female', label: 'دخترانه' },
        { value: 'male', label: 'پسرانه' },
      ],
    },
    {
      key: 'locationScope',
      label: 'موقعیت مرکز',
      type: 'select',
      value: advancedFilters.locationScope,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'inside', label: 'داخل' },
        { value: 'outside', label: 'خارج' },
      ],
    },
    {
      key: 'orgType',
      label: 'نوع مرکز',
      type: 'select',
      value: advancedFilters.orgType,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'private', label: 'خصوصی' },
        { value: 'governmental', label: 'دولتی' },
      ],
    },
    {
      key: 'activityField',
      label: 'حوزه فعالیت',
      type: 'select',
      value: advancedFilters.activityField,
      options: [{ value: 'all', label: 'همه حوزه‌ها' }].concat(
        activityFieldOptions.map(function (f) {
          return { value: f, label: f };
        }),
      ),
    },
    {
      key: 'performance',
      label: 'بر اساس عملکرد',
      type: 'select',
      value: advancedFilters.performance,
      options: [{ value: 'all', label: 'همه' }].concat(CENTERS_FILTER_PERFORMANCE_OPTIONS),
    },
  ];

  if (geoAccess.showProvince) {
    advancedFilterFields.push({
      key: 'province',
      label: 'استان',
      type: 'select',
      value: advancedFilters.province,
      options: [{ value: 'all', label: 'همه استان‌ها' }].concat(geoFilterOptions.provinces),
    });
  }
  if (geoAccess.showRegion) {
    advancedFilterFields.push({
      key: 'region',
      label: 'منطقه',
      type: 'select',
      value: advancedFilters.region,
      options: regionSelectOptions,
      disabled: geoAccess.showProvince && !provinceSelected,
      searchValue: regionQuery,
      searchPlaceholder: 'جست‌وجوی منطقه…',
      onSearchChange: setRegionQuery,
    });
  }
  if (geoAccess.showSchool) {
    advancedFilterFields.push({
      key: 'school',
      label: 'مدرسه',
      type: 'select',
      value: advancedFilters.school,
      options: schoolSelectOptions,
      disabled: geoAccess.showProvince && !provinceSelected,
      searchValue: schoolQuery,
      searchPlaceholder: 'جست‌وجوی مدرسه…',
      onSearchChange: setSchoolQuery,
    });
  }

  // فیلترهای مخصوص «برترین مراکز»: حوزه فعالیت + جغرافیا
  var bestModeFilterFields = [
    {
      key: 'activityField',
      label: 'حوزه فعالیت',
      type: 'select',
      value: advancedFilters.activityField,
      options: [{ value: 'all', label: 'همه حوزه‌ها' }].concat(
        activityFieldOptions.map(function (f) {
          return { value: f, label: f };
        }),
      ),
    },
  ];
  if (geoAccess.showProvince) {
    bestModeFilterFields.push({
      key: 'province',
      label: 'استان',
      type: 'select',
      value: advancedFilters.province,
      options: [{ value: 'all', label: 'همه استان‌ها' }].concat(geoFilterOptions.provinces),
    });
  }
  if (geoAccess.showRegion) {
    bestModeFilterFields.push({
      key: 'region',
      label: 'منطقه',
      type: 'select',
      value: advancedFilters.region,
      options: regionSelectOptions,
      disabled: geoAccess.showProvince && !provinceSelected,
      searchValue: regionQuery,
      searchPlaceholder: 'جست‌وجوی منطقه…',
      onSearchChange: setRegionQuery,
    });
  }

  function openCreateForm() {
    setCatalogForm({ open: true, mode: 'create', initial: null });
  }

  function openEditForm(c) {
    setCatalogForm({
      open: true,
      mode: 'edit',
      initial: {
        id: c.id,
        name: c.name,
        orgType: c.orgType,
        activityField: c.activityField,
        province: c.province,
        region: c.region,
        address: c.address,
        phone: c.phone,
        supervisorFirstName: c.supervisorFirstName,
        supervisorLastName: c.supervisorLastName,
        supervisorRole: c.supervisorRole,
        supervisorPhone: c.supervisorPhone,
        capacityTotal: c.capacityTotal,
      },
    });
  }

  function closeCatalogForm() {
    if (catalogBusy) return;
    setCatalogForm({ open: false, mode: 'create', initial: null });
  }

  function submitCatalogForm(payload) {
    if (typeof window === 'undefined' || !window.WorkplacesApi) return;
    setCatalogBusy(true);
    var p =
      catalogForm.mode === 'edit' && catalogForm.initial && catalogForm.initial.id
        ? window.WorkplacesApi.update(catalogForm.initial.id, payload)
        : window.WorkplacesApi.create(payload);
    p.then(function () {
      closeCatalogForm();
      loadCenters();
      if (typeof Toast !== 'undefined' && Toast.success) {
        Toast.success(
          catalogForm.mode === 'edit'
            ? 'مشخصات مرکز با موفقیت به‌روزرسانی شد.'
            : 'مرکز جدید با موفقیت به بانک مراکز اضافه شد.',
        );
      }
    })
      .catch(function (err) {
        if (typeof Toast !== 'undefined' && Toast.error) {
          Toast.error((err && err.message) || 'خطا در ذخیره مرکز');
        }
      })
      .finally(function () {
        setCatalogBusy(false);
      });
  }

  function toggleCenterStatus(c, e) {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!c || !c.id || statusBusyId) return;
    var currentActive = String(c.status || '').toLowerCase() === 'active';
    var nextAction = currentActive ? 'deactivate' : 'activate';
    var confirmMsg = currentActive
      ? 'آیا از غیرفعال‌سازی این مرکز اطمینان دارید؟ مرکز غیرفعال در ثبت محل کارورزی هنرجویان قابل انتخاب نخواهد بود.'
      : 'آیا از فعال‌سازی مجدد این مرکز اطمینان دارید؟';
    if (!window.confirm(confirmMsg)) return;

    setStatusBusyId(c.id);
    window.WorkplacesApi.setStatus(c.id, nextAction)
      .then(function () {
        if (typeof Toast !== 'undefined' && Toast.success) {
          Toast.success(
            currentActive
              ? 'مرکز با موفقیت غیرفعال شد.'
              : 'مرکز با موفقیت مجدداً فعال شد.',
          );
        }
        loadCenters();
      })
      .catch(function (err) {
        if (typeof Toast !== 'undefined' && Toast.error) {
          Toast.error((err && err.message) || 'خطا در تغییر وضعیت مرکز');
        }
      })
      .finally(function () {
        setStatusBusyId('');
      });
  }

  function statusBadge(c) {
    var active = String(c.status || '').toLowerCase() === 'active';
    return React.createElement(
      Badge,
      { variant: active ? 'success' : 'warning' },
      active ? 'فعال' : 'غیرفعال',
    );
  }

  function manageActions(c) {
    if (!canManage) return null;
    var isActive = String(c.status || '').toLowerCase() === 'active';
    var isBusy = statusBusyId === c.id;
    return React.createElement(
      'div',
      {
        className: 'mt-2 flex flex-wrap gap-2',
        onClick: function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
        },
      },
      React.createElement(
        Btn,
        {
          size: 'sm',
          variant: 'secondary',
          icon: 'edit',
          title: 'ویرایش مشخصات مرکز',
          onClick: function (e) {
            if (e && e.stopPropagation) e.stopPropagation();
            openEditForm(c);
          },
        },
        'ویرایش',
      ),
      React.createElement(
        Btn,
        {
          size: 'sm',
          variant: isActive ? 'outline' : 'success',
          icon: isBusy ? 'sync' : isActive ? 'block' : 'check_circle',
          disabled: isBusy,
          title: isActive ? 'غیرفعال‌سازی این مرکز' : 'فعال‌سازی مجدد این مرکز',
          className:
            (isActive
              ? 'border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-100 hover:border-amber-400 '
              : '') + (isBusy ? 'animate-pulse' : ''),
          onClick: function (e) {
            toggleCenterStatus(c, e);
          },
        },
        isBusy ? '…' : isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی',
      ),
    );
  }

  function openDetail(c) {
    if (isStudentBestAudience && typeof writeStudentCentersBankState === 'function') {
      writeStudentCentersBankState({
        listMode: listMode,
        rankingMetric: rankingMetric,
        bankTab: bankTab,
        advancedFilters: advancedFilters,
        personalizedApplied: personalizedApplied,
      });
    }
    Actions.navigate('centers-detail', { id: c.id });
  }

  function openExperiences(c, e) {
    if (e && e.stopPropagation) e.stopPropagation();
    if (e && e.preventDefault) e.preventDefault();
    if (isStudentBestAudience && typeof writeStudentCentersBankState === 'function') {
      writeStudentCentersBankState({
        listMode: listMode,
        rankingMetric: rankingMetric,
        bankTab: bankTab,
        advancedFilters: advancedFilters,
        personalizedApplied: personalizedApplied,
      });
    }
    Actions.navigate('centers-detail', { id: c.id, tab: 'experiences' });
  }

  function experienceCountOf(c) {
    var n = Number(c && c.approvedExperienceCount);
    return isNaN(n) || n < 0 ? 0 : n;
  }

  /** اکشن ثانویه مشاهده تجربیات — جدا از ستون امتیاز */
  function renderExperienceAccess(c) {
    var count = experienceCountOf(c);
    if (count > 0) {
      return React.createElement(
        'div',
        {
          className: 'flex flex-col items-start gap-0.5',
          onClick: function (e) {
            if (e && e.stopPropagation) e.stopPropagation();
          },
        },
        React.createElement(
          'span',
          { className: 'text-xs font-semibold tabular-nums text-slate-800' },
          fa(count) + ' تجربه',
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            className:
              'text-right text-xs font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline focus-ring',
            title: 'مشاهده تجربیات این مرکز',
            onClick: function (e) {
              openExperiences(c, e);
            },
          },
          'مشاهده تجربیات',
        ),
      );
    }
    return React.createElement(
      'span',
      { className: 'text-[11px] text-slate-400' },
      'هنوز تجربه‌ای ثبت نشده',
    );
  }

  function selectListMode(nextMode) {
    var key =
      nextMode === 'best' ? 'best' : nextMode === 'school' ? 'school' : 'all';
    if (key === listMode) return;
    setListMode(key);
    setFiltersMenuOpen(false);
    setSortMenuOpen(false);
    if (key === 'best') {
      setPersonalizedApplied(true);
      setAdvancedSearch('');
      setBankTab('nationwide');
      setAdvancedFilters(function () {
        return Object.assign({}, CENTERS_FILTER_DEFAULTS, { withSurvey: 'yes' });
      });
    } else if (key === 'school') {
      setBankTab('school');
      // ترک برترین: فلگ داخلی withSurvey را پاک کن تا بج فیلتر «۱» نماند
      resetFilters();
      setPersonalizedApplied(false);
    } else {
      setBankTab('nationwide');
      resetFilters();
      setPersonalizedApplied(false);
    }
    if (typeof Actions !== 'undefined' && typeof Actions.navigate === 'function') {
      Actions.navigate(
        'centers',
        key === 'all' ? {} : { listMode: key },
      );
    }
  }

  function formatSurveyScoreParts(score) {
    if (score == null || isNaN(Number(score))) {
      return { num: '—', sep: 'از', den: '۴' };
    }
    return { num: fa(Number(score)), sep: 'از', den: fa(4) };
  }

  function formatSurveyScore(score) {
    if (score == null || isNaN(Number(score))) return '—';
    return fa(Number(score)) + ' از ' + fa(4);
  }

  function orgTypeLabel(orgType) {
    return orgType === 'private' ? 'خصوصی' : 'دولتی';
  }

  function ratingText(c) {
    if (c.averageRating == null) return 'بدون امتیاز';
    return fa(c.averageRating);
  }

  function centerStatusTone(c) {
    return String(c.status || '').toLowerCase() === 'active' ? 'success' : 'warning';
  }

  function renderCentersTableActions(c) {
    var isActive = String(c.status || '').toLowerCase() === 'active';
    var isBusy = statusBusyId === c.id;
    var buttons = [
      React.createElement(ClassificationIconBtn, {
        key: 'view',
        icon: 'visibility',
        label: 'جزئیات',
        tone: 'info',
        onClick: function () {
          openDetail(c);
        },
      }),
    ];
    if (canManage) {
      buttons.push(
        React.createElement(ClassificationIconBtn, {
          key: 'edit',
          icon: 'edit',
          label: 'ویرایش',
          tone: 'primary',
          onClick: function () {
            openEditForm(c);
          },
        }),
        React.createElement(ClassificationIconBtn, {
          key: 'toggle',
          icon: isBusy ? 'progress_activity' : isActive ? 'block' : 'check_circle',
          label: isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی',
          tone: isActive ? 'warning' : 'success',
          disabled: isBusy,
          onClick: function (e) {
            toggleCenterStatus(c, e);
          },
        }),
      );
    }
    return React.createElement('div', { className: 'clsf-row-actions' }, buttons);
  }

  function renderCentersClsfTable(list, startIndex) {
    var base = Number(startIndex) || 0;
    return React.createElement(
      'div',
      { className: 'clsf-table-wrap clsf-table-wrap--paged' },
      React.createElement(
        'div',
        { className: 'clsf-table-scroll' },
        React.createElement(
          'table',
          { className: 'clsf-table clsf-table--compact' },
          React.createElement(
            'thead',
            null,
            React.createElement(
              'tr',
              null,
              React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
              React.createElement('th', null, 'نام مرکز'),
              React.createElement('th', null, 'حوزه فعالیت'),
              React.createElement('th', null, 'نوع'),
              React.createElement('th', null, 'استان / منطقه'),
              React.createElement('th', { className: 'clsf-col-count' }, 'امتیاز'),
              React.createElement('th', null, 'تجربیات'),
              canManage
                ? React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت')
                : null,
              React.createElement('th', { className: 'clsf-col-actions' }, 'عملیات'),
            ),
          ),
          React.createElement(
            'tbody',
            null,
            list.map(function (c, i) {
              var rowNo = base + i + 1;
              var locationLabel =
                (c.province || '—') + (c.region ? ' — ' + c.region : '');
              var isActive = String(c.status || '').toLowerCase() === 'active';
              return React.createElement(
                'tr',
                { key: c.id },
                React.createElement('td', { className: 'clsf-row-num' }, fa(rowNo)),
                React.createElement(
                  'td',
                  { className: 'clsf-cell-title', title: c.name || '' },
                  React.createElement(
                    'button',
                    {
                      type: 'button',
                      className: 'clsf-name-btn truncate',
                      onClick: function () {
                        openDetail(c);
                      },
                    },
                    display(c.name),
                  ),
                ),
                React.createElement(
                  'td',
                  {
                    className: 'clsf-cell-clip',
                    title: c.activityField || '',
                  },
                  React.createElement(
                    'div',
                    { className: 'truncate' },
                    display(c.activityField || '—'),
                  ),
                ),
                React.createElement(
                  'td',
                  { className: 'whitespace-nowrap' },
                  orgTypeLabel(c.orgType),
                ),
                React.createElement(
                  'td',
                  {
                    className: 'clsf-cell-clip',
                    title: locationLabel,
                  },
                  React.createElement('div', { className: 'truncate' }, display(locationLabel)),
                ),
                React.createElement(
                  'td',
                  { className: 'clsf-col-count whitespace-nowrap' },
                  ratingText(c),
                ),
                React.createElement(
                  'td',
                  { className: 'clsf-cell-clip' },
                  isCentersRedesign
                    ? renderExperienceAccess(c)
                    : React.createElement(
                        'span',
                        { className: 'tabular-nums' },
                        fa(c.approvedExperienceCount || 0),
                      ),
                ),
                canManage
                  ? React.createElement(
                      'td',
                      { className: 'clsf-col-status' },
                      React.createElement(
                        ClassificationStatusTag,
                        { tone: centerStatusTone(c) },
                        isActive ? 'فعال' : 'غیرفعال',
                      ),
                    )
                  : null,
                React.createElement(
                  'td',
                  { className: 'clsf-col-actions' },
                  renderCentersTableActions(c),
                ),
              );
            }),
          ),
        ),
      ),
      React.createElement(ClassificationTablePager, {
        total: filteredSorted.length,
        page: listSafePage,
        pageSize: listPageSize,
        pageSizes: [10, 20, 30, 50, 100],
        onPageChange: setListPage,
        onPageSizeChange: function (size) {
          setListPageSize(size);
          setListPage(1);
        },
      }),
    );
  }

  function renderCentersCollection(list, startIndex) {
    if (displayMode === 'table') {
      return renderCentersClsfTable(list, startIndex);
    }
    return React.createElement(
      'div',
      { className: 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3' },
      list.map(renderCard),
    );
  }

  function renderCard(c) {
    var locationLine =
      display(c.province || '—') + (c.region ? ' — ' + display(c.region) : '');
    return React.createElement(
      'div',
      {
        key: c.id,
        className:
          'rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-sm transition-colors hover:border-[var(--role-300)] cursor-pointer',
        onClick: function () {
          openDetail(c);
        },
        role: 'button',
        tabIndex: 0,
        onKeyDown: function (e) {
          if (e.key === 'Enter' || e.key === ' ') openDetail(c);
        },
      },
      React.createElement(
        'div',
        { className: 'flex items-start justify-between gap-2' },
        React.createElement(
          'div',
          { className: 'min-w-0' },
          React.createElement(
            'h3',
            { className: 'truncate text-sm font-bold text-slate-900' },
            c.name,
          ),
          React.createElement(
            'p',
            { className: 'mt-0.5 truncate text-xs text-slate-500' },
            display(c.activityField || '—'),
          ),
        ),
        React.createElement(
          'div',
          { className: 'flex shrink-0 items-center gap-1.5' },
          canManage ? statusBadge(c) : null,
          React.createElement(
            Badge,
            { variant: c.orgType === 'private' ? 'primary' : 'default' },
            orgTypeLabel(c.orgType),
          ),
        ),
      ),
      React.createElement(
        'div',
        { className: 'mt-2 flex items-start justify-between gap-3' },
        React.createElement(Stars, { rating: c.averageRating, total: c.totalRatings }),
        isCentersRedesign
          ? renderExperienceAccess(c)
          : React.createElement(
              'span',
              { className: 'shrink-0 text-[11px] font-medium tabular-nums text-slate-500' },
              fa(c.approvedExperienceCount || 0) + ' تجربه',
            ),
      ),
      React.createElement(
        'div',
        {
          className:
            'mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-500',
        },
        React.createElement(
          'span',
          { className: 'inline-flex min-w-0 items-center gap-1' },
          React.createElement(
            'span',
            { className: 'material-symbols-outlined text-[14px] leading-none text-slate-400' },
            'location_on',
          ),
          React.createElement('span', { className: 'truncate' }, locationLine),
        ),
      ),
      manageActions(c),
    );
  }

  function renderRankedCard(c, rankIndex) {
    var metricScore =
      typeof surveyScoreForMetric === 'function'
        ? surveyScoreForMetric(c, rankingMetric)
        : null;
    var overallScore =
      typeof surveyScoreForMetric === 'function' ? surveyScoreForMetric(c, 'overall') : null;
    var responses =
      typeof surveyRespondentCount === 'function' ? surveyRespondentCount(c) : 0;
    var isTop3 = rankIndex < 3;
    var locationLine = [c.province, c.region].filter(Boolean).map(display).join('، ') || '—';
    var primaryScore = metricScore != null ? metricScore : overallScore;
    var primaryParts = formatSurveyScoreParts(primaryScore);
    var tone =
      typeof rankingSurveyScoreTone === 'function'
        ? rankingSurveyScoreTone(primaryScore)
        : { status: 'بدون داده', tone: 'muted' };

    return React.createElement(
      'article',
      {
        key: c.id,
        className: 'student-rank-card' + (isTop3 ? ' is-top' : ''),
      },
      React.createElement(
        'div',
        { className: 'student-rank-card__lead' },
        React.createElement(
          'div',
          {
            className: 'student-rank-card__rank',
            'aria-label': 'رتبه ' + (rankIndex + 1),
          },
          fa(rankIndex + 1),
        ),
        React.createElement(
          'div',
          { className: 'student-rank-card__identity' },
          React.createElement(
            'div',
            { className: 'student-rank-card__title-row' },
            React.createElement('h3', { className: 'student-rank-card__name' }, c.name),
            React.createElement(
              'div',
              { className: 'student-rank-card__tags' },
              c.activityField
                ? React.createElement(
                    'span',
                    { className: 'student-rank-card__field' },
                    display(c.activityField),
                  )
                : null,
              React.createElement(
                'span',
                { className: 'student-rank-card__type' },
                orgTypeLabel(c.orgType),
              ),
            ),
          ),
          React.createElement(
            'div',
            { className: 'student-rank-card__meta' },
            React.createElement(
              'span',
              { className: 'student-rank-card__loc' },
              React.createElement(
                'span',
                { className: 'material-symbols-outlined' },
                'location_on',
              ),
              locationLine,
            ),
          ),
        ),
      ),
      React.createElement(
        'div',
        { className: 'student-rank-card__score', dir: 'rtl' },
        React.createElement(
          'div',
          {
            className: 'student-rank-card__score-num',
            'aria-label': formatSurveyScore(primaryScore),
          },
          React.createElement('strong', null, primaryParts.num),
          React.createElement('span', { className: 'student-rank-card__score-sep' }, primaryParts.sep),
          React.createElement('em', null, primaryParts.den),
        ),
        React.createElement(
          'div',
          {
            className:
              'student-rank-card__status is-' +
              (tone.tone === 'good'
                ? 'good'
                : tone.tone === 'warn'
                  ? 'warn'
                  : tone.tone === 'bad'
                    ? 'bad'
                    : 'muted'),
          },
          tone.status,
        ),
        React.createElement(
          'div',
          { className: 'student-rank-card__score-trust' },
          responses > 0 ? 'بر اساس ' + fa(responses) + ' پاسخ' : 'بدون پاسخ ثبت‌شده',
        ),
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          className: 'student-rank-card__cta',
          onClick: function () {
            openDetail(c);
          },
        },
        'مشاهده جزئیات',
        React.createElement(
          'span',
          { className: 'material-symbols-outlined', 'aria-hidden': 'true' },
          'chevron_left',
        ),
      ),
    );
  }

  function renderBestModeContent() {
    if (loading) {
      return React.createElement(
        'div',
        { className: 'space-y-2', 'aria-busy': 'true', 'aria-label': 'در حال بارگذاری رتبه‌بندی' },
        [1, 2, 3, 4].map(function (n) {
          return React.createElement('div', {
            key: n,
            className: 'h-14 animate-pulse rounded-xl bg-slate-100',
          });
        }),
      );
    }
    if (loadError) {
      return React.createElement(EmptyState, {
        icon: 'error',
        title: 'خطا در بارگذاری',
        description: loadError,
        action: React.createElement(
          Btn,
          { variant: 'secondary', onClick: loadCenters },
          'تلاش مجدد',
        ),
      });
    }
    if (!filtered.length) {
      return React.createElement(EmptyState, {
        icon: 'filter_alt',
        title: 'نتیجه‌ای یافت نشد',
        description: 'شرایط را تغییر دهید تا مراکز بیشتری دیده شوند.',
      });
    }
    if (!rankedTop10.length) {
      return React.createElement(EmptyState, {
        icon: 'query_stats',
        title: 'مرکزی برای نمایش نیست',
        description: 'در این شرایط مرکزی برای رتبه‌بندی وجود ندارد.',
      });
    }
    return React.createElement(
      'div',
      { className: 'student-top-list' },
      rankedTop10.map(function (c, idx) {
        return renderRankedCard(c, idx);
      }),
    );
  }

  function renderListContent() {
    if (isBestMode) return renderBestModeContent();
    if (loading) {
      return React.createElement(
        'p',
        { className: 'py-8 text-center text-sm text-gray-500' },
        'در حال بارگذاری مراکز…',
      );
    }
    if (loadError) {
      return React.createElement(EmptyState, {
        icon: 'error',
        title: 'خطا در بارگذاری',
        description: loadError,
        action: React.createElement(
          Btn,
          { variant: 'secondary', onClick: loadCenters },
          'تلاش مجدد',
        ),
      });
    }
    if (!filteredSorted.length) {
      return React.createElement(EmptyState, {
        icon: 'business',
        title: 'مرکزی برای نمایش نیست',
        description: canManage
          ? 'هنوز مرکزی در قلمرو شما ثبت نشده — می‌توانید مرکز جدید اضافه کنید.'
          : 'فیلترها را تغییر دهید یا منتظر افزودن مرکز از مسیر تأیید محل باشید.',
        action: canManage
          ? React.createElement(Btn, { size: 'sm', icon: 'add', onClick: openCreateForm }, 'افزودن مرکز')
          : null,
      });
    }
    if (displayMode === 'table') {
      return renderCentersCollection(centersPageRows, centersPageStart);
    }
    return renderCentersCollection(filteredSorted, 0);
  }

  function renderFilterSelect(field) {
    var disabled = !!field.disabled;
    var showSearch = !disabled && typeof field.onSearchChange === 'function';
    var options = field.options || [];
    var selectValue = field.value == null ? 'all' : String(field.value);

    function applyFilterValue(next) {
      if (field.key === 'province') {
        setProvinceFilterCascaded(next);
      } else if (field.key === 'region') {
        setRegionFilterCascaded(next);
      } else if (field.key === 'school') {
        setSchoolFilterCascaded(next);
      } else {
        setAdvancedFilters(function (prev) {
          return Object.assign({}, prev, { [field.key]: next });
        });
      }
    }

    return React.createElement(
      'div',
      {
        key: field.key,
        className: 'space-y-1' + (field.className ? ' ' + field.className : ''),
      },
      React.createElement(
        'label',
        {
          className: 'text-[11px] font-semibold text-slate-600',
          htmlFor: 'centers-filter-' + field.key,
        },
        field.label,
      ),
      showSearch
        ? React.createElement('input', {
            type: 'text',
            value: field.searchValue || '',
            onChange: function (e) {
              field.onSearchChange(e.target.value);
            },
            placeholder: field.searchPlaceholder || 'جست‌وجو…',
            className:
              'mb-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700',
            'aria-label': field.searchPlaceholder || field.label,
          })
        : null,
      React.createElement(
        'select',
        {
          id: 'centers-filter-' + field.key,
          value: selectValue,
          disabled: disabled,
          onChange: function (e) {
            applyFilterValue(e.target.value);
          },
          className:
            'w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm ' +
            (disabled
              ? 'cursor-not-allowed bg-slate-50 text-slate-400'
              : 'bg-white text-slate-700'),
          title: field.label,
        },
        options.map(function (o) {
          return React.createElement(
            'option',
            { key: String(o.value || '__all_' + field.key), value: o.value },
            o.label,
          );
        }),
      ),
    );
  }

  function renderCentersFiltersPanel(fields, opts) {
    var options = opts || {};
    var showClear = options.showClear !== false && activeSelectFilterCount > 0;
    var onClear = typeof options.onClear === 'function' ? options.onClear : resetFilters;
    return React.createElement(
      'div',
      {
        className:
          'absolute left-0 z-30 mt-2 max-h-[75vh] w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-lg',
        dir: 'rtl',
      },
      React.createElement(
        'div',
        { className: 'mb-2 flex items-center justify-between gap-2' },
        React.createElement('p', { className: 'text-xs font-bold text-slate-800' }, 'فیلترها'),
        React.createElement(
          'button',
          {
            type: 'button',
            onClick: function () {
              setFiltersMenuOpen(false);
            },
            className: 'text-slate-400 hover:text-slate-600',
            'aria-label': 'بستن فیلترها',
          },
          React.createElement(
            'span',
            { className: 'material-symbols-outlined text-base' },
            'close',
          ),
        ),
      ),
      React.createElement(
        'div',
        { className: 'space-y-2.5' },
        (fields || []).map(renderFilterSelect),
      ),
      showClear
        ? React.createElement(
            'button',
            {
              type: 'button',
              onClick: function () {
                onClear();
                setFiltersMenuOpen(false);
              },
              className:
                'mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100',
            },
            React.createElement(
              'span',
              { className: 'material-symbols-outlined text-base leading-none' },
              'filter_alt_off',
            ),
            'پاک کردن فیلترها',
          )
        : null,
    );
  }

  // ——— UI هم‌سبک نتایج نظرسنجی (محتوا و منطق بانک مراکز حفظ شده) ———
  return React.createElement(
    'div',
    { className: 'dashboard-page space-y-5 fade-in' },
    typeof LegacyModuleReadOnlyBanner === 'function'
      ? React.createElement(LegacyModuleReadOnlyBanner, { route: 'centers', user: user })
      : null,

    React.createElement(
      'div',
      { className: 'flex flex-wrap items-start justify-between gap-3' },
      React.createElement(
        'div',
        { className: 'min-w-0' },
        React.createElement(
          'h1',
          { className: 'text-xl font-bold text-slate-900' },
          isBestMode
            ? 'برترین مراکز کارورزی'
            : isStudentBestAudience && listMode === 'school'
              ? 'مراکز مدارس'
              : isStudentBestAudience
                ? 'همه مراکز کارورزی'
                : 'بانک مراکز کارآموزی',
        ),
        !isStudentBestAudience
          ? React.createElement(
              'p',
              { className: 'mt-0.5 max-w-3xl text-xs leading-5 text-slate-500' },
              'فهرست مراکز ثبت‌شده — جزئیات، امتیاز و تجربیات تأییدشدهٔ هنرجویان',
            )
          : null,
      ),
      React.createElement(
        'div',
        { className: 'flex flex-wrap items-center gap-2' },
        canManage
          ? React.createElement(
              Btn,
              { size: 'sm', icon: 'add', onClick: openCreateForm },
              'افزودن مرکز',
            )
          : null,
        canReviewQueue
          ? React.createElement(
              Btn,
              {
                size: 'sm',
                icon: 'rate_review',
                variant: 'secondary',
                onClick: function () {
                  Actions.navigate('centers-experiences-queue');
                },
              },
              'مدیریت تجربیات',
            )
          : null,
        user &&
        [ROLES.MANAGER, ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].indexOf(user.role) >= 0
          ? React.createElement(
              Btn,
              {
                size: 'sm',
                icon: 'forum',
                variant: 'secondary',
                onClick: function () {
                  Actions.navigate('experiences-review');
                },
              },
              'تجربیات هنرجویان',
            )
          : null,
        isStudent
          ? React.createElement(
              Btn,
              {
                size: 'sm',
                icon: 'edit_note',
                variant: 'primary',
                onClick: openStudentExperienceEntry,
              },
              'ثبت تجربه',
            )
          : null,
      ),
    ),

    isStudentBestAudience
      ? React.createElement(
          'nav',
          {
            className: 'student-centers-subnav',
            'aria-label': 'زیربخش‌های بانک مراکز',
          },
          (typeof STUDENT_CENTERS_LIST_MODES !== 'undefined'
            ? STUDENT_CENTERS_LIST_MODES
            : [
                { key: 'school', label: 'مراکز مدارس' },
                { key: 'all', label: 'همه مراکز' },
                { key: 'best', label: 'برترین مراکز' },
              ]
          ).map(function (mode) {
            var active = listMode === mode.key;
            return React.createElement(
              'button',
              {
                key: mode.key,
                type: 'button',
                'aria-current': active ? 'page' : undefined,
                onClick: function () {
                  selectListMode(mode.key);
                },
                className: 'student-centers-subnav__link' + (active ? ' is-active' : ''),
              },
              mode.label,
            );
          }),
        )
      : null,

    !isStudentBestAudience
      ? React.createElement(
          'div',
          {
            className:
              'inline-flex w-full flex-wrap items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1 sm:w-auto',
            role: 'tablist',
            'aria-label': 'محدوده بانک مراکز',
          },
          CENTERS_BANK_TABS.map(function (tab) {
            var active = bankTab === tab.key;
            return React.createElement(
              'button',
              {
                key: tab.key,
                type: 'button',
                role: 'tab',
                'aria-selected': active ? 'true' : 'false',
                onClick: function () {
                  selectBankTab(tab.key);
                },
                className:
                  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition sm:flex-none ' +
                  (active
                    ? 'border border-[var(--role-300)] bg-white text-[var(--role-800)] shadow-sm'
                    : 'border border-transparent text-slate-500 hover:bg-white/80 hover:text-slate-700'),
              },
              React.createElement(
                'span',
                { className: 'material-symbols-outlined text-[18px] leading-none' },
                tab.key === 'nationwide' ? 'public' : 'school',
              ),
              tab.label,
            );
          }),
        )
      : null,

    !isBestMode
      ? React.createElement(
          'div',
          {
            className: 'grid grid-cols-2 gap-2 sm:grid-cols-4 lg:gap-3',
          },
          React.createElement(StatCard, {
            label: bankTab === 'nationwide' ? 'مراکز کشور' : 'مراکز این فهرست',
            value: fa(stats.total),
            icon: 'business',
            color: 'blue',
          }),
          React.createElement(StatCard, {
            label: 'خصوصی',
            value: fa(stats.privateCount),
            icon: 'storefront',
            color: 'purple',
          }),
          React.createElement(StatCard, {
            label: 'دولتی',
            value: fa(stats.publicCount),
            icon: 'account_balance',
            color: 'teal',
          }),
          React.createElement(StatCard, {
            label: 'دارای تجربه منتشرشده',
            value: fa(stats.withExp),
            icon: 'forum',
            color: 'green',
          }),
        )
      : null,

    isBestMode
      ? React.createElement(
          'div',
          { className: 'student-top-shell' },
          React.createElement(
            'div',
            { className: 'student-top-toolbar' },
            React.createElement(
              'div',
              { className: 'relative', ref: sortMenuRef },
              React.createElement(
                'button',
                {
                  type: 'button',
                  onClick: function () {
                    setSortMenuOpen(function (v) {
                      return !v;
                    });
                    setFiltersMenuOpen(false);
                  },
                  className:
                    'relative inline-flex h-9 max-w-full items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition ' +
                    (sortMenuOpen
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-sm'
                      : 'border-slate-200 bg-[var(--primary-soft)] text-[var(--primary)] hover:border-[var(--primary)]'),
                  title: 'رتبه‌بندی بر اساس: ' + rankingSelectedLabel,
                  'aria-label': 'رتبه‌بندی بر اساس: ' + rankingSelectedLabel,
                  'aria-expanded': sortMenuOpen ? 'true' : 'false',
                },
                React.createElement(
                  'span',
                  { className: 'material-symbols-outlined text-lg leading-none' },
                  'sort',
                ),
                React.createElement(
                  'span',
                  { className: 'inline-flex min-w-0 items-center gap-1' },
                  React.createElement('span', { className: 'shrink-0' }, 'رتبه‌بندی:'),
                  React.createElement(
                    'span',
                    { className: 'truncate font-bold' },
                    rankingSelectedLabel,
                  ),
                ),
              ),
              sortMenuOpen
                ? React.createElement(
                    'div',
                    {
                      className:
                        'absolute left-0 z-30 mt-2 max-h-[70vh] w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg',
                      dir: 'rtl',
                    },
                    metricOptions.map(function (opt) {
                      var active = String(rankingMetric) === String(opt.key);
                      return React.createElement(
                        'button',
                        {
                          key: opt.key,
                          type: 'button',
                          onClick: function () {
                            setRankingMetric(opt.key);
                            setSortMenuOpen(false);
                          },
                          className:
                            'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-xs font-semibold transition ' +
                            (active
                              ? 'bg-[var(--role-50)] text-[var(--role-800)]'
                              : 'text-slate-600 hover:bg-slate-50'),
                        },
                        opt.label,
                        active
                          ? React.createElement(
                              'span',
                              { className: 'material-symbols-outlined text-base leading-none' },
                              'check',
                            )
                          : null,
                      );
                    }),
                  )
                : null,
            ),
            React.createElement(
              'div',
              { className: 'relative', ref: filtersMenuRef },
              React.createElement(
                'button',
                {
                  type: 'button',
                  onClick: function () {
                    setFiltersMenuOpen(function (v) {
                      return !v;
                    });
                    setSortMenuOpen(false);
                  },
                  className:
                    'relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition ' +
                    (filtersMenuOpen || activeSelectFilterCount
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-sm'
                      : 'border-slate-200 bg-[var(--primary-soft)] text-[var(--primary)] hover:border-[var(--primary)]'),
                  title: 'فیلترها',
                  'aria-expanded': filtersMenuOpen ? 'true' : 'false',
                },
                React.createElement(
                  'span',
                  { className: 'material-symbols-outlined text-lg leading-none' },
                  'filter_alt',
                ),
                'فیلترها',
                activeSelectFilterCount
                  ? React.createElement(
                      'span',
                      {
                        className:
                          'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/25 px-1.5 text-[11px] font-bold',
                      },
                      fa(activeSelectFilterCount),
                    )
                  : null,
              ),
              filtersMenuOpen
                ? renderCentersFiltersPanel(bestModeFilterFields, {
                    onClear: function () {
                      resetFilters();
                      setAdvancedFilters(function (prev) {
                        return Object.assign({}, prev, { withSurvey: 'yes' });
                      });
                      setPersonalizedApplied(true);
                    },
                  })
                : null,
            ),
          ),
          renderBestModeContent(),
        )

      : null,

    !isBestMode
      ? React.createElement(
          'div',
          { className: 'space-y-3', ref: filtersMenuRef },
          React.createElement(
            'div',
            { className: 'flex w-full flex-wrap items-center justify-between gap-3' },
            React.createElement(
              'div',
              { className: 'relative w-72 min-w-0 shrink sm:w-96' },
              React.createElement(
                'span',
                {
                  className:
                    'pointer-events-none absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center text-slate-400',
                },
                React.createElement(
                  'span',
                  { className: 'material-symbols-outlined text-[18px] leading-none' },
                  'search',
                ),
              ),
              React.createElement('input', {
                type: 'text',
                value: advancedSearch,
                placeholder: 'جستجو کنید',
                onChange: function (e) {
                  setAdvancedSearch(e.target.value);
                },
                className:
                  'h-9 w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-3 pr-9 text-sm text-slate-700 outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-soft)]',
                'aria-label': 'جست‌وجو در بانک مراکز',
              }),
            ),
            React.createElement(
              'div',
              { className: 'flex shrink-0 flex-wrap items-center gap-2' },
              React.createElement(
                'div',
                {
                  className:
                    'inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50/80 p-0.5',
                  role: 'group',
                  'aria-label': 'نحوه نمایش',
                },
                CENTERS_DISPLAY_MODES.map(function (item) {
                  var active = displayMode === item.key;
                  return React.createElement(
                    'button',
                    {
                      key: item.key,
                      type: 'button',
                      title: item.label,
                      'aria-label': item.label,
                      'aria-pressed': active ? 'true' : 'false',
                      onClick: function () {
                        setDisplayMode(item.key);
                      },
                      className:
                        'inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors ' +
                        (active
                          ? 'border border-[var(--primary)] bg-white text-[var(--primary)] shadow-sm'
                          : 'border border-transparent text-slate-500 hover:bg-white/80 hover:text-slate-700'),
                    },
                    React.createElement(
                      'span',
                      { className: 'material-symbols-outlined text-[18px] leading-none' },
                      item.icon,
                    ),
                    React.createElement('span', { className: 'hidden sm:inline' }, item.label),
                  );
                }),
              ),
              React.createElement(
                'div',
                { className: 'relative', ref: sortMenuRef },
                React.createElement(
                  'button',
                  {
                    type: 'button',
                    onClick: function () {
                      setSortMenuOpen(function (v) {
                        return !v;
                      });
                      setFiltersMenuOpen(false);
                    },
                    className:
                      'relative inline-flex h-9 max-w-full items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition ' +
                      (sortMenuOpen
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-sm'
                        : 'border-slate-200 bg-[var(--primary-soft)] text-[var(--primary)] hover:border-[var(--primary)]'),
                    title: 'مرتب‌سازی: ' + sortSelectedLabel,
                    'aria-label': 'مرتب‌سازی: ' + sortSelectedLabel,
                    'aria-expanded': sortMenuOpen ? 'true' : 'false',
                  },
                  React.createElement(
                    'span',
                    { className: 'material-symbols-outlined text-lg leading-none' },
                    'sort',
                  ),
                  React.createElement(
                    'span',
                    { className: 'inline-flex min-w-0 items-center gap-1' },
                    React.createElement('span', { className: 'shrink-0' }, 'مرتب‌سازی:'),
                    React.createElement(
                      'span',
                      { className: 'truncate font-bold' },
                      sortSelectedLabel,
                    ),
                  ),
                ),
                sortMenuOpen
                  ? React.createElement(
                      'div',
                      {
                        className:
                          'absolute left-0 z-30 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg',
                        dir: 'rtl',
                      },
                      CENTERS_SORT_OPTIONS.map(function (opt) {
                        var active = sortMode === opt.key;
                        return React.createElement(
                          'button',
                          {
                            key: opt.key,
                            type: 'button',
                            onClick: function () {
                              setSortMode(opt.key);
                              setSortMenuOpen(false);
                            },
                            className:
                              'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-xs font-semibold transition ' +
                              (active
                                ? 'bg-[var(--role-50)] text-[var(--role-800)]'
                                : 'text-slate-600 hover:bg-slate-50'),
                          },
                          opt.label,
                          active
                            ? React.createElement(
                                'span',
                                { className: 'material-symbols-outlined text-base leading-none' },
                                'check',
                              )
                            : null,
                        );
                      }),
                    )
                  : null,
              ),
              React.createElement(
                'div',
                { className: 'relative' },
                React.createElement(
                  'button',
                  {
                    type: 'button',
                    onClick: function () {
                      setFiltersMenuOpen(function (v) {
                        return !v;
                      });
                      setSortMenuOpen(false);
                    },
                    className:
                      'relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition ' +
                      (filtersMenuOpen || activeSelectFilterCount
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-sm'
                        : 'border-slate-200 bg-[var(--primary-soft)] text-[var(--primary)] hover:border-[var(--primary)]'),
                    title: 'فیلترها',
                    'aria-expanded': filtersMenuOpen ? 'true' : 'false',
                  },
                  React.createElement(
                    'span',
                    { className: 'material-symbols-outlined text-lg leading-none' },
                    'filter_alt',
                  ),
                  'فیلترها',
                  activeSelectFilterCount
                    ? React.createElement(
                        'span',
                        {
                          className:
                            'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/25 px-1.5 text-[11px] font-bold',
                        },
                        fa(activeSelectFilterCount),
                      )
                    : null,
                ),
                filtersMenuOpen ? renderCentersFiltersPanel(advancedFilterFields) : null,
              ),
            ),
          ),
          activeFilterCount
            ? React.createElement(
                'div',
                { className: 'flex flex-wrap items-center gap-1.5' },
                String(advancedSearch || '').trim()
                  ? React.createElement(
                      'button',
                      {
                        type: 'button',
                        onClick: function () {
                          setAdvancedSearch('');
                        },
                        className:
                          'inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700',
                      },
                      'جستجو: ' + advancedSearch,
                      React.createElement(
                        'span',
                        { className: 'material-symbols-outlined text-sm' },
                        'close',
                      ),
                    )
                  : null,
                filterChipMeta.map(function (meta) {
                  var val = advancedFilters[meta.key];
                  if (!val || val === 'all') return null;
                  return React.createElement(
                    'button',
                    {
                      key: meta.key,
                      type: 'button',
                      onClick: function () {
                        if (meta.key === 'province') {
                          setProvinceFilterCascaded('all');
                          return;
                        }
                        if (meta.key === 'region') {
                          setRegionFilterCascaded('all');
                          return;
                        }
                        if (meta.key === 'school') {
                          setSchoolFilterCascaded('all');
                          return;
                        }
                        setAdvancedFilters(function (prev) {
                          return Object.assign({}, prev, { [meta.key]: 'all' });
                        });
                      },
                      className:
                        'inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700',
                    },
                    meta.label + ': ' + filterChipLabel(meta.key, val),
                    React.createElement(
                      'span',
                      { className: 'material-symbols-outlined text-sm' },
                      'close',
                    ),
                  );
                }),
              )
            : null,
          displayMode === 'table'
            ? renderListContent()
            : React.createElement(
                'div',
                { className: 'rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm' },
                renderListContent(),
              ),
        )
      : null,
    typeof WorkplaceCatalogFormModal !== 'undefined'
      ? React.createElement(WorkplaceCatalogFormModal, {
          open: catalogForm.open,
          mode: catalogForm.mode,
          initial: catalogForm.initial,
          busy: catalogBusy,
          currentUser: user,
          user: user,
          onClose: closeCatalogForm,
          onSubmit: submitCatalogForm,
        })
      : null,
  );
}
