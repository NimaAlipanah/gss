// ===================== REPORTS REVIEW — student-first (manager + expert hierarchy) =====================

function ReportsReviewPage() {
  var currentUser = useStore(function (s) {
    return s.currentUser;
  });
  var hashQuery = typeof getHashQueryParams === 'function' ? getHashQueryParams() : {};
  var initialStudentId = String(hashQuery.studentId || '').trim();

  var geoAccess =
    typeof resolveGeoFilterAccess === 'function'
      ? resolveGeoFilterAccess(currentUser)
      : { showProvince: false, showRegion: false, showSchool: false };
  var usesTerritoryHierarchy =
    !!(geoAccess.showProvince || geoAccess.showRegion || geoAccess.showSchool);
  var listRoute = usesTerritoryHierarchy ? 'reports-list' : 'reports-review';

  var [reports, setReports] = React.useState([]);
  var [loading, setLoading] = React.useState(true);
  var [selectedStudentId, setSelectedStudentId] = React.useState(initialStudentId);
  var [studentQuery, setStudentQuery] = React.useState('');
  var [listPage, setListPage] = React.useState(1);
  var [listPageSize, setListPageSize] = React.useState(10);
  var [reportsPage, setReportsPage] = React.useState(1);
  var [reportsPageSize, setReportsPageSize] = React.useState(10);
  var [provinceFilter, setProvinceFilter] = React.useState('');
  var [regionFilter, setRegionFilter] = React.useState('');
  var [schoolFilter, setSchoolFilter] = React.useState('');
  var [provinceOptions, setProvinceOptions] = React.useState([]);
  var [regionOptions, setRegionOptions] = React.useState([]);
  var [schoolOptions, setSchoolOptions] = React.useState([]);

  function reportProvincePath(r) {
    if (r && r.provincePath) return String(r.provincePath);
    if (typeof provincePathFromOrganPath === 'function') {
      return provincePathFromOrganPath(r && r.schoolOrgPath) || '';
    }
    if (window.OrgPathScope && window.OrgPathScope.provincePathFromOrganPath) {
      return window.OrgPathScope.provincePathFromOrganPath(r && r.schoolOrgPath) || '';
    }
    return '';
  }

  function reportRegionPath(r) {
    if (r && r.regionPath) return String(r.regionPath);
    if (typeof regionPathFromOrganPath === 'function') {
      return regionPathFromOrganPath(r && r.schoolOrgPath) || '';
    }
    if (window.OrgPathScope && window.OrgPathScope.regionPathFromOrganPath) {
      return window.OrgPathScope.regionPathFromOrganPath(r && r.schoolOrgPath) || '';
    }
    return '';
  }

  function reportSchoolPath(r) {
    return String((r && r.schoolOrgPath) || '');
  }

  function reload() {
    setLoading(true);
    return Actions.loadScopedDailyReports()
      .then(function (rows) {
        setReports(Array.isArray(rows) ? rows : []);
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'خطا در بارگذاری گزارشات', 'error');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(function () {
    reload();
  }, []);

  React.useEffect(
    function () {
      if (initialStudentId) setSelectedStudentId(initialStudentId);
    },
    [initialStudentId],
  );

  React.useEffect(
    function () {
      if (!usesTerritoryHierarchy) return undefined;
      var api = typeof OrganTerritoryApi !== 'undefined' ? OrganTerritoryApi : null;
      if (!api || typeof api.loadProvinces !== 'function') return undefined;
      var cancelled = false;
      if (geoAccess.showProvince) {
        api.loadProvinces().then(function (items) {
          if (!cancelled) setProvinceOptions(Array.isArray(items) ? items : []);
        });
      }
      return function () {
        cancelled = true;
      };
    },
    [usesTerritoryHierarchy, geoAccess.showProvince],
  );

  React.useEffect(
    function () {
      if (!usesTerritoryHierarchy || !geoAccess.showRegion) {
        setRegionOptions([]);
        return undefined;
      }
      var api = typeof OrganTerritoryApi !== 'undefined' ? OrganTerritoryApi : null;
      if (!api || typeof api.loadRegions !== 'function') return undefined;
      var parent =
        geoAccess.showProvince && provinceFilter
          ? provinceFilter
          : currentUser && (currentUser.provincePath || currentUser.path || '');
      if (!parent && geoAccess.showProvince) {
        setRegionOptions([]);
        return undefined;
      }
      var cancelled = false;
      api.loadRegions(parent || 'IR2O2').then(function (items) {
        if (!cancelled) setRegionOptions(Array.isArray(items) ? items : []);
      });
      return function () {
        cancelled = true;
      };
    },
    [
      usesTerritoryHierarchy,
      geoAccess.showRegion,
      geoAccess.showProvince,
      provinceFilter,
      currentUser && currentUser.provincePath,
      currentUser && currentUser.path,
    ],
  );

  React.useEffect(
    function () {
      if (!usesTerritoryHierarchy || !geoAccess.showSchool) {
        setSchoolOptions([]);
        return undefined;
      }
      var api = typeof OrganTerritoryApi !== 'undefined' ? OrganTerritoryApi : null;
      if (!api || typeof api.loadSchools !== 'function') return undefined;
      var parent = regionFilter;
      if (!parent && geoAccess.showRegion) {
        setSchoolOptions([]);
        return undefined;
      }
      if (!parent && !geoAccess.showRegion) {
        parent = currentUser && (currentUser.regionPath || currentUser.path || '');
      }
      if (!parent) {
        setSchoolOptions([]);
        return undefined;
      }
      var cancelled = false;
      api.loadSchools(parent).then(function (items) {
        if (!cancelled) setSchoolOptions(Array.isArray(items) ? items : []);
      });
      return function () {
        cancelled = true;
      };
    },
    [
      usesTerritoryHierarchy,
      geoAccess.showSchool,
      geoAccess.showRegion,
      regionFilter,
      currentUser && currentUser.regionPath,
      currentUser && currentUser.path,
    ],
  );

  function setProvinceFilterCascaded(next) {
    setProvinceFilter(next || '');
    setRegionFilter('');
    setSchoolFilter('');
    setSelectedStudentId('');
  }

  function setRegionFilterCascaded(next) {
    setRegionFilter(next || '');
    setSchoolFilter('');
    setSelectedStudentId('');
  }

  function setSchoolFilterCascaded(next) {
    setSchoolFilter(next || '');
    setSelectedStudentId('');
  }

  var regionReady = geoAccess.showRegion && (!geoAccess.showProvince || !!provinceFilter);
  var schoolReady =
    geoAccess.showSchool &&
    (!geoAccess.showProvince || !!provinceFilter) &&
    (!geoAccess.showRegion || !!regionFilter);
  var studentReady = !usesTerritoryHierarchy || !geoAccess.showSchool || !!schoolFilter;

  var scopedReports = React.useMemo(
    function () {
      return (reports || []).filter(function (r) {
        if (geoAccess.showProvince && provinceFilter) {
          if (reportProvincePath(r) !== String(provinceFilter)) return false;
        }
        if (geoAccess.showRegion && regionFilter) {
          if (reportRegionPath(r) !== String(regionFilter)) return false;
        }
        if (geoAccess.showSchool && schoolFilter) {
          if (reportSchoolPath(r) !== String(schoolFilter)) return false;
        }
        return true;
      });
    },
    [reports, provinceFilter, regionFilter, schoolFilter, geoAccess.showProvince, geoAccess.showRegion, geoAccess.showSchool],
  );

  var students = React.useMemo(
    function () {
      if (usesTerritoryHierarchy && !studentReady) return [];
      var map = {};
      scopedReports.forEach(function (r) {
        var sid = String(r.studentId || '');
        if (!sid) return;
        if (!map[sid]) {
          map[sid] = {
            id: sid,
            name: r.studentName || 'هنرجو',
            count: 0,
            lastDate: r.reportDate || '',
            commentCount: 0,
            className: r.className || '',
          };
        }
        map[sid].count += 1;
        map[sid].commentCount += Number(r.commentCount || 0) || 0;
        if (r.className) map[sid].className = r.className;
        if (String(r.reportDate || '') > String(map[sid].lastDate || '')) {
          map[sid].lastDate = r.reportDate;
        }
      });
      return Object.keys(map)
        .map(function (k) {
          return map[k];
        })
        .sort(function (a, b) {
          return String(a.name).localeCompare(String(b.name), 'fa');
        });
    },
    [scopedReports, usesTerritoryHierarchy, studentReady],
  );

  var filteredStudents = React.useMemo(
    function () {
      var q = String(studentQuery || '').trim();
      if (!q) return students;
      return students.filter(function (s) {
        return (
          String(s.name || '').indexOf(q) >= 0 ||
          String(s.className || '').indexOf(q) >= 0
        );
      });
    },
    [students, studentQuery],
  );

  var selectedStudent = students.find(function (s) {
    return String(s.id) === String(selectedStudentId);
  });

  var studentReports = React.useMemo(
    function () {
      if (!selectedStudentId) return [];
      return scopedReports
        .filter(function (r) {
          return String(r.studentId) === String(selectedStudentId);
        })
        .slice()
        .sort(function (a, b) {
          return String(b.reportDate || '').localeCompare(String(a.reportDate || ''));
        });
    },
    [scopedReports, selectedStudentId],
  );

  // KPI بالای صفحه = کل قلمرو بارگذاری‌شده (نه فیلتر سلسله‌مراتبی/جستجوی فعلی)
  var scopeStudentsCount = React.useMemo(
    function () {
      var map = {};
      (reports || []).forEach(function (r) {
        var sid = String(r.studentId || '');
        if (sid) map[sid] = true;
      });
      return Object.keys(map).length;
    },
    [reports],
  );
  var scopeReportsCount = (reports || []).length;
  var scopeCommentsCount = (reports || []).reduce(function (sum, r) {
    return sum + (Number(r.commentCount) || 0);
  }, 0);

  React.useEffect(
    function () {
      setListPage(1);
    },
    [studentQuery, provinceFilter, regionFilter, schoolFilter, listPageSize],
  );
  React.useEffect(
    function () {
      setReportsPage(1);
    },
    [selectedStudentId, reportsPageSize],
  );

  var studentsTotalPages = Math.max(1, Math.ceil(filteredStudents.length / listPageSize) || 1);
  var studentsSafePage = Math.min(Math.max(1, listPage), studentsTotalPages);
  var studentsPageStart = (studentsSafePage - 1) * listPageSize;
  var studentsPageRows = filteredStudents.slice(
    studentsPageStart,
    studentsPageStart + listPageSize,
  );

  var reportsTotalPages = Math.max(1, Math.ceil(studentReports.length / reportsPageSize) || 1);
  var reportsSafePage = Math.min(Math.max(1, reportsPage), reportsTotalPages);
  var reportsPageStart = (reportsSafePage - 1) * reportsPageSize;
  var reportsPageRows = studentReports.slice(
    reportsPageStart,
    reportsPageStart + reportsPageSize,
  );

  function labelForOption(options, path, fallback) {
    var key = String(path || '');
    if (!key) return fallback || '—';
    var list = Array.isArray(options) ? options : [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].path || list[i].value) === key) {
        return list[i].name || list[i].label || key;
      }
    }
    return fallback || key;
  }

  var schoolSelectFromData = React.useMemo(
    function () {
      if (!schoolReady) return [];
      var map = {};
      (reports || []).forEach(function (r) {
        if (geoAccess.showProvince && provinceFilter && reportProvincePath(r) !== String(provinceFilter))
          return;
        if (geoAccess.showRegion && regionFilter && reportRegionPath(r) !== String(regionFilter))
          return;
        var path = reportSchoolPath(r);
        if (!path) return;
        map[path] = path;
      });
      return Object.keys(map).sort();
    },
    [reports, schoolReady, provinceFilter, regionFilter, geoAccess.showProvince, geoAccess.showRegion],
  );

  var mergedSchoolOptions = React.useMemo(
    function () {
      var byPath = {};
      (schoolOptions || []).forEach(function (o) {
        var p = String(o.path || o.value || '');
        if (p) byPath[p] = o.name || o.label || p;
      });
      schoolSelectFromData.forEach(function (p) {
        if (!byPath[p]) byPath[p] = p;
      });
      return Object.keys(byPath)
        .sort(function (a, b) {
          return String(byPath[a]).localeCompare(String(byPath[b]), 'fa');
        })
        .map(function (p) {
          return { path: p, name: byPath[p] };
        });
    },
    [schoolOptions, schoolSelectFromData],
  );

  return (
    <div className="fade-in space-y-6">
      {LegacyModuleReadOnlyBanner({ route: listRoute, user: currentUser })}

      <div className="overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 via-white to-white p-5 shadow-sm">
        <p className="text-xs font-semibold tracking-wide text-teal-700">دفتر گزارشات</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">گزارشات روزانه هنرجویان</h1>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          {usesTerritoryHierarchy
            ? 'ابتدا قلمرو را به‌صورت سلسله‌مراتبی انتخاب کنید؛ سپس هنرجو و گزارش‌های همان نفر را ببینید.'
            : 'ابتدا هنرجو را انتخاب کنید؛ سپس فقط گزارش‌های همان هنرجو نمایش داده می‌شود. می‌توانید بازخورد و راهنمایی را به‌صورت کامنت ثبت کنید.'}
        </p>
      </div>

      {usesTerritoryHierarchy ? (
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-800">مسیر بررسی سلسله‌مراتبی</p>
            <p className="text-[11px] text-slate-500">
              {geoAccess.showProvince
                ? 'استان ← منطقه ← مدرسه ← هنرجو'
                : geoAccess.showRegion
                  ? 'منطقه ← مدرسه ← هنرجو'
                  : 'مدرسه ← هنرجو'}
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
                  {provinceOptions.map(function (o) {
                    return (
                      <option key={o.path || o.value} value={o.path || o.value}>
                        {o.name || o.label}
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
                  <option value="">
                    {regionReady ? 'انتخاب منطقه…' : 'ابتدا استان را انتخاب کنید'}
                  </option>
                  {regionOptions.map(function (o) {
                    return (
                      <option key={o.path || o.value} value={o.path || o.value}>
                        {o.name || o.label}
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
                  <option value="">
                    {schoolReady
                      ? 'انتخاب مدرسه…'
                      : geoAccess.showRegion
                        ? 'ابتدا منطقه را انتخاب کنید'
                        : 'ابتدا استان را انتخاب کنید'}
                  </option>
                  {mergedSchoolOptions.map(function (o) {
                    return (
                      <option key={o.path} value={o.path}>
                        {o.name}
                      </option>
                    );
                  })}
                </select>
              </div>
            ) : null}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">
                {geoAccess.showProvince ? '۴. هنرجو' : geoAccess.showRegion ? '۳. هنرجو' : '۲. هنرجو'}
              </label>
              <div
                className={
                  'rounded-lg border px-2.5 py-2 text-sm ' +
                  (studentReady
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-400')
                }
              >
                {studentReady
                  ? 'از فهرست سمت راست/چپ انتخاب کنید'
                  : 'پس از انتخاب مدرسه فعال می‌شود'}
              </div>
            </div>
          </div>
          {(provinceFilter || regionFilter || schoolFilter) ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {provinceFilter ? (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                  استان: {labelForOption(provinceOptions, provinceFilter)}
                </span>
              ) : null}
              {regionFilter ? (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                  منطقه: {labelForOption(regionOptions, regionFilter)}
                </span>
              ) : null}
              {schoolFilter ? (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                  مدرسه: {labelForOption(mergedSchoolOptions, schoolFilter)}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="هنرجویان" value={scopeStudentsCount} icon="group" color="teal" />
        <StatCard label="گزارش‌ها" value={scopeReportsCount} icon="menu_book" color="blue" />
        <StatCard label="کامنت‌ها" value={scopeCommentsCount} icon="chat" color="amber" />
      </div>

      <div className="clsf-list space-y-4">
        <div className="clsf-toolbar">
          <label className="clsf-search">
            <span className="sr-only">جستجوی هنرجو</span>
            <span className="material-symbols-outlined clsf-search__icon" aria-hidden="true">
              search
            </span>
            <input
              type="search"
              value={studentQuery}
              disabled={usesTerritoryHierarchy && !studentReady}
              onChange={function (e) {
                setStudentQuery(e.target.value);
              }}
              placeholder="جستجوی نام یا کلاس…"
              aria-label="جستجوی نام یا کلاس"
            />
          </label>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">در حال بارگذاری…</p>
        ) : usesTerritoryHierarchy && !studentReady ? (
          <EmptyState
            icon="travel_explore"
            title="مسیر بررسی را کامل کنید"
            description="بعد از انتخاب مدرسه، فهرست هنرجویان و گزارش‌ها فعال می‌شود."
          />
        ) : filteredStudents.length === 0 ? (
          <EmptyState
            icon="group"
            title="هنرجویی با گزارش یافت نشد"
            description="با تغییر فیلتر قلمرو یا جستجو دوباره امتحان کنید."
          />
        ) : (
          <div className="clsf-table-wrap clsf-table-wrap--paged">
            <div className="clsf-table-scroll">
              <table className="clsf-table clsf-table--compact">
                <thead>
                  <tr>
                    <th className="clsf-row-num">ردیف</th>
                    <th>هنرجو</th>
                    <th>کلاس</th>
                    <th className="clsf-col-count">گزارش‌ها</th>
                    <th className="clsf-col-count">کامنت</th>
                    <th>آخرین گزارش</th>
                    <th className="clsf-col-actions">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {studentsPageRows.map(function (s, idx) {
                    var active = String(s.id) === String(selectedStudentId);
                    var rowNo = studentsPageStart + idx + 1;
                    return (
                      <tr
                        key={s.id}
                        className={active ? 'is-selected' : undefined}
                        onClick={function () {
                          setSelectedStudentId(s.id);
                          if (typeof window !== 'undefined') {
                            window.location.hash =
                              '#/' + listRoute + '?studentId=' + encodeURIComponent(s.id);
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <td className="clsf-row-num">
                          {typeof fa === 'function' ? fa(rowNo) : String(rowNo)}
                        </td>
                        <td className="clsf-cell-title" title={s.name || ''}>
                          <button
                            type="button"
                            className="clsf-name-btn truncate"
                            onClick={function (e) {
                              if (e && e.stopPropagation) e.stopPropagation();
                              setSelectedStudentId(s.id);
                              if (typeof window !== 'undefined') {
                                window.location.hash =
                                  '#/' + listRoute + '?studentId=' + encodeURIComponent(s.id);
                              }
                            }}
                          >
                            {s.name}
                          </button>
                        </td>
                        <td className="clsf-cell-clip" title={s.className || ''}>
                          <div className="truncate">{s.className || '—'}</div>
                        </td>
                        <td className="clsf-col-count">
                          {typeof fa === 'function' ? fa(s.count) : String(s.count)}
                        </td>
                        <td className="clsf-col-count">
                          {typeof fa === 'function'
                            ? fa(s.commentCount || 0)
                            : String(s.commentCount || 0)}
                        </td>
                        <td className="whitespace-nowrap">{s.lastDate || '—'}</td>
                        <td className="clsf-col-actions">
                          <div className="clsf-row-actions">
                            {React.createElement(ClassificationIconBtn, {
                              icon: 'visibility',
                              label: 'مشاهده گزارش‌ها',
                              tone: 'info',
                              onClick: function () {
                                setSelectedStudentId(s.id);
                                if (typeof window !== 'undefined') {
                                  window.location.hash =
                                    '#/' + listRoute + '?studentId=' + encodeURIComponent(s.id);
                                }
                              },
                            })}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {React.createElement(ClassificationTablePager, {
              total: filteredStudents.length,
              page: studentsSafePage,
              pageSize: listPageSize,
              pageSizes: [10, 20, 30, 50, 100],
              onPageChange: setListPage,
              onPageSizeChange: function (size) {
                setListPageSize(size);
                setListPage(1);
              },
            })}
          </div>
        )}

        {selectedStudentId ? (
          <div className="space-y-3">
            <header className="clsf-head">
              <div className="min-w-0">
                <h2 className="clsf-title text-lg">
                  {(selectedStudent && selectedStudent.name) || 'هنرجو'}
                </h2>
                <p className="clsf-help mt-1">
                  {(typeof fa === 'function' ? fa(studentReports.length) : studentReports.length) +
                    ' گزارش' +
                    (selectedStudent && selectedStudent.className
                      ? ' — ' + selectedStudent.className
                      : '') +
                    ' — ' +
                    (typeof fa === 'function'
                      ? fa((selectedStudent && selectedStudent.commentCount) || 0)
                      : String((selectedStudent && selectedStudent.commentCount) || 0)) +
                    ' کامنت'}
                </p>
              </div>
            </header>
            {studentReports.length === 0 ? (
              <EmptyState
                icon="menu_book"
                title="گزارشی برای این هنرجو نیست"
                description="هنوز گزارشی از این هنرجو ثبت نشده است."
              />
            ) : (
              <div className="clsf-table-wrap clsf-table-wrap--paged">
                <div className="clsf-table-scroll">
                  <table className="clsf-table clsf-table--compact">
                    <thead>
                      <tr>
                        <th className="clsf-row-num">ردیف</th>
                        <th>عنوان</th>
                        <th>تاریخ</th>
                        <th>کلاس</th>
                        <th className="clsf-col-status">وضعیت</th>
                        <th className="clsf-col-count">کامنت</th>
                        <th className="clsf-col-actions">عملیات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportsPageRows.map(function (rep, idx) {
                        var rowNo = reportsPageStart + idx + 1;
                        return (
                          <tr key={rep.id}>
                            <td className="clsf-row-num">
                              {typeof fa === 'function' ? fa(rowNo) : String(rowNo)}
                            </td>
                            <td className="clsf-cell-title" title={rep.title || ''}>
                              <button
                                type="button"
                                className="clsf-name-btn truncate"
                                onClick={function () {
                                  Actions.navigate('reports-detail', { id: rep.id });
                                }}
                              >
                                {rep.title || '—'}
                              </button>
                            </td>
                            <td className="whitespace-nowrap">{rep.reportDate || '—'}</td>
                            <td className="clsf-cell-clip" title={rep.className || ''}>
                              <div className="truncate">{rep.className || '—'}</div>
                            </td>
                            <td className="clsf-col-status">
                              {React.createElement(
                                ClassificationStatusTag,
                                { tone: 'success' },
                                'منتشرشده',
                              )}
                            </td>
                            <td className="clsf-col-count">
                              {typeof fa === 'function'
                                ? fa(rep.commentCount || 0)
                                : String(rep.commentCount || 0)}
                            </td>
                            <td className="clsf-col-actions">
                              <div className="clsf-row-actions">
                                {React.createElement(ClassificationIconBtn, {
                                  icon: 'visibility',
                                  label: 'مشاهده',
                                  tone: 'info',
                                  onClick: function () {
                                    Actions.navigate('reports-detail', { id: rep.id });
                                  },
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {React.createElement(ClassificationTablePager, {
                  total: studentReports.length,
                  page: reportsSafePage,
                  pageSize: reportsPageSize,
                  pageSizes: [10, 20, 30, 50, 100],
                  onPageChange: setReportsPage,
                  onPageSizeChange: function (size) {
                    setReportsPageSize(size);
                    setReportsPage(1);
                  },
                })}
              </div>
            )}
          </div>
        ) : !loading && !(usesTerritoryHierarchy && !studentReady) && filteredStudents.length > 0 ? (
          <EmptyState
            icon="person_search"
            title="یک هنرجو را از جدول انتخاب کنید"
            description="گزارش‌های همان نفر اینجا به‌صورت جدولی نمایش داده می‌شود."
          />
        ) : null}
      </div>
    </div>
  );
}
