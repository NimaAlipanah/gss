// ===================== LOCATION REVIEW PAGE =====================

function LocationReviewPage() {
  const locations = useStore(s => s.locations || []);
  const users = useStore(s => s.users || []);
  const timingPermissions = useStore(s => s.timingPermissions || []);
  const currentUser = useStore(s => s.currentUser);
  const [activeTab, setActiveTab] = React.useState('inbox');
  const [selectedId, setSelectedId] = React.useState(null);
  const [displayMode, setDisplayMode] = React.useState('table');
  const [advancedSearch, setAdvancedSearch] = React.useState('');
  const [advancedFilters, setAdvancedFilters] = React.useState({
    status: 'all',
    orgType: 'all',
    activityField: 'all',
    from: '',
    to: ''
  });
  const [filtersMenuOpen, setFiltersMenuOpen] = React.useState(false);
  const filtersMenuRef = React.useRef(null);
  const [consentPreview, setConsentPreview] = React.useState({ open: false, src: '', name: '', mime: '' });
  const [decisionPopup, setDecisionPopup] = React.useState({ open: false, kind: '', note: '' });
  const [supervisorInquiryResult, setSupervisorInquiryResult] = React.useState(null);
  const [supervisorInquiryRaw, setSupervisorInquiryRaw] = React.useState(null);
  const [supervisorInquiryPopup, setSupervisorInquiryPopup] = React.useState({ open: false, loading: false, data: null });
  const [mapViewOpen, setMapViewOpen] = React.useState(false);
  const [detailGuardianFamily, setDetailGuardianFamily] = React.useState({
    loading: false,
    error: '',
    guardian: null,
    studentId: null,
  });
  const [addToLocationBank, setAddToLocationBank] = React.useState(false);
  const [workshopExpertPersonnelId, setWorkshopExpertPersonnelId] = React.useState('');
  /** بعد از خروج از جزئیات، لیست را از نو mount می‌کنیم تا DOM خراب‌شدهٔ embed تایم‌لاین باقی نماند */
  const [listViewKey, setListViewKey] = React.useState(0);
  const [workflowHistoryOpen, setWorkflowHistoryOpen] = React.useState(false);

  function detachLocationTimelineEmbeds() {
    if (
      typeof window !== 'undefined' &&
      typeof window.__INTERNSHIP_RELEASE_LOCATION_TIMELINE_EMBEDS__ === 'function'
    ) {
      try {
        window.__INTERNSHIP_RELEASE_LOCATION_TIMELINE_EMBEDS__();
      } catch (_err) {
        /* ignore — best-effort teardown before legacy unmount */
      }
    }
  }

  function leaveDetailToList(nextTab) {
    detachLocationTimelineEmbeds();
    setDecisionPopup({ open: false, kind: '', note: '' });
    setMapViewOpen(false);
    setSupervisorInquiryPopup({ open: false, loading: false, data: null });
    setWorkflowHistoryOpen(false);
    setAddToLocationBank(false);
    setSelectedId(null);
    if (nextTab) setActiveTab(nextTab);
    setListViewKey(function (k) { return k + 1; });
  }

  function isServerLocationRegistrationId(id) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(id || '').trim());
  }

  function renderLocationFlowTimeline(loc) {
    var id = String((loc && loc.id) || '').trim();
    if (!id) {
      return React.createElement('div', { className: 'text-sm text-slate-500 py-4 text-center' }, 'گردش کار در دسترس نیست');
    }
    if (!isServerLocationRegistrationId(id)) {
      return React.createElement('div', { className: 'text-sm text-slate-500 py-4 text-center leading-relaxed' }, 'گردش کار پس از ثبت نهایی در سرور نمایش داده می‌شود.');
    }
    var workflowJson = loc && loc.workflow ? JSON.stringify(loc.workflow) : '';
    return React.createElement('div', {
      className: 'internship-location-flow-timeline-embed w-full min-h-[240px]',
      'data-location-registration-id': id,
      'data-location-workflow': workflowJson || undefined,
    });
  }

  const studentById = React.useMemo(function () {
    var map = {};
    users.forEach(function (u) {
      map[String(u.id)] = u;
    });
    return map;
  }, [users]);

  const scopedLocations = React.useMemo(function () {
    if (!currentUser) return [];
    var managerSchool = String((currentUser && currentUser.school) || '').trim();
    var managerPath = String((currentUser && (currentUser.path || currentUser.orgPath)) || '').trim();

    function locationBelongsToManagerSchool(loc) {
      if (!loc) return false;
      var locPath = String(loc.schoolOrgPath || loc.school_org_path || '').trim();
      var locSchool = String(loc.school || '').trim();
      if (locPath && managerPath && locPath === managerPath) return true;
      if (locSchool && managerSchool && locSchool === managerSchool) return true;

      var student = studentById[String(loc.studentId || '')];
      if (student && student.role === ROLES.STUDENT) {
        var hostSchool = String(student.internshipHostSchool || '').trim();
        var hostedGuest = !!student.internshipGuestActive && hostSchool === managerSchool;
        return Actions.sameSchool(student, currentUser) || hostedGuest;
      }
      return false;
    }

    return locations.filter(locationBelongsToManagerSchool);
  }, [locations, currentUser, studentById]);

  const reviewableLocations = scopedLocations.filter(function (l) { return l.status && l.status !== 'draft'; });
  const inboxLocations = reviewableLocations.filter(function (l) { return l.status === 'submitted'; });
  const outboxLocations = reviewableLocations.filter(function (l) { return l.status !== 'submitted'; });
  const tabbedLocations = activeTab === 'inbox' ? inboxLocations : outboxLocations;

  const DISPLAY_MODES = [
    { key: 'table', label: 'جدولی', icon: 'table_rows' },
    { key: 'box', label: 'کارتی', icon: 'view_agenda' }
  ];

  function locationCreatedDateKey(loc) {
    var raw = String((loc && loc.createdAt) || '').trim();
    if (!raw) return '';
    if (raw.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    return raw;
  }

  function matchesLocationAdvancedFilters(loc) {
    if (!loc) return false;
    if (advancedFilters.status !== 'all' && String(loc.status || '') !== String(advancedFilters.status)) return false;
    if (advancedFilters.orgType !== 'all' && String(loc.orgType || '') !== String(advancedFilters.orgType)) return false;
    if (advancedFilters.activityField !== 'all' && String(loc.activityField || '') !== String(advancedFilters.activityField)) return false;

    var createdKey = locationCreatedDateKey(loc);
    var fromDate = String(advancedFilters.from || '').trim();
    var toDate = String(advancedFilters.to || '').trim();
    if (fromDate && (!createdKey || createdKey < fromDate)) return false;
    if (toDate && (!createdKey || createdKey > toDate)) return false;

    var searchNeedle = String(advancedSearch || '').trim().toLowerCase();
    if (!searchNeedle) return true;
    var haystack = [
      loc.studentName,
      loc.orgName,
      loc.orgAddress,
      loc.activityField,
      loc.province,
      loc.region,
      loc.supervisorFirstName,
      loc.supervisorLastName,
      loc.supervisorRole,
      resolveStudentNatCode(loc)
    ].join(' ').toLowerCase();
    return haystack.indexOf(searchNeedle) >= 0;
  }

  const filtered = React.useMemo(function () {
    return tabbedLocations.filter(matchesLocationAdvancedFilters);
  }, [tabbedLocations, advancedSearch, advancedFilters, studentById]);

  const advancedFilterFields = React.useMemo(function () {
    return [
      {
        key: 'status',
        label: 'وضعیت',
        type: 'select',
        value: advancedFilters.status,
        options: [
          { value: 'all', label: 'همه' },
          { value: 'submitted', label: 'در انتظار بررسی' },
          { value: 'returned', label: 'بازگشت جهت اصلاح' },
          { value: 'approved', label: 'تایید شده' },
          { value: 'rejected', label: 'رد شده' }
        ]
      },
      {
        key: 'orgType',
        label: 'نوع ارگان',
        type: 'select',
        value: advancedFilters.orgType,
        options: [{ value: 'all', label: 'همه' }].concat([
          { value: 'private', label: 'خصوصی' },
          { value: 'governmental', label: 'دولتی' },
          { value: 'public', label: 'دولتی' }
        ])
      },
      {
        key: 'activityField',
        label: 'زمینه کاری',
        type: 'select',
        value: advancedFilters.activityField,
        options: [{ value: 'all', label: 'همه' }].concat(
          (typeof ACTIVITY_FIELDS !== 'undefined' ? ACTIVITY_FIELDS : []).map(function (item) {
            var value = typeof item === 'string' ? item : item.value;
            var label = typeof item === 'string' ? item : (item.label || item.value);
            return { value: value, label: label };
          })
        )
      },
      { key: 'from', label: 'از تاریخ ثبت', type: 'date', value: advancedFilters.from },
      { key: 'to', label: 'تا تاریخ ثبت', type: 'date', value: advancedFilters.to }
    ];
  }, [advancedFilters]);

  var activeSelectFilterCount = React.useMemo(function () {
    var count = 0;
    if (advancedFilters.status !== 'all') count += 1;
    if (advancedFilters.orgType !== 'all') count += 1;
    if (advancedFilters.activityField !== 'all') count += 1;
    if (String(advancedFilters.from || '').trim()) count += 1;
    if (String(advancedFilters.to || '').trim()) count += 1;
    return count;
  }, [advancedFilters]);

  var hasLocationClientFilter =
    activeSelectFilterCount > 0 || !!String(advancedSearch || '').trim();

  function resetLocationAdvancedFilters() {
    setAdvancedSearch('');
    setAdvancedFilters({
      status: 'all',
      orgType: 'all',
      activityField: 'all',
      from: '',
      to: ''
    });
  }

  function locationFilterChipLabel(filter) {
    if (!filter) return '—';
    var value = filter.value == null ? '' : String(filter.value);
    if (filter.type === 'date') return fa(value) || value;
    var options = filter.options || [];
    for (var i = 0; i < options.length; i += 1) {
      if (String(options[i].value) === value) return options[i].label;
    }
    return value || '—';
  }

  function clearLocationFilterKey(key) {
    if (key === 'search') {
      setAdvancedSearch('');
      return;
    }
    setAdvancedFilters(function (prev) {
      var next = Object.assign({}, prev);
      if (key === 'from' || key === 'to') next[key] = '';
      else next[key] = 'all';
      return next;
    });
  }

  function renderLocationFilterField(filter) {
    var key = filter.key;
    var type = filter.type || 'select';
    var value = filter.value == null ? '' : String(filter.value);
    if (type === 'date') {
      return React.createElement(PersianDatePicker, {
        name: key,
        value: value,
        onChange: function (nextValue) {
          setAdvancedFilters(function (prev) {
            return Object.assign({}, prev, { [key]: nextValue || '' });
          });
        },
        placeholder: filter.placeholder || 'انتخاب تاریخ',
        openDirection: 'down'
      });
    }
    if (type === 'select') {
      return React.createElement('div', { className: 'student-select' },
        React.createElement('select', {
          value: value,
          onChange: function (e) {
            var next = e.target.value;
            setAdvancedFilters(function (prev) {
              return Object.assign({}, prev, { [key]: next });
            });
          },
          className: 'student-select__control'
        },
          (filter.options || []).map(function (option) {
            return React.createElement('option', {
              key: String(option.value),
              value: String(option.value)
            }, option.label);
          })
        )
      );
    }
    return React.createElement('input', {
      type: 'text',
      value: value,
      onChange: function (e) {
        var next = e.target.value;
        setAdvancedFilters(function (prev) {
          return Object.assign({}, prev, { [key]: next });
        });
      },
      className: 'student-select__control'
    });
  }

  React.useEffect(function () {
    if (!filtersMenuOpen) return undefined;
    function onDocMouseDown(e) {
      var root = filtersMenuRef.current;
      var target = e && e.target;
      if (!root || !target) return;
      if (root.contains(target)) return;
      if (
        typeof target.closest === 'function' &&
        target.closest('[data-persian-datepicker-panel]')
      ) {
        return;
      }
      setFiltersMenuOpen(false);
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return function () {
      document.removeEventListener('mousedown', onDocMouseDown);
    };
  }, [filtersMenuOpen]);

  function getLocationPresentation(loc) {
    var orgTypeLabel = loc.orgType === 'private' ? 'خصوصی' : (loc.orgType === 'governmental' || loc.orgType === 'public' ? 'دولتی' : (loc.orgType || '-'));
    var supervisorName = [loc.supervisorFirstName, loc.supervisorLastName].filter(Boolean).join(' ').trim();
    return {
      studentName: loc.studentName || '-',
      orgName: loc.orgName || '-',
      orgTypeLabel: orgTypeLabel,
      activityField: loc.activityField || '-',
      province: loc.province || '-',
      region: loc.region || '-',
      supervisorName: supervisorName || '-',
      natCode: resolveStudentNatCode(loc),
      createdAtLabel: display(loc.createdAt, { kind: 'datetime' }),
      isInbox: loc.status === 'submitted'
    };
  }

  function renderLocationDetailButton(locationId) {
    return React.createElement(Btn, {
      size: 'sm',
      variant: 'outline',
      icon: 'visibility',
      onClick: function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        openDetail(locationId);
      }
    }, 'جزئیات');
  }

  function renderLocationListContent() {
    if (!filtered.length) {
      return React.createElement(EmptyState, {
        icon: activeTab === 'inbox' ? 'move_to_inbox' : 'outbox',
        title: activeTab === 'inbox' ? 'درخواستی در صندوق ورودی یافت نشد' : 'درخواستی در صندوق خروجی یافت نشد',
        description: tabbedLocations.length
          ? 'فیلترها را تغییر دهید یا جست‌وجو را پاک کنید.'
          : (activeTab === 'inbox'
            ? 'هنوز درخواستی برای بررسی ارسال نشده است.'
            : 'درخواستی در صندوق خروجی ثبت نشده است.')
      });
    }

    if (displayMode === 'box') {
      return React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3' },
        filtered.map(function (loc) {
          var ui = getLocationPresentation(loc);
          return React.createElement('div', {
            key: loc.id,
            onClick: function () { openDetail(loc.id); },
            className: 'rounded-xl border border-slate-200 bg-white p-4 cursor-pointer transition-colors hover:bg-slate-50'
          },
            React.createElement('div', { className: 'flex items-start justify-between gap-2 mb-2' },
              React.createElement('div', { className: 'min-w-0' },
                React.createElement('div', { className: 'text-sm font-bold text-slate-900 truncate' }, ui.studentName),
                React.createElement('div', { className: 'text-xs text-slate-500 mt-0.5 truncate' }, ui.orgName)
              ),
              React.createElement(StatusBadge, { status: loc.status })
            ),
            React.createElement('div', { className: 'mt-3 grid grid-cols-2 gap-2 text-xs' },
              React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 col-span-2' },
                React.createElement('p', { className: 'text-slate-500' }, 'کد ملی هنرجو'),
                React.createElement('p', { className: 'font-semibold text-slate-700 mt-1' }, ui.natCode)
              ),
              React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2' },
                React.createElement('p', { className: 'text-slate-500' }, 'نوع'),
                React.createElement('p', { className: 'font-semibold text-slate-700 mt-1 truncate' }, ui.orgTypeLabel)
              ),
              React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2' },
                React.createElement('p', { className: 'text-slate-500' }, 'زمینه'),
                React.createElement('p', { className: 'font-semibold text-slate-700 mt-1 truncate' }, ui.activityField)
              )
            ),
            React.createElement('div', { className: 'mt-3 flex items-center justify-between gap-2' },
              React.createElement('span', { className: 'text-[11px] text-slate-500 tabular-nums' }, ui.createdAtLabel),
              renderLocationDetailButton(loc.id)
            )
          );
        })
      );
    }

    // پیش‌فرض نمایش: جدولی
    return React.createElement(Table, {
      columns: [
        {
          key: '__rowIndex',
          label: 'ردیف',
          sortable: false,
          render: function (_, row) {
            var n = row && row.__rowIndex;
            return React.createElement(
              'span',
              { className: 'table-cell-muted font-semibold tabular-nums' },
              typeof Formatters !== 'undefined' && Formatters.toPersianDigits
                ? Formatters.toPersianDigits(n)
                : String(n || '')
            );
          }
        },
        { key: 'studentName', label: 'هنرجو' },
        { key: 'orgName', label: 'نام ارگان' },
        { key: 'orgType', label: 'نوع', render: function (v) { return React.createElement(Badge, { variant: v === 'private' ? 'primary' : 'default' }, v === 'private' ? 'خصوصی' : 'دولتی'); } },
        { key: 'activityField', label: 'زمینه کاری', render: function (v) { return v || '-'; } },
        { key: 'province', label: 'استان' },
        { key: 'status', label: 'وضعیت', render: function (v) { return React.createElement(StatusBadge, { status: v }); } },
        { key: 'createdAt', label: 'تاریخ ثبت', render: function (v) { return display(v, { kind: 'datetime' }); } },
        {
          key: 'id', label: 'عملیات', sortable: false, render: function (_, row) {
            return renderLocationDetailButton(row.id);
          }
        }
      ],
      data: filtered,
      emptyMessage: activeTab === 'inbox' ? 'درخواستی در صندوق ورودی یافت نشد' : 'درخواستی در صندوق خروجی یافت نشد'
    });
  }

  const selected = selectedId ? scopedLocations.find(function (l) { return l.id === selectedId; }) : null;

  React.useEffect(function () {
    if (!selected) {
      setDetailGuardianFamily({ loading: false, error: '', guardian: null, studentId: null });
      return undefined;
    }

    var storedRelation = String(selected.guardianRelation || selected.parentRelation || '').trim();
    if (storedRelation) {
      setDetailGuardianFamily({
        loading: false,
        error: '',
        guardian: { relation: storedRelation },
        studentId: selected.studentId,
      });
      return undefined;
    }

    var student = studentById[String(selected.studentId || '')] || {};
    var cancelled = false;
    setDetailGuardianFamily({ loading: true, error: '', guardian: null, studentId: selected.studentId });

    var fetchUser = Object.assign({}, student, {
      id: selected.studentId || student.id,
      nationalId: selected.nationalId || selected.natCode || student.nationalId || student.natCode,
      natCode: selected.natCode || selected.nationalId || student.natCode || student.nationalId,
    });

    fetchStudentFamilyForStudentUser(fetchUser)
      .then(function (data) {
        if (cancelled) return;
        setDetailGuardianFamily({
          loading: false,
          error: '',
          guardian: data.guardian || null,
          studentId: selected.studentId,
        });
      })
      .catch(function (err) {
        if (cancelled) return;
        setDetailGuardianFamily({
          loading: false,
          error: (err && err.message) || 'خطا در دریافت اطلاعات ولی',
          guardian: null,
          studentId: selected.studentId,
        });
      });

    return function () { cancelled = true; };
  }, [selectedId, selected, studentById]);
  const fa = Formatters && Formatters.toPersianDigits ? Formatters.toPersianDigits : function (value) { return value; };
  const display = Formatters && Formatters.displayValue
    ? Formatters.displayValue
    : function (value, opts) {
      if (opts && (opts.kind === 'datetime' || opts.kind === 'date')) {
        return typeof DateUtils !== 'undefined' ? DateUtils.formatDisplayDateTime(value) : fa(value);
      }
      return fa(value);
    };

  function resolveStudentNatCode(loc) {
    if (!loc) return '-';
    var student = studentById[String(loc.studentId || '')];
    var nat = loc.nationalId || loc.natCode ||
      (student && (student.natCode || student.nationalId || student.studentCode));
    if (!nat) return '-';
    var raw = String(nat).trim();
    if (/^cll:/i.test(raw) || /^[0-9a-f-]{20,}$/i.test(raw)) return '-';
    return fa(raw);
  }
  const tabConfigs = [
    { key: 'inbox', label: 'صندوق ورودی', count: inboxLocations.length, icon: 'move_to_inbox' },
    { key: 'outbox', label: 'صندوق خروجی', count: outboxLocations.length, icon: 'outbox' }
  ];

  const consentFileHandlers = {
    onView: function (entity) { openConsentFile(entity); },
    onDownload: function (entity) { downloadConsentFile(entity); }
  };

  function getConsentSource(location) {
    return getConsentFileSource(location);
  }

  function guessConsentMime(location, src) {
    if (location && typeof location.consentFileMime === 'string' && location.consentFileMime) return location.consentFileMime;
    if (typeof src === 'string' && src.indexOf('data:') === 0) {
      const firstPart = src.split(';')[0] || '';
      const mimeFromDataUrl = firstPart.replace('data:', '').trim();
      if (mimeFromDataUrl) return mimeFromDataUrl;
    }
    return '';
  }

  function isImageMime(mime) {
    return String(mime || '').indexOf('image/') === 0;
  }

  function isPdfMime(mime) {
    return String(mime || '') === 'application/pdf';
  }

  function openConsentFile(location) {
    const payload = buildConsentPreviewPayload(location);
    if (!payload) {
      Actions.showToast('فایل رضایت‌نامه برای مشاهده موجود نیست', 'warning');
      return;
    }
    setConsentPreview(payload);
  }

  function closeConsentPreview() {
    setConsentPreview({ open: false, src: '', name: '', mime: '' });
  }

  function downloadConsentFile(location) {
    const src = getConsentSource(location);
    if (!src) {
      Actions.showToast('فайل رضایت‌نامه برای دانلود موجود نیست', 'warning');
      return;
    }
    if (src.indexOf('data:') === 0) {
      const a = document.createElement('a');
      a.href = src;
      a.download = String((location && location.consentLetterName) || 'consent-file');
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    window.open(toAbsoluteConsentUrl(src), '_blank', 'noopener,noreferrer');
  }

  function renderConsentPreviewModal() {
    if (!consentPreview.open) return null;
    const mime = consentPreview.mime;
    const previewSrc = String(consentPreview.src || '');
    const isImage = isImageMime(mime) || /\.(jpe?g|png|webp)(\?|#|$)/i.test(previewSrc);
    const isPdf = isPdfMime(mime) || /\.pdf(\?|#|$)/i.test(previewSrc) || /\.pdf$/i.test(consentPreview.name);
    return React.createElement(Modal, {
      open: consentPreview.open,
      onClose: closeConsentPreview,
      title: 'پیش‌نمایش رضایت‌نامه',
      size: 'xl',
      footer: React.createElement(Btn, { variant: 'outline', icon: 'download', onClick: function () {
        downloadConsentFile({
          consentFileUrl: previewSrc.indexOf('data:') === 0 ? '' : previewSrc,
          consentFileData: previewSrc.indexOf('data:') === 0 ? previewSrc : '',
          consentLetterName: consentPreview.name
        });
      } }, 'دانلود')
    },
      React.createElement('div', { className: 'space-y-3' },
        React.createElement('div', { className: 'text-sm font-semibold text-slate-700' }, consentPreview.name),
        isImage && React.createElement('img', {
          src: consentPreview.src,
          alt: consentPreview.name,
          className: 'w-full max-h-[70vh] object-contain rounded-lg border border-slate-200 bg-slate-50'
        }),
        !isImage && isPdf && React.createElement('iframe', {
          src: consentPreview.src,
          title: consentPreview.name,
          className: 'w-full h-[70vh] rounded-lg border border-slate-200 bg-white'
        }),
        !isImage && !isPdf && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800' },
          'پیش‌نمایش این نوع فایل درون سامانه پشتیبانی نمی‌شود. می‌توانید فایل را دانلود کنید.'
        )
      )
    );
  }

  function openDetail(locationId) {
    setWorkflowHistoryOpen(false);
    setDecisionPopup({ open: false, kind: '', note: '' });
    setAddToLocationBank(false);
    setSelectedId(locationId);
  }

  function closeDetail() {
    leaveDetailToList(null);
  }

  function resolveSupervisorNationalId(loc) {
    if (!loc) return '';
    return String(loc.supervisorNationalId || loc.supervisorNatCode || '').replace(/\D/g, '');
  }

  function normalizeMajorToken(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    var digits = raw.replace(/\D/g, '');
    return digits ? (digits.replace(/^0+/, '') || digits) : raw.toLowerCase();
  }

  function mapSupervisorInquiryOutcome(data) {
    if (!data) return 'not_found';
    if (data.inquiryOutcome) return String(data.inquiryOutcome);
    if (data.hasWorkshopExpertRole) return 'has_role';
    if (data.status === 'not_found') return 'not_found';
    if (data.status === 'found_in_base_entity') return 'found_no_role';
    if (data.status === 'found_in_school' && data.hasWorkshopExpertRole) return 'has_role';
    if (data.status === 'found_in_school') return 'found_no_role';
    return 'not_found';
  }

  function buildSupervisorInquiryResult(data) {
    var outcome = mapSupervisorInquiryOutcome(data);
    var message = (data && data.message) || '';
    if (outcome === 'has_role') {
      message = message || 'نقش دارد — سرپرست کارگاه در سامانه ثبت شده است.';
    } else if (outcome === 'found_no_role') {
      message = message || 'کاربر یافت شد ولی نقش سرپرست کارگاه ندارد.';
    } else {
      message = message || 'کاربری با این کد ملی در سامانه یافت نشد.';
    }
    return {
      outcome: outcome,
      message: message,
      fullName: (data && data.fullName) || '',
      nationalId: (data && data.nationalId) || '',
    };
  }

  React.useEffect(function () {
    setSupervisorInquiryResult(null);
    setSupervisorInquiryRaw(null);
    setSupervisorInquiryPopup({ open: false, loading: false, data: null });
    setAddToLocationBank(false);
    setWorkshopExpertPersonnelId('');
    if (!selected) return;
    if (selected.supervisorInquirySnapshot && typeof selected.supervisorInquirySnapshot === 'object') {
      var snap = selected.supervisorInquirySnapshot;
      setSupervisorInquiryResult({
        outcome: snap.outcome || selected.supervisorInquiryOutcome || '',
        message: snap.message || 'استعلام قبلی ثبت شده است.',
        fullName: snap.fullName || '',
        nationalId: snap.nationalId || resolveSupervisorNationalId(selected),
      });
      setSupervisorInquiryRaw(snap);
    } else if (selected.supervisorInquiryOutcome) {
      setSupervisorInquiryResult({
        outcome: selected.supervisorInquiryOutcome,
        message: 'استعلام قبلی ثبت شده است.',
        fullName: '',
        nationalId: resolveSupervisorNationalId(selected),
      });
    }
    if (selected.workshopExpertPersonnelId) {
      setWorkshopExpertPersonnelId(String(selected.workshopExpertPersonnelId));
    }
  }, [selectedId, selected ? selected.studentId : null, selected ? selected.major : null]);

  function buildSupervisorInquiryPersistOptions(location) {
    if (!supervisorInquiryResult || !supervisorInquiryResult.outcome) {
      return {};
    }
    var nat = resolveSupervisorNationalId(location);
    var inquiredAt = new Date().toISOString();
    var snapshot = {
      outcome: supervisorInquiryResult.outcome,
      message: supervisorInquiryResult.message || '',
      fullName: supervisorInquiryResult.fullName || (supervisorInquiryRaw && supervisorInquiryRaw.fullName) || '',
      nationalId: supervisorInquiryResult.nationalId || nat || '',
      workshopExpertPersonnelId: workshopExpertPersonnelId || (supervisorInquiryRaw && supervisorInquiryRaw.personId) || '',
      inquiredAt: inquiredAt,
    };
    if (supervisorInquiryRaw && typeof supervisorInquiryRaw === 'object') {
      if (supervisorInquiryRaw.inquiryOutcome) snapshot.inquiryOutcome = supervisorInquiryRaw.inquiryOutcome;
      if (supervisorInquiryRaw.hasWorkshopExpertRole != null) {
        snapshot.hasWorkshopExpertRole = supervisorInquiryRaw.hasWorkshopExpertRole;
      }
      if (supervisorInquiryRaw.status) snapshot.status = supervisorInquiryRaw.status;
      if (supervisorInquiryRaw.personId) snapshot.personId = supervisorInquiryRaw.personId;
    }
    return {
      supervisorInquiryOutcome: supervisorInquiryResult.outcome,
      workshopExpertPersonnelId: workshopExpertPersonnelId || '',
      supervisorInquiryAt: inquiredAt,
      supervisorInquirySnapshot: snapshot,
    };
  }

  function handleSupervisorInquiryChange(data) {
    setSupervisorInquiryRaw(data || null);
    if (!data) {
      setSupervisorInquiryResult(null);
      setWorkshopExpertPersonnelId('');
      return;
    }
    var result = buildSupervisorInquiryResult(data);
    setSupervisorInquiryResult(result);
    if (result.outcome === 'has_role' && data.personId) {
      setWorkshopExpertPersonnelId(String(data.personId));
    }
  }

  function openSupervisorInquiryPopup() {
    setSupervisorInquiryPopup({ open: true, loading: false, data: null });
  }

  function closeSupervisorInquiryPopup() {
    setSupervisorInquiryPopup({ open: false, loading: false, data: null });
  }

  function renderSupervisorInquiryPopup(location) {
    if (!supervisorInquiryPopup.open || !location) return null;
    var nat = resolveSupervisorNationalId(location);
    var inquiryDone = !!(supervisorInquiryResult && supervisorInquiryResult.outcome);

    return React.createElement('div', {
      className: 'fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-3 sm:p-4',
      style: { zIndex: 'var(--z-layout-overlay)' }
    },
      React.createElement('div', { className: 'w-full max-w-lg rounded-2xl border border-[var(--border)] bg-white shadow-2xl overflow-hidden slide-up' },
        React.createElement('div', { className: 'px-4 py-3 border-b border-[var(--border)] bg-slate-50 flex items-center justify-between' },
          React.createElement('div', null,
            React.createElement('div', { className: 'font-bold text-slate-800 text-sm' }, 'استعلام سرپرست کارگاه (اختیاری)'),
            React.createElement('p', { className: 'text-[11px] text-slate-500 mt-0.5' }, 'در صورت نیاز استعلام بگیرید؛ برای تأیید محل خارجی الزامی نیست.')
          ),
          React.createElement('button', {
            onClick: closeSupervisorInquiryPopup,
            className: 'focus-ring w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center',
            'aria-label': 'بستن'
          }, React.createElement('span', { className: 'material-symbols-outlined text-base' }, 'close'))
        ),
        React.createElement('div', { className: 'p-4 space-y-4' },
          React.createElement(WorkshopSupervisorInquiryPanel, {
            inquiryOnly: true,
            nationalId: nat,
            nationalIdReadOnly: true,
            importMajor: location.major || '',
            importPosition: location.supervisorRole || 'سرپرست کارگاه',
            onInquiryChange: handleSupervisorInquiryChange,
          }),
          React.createElement('div', { className: 'flex items-center justify-end gap-2 pt-1 border-t border-slate-100' },
            React.createElement(Btn, { variant: 'secondary', onClick: closeSupervisorInquiryPopup }, 'بستن'),
            inquiryDone && React.createElement(Btn, {
              variant: 'success',
              icon: 'check',
              onClick: closeSupervisorInquiryPopup,
            }, 'تأیید و بستن')
          )
        )
      )
    );
  }

  function finishManagerDecision() {
    leaveDetailToList('outbox');
  }

  function handleApproveExternal(location) {
    if (String(location && location.status || '') !== 'submitted') {
      Actions.showToast('این درخواست در وضعیت قابل بررسی نیست.', 'error');
      return;
    }
    var inquiryOpts = buildSupervisorInquiryPersistOptions(location);
    var ok = Actions.updateLocationStatus(location.id, 'approved', Object.assign({
      actorId: currentUser ? currentUser.id : null,
      decisionMode: 'standard',
      addToLocationBank: addToLocationBank,
    }, inquiryOpts));
    if (!ok) return;
    finishManagerDecision();
  }

  function handleApproveInside(location) {
    if (String(location && location.status || '') !== 'submitted') {
      Actions.showToast('این درخواست در وضعیت قابل بررسی نیست.', 'error');
      return;
    }
    var ok = Actions.updateLocationStatus(location.id, 'approved', {
      actorId: currentUser ? currentUser.id : null,
      decisionMode: 'inside_school_classify',
    });
    if (!ok) return;
    finishManagerDecision();
    Actions.showToast(
      'محل کارورزی داخل هنرستان تأیید شد. برای ادامه می‌توانید از منوی کلاس‌بندی اقدام کنید.',
      'success',
      { mirrorToNotifications: false }
    );
  }

  function handleApprove(location, decisionMode) {
    if (decisionMode === 'inside_school_classify') {
      handleApproveInside(location);
      return;
    }
    handleApproveExternal(location);
  }

  function handleReturn(location, noteInput) {
    if (String(location && location.status || '') !== 'submitted') {
      Actions.showToast('این درخواست در وضعیت قابل بررسی نیست.', 'error');
      return;
    }
    const note = String(noteInput || '').trim();
    if (!note) {
      Actions.showToast('برای بازگشت، نوشتن پیام الزامی است.', 'error');
      return;
    }
    var ok = Actions.updateLocationStatus(location.id, 'returned', { note: note, actorId: currentUser ? currentUser.id : null });
    if (!ok) return;
    finishManagerDecision();
  }

  function openDecisionPopup(kind) {
    if (kind !== 'return') return;
    if (!selected || String(selected.status || '') !== 'submitted') {
      Actions.showToast('این درخواست در وضعیت قابل بررسی نیست.', 'error');
      return;
    }
    setDecisionPopup({ open: true, kind: kind, note: '' });
  }

  function closeDecisionPopup() {
    setDecisionPopup({ open: false, kind: '', note: '' });
  }

  function submitDecisionPopup(location) {
    const note = String(decisionPopup.note || '').trim();
    if (!note) {
      Actions.showToast('لطفا پیام را وارد کنید.', 'error', { mirrorToNotifications: false });
      return;
    }
    if (decisionPopup.kind === 'return') {
      handleReturn(location, note);
      return;
    }
    closeDecisionPopup();
  }

  function resolveLastWorkflowSummary(loc) {
    var status = loc && loc.status ? loc.status : 'draft';
    var statusFa =
      typeof STATUS_LABELS !== 'undefined' && STATUS_LABELS[status]
        ? STATUS_LABELS[status]
        : (status === 'submitted' ? 'در انتظار بررسی'
          : status === 'approved' ? 'تایید شده'
          : status === 'returned' ? 'بازگشت جهت اصلاح'
          : status === 'rejected' ? 'رد شده'
          : status === 'draft' ? 'پیش‌نویس'
          : status);
    var lastAction =
      status === 'returned' ? 'بازگشت جهت اصلاح'
      : status === 'approved' ? 'تأیید محل کارورزی'
      : status === 'rejected' ? 'رد درخواست'
      : status === 'submitted' ? 'ارسال برای بررسی مدیر'
      : 'ثبت اطلاعات';
    var actor =
      loc && (loc.decidedByName || loc.reviewedByName || loc.updatedByName || loc.actorName)
        ? (loc.decidedByName || loc.reviewedByName || loc.updatedByName || loc.actorName)
        : (status === 'submitted' ? (loc.studentName || 'هنرجو') : '—');
    var whenRaw = loc && (loc.decidedAt || loc.reviewedAt || loc.updatedAt || loc.createdAt);
    var when = whenRaw
      ? (typeof Formatters !== 'undefined' && Formatters.displayValue
        ? Formatters.displayValue(whenRaw, { kind: 'datetime' })
        : String(whenRaw))
      : '—';
    return { status: status, statusFa: statusFa, lastAction: lastAction, actor: actor, when: when };
  }

  function buildManagerLocationDetailProps(loc) {
    var student = studentById[String(loc.studentId || '')] || {};
    var majorCode = String(
      loc.majorCode ||
      student.majorCode ||
      (loc.major && /^\d+$/.test(String(loc.major).trim()) ? loc.major : '') ||
      (student.major && /^\d+$/.test(String(student.major).trim()) ? student.major : '') ||
      ''
    ).trim();
    var majorLabel = '-';
    var titleHint = String(loc.majorTitle || student.majorTitle || '').trim();
    if (titleHint && !/^\d+$/.test(titleHint)) {
      majorLabel = titleHint;
    } else if (majorCode && typeof getSidaMajorLabel === 'function') {
      var fromCatalog = getSidaMajorLabel(majorCode);
      if (fromCatalog && fromCatalog !== ('رشته ' + majorCode)) majorLabel = fromCatalog;
      else majorLabel = fa(majorCode);
    } else if (student.majorTitle) {
      majorLabel = student.majorTitle;
    } else if (loc.major && !/^\d+$/.test(String(loc.major).trim())) {
      majorLabel = loc.major;
    }
    var guardianRelation = loc.guardianRelation || loc.parentRelation || null;
    if (
      !guardianRelation &&
      detailGuardianFamily.studentId === loc.studentId &&
      detailGuardianFamily.guardian &&
      detailGuardianFamily.guardian.relation
    ) {
      guardianRelation = detailGuardianFamily.guardian.relation;
    }
    return {
      record: loc,
      student: {
        name: loc.studentName || student.name || '-',
        natCode: resolveStudentNatCode(loc),
        school: student.school || loc.school || '-',
        schoolLocalId: loc.schoolLocalId || loc.schoolCode || student.schoolLocalId || student.schoolCode || '',
        grade: student.grade != null && student.grade !== '' ? student.grade : loc.grade,
        studyProvince: loc.homeProvince || student.province || '-',
        studyRegion: loc.homeRegion || student.region || '-',
        homeProvince: loc.homeProvince || student.province || '',
        homeRegion: loc.homeRegion || student.region || '',
        internshipTerritoryGuest: !!loc.internshipTerritoryGuest,
        majorLabel: majorLabel,
        major: loc.major || student.major,
        majorCode: majorCode || undefined,
        courseHours: student.courseHours != null && student.courseHours !== ''
          ? student.courseHours
          : loc.courseHours,
        isGuest: !!student.internshipGuestActive,
        guestOriginSchool: student.internshipGuestOriginSchool || '',
        guestOriginProvince: student.internshipGuestOriginProvince || '',
        guestOriginRegion: student.internshipGuestOriginRegion || ''
      },
      guardian: {
        firstName: loc.parentFirstName,
        lastName: loc.parentLastName,
        phone: loc.parentPhone || loc.guardianPhone,
        fullName: loc.guardianName,
        relation: guardianRelation,
        manualEntry: !!loc.guardianManualEntry,
      },
      detailAudience: 'staff',
      consentEntity: loc,
      consentHandlers: consentFileHandlers,
      onMapView: function () { setMapViewOpen(true); },
      showConfirmBadges: false,
      requestMeta: {
        createdAt: loc.createdAt,
        updatedAt: loc.updatedAt
      }
    };
  }

  function renderDecisionPopup(location) {
    if (!decisionPopup.open) return null;
    const title = 'بازگشت جهت اصلاح';
    const placeholder = 'توضیح دهید چه بخشی نیاز به اصلاح دارد...';
    const note = String(decisionPopup.note || '');
    const canSubmit = note.trim().length > 0;

    return React.createElement('div', {
      className: 'fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-3 sm:p-4',
      style: { zIndex: 'var(--z-layout-overlay)' }
    },
      React.createElement('div', { className: 'w-full max-w-lg rounded-2xl border border-[var(--border)] bg-white shadow-2xl overflow-hidden slide-up' },
        React.createElement('div', { className: 'px-4 py-3 border-b border-[var(--border)] bg-amber-50/80 flex items-center justify-between' },
          React.createElement('div', null,
            React.createElement('div', { className: 'font-bold text-amber-950 text-sm' }, title),
            React.createElement('p', { className: 'text-[11px] text-amber-800/80 mt-0.5' },
              'درخواست به هنرجو برمی‌گردد تا اطلاعات را اصلاح و مجدداً ارسال کند.'
            )
          ),
          React.createElement('button', {
            onClick: closeDecisionPopup,
            className: 'focus-ring w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80 flex items-center justify-center',
            'aria-label': 'بستن'
          }, React.createElement('span', { className: 'material-symbols-outlined text-base' }, 'close'))
        ),
        React.createElement('div', { className: 'p-4 space-y-3' },
          React.createElement('label', { className: 'block text-sm font-semibold text-slate-800' },
            'توضیح اصلاح',
            React.createElement('span', { className: 'text-red-600 mr-1' }, '*')
          ),
          React.createElement('textarea', {
            value: note,
            onChange: function (e) { setDecisionPopup(function (p) { return Object.assign({}, p, { note: e.target.value }); }); },
            placeholder: placeholder,
            className: 'focus-ring w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm resize-none outline-none bg-white',
            rows: 4,
            maxLength: 400,
            required: true
          }),
          React.createElement('div', { className: 'flex items-center justify-between gap-2' },
            React.createElement('span', { className: 'text-[11px] text-slate-400' },
              (typeof Formatters !== 'undefined' && Formatters.toPersianDigits
                ? Formatters.toPersianDigits(String(note.length))
                : String(note.length)) + ' / ۴۰۰'
            ),
            React.createElement('div', { className: 'flex items-center gap-2' },
              React.createElement(Btn, { variant: 'secondary', onClick: closeDecisionPopup }, 'انصراف'),
              React.createElement(Btn, {
                variant: 'outline',
                disabled: !canSubmit,
                onClick: function () { submitDecisionPopup(location); }
              }, 'ثبت بازگشت')
            )
          )
        )
      )
    );
  }

  function renderManagerStickyActions(location) {
    if (!location) return null;
    return React.createElement('div', {
      className: 'lrdv-sticky-actions',
      role: 'region',
      'aria-label': 'اقدامات مدیر'
    },
      React.createElement('div', { className: 'lrdv-sticky-actions__inner' },
        React.createElement('div', { className: 'lrdv-sticky-actions__title' }, 'اقدامات مدیر'),
        React.createElement('div', { className: 'lrdv-sticky-actions__grid' },
          React.createElement('div', { className: 'lrdv-sticky-card lrdv-sticky-card--out' },
            React.createElement('div', { className: 'lrdv-sticky-card__label' }, 'تأیید محل خارج از هنرستان'),
            React.createElement('button', {
              type: 'button',
              className: 'lrdv-sticky-btn lrdv-sticky-btn--success focus-ring',
              onClick: function () { handleApproveExternal(location); },
            },
              React.createElement('span', { className: 'material-symbols-outlined' }, 'check'),
              'تأیید خارج'
            ),
            React.createElement('label', { className: 'lrdv-sticky-check' },
              React.createElement('input', {
                type: 'checkbox',
                checked: addToLocationBank,
                onChange: function (e) { setAddToLocationBank(!!(e && e.target && e.target.checked)); },
              }),
              React.createElement('span', null, 'افزودن به بانک محل (اختیاری)')
            )
          ),
          React.createElement('div', { className: 'lrdv-sticky-card lrdv-sticky-card--in' },
            React.createElement('div', { className: 'lrdv-sticky-card__label' }, 'تأیید کارورزی داخل هنرستان'),
            React.createElement('button', {
              type: 'button',
              className: 'lrdv-sticky-btn lrdv-sticky-btn--primary focus-ring',
              title: 'جایگزینی محل با داده هنرستان و ادامه کلاس‌بندی داخلی',
              onClick: function () { handleApproveInside(location); },
            },
              React.createElement('span', { className: 'material-symbols-outlined' }, 'school'),
              'تأیید داخل هنرستان'
            ),
            React.createElement('div', {
              className: 'lrdv-sticky-check lrdv-sticky-check--pad',
              'aria-hidden': true,
            })
          ),
          React.createElement('div', { className: 'lrdv-sticky-card lrdv-sticky-card--return' },
            React.createElement('div', { className: 'lrdv-sticky-card__label' }, 'بازگشت جهت اصلاح'),
            React.createElement('button', {
              type: 'button',
              className: 'lrdv-sticky-btn lrdv-sticky-btn--return focus-ring',
              onClick: function () { openDecisionPopup('return'); },
            },
              React.createElement('span', { className: 'material-symbols-outlined' }, 'undo'),
              'بازگشت جهت اصلاح'
            ),
            React.createElement('div', {
              className: 'lrdv-sticky-check lrdv-sticky-check--pad',
              'aria-hidden': true,
            })
          )
        )
      )
    );
  }

  function renderWorkflowSummaryCard(location) {
    var summary = resolveLastWorkflowSummary(location);
    return React.createElement('section', { className: 'lrdv-workflow-card' },
      React.createElement('div', { className: 'lrdv-workflow-card__head' },
        React.createElement('h3', { className: 'lrdv-workflow-card__title' }, 'گردش کار'),
        React.createElement('button', {
          type: 'button',
          className: 'lrdv-workflow-card__link focus-ring',
          onClick: function () { setWorkflowHistoryOpen(function (v) { return !v; }); }
        }, workflowHistoryOpen ? 'بستن تاریخچه' : 'مشاهده تاریخچه کامل')
      ),
      React.createElement('div', { className: 'lrdv-workflow-card__grid' },
        React.createElement('div', { className: 'lrdv-kv' },
          React.createElement('div', { className: 'lrdv-kv__label' }, 'وضعیت فعلی'),
          React.createElement('div', { className: 'lrdv-kv__value' },
            React.createElement(StatusBadge, { status: summary.status })
          )
        ),
        React.createElement('div', { className: 'lrdv-kv' },
          React.createElement('div', { className: 'lrdv-kv__label' }, 'آخرین اقدام'),
          React.createElement('div', { className: 'lrdv-kv__value' }, summary.lastAction)
        ),
        React.createElement('div', { className: 'lrdv-kv' },
          React.createElement('div', { className: 'lrdv-kv__label' }, 'انجام‌دهنده'),
          React.createElement('div', { className: 'lrdv-kv__value' }, summary.actor)
        ),
        React.createElement('div', { className: 'lrdv-kv' },
          React.createElement('div', { className: 'lrdv-kv__label' }, 'تاریخ'),
          React.createElement('div', { className: 'lrdv-kv__value' }, summary.when)
        )
      ),
      workflowHistoryOpen && React.createElement('div', { className: 'lrdv-workflow-card__history' },
        renderLocationFlowTimeline(location)
      )
    );
  }

  if (selected) {
    const status = selected.status || 'draft';
    // فقط «ارسال‌شده به مدیر» قابل اقدام است؛ بعد از بازگشت، تا ارسال مجدد هنرجو اقدامی مجاز نیست.
    const canAct = status === 'submitted';
    const introLetterEnabled =
      typeof isIntroductionLetterEnabled === 'function' && isIntroductionLetterEnabled();
    const introSoonBadgeClass =
      'inline-flex rounded-md border border-slate-200/80 bg-slate-100/80 px-1.5 py-0.5 text-[0.62rem] font-semibold text-slate-500';
    return React.createElement(React.Fragment, null,
      React.createElement('div', {
        className: 'lrdv-detail-page lrdv-detail-page--compact space-y-3 fade-in' + (canAct ? ' lrdv-detail-page--with-sticky' : '')
      },
      React.createElement('button', {
        onClick: closeDetail,
        className: 'focus-ring inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800'
      },
        React.createElement(MIcon, { icon: 'arrow_forward', className: 'text-base' }),
        'بازگشت به لیست بررسی'
      ),

      React.createElement('div', { className: 'lrdv-detail-header' },
        React.createElement('div', { className: 'lrdv-detail-header__main' },
          React.createElement('h1', { className: 'lrdv-detail-header__title' }, 'جزئیات محل کارورزی'),
          React.createElement('p', { className: 'lrdv-detail-header__subtitle' },
            'بررسی اطلاعات محل و تصمیم‌گیری مدیر'
          )
        ),
        React.createElement('div', { className: 'lrdv-detail-header__actions' },
          React.createElement(StatusBadge, { status: status }),
          React.createElement(Btn, {
            variant: 'outline',
            size: 'sm',
            icon: 'print',
            onClick: function () {
              var printPayload = buildLocationRegistrationDetailPrintPayload(buildManagerLocationDetailProps(selected));
              openLocationDetailPrint(printPayload);
            },
          }, 'پرینت محل کارورزی'),
          status === 'approved' && React.createElement(Btn, {
            variant: 'success',
            size: 'sm',
            icon: 'receipt_long',
            onClick: function () { openLocationPrint(selected.id); },
          }, 'رسید تایید'),
          status === 'approved' && isOutsideSchoolApprovedLocation(selected) &&
            React.createElement('div', { className: 'inline-flex items-center gap-2' },
              React.createElement(Btn, {
                variant: introLetterEnabled ? 'primary' : 'outline',
                size: 'sm',
                icon: 'description',
                disabled: !introLetterEnabled,
                onClick: function () {
                  if (introLetterEnabled) openIntroductionLetterPrint(selected.id);
                },
              }, 'معرفینامه کارآموزی'),
              !introLetterEnabled &&
                React.createElement('span', { className: introSoonBadgeClass }, 'به‌زودی')
            )
        )
      ),

      React.createElement(LocationRegistrationDetailView, Object.assign({}, buildManagerLocationDetailProps(selected), {
        variant: 'review'
      })),

      selected.correctionNote && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800' },
        React.createElement('div', { className: 'font-semibold mb-1' }, 'توضیح بازگشت'),
        React.createElement('div', null, selected.correctionNote)
      ),

      renderWorkflowSummaryCard(selected),

      !canAct && React.createElement('div', { className: 'lrdv-readonly-note' },
        'این درخواست قبلاً تعیین وضعیت شده و در حال حاضر قابل اقدام نیست.'
      ),

      canAct && renderManagerStickyActions(selected)
    ),
      renderConsentPreviewModal(),
      renderDecisionPopup(selected),
      mapViewOpen && React.createElement(LocationMapViewModal, {
        open: mapViewOpen,
        onClose: function () { setMapViewOpen(false); },
        mapLat: selected.mapLat,
        mapLng: selected.mapLng,
        mapLink: selected.mapLink,
        title: 'موقعیت مرکز کارورزی',
      })
    );
  }

  return React.createElement(React.Fragment, null,
    React.createElement('div', { className: 'dashboard-page space-y-4 fade-in' },
      React.createElement('div', { className: 'flex flex-wrap items-start justify-between gap-3' },
        React.createElement('div', { className: 'min-w-0' },
          React.createElement('h1', { className: 'text-xl font-bold text-slate-900' }, 'بررسی محل کارآموزی'),
          React.createElement('p', { className: 'mt-1 max-w-3xl text-xs leading-5 text-slate-500' },
            'مدیریت درخواست‌های ثبت محل و پیگیری تصمیم‌های مدرسه'
          )
        )
      ),

      React.createElement('div', { className: 'border-b border-slate-200' },
        React.createElement('div', {
          className: 'flex flex-wrap gap-1',
          role: 'tablist',
          'aria-label': 'صندوق‌های بررسی محل'
        },
          tabConfigs.map(function (tab) {
            var isActive = activeTab === tab.key;
            return React.createElement('button', {
              key: tab.key,
              type: 'button',
              role: 'tab',
              'aria-selected': isActive,
              onClick: function () { setActiveTab(tab.key); },
              className:
                '-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ' +
                (isActive
                  ? 'border-[var(--role-600,var(--primary))] text-[var(--role-800,var(--primary))]'
                  : 'border-transparent text-slate-500 hover:text-slate-700')
            },
              React.createElement('span', null, tab.label),
              React.createElement('span', {
                className:
                  'inline-flex min-w-5 items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-bold ' +
                  (isActive
                    ? 'bg-[var(--role-50,var(--primary-soft))] text-[var(--role-800,var(--primary))]'
                    : 'bg-slate-100 text-slate-500')
              }, fa(tab.count))
            );
          })
        )
      ),

      React.createElement('div', { className: 'space-y-2' },
        React.createElement('div', { className: 'flex w-full flex-wrap items-center justify-between gap-3' },
          React.createElement('div', { className: 'relative w-72 min-w-0 shrink sm:w-96' },
            React.createElement('span', {
              className: 'pointer-events-none absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center text-slate-400'
            },
              React.createElement('span', { className: 'material-symbols-outlined text-[18px] leading-none' }, 'search')
            ),
            React.createElement('input', {
              type: 'text',
              value: advancedSearch,
              placeholder: 'جستجو کنید',
              onChange: function (e) { setAdvancedSearch(e.target.value); },
              className: 'h-9 w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-3 pr-9 text-sm text-slate-700 outline-none transition focus:border-[var(--role-300,var(--primary))] focus:ring-2 focus:ring-[var(--role-100,#ede9fe)]',
              'aria-label': 'جست‌وجو در درخواست‌های محل'
            })
          ),
          React.createElement('div', { className: 'flex shrink-0 flex-wrap items-center gap-2' },
            React.createElement('div', {
              className: 'inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50/80 p-0.5',
              role: 'group',
              'aria-label': 'نحوه نمایش'
            },
              DISPLAY_MODES.map(function (item) {
                var active = displayMode === item.key;
                return React.createElement('button', {
                  key: item.key,
                  type: 'button',
                  title: item.label,
                  'aria-label': item.label,
                  'aria-pressed': active ? 'true' : 'false',
                  onClick: function () { setDisplayMode(item.key); },
                  className:
                    'inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors ' +
                    (active
                      ? 'border border-[var(--role-300,var(--primary))] bg-white text-[var(--role-800,var(--primary))] shadow-sm'
                      : 'border border-transparent text-slate-500 hover:bg-white/80 hover:text-slate-700')
                },
                  React.createElement('span', { className: 'material-symbols-outlined text-[18px] leading-none' }, item.icon),
                  React.createElement('span', { className: 'hidden sm:inline' }, item.label)
                );
              })
            ),
            React.createElement('div', { className: 'relative', ref: filtersMenuRef },
              React.createElement('button', {
                type: 'button',
                onClick: function () {
                  setFiltersMenuOpen(function (v) { return !v; });
                },
                className:
                  'relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition ' +
                  (filtersMenuOpen || activeSelectFilterCount
                    ? 'border-[var(--role-700,var(--primary))] bg-[var(--role-600,var(--primary))] text-white shadow-sm'
                    : 'border-[var(--role-200,#ddd6fe)] bg-[var(--role-50,var(--primary-soft))] text-[var(--role-800,var(--primary))] hover:bg-[var(--role-100,#ede9fe)]'),
                title: 'فیلترها',
                'aria-expanded': filtersMenuOpen ? 'true' : 'false'
              },
                React.createElement('span', { className: 'material-symbols-outlined text-lg leading-none' }, 'filter_alt'),
                'فیلترها',
                activeSelectFilterCount
                  ? React.createElement('span', {
                      className: 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/25 px-1.5 text-[11px] font-bold'
                    }, fa(activeSelectFilterCount))
                  : null
              ),
              filtersMenuOpen
                ? React.createElement('div', {
                    className: 'absolute left-0 z-30 mt-2 max-h-[75vh] w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg',
                    dir: 'rtl'
                  },
                    React.createElement('div', { className: 'mb-2 flex items-center justify-between gap-2' },
                      React.createElement('p', { className: 'text-xs font-bold text-slate-800' }, 'فیلترها'),
                      React.createElement('button', {
                        type: 'button',
                        onClick: function () { setFiltersMenuOpen(false); },
                        className: 'text-slate-400 hover:text-slate-600'
                      },
                        React.createElement('span', { className: 'material-symbols-outlined text-base' }, 'close')
                      )
                    ),
                    React.createElement('div', { className: 'space-y-3' },
                      advancedFilterFields.map(function (filter) {
                        return React.createElement('div', { key: filter.key, className: 'space-y-1.5' },
                          React.createElement('label', {
                            className: 'block text-[11px] font-semibold text-slate-600 text-right'
                          }, filter.label),
                          renderLocationFilterField(filter)
                        );
                      })
                    ),
                    hasLocationClientFilter
                      ? React.createElement('button', {
                          type: 'button',
                          onClick: function () { resetLocationAdvancedFilters(); },
                          className: 'mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100'
                        },
                          React.createElement('span', { className: 'material-symbols-outlined text-base leading-none' }, 'filter_alt_off'),
                          'پاک کردن فیلترها'
                        )
                      : null
                  )
                : null
            )
          )
        ),

        hasLocationClientFilter
          ? React.createElement('div', { className: 'flex flex-wrap items-center gap-1.5' },
              String(advancedSearch || '').trim()
                ? React.createElement('button', {
                    type: 'button',
                    onClick: function () { clearLocationFilterKey('search'); },
                    className: 'inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700'
                  },
                    'جستجو: ' + advancedSearch,
                    React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'close')
                  )
                : null,
              advancedFilterFields.map(function (filter) {
                var raw = filter.value == null ? '' : String(filter.value);
                var isActive = filter.type === 'date'
                  ? !!raw.trim()
                  : raw !== 'all' && raw !== '';
                if (!isActive) return null;
                return React.createElement('button', {
                  key: 'chip-' + filter.key,
                  type: 'button',
                  onClick: function () { clearLocationFilterKey(filter.key); },
                  className: 'inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700'
                },
                  filter.label + ': ' + locationFilterChipLabel(filter),
                  React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'close')
                );
              })
            )
          : null,

        React.createElement('p', { className: 'text-xs text-slate-500' },
          filtered.length
            ? ('نمایش ' + fa(filtered.length) + ' مورد از ' + fa(tabbedLocations.length))
            : 'موردی برای نمایش یافت نشد'
        )
      ),

      React.createElement('div', { key: 'location-review-list-' + listViewKey },
        renderLocationListContent()
      )
    ),
    renderConsentPreviewModal()
  );
}

          