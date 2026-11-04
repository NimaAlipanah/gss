var EXPERIENCE_REVIEW_SCOPE_OPTIONS = [
  { value: '', label: 'همهٔ محل‌ها' },
  { value: 'inside_school', label: 'داخل هنرستان' },
  { value: 'outside_school', label: 'خارج از هنرستان' },
];

var EXPERIENCE_REVIEW_STATUS_OPTIONS = [
  { value: '', label: 'همهٔ وضعیت‌ها' },
  { value: 'submitted', label: 'ثبت‌شده برای دوره' },
  { value: 'pending_review', label: 'در انتظار انتشار' },
  { value: 'approved', label: 'منتشرشده روی مرکز' },
  { value: 'rejected', label: 'منتشر نشده' },
];

var EXPERIENCE_REVIEW_DISPLAY_MODES = [
  { key: 'table', label: 'جدولی', icon: 'table_rows' },
  { key: 'cards', label: 'کارتی', icon: 'view_agenda' },
];

var EXPERIENCE_REVIEW_BODY_LOCKED = 'متن با زدن مشاهده باز می‌شود';

function ExperiencesReviewPage({ user }) {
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

  var allowed =
    user &&
    [ROLES.MANAGER, ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].indexOf(user.role) >= 0;

  var [loading, setLoading] = React.useState(true);
  var [items, setItems] = React.useState([]);
  var [error, setError] = React.useState('');
  var [q, setQ] = React.useState('');
  var [locationScope, setLocationScope] = React.useState('');
  var [status, setStatus] = React.useState('');
  var [viewItem, setViewItem] = React.useState(null);
  var [viewLoadingId, setViewLoadingId] = React.useState('');
  var [displayMode, setDisplayMode] = React.useState('table');
  var [listPage, setListPage] = React.useState(1);
  var [listPageSize, setListPageSize] = React.useState(20);
  var [listTotal, setListTotal] = React.useState(0);
  var [filtersOpen, setFiltersOpen] = React.useState(false);
  var filtersMenuRef = React.useRef(null);
  var searchTimerRef = React.useRef(null);
  var loadSeqRef = React.useRef(0);

  function load(next) {
    var filters = next || {
      q: q,
      locationScope: locationScope,
      status: status,
      page: listPage,
      pageSize: listPageSize,
    };
    var page = Math.max(1, Number(filters.page) || 1);
    var pageSize = Math.max(1, Number(filters.pageSize) || 20);
    if (typeof window === 'undefined' || !window.WorkplacesApi || !window.WorkplacesApi.listExperienceReview) {
      setError('سرویس تجربیات در دسترس نیست');
      setLoading(false);
      return;
    }
    var seq = (loadSeqRef.current += 1);
    setLoading(true);
    setError('');
    window.WorkplacesApi.listExperienceReview({
      q: filters.q || undefined,
      locationScope: filters.locationScope || undefined,
      status: filters.status || undefined,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    })
      .then(function (data) {
        if (seq !== loadSeqRef.current) return;
        setItems((data && data.items) || []);
        setListTotal(Number(data && data.total) || 0);
      })
      .catch(function (err) {
        if (seq !== loadSeqRef.current) return;
        setError((err && err.message) || 'خطا در بارگذاری تجربیات');
        setItems([]);
        setListTotal(0);
      })
      .finally(function () {
        if (seq !== loadSeqRef.current) return;
        setLoading(false);
      });
  }

  React.useEffect(
    function () {
      if (!allowed) return;
      setQ('');
      setLocationScope('');
      setStatus('');
      load({ q: '', locationScope: '', status: '', page: 1, pageSize: listPageSize });
    },
    [user && user.role],
  );

  React.useEffect(
    function () {
      return function () {
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      };
    },
    [],
  );

  React.useEffect(
    function () {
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
    },
    [filtersOpen],
  );

  var filterFields = [
    {
      key: 'locationScope',
      label: 'نوع محل',
      value: locationScope,
      options: EXPERIENCE_REVIEW_SCOPE_OPTIONS,
    },
    {
      key: 'status',
      label: 'وضعیت',
      value: status,
      options: EXPERIENCE_REVIEW_STATUS_OPTIONS,
    },
  ];
  var shownFilters = filterFields.filter(function (field) {
    return field.value && String(field.value) !== '';
  });

  function resetFilters() {
    setLocationScope('');
    setStatus('');
    setFiltersOpen(false);
    setListPage(1);
    load({ q: q, locationScope: '', status: '', page: 1, pageSize: listPageSize });
  }

  function setFilterValue(key, value) {
    var nextScope = key === 'locationScope' ? value : locationScope;
    var nextStatus = key === 'status' ? value : status;
    if (key === 'locationScope') setLocationScope(value);
    if (key === 'status') setStatus(value);
    setListPage(1);
    load({ q: q, locationScope: nextScope, status: nextStatus, page: 1, pageSize: listPageSize });
  }

  function onSearchChange(value) {
    setQ(value);
    setListPage(1);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(function () {
      load({ q: value, locationScope: locationScope, status: status, page: 1, pageSize: listPageSize });
    }, 320);
  }

  if (!allowed) {
    return React.createElement(
      'div',
      { className: 'fade-in p-6 text-sm text-slate-500' },
      'مشاهدهٔ تجربیات هنرجویان برای این نقش در دسترس نیست.',
    );
  }

  function statusTone(item) {
    if (item.status === 'approved') return 'good';
    if (item.status === 'pending_review') return 'warn';
    if (item.status === 'rejected') return 'bad';
    if (item.ratingSubject === 'course' || item.status === 'submitted') return 'muted';
    return 'muted';
  }

  function statusClsfTone(item) {
    var tone = statusTone(item);
    if (tone === 'good') return 'success';
    if (tone === 'warn') return 'warning';
    if (tone === 'bad') return 'danger';
    return 'neutral';
  }

  function resolveItemMeta(item) {
    var context = (item && item.context) || {};
    var schoolName = (item && item.schoolName) || context.schoolName || '';
    return {
      provinceName: String((item && item.provinceName) || '').trim(),
      regionName: String((item && item.regionName) || '').trim(),
      schoolName: String(schoolName || '').trim(),
      placeLabel: String((item && (item.placeName || item.workplaceName)) || '').trim(),
      majorLabel: String((item && item.studentMajorLabel) || '').trim(),
      gradeLabel: item && item.studentGrade ? 'پایه ' + display(item.studentGrade) : '',
      scopeLabel: String((item && item.locationScopeLabel) || '').trim(),
      periodLabel: String((item && item.studentPeriodTypeLabel) || '').trim(),
    };
  }

  function openView(item) {
    if (!item || !window.WorkplacesApi || typeof window.WorkplacesApi.openExperience !== 'function') {
      return;
    }
    setViewLoadingId(item.id);
    window.WorkplacesApi.openExperience(item.id)
      .then(function (data) {
        setViewItem(data || item);
      })
      .catch(function (err) {
        if (typeof Actions !== 'undefined' && Actions.showToast) {
          Actions.showToast((err && err.message) || 'بارگذاری تجربه ناموفق بود.', 'error');
        }
        load();
      })
      .finally(function () {
        setViewLoadingId('');
      });
  }

  function renderViewModal() {
    if (typeof Modal !== 'function' || !viewItem) return null;
    return React.createElement(
      Modal,
      {
        open: true,
        onClose: function () {
          setViewItem(null);
        },
        title: display(viewItem.studentName || 'تجربه'),
        size: 'lg',
        footer: React.createElement(
          Btn,
          {
            variant: 'secondary',
            onClick: function () {
              setViewItem(null);
            },
          },
          'بستن',
        ),
      },
      React.createElement(
        'div',
        { className: 'space-y-3' },
        React.createElement(
          'p',
          { className: 'text-xs font-bold text-slate-500' },
          viewItem.publishLabel || 'ثبت‌شده',
        ),
        viewItem.rating != null
          ? React.createElement(
              'p',
              { className: 'text-sm font-semibold text-slate-700' },
              (viewItem.ratingSubjectLabel || 'امتیاز') + ': ' + fa(viewItem.rating) + ' از ۵',
            )
          : null,
        React.createElement(
          'p',
          { className: 'whitespace-pre-wrap text-sm leading-7 text-slate-800' },
          viewItem.body || 'متنی ثبت نشده است.',
        ),
      ),
    );
  }

  return React.createElement(
    'div',
    { className: 'clsf-list fade-in space-y-4' },
    React.createElement(LegacyModuleReadOnlyBanner, { route: 'experiences-review', user: user }),
    React.createElement(
      'header',
      { className: 'clsf-head' },
      React.createElement(
        'div',
        { className: 'min-w-0' },
        React.createElement('h1', { className: 'clsf-title' }, 'تجربیات هنرجویان'),
        React.createElement(
          'p',
          { className: 'clsf-help mt-1' },
          'نظر هنرجو دربارهٔ دوره‌ای که گذرانده، در قلمرو شما فقط برای مشاهده است. متن هر تجربه با زدن «مشاهده» باز می‌شود.',
        ),
      ),
      user.role === ROLES.MANAGER
        ? React.createElement(
            'button',
            {
              type: 'button',
              className: 'clsf-btn clsf-btn--quiet',
              onClick: function () {
                Actions.navigate('centers-experiences-queue');
              },
            },
            'کارتابل انتشار مرکز',
          )
        : null,
    ),
    React.createElement(
      'div',
      { className: 'clsf-toolbar' },
      React.createElement(ClassificationSearch, {
        label: 'جستجوی تجربیات',
        value: q,
        onChange: onSearchChange,
        placeholder: 'جستجوی نام، مدرسه یا کلاس',
      }),
      React.createElement(
        'div',
        {
          className: 'inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50/80 p-0.5',
          role: 'group',
          'aria-label': 'نحوه نمایش',
        },
        EXPERIENCE_REVIEW_DISPLAY_MODES.map(function (mode) {
          var active = displayMode === mode.key;
          return React.createElement(
            'button',
            {
              key: mode.key,
              type: 'button',
              title: mode.label,
              'aria-label': mode.label,
              'aria-pressed': active ? 'true' : 'false',
              onClick: function () {
                setDisplayMode(mode.key);
              },
              className:
                'inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors ' +
                (active
                  ? 'border border-[var(--role-300,var(--primary))] bg-white text-[var(--role-800,var(--primary))] shadow-sm'
                  : 'border border-transparent text-slate-500 hover:bg-white/80 hover:text-slate-700'),
            },
            React.createElement(
              'span',
              { className: 'material-symbols-outlined text-[18px] leading-none' },
              mode.icon,
            ),
            React.createElement('span', { className: 'hidden sm:inline' }, mode.label),
          );
        }),
      ),
      React.createElement(
        'div',
        { className: 'clsf-filter-menu', ref: filtersMenuRef },
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'clsf-filter-btn' + (filtersOpen || shownFilters.length ? ' is-active' : ''),
            title: 'فیلترها',
            'aria-expanded': filtersOpen ? 'true' : 'false',
            onClick: function () {
              setFiltersOpen(function (v) {
                return !v;
              });
            },
          },
          React.createElement(
            'span',
            { className: 'material-symbols-outlined', 'aria-hidden': 'true' },
            'filter_alt',
          ),
          'فیلترها',
          shownFilters.length
            ? React.createElement(
                'span',
                { className: 'clsf-filter-btn__badge' },
                fa(shownFilters.length),
              )
            : null,
        ),
        filtersOpen
          ? React.createElement(
              'div',
              { className: 'clsf-filter-panel', dir: 'rtl' },
              React.createElement(
                'div',
                { className: 'clsf-filter-panel__head' },
                React.createElement('p', { className: 'clsf-filter-panel__title' }, 'فیلترها'),
                React.createElement(
                  'button',
                  {
                    type: 'button',
                    className: 'clsf-filter-panel__close',
                    'aria-label': 'بستن',
                    onClick: function () {
                      setFiltersOpen(false);
                    },
                  },
                  React.createElement(
                    'span',
                    { className: 'material-symbols-outlined' },
                    'close',
                  ),
                ),
              ),
              filterFields.map(function (field) {
                return React.createElement(
                  'label',
                  { key: field.key, className: 'clsf-field' },
                  React.createElement('span', null, field.label),
                  React.createElement(
                    'select',
                    {
                      value: field.value,
                      onChange: function (e) {
                        setFilterValue(field.key, e.target.value);
                      },
                    },
                    (field.options || []).map(function (opt) {
                      return React.createElement(
                        'option',
                        { key: opt.value || field.key + '-all', value: opt.value },
                        opt.label,
                      );
                    }),
                  ),
                );
              }),
              shownFilters.length
                ? React.createElement(
                    'button',
                    {
                      type: 'button',
                      className: 'clsf-filter-panel__clear',
                      onClick: resetFilters,
                    },
                    React.createElement(
                      'span',
                      { className: 'material-symbols-outlined', 'aria-hidden': 'true' },
                      'filter_alt_off',
                    ),
                    'پاک کردن فیلترها',
                  )
                : null,
            )
          : null,
      ),
    ),
    shownFilters.length
      ? React.createElement(
          'div',
          { className: 'clsf-chips' },
          shownFilters.map(function (field) {
            var opt = (field.options || []).find(function (item) {
              return item.value === field.value;
            });
            return React.createElement(
              'button',
              {
                key: field.key,
                type: 'button',
                className: 'clsf-chip',
                onClick: function () {
                  setFilterValue(field.key, '');
                },
              },
              (field.label ? field.label + ': ' : '') + ((opt && opt.label) || field.value),
              React.createElement(
                'span',
                { className: 'material-symbols-outlined', 'aria-hidden': 'true' },
                'close',
              ),
            );
          }),
          React.createElement(
            'button',
            { type: 'button', className: 'clsf-link', onClick: resetFilters },
            'پاک کردن همه',
          ),
        )
      : null,
    loading
      ? React.createElement('div', { className: 'p-8 text-center text-sm text-slate-500' }, 'در حال بارگذاری…')
      : error
        ? React.createElement(EmptyState, {
            icon: 'error',
            title: 'فهرست تجربیات بارگذاری نشد',
            description: error,
            action: React.createElement(
              Btn,
              {
                icon: 'refresh',
                onClick: function () {
                  load();
                },
              },
              'تلاش مجدد',
            ),
          })
        : !items.length
          ? React.createElement(EmptyState, {
              icon: 'forum',
              title: 'تجربه‌ای برای نمایش نیست',
              description: 'هنوز تجربه‌ای در این قلمرو ثبت نشده، یا فیلتر فعلی نتیجه‌ای ندارد.',
            })
          : displayMode === 'table'
            ? React.createElement(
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
                          React.createElement('th', null, 'هنرجو'),
                          React.createElement('th', null, 'استان'),
                          React.createElement('th', null, 'منطقه'),
                          React.createElement('th', null, 'مدرسه'),
                          React.createElement('th', null, 'محل'),
                          React.createElement('th', null, 'متن تجربه'),
                          React.createElement('th', { className: 'clsf-col-count' }, 'امتیاز'),
                          React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت'),
                          React.createElement('th', { className: 'clsf-col-actions' }, 'عملیات'),
                        ),
                      ),
                      React.createElement(
                        'tbody',
                        null,
                        items.map(function (item, idx) {
                          var meta = resolveItemMeta(item);
                          var rowNo = (Math.max(1, listPage) - 1) * listPageSize + idx + 1;
                          var rating =
                            item.rating != null ? Number(item.rating) : null;
                          return React.createElement(
                            'tr',
                            { key: item.id },
                            React.createElement(
                              'td',
                              { className: 'clsf-row-num' },
                              fa(rowNo),
                            ),
                            React.createElement(
                              'td',
                              {
                                className: 'clsf-cell-title',
                                title: item.studentName || '',
                              },
                              React.createElement(
                                'button',
                                {
                                  type: 'button',
                                  className: 'clsf-name-btn truncate',
                                  onClick: function () {
                                    openView(item);
                                  },
                                },
                                display(item.studentName),
                              ),
                            ),
                            React.createElement(
                              'td',
                              { className: 'whitespace-nowrap' },
                              display(meta.provinceName),
                            ),
                            React.createElement(
                              'td',
                              { className: 'whitespace-nowrap' },
                              display(meta.regionName),
                            ),
                            React.createElement(
                              'td',
                              {
                                className: 'clsf-cell-clip',
                                title: meta.schoolName || '',
                              },
                              React.createElement(
                                'div',
                                { className: 'truncate' },
                                display(meta.schoolName),
                              ),
                            ),
                            React.createElement(
                              'td',
                              {
                                className: 'clsf-cell-clip',
                                title: meta.placeLabel || '',
                              },
                              React.createElement(
                                'div',
                                { className: 'truncate' },
                                display(meta.placeLabel),
                              ),
                            ),
                            React.createElement(
                              'td',
                              {
                                className: 'clsf-cell-clip',
                                title: EXPERIENCE_REVIEW_BODY_LOCKED,
                              },
                              React.createElement(
                                'div',
                                { className: 'truncate text-slate-500' },
                                EXPERIENCE_REVIEW_BODY_LOCKED,
                              ),
                            ),
                            React.createElement(
                              'td',
                              { className: 'clsf-col-count whitespace-nowrap' },
                              rating != null
                                ? fa(rating) + ' / ' + fa(5)
                                : '—',
                            ),
                            React.createElement(
                              'td',
                              { className: 'clsf-col-status' },
                              React.createElement(
                                ClassificationStatusTag,
                                { tone: statusClsfTone(item) },
                                item.publishLabel || 'ثبت‌شده',
                              ),
                            ),
                            React.createElement(
                              'td',
                              { className: 'clsf-col-actions' },
                              React.createElement(
                                'div',
                                { className: 'clsf-row-actions' },
                                React.createElement(ClassificationIconBtn, {
                                  icon:
                                    viewLoadingId === item.id
                                      ? 'progress_activity'
                                      : 'visibility',
                                  label: 'مشاهده',
                                  tone: 'info',
                                  disabled: viewLoadingId === item.id,
                                  onClick: function () {
                                    openView(item);
                                  },
                                }),
                              ),
                            ),
                          );
                        }),
                      ),
                    ),
                  ),
                )
            : React.createElement(
                'div',
                { className: 'space-y-3' },
                items.map(function (item, index) {
                  var meta = resolveItemMeta(item);
                  var rowNo = (Math.max(1, listPage) - 1) * listPageSize + index + 1;
                  var locationLine = [meta.provinceName, meta.regionName]
                    .filter(Boolean)
                    .map(display)
                    .join('، ');
                  var rating = item.rating != null ? Number(item.rating) : null;
                  var tone = statusTone(item);
                  var contextChips = [
                    meta.scopeLabel ? { key: 'scope', label: meta.scopeLabel } : null,
                    meta.majorLabel ? { key: 'major', label: meta.majorLabel } : null,
                    meta.gradeLabel ? { key: 'grade', label: meta.gradeLabel } : null,
                    meta.periodLabel ? { key: 'period', label: meta.periodLabel } : null,
                  ].filter(Boolean);
                  return React.createElement(
                    'article',
                    {
                      key: item.id,
                      className: 'student-rank-card student-rank-card--actions-fixed',
                    },
                    React.createElement(
                      'div',
                      { className: 'student-rank-card__lead' },
                      React.createElement(
                        'div',
                        {
                          className: 'student-rank-card__rank',
                          'aria-label': 'ردیف ' + rowNo,
                        },
                        fa(rowNo),
                      ),
                      React.createElement(
                        'div',
                        { className: 'student-rank-card__identity' },
                        React.createElement(
                          'h3',
                          { className: 'student-rank-card__name' },
                          display(item.studentName),
                        ),
                        React.createElement(
                          'p',
                          {
                            className:
                              'mt-2 text-sm font-medium leading-6 text-slate-500 truncate',
                            title: EXPERIENCE_REVIEW_BODY_LOCKED,
                          },
                          EXPERIENCE_REVIEW_BODY_LOCKED,
                        ),
                        React.createElement(
                          'div',
                          {
                            className:
                              'student-rank-card__meta student-rank-card__meta--geo',
                          },
                          locationLine
                            ? React.createElement(
                                'span',
                                { className: 'student-rank-card__loc' },
                                React.createElement(
                                  'span',
                                  { className: 'material-symbols-outlined' },
                                  'location_on',
                                ),
                                locationLine,
                              )
                            : null,
                          meta.schoolName
                            ? React.createElement(
                                'span',
                                { className: 'student-rank-card__loc' },
                                React.createElement(
                                  'span',
                                  { className: 'material-symbols-outlined' },
                                  'school',
                                ),
                                display(meta.schoolName),
                              )
                            : null,
                          meta.placeLabel
                            ? React.createElement(
                                'span',
                                { className: 'student-rank-card__loc' },
                                React.createElement(
                                  'span',
                                  { className: 'material-symbols-outlined' },
                                  'store',
                                ),
                                display(meta.placeLabel),
                              )
                            : null,
                        ),
                        contextChips.length
                          ? React.createElement(
                              'div',
                              { className: 'student-rank-card__context' },
                              contextChips.map(function (chip) {
                                return React.createElement(
                                  'span',
                                  {
                                    key: chip.key,
                                    className: 'student-rank-card__chip',
                                  },
                                  display(chip.label),
                                );
                              }),
                            )
                          : null,
                      ),
                    ),
                    React.createElement(
                      'div',
                      { className: 'student-rank-card__score', dir: 'rtl' },
                      React.createElement(
                        'div',
                        { className: 'student-rank-card__score-num' },
                        rating != null
                          ? React.createElement(
                              React.Fragment,
                              null,
                              React.createElement('strong', null, fa(rating)),
                              React.createElement(
                                'span',
                                { className: 'student-rank-card__score-sep' },
                                '/',
                              ),
                              React.createElement('em', null, fa(5)),
                            )
                          : React.createElement('strong', null, '—'),
                      ),
                      React.createElement(
                        'div',
                        { className: 'student-rank-card__status is-' + tone },
                        item.publishLabel || 'ثبت‌شده',
                      ),
                    ),
                    React.createElement(
                      'div',
                      { className: 'student-rank-card__actions' },
                      React.createElement(
                        'button',
                        {
                          type: 'button',
                          className: 'student-rank-card__cta',
                          'aria-label': 'مشاهده',
                          'data-tooltip': 'مشاهده',
                          disabled: viewLoadingId === item.id,
                          onClick: function () {
                            openView(item);
                          },
                        },
                        React.createElement(
                          'span',
                          {
                            className: 'material-symbols-outlined',
                            'aria-hidden': 'true',
                          },
                          viewLoadingId === item.id
                            ? 'progress_activity'
                            : 'visibility',
                        ),
                      ),
                    ),
                  );
                }),
              ),
    !loading && listTotal > 0
      ? React.createElement(ClassificationTablePager, {
          total: listTotal,
          page: listPage,
          pageSize: listPageSize,
          pageSizes: [10, 20, 30, 50, 100],
          onPageChange: function (page) {
            setListPage(page);
            load({
              q: q,
              locationScope: locationScope,
              status: status,
              page: page,
              pageSize: listPageSize,
            });
          },
          onPageSizeChange: function (size) {
            setListPageSize(size);
            setListPage(1);
            load({
              q: q,
              locationScope: locationScope,
              status: status,
              page: 1,
              pageSize: size,
            });
          },
        })
      : null,
    renderViewModal(),
  );
}
