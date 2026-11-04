// ===================== HR MANAGEMENT PAGE (نیروی انسانی) =====================

function HRManagementPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });

  var _hrTab = React.useState('educational');
  var hrTab = _hrTab[0];
  var setHrTab = _hrTab[1];

  var _search = React.useState('');
  var search = _search[0];
  var setSearch = _search[1];

  var _roleFilter = React.useState('all');
  var roleFilter = _roleFilter[0];
  var setRoleFilter = _roleFilter[1];

  var _assignFilter = React.useState('all');
  var assignFilter = _assignFilter[0];
  var setAssignFilter = _assignFilter[1];

  var _guestFilter = React.useState('all');
  var guestFilter = _guestFilter[0];
  var setGuestFilter = _guestFilter[1];

  var _filtersOpen = React.useState(false);
  var filtersOpen = _filtersOpen[0];
  var setFiltersOpen = _filtersOpen[1];
  var filtersMenuRef = React.useRef(null);

  var _listPage = React.useState(1);
  var listPage = _listPage[0];
  var setListPage = _listPage[1];
  var _listPageSize = React.useState(10);
  var listPageSize = _listPageSize[0];
  var setListPageSize = _listPageSize[1];

  var _educational = React.useState([]);
  var educational = _educational[0];
  var setEducational = _educational[1];

  var _administrative = React.useState([]);
  var administrative = _administrative[0];
  var setAdministrative = _administrative[1];

  var _loadingEdu = React.useState(true);
  var loadingEdu = _loadingEdu[0];
  var setLoadingEdu = _loadingEdu[1];

  var _loadingAdmin = React.useState(false);
  var loadingAdmin = _loadingAdmin[0];
  var setLoadingAdmin = _loadingAdmin[1];

  var _loadError = React.useState('');
  var loadError = _loadError[0];
  var setLoadError = _loadError[1];

  var _adminLoaded = React.useState(false);
  var adminLoaded = _adminLoaded[0];
  var setAdminLoaded = _adminLoaded[1];

  var _guestPolicy = React.useState(false);
  var guestTeacherAddEnabled = _guestPolicy[0];
  var setGuestTeacherAddEnabled = _guestPolicy[1];
  var _guestRemovalPolicy = React.useState(false);
  var guestTeacherRemovalEnabled = _guestRemovalPolicy[0];
  var setGuestTeacherRemovalEnabled = _guestRemovalPolicy[1];
  var _guestDisabledMessage = React.useState('افزودن هنرآموز مهمان از تنظیمات فرایند کلاس‌بندی غیرفعال است.');
  var guestDisabledMessage = _guestDisabledMessage[0];
  var setGuestDisabledMessage = _guestDisabledMessage[1];

  var _guestModalOpen = React.useState(false);
  var guestModalOpen = _guestModalOpen[0];
  var setGuestModalOpen = _guestModalOpen[1];
  var _guestNationalId = React.useState('');
  var guestNationalId = _guestNationalId[0];
  var setGuestNationalId = _guestNationalId[1];
  var _guestLookup = React.useState(null);
  var guestLookupResult = _guestLookup[0];
  var setGuestLookupResult = _guestLookup[1];
  var _guestFormError = React.useState('');
  var guestFormError = _guestFormError[0];
  var setGuestFormError = _guestFormError[1];
  var _guestInquiryBusy = React.useState(false);
  var guestInquiryBusy = _guestInquiryBusy[0];
  var setGuestInquiryBusy = _guestInquiryBusy[1];
  var _guestAssignBusy = React.useState(false);
  var guestAssignBusy = _guestAssignBusy[0];
  var setGuestAssignBusy = _guestAssignBusy[1];
  var _guestResponsibilityAck = React.useState(false);
  var guestResponsibilityAck = _guestResponsibilityAck[0];
  var setGuestResponsibilityAck = _guestResponsibilityAck[1];

  var _guestDetail = React.useState(null);
  var guestDetailRow = _guestDetail[0];
  var setGuestDetailRow = _guestDetail[1];

  var guestBusy = guestInquiryBusy || guestAssignBusy;

  var _grantModalOpen = React.useState(false);
  var grantModalOpen = _grantModalOpen[0];
  var setGrantModalOpen = _grantModalOpen[1];
  var _grantNationalId = React.useState('');
  var grantNationalId = _grantNationalId[0];
  var setGrantNationalId = _grantNationalId[1];
  var _grantLookup = React.useState(null);
  var grantLookup = _grantLookup[0];
  var setGrantLookup = _grantLookup[1];
  var _grantFormError = React.useState('');
  var grantFormError = _grantFormError[0];
  var setGrantFormError = _grantFormError[1];
  var _grantInquiryBusy = React.useState(false);
  var grantInquiryBusy = _grantInquiryBusy[0];
  var setGrantInquiryBusy = _grantInquiryBusy[1];
  var _grantAssignBusy = React.useState(false);
  var grantAssignBusy = _grantAssignBusy[0];
  var setGrantAssignBusy = _grantAssignBusy[1];
  var _grantAck = React.useState(false);
  var grantAck = _grantAck[0];
  var setGrantAck = _grantAck[1];
  var _grantCadreKind = React.useState('educational');
  var grantCadreKind = _grantCadreKind[0];
  var setGrantCadreKind = _grantCadreKind[1];
  var _grantPositionCode = React.useState('');
  var grantPositionCode = _grantPositionCode[0];
  var setGrantPositionCode = _grantPositionCode[1];
  var grantBusy = grantInquiryBusy || grantAssignBusy;
  var _grantPolicyEnabled = React.useState(false);
  var grantPolicyEnabled = _grantPolicyEnabled[0];
  var setGrantPolicyEnabled = _grantPolicyEnabled[1];
  var _grantRemovalPolicy = React.useState(false);
  var grantRemovalEnabled = _grantRemovalPolicy[0];
  var setGrantRemovalEnabled = _grantRemovalPolicy[1];
  var _grantAllowEducational = React.useState(true);
  var grantAllowEducational = _grantAllowEducational[0];
  var setGrantAllowEducational = _grantAllowEducational[1];
  var _grantAllowAdministrative = React.useState(true);
  var grantAllowAdministrative = _grantAllowAdministrative[0];
  var setGrantAllowAdministrative = _grantAllowAdministrative[1];
  var _grantDisabledMessage = React.useState('افزودن دستی نیروی انسانی از تنظیمات زمان اجرا غیرفعال است.');
  var grantDisabledMessage = _grantDisabledMessage[0];
  var setGrantDisabledMessage = _grantDisabledMessage[1];
  var _grantEndPersonnelId = React.useState('');
  var grantEndPersonnelId = _grantEndPersonnelId[0];
  var setGrantEndPersonnelId = _grantEndPersonnelId[1];

  var _hrRemoveTarget = React.useState(null);
  var hrRemoveTarget = _hrRemoveTarget[0];
  var setHrRemoveTarget = _hrRemoveTarget[1];
  var _hrRemoveImpact = React.useState(null);
  var hrRemoveImpact = _hrRemoveImpact[0];
  var setHrRemoveImpact = _hrRemoveImpact[1];
  var _hrRemoveAck = React.useState(false);
  var hrRemoveAck = _hrRemoveAck[0];
  var setHrRemoveAck = _hrRemoveAck[1];
  var _hrRemoveReason = React.useState('');
  var hrRemoveReason = _hrRemoveReason[0];
  var setHrRemoveReason = _hrRemoveReason[1];
  var _hrRemoveError = React.useState('');
  var hrRemoveError = _hrRemoveError[0];
  var setHrRemoveError = _hrRemoveError[1];
  var _hrRemoveBusy = React.useState(false);
  var hrRemoveBusy = _hrRemoveBusy[0];
  var setHrRemoveBusy = _hrRemoveBusy[1];

  var GUEST_RESPONSIBILITY_ACK_TEXT =
    'این هنرآموز در سرویس منابع انسانی شناسایی نشده است. در صورت ثبت و اضافه‌کردن ایشان، مسئولیت صحت اطلاعات و تبعات ناشی از این اقدام بر عهده شما خواهد بود.';

  var canWriteHr = typeof legacyCanRenderWriteActions === 'function'
    && legacyCanRenderWriteActions('hr', currentUser);

  React.useEffect(function () {
    if (typeof GuestTeacherApi === 'undefined' || !GuestTeacherApi.fetchPolicy) {
      setGuestTeacherAddEnabled(false);
      return;
    }
    var cancelled = false;
    GuestTeacherApi.fetchPolicy()
      .then(function (policy) {
        if (cancelled) return;
        setGuestTeacherAddEnabled(!!(policy && policy.enabled));
        setGuestTeacherRemovalEnabled(!!(policy && policy.removalEnabled));
        if (policy && policy.disabledMessageFa) setGuestDisabledMessage(policy.disabledMessageFa);
      })
      .catch(function () {
        if (cancelled) return;
        setGuestTeacherAddEnabled(false);
        setGuestTeacherRemovalEnabled(false);
      });
    return function () { cancelled = true; };
  }, []);

  React.useEffect(function () {
    if (typeof ManagerGrantApi === 'undefined' || !ManagerGrantApi.fetchPolicy) {
      setGrantPolicyEnabled(false);
      return;
    }
    var cancelled = false;
    ManagerGrantApi.fetchPolicy()
      .then(function (policy) {
        if (cancelled || !policy) return;
        setGrantPolicyEnabled(!!policy.enabled);
        setGrantRemovalEnabled(policy.removalEnabled === true);
        setGrantAllowEducational(policy.allowEducational !== false);
        setGrantAllowAdministrative(policy.allowAdministrative !== false);
        if (policy.disabledMessageFa) setGrantDisabledMessage(policy.disabledMessageFa);
      })
      .catch(function () {
        if (cancelled) return;
        setGrantPolicyEnabled(false);
        setGrantRemovalEnabled(false);
      });
    return function () { cancelled = true; };
  }, []);

  React.useEffect(function () {
    if (typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.loadEducationalPersonnel) {
      setEducational([]);
      setLoadingEdu(false);
      setLoadError('سرویس پرسنل آموزشی در دسترس نیست.');
      return;
    }
    setLoadingEdu(true);
    setLoadError('');
    ClassificationFlowApi.loadEducationalPersonnel()
      .then(function (rows) {
        setEducational(Array.isArray(rows) ? rows : []);
      })
      .catch(function (err) {
        setEducational([]);
        setLoadError((err && err.message) || 'بارگذاری پرسنل آموزشی ناموفق بود.');
      })
      .finally(function () {
        setLoadingEdu(false);
      });
  }, []);

  function loadAdministrative() {
    if (typeof StaffAssignmentFlowApi === 'undefined' || !StaffAssignmentFlowApi.loadAdministrativePersonnel) {
      setAdministrative([]);
      if (hrTab === 'administrative') setLoadError('سرویس عوامل اداری در دسترس نیست.');
      setAdminLoaded(true);
      return;
    }
    setLoadingAdmin(true);
    if (hrTab === 'administrative') setLoadError('');
    StaffAssignmentFlowApi.loadAdministrativePersonnel()
      .then(function (rows) {
        setAdministrative(Array.isArray(rows) ? rows : []);
        setAdminLoaded(true);
      })
      .catch(function (err) {
        setAdministrative([]);
        setAdminLoaded(true);
        if (hrTab === 'administrative') {
          setLoadError((err && err.message) || 'بارگذاری عوامل اداری ناموفق بود.');
        }
      })
      .finally(function () {
        setLoadingAdmin(false);
      });
  }

  // شمارندهٔ تب و کارت‌ها باید از ابتدا درست باشد — نه فقط بعد از باز کردن تب
  React.useEffect(function () {
    if (adminLoaded || loadingAdmin) return;
    loadAdministrative();
  }, []);

  React.useEffect(function () {
    if (!filtersOpen) return undefined;
    function onDocPointerDown(e) {
      var root = filtersMenuRef.current;
      if (!root) return;
      if (e && e.target && root.contains(e.target)) return;
      setFiltersOpen(false);
    }
    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('touchstart', onDocPointerDown);
    return function () {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('touchstart', onDocPointerDown);
    };
  }, [filtersOpen]);

  var filteredEducational = React.useMemo(function () {
    var needle = String(search || '').trim().toLowerCase();
    return (educational || []).filter(function (row) {
      var role = String(row.role || row.personnelRole || 'supervisor');
      if (roleFilter !== 'all' && role !== roleFilter) return false;
      var taken = !!(row.classificationSlotTaken || Number(row.assignedClassCount) > 0);
      if (assignFilter === 'assigned' && !taken) return false;
      if (assignFilter === 'free' && taken) return false;
      if (guestFilter === 'guest' && !row.guestFlag) return false;
      if (guestFilter === 'own' && row.guestFlag) return false;
      if (!needle) return true;
      var hay = [row.displayName, row.fullName, row.nationalId, row.major, row.personnelPosition]
        .map(function (x) { return String(x || '').toLowerCase(); })
        .join(' ');
      return hay.indexOf(needle) >= 0;
    });
  }, [educational, search, roleFilter, assignFilter, guestFilter]);

  var administrativeMerged = administrative || [];

  var filteredAdministrative = React.useMemo(function () {
    var needle = String(search || '').trim().toLowerCase();
    return (administrativeMerged || []).filter(function (row) {
      if (!needle) return true;
      var hay = [
        row.displayName,
        row.fullName,
        row.nationalId,
        row.personnelPosition,
        row.personnelPositionLabel,
        row.employeeId,
      ]
        .map(function (x) { return String(x || '').toLowerCase(); })
        .join(' ');
      return hay.indexOf(needle) >= 0;
    });
  }, [administrativeMerged, search]);

  var supervisorCount = (educational || []).filter(function (r) {
    return String(r.role || r.personnelRole || 'supervisor') === 'supervisor';
  }).length;
  var workshopCount = (educational || []).filter(function (r) {
    return String(r.role || r.personnelRole) === 'workshop_expert';
  }).length;
  var assignedCount = (educational || []).filter(function (r) {
    return !!(r.classificationSlotTaken || Number(r.assignedClassCount) > 0);
  }).length;
  var freeCount = Math.max(0, (educational || []).length - assignedCount);
  var adminCount = (administrativeMerged || []).length;

  function clearFilters() {
    setSearch('');
    setRoleFilter('all');
    setAssignFilter('all');
    setGuestFilter('all');
  }

  function reloadEducational() {
    if (typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.loadEducationalPersonnel) return;
    setLoadingEdu(true);
    ClassificationFlowApi.loadEducationalPersonnel()
      .then(function (rows) {
        setEducational(Array.isArray(rows) ? rows : []);
      })
      .catch(function (err) {
        setLoadError((err && err.message) || 'بارگذاری پرسنل آموزشی ناموفق بود.');
      })
      .finally(function () {
        setLoadingEdu(false);
      });
  }

  function normalizeGuestNationalId(raw) {
    if (typeof Formatters !== 'undefined' && Formatters.normalizeNationalIdDigits) {
      return Formatters.normalizeNationalIdDigits(raw);
    }
    return String(raw || '')
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/\D/g, '')
      .slice(0, 10);
  }

  function guestNationalIdFieldError() {
    if (!guestNationalId) return '';
    if (guestNationalId.length !== 10) {
      return 'کد ملی باید دقیقاً ۱۰ رقم باشد (فارسی یا انگلیسی). صفر ابتدای کد را هم وارد کنید.';
    }
    return '';
  }

  function resetGuestForm() {
    setGuestNationalId('');
    setGuestLookupResult(null);
    setGuestFormError('');
    setGuestResponsibilityAck(false);
    setGuestInquiryBusy(false);
    setGuestAssignBusy(false);
  }

  function handleGuestInquiry() {
    if (!guestTeacherAddEnabled || !canWriteHr) {
      Actions.showToast(guestDisabledMessage, 'warning');
      return;
    }
    var nationalId = normalizeGuestNationalId(guestNationalId);
    if (nationalId !== guestNationalId) setGuestNationalId(nationalId);
    if (nationalId.length !== 10) {
      var formatMsg = guestNationalIdFieldError() || 'کد ملی باید دقیقاً ۱۰ رقم باشد.';
      setGuestFormError(formatMsg);
      Actions.showToast(formatMsg, 'warning', { mirrorToNotifications: false });
      return;
    }
    if (typeof GuestTeacherApi === 'undefined' || !GuestTeacherApi.inquireByNationalId) {
      var unavailableMsg = 'سرویس استعلام هنرآموز مهمان در دسترس نیست.';
      setGuestFormError(unavailableMsg);
      Actions.showToast(unavailableMsg, 'error', { mirrorToNotifications: false });
      return;
    }
    setGuestFormError('');
    setGuestLookupResult(null);
    setGuestResponsibilityAck(false);
    setGuestInquiryBusy(true);
    GuestTeacherApi.inquireByNationalId(nationalId)
      .then(function (result) {
        setGuestLookupResult(result || null);
        if (!result || result.canAssign === false) {
          setGuestResponsibilityAck(false);
          var blockMsg = (result && result.message) || 'امکان افزودن این هنرآموز وجود ندارد.';
          var alreadyAdded = result && result.blockReason === 'already_guest_this_host';
          setGuestFormError(blockMsg);
          Actions.showToast(blockMsg, alreadyAdded ? 'error' : 'warning', {
            mirrorToNotifications: false,
          });
          return;
        }
        setGuestFormError('');
        if (result.message) {
          Actions.showToast(result.message, 'success', { mirrorToNotifications: false });
        }
      })
      .catch(function (err) {
        var msg = (err && err.message) || 'استعلام هنرآموز مهمان ناموفق بود.';
        setGuestLookupResult(null);
        setGuestResponsibilityAck(false);
        setGuestFormError(msg);
        Actions.showToast(msg, 'error', { mirrorToNotifications: false });
      })
      .then(function () {
        setGuestInquiryBusy(false);
      });
  }

  function handleAssignGuestTeacher() {
    if (!guestLookupResult || !guestLookupResult.nationalId) {
      var needInquiryMsg = 'ابتدا هنرآموز را استعلام کنید.';
      setGuestFormError(needInquiryMsg);
      Actions.showToast(needInquiryMsg, 'warning', { mirrorToNotifications: false });
      return;
    }
    if (guestLookupResult.canAssign === false) {
      var cannotAssignMsg = guestLookupResult.message || 'امکان افزودن این هنرآموز وجود ندارد.';
      setGuestFormError(cannotAssignMsg);
      Actions.showToast(cannotAssignMsg, 'warning', { mirrorToNotifications: false });
      return;
    }
    if (!guestResponsibilityAck) {
      var needAckMsg = 'برای افزودن هنرآموز مهمان، تأیید مسئولیت الزامی است.';
      setGuestFormError(needAckMsg);
      Actions.showToast(needAckMsg, 'warning', { mirrorToNotifications: false });
      return;
    }
    if (typeof GuestTeacherApi === 'undefined' || !GuestTeacherApi.assignByNationalId) {
      var assignUnavailableMsg = 'سرویس ثبت هنرآموز مهمان در دسترس نیست.';
      setGuestFormError(assignUnavailableMsg);
      Actions.showToast(assignUnavailableMsg, 'error', { mirrorToNotifications: false });
      return;
    }
    setGuestFormError('');
    setGuestAssignBusy(true);
    GuestTeacherApi.assignByNationalId(guestLookupResult.nationalId, {
      responsibilityAcknowledged: true,
    })
      .then(function () {
        Actions.showToast('هنرآموز مهمان با موفقیت به هنرستان شما اضافه شد.', 'success');
        setGuestModalOpen(false);
        resetGuestForm();
        reloadEducational();
      })
      .catch(function (err) {
        var msg = (err && err.message) || 'ثبت هنرآموز مهمان ناموفق بود.';
        setGuestFormError(msg);
        Actions.showToast(msg, 'error', { mirrorToNotifications: false });
      })
      .then(function () {
        setGuestAssignBusy(false);
      });
  }

  function hrFa(value) {
    if (value == null || value === '') return '—';
    if (typeof Formatters !== 'undefined' && Formatters.displayValue) {
      return Formatters.displayValue(value);
    }
    if (typeof fa === 'function') return fa(value);
    return String(value);
  }

  function roleLabel(row) {
    // سمت شغلی (هنرآموز/استادکار) — نه نقش تخصیص کلاس (مربی ناظر)
    var pos = String(row.personnelPosition || '').trim();
    if (pos === 'هنرآموز' || pos === 'استادکار') return pos;
    var sourceRole = String(row.sourceRole || '').trim().toUpperCase();
    if (sourceRole === 'MASTER_CRAFTSMAN') return 'استادکار';
    if (sourceRole === 'ART_TEACHER') return 'هنرآموز';
    var role = String(row.role || row.personnelRole || '').trim();
    if (role === 'workshop_expert') return 'استادکار';
    if (role === 'supervisor' || role === 'internal_mentor') return 'هنرآموز';
    if (pos && /[\u0600-\u06FF]/.test(pos)) return pos;
    return 'پرسنل آموزشی';
  }

  function assignedClassesLabel(row) {
    var names = Array.isArray(row.assignedClassNames) ? row.assignedClassNames : [];
    if (names.length) return names.join('، ');
    var cnt = Number(row.assignedClassCount) || 0;
    if (cnt > 0) return hrFa(cnt) + ' کلاس';
    return 'آزاد';
  }

  function adminPositionLabel(row) {
    var label = String(row.personnelPositionLabel || '').trim();
    if (label && /[\u0600-\u06FF]/.test(label)) return label;
    if (label === 'مشخص نشده') return label;
    return 'مشخص نشده';
  }

  function switchTab(next) {
    setHrTab(next);
    setSearch('');
    setLoadError('');
    setListPage(1);
    setFiltersOpen(false);
    if (next === 'educational') {
      setRoleFilter('all');
      setAssignFilter('all');
      setGuestFilter('all');
    }
  }

  var isAdminTab = hrTab === 'administrative';
  var adminSelectableCount = (administrativeMerged || []).filter(function (r) {
    return r.selectable !== false;
  }).length;

  var eduFilterFields = [
    {
      key: 'role',
      label: 'سمت',
      value: roleFilter,
      setValue: setRoleFilter,
      options: [
        { value: 'all', label: 'همه سمت‌ها' },
        { value: 'supervisor', label: 'هنرآموز' },
        { value: 'workshop_expert', label: 'استادکار' },
      ],
    },
    {
      key: 'assign',
      label: 'وضعیت تخصیص کلاس',
      value: assignFilter,
      setValue: setAssignFilter,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'assigned', label: 'دارای کلاس فعال' },
        { value: 'free', label: 'ظرفیت قابل تخصیص' },
      ],
    },
    {
      key: 'guest',
      label: 'نوع حضور',
      value: guestFilter,
      setValue: setGuestFilter,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'own', label: 'نیروی خود هنرستان' },
        { value: 'guest', label: 'مهمان' },
      ],
    },
  ];

  function listActiveFilters() {
    if (isAdminTab) return [];
    return eduFilterFields.filter(function (field) {
      return field.value && field.value !== 'all';
    });
  }

  var shownFilters = listActiveFilters();

  React.useEffect(function () {
    setListPage(1);
  }, [hrTab, search, roleFilter, assignFilter, guestFilter, listPageSize]);

  var listFiltered = isAdminTab ? filteredAdministrative : filteredEducational;
  var listTotalPages = Math.max(1, Math.ceil(listFiltered.length / listPageSize) || 1);
  var listSafePage = Math.min(listPage, listTotalPages);
  var listPageRows = React.useMemo(function () {
    var start = (listSafePage - 1) * listPageSize;
    return listFiltered.slice(start, start + listPageSize);
  }, [listFiltered, listSafePage, listPageSize]);

  React.useEffect(function () {
    if (listPage !== listSafePage) setListPage(listSafePage);
  }, [listPage, listSafePage]);

  function handleListPageSizeChange(size) {
    setListPageSize(Number(size) || 10);
    setListPage(1);
  }

  var loading = isAdminTab ? loadingAdmin : loadingEdu;
  var emptyMessage = isAdminTab
    ? 'عامل اداری با فیلتر فعلی یافت نشد'
    : 'پرسنل آموزشی با فیلتر فعلی یافت نشد';

  function grantPositionsFor(lookup, kind) {
    var fromApi = lookup && Array.isArray(lookup.positions) ? lookup.positions : [];
    var source = fromApi.length
      ? fromApi
      : (typeof MANUAL_ROSTER_POSITIONS !== 'undefined' ? MANUAL_ROSTER_POSITIONS : []);
    return source.filter(function (item) {
      return item && item.cadreKind === kind && item.code;
    });
  }

  function grantSelectedPosition(lookup, kind, code) {
    var options = grantPositionsFor(lookup, kind);
    for (var i = 0; i < options.length; i += 1) {
      if (options[i].code === code) return options[i];
    }
    return null;
  }

  function resetGrantForm() {
    setGrantNationalId('');
    setGrantLookup(null);
    setGrantFormError('');
    setGrantAck(false);
    setGrantPositionCode('');
  }

  function openGrantModal() {
    if (!canWriteHr) {
      Actions.showToast('دسترسی شما به این بخش فقط مشاهده است.', 'warning');
      return;
    }
    if (!grantPolicyEnabled) {
      Actions.showToast(grantDisabledMessage, 'warning');
      return;
    }
    resetGrantForm();
    var preferAdmin = hrTab === 'administrative';
    var nextKind = preferAdmin
      ? (grantAllowAdministrative ? 'administrative' : 'educational')
      : (grantAllowEducational ? 'educational' : 'administrative');
    setGrantCadreKind(nextKind);
    setGrantPositionCode('');
    setGrantModalOpen(true);
  }

  function reloadHrLists() {
    if (typeof ClassificationFlowApi !== 'undefined' && ClassificationFlowApi.loadEducationalPersonnel) {
      ClassificationFlowApi.loadEducationalPersonnel()
        .then(function (rows) { setEducational(Array.isArray(rows) ? rows : []); })
        .catch(function () {});
    }
    if (typeof StaffAssignmentFlowApi !== 'undefined' && StaffAssignmentFlowApi.loadAdministrativePersonnel) {
      StaffAssignmentFlowApi.loadAdministrativePersonnel()
        .then(function (rows) {
          setAdministrative(Array.isArray(rows) ? rows : []);
          setAdminLoaded(true);
        })
        .catch(function () {});
    }
  }

  function handleInquireGrant() {
    if (typeof ManagerGrantApi === 'undefined' || !ManagerGrantApi.inquireByNationalId) {
      setGrantFormError('سرویس استعلام افزودن دستی در دسترس نیست.');
      return;
    }
    if (grantNationalId.length !== 10) {
      setGrantFormError('کد ملی باید ۱۰ رقم باشد.');
      return;
    }
    setGrantInquiryBusy(true);
    setGrantFormError('');
    setGrantLookup(null);
    setGrantAck(false);
    ManagerGrantApi.inquireByNationalId(grantNationalId)
      .then(function (data) {
        var next = data || null;
        setGrantLookup(next);
        var kinds = next && Array.isArray(next.allowedCadreKinds) ? next.allowedCadreKinds : null;
        if (kinds && kinds.length && kinds.indexOf(grantCadreKind) < 0) {
          setGrantCadreKind(kinds[0]);
          setGrantPositionCode('');
        }
      })
      .catch(function (err) {
        setGrantFormError((err && err.message) || 'استعلام کد ملی ناموفق بود.');
      })
      .finally(function () { setGrantInquiryBusy(false); });
  }

  function handleAssignGrant() {
    if (!grantLookup || grantLookup.canAssign === false) return;
    if (!grantPositionCode) {
      setGrantFormError('پست را از فهرست آموزشی یا اداری انتخاب کنید.');
      return;
    }
    if (!grantAck) {
      setGrantFormError('برای افزودن دستی، باید عواقب را بپذیرید.');
      return;
    }
    if (typeof ManagerGrantApi === 'undefined' || !ManagerGrantApi.assign) {
      setGrantFormError('سرویس افزودن دستی در دسترس نیست.');
      return;
    }
    setGrantAssignBusy(true);
    setGrantFormError('');
    ManagerGrantApi.assign({
      nationalId: grantNationalId,
      cadreKind: grantCadreKind,
      positionCode: grantPositionCode,
      responsibilityAcknowledged: true,
    })
      .then(function () {
        Actions.showToast('به فهرست نیروی انسانی همین هنرستان اضافه شد.', 'success');
        setGrantModalOpen(false);
        resetGrantForm();
        reloadHrLists();
      })
      .catch(function (err) {
        setGrantFormError((err && err.message) || 'افزودن دستی ناموفق بود.');
      })
      .finally(function () { setGrantAssignBusy(false); });
  }

  function openHrRemoveModal(kind, row) {
    if (!canWriteHr) {
      Actions.showToast('دسترسی شما به این بخش فقط مشاهده است.', 'warning');
      return;
    }
    setHrRemoveTarget({ kind: kind, row: row });
    setHrRemoveImpact(null);
    setHrRemoveAck(false);
    setHrRemoveReason('');
    setHrRemoveError('');
    var loader;
    if (kind === 'guestTeacher') {
      var membershipId = String((row && (row.internshipGuestMembershipId || row.guestMembershipId)) || '').trim();
      if (!membershipId) {
        setHrRemoveError('شناسهٔ عضویت مهمان برای این شخص پیدا نشد. صفحه را تازه کنید و دوباره امتحان کنید.');
        return;
      }
      if (typeof GuestTeacherApi === 'undefined' || !GuestTeacherApi.fetchRemovalImpact) {
        setHrRemoveError('سرویس عواقب حذف هنرآموز مهمان در دسترس نیست.');
        return;
      }
      loader = GuestTeacherApi.fetchRemovalImpact(membershipId);
    } else {
      var personnelId = String((row && (row.personnelId || row.id)) || '').trim();
      if (!personnelId || typeof ManagerGrantApi === 'undefined' || !ManagerGrantApi.fetchRemovalImpact) {
        setHrRemoveError('سرویس عواقب حذف فهرست دستی در دسترس نیست.');
        return;
      }
      loader = ManagerGrantApi.fetchRemovalImpact(personnelId);
    }
    loader.then(function (impact) {
      setHrRemoveImpact(impact || null);
    }).catch(function (err) {
      setHrRemoveError((err && err.message) || 'بارگذاری عواقب حذف ناموفق بود.');
    });
  }

  function closeHrRemoveModal() {
    setHrRemoveTarget(null);
    setHrRemoveImpact(null);
    setHrRemoveAck(false);
    setHrRemoveReason('');
    setHrRemoveError('');
    setHrRemoveBusy(false);
  }

  function handleEndGrant(row) {
    openHrRemoveModal('grant', row);
  }

  function handleConfirmHrRemove() {
    if (!hrRemoveTarget || !hrRemoveTarget.row) return;
    if (!canWriteHr) {
      Actions.showToast('دسترسی شما به این بخش فقط مشاهده است.', 'warning');
      return;
    }
    if (hrRemoveImpact && hrRemoveImpact.canRemove === false) {
      setHrRemoveError(hrRemoveImpact.message || 'حذف ممکن نیست.');
      return;
    }
    if (!hrRemoveAck) {
      setHrRemoveError('برای حذف، باید عواقب نمایش‌داده‌شده را بپذیرید.');
      return;
    }
    var reason = String(hrRemoveReason || '').trim();
    if (reason.length < 3) {
      setHrRemoveError('علت حذف را با حداقل ۳ نویسه وارد کنید.');
      return;
    }
    var kind = hrRemoveTarget.kind;
    var row = hrRemoveTarget.row;
    setHrRemoveBusy(true);
    setHrRemoveError('');
    var done;
    if (kind === 'guestTeacher') {
      var membershipId = String(row.internshipGuestMembershipId || row.guestMembershipId || '').trim();
      done = GuestTeacherApi.endMembership(membershipId, {
        reason: reason,
        consequencesAcknowledged: true,
      });
    } else {
      var personnelId = String(row.personnelId || row.id || '').trim();
      setGrantEndPersonnelId(personnelId);
      done = ManagerGrantApi.end({
        personnelId: personnelId,
        reason: reason,
        consequencesAcknowledged: true,
      });
    }
    done.then(function () {
      Actions.showToast('از فهرست خارج شد. سابقه برای گزارش باقی ماند.', 'success');
      closeHrRemoveModal();
      reloadHrLists();
    }).catch(function (err) {
      setHrRemoveError((err && err.message) || 'حذف ناموفق بود.');
      Actions.showToast((err && err.message) || 'حذف ناموفق بود.', 'error');
    }).finally(function () {
      setHrRemoveBusy(false);
      setGrantEndPersonnelId('');
    });
  }

  function manualRosterRemoveButton(row) {
    if (!grantRemovalEnabled || !row || row.managerGrantActive !== true) return null;
    if (typeof ManagerGrantApi === 'undefined' || !ManagerGrantApi.end) return null;
    var personnelId = String(row.personnelId || row.id || '');
    var busy = grantEndPersonnelId === personnelId;
    return React.createElement(ClassificationIconBtn, {
      icon: 'person_remove',
      tone: 'danger',
      disabled: busy || !canWriteHr,
      title: canWriteHr ? 'حذف از فهرست دستی' : 'دسترسی نوشتن برای نیروی انسانی فعال نیست',
      onClick: function () {
        if (!canWriteHr) return;
        handleEndGrant(row);
      },
    });
  }

  var headerAction = isAdminTab
    ? React.createElement('div', { className: 'flex flex-wrap items-center gap-2 justify-end' },
        React.createElement('button', {
          type: 'button',
          className: 'clsf-btn clsf-btn--nav-outline',
          onClick: function () {
            Actions.navigate('admin-staff-assignment');
          },
        },
          React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'assignment_ind'),
          'تخصیص عوامل اداری'
        ),
        grantPolicyEnabled
          ? React.createElement('button', {
              type: 'button',
              className: 'clsf-btn clsf-btn--primary',
              disabled: grantBusy,
              onClick: openGrantModal,
            },
              React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'person_add'),
              'افزودن دستی نیروی انسانی'
            )
          : null
      )
    : React.createElement('div', { className: 'flex flex-wrap items-center gap-2 justify-end' },
        grantPolicyEnabled
          ? React.createElement('button', {
              type: 'button',
              className: 'clsf-btn clsf-btn--nav-outline',
              disabled: grantBusy,
              onClick: openGrantModal,
            },
              React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'badge'),
              'افزودن دستی نیروی انسانی'
            )
          : null,
        React.createElement('button', {
        type: 'button',
        className: 'clsf-btn clsf-btn--primary',
        disabled: guestBusy,
        onClick: function () {
          if (!canWriteHr) {
            Actions.showToast('دسترسی شما به این بخش فقط مشاهده است.', 'warning');
            return;
          }
          if (!guestTeacherAddEnabled) {
            Actions.showToast(guestDisabledMessage, 'warning');
            return;
          }
          resetGuestForm();
          setGuestModalOpen(true);
        },
      },
        React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'person_add'),
        'افزودن پرسنل آموزشی مهمان'
      )
      );

  var eduColSpan = 9;
  var adminColSpan = 7;

  return React.createElement('div', { className: 'clsf-list fade-in' },
    typeof LegacyModuleReadOnlyBanner === 'function'
      ? React.createElement(LegacyModuleReadOnlyBanner, { route: 'hr', user: currentUser })
      : null,

    React.createElement('header', { className: 'clsf-head' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'clsf-title' }, 'نیروی انسانی'),
        React.createElement('p', { className: 'clsf-lead' },
          isAdminTab
            ? 'فهرست عوامل اداری هنرستان برای تخصیص ساعت دوره'
            : 'بررسی هنرآموزان و استادکاران مدرسه')
      ),
      headerAction
    ),

    React.createElement('div', { className: 'clsf-status-tabs', role: 'tablist', 'aria-label': 'بخش نیروی انسانی' },
      React.createElement('button', {
        type: 'button',
        role: 'tab',
        className: !isAdminTab ? 'is-active' : '',
        'aria-selected': !isAdminTab ? 'true' : 'false',
        onClick: function () { switchTab('educational'); },
      },
        'پرسنل آموزشی',
        React.createElement('em', null, hrFa((educational || []).length))
      ),
      React.createElement('button', {
        type: 'button',
        role: 'tab',
        className: isAdminTab ? 'is-active' : '',
        'aria-selected': isAdminTab ? 'true' : 'false',
        onClick: function () { switchTab('administrative'); },
      },
        'عوامل اداری',
        React.createElement('em', null,
          (!adminLoaded && loadingAdmin) ? '…' : hrFa(adminCount)
        )
      )
    ),

    (function () {
      var source = isAdminTab ? (administrative || []) : (educational || []);
      var lead = typeof hrmUnbackedPeopleLead === 'function' ? hrmUnbackedPeopleLead(source) : '';
      if (!lead || typeof hrmWageWarningBanner !== 'function') return null;
      return React.createElement('div', { className: 'mb-3' }, hrmWageWarningBanner(lead));
    })(),

    React.createElement('div', { className: 'clsf-stat-grid' },
      isAdminTab
        ? React.createElement(React.Fragment, null,
            React.createElement(StatCard, {
              label: 'کل عوامل اداری',
              value: hrFa(adminCount),
              icon: 'badge',
              color: 'blue',
            }),
            React.createElement(StatCard, {
              label: 'قابل تخصیص',
              value: hrFa(adminSelectableCount),
              icon: 'check_circle',
              color: 'green',
            }),
            React.createElement(StatCard, {
              label: 'نمایش‌یافته',
              value: hrFa(filteredAdministrative.length),
              icon: 'filter_alt',
              color: 'amber',
            })
          )
        : React.createElement(React.Fragment, null,
            React.createElement(StatCard, { label: 'هنرآموز', value: hrFa(supervisorCount), icon: 'supervisor_account', color: 'blue' }),
            React.createElement(StatCard, { label: 'استادکار', value: hrFa(workshopCount), icon: 'engineering', color: 'purple' }),
            React.createElement(StatCard, { label: 'دارای کلاس فعال', value: hrFa(assignedCount), icon: 'groups', color: 'green' }),
            React.createElement(StatCard, { label: 'ظرفیت قابل تخصیص', value: hrFa(freeCount), icon: 'event_available', color: 'amber' })
          )
    ),

    React.createElement('div', { className: 'clsf-toolbar' },
      React.createElement('label', { className: 'clsf-search' },
        React.createElement('span', { className: 'sr-only' }, 'جستجو'),
        React.createElement('span', { className: 'material-symbols-outlined clsf-search__icon', 'aria-hidden': true }, 'search'),
        React.createElement('input', {
          type: 'search',
          value: search,
          placeholder: isAdminTab ? 'نام، کد ملی یا سمت…' : 'نام یا کد ملی…',
          onChange: function (e) { setSearch(e.target.value); },
        })
      ),
      !isAdminTab
        ? React.createElement('div', { className: 'clsf-filter-menu', ref: filtersMenuRef },
            React.createElement('button', {
              type: 'button',
              className: 'clsf-filter-btn' + (filtersOpen || shownFilters.length ? ' is-active' : ''),
              title: 'فیلترها',
              'aria-expanded': filtersOpen ? 'true' : 'false',
              onClick: function () { setFiltersOpen(function (v) { return !v; }); },
            },
              React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'filter_alt'),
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
                  eduFilterFields.map(function (field) {
                    return React.createElement('label', { key: field.key, className: 'clsf-field' },
                      React.createElement('span', null, field.label),
                      React.createElement('select', {
                        value: field.value,
                        onChange: function (e) { field.setValue(e.target.value); },
                      }, (field.options || []).map(function (opt) {
                        return React.createElement('option', { key: opt.value, value: opt.value }, opt.label);
                      }))
                    );
                  }),
                  shownFilters.length
                    ? React.createElement('button', {
                        type: 'button',
                        className: 'clsf-filter-panel__clear',
                        onClick: clearFilters,
                      },
                        React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'filter_alt_off'),
                        'پاک کردن فیلترها'
                      )
                    : null
                )
              : null
          )
        : React.createElement('button', {
            type: 'button',
            className: 'clsf-filter-btn',
            disabled: loadingAdmin,
            title: 'بازخوانی',
            onClick: function () {
              setAdminLoaded(false);
              loadAdministrative();
            },
          },
            React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'refresh'),
            'بازخوانی'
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
              onClick: function () { field.setValue('all'); },
            },
              (field.label ? field.label + ': ' : '') + ((opt && opt.label) || field.value),
              React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'close')
            );
          }),
          React.createElement('button', { type: 'button', className: 'clsf-link', onClick: clearFilters }, 'پاک کردن همه')
        )
      : null,

    loadError
      ? React.createElement('div', {
          className: 'rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800',
        }, loadError)
      : null,

    React.createElement('div', { className: 'clsf-table-wrap clsf-table-wrap--paged' },
      React.createElement('div', { className: 'clsf-table-scroll' },
        React.createElement('table', { className: 'clsf-table clsf-table--compact' },
          React.createElement('thead', null,
            isAdminTab
              ? React.createElement('tr', null,
                  React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
                  React.createElement('th', null, 'نام و نام خانوادگی'),
                  React.createElement('th', null, 'کد ملی'),
                  React.createElement('th', null, 'سمت سازمانی'),
                  React.createElement('th', null, 'کد پرسنلی'),
                  React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت'),
                  React.createElement('th', { className: 'clsf-col-actions' }, 'اقدام')
                )
              : React.createElement('tr', null,
                  React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
                  React.createElement('th', null, 'نام و نام خانوادگی'),
                  React.createElement('th', null, 'کد ملی'),
                  React.createElement('th', null, 'سمت'),
                  React.createElement('th', null, 'رشته'),
                  React.createElement('th', { className: 'clsf-col-type' }, 'نوع حضور'),
                  React.createElement('th', null, 'کلاس‌های تخصیص‌یافته'),
                  React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت اسلات'),
                  React.createElement('th', { className: 'clsf-col-actions' }, 'جزئیات')
                )
          ),
          React.createElement('tbody', null,
            loading
              ? React.createElement('tr', null,
                  React.createElement('td', {
                    colSpan: isAdminTab ? adminColSpan : eduColSpan,
                    className: 'text-center text-slate-500 py-8',
                  }, 'در حال بارگذاری…')
                )
              : !listFiltered.length
                ? React.createElement('tr', null,
                    React.createElement('td', {
                      colSpan: isAdminTab ? adminColSpan : eduColSpan,
                      className: 'text-center text-slate-500 py-8',
                    }, emptyMessage)
                  )
                : listPageRows.map(function (row, idx) {
                    var rowNo = (listSafePage - 1) * listPageSize + idx + 1;
                    var name = row.displayName || row.fullName || '—';
                    var national = row.nationalId ? hrFa(row.nationalId) : '—';

                    if (isAdminTab) {
                      return React.createElement('tr', { key: String(row.id || row.nationalId || rowNo) },
                        React.createElement('td', { className: 'clsf-row-num' }, hrFa(rowNo)),
                        React.createElement('td', { className: 'clsf-cell-title', title: name },
                          name,
                          !row.managerGrantActive && typeof rosterOriginNote === 'function' ? rosterOriginNote(row) : null
                        ),
                        React.createElement('td', null, national),
                        React.createElement('td', { className: 'clsf-cell-clip' }, adminPositionLabel(row)),
                        React.createElement('td', null, row.employeeId ? hrFa(row.employeeId) : '—'),
                        React.createElement('td', { className: 'clsf-col-status' },
                          React.createElement('div', { className: 'flex flex-col gap-1 items-start' },
                            row.managerGrantActive
                              ? React.createElement(ClassificationStatusTag, { tone: 'warning' },
                                  typeof manualRosterOriginLabel === 'function'
                                    ? manualRosterOriginLabel()
                                    : 'نیرو دستی توسط مدیر اضافه شده')
                              : null,
                            React.createElement(ClassificationStatusTag, {
                              tone: row.selectable === false ? 'warning' : 'success',
                            }, row.selectable === false ? 'غیرقابل تخصیص' : 'قابل تخصیص')
                          )
                        ),
                        React.createElement('td', { className: 'clsf-col-actions' },
                          manualRosterRemoveButton(row) || '—'
                        )
                      );
                    }

                    var taken = !!(row.classificationSlotTaken || Number(row.assignedClassCount) > 0);
                    var isGuest = !!(row.guestFlag || row.internshipGuestActive);
                    return React.createElement('tr', { key: String(row.id || row.nationalId || rowNo) },
                      React.createElement('td', { className: 'clsf-row-num' }, hrFa(rowNo)),
                      React.createElement('td', { className: 'clsf-cell-title', title: name },
                        name,
                        !row.managerGrantActive && typeof rosterOriginNote === 'function' ? rosterOriginNote(row) : null
                      ),
                      React.createElement('td', null, national),
                      React.createElement('td', null, roleLabel(row)),
                      React.createElement('td', { className: 'clsf-cell-clip' }, row.major || '—'),
                      React.createElement('td', { className: 'clsf-col-type' },
                        React.createElement(ClassificationStatusTag, {
                          tone: row.managerGrantActive ? 'warning' : (row.guestFlag ? 'warning' : 'neutral'),
                        }, row.managerGrantActive
                          ? (typeof manualRosterOriginLabel === 'function' ? manualRosterOriginLabel() : 'نیرو دستی توسط مدیر اضافه شده')
                          : (row.guestFlag ? 'مهمان' : 'نیروی هنرستان'))
                      ),
                      React.createElement('td', { className: 'clsf-cell-clip', title: assignedClassesLabel(row) },
                        React.createElement(ClassificationStatusTag, {
                          tone: taken ? 'success' : 'neutral',
                          title: assignedClassesLabel(row),
                        }, assignedClassesLabel(row))
                      ),
                      React.createElement('td', { className: 'clsf-col-status' },
                        row.classificationSlotTaken
                          ? React.createElement('span', { className: 'text-xs text-amber-700' },
                              row.ineligibilityReason || 'اسلات پر')
                          : React.createElement(ClassificationStatusTag, { tone: 'success' }, 'آزاد')
                      ),
                      React.createElement('td', { className: 'clsf-col-actions' },
                        ((row.managerGrantActive && grantRemovalEnabled) || isGuest)
                          ? React.createElement('div', { className: 'clsf-row-actions' },
                              manualRosterRemoveButton(row),
                              guestTeacherRemovalEnabled && isGuest
                                ? React.createElement(ClassificationIconBtn, {
                                    icon: 'person_remove',
                                    tone: 'danger',
                                    title: 'حذف هنرآموز مهمان',
                                    disabled: !canWriteHr || hrRemoveBusy,
                                    onClick: function () { openHrRemoveModal('guestTeacher', row); },
                                  })
                                : null,
                              isGuest
                                ? React.createElement(ClassificationIconBtn, {
                                    icon: 'visibility',
                                    tone: 'info',
                                    title: 'مشاهده جزئیات مهمان',
                                    onClick: function () { setGuestDetailRow(row); },
                                  })
                                : null
                            )
                          : '—'
                      )
                    );
                  })
          )
        )
      ),
      React.createElement(ClassificationTablePager, {
        total: listFiltered.length,
        page: listSafePage,
        pageSize: listPageSize,
        pageSizes: [10, 20, 30, 50, 100],
        onPageChange: setListPage,
        onPageSizeChange: handleListPageSizeChange,
      })
    ),

    React.createElement(Modal, {
      open: guestModalOpen,
      onClose: function () { setGuestModalOpen(false); resetGuestForm(); },
      title: 'افزودن پرسنل آموزشی مهمان',
      size: 'lg',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, {
          variant: 'secondary',
          onClick: function () { setGuestModalOpen(false); resetGuestForm(); },
        }, 'انصراف'),
        guestLookupResult
          ? React.createElement(Btn, {
              variant: 'primary',
              icon: 'check',
              disabled:
                guestLookupResult.canAssign === false ||
                !guestResponsibilityAck ||
                guestAssignBusy ||
                guestInquiryBusy,
              onClick: handleAssignGuestTeacher,
            }, guestAssignBusy ? 'در حال ثبت…' : 'افزودن پرسنل آموزشی مهمان')
          : null
      ),
    },
      React.createElement('div', { className: 'space-y-5' },
        React.createElement('div', {
          className: 'flex flex-col sm:flex-row sm:items-end gap-3',
        },
          React.createElement('div', { className: 'flex-1 min-w-0' },
            React.createElement(Input, {
              label: 'کد ملی',
              name: 'guestTeacherNationalId',
              value: guestNationalId,
              onChange: function (v) {
                setGuestNationalId(normalizeGuestNationalId(v));
                setGuestLookupResult(null);
                setGuestResponsibilityAck(false);
                setGuestFormError('');
              },
              maxLength: 10,
              inputMode: 'numeric',
              persianDigits: true,
              placeholder: '۱۰ رقم',
              error: guestNationalIdFieldError(),
              disabled: guestInquiryBusy || guestAssignBusy,
            })
          ),
          React.createElement('div', { className: 'sm:pb-0.5 shrink-0' },
            React.createElement(Btn, {
              variant: 'outline',
              icon: guestInquiryBusy ? 'hourglass_top' : 'search',
              disabled: guestInquiryBusy || guestAssignBusy || guestNationalId.length !== 10,
              onClick: handleGuestInquiry,
              className: 'w-full sm:w-auto',
            }, guestInquiryBusy ? 'در حال استعلام…' : 'استعلام هنرآموز')
          )
        ),
        guestFormError
          ? React.createElement('div', {
              className: 'rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800',
              role: 'alert',
            }, guestFormError)
          : null,
        guestLookupResult && (function () {
          var cannotAssign = guestLookupResult.canAssign === false;
          var alreadyAdded = guestLookupResult.blockReason === 'already_guest_this_host';
          var cardTone = alreadyAdded
            ? 'border-red-200 bg-red-50'
            : (cannotAssign ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50');
          var titleTone = alreadyAdded
            ? 'text-red-900'
            : (cannotAssign ? 'text-amber-900' : 'text-emerald-800');
          var bodyTone = alreadyAdded
            ? 'text-red-950'
            : (cannotAssign ? 'text-amber-900' : 'text-emerald-950');
          var msgTone = alreadyAdded
            ? 'text-red-800'
            : (cannotAssign ? 'text-amber-800' : 'text-emerald-800');
          var iconName = alreadyAdded ? 'error' : (cannotAssign ? 'warning' : 'person_check');
          return React.createElement('div', {
            className: 'rounded-xl border p-4 ' + cardTone,
          },
            React.createElement('div', {
              className: 'flex items-center gap-2 text-sm font-semibold mb-3 ' + titleTone,
            },
              React.createElement('span', {
                className: 'material-symbols-outlined text-[20px]',
                'aria-hidden': true,
              }, iconName),
              'اطلاعات هنرآموز'
            ),
            React.createElement('div', {
              className: 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm ' + bodyTone,
            },
              [
                { label: 'نام', value: guestLookupResult.name || '—' },
                { label: 'کد ملی', value: guestLookupResult.nationalId || '—' },
                { label: 'سمت', value: guestLookupResult.positionLabel || '—' },
                { label: 'اسلات کاری', value: guestLookupResult.slotFree ? 'آزاد' : 'پر' },
              ].map(function (item) {
                return React.createElement('div', {
                  key: item.label,
                  className: 'rounded-lg bg-white/60 border border-black/5 px-3 py-2',
                },
                  React.createElement('div', { className: 'text-xs opacity-70 mb-0.5' }, item.label),
                  React.createElement('div', { className: 'font-medium leading-relaxed' }, item.value)
                );
              }),
              React.createElement('div', {
                className: 'sm:col-span-2 rounded-lg bg-white/60 border border-black/5 px-3 py-2',
              },
                React.createElement('div', { className: 'text-xs opacity-70 mb-0.5' }, 'هنرستان مبدأ'),
                React.createElement('div', { className: 'font-medium leading-relaxed' },
                  (guestLookupResult.school || '—') +
                  ' (' + (guestLookupResult.province || '—') + ' / ' + (guestLookupResult.region || '—') + ')'
                )
              )
            ),
            guestLookupResult.message
              ? React.createElement('div', {
                  className: 'mt-3 text-sm font-medium leading-6 ' + msgTone,
                }, guestLookupResult.message)
              : null
          );
        })(),
        guestLookupResult && guestLookupResult.canAssign !== false
          ? React.createElement('label', {
              className: 'flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 cursor-pointer',
            },
              React.createElement('input', {
                type: 'checkbox',
                checked: !!guestResponsibilityAck,
                onChange: function (e) {
                  setGuestResponsibilityAck(!!e.target.checked);
                  if (e.target.checked) setGuestFormError('');
                },
                className: 'mt-1 accent-amber-600 shrink-0',
              }),
              React.createElement('div', { className: 'space-y-1 min-w-0' },
                React.createElement('div', {
                  className: 'flex items-center gap-1.5 text-sm font-semibold text-amber-950',
                },
                  React.createElement('span', {
                    className: 'material-symbols-outlined text-[18px] text-amber-700',
                    'aria-hidden': true,
                  }, 'gavel'),
                  'تأیید مسئولیت مدیر'
                ),
                React.createElement('p', {
                  className: 'text-sm text-amber-950/90 leading-7',
                }, GUEST_RESPONSIBILITY_ACK_TEXT)
              )
            )
          : null
      )
    ),

    React.createElement(Modal, {
      open: !!guestDetailRow,
      onClose: function () { setGuestDetailRow(null); },
      title: 'جزئیات نیروی مهمان',
      size: 'md',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, {
          variant: 'secondary',
          onClick: function () { setGuestDetailRow(null); },
        }, 'بستن'),
        guestTeacherRemovalEnabled && guestDetailRow && String(guestDetailRow.internshipGuestMembershipId || guestDetailRow.guestMembershipId || '').trim()
          ? React.createElement(Btn, {
              variant: 'danger',
              icon: 'person_remove',
              disabled: !canWriteHr || hrRemoveBusy,
              className: !canWriteHr ? 'opacity-50 cursor-not-allowed' : '',
              onClick: function () {
                var row = guestDetailRow;
                setGuestDetailRow(null);
                openHrRemoveModal('guestTeacher', row);
              },
            }, 'حذف از فهرست')
          : null
      ),
    },
      guestDetailRow
        ? React.createElement('div', { className: 'space-y-3' },
            React.createElement('div', { className: 'grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-slate-800' },
              React.createElement('div', null, 'نام: ' + (guestDetailRow.displayName || guestDetailRow.fullName || '—')),
              React.createElement('div', null, 'کد ملی: ' + (guestDetailRow.nationalId || '—')),
              React.createElement('div', null, 'سمت: ' + roleLabel(guestDetailRow)),
              React.createElement('div', null, 'نوع حضور: مهمان'),
              React.createElement('div', { className: 'md:col-span-2' }, 'هنرستان مبدأ: ' + (guestDetailRow.guestOriginSchool || '—')),
              React.createElement('div', null, 'استان مبدأ: ' + (guestDetailRow.guestOriginProvince || '—')),
              React.createElement('div', null, 'منطقه مبدأ: ' + (guestDetailRow.guestOriginRegion || '—')),
              React.createElement('div', { className: 'md:col-span-2' }, 'هنرستان میزبان: ' + (guestDetailRow.guestHostSchool || '—')),
              React.createElement('div', { className: 'md:col-span-2' }, 'کلاس‌های تخصیص‌یافته: ' + assignedClassesLabel(guestDetailRow))
            ),
            React.createElement('div', {
              className: 'rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-800',
            },
              'فقط پرسنل آموزشی مهمان قابل حذف از فهرست این هنرستان هستند. با تأیید، از فهرست میزبان خارج می‌شوند. سابقه در سامانه می‌ماند.'
            )
          )
        : null
    ),

    React.createElement(Modal, {
      open: !!hrRemoveTarget,
      onClose: function () { if (!hrRemoveBusy) closeHrRemoveModal(); },
      title: hrRemoveTarget && hrRemoveTarget.kind === 'guestTeacher'
        ? 'تأیید حذف پرسنل آموزشی مهمان'
        : 'تأیید حذف از فهرست دستی',
      size: 'md',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, {
          variant: 'secondary',
          disabled: hrRemoveBusy,
          onClick: closeHrRemoveModal,
        }, hrRemoveImpact && hrRemoveImpact.canRemove === false ? 'بستن' : 'انصراف'),
        hrRemoveImpact && hrRemoveImpact.nextRoute
          ? React.createElement(Btn, {
              variant: 'outline',
              onClick: function () {
                closeHrRemoveModal();
                Actions.navigate(hrRemoveImpact.nextRoute);
              },
            }, hrRemoveImpact.nextRoute === 'admin-staff-assignment' ? 'رفتن به تخصیص ساعت' : 'رفتن به کلاس‌بندی')
          : null,
        hrRemoveImpact && hrRemoveImpact.canRemove === false
          ? null
          : React.createElement(Btn, {
              variant: 'danger',
              icon: 'person_remove',
              disabled: hrRemoveBusy || !hrRemoveAck || !hrRemoveImpact || String(hrRemoveReason || '').trim().length < 3,
              onClick: handleConfirmHrRemove,
            }, hrRemoveBusy ? 'در حال حذف…' : 'تأیید حذف')
      ),
    },
      hrRemoveTarget
        ? React.createElement('div', { className: 'space-y-4' },
            React.createElement('p', { className: 'text-sm text-slate-700 leading-7' },
              (hrRemoveImpact && hrRemoveImpact.message)
                ? hrRemoveImpact.message
                : 'این شخص از فهرست همین هنرستان خارج می‌شود. سابقه در سامانه می‌ماند.'
            ),
            hrRemoveImpact && Array.isArray(hrRemoveImpact.consequencesFa)
              ? React.createElement('ul', { className: 'list-disc pr-5 text-sm text-slate-700 leading-7 space-y-1' },
                  hrRemoveImpact.consequencesFa.map(function (line, idx) {
                    return React.createElement('li', { key: idx }, line);
                  })
                )
              : React.createElement('p', { className: 'text-sm text-slate-500' }, 'در حال بارگذاری عواقب…'),
            hrRemoveImpact && hrRemoveImpact.nextActionFa
              ? React.createElement('p', { className: 'text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2' },
                  hrRemoveImpact.nextActionFa
                )
              : null,
            hrRemoveImpact && hrRemoveImpact.canRemove !== false
              ? React.createElement('label', {
                  className: 'flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 cursor-pointer',
                },
                  React.createElement('input', {
                    type: 'checkbox',
                    checked: hrRemoveAck,
                    disabled: hrRemoveBusy,
                    onChange: function (e) { setHrRemoveAck(!!e.target.checked); },
                    className: 'mt-1 accent-amber-600 shrink-0',
                  }),
                  React.createElement('span', { className: 'text-sm leading-7 text-amber-950' },
                    'عواقب بالا را خواندم و حذف را تأیید می‌کنم. رکوردها و لاگ‌ها پاک نمی‌شوند.')
                )
              : null,
            hrRemoveImpact && hrRemoveImpact.canRemove !== false
              ? React.createElement(Textarea, {
                  label: 'علت حذف',
                  name: 'hrRemoveReason',
                  value: hrRemoveReason,
                  maxLength: 500,
                  rows: 4,
                  disabled: hrRemoveBusy,
                  placeholder: 'مثلاً اشتباه در ثبت',
                  onChange: function (v) {
                    setHrRemoveReason(v);
                    if (hrRemoveError) setHrRemoveError('');
                  },
                })
              : null,
            hrRemoveError
              ? React.createElement('div', {
                  className: 'rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800',
                  role: 'alert',
                }, hrRemoveError)
              : null
          )
        : null
    ),

    React.createElement(Modal, {
      open: grantModalOpen,
      onClose: function () { if (!grantBusy) { setGrantModalOpen(false); resetGrantForm(); } },
      title: 'افزودن دستی نیروی انسانی',
      size: 'lg',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, {
          variant: 'secondary',
          onClick: function () { setGrantModalOpen(false); resetGrantForm(); },
        }, 'انصراف'),
        grantLookup && grantLookup.canAssign
          ? React.createElement(Btn, {
              variant: 'primary',
              icon: 'check',
              disabled: !grantAck || !grantPositionCode || grantBusy,
              onClick: handleAssignGrant,
            }, grantAssignBusy ? 'در حال ثبت…' : 'افزودن به فهرست')
          : null
      ),
    },
      React.createElement('div', { className: 'space-y-5' },
        React.createElement('p', { className: 'text-sm leading-7 text-slate-600' },
          'کد ملی کسی را وارد کنید که هم در پایگاه اشخاص و هم در ابلاغ HRM هست، ولی در فهرست این هنرستان دیده نمی‌شود. اگر کلاس فعال کارورزی داشته باشد، افزودن رد می‌شود. داشتن ساعت در هنرستان دیگر مانع افزودن نیست.'
        ),
        React.createElement('div', { className: 'flex flex-col sm:flex-row sm:items-end gap-3' },
          React.createElement('div', { className: 'flex-1 min-w-0' },
            React.createElement(Input, {
              label: 'کد ملی',
              name: 'managerGrantNationalId',
              value: grantNationalId,
              onChange: function (v) {
                setGrantNationalId(normalizeGuestNationalId(v));
                setGrantLookup(null);
                setGrantAck(false);
                setGrantPositionCode('');
                setGrantFormError('');
              },
              maxLength: 10,
              inputMode: 'numeric',
              persianDigits: true,
              placeholder: '۱۰ رقم',
              disabled: grantBusy,
            })
          ),
          React.createElement('div', { className: 'sm:pb-0.5 shrink-0' },
            React.createElement(Btn, {
              variant: 'outline',
              icon: grantInquiryBusy ? 'hourglass_top' : 'search',
              disabled: grantBusy || grantNationalId.length !== 10,
              onClick: handleInquireGrant,
              className: 'w-full sm:w-auto',
            }, grantInquiryBusy ? 'در حال استعلام…' : 'استعلام')
          )
        ),
        grantFormError
          ? React.createElement('div', {
              className: 'rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800',
              role: 'alert',
            }, grantFormError)
          : null,
        grantLookup
          ? (function () {
              var cannotAssign = grantLookup.canAssign === false;
              var cardTone = cannotAssign ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50';
              var titleTone = cannotAssign ? 'text-amber-900' : 'text-emerald-800';
              var bodyTone = cannotAssign ? 'text-amber-900' : 'text-emerald-950';
              var msgTone = cannotAssign ? 'text-amber-800' : 'text-emerald-800';
              var iconName = cannotAssign ? 'warning' : 'person_check';
              return React.createElement('div', {
                className: 'rounded-xl border p-4 ' + cardTone,
              },
                React.createElement('div', {
                  className: 'flex items-center gap-2 text-sm font-semibold mb-3 ' + titleTone,
                },
                  React.createElement('span', {
                    className: 'material-symbols-outlined text-[20px]',
                    'aria-hidden': true,
                  }, iconName),
                  'اطلاعات شخص'
                ),
                React.createElement('div', {
                  className: 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm ' + bodyTone,
                },
                  [
                    { label: 'نام', value: grantLookup.name || '—' },
                    { label: 'کد ملی', value: grantLookup.nationalId || grantNationalId || '—' },
                    { label: 'پایگاه اشخاص', value: 'دارد' },
                    { label: 'ابلاغ HRM', value: hrFa(grantLookup.hrmAppointmentCount || 0) + ' مورد' },
                    { label: 'فهرست این هنرستان', value: grantLookup.visibleOnThisSchoolRoster ? 'دیده می‌شود' : 'دیده نمی‌شود' },
                  ].map(function (item) {
                    return React.createElement('div', {
                      key: item.label,
                      className: 'rounded-lg bg-white/60 border border-black/5 px-3 py-2',
                    },
                      React.createElement('div', { className: 'text-xs opacity-70 mb-0.5' }, item.label),
                      React.createElement('div', { className: 'font-medium leading-relaxed' }, item.value)
                    );
                  })
                ),
                grantLookup.message
                  ? React.createElement('div', {
                      className: 'mt-3 text-sm font-medium leading-6 ' + msgTone,
                    }, grantLookup.message)
                  : null
              );
            })()
          : null,
        grantLookup && grantLookup.canAssign
          ? (function () {
              var allowed = Array.isArray(grantLookup.allowedCadreKinds) ? grantLookup.allowedCadreKinds : null;
              var showEdu = grantAllowEducational && (!allowed || allowed.indexOf('educational') >= 0);
              var showAdmin = grantAllowAdministrative && (!allowed || allowed.indexOf('administrative') >= 0);
              var positionOptions = grantPositionsFor(grantLookup, grantCadreKind).map(function (item) {
                return { value: item.code, label: item.labelFa };
              });
              var selectedPosition = grantSelectedPosition(grantLookup, grantCadreKind, grantPositionCode);
              var consequences = Array.isArray(grantLookup.consequencesFa) && grantLookup.consequencesFa.length
                ? grantLookup.consequencesFa
                : (typeof MANUAL_ROSTER_CONSEQUENCES_FA !== 'undefined' ? MANUAL_ROSTER_CONSEQUENCES_FA : []);
              var acceptance = selectedPosition && typeof manualRosterAcceptanceFa === 'function'
                ? manualRosterAcceptanceFa(selectedPosition.labelFa)
                : 'اول پست را انتخاب کنید، بعد عواقب افزودن با همان پست را بپذیرید.';
              function pickKind(kind) {
                if (kind === grantCadreKind) return;
                setGrantCadreKind(kind);
                setGrantPositionCode('');
                setGrantAck(false);
              }
              return React.createElement('div', { className: 'space-y-3' },
                React.createElement('div', null,
                  React.createElement('p', { className: 'text-sm font-semibold text-slate-700 mb-2' }, 'نوع نیرو'),
                  React.createElement('div', { className: 'flex flex-wrap gap-3 text-sm' },
                    showEdu
                      ? React.createElement('label', { className: 'inline-flex items-center gap-2' },
                          React.createElement('input', {
                            type: 'radio',
                            name: 'grantCadreKind',
                            checked: grantCadreKind === 'educational',
                            onChange: function () { pickKind('educational'); },
                          }),
                          'پرسنل آموزشی'
                        )
                      : null,
                    showAdmin
                      ? React.createElement('label', { className: 'inline-flex items-center gap-2' },
                          React.createElement('input', {
                            type: 'radio',
                            name: 'grantCadreKind',
                            checked: grantCadreKind === 'administrative',
                            onChange: function () { pickKind('administrative'); },
                          }),
                          'عامل اداری'
                        )
                      : null
                  )
                ),
                React.createElement(Select, {
                  label: 'پست',
                  name: 'grantPositionCode',
                  value: grantPositionCode,
                  placeholder: 'پست را انتخاب کنید',
                  required: true,
                  disabled: grantBusy,
                  options: positionOptions,
                  onChange: function (value) {
                    setGrantPositionCode(value);
                    setGrantAck(false);
                  },
                }),
                React.createElement('p', { className: 'text-sm leading-7 text-slate-600' },
                  grantLookup.consequenceTextFa || (typeof MANUAL_ROSTER_ADD_ACK_FA === 'string' ? MANUAL_ROSTER_ADD_ACK_FA : '')
                ),
                React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-2' },
                  React.createElement('p', { className: 'text-sm font-semibold text-amber-950' }, 'پذیرش عواقب'),
                  React.createElement('ul', { className: 'list-disc ps-5 text-sm leading-7 text-amber-950 space-y-1' },
                    consequences.map(function (line, index) {
                      return React.createElement('li', { key: 'grant-consequence-' + index }, line);
                    })
                  ),
                  React.createElement('label', { className: 'flex items-start gap-2 pt-1' },
                    React.createElement('input', {
                      type: 'checkbox',
                      checked: grantAck,
                      disabled: !grantPositionCode || grantBusy,
                      onChange: function (e) { setGrantAck(!!e.target.checked); },
                      className: 'mt-1 accent-amber-600 shrink-0',
                    }),
                    React.createElement('span', { className: 'text-sm leading-7 font-medium text-amber-950' }, acceptance)
                  )
                )
              );
            })()
          : null
      )
    )
  );
}
