// ===================== INTERNSHIP LOCATION PAGE (WIZARD) =====================


function ManualLocationWizard({ user, assignMode }) {
  const isManagerAssign = !!(assignMode && assignMode.enabled);
  const isManagerRevise = !!(assignMode && assignMode.reviseMode);
  const isManagerInsideAssign =
    isManagerAssign && String(assignMode.decisionMode || '') === 'inside_school_classify';
  const managerUser = isManagerAssign ? (assignMode.managerUser || null) : null;
  const reviseReason = isManagerRevise ? String(assignMode.reason || '').trim() : '';
  const reviseRegistrationId = isManagerRevise
    ? String(assignMode.registrationId || '').trim()
    : '';
  const locations = useStore(s => s.locations || []);
  const users = useStore(s => s.users || SEED_USERS);
  const hqConsentPdf = useStore(function (s) {
    return (((s.uiState || {}).hqSettings || {}).consentLocationPdf) || null;
  });
  const currentUser = users.find(function (item) { return item.id === user.id; }) || user;
  const myLoc = isManagerAssign
    ? null
    : locations.find(l => l.studentId === user.id);
  const locationCacheRef = React.useRef(null);
  if (myLoc) locationCacheRef.current = myLoc;
  const displayLoc = myLoc || locationCacheRef.current;
  const isGuestStudent = !!currentUser.internshipGuestActive;
  const guestOriginSchool = currentUser.internshipGuestOriginSchool || '';
  const guestOriginProvince = currentUser.internshipGuestOriginProvince || '';
  const guestOriginRegion = currentUser.internshipGuestOriginRegion || '';
  const hostSchool = currentUser.school || user.school || '';
  const hostProvince = currentUser.province || user.province || '';
  const hostRegion = currentUser.region || user.region || '';
  const homeTerritory = React.useMemo(function () {
    return {
      province: hostProvince,
      region: hostRegion,
      provincePath: currentUser.provincePath || user.provincePath || '',
      regionPath: currentUser.regionPath || user.regionPath || '',
    };
  }, [user.id, hostProvince, hostRegion, currentUser.provincePath, currentUser.regionPath, user.provincePath, user.regionPath]);

  function isProvinceTerritoryGuest(source) {
    var f = source || form;
    var homePath = normalizeTextValue(homeTerritory.provincePath);
    var homeName = normalizeTextValue(homeTerritory.province);
    var currPath = normalizeTextValue(f.provinceOrgPath);
    var currName = normalizeTextValue(f.province);
    if (homePath && currPath && currPath !== homePath) return true;
    if (homeName && currName && currName !== homeName) return true;
    return false;
  }

  function isRegionTerritoryGuest(source) {
    var f = source || form;
    var homePath = normalizeTextValue(homeTerritory.regionPath);
    var homeName = normalizeTextValue(homeTerritory.region);
    var currPath = normalizeTextValue(f.regionOrgPath);
    var currName = normalizeTextValue(f.region);
    if (homePath && currPath && currPath !== homePath) return true;
    if (homeName && currName && currName !== homeName) return true;
    return false;
  }

  function isInternshipTerritoryGuest(source) {
    return isProvinceTerritoryGuest(source) || isRegionTerritoryGuest(source);
  }

  const FALLBACK_WIZARD_STEPS = [
    { key: 'confirm', title: 'اطلاعات هنرجو', sectionId: 'step_confirm' },
    { key: 'center', title: 'اطلاعات مرکز', sectionId: 'step_organization' },
    { key: 'address', title: 'نشانی و موقعیت', sectionId: 'step_address' },
    { key: 'supervisor', title: 'مسئول محل / سرپرست', sectionId: 'step_supervisor' },
    { key: 'people', title: 'اطلاعات ولی', sectionId: 'step_people' },
    { key: 'consent', title: 'رضایت‌نامه', sectionId: 'step_consent' },
    { key: 'review', title: 'بازبینی و ارسال', sectionId: 'step_review' }
  ];
  const FALLBACK_LIMITS = {
    orgAddress: 300,
    orgName: 120,
    orgIdentifier: 40,
    fullNamePart: 40,
    phone: 11,
    mapLink: 320,
    consentFileBytes: 1024 * 1024
  };

  const _specReady = React.useState(
    typeof LocationRegistrationFormSpecApi !== 'undefined' && LocationRegistrationFormSpecApi.isReady()
  );
  const specReady = _specReady[0];
  const setSpecReady = _specReady[1];

  React.useEffect(function () {
    if (typeof LocationRegistrationFormSpecApi === 'undefined') return;
    return LocationRegistrationFormSpecApi.onReady(function () { setSpecReady(true); });
  }, []);

  const [guardianStepNeeded, setGuardianStepNeeded] = React.useState(true);

  const steps = React.useMemo(function () {
    var all = FALLBACK_WIZARD_STEPS;
    if (typeof LocationRegistrationFormSpecApi !== 'undefined') {
      var fromSpec = LocationRegistrationFormSpecApi.getWizardSteps();
      if (fromSpec && fromSpec.length) {
        all = fromSpec.map(function (s) {
          return { key: s.key, title: s.title, sectionId: s.sectionId || ('step_' + s.key) };
        });
      }
    }
    // مسیر داخل هنرستان برای مدیر: تأیید هنرجو → ولی فقط در صورت نبود داده → بازبینی نهایی (بدون رضایت‌نامه)
    if (isManagerInsideAssign) {
      return all.filter(function (s) {
        if (s.key === 'confirm' || s.key === 'review') return true;
        if (s.key === 'people') return !!guardianStepNeeded;
        return false;
      });
    }
    return all;
  }, [specReady, isManagerInsideAssign, guardianStepNeeded]);

  function getLimits() {
    if (typeof LocationRegistrationFormSpecApi !== 'undefined' && LocationRegistrationFormSpecApi.isReady()) {
      return LocationRegistrationFormSpecApi.getLimits(FALLBACK_LIMITS);
    }
    return FALLBACK_LIMITS;
  }

  function specLbl(sectionId, fieldId, fallback) {
    if (typeof LocationRegistrationFormSpecApi !== 'undefined') {
      return LocationRegistrationFormSpecApi.getFieldLabel(sectionId, fieldId, fallback);
    }
    return fallback;
  }

  function specPh(sectionId, fieldId, fallback) {
    if (typeof LocationRegistrationFormSpecApi !== 'undefined') {
      return LocationRegistrationFormSpecApi.getFieldPlaceholder(sectionId, fieldId, fallback);
    }
    return fallback;
  }

  function specMinLen(sectionId, fieldId, fallback) {
    if (typeof LocationRegistrationFormSpecApi !== 'undefined') {
      return LocationRegistrationFormSpecApi.getFieldMinLength(sectionId, fieldId, fallback);
    }
    return fallback;
  }

  const lastStep = steps.length - 1;

  const fa = Formatters && Formatters.toPersianDigits ? Formatters.toPersianDigits : function (value) { return value; };
  const display = Formatters && Formatters.displayValue
    ? Formatters.displayValue
    : function (value, opts) {
      if (opts && opts.kind === 'datetime' && typeof DateUtils !== 'undefined') {
        return DateUtils.formatDisplayDateTime(value);
      }
      return fa(value);
    };

  const LIMITS = React.useMemo(function () { return getLimits(); }, [specReady]);

  var LATIN_LETTER_RE = /[a-zA-Z]/;

  function containsLatinLetters(value) {
    return LATIN_LETTER_RE.test(String(value || ''));
  }

  function stripLatinLetters(value) {
    return String(value == null ? '' : value).replace(/[a-zA-Z]/g, '');
  }

  function sanitizeTextInput(value, maxLength) {
    const cleaned = String(value == null ? '' : value).replace(/[<>]/g, '');
    if (typeof maxLength === 'number') return cleaned.slice(0, maxLength);
    return cleaned;
  }

  function sanitizePersianTextInput(value, maxLength) {
    var cleaned = stripLatinLetters(value);
    cleaned = cleaned.replace(/[<>]/g, '');
    if (typeof maxLength === 'number') return cleaned.slice(0, maxLength);
    return cleaned;
  }

  function sanitizePersonNameInput(value, maxLength) {
    var cleaned = stripLatinLetters(toEnglishDigits(String(value == null ? '' : value)));
    cleaned = cleaned.replace(/[0-9]/g, '');
    cleaned = cleaned.replace(/[<>]/g, '');
    cleaned = cleaned.replace(/[^\u0600-\u06FF\u200c\s\u0640\-']/g, '');
    if (typeof maxLength === 'number') return cleaned.slice(0, maxLength);
    return cleaned;
  }

  function normalizePersonNameValue(value) {
    return sanitizePersonNameInput(value).trim();
  }

  function normalizeTextValue(value) {
    return sanitizeTextInput(value).trim();
  }

  function normalizePersianTextValue(value) {
    return sanitizePersianTextInput(value).trim();
  }

  function sanitizeDisplayField(value) {
    const text = normalizeTextValue(value);
    if (!text) return '-';
    if (/NotFoundError|removeChild|commitDeletionEffects|chunk-[A-Z0-9]+\.js/i.test(text)) {
      return '— (داده نامعتبر — لطفاً ویرایش و اصلاح کنید)';
    }
    return text;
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

  function toEnglishDigits(value) {
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    return String(value == null ? '' : value).replace(/[۰-۹٠-٩]/g, function (ch) {
      const faIndex = persianDigits.indexOf(ch);
      if (faIndex >= 0) return String(faIndex);
      const arIndex = arabicDigits.indexOf(ch);
      return arIndex >= 0 ? String(arIndex) : ch;
    });
  }

  function normalizePhoneInput(value) {
    return toEnglishDigits(value).replace(/\D/g, '').slice(0, getLimits().phone);
  }

  function normalizePhoneValue(value) {
    return normalizePhoneInput(value);
  }

  function isValidHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_err) {
      return false;
    }
  }

  function composeFullName(firstName, lastName) {
    return [normalizeTextValue(firstName), normalizeTextValue(lastName)].filter(Boolean).join(' ').trim();
  }

  function splitFullName(fullName) {
    const parts = normalizeTextValue(fullName).split(/\s+/).filter(Boolean);
    return {
      firstName: parts[0] || '',
      lastName: parts.slice(1).join(' ')
    };
  }

  const parentNameFromSeed = normalizeTextValue(currentUser.parentName || '');
  const parentPhoneFromSeed = normalizePhoneInput(currentUser.parentPhone || '');

  const [beFamily, setBeFamily] = React.useState({
    loading: false,
    loaded: false,
    error: '',
    student: null,
    guardian: null,
  });

  const [studentProfile, setStudentProfile] = React.useState({
    loading: false,
    loaded: false,
    error: '',
    data: null,
  });

  function patchStudentUserFields(patch) {
    if (!patch || typeof patch !== 'object') return false;
    var keys = Object.keys(patch);
    if (!keys.length) return false;

    var usersNow = Store.get().users || [];
    var target =
      usersNow.find(function (u) { return String(u.id) === String(user.id); }) ||
      Store.get().currentUser ||
      currentUser ||
      user;
    var merged = Object.assign({}, target);
    var changed = false;

    keys.forEach(function (key) {
      var nextVal = patch[key];
      var prevVal = merged[key];
      if (nextVal == null || nextVal === '') {
        if (prevVal != null && prevVal !== '') return;
      }
      if (String(prevVal == null ? '' : prevVal) === String(nextVal == null ? '' : nextVal)) return;
      merged[key] = nextVal;
      changed = true;
    });
    if (!changed) return false;

    var nextUsers = usersNow.map(function (u) {
      return String(u.id) === String(user.id) ? merged : u;
    });
    if (!nextUsers.some(function (u) { return String(u.id) === String(user.id); })) {
      nextUsers = nextUsers.concat([merged]);
    }

    var storePatch = { users: nextUsers };
    var cu = Store.get().currentUser;
    if (cu && String(cu.id) === String(user.id)) {
      storePatch.currentUser = merged;
    }
    Store.update(function () { return storePatch; });
    return true;
  }

  React.useEffect(function () {
    if (typeof Actions.loadHqConsentLocationTemplate === 'function') {
      Actions.loadHqConsentLocationTemplate();
    }
  }, []);

  var beFamilyLoadGenRef = React.useRef(0);
  var beFamilyRetryRef = React.useRef({ afterProfile: false, onPeopleStep: false });

  function clearStudentFamilyCache() {
    if (typeof window !== 'undefined' && typeof window.__INTERNSHIP_CLEAR_STUDENT_FAMILY_CACHE__ === 'function') {
      window.__INTERNSHIP_CLEAR_STUDENT_FAMILY_CACHE__();
    }
  }

  function applyBeFamilyFetchSuccess(data) {
    var resolvedNat = data.resolvedNatcode || '';
    setBeFamily({
      loading: false,
      loaded: true,
      error: '',
      student: data.student || null,
      guardian: data.guardian || null,
    });
    var userPatch = {};
    if (resolvedNat) {
      userPatch.nationalId = resolvedNat;
      userPatch.natCode = resolvedNat;
    }
    if (data.guardian && data.guardian.fullName) {
      userPatch.parentName = data.guardian.fullName;
      userPatch.parentPhone = data.guardian.phone || '';
    }
    if (data.student && data.student.grade != null) {
      userPatch.grade = data.student.grade;
      if (
        data.student.nationalCode &&
        !String(user.natCode || user.nationalId || '').replace(/\D/g, '')
      ) {
        userPatch.nationalId = data.student.nationalCode;
        userPatch.natCode = data.student.nationalCode;
      }
    }
    patchStudentUserFields(userPatch);
  }

  function reloadBeFamily() {
    var userKey = String(user.id || '');
    if (!userKey) return Promise.resolve(null);
    var gen = ++beFamilyLoadGenRef.current;
    setBeFamily(function (prev) {
      return {
        loading: true,
        loaded: false,
        error: '',
        student: prev.student,
        guardian: prev.guardian,
      };
    });
    return fetchStudentFamilyForStudentUser(user)
      .then(function (data) {
        if (gen !== beFamilyLoadGenRef.current) return data;
        applyBeFamilyFetchSuccess(data);
        return data;
      })
      .catch(function (err) {
        if (gen !== beFamilyLoadGenRef.current) return null;
        setBeFamily({
          loading: false,
          loaded: true,
          error: (err && err.message) || 'خطا در دریافت اطلاعات از پایگاه اشخاص',
          student: null,
          guardian: null,
        });
        return null;
      });
  }

  React.useEffect(function () {
    beFamilyRetryRef.current = { afterProfile: false, onPeopleStep: false };
    reloadBeFamily();
  }, [user.id]);

  function reloadStudentProfile() {
    var cancelled = false;
    setStudentProfile({
      loading: true,
      loaded: false,
      error: '',
      data: null,
    });
    return fetchMyInternshipStudentProfile()
      .then(function (data) {
        if (cancelled) return data;
        setStudentProfile({
          loading: false,
          loaded: true,
          error: '',
          data: data,
        });
        patchStudentUserFields(studentProfilePatchFromApi(data));
        return data;
      })
      .catch(function (err) {
        if (cancelled) return;
        setStudentProfile({
          loading: false,
          loaded: true,
          error: (err && err.message) || 'خطا در دریافت پروفایل هنرجو',
          data: null,
        });
      });
  }

  React.useEffect(function () {
    var cancelled = false;
    setStudentProfile({
      loading: true,
      loaded: false,
      error: '',
      data: null,
    });
    fetchMyInternshipStudentProfile()
      .then(function (data) {
        if (cancelled) return;
        setStudentProfile({
          loading: false,
          loaded: true,
          error: '',
          data: data,
        });
        patchStudentUserFields(studentProfilePatchFromApi(data));
      })
      .catch(function (err) {
        if (cancelled) return;
        setStudentProfile({
          loading: false,
          loaded: true,
          error: (err && err.message) || 'خطا در دریافت پروفایل هنرجو',
          data: null,
        });
      });
    return function () {
      cancelled = true;
    };
  }, [user.id]);

  React.useEffect(function () {
    function onSessionReady() {
      clearStudentFamilyCache();
      reloadStudentProfile();
      reloadBeFamily();
    }
    if (typeof window === 'undefined') return undefined;
    window.addEventListener('internship:legacy-session-ready', onSessionReady);
    return function () {
      window.removeEventListener('internship:legacy-session-ready', onSessionReady);
    };
  }, [user.id]);

  function isStudentProfileHydrating() {
    return beFamily.loading || studentProfile.loading;
  }

  function isStudentEssentialsLoaded() {
    return beFamily.loaded && studentProfile.loaded;
  }

  function studentEssentialsMissing(profile) {
    profile = profile || {};
    var grade = profile.grade;
    var major = String(profile.major || profile.majorCode || '').trim();
    var hours = profile.courseHours;
    if (grade == null || grade === '') return true;
    if (!major) return true;
    if (hours == null || hours === '') return true;
    return false;
  }

  function canConfirmStudentProfile(profile) {
    return isStudentEssentialsLoaded() && !studentEssentialsMissing(profile);
  }

  var displayUser = React.useMemo(function () {
    var base = users.find(function (item) { return String(item.id) === String(user.id); }) || currentUser || user;
    var merged = Object.assign({}, base);
    if (beFamily.student) {
      if (!String(merged.name || '').trim() && beFamily.student.fullName) {
        merged.name = beFamily.student.fullName;
      }
      if (beFamily.student.grade != null && (merged.grade == null || merged.grade === '')) {
        merged.grade = beFamily.student.grade;
      }
      var baseNat = String(merged.natCode || merged.nationalId || '').replace(/\D/g, '');
      if (beFamily.student.nationalCode && !baseNat) {
        merged.nationalId = beFamily.student.nationalCode;
        merged.natCode = beFamily.student.nationalCode;
      }
    }
    if (displayLoc) {
      if ((merged.grade == null || merged.grade === '') && displayLoc.grade != null && displayLoc.grade !== '') {
        merged.grade = displayLoc.grade;
      }
      if (!String(merged.major || merged.majorCode || '').trim() && displayLoc.major) {
        merged.major = displayLoc.major;
        if (!merged.majorCode) merged.majorCode = displayLoc.majorCode || displayLoc.major;
      }
      if (!merged.majorTitle && displayLoc.majorTitle) merged.majorTitle = displayLoc.majorTitle;
    }
    if (studentProfile.data) {
      merged = mergeStudentProfileFields(merged, studentProfile.data);
    }
    return merged;
  }, [users, currentUser, user, beFamily.student, displayLoc, studentProfile.data]);

  React.useEffect(function () {
    if (isManagerAssign) return;
    if (canConfirmStudentProfile(displayUser)) return;
    setForm(function (f) {
      if (!f.studentConfirmed) return f;
      return Object.assign({}, f, { studentConfirmed: false });
    });
  }, [
    isManagerAssign,
    beFamily.loading,
    beFamily.loaded,
    studentProfile.loading,
    studentProfile.loaded,
    displayUser.grade,
    displayUser.major,
    displayUser.majorCode,
    displayUser.courseHours,
  ]);

  function resolveStudentMajorDisplay(profile) {
    profile = profile || {};
    var majorCode = String(profile.majorCode || profile.major || '').trim();
    var majorTitle = String(profile.majorTitle || '').trim();
    if (!majorTitle && majorCode && /^\d+$/.test(majorCode) && typeof getSidaMajorLabel === 'function') {
      var fromCatalog = getSidaMajorLabel(majorCode);
      if (fromCatalog && fromCatalog !== ('رشته ' + majorCode)) majorTitle = fromCatalog;
    }
    if (majorTitle && majorCode && majorTitle !== majorCode) {
      return majorTitle + ' / ' + fa(majorCode);
    }
    if (majorTitle) return majorTitle;
    if (majorCode) return fa(majorCode);
    return '-';
  }

  function resolveSchoolDisplayLabel(profile, schoolCodeOverride) {
    profile = profile || {};
    var schoolName = normalizeTextValue(
      hostSchool || profile.school || user.school || ''
    );
    var schoolCode = normalizeTextValue(
      schoolCodeOverride
        || profile.schoolLocalId
        || profile.schoolCode
        || profile.schoolId
        || ''
    );
    if (schoolName && schoolCode) {
      if (typeof Formatters !== "undefined" && Formatters.formatSchoolNameWithLocalId) {
        return Formatters.formatSchoolNameWithLocalId(schoolName, schoolCode);
      }
      return schoolName + ' (' + display(schoolCode) + ')';
    }
    if (schoolName) return schoolName;
    if (schoolCode) return display(schoolCode);
    return '-';
  }

  React.useEffect(function () {
    var code = String(displayUser.majorCode || displayUser.major || '').trim();
    if (/^\d+$/.test(code) && typeof fetchSidaMajorLabels === 'function') {
      fetchSidaMajorLabels([code]).catch(function () {});
    }
  }, [displayUser.major, displayUser.majorCode]);

  function guardianHasBaseEntityName() {
    if (!beFamily.guardian) return false;
    return !!composeFullName(
      normalizeTextValue(beFamily.guardian.firstName),
      normalizeTextValue(beFamily.guardian.lastName)
    );
  }

  function guardianHasValidBaseEntityPhone() {
    if (!beFamily.guardian) return false;
    var phone = normalizePhoneInput(beFamily.guardian.phone);
    return /^09\d{9}$/.test(phone);
  }

  function guardianHasCompleteBaseEntityData() {
    return guardianHasBaseEntityName() && guardianHasValidBaseEntityPhone();
  }

  /** وقتی ولی در BE نیست یا ناقص است (مثلاً فقط نام بدون موبایل) — ورود دستی */
  function isGuardianManualEntryRequired() {
    if (beFamily.loading) return false;
    if (guardianHasCompleteBaseEntityData()) return false;
    if (!!form.guardianManualEntry) return true;
    if (beFamily.error) return true;
    if (beFamily.loaded) return true;
    return false;
  }

  function guardianManualEntryHint() {
    if (guardianHasCompleteBaseEntityData()) return '';
    if (guardianHasBaseEntityName() && !guardianHasValidBaseEntityPhone()) {
      return 'شماره تماس ولی در پایگاه اشخاص ناقص است. لطفاً آن را تکمیل کنید.';
    }
    return 'اطلاعات ولی شما یافت نشد. لطفاً آن را به‌صورت دستی وارد کنید.';
  }

  var GUARDIAN_RELATION_OPTIONS = [
    { value: 'father', label: 'پدر' },
    { value: 'mother', label: 'مادر' },
  ];

  function normalizeParentRelationValue(value) {
    var raw = normalizeTextValue(value);
    if (!raw) return '';
    var lower = raw.toLowerCase();
    if (lower === 'father' || lower === 'پدر' || lower === 'dad' || lower === 'p') return 'father';
    if (lower === 'mother' || lower === 'مادر' || lower === 'mom' || lower === 'm') return 'mother';
    return '';
  }

  function isValidParentRelationValue(value) {
    return normalizeParentRelationValue(value) === 'father' || normalizeParentRelationValue(value) === 'mother';
  }

  function createInitialForm(location) {
    const source = location || {};
    const sourceMapLink = normalizeTextValue(source.mapLink || '');
    const resolvedCoords = resolveMapCoordinates(sourceMapLink, source.mapLat, source.mapLng);
    const mapLinkFromLegacyCoordinates = resolvedCoords
      ? buildMapLinkFromCoordinates(resolvedCoords.lat, resolvedCoords.lng)
      : '';
    return {
      id: source.id || '',
      studentConfirmed: !!source.studentConfirmed,
      homeProvince: source.homeProvince || homeTerritory.province || '',
      homeRegion: source.homeRegion || homeTerritory.region || '',
      provinceOrgPath: source.provinceOrgPath || homeTerritory.provincePath || '',
      regionOrgPath: source.regionOrgPath || homeTerritory.regionPath || '',
      province: source.province || homeTerritory.province || '',
      region: source.region || homeTerritory.region || '',
      orgAddress: normalizePersianTextValue(source.orgAddress || ''),
      mapLat: resolvedCoords ? String(resolvedCoords.lat) : (source.mapLat != null ? String(source.mapLat) : ''),
      mapLng: resolvedCoords ? String(resolvedCoords.lng) : (source.mapLng != null ? String(source.mapLng) : ''),
      mapLink: sourceMapLink || mapLinkFromLegacyCoordinates,
      orgType: source.orgType || 'private',
      orgName: normalizePersianTextValue(source.orgName || ''),
      activityField: source.activityField || '',
      orgIdentifier: source.orgIdentifier || '',
      orgPhone: normalizePhoneInput(source.orgPhone || ''),
      supervisorFirstName: normalizePersonNameValue(source.supervisorFirstName || ''),
      supervisorLastName: normalizePersonNameValue(source.supervisorLastName || ''),
      supervisorNationalId: source.supervisorNationalId || source.supervisorNatCode || '',
      supervisorPhone: normalizePhoneInput(source.supervisorPhone || ''),
      supervisorRole: normalizeTextValue(source.supervisorRole || ''),
      parentFirstName: normalizePersonNameValue(source.parentFirstName || ''),
      parentLastName: normalizePersonNameValue(source.parentLastName || ''),
      parentPhone: normalizePhoneInput(source.parentPhone || source.guardianPhone || ''),
      parentRelation: normalizeParentRelationValue(source.parentRelation || source.guardianRelation || ''),
      guardianManualEntry: !!source.guardianManualEntry,
      parentInfoConfirmed: !!source.parentInfoConfirmed,
      consentLetterName: source.consentLetterName || '',
      consentFileSize: source.consentFileSize || '',
      consentFileUrl: source.consentFileUrl || '',
      consentStorageKey: source.consentStorageKey || '',
      consentFavaDrivePath: source.consentFavaDrivePath || '',
      consentFileData: (function () {
        var raw = source.consentFileData || '';
        return typeof raw === 'string' && raw.indexOf('data:') === 0 ? raw : '';
      })(),
      consentFileMime: source.consentFileMime || ''
    };
  }

  const [showForm, setShowForm] = React.useState(!!isManagerAssign);
  const [step, setStep] = React.useState(0);
  const [form, setForm] = React.useState(() => createInitialForm(displayLoc));
  const resolvedGuardian = React.useMemo(function () {
    var manualRequired = isGuardianManualEntryRequired();
    var firstName = '';
    var lastName = '';
    var phone = '';
    var relation = '';

    if (manualRequired) {
      firstName = normalizePersonNameValue(form.parentFirstName);
      lastName = normalizePersonNameValue(form.parentLastName);
      phone = normalizePhoneInput(form.parentPhone);
      relation = normalizeParentRelationValue(form.parentRelation);
    } else if (beFamily.guardian) {
      firstName = normalizeTextValue(beFamily.guardian.firstName);
      lastName = normalizeTextValue(beFamily.guardian.lastName);
      phone = normalizePhoneInput(beFamily.guardian.phone);
      relation = beFamily.guardian.relation || '';
    } else {
      firstName = parentNameFromSeed ? splitFullName(parentNameFromSeed).firstName : '';
      lastName = parentNameFromSeed ? splitFullName(parentNameFromSeed).lastName : '';
      phone = parentPhoneFromSeed;
    }

    var fullName = composeFullName(firstName, lastName);
    var manualTagged = manualRequired || !!form.guardianManualEntry;
    return {
      manualRequired: manualRequired,
      manualAllowed: manualRequired,
      firstName: firstName,
      lastName: lastName,
      phone: phone,
      relation: relation,
      fullName: fullName,
      manualEntry: manualTagged,
    };
  }, [
    beFamily.loading,
    beFamily.loaded,
    beFamily.error,
    beFamily.guardian,
    form.parentFirstName,
    form.parentLastName,
    form.parentPhone,
    form.parentRelation,
    form.guardianManualEntry,
    parentNameFromSeed,
    parentPhoneFromSeed,
  ]);
  const [errors, setErrors] = React.useState({});
  const [isLocating, setIsLocating] = React.useState(false);
  const [consentPreview, setConsentPreview] = React.useState({ open: false, src: '', name: '', mime: '' });
  const [consentUploading, setConsentUploading] = React.useState(false);
  const [mapPickerOpen, setMapPickerOpen] = React.useState(false);
  const [mapViewOpen, setMapViewOpen] = React.useState(false);
  const [mapViewRecord, setMapViewRecord] = React.useState(null);
  const [detailLayout, setDetailLayout] = React.useState('cards');
  const [provinceOptions, setProvinceOptions] = React.useState([]);
  const [regionOptions, setRegionOptions] = React.useState([]);
  const [territoryLoading, setTerritoryLoading] = React.useState(false);
  const [territoryLoadError, setTerritoryLoadError] = React.useState('');
  const [schoolLocalId, setSchoolLocalId] = React.useState(function () {
    return normalizeTextValue(
      currentUser.schoolLocalId
        || currentUser.schoolCode
        || user.schoolLocalId
        || user.schoolCode
        || ''
    );
  });

  const DETAIL_LAYOUT_MODES = [
    { key: 'cards', label: 'کارتی', icon: 'view_agenda' },
    { key: 'table', label: 'جدولی', icon: 'table_rows' }
  ];

  React.useEffect(function () {
    if (!isManagerInsideAssign) {
      setGuardianStepNeeded(true);
      return;
    }
    if (beFamily.loading) {
      setGuardianStepNeeded(true);
      return;
    }
    // فقط وقتی دادهٔ ولی کامل نیست، مرحلهٔ ورود دستی نشان داده شود
    setGuardianStepNeeded(!guardianHasCompleteBaseEntityData() || !!form.guardianManualEntry);
  }, [
    isManagerInsideAssign,
    beFamily.loading,
    beFamily.loaded,
    beFamily.guardian,
    beFamily.error,
    form.guardianManualEntry,
  ]);

  React.useEffect(function () {
    if (step > lastStep) setStep(Math.max(0, lastStep));
  }, [lastStep, step]);

  React.useEffect(function () {
    if (!guardianHasCompleteBaseEntityData()) return;
    setForm(function (f) {
      if (!f.parentFirstName && !f.parentLastName && !f.parentPhone && !f.parentRelation && !f.guardianManualEntry) {
        return f;
      }
      return Object.assign({}, f, {
        parentFirstName: '',
        parentLastName: '',
        parentPhone: '',
        parentRelation: '',
        guardianManualEntry: false,
      });
    });
  }, [beFamily.guardian, beFamily.loading, beFamily.loaded]);

  React.useEffect(function () {
    if (!isGuardianManualEntryRequired()) return;
    if (!beFamily.guardian) return;
    var g = beFamily.guardian;
    setForm(function (f) {
      var next = Object.assign({}, f, { guardianManualEntry: true });
      var changed = !f.guardianManualEntry;
      if (!normalizePersonNameValue(f.parentFirstName) && g.firstName) {
        next.parentFirstName = normalizePersonNameValue(g.firstName);
        changed = true;
      }
      if (!normalizePersonNameValue(f.parentLastName) && g.lastName) {
        next.parentLastName = normalizePersonNameValue(g.lastName);
        changed = true;
      }
      if (!isValidParentRelationValue(f.parentRelation) && g.relation) {
        next.parentRelation = normalizeParentRelationValue(g.relation);
        changed = true;
      }
      var gPhone = normalizePhoneInput(g.phone);
      if (!normalizePhoneInput(f.parentPhone) && /^09\d{9}$/.test(gPhone)) {
        next.parentPhone = gPhone;
        changed = true;
      }
      return changed ? next : f;
    });
  }, [
    beFamily.guardian,
    beFamily.loaded,
    beFamily.loading,
    beFamily.error,
    form.guardianManualEntry,
  ]);

  React.useEffect(function () {
    if (!studentProfile.loaded || beFamily.loading) return;
    if (beFamilyRetryRef.current.afterProfile) return;
    if (guardianHasCompleteBaseEntityData()) return;
    var prof = studentProfile.data || {};
    var hasNat =
      String(prof.nationalId || prof.natCode || user.natCode || user.nationalId || '')
        .replace(/\D/g, '').length === 10;
    if (!hasNat) return;
    if (!beFamily.error && beFamily.guardian) return;
    beFamilyRetryRef.current.afterProfile = true;
    clearStudentFamilyCache();
    reloadBeFamily();
  }, [
    studentProfile.loaded,
    studentProfile.data,
    beFamily.loading,
    beFamily.error,
    beFamily.guardian,
    user.natCode,
    user.nationalId,
  ]);

  React.useEffect(function () {
    var stepKey = steps[step] && steps[step].key;
    if (stepKey !== 'people') return;
    if (beFamily.loading) return;
    if (beFamilyRetryRef.current.onPeopleStep) return;
    if (guardianHasCompleteBaseEntityData()) return;
    if (beFamily.guardian && !beFamily.error) return;
    if (form.guardianManualEntry && (form.parentFirstName || form.parentPhone)) return;
    beFamilyRetryRef.current.onPeopleStep = true;
    clearStudentFamilyCache();
    reloadBeFamily();
  }, [
    step,
    beFamily.loading,
    beFamily.error,
    beFamily.guardian,
    form.guardianManualEntry,
    form.parentFirstName,
    form.parentPhone,
  ]);

  React.useEffect(function () {
    var schoolPath = normalizeTextValue(currentUser.path || user.path || '');
    if (!schoolPath || typeof OrganTerritoryApi === 'undefined' || typeof OrganTerritoryApi.fetchOrganLocalIdsByPaths !== 'function') {
      return undefined;
    }
    var cancelled = false;
    OrganTerritoryApi.fetchOrganLocalIdsByPaths([schoolPath]).then(function (map) {
      if (cancelled) return;
      var code = map && map[schoolPath] ? String(map[schoolPath]).trim() : '';
      if (code) setSchoolLocalId(code);
    }).catch(function () {});
    return function () { cancelled = true; };
  }, [user.id, currentUser.path, user.path]);

  React.useEffect(function () {
    locationCacheRef.current = null;
    var loc = locations.find(function (l) { return l.studentId === user.id; });
    if (loc) locationCacheRef.current = loc;
    setShowForm(false);
    setStep(0);
    setErrors({});
    setConsentPreview({ open: false, src: '', name: '', mime: '' });
    setForm(createInitialForm(loc));
  }, [user.id]);

  React.useEffect(function () {
    if (!myLoc || showForm) return;
    locationCacheRef.current = myLoc;
  }, [myLoc ? myLoc.id : '', myLoc ? myLoc.status : '', showForm]);

  React.useEffect(function () {
    if (!myLoc) return;
    if (!form.id || form.id !== myLoc.id) {
      setForm(createInitialForm(myLoc));
    }
  }, [myLoc ? myLoc.id : '', form.id]);

  React.useEffect(function () {
    if (typeof OrganTerritoryApi === 'undefined') return undefined;
    var cancelled = false;
    setTerritoryLoading(true);
    setTerritoryLoadError('');
    OrganTerritoryApi.loadProvinces().then(function (provinces) {
      if (cancelled) return;
      setProvinceOptions(provinces);
      setTerritoryLoading(false);
      if (!provinces.length) {
        setTerritoryLoadError('فهرست استان‌ها از سرویس سازمان دریافت نشد.');
      }
      setForm(function (prev) {
        var next = Object.assign({}, prev);
        var provPath = normalizeTextValue(prev.provinceOrgPath);
        var provName = normalizeTextValue(prev.province);
        if (!provPath && provName) {
          var byName = OrganTerritoryApi.findTerritoryByName(provinces, provName);
          if (byName) provPath = byName.path;
        }
        if (!provPath && homeTerritory.provincePath) {
          provPath = homeTerritory.provincePath;
        }
        if (provPath) {
          var provRow = OrganTerritoryApi.findTerritoryByPath(provinces, provPath);
          next.provinceOrgPath = provPath;
          if (provRow && provRow.name) next.province = provRow.name;
        }
        return next;
      });
    }).catch(function () {
      if (!cancelled) {
        setTerritoryLoading(false);
        setTerritoryLoadError('خطا در دریافت فهرست استان‌ها.');
      }
    });
    return function () { cancelled = true; };
  }, [user.id, homeTerritory.provincePath]);

  React.useEffect(function () {
    if (typeof OrganTerritoryApi === 'undefined') return undefined;
    var provPath = normalizeTextValue(form.provinceOrgPath);
    if (!provPath) {
      setRegionOptions([]);
      return undefined;
    }
    var cancelled = false;
    OrganTerritoryApi.loadRegions(provPath).then(function (regions) {
      if (cancelled) return;
      setRegionOptions(regions);
      setForm(function (prev) {
        if (normalizeTextValue(prev.provinceOrgPath) !== provPath) return prev;
        var next = Object.assign({}, prev);
        var regPath = normalizeTextValue(prev.regionOrgPath);
        var regName = normalizeTextValue(prev.region);
        if (!regPath && regName) {
          var byName = OrganTerritoryApi.findTerritoryByName(regions, regName);
          if (byName) regPath = byName.path;
        }
        if (!regPath && homeTerritory.regionPath && normalizeTextValue(prev.provinceOrgPath) === normalizeTextValue(homeTerritory.provincePath)) {
          regPath = homeTerritory.regionPath;
        }
        if (regPath) {
          var regRow = OrganTerritoryApi.findTerritoryByPath(regions, regPath);
          next.regionOrgPath = regPath;
          if (regRow && regRow.name) next.region = regRow.name;
        }
        return next;
      });
    });
    return function () { cancelled = true; };
  }, [form.provinceOrgPath, homeTerritory.regionPath]);

  function handleProvinceTerritoryChange(path, opt) {
    var row = opt || (typeof OrganTerritoryApi !== 'undefined' ? OrganTerritoryApi.findTerritoryByPath(provinceOptions, path) : null);
    setForm(function (prev) {
      return Object.assign({}, prev, {
        provinceOrgPath: path || '',
        province: row && row.name ? row.name : '',
        regionOrgPath: '',
        region: '',
      });
    });
    if (errors.province || errors.region) {
      setErrors(function (prev) {
        var next = Object.assign({}, prev);
        delete next.province;
        delete next.region;
        return next;
      });
    }
  }

  function handleRegionTerritoryChange(path, opt) {
    var row = opt || (typeof OrganTerritoryApi !== 'undefined' ? OrganTerritoryApi.findTerritoryByPath(regionOptions, path) : null);
    setForm(function (prev) {
      return Object.assign({}, prev, {
        regionOrgPath: path || '',
        region: row && row.name ? row.name : '',
      });
    });
    if (errors.region) {
      setErrors(function (prev) {
        var next = Object.assign({}, prev);
        delete next.region;
        return next;
      });
    }
  }

  function getDisplayStatus(location) {
    if (!location) return 'draft';
    if (location.status === 'rejected') return 'rejected';
    if (location.status === 'approved') return 'approved';
    if (location.correctionNote) return 'returned';
    if (location.status === 'submitted') return 'submitted';
    return location.status || 'draft';
  }

  function getStatusMessage(status) {
    if (status === 'approved') return 'محل کارورزی شما تایید شد.';
    if (status === 'submitted') return 'محل کارورزی شما ثبت شد و در انتظار تایید است.';
    if (status === 'rejected') return 'محل کارورزی شما رد شده است.';
    if (status === 'returned') return 'محل کارورزی برای اصلاح برگشت داده شده است.';
    return 'فرم شما در وضعیت پیش‌نویس قرار دارد.';
  }

  function getStatusTone(status) {
    if (status === 'approved') return 'bg-emerald-50 border-emerald-200 text-emerald-700';
    if (status === 'submitted') return 'bg-blue-50 border-blue-200 text-blue-700';
    if (status === 'rejected') return 'bg-red-50 border-red-200 text-red-700';
    if (status === 'returned') return 'bg-amber-50 border-amber-200 text-amber-700';
    return 'bg-slate-50 border-slate-200 text-slate-700';
  }

  function getStatusIcon(status) {
    if (status === 'approved') return 'task_alt';
    if (status === 'submitted') return 'hourglass_top';
    if (status === 'rejected') return 'cancel';
    if (status === 'returned') return 'undo';
    return 'draft';
  }

  const consentFileHandlers = {
    onView: function (entity) { openConsentFile(entity); },
    onDownload: function (entity) { downloadConsentFile(entity); }
  };

  function getConsentSource(entity) {
    return getConsentFileSource(entity);
  }

  function guessConsentMime(entity, src) {
    if (entity && typeof entity.consentFileMime === 'string' && entity.consentFileMime) return entity.consentFileMime;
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

  function openConsentFile(entity) {
    const payload = buildConsentPreviewPayload(entity);
    if (!payload) {
      Actions.showToast('فایل رضایت‌نامه قابل مشاهده نیست', 'warning');
      return;
    }
    setConsentPreview(payload);
  }

  function closeConsentPreview() {
    setConsentPreview({ open: false, src: '', name: '', mime: '' });
  }

  function downloadConsentFile(entity) {
    const src = getConsentSource(entity);
    if (!src) {
      Actions.showToast('فایل رضایت‌نامه برای دانلود موجود نیست', 'warning');
      return;
    }
    if (src.indexOf('data:') === 0) {
      const a = document.createElement('a');
      a.href = src;
      a.download = String((entity && entity.consentLetterName) || 'consent-file');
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

  function openHqConsentFile() {
    if (!consentTemplateIsAvailable(hqConsentPdf)) {
      Actions.showToast('فایل مرجع رضایت‌نامه ستاد ثبت نشده است', 'warning');
      return;
    }
    var preview = buildConsentTemplatePreviewPayload(hqConsentPdf);
    if (!preview) {
      Actions.showToast('فایل مرجع رضایت‌نامه ستاد قابل مشاهده نیست', 'warning');
      return;
    }
    setConsentPreview(preview);
  }

  function downloadHqConsentFile() {
    downloadConsentLocationTemplate(hqConsentPdf);
  }

  const openWizard = (location, targetStep) => {
    var loc = location || myLoc;
    var locStatus = loc && loc.status ? String(loc.status) : 'draft';
    if (locStatus !== 'draft' && locStatus !== 'returned') {
      Actions.showToast('این ثبت‌نام در وضعیت «' + locStatus + '» است و از طریق ویرایش فرم قابل تغییر نیست.', 'warning');
      return;
    }
    var initialStep = typeof targetStep === 'number'
      ? targetStep
      : (loc && typeof loc.wizardStep === 'number' ? loc.wizardStep : 0);
    setForm(createInitialForm(loc));
    setErrors({});
    setStep(initialStep);
    setShowForm(true);
    persistWizardDraft(initialStep, { silent: true }).then(function (saved) {
      if (saved) {
        locationCacheRef.current = saved;
        if (saved.id) setForm(function (f) { return Object.assign({}, f, { id: saved.id }); });
      }
    });
  };

  const handleFileChange = function (e) {
    var file = e.target && e.target.files && e.target.files[0];
    if (!file) return;
    var validationErr = validateConsentFileBeforeUpload(file, LIMITS.consentFileBytes);
    if (validationErr) {
      Actions.showToast(validationErr, 'error');
      if (e.target) e.target.value = '';
      return;
    }
    var personId = String(
      (isManagerAssign && managerUser && (managerUser.id || managerUser.personId)) ||
      user.id ||
      currentUser.id ||
      ''
    ).trim();
    var previousKey = String(form.consentStorageKey || '').trim();
    var previousDrive = String(form.consentFavaDrivePath || '').trim();
    setConsentUploading(true);
    uploadInternshipConsentFile(file, personId)
      .then(function (result) {
        var meta = consentMetaFromFavaUpload(result.value, file, result.favaDrivePath);
        if (!meta.url) throw new Error('پاسخ آپلود فاقد آدرس فایل بود.');
        if (previousKey && previousKey !== meta.storageKey) {
          deleteInternshipConsentFile(previousKey, previousDrive, personId).catch(function () { /* ignore */ });
        }
        setForm(function (f) {
          return Object.assign({}, f, {
            consentFileUrl: meta.url,
            consentStorageKey: meta.storageKey || '',
            consentFavaDrivePath: meta.favaDrivePath || '',
            consentLetterName: meta.name || file.name,
            consentFileSize: meta.sizeLabel || '',
            consentFileMime: meta.mimeType || file.type || '',
            consentFileData: ''
          });
        });
        Actions.showToast('رضایت‌نامه با موفقیت بارگذاری شد', 'success');
      })
      .catch(function (err) {
        Actions.showToast(formatConsentUploadError(err), 'error');
      })
      .finally(function () {
        setConsentUploading(false);
        if (e.target) e.target.value = '';
      });
  };

  const handleLocateCurrent = () => {
    if (!window.navigator || !window.navigator.geolocation) {
      Actions.showToast('مرورگر شما از موقعیت‌یابی پشتیبانی نمی‌کند', 'error');
      return;
    }
    setIsLocating(true);
    window.navigator.geolocation.getCurrentPosition(
      function (pos) {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setForm(f => ({
          ...f,
          mapLat: String(lat),
          mapLng: String(lng),
          mapLink: buildMapLinkFromCoordinates(lat, lng)
        }));
        setIsLocating(false);
        Actions.showToast('موقعیت فعلی ثبت شد');
      },
      function () {
        setIsLocating(false);
        Actions.showToast('دریافت لوکیشن ناموفق بود', 'error');
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const openMapPicker = () => {
    setMapPickerOpen(true);
  };

  const handleMapPickerConfirm = (payload) => {
    if (!payload) return;
    setForm(function (f) {
      return Object.assign({}, f, {
        mapLat: String(payload.lat),
        mapLng: String(payload.lng),
        mapLink: payload.mapLink || buildMapLinkFromCoordinates(payload.lat, payload.lng),
      });
    });
    Actions.showToast('موقعیت روی نقشه ثبت شد');
  };

  function hasRegisteredMapPosition(formState) {
    return hasViewableMapLocation(formState.mapLink, formState.mapLat, formState.mapLng);
  }

  function openMapView(record) {
    setMapViewRecord(record || form);
    setMapViewOpen(true);
  }

  function handleMapLinkInput(value) {
    var link = sanitizeTextInput(value, LIMITS.mapLink);
    var coords = extractCoordinatesFromMapLink(link);
    setForm(function (f) {
      var next = Object.assign({}, f, { mapLink: link });
      if (coords) {
        next.mapLat = String(coords.lat);
        next.mapLng = String(coords.lng);
      }
      return next;
    });
  }

  function renderLocationMapViewModal() {
    var source = mapViewRecord || form;
    return React.createElement(LocationMapViewModal, {
      open: mapViewOpen,
      onClose: function () { setMapViewOpen(false); setMapViewRecord(null); },
      mapLat: source.mapLat,
      mapLng: source.mapLng,
      mapLink: source.mapLink,
      title: 'مشاهده موقعیت مرکز کارورزی',
    });
  }

  function renderLocationMapModal() {
    return React.createElement(LocationMapPickerModal, {
      open: mapPickerOpen,
      onClose: function () { setMapPickerOpen(false); },
      mapLat: form.mapLat,
      mapLng: form.mapLng,
      mapLink: form.mapLink,
      onConfirm: handleMapPickerConfirm,
    });
  };

  const buildPayload = status => {
  const supervisorFirstName = normalizePersonNameValue(form.supervisorFirstName);
  const supervisorLastName = normalizePersonNameValue(form.supervisorLastName);
  const orgAddress = normalizePersianTextValue(form.orgAddress);
  const orgName = normalizePersianTextValue(form.orgName);
  const orgIdentifier = normalizeTextValue(form.orgIdentifier);
  const orgPhone = normalizePhoneValue(form.orgPhone);
  const mapLink = normalizeTextValue(form.mapLink);
  const mapCoords = resolveMapCoordinates(mapLink, form.mapLat, form.mapLng);
  const supervisorPhone = normalizePhoneValue(form.supervisorPhone);
  const supervisorRole = normalizeTextValue(form.supervisorRole);
  const supervisorName = composeFullName(supervisorFirstName, supervisorLastName);

  return {
    id: form.id || undefined,
    studentId: user.id,
    studentName: user.name,
    nationalId: displayUser.natCode || displayUser.nationalId || '',
    natCode: displayUser.natCode || displayUser.nationalId || '',
    school: displayUser.school || user.school || '',
    schoolLocalId: schoolLocalId || displayUser.schoolLocalId || displayUser.schoolCode || '',
    grade: displayUser.grade != null && displayUser.grade !== '' ? displayUser.grade : (user.grade != null && user.grade !== '' ? user.grade : ''),
    major: displayUser.major || displayUser.majorCode || user.major || user.majorCode || '',
    majorCode: displayUser.majorCode || displayUser.major || user.majorCode || user.major || '',
    majorTitle: displayUser.majorTitle || user.majorTitle || '',
    courseHours: displayUser.courseHours != null && displayUser.courseHours !== ''
      ? displayUser.courseHours
      : (user.courseHours != null && user.courseHours !== '' ? user.courseHours : ''),
    placeId: null,
    province: form.province,
    region: form.region,
    provinceOrgPath: form.provinceOrgPath || '',
    regionOrgPath: form.regionOrgPath || '',
    homeProvince: form.homeProvince || homeTerritory.province || '',
    homeRegion: form.homeRegion || homeTerritory.region || '',
    homeProvinceOrgPath: homeTerritory.provincePath || '',
    homeRegionOrgPath: homeTerritory.regionPath || '',
    internshipTerritoryGuest: isInternshipTerritoryGuest(form),
    orgAddress: orgAddress,
    mapLat: mapCoords ? String(mapCoords.lat) : '',
    mapLng: mapCoords ? String(mapCoords.lng) : '',
    mapLink: mapCoords ? buildMapLinkFromCoordinates(mapCoords.lat, mapCoords.lng) : (mapLink || ''),
    orgType: form.orgType,
    orgName: orgName,
    activityField: form.activityField,
    orgIdentifier: orgIdentifier,
    orgPhone: orgPhone,
    supervisorFirstName: supervisorFirstName,
    supervisorLastName: supervisorLastName,
    supervisorNationalId: normalizeTextValue(form.supervisorNationalId).replace(/\D/g, ''),
    supervisorPhone: supervisorPhone,
    supervisorRole: supervisorRole,
    caretakerFirstName: '',
    caretakerLastName: '',
    caretakerPhone: '',
    parentFirstName: resolvedGuardian.firstName,
    parentLastName: resolvedGuardian.lastName,
    parentPhone: resolvedGuardian.phone,
    guardianName: resolvedGuardian.fullName || parentNameFromSeed,
    guardianPhone: resolvedGuardian.phone,
    guardianRelation: resolvedGuardian.relation,
    parentRelation: resolvedGuardian.relation,
    guardianManualEntry: !!(form.guardianManualEntry || resolvedGuardian.manualRequired),
    guardianDataSource:
      form.guardianManualEntry || resolvedGuardian.manualRequired ? 'student_manual' : 'base_entity',
    consentLetterName: form.consentLetterName || '',
    consentFileSize: form.consentFileSize || '',
    consentFileUrl: form.consentFileUrl || '',
    consentStorageKey: form.consentStorageKey || '',
    consentFavaDrivePath: form.consentFavaDrivePath || '',
    consentFileData: '',
    consentFileMime: form.consentFileMime || '',
    studentConfirmed: !!form.studentConfirmed,
    parentInfoConfirmed: !!form.parentInfoConfirmed,
    status: status,
    wizardStep: typeof step === 'number' ? step : 0
  };
};

  function persistWizardDraft(targetStep, options) {
    var stepNum = typeof targetStep === 'number' ? targetStep : step;
    var payload = buildPayload('draft');
    payload.wizardStep = stepNum;
    return Actions.addLocation(payload, {
      status: 'draft',
      silent: options && options.silent,
      awaitPersist: true
    });
  }

  const stepErrors = (stepIndex, strictMode) => {
  const e = {};
  const stepKey = steps[stepIndex] ? steps[stepIndex].key : '';
  const orgAddress = normalizePersianTextValue(form.orgAddress);
  const orgName = normalizePersianTextValue(form.orgName);
  const orgIdentifier = normalizeTextValue(form.orgIdentifier);
  const orgPhone = normalizePhoneValue(form.orgPhone);
  const mapLink = normalizeTextValue(form.mapLink);
  const mapCoords = resolveMapCoordinates(mapLink, form.mapLat, form.mapLng);

  if (stepKey === 'confirm') {
    if (isManagerAssign) {
      if (!form.studentConfirmed) {
        e.studentConfirmed = 'برای ادامه، تایید اطلاعات هنرجو الزامی است';
      }
    } else if (isStudentProfileHydrating()) {
      e.studentConfirmed = 'در حال بارگذاری اطلاعات هنرجو… لطفاً چند لحظه صبر کنید.';
    } else if (!canConfirmStudentProfile(displayUser)) {
      if (studentProfile.error && studentEssentialsMissing(displayUser)) {
        e.studentConfirmed =
          'بارگذاری پایه، رشته یا ساعت دوره ناموفق بود. دکمهٔ «تلاش مجدد» را بزنید یا چند لحظه دیگر دوباره امتحان کنید.';
      } else {
        e.studentConfirmed =
          'اطلاعات پایه، رشته یا ساعت دوره هنوز کامل نیست. لطفاً تا پایان بارگذاری صبر کنید.';
      }
    } else if (!form.studentConfirmed) {
      e.studentConfirmed = 'برای ادامه، تایید اطلاعات هنرجو الزامی است';
    }
  }

  if (stepKey === 'center' || stepKey === 'organization') {
    if (!form.orgType) e.orgType = 'نوع مرکز الزامی است';
    if (!orgName) e.orgName = 'نام مرکز الزامی است';
    else if (containsLatinLetters(orgName)) {
      e.orgName = 'نام مرکز نباید شامل حروف انگلیسی باشد';
    } else if (orgName.length < specMinLen('step_organization', 'orgName', 3)) {
      e.orgName = 'نام مرکز باید حداقل ' + fa(specMinLen('step_organization', 'orgName', 3)) + ' کاراکتر باشد';
    }
    if (!form.activityField) e.activityField = 'زمینه کاری مرکز الزامی است';
    if (!orgPhone) e.orgPhone = 'شماره تماس مرکز الزامی است';
    else if (!/^0\d{10}$/.test(orgPhone)) e.orgPhone = 'شماره تماس مرکز باید ۱۱ رقم و با ۰ شروع شود';
    if (orgIdentifier && orgIdentifier.length < 3) e.orgIdentifier = 'کد شناسایی مرکز حداقل ۳ کاراکتر باشد';
  }

  if (stepKey === 'address' || stepKey === 'location') {
    if (!form.provinceOrgPath && !form.province) e.province = 'استان الزامی است';
    if (!form.regionOrgPath && !form.region) e.region = 'منطقه الزامی است';
    if (!orgAddress) e.orgAddress = 'آدرس کامل مرکز الزامی است';
    else if (containsLatinLetters(orgAddress)) {
      e.orgAddress = 'آدرس نباید شامل حروف انگلیسی باشد';
    } else if (orgAddress.length < specMinLen('step_address', 'orgAddress', 12)) {
      e.orgAddress = 'آدرس باید حداقل ' + fa(specMinLen('step_address', 'orgAddress', 12)) + ' کاراکتر باشد';
    }
    if (mapLink && !isValidHttpUrl(mapLink)) e.mapLink = 'لینک لوکیشن معتبر نیست';
  }

  if (stepKey === 'supervisor') {
    if (!normalizePersonNameValue(form.supervisorFirstName)) e.supervisorFirstName = 'نام مسئول محل الزامی است';
    else if (containsLatinLetters(form.supervisorFirstName)) {
      e.supervisorFirstName = 'نام مسئول محل نباید شامل حروف انگلیسی باشد';
    } else if (/[0-9۰-۹٠-٩]/.test(String(form.supervisorFirstName || ''))) {
      e.supervisorFirstName = 'نام مسئول محل فقط باید شامل حروف باشد';
    }
    if (!normalizePersonNameValue(form.supervisorLastName)) e.supervisorLastName = 'نام خانوادگی مسئول محل الزامی است';
    else if (containsLatinLetters(form.supervisorLastName)) {
      e.supervisorLastName = 'نام خانوادگی مسئول محل نباید شامل حروف انگلیسی باشد';
    } else if (/[0-9۰-۹٠-٩]/.test(String(form.supervisorLastName || ''))) {
      e.supervisorLastName = 'نام خانوادگی مسئول محل فقط باید شامل حروف باشد';
    }
    if (!normalizeTextValue(form.supervisorRole)) e.supervisorRole = 'سمت یا عنوان شغلی مسئول محل الزامی است';
    var supervisorNat = String(form.supervisorNationalId || '').replace(/\D/g, '');
    if (supervisorNat && !Utils.validateNationalId(supervisorNat)) {
      e.supervisorNationalId = 'کد ملی سرپرست باید ۱۰ رقم معتبر باشد';
    }
    var supervisorPhone = normalizePhoneValue(form.supervisorPhone);
    if (!supervisorPhone) e.supervisorPhone = 'شماره تماس مسئول محل الزامی است';
    else if (!/^0\d{10}$/.test(supervisorPhone)) e.supervisorPhone = 'شماره تماس مسئول محل باید ۱۱ رقم و با ۰ شروع شود';
  }

  if (stepKey === 'people') {
    if (beFamily.loading) {
      e.parentName = 'در حال بارگذاری اطلاعات ولی از پایگاه اشخاص…';
    } else if (resolvedGuardian.manualRequired) {
      if (!normalizePersonNameValue(form.parentFirstName)) {
        e.parentFirstName = 'نام ولی الزامی است';
      } else if (containsLatinLetters(form.parentFirstName)) {
        e.parentFirstName = 'نام ولی نباید شامل حروف انگلیسی باشد';
      } else if (/[0-9۰-۹٠-٩]/.test(String(form.parentFirstName || ''))) {
        e.parentFirstName = 'نام ولی فقط باید شامل حروف باشد';
      }
      if (!normalizePersonNameValue(form.parentLastName)) {
        e.parentLastName = 'نام خانوادگی ولی الزامی است';
      } else if (containsLatinLetters(form.parentLastName)) {
        e.parentLastName = 'نام خانوادگی ولی نباید شامل حروف انگلیسی باشد';
      } else if (/[0-9۰-۹٠-٩]/.test(String(form.parentLastName || ''))) {
        e.parentLastName = 'نام خانوادگی ولی فقط باید شامل حروف باشد';
      }
      if (!isValidParentRelationValue(form.parentRelation)) {
        e.parentRelation = 'نسبت ولی را انتخاب کنید';
      }
      var manualPhone = normalizePhoneInput(form.parentPhone);
      if (!manualPhone) e.parentPhone = 'شماره تماس ولی الزامی است';
      else if (!/^09\d{9}$/.test(manualPhone)) e.parentPhone = 'شماره تماس ولی باید با فرمت 09xxxxxxxxx باشد';
    } else if (!guardianHasCompleteBaseEntityData()) {
      e.parentName = 'اطلاعات ولی در پایگاه اشخاص یافت نشد';
      if (!resolvedGuardian.phone) e.parentPhone = 'شماره تماس ولی در پایگاه اشخاص یافت نشد';
    }
    if (!resolvedGuardian.manualRequired && guardianHasCompleteBaseEntityData()) {
      if (!resolvedGuardian.phone) e.parentPhone = 'شماره تماس ولی در پایگاه اشخاص یافت نشد';
      else if (!/^09\d{9}$/.test(resolvedGuardian.phone)) {
        e.parentPhone = 'شماره تماس ولی باید با فرمت 09xxxxxxxxx باشد';
      }
    }
    if (!form.parentInfoConfirmed) e.parentInfoConfirmed = 'برای ادامه، تایید اطلاعات ولی الزامی است';
  }

  if (stepKey === 'consent' && strictMode && !isManagerInsideAssign) {
    if (!consentFileIsPresent(form)) {
      e.consentLetterName = 'بارگذاری رضایت‌نامه برای ثبت نهایی الزامی است';
    }
  }

  return e;
};

  const goNext = () => {
    const e = stepErrors(step, false);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    var nextStep = Math.min(lastStep, step + 1);
    if (isManagerAssign) {
      setStep(nextStep);
      return;
    }
    Promise.resolve(persistWizardDraft(nextStep, { silent: true })).then(function (saved) {
      if (saved) {
        locationCacheRef.current = saved;
        if (saved.id) setForm(function (f) { return Object.assign({}, f, { id: saved.id }); });
      }
      setStep(nextStep);
    });
  };

  const goPrev = () => {
    setErrors({});
    setStep(s => Math.max(0, s - 1));
  };

  const saveDraft = () => {
    if (isManagerAssign) {
      Actions.showToast('در تعیین محل توسط مدیر، ذخیره پیش‌نویس لازم نیست.', 'info');
      return;
    }
    persistWizardDraft(step, { silent: false }).then(function (saved) {
      if (saved) {
        locationCacheRef.current = saved;
        if (saved.id) setForm(function (f) { return Object.assign({}, f, { id: saved.id }); });
      }
      setErrors({});
      setConsentPreview({ open: false, src: '', name: '', mime: '' });
      setShowForm(false);
    });
  };

  const submitFinal = () => {
    let all = {};
    let firstInvalid = -1;
    for (let i = 0; i <= lastStep; i++) {
      const e = stepErrors(i, true);
      if (firstInvalid === -1 && Object.keys(e).length > 0) firstInvalid = i;
      all = Object.assign(all, e);
    }
    if (firstInvalid >= 0) {
      setErrors(all);
      setStep(firstInvalid);
      return;
    }
    if (isManagerAssign) {
      if (!managerUser || !managerUser.id) {
        Actions.showToast('نشست مدیر معتبر نیست.', 'error');
        return;
      }
      var assignPayload = Object.assign({}, buildPayload('submitted'), {
        wizardStep: step,
        decisionMode: isManagerInsideAssign ? 'inside_school_classify' : 'standard',
        studentConfirmed: true,
      });
      if (isManagerInsideAssign) {
        assignPayload.workplaceLocationScope = 'inside_school';
        assignPayload.orgName = displayUser.school || user.school || hostSchool || '';
        assignPayload.orgType = 'governmental';
        assignPayload.activityField = 'کارگاه هنرستان';
        assignPayload.consentNotRequired = true;
        assignPayload.consentWaivedReason = isManagerRevise
          ? 'inside_school_manager_revise'
          : 'inside_school_manager_assign';
        assignPayload.parentInfoConfirmed = true;
      }
      if (isManagerRevise) {
        if (!reviseReason || reviseReason.length < 3) {
          Actions.showToast('لطفاً علت ویرایش را بنویسید.', 'warning');
          return;
        }
        assignPayload.reason = reviseReason;
        assignPayload.id = reviseRegistrationId;
        assignPayload.registrationId = reviseRegistrationId;
        var reviseResult = Actions.reviseApprovedLocationToStudent(
          user.id,
          assignPayload,
          managerUser.id,
        );
        if (reviseResult && typeof reviseResult.then === 'function') {
          reviseResult.then(function (saved) {
            if (!saved) return;
            setErrors({});
            setConsentPreview({ open: false, src: '', name: '', mime: '' });
            if (typeof assignMode.onComplete === 'function') assignMode.onComplete(saved);
          });
        }
        return;
      }
      var assignResult = Actions.assignLocationToStudent(user.id, assignPayload, managerUser.id);
      if (assignResult && typeof assignResult.then === 'function') {
        assignResult.then(function (saved) {
          if (!saved) return;
          setErrors({});
          setConsentPreview({ open: false, src: '', name: '', mime: '' });
          if (typeof assignMode.onComplete === 'function') assignMode.onComplete(saved);
        });
      }
      return;
    }
    Actions.addLocation(Object.assign({}, buildPayload('submitted'), { wizardStep: step }), {
      status: 'submitted',
      awaitPersist: true,
      silent: true
    }).then(function (resolved) {
      if (!resolved) return;
      if (resolved.status !== 'submitted') {
        Actions.showToast('ثبت نهایی انجام نشد؛ وضعیت در سرور هنوز پیش‌نویس است. لطفاً دوباره «ارسال به مدیر» را بزنید.', 'warning');
        return;
      }
      var flowWarning = resolved._persistWarning ? String(resolved._persistWarning) : '';
      if (flowWarning) {
        Actions.showToast(flowWarning, 'warning');
      } else {
        Actions.showToast('محل کارورزی شما ثبت شد و برای بررسی مدیر ارسال شد.', 'success');
      }
      if (resolved._persistWarning) delete resolved._persistWarning;
      locationCacheRef.current = resolved;
      if (resolved.id) setForm(function (f) { return Object.assign({}, f, { id: resolved.id }); });
      setErrors({});
      setConsentPreview({ open: false, src: '', name: '', mime: '' });
      setShowForm(false);
    }).catch(function () {
      /* خطا در addLocation نمایش داده شده */
    });
  };

  const handleCancel = () => {
    setErrors({});
    setConsentPreview({ open: false, src: '', name: '', mime: '' });
    setStep(0);
    if (isManagerAssign) {
      if (typeof assignMode.onCancel === 'function') assignMode.onCancel();
      return;
    }
    if (displayLoc) {
      setForm(createInitialForm(displayLoc));
    } else {
      setForm(createInitialForm(null));
    }
    setShowForm(false);
  };

  const renderEmptyState = () => {
    return React.createElement('div', { className: 'space-y-6 fade-in w-full' },
      React.createElement('div', { className: 'page-header' },
        React.createElement('div', null,
          React.createElement('h1', { className: 'text-2xl font-bold text-slate-900' }, 'محل کارآموزی / کارورزی'),
          React.createElement('p', { className: 'text-slate-500 text-sm mt-1' }, 'ثبت و پیگیری محل گذراندن دوره کارورزی')
        )
      ),
      React.createElement(Card, { padding: false },
        React.createElement(EmptyState, {
          icon: 'location_on',
          title: 'هنوز محل کارورزی ثبت نکرده‌اید',
          description: 'برای شروع فرایند کارورزی، ابتدا محل گذراندن دوره را ثبت کنید. پس از تکمیل فرم، درخواست شما برای بررسی مدیر هنرستان ارسال می‌شود.',
          action: React.createElement(Btn, {
            icon: 'add_location_alt',
            onClick: function () { openWizard(null, 0); },
          }, 'ثبت محل کارورزی'),
        })
      )
    );
  };

  function renderGuardianManualEntryNotice(record) {
    var isManual = !!(record && (record.guardianManualEntry || resolvedGuardian.manualEntry));
    if (!isManual) return null;
    return React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-start gap-3' },
      React.createElement('span', { className: 'material-symbols-outlined text-amber-700 text-xl flex-shrink-0' }, 'edit_note'),
      React.createElement('div', null,
        React.createElement('div', { className: 'text-sm font-semibold text-amber-950' }, 'اطلاعات ولی توسط شما ثبت شده'),
        React.createElement('p', { className: 'text-xs text-amber-900/85 mt-1 leading-6' },
          'چون اطلاعات ولی در پایگاه اشخاص یافت نشد، این بخش را خودتان وارد کرده‌اید. مدیر هنرستان هنگام بررسی درخواست از این موضوع مطلع خواهد بود.'
        )
      )
    );
  }

  const renderSummaryView = () => {
    const loc = displayLoc;
    if (!loc) return null;
    const status = getDisplayStatus(loc);
    const canEdit = status === 'draft' || status === 'returned';
    const showIntroLetter = status === 'approved' && isOutsideSchoolApprovedLocation(loc);
    const introLetterEnabled =
      typeof isIntroductionLetterEnabled === 'function' && isIntroductionLetterEnabled();
    const introSoonBadgeClass =
      'inline-flex rounded-md border border-slate-200/80 bg-slate-100/80 px-1.5 py-0.5 text-[0.62rem] font-semibold text-slate-500';
    return React.createElement(React.Fragment, null,
      React.createElement('div', { className: 'space-y-6 fade-in w-full' },
    React.createElement('div', { className: 'page-header' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'text-2xl font-bold text-slate-900' }, 'محل کارآموزی / کارورزی'),
        React.createElement('p', { className: 'text-slate-500 text-sm mt-1' }, 'اطلاعات ثبت‌شده محل کارورزی شما و وضعیت جاری آن')
      ),
      React.createElement('div', { className: 'page-header-actions flex items-center gap-2 flex-wrap' },
        React.createElement('div', { className: 'flex items-center gap-1 rounded-full border border-slate-200 bg-white p-0.5' },
          DETAIL_LAYOUT_MODES.map(function (item) {
            var isActive = detailLayout === item.key;
            return React.createElement('button', {
              key: item.key,
              type: 'button',
              onClick: function () { setDetailLayout(item.key); },
              className:
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ' +
                (isActive
                  ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                  : 'text-slate-600 hover:bg-slate-50')
            },
              React.createElement('span', { className: 'material-symbols-outlined text-sm leading-none' }, item.icon),
              item.label
            );
          })
        ),
        status === 'approved' && React.createElement(Btn, {
          variant: 'success',
          icon: 'receipt_long',
          onClick: function () { openLocationPrint(loc.id); },
        }, 'رسید تایید'),
        canEdit && React.createElement(Btn, { variant: 'outline', icon: 'edit', onClick: function () { openWizard(loc, 0); } }, 'ویرایش و ارسال مجدد')
      )
    ),

    React.createElement('div', { className: `rounded-xl border p-3 flex items-center gap-2 ${getStatusTone(status)}` },
      React.createElement(MIcon, { icon: getStatusIcon(status), className: 'text-lg' }),
      React.createElement('div', { className: 'text-sm font-semibold' },
        getStatusMessage(status),
        React.createElement('span', { className: 'mr-2' }, ' | '),
        React.createElement(StatusBadge, { status: status })
      )
    ),

    renderGuardianManualEntryNotice(loc),

    showIntroLetter && React.createElement('div', {
      className:
        'rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ' +
        (introLetterEnabled ? 'border-blue-200 bg-blue-50/70' : 'border-slate-200 bg-slate-50/80'),
    },
      React.createElement('div', { className: 'flex items-start gap-3 min-w-0' },
        React.createElement('span', {
          className:
            'material-symbols-outlined text-2xl flex-shrink-0 ' +
            (introLetterEnabled ? 'text-blue-700' : 'text-slate-500'),
        }, 'description'),
        React.createElement('div', null,
          React.createElement('div', {
            className:
              'text-sm font-bold ' + (introLetterEnabled ? 'text-blue-950' : 'text-slate-800'),
          }, introLetterEnabled ? 'معرفینامه کارآموزی صادر شد' : 'معرفینامه کارآموزی'),
          React.createElement('p', {
            className:
              'text-xs mt-1 leading-6 ' + (introLetterEnabled ? 'text-blue-900/80' : 'text-slate-600'),
          },
            introLetterEnabled
              ? 'محل کارورزی شما خارج از هنرستان تأیید شده است. معرفینامه را چاپ کرده و به مدیر محل کارورزی تحویل دهید.'
              : 'پس از اتصال کامل به مجوز دوره و فعال‌سازی توسط مدیر اپ، امکان صدور و چاپ معرفینامه فراهم می‌شود.'
          )
        )
      ),
      React.createElement('div', { className: 'flex items-center gap-2 flex-shrink-0' },
        React.createElement(Btn, {
          variant: introLetterEnabled ? 'primary' : 'outline',
          icon: 'print',
          disabled: !introLetterEnabled,
          onClick: function () {
            if (introLetterEnabled) openIntroductionLetterPrint(loc.id);
          },
        }, 'مشاهده و چاپ معرفینامه'),
        !introLetterEnabled &&
          React.createElement('span', { className: introSoonBadgeClass }, 'به‌زودی')
      )
    ),

    React.createElement(LocationRegistrationDetailView,
      Object.assign({}, buildLocationDetailViewProps(loc, { showConfirmBadges: false, detailAudience: 'student' }), { layout: detailLayout })
    ),

    (status === 'rejected' && loc.rejectionNote || status === 'returned' && loc.correctionNote) && React.createElement('div', { className: 'space-y-3' },
      status === 'rejected' && loc.rejectionNote && React.createElement('div', { className: 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800' },
        React.createElement('div', { className: 'font-semibold mb-1' }, 'دلیل رد درخواست'),
        React.createElement('div', null, loc.rejectionNote)
      ),
      status === 'returned' && loc.correctionNote && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800' },
        React.createElement('div', { className: 'font-semibold mb-1' }, 'توضیح برگشت جهت اصلاح'),
        React.createElement('div', null, loc.correctionNote)
      )
    ),

    React.createElement(Card, { title: 'گردش کار', padding: false },
      React.createElement('div', { className: 'p-4' },
        renderLocationFlowTimeline(loc)
      )
    )
  ),
      renderConsentPreviewModal(),
      renderLocationMapModal(),
      renderLocationMapViewModal()
    );
  };

  function buildLocationDetailViewProps(record, opts) {
    opts = opts || {};
    var studentMajorLabel = resolveStudentMajorDisplay(displayUser);
    var preferRecordGuardian = !!record.guardianManualEntry
      || (!showForm && !!(record.parentFirstName || record.guardianName));
    var guardianFirst = preferRecordGuardian
      ? normalizePersonNameValue(record.parentFirstName || '')
      : resolvedGuardian.firstName;
    var guardianLast = preferRecordGuardian
      ? normalizePersonNameValue(record.parentLastName || '')
      : resolvedGuardian.lastName;
    if (preferRecordGuardian && !guardianFirst && !guardianLast) {
      var splitName = splitFullName(record.guardianName || '');
      guardianFirst = splitName.firstName;
      guardianLast = splitName.lastName;
    }
    var guardianPhoneValue = preferRecordGuardian
      ? normalizePhoneInput(record.parentPhone || record.guardianPhone || '')
      : (resolvedGuardian.phone || parentPhoneFromSeed);
    var guardianRelationRaw = preferRecordGuardian
      ? (record.guardianRelation || record.parentRelation || '')
      : resolvedGuardian.relation;
    var guardianRelationLabel = guardianRelationRaw
      ? (guardianRelationRaw === 'father' ? 'پدر' : guardianRelationRaw === 'mother' ? 'مادر' : guardianRelationRaw)
      : null;
    var guardianManualEntryFlag = !!(record.guardianManualEntry || resolvedGuardian.manualEntry);
    return {
      record: Object.assign({}, record, { guardianManualEntry: guardianManualEntryFlag }),
      detailAudience: opts.detailAudience || 'student',
      student: {
        name: displayUser.name || user.name,
        natCode: displayUser.natCode || displayUser.nationalId,
        school: hostSchool || displayUser.school || user.school || '-',
        schoolLocalId: schoolLocalId || displayUser.schoolLocalId || displayUser.schoolCode || '',
        schoolLabel: resolveSchoolDisplayLabel(displayUser, schoolLocalId),
        grade: displayUser.grade,
        studyProvince: hostProvince || displayUser.province || user.province || '-',
        studyRegion: hostRegion || displayUser.region || user.region || '-',
        homeProvince: record.homeProvince || homeTerritory.province || hostProvince || '',
        homeRegion: record.homeRegion || homeTerritory.region || hostRegion || '',
        internshipTerritoryGuest: !!record.internshipTerritoryGuest || isInternshipTerritoryGuest(record),
        majorLabel: studentMajorLabel,
        courseHours: displayUser.courseHours || user.courseHours,
        studentConfirmed: !!form.studentConfirmed,
        isGuest: isGuestStudent,
        guestOriginSchool: guestOriginSchool,
        guestOriginProvince: guestOriginProvince,
        guestOriginRegion: guestOriginRegion
      },
      guardian: {
        firstName: guardianFirst,
        lastName: guardianLast,
        phone: guardianPhoneValue,
        relation: guardianRelationLabel,
        parentInfoConfirmed: !!(record.parentInfoConfirmed || form.parentInfoConfirmed),
        manualEntry: !!(record.guardianManualEntry || resolvedGuardian.manualEntry),
      },
      consentEntity: record,
      consentHandlers: consentFileHandlers,
      onMapView: function () { openMapView(record); },
      showConfirmBadges: opts.showConfirmBadges !== false,
      requestMeta: opts.requestMeta || null,
      intro: opts.intro || null
    };
  }

  const renderReviewSummaryCard = () => {
    var detailProps = buildLocationDetailViewProps(form, {
      showConfirmBadges: true,
      detailAudience: isManagerAssign ? 'staff' : 'student',
      intro: {
        title: 'بازبینی نهایی درخواست',
        text: isManagerInsideAssign
          ? 'اطلاعات هنرجو و ولی را بازبینی کنید؛ سپس با تأیید نهایی، محل کارورزی داخل هنرستان ثبت می‌شود. آپلود رضایت‌نامه لازم نیست.'
          : (resolvedGuardian.manualEntry
            ? (isManagerAssign
              ? 'اطلاعات زیر دسته‌بندی شده‌اند. توجه کنید اطلاعات ولی به‌صورت دستی ثبت شده است. قبل از تأیید، همه را بررسی کنید.'
              : 'اطلاعات زیر دسته‌بندی شده‌اند. توجه کنید اطلاعات ولی را خودتان ثبت کرده‌اید. قبل از ارسال، همه را بررسی کنید.')
            : 'اطلاعات زیر دسته‌بندی شده‌اند. قبل از ارسال، همه را بررسی کنید.'),
        icon: 'fact_check'
      }
    });
    if (isManagerInsideAssign && typeof buildLocationRegistrationDetailSections === 'function') {
      detailProps.sections = buildLocationRegistrationDetailSections(detailProps).filter(function (section) {
        return section.key === 'student' || section.key === 'guardian';
      });
    }
    return React.createElement(React.Fragment, null,
      renderGuardianManualEntryNotice(form),
      React.createElement(LocationRegistrationDetailView, detailProps)
    );
  };

  const renderStepContent = () => {
    const stepKey = steps[step] ? steps[step].key : 'confirm';

    if (stepKey === 'confirm') {
      const studentMajorLabel = resolveStudentMajorDisplay(displayUser);
      const schoolDisplayLabel = resolveSchoolDisplayLabel(displayUser, schoolLocalId);
      const provinceName = hostProvince || displayUser.province || user.province || '-';
      const regionName = hostRegion || displayUser.region || user.region || '-';
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'bg-blue-50 border border-blue-200 rounded-xl p-4' },
          React.createElement('p', { className: 'text-sm font-bold text-blue-800 mb-1' },
            isManagerAssign
              ? ('اطلاعات پایه هنرجو: ' + (displayUser.name || user.name || ''))
              : ('خوش آمدی ' + (displayUser.name || user.name || ''))
          ),
          React.createElement('p', { className: 'text-sm text-blue-700 leading-7' },
            isManagerInsideAssign
              ? 'اطلاعات پایه هنرجو را بررسی و تأیید کنید. اگر اطلاعات ولی در سامانه نباشد، در مرحله بعد وارد می‌کنید؛ سپس با تأیید نهایی محل داخل هنرستان ثبت می‌شود.'
              : isManagerAssign
                ? 'اطلاعات پایه و محل تحصیل هنرجو را بررسی کنید؛ سپس برای ادامه تأیید کنید.'
                : 'اطلاعات خود و محل تحصیل‌تان را بررسی کنید؛ سپس برای ادامهٔ ثبت محل کارورزی تأیید کنید.'
          )
        ),
        beFamily.loading && React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600 flex items-center gap-2' },
          React.createElement('span', { className: 'material-symbols-outlined text-base animate-spin' }, 'progress_activity'),
          'در حال بارگذاری اطلاعات هنرجو از پایگاه اشخاص…'
        ),
        studentProfile.loading && React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600 flex items-center gap-2' },
          React.createElement('span', { className: 'material-symbols-outlined text-base animate-spin' }, 'progress_activity'),
          'در حال بارگذاری پایه، رشته و ساعت دوره از سامانه…'
        ),
        studentProfile.error && studentEssentialsMissing(displayUser) && React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2' },
          React.createElement('span', null, studentProfile.error),
          React.createElement('button', {
            type: 'button',
            className: 'shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100',
            onClick: function () { reloadStudentProfile(); },
          }, 'تلاش مجدد')
        ),
        beFamily.error && !beFamily.student && React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900' }, beFamily.error),
        React.createElement(Card, { title: 'اطلاعات هنرجو', padding: false },
          React.createElement('p', { className: 'px-4 pt-4 text-xs text-slate-500 leading-6' },
            isManagerAssign
              ? 'این اطلاعات از پروفایل هنرجو و مدرسهٔ فعلی خوانده می‌شود و در این مرحله قابل ویرایش نیست.'
              : 'این اطلاعات از پروفایل شما و مدرسهٔ فعلی‌تان خوانده می‌شود و در این مرحله قابل ویرایش نیست.'
          ),
          React.createElement('div', { className: 'p-4 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm' },
            [
              { label: 'نام و نام خانوادگی', value: displayUser.name || '-' },
              { label: 'کد ملی', value: display(displayUser.natCode || displayUser.nationalId) },
              { label: 'هنرستان / کد هنرستان', value: schoolDisplayLabel },
              { label: 'پایه', value: displayUser.grade != null && displayUser.grade !== '' ? display(displayUser.grade) : '—' },
              { label: 'استان', value: provinceName },
              { label: 'منطقه', value: regionName },
              { label: 'رشته / کد رشته', value: studentMajorLabel },
              {
                label: 'ساعت دوره',
                value:
                  displayUser.courseHours != null && displayUser.courseHours !== ''
                    ? display(displayUser.courseHours) + ' ساعت'
                    : user.courseHours != null && user.courseHours !== ''
                      ? display(user.courseHours) + ' ساعت'
                      : '—',
              },
            ].map(item => React.createElement('div', { key: item.label, className: 'bg-slate-50 rounded-lg px-3 py-2 border border-slate-200' },
              React.createElement('div', { className: 'text-xs text-slate-500' }, item.label),
              React.createElement('div', { className: 'font-semibold text-slate-800 leading-relaxed' }, item.value)
            ))
          ),
          isGuestStudent && React.createElement('div', { className: 'mx-4 mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3' },
            React.createElement('div', { className: 'text-xs font-semibold text-amber-900 mb-2' }, 'محل تحصیل مبدا (مهمان)'),
            React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-amber-900' },
              React.createElement('div', null, React.createElement('span', { className: 'text-amber-800/80' }, 'هنرستان: '), guestOriginSchool || '-'),
              React.createElement('div', null, React.createElement('span', { className: 'text-amber-800/80' }, 'استان: '), guestOriginProvince || '-'),
              React.createElement('div', null, React.createElement('span', { className: 'text-amber-800/80' }, 'منطقه: '), guestOriginRegion || '-')
            )
          )
        ),
        React.createElement('label', {
          className: 'flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 ' + (canConfirmStudentProfile(displayUser) ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'),
        },
          React.createElement('input', {
            type: 'checkbox',
            checked: !!form.studentConfirmed,
            disabled: !canConfirmStudentProfile(displayUser),
            onChange: e => setForm(f => ({ ...f, studentConfirmed: !!e.target.checked })),
            className: 'mt-1'
          }),
          React.createElement('div', { className: 'text-sm text-slate-700' },
            specLbl('step_confirm', 'studentConfirmed', 'اطلاعات بالا را بررسی کردم و مسئولیت صحت آن را می‌پذیرم.')
          )
        ),
        errors.studentConfirmed && React.createElement('p', { className: 'text-xs text-red-600' }, errors.studentConfirmed)
      );
    }

    if (stepKey === 'center' || stepKey === 'organization') {
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('p', { className: 'text-sm text-slate-600 leading-7' }, 'ابتدا مشخصات مرکز یا محل کارورزی را وارد کنید؛ در مراحل بعد نشانی و مسئول محل را تکمیل می‌کنید.'),
        React.createElement(Select, {
          label: specLbl('step_organization', 'orgType', 'نوع مرکز / ارگان'),
          name: 'orgType',
          value: form.orgType,
          onChange: v => setForm(f => ({ ...f, orgType: v })),
          options: typeof LocationRegistrationFormSpecApi !== 'undefined'
            ? LocationRegistrationFormSpecApi.getOrgTypeOptions()
            : ORG_TYPES,
          required: true,
          error: errors.orgType
        }),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-4' },
          React.createElement(Input, {
            label: specLbl('step_organization', 'orgName', 'نام مرکز / محل کارورزی'),
            name: 'orgName',
            value: form.orgName,
            onChange: v => setForm(f => ({ ...f, orgName: sanitizePersianTextInput(v, LIMITS.orgName) })),
            placeholder: specPh('step_organization', 'orgName', 'مثال: شرکت آتیه‌پردازان نوین'),
            required: true,
            error: errors.orgName,
            maxLength: LIMITS.orgName
          }),
          React.createElement(Select, {
            label: specLbl('step_organization', 'activityField', 'زمینه کاری'),
            name: 'activityField',
            value: form.activityField,
            onChange: v => setForm(f => ({ ...f, activityField: v })),
            options: typeof LocationRegistrationFormSpecApi !== 'undefined'
              ? LocationRegistrationFormSpecApi.getActivityFieldOptions()
              : ACTIVITY_FIELDS,
            placeholder: specPh('step_organization', 'activityField', 'زمینه کاری را انتخاب کنید'),
            required: true,
            error: errors.activityField
          })
        ),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-4' },
          React.createElement(Input, {
            label: specLbl('step_organization', 'orgIdentifier', 'کد شناسایی مرکز (اختیاری)'),
            name: 'orgIdentifier',
            value: form.orgIdentifier,
            onChange: v => setForm(f => ({ ...f, orgIdentifier: sanitizeTextInput(v, LIMITS.orgIdentifier) })),
            placeholder: specPh('step_organization', 'orgIdentifier', 'اختیاری'),
            maxLength: LIMITS.orgIdentifier,
            error: errors.orgIdentifier,
            persianDigits: true
          }),
          React.createElement(Input, {
            label: specLbl('step_organization', 'orgPhone', 'شماره تماس مرکز'),
            name: 'orgPhone',
            type: 'tel',
            value: form.orgPhone,
            onChange: v => setForm(f => ({ ...f, orgPhone: normalizePhoneInput(v) })),
            placeholder: specPh('step_organization', 'orgPhone', '021...'),
            required: true,
            error: errors.orgPhone,
            maxLength: LIMITS.phone
          })
        )
      );
    }

    if (stepKey === 'address' || stepKey === 'location') {
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('p', { className: 'text-sm text-slate-600 leading-7' },
          'نشانی و موقعیت دقیق مرکز کارورزی را وارد کنید. استان و منطقهٔ گذراندن دوره به‌صورت پیش‌فرض همان محل هنرستان شماست؛ در صورت نیاز می‌توانید آن‌ها را تغییر دهید.'
        ),
        territoryLoadError && React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900' }, territoryLoadError),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-4' },
          React.createElement(SearchableSelect, {
            label: specLbl('step_address', 'province', 'استان گذراندن محل کارورزی'),
            name: 'provinceOrgPath',
            value: form.provinceOrgPath,
            onChange: handleProvinceTerritoryChange,
            options: provinceOptions,
            placeholder: 'استان را انتخاب کنید',
            required: true,
            loading: territoryLoading,
            error: errors.province
          }),
          React.createElement(SearchableSelect, {
            label: specLbl('step_address', 'region', 'منطقه گذراندن محل کارورزی'),
            name: 'regionOrgPath',
            value: form.regionOrgPath,
            onChange: handleRegionTerritoryChange,
            options: regionOptions,
            placeholder: form.provinceOrgPath ? 'منطقه را انتخاب کنید' : 'ابتدا استان را انتخاب کنید',
            required: true,
            disabled: !form.provinceOrgPath,
            error: errors.region
          })
        ),
        (isProvinceTerritoryGuest() || isRegionTerritoryGuest()) && React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 flex items-start gap-2' },
          React.createElement('span', { className: 'material-symbols-outlined text-base text-amber-700' }, 'info'),
          React.createElement('span', null,
            'با تغییر استان یا منطقه نسبت به محل هنرستان، در نمایش نهایی برچسب ',
            React.createElement('span', { className: 'inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 font-semibold mx-1' }, 'مهمان'),
            ' نمایش داده می‌شود.'
          )
        ),
        React.createElement(Textarea, {
          label: specLbl('step_address', 'orgAddress', 'آدرس کامل مرکز کارورزی') + '*',
          name: 'orgAddress',
          value: form.orgAddress,
          onChange: v => setForm(f => ({ ...f, orgAddress: sanitizePersianTextInput(v, LIMITS.orgAddress) })),
          placeholder: specPh('step_address', 'orgAddress', 'آدرس کامل مرکز را وارد کنید'),
          required: true,
          error: errors.orgAddress,
          maxLength: LIMITS.orgAddress,
          rows: 3
        }),
        React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3' },
          React.createElement('div', { className: 'text-sm font-semibold text-slate-700' }, 'موقعیت مکانی (اختیاری)'),
          React.createElement('p', { className: 'text-xs text-slate-500 leading-6' }, 'می‌توانید موقعیت را از نقشه انتخاب کنید، لینک نقشه را وارد کنید، یا موقعیت فعلی را دریافت کنید.'),
          React.createElement(Input, {
            label: specLbl('step_address', 'mapLink', 'لینک موقعیت (Google Maps و …)'),
            name: 'mapLink',
            value: form.mapLink,
            onChange: handleMapLinkInput,
            placeholder: specPh('step_address', 'mapLink', 'https://maps.google.com/...'),
            maxLength: LIMITS.mapLink,
            error: errors.mapLink
          }),
          React.createElement('div', { className: 'flex flex-wrap items-center gap-2' },
            React.createElement(Btn, {
              size: 'sm',
              variant: 'secondary',
              icon: 'my_location',
              onClick: handleLocateCurrent,
              disabled: isLocating
            }, isLocating ? 'در حال دریافت...' : 'دریافت موقعیت فعلی'),
            React.createElement(Btn, {
              size: 'sm',
              variant: 'outline',
              icon: 'map',
              onClick: openMapPicker
            }, 'انتخاب موقعیت روی نقشه')
          ),
          hasRegisteredMapPosition(form) && (function () {
            var coords = resolveMapCoordinates(form.mapLink, form.mapLat, form.mapLng);
            return React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 flex flex-wrap items-center justify-between gap-2' },
              React.createElement('div', { className: 'flex items-center gap-2 text-sm text-slate-700 font-medium' },
                React.createElement('span', { className: 'material-symbols-outlined text-base text-blue-600' }, 'location_on'),
                'موقعیت ثبت شده است'
              ),
              coords ? React.createElement('div', { className: 'text-xs text-slate-600 flex flex-wrap gap-3' },
                React.createElement('span', null, 'عرض: ', React.createElement('strong', null, fa(formatCoordinateDisplay(coords.lat)))),
                React.createElement('span', null, 'طول: ', React.createElement('strong', null, fa(formatCoordinateDisplay(coords.lng))))
              ) : React.createElement('span', { className: 'text-xs text-slate-500' }, 'لینک موقعیت ثبت شده')
            );
          })()
        )
      );
    }

    if (stepKey === 'supervisor') {
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('p', { className: 'text-sm text-slate-600 leading-7' },
          'اطلاعات فرد مسئول در محل کارورزی (سرپرست یا سرپرست کارگاه) را وارد کنید.'
        ),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-4' },
          React.createElement(Input, {
            label: specLbl('step_supervisor', 'supervisorFirstName', 'نام'),
            name: 'supervisorFirstName',
            value: form.supervisorFirstName,
            onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorFirstName: sanitizePersonNameInput(v, LIMITS.fullNamePart) }); }); },
            required: true,
            error: errors.supervisorFirstName,
            maxLength: LIMITS.fullNamePart
          }),
          React.createElement(Input, {
            label: specLbl('step_supervisor', 'supervisorLastName', 'نام خانوادگی'),
            name: 'supervisorLastName',
            value: form.supervisorLastName,
            onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorLastName: sanitizePersonNameInput(v, LIMITS.fullNamePart) }); }); },
            required: true,
            error: errors.supervisorLastName,
            maxLength: LIMITS.fullNamePart
          }),
          React.createElement(Input, {
            label: specLbl('step_supervisor', 'supervisorRole', 'سمت / عنوان شغلی'),
            name: 'supervisorRole',
            value: form.supervisorRole,
            onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorRole: sanitizeTextInput(v, 60) }); }); },
            placeholder: specPh('step_supervisor', 'supervisorRole', 'مثلا سرپرست کارگاه یا کارشناس فنی'),
            required: true,
            error: errors.supervisorRole,
            maxLength: 60
          }),
          React.createElement(Input, {
            label: specLbl('step_supervisor', 'supervisorNationalId', 'کد ملی سرپرست (اختیاری)'),
            name: 'supervisorNationalId',
            value: form.supervisorNationalId,
            onChange: function (v) {
              setForm(function (f) {
                return Object.assign({}, f, { supervisorNationalId: String(v || '').replace(/\D/g, '').slice(0, 10) });
              });
            },
            placeholder: specPh('step_supervisor', 'supervisorNationalId', '۱۰ رقم'),
            required: false,
            error: errors.supervisorNationalId,
            maxLength: 10,
            persianDigits: true
          }),
          React.createElement(Input, {
            label: specLbl('step_supervisor', 'supervisorPhone', 'شماره تماس'),
            name: 'supervisorPhone',
            type: 'tel',
            value: form.supervisorPhone,
            onChange: function (v) { setForm(function (f) { return Object.assign({}, f, { supervisorPhone: normalizePhoneInput(v) }); }); },
            placeholder: specPh('step_supervisor', 'supervisorPhone', '09... یا 021...'),
            required: true,
            error: errors.supervisorPhone,
            maxLength: LIMITS.phone
          })
        )
      );
    }

    if (stepKey === 'people') {
      var guardianFieldsEditable = resolvedGuardian.manualRequired;
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 p-3' },
          React.createElement('div', { className: 'flex flex-wrap items-center justify-between gap-2 mb-3' },
            React.createElement('h4', { className: 'text-sm font-semibold text-slate-800' }, 'اطلاعات ولی'),
            guardianFieldsEditable && React.createElement('span', {
              className: 'inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900'
            },
              React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'edit_note'),
              'ثبت دستی توسط هنرجو'
            )
          ),
          guardianFieldsEditable
            ? React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 mb-3 leading-6' },
                guardianManualEntryHint()
              )
            : React.createElement('p', { className: 'text-xs text-slate-500 mb-3 leading-6' }, 'این اطلاعات از پایگاه اشخاص بر اساس کد ملی هنرجو خوانده می‌شود و در این فرم قابل ویرایش نیست.'),
          beFamily.loading && React.createElement('div', { className: 'text-sm text-slate-600 mb-3 flex items-center gap-2' },
            React.createElement('span', { className: 'material-symbols-outlined text-base animate-spin' }, 'progress_activity'),
            'در حال بارگذاری اطلاعات ولی از پایگاه اشخاص…'
          ),
          beFamily.error && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 mb-3 flex flex-wrap items-center justify-between gap-2' },
            React.createElement('span', null, beFamily.error),
            React.createElement('button', {
              type: 'button',
              className: 'shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100',
              onClick: function () {
                clearStudentFamilyCache();
                reloadBeFamily();
              },
            }, 'تلاش مجدد')
          ),
          !guardianFieldsEditable && !beFamily.error && beFamily.loaded && !guardianHasCompleteBaseEntityData() && !beFamily.guardian && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 mb-3' },
            'اطلاعات ولی در پایگاه اشخاص یافت نشد. لطفاً فیلدهای زیر را تکمیل کنید.'
          ),
          React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-3' },
            React.createElement(Input, {
              label: specLbl('step_people', 'parentFirstName', 'نام ولی'),
              name: 'parentFirstName',
              value: guardianFieldsEditable ? form.parentFirstName : resolvedGuardian.firstName,
              disabled: !guardianFieldsEditable,
              onChange: guardianFieldsEditable
                ? function (v) { setForm(function (f) { return Object.assign({}, f, { parentFirstName: sanitizePersonNameInput(v, LIMITS.fullNamePart) }); }); }
                : undefined,
              required: guardianFieldsEditable,
              error: errors.parentFirstName || errors.parentName,
              maxLength: LIMITS.fullNamePart
            }),
            React.createElement(Input, {
              label: specLbl('step_people', 'parentLastName', 'نام خانوادگی ولی'),
              name: 'parentLastName',
              value: guardianFieldsEditable ? form.parentLastName : resolvedGuardian.lastName,
              disabled: !guardianFieldsEditable,
              onChange: guardianFieldsEditable
                ? function (v) { setForm(function (f) { return Object.assign({}, f, { parentLastName: sanitizePersonNameInput(v, LIMITS.fullNamePart) }); }); }
                : undefined,
              required: guardianFieldsEditable,
              error: errors.parentLastName || errors.parentName,
              maxLength: LIMITS.fullNamePart
            }),
            React.createElement(Input, {
              label: specLbl('step_people', 'parentPhone', 'شماره تماس ولی'),
              name: 'parentPhone',
              type: 'tel',
              value: guardianFieldsEditable ? form.parentPhone : resolvedGuardian.phone,
              disabled: !guardianFieldsEditable,
              onChange: guardianFieldsEditable
                ? function (v) { setForm(function (f) { return Object.assign({}, f, { parentPhone: normalizePhoneInput(v) }); }); }
                : undefined,
              placeholder: guardianFieldsEditable ? '09xxxxxxxxx' : undefined,
              required: guardianFieldsEditable,
              error: errors.parentPhone,
              maxLength: LIMITS.phone
            }),
            guardianFieldsEditable
              ? React.createElement(Select, {
                  label: specLbl('step_people', 'parentRelation', 'نسبت ولی'),
                  name: 'parentRelation',
                  value: normalizeParentRelationValue(form.parentRelation),
                  placeholder: 'انتخاب کنید',
                  onChange: function (v) {
                    setForm(function (f) {
                      return Object.assign({}, f, { parentRelation: normalizeParentRelationValue(v) });
                    });
                  },
                  options: GUARDIAN_RELATION_OPTIONS,
                  required: true,
                  error: errors.parentRelation
                })
              : React.createElement(Input, {
                  label: specLbl('step_people', 'parentRelation', 'نسبت ولی'),
                  name: 'parentRelationReadonly',
                  value: resolvedGuardian.relation === 'father'
                    ? 'پدر'
                    : (resolvedGuardian.relation === 'mother' ? 'مادر' : '—'),
                  disabled: true
                })
          ),
          React.createElement('label', { className: 'flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 mt-3 cursor-pointer' },
            React.createElement('input', {
              type: 'checkbox',
              checked: !!form.parentInfoConfirmed,
              onChange: function (e) { setForm(f => ({ ...f, parentInfoConfirmed: !!e.target.checked })); },
              className: 'mt-1'
            }),
            React.createElement('div', { className: 'text-sm text-slate-700' },
              specLbl(
                'step_people',
                'parentInfoConfirmed',
                guardianFieldsEditable
                  ? 'اطلاعات ولی را وارد کردم و صحت آن را تأیید می‌کنم.'
                  : 'اطلاعات ولی را مشاهده کردم و آن را تایید می‌کنم.'
              )
            )
          ),
          errors.parentInfoConfirmed && React.createElement('p', { className: 'text-xs text-red-600' }, errors.parentInfoConfirmed)
        )
      );
    }

    if (stepKey === 'consent') {
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2' },
          React.createElement('h4', { className: 'text-sm font-semibold text-amber-900' }, 'فرم مرجع ستاد'),
          React.createElement('p', { className: 'text-xs text-amber-800 leading-6' }, 'ابتدا فرم مرجع رضایت‌نامه ستاد را مشاهده و دانلود کنید، سپس فایل تکمیل‌شده را بارگذاری کنید.'),
          consentTemplateIsAvailable(hqConsentPdf)
            ? React.createElement('div', { className: 'flex items-center gap-2 flex-wrap' },
                React.createElement(Btn, { size: 'sm', variant: 'secondary', icon: 'visibility', onClick: openHqConsentFile }, 'مشاهده فرم ستاد'),
                React.createElement(Btn, { size: 'sm', variant: 'outline', icon: 'download', onClick: downloadHqConsentFile }, 'دانلود فرم ستاد')
              )
            : React.createElement('div', { className: 'text-xs text-amber-800' }, 'فعلا فرم مرجع توسط ستاد بارگذاری نشده است.')
        ),
        React.createElement('div', { className: 'rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2' },
          React.createElement('h4', { className: 'text-sm font-semibold text-blue-800' }, specLbl('step_consent', 'consentLetterFile', 'بارگذاری فرم رضایت‌نامه')),
          React.createElement('p', { className: 'text-xs text-blue-700 leading-6' }, 'فایل رضایت‌نامه ولی را با فرمت PDF، JPG یا PNG بارگذاری کنید.'),
          React.createElement('label', { className: 'cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-white border border-blue-300 rounded-lg text-sm text-blue-700 hover:bg-blue-50' + (consentUploading ? ' opacity-60 pointer-events-none' : '') },
            React.createElement('span', { className: 'material-symbols-outlined text-sm' }, consentUploading ? 'progress_activity' : 'upload_file'),
            consentUploading ? 'در حال بارگذاری…' : (form.consentFileUrl ? 'تغییر فایل' : 'انتخاب فایل'),
            React.createElement('input', { type: 'file', accept: '.pdf,.jpg,.jpeg,.png', className: 'hidden', disabled: consentUploading, onChange: handleFileChange })
          ),
          consentFileIsPresent(form) && React.createElement('div', { className: 'text-xs text-green-700 space-y-2' },
            React.createElement('div', { className: 'inline-flex items-center gap-1' },
              React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'check_circle'),
              'فایل بارگذاری شد'
            ),
            renderConsentFileActions(form, consentFileHandlers),
            form.consentFileSize ? React.createElement('div', { className: 'text-slate-500' }, 'حجم: ' + display(form.consentFileSize)) : null
          ),
          errors.consentLetterName && React.createElement('p', { className: 'text-xs text-red-600' }, errors.consentLetterName)
        )
      );
    }

    if (stepKey === 'review') {
      return React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { className: 'rounded-xl border border-blue-200 bg-blue-50 p-4' },
          React.createElement('p', { className: 'text-sm text-blue-800 leading-7' },
            isManagerInsideAssign
              ? 'محل کارورزی داخل هنرستان خواهد بود. اطلاعات هنرجو، ولی و رضایت‌نامه را بازبینی کنید؛ پس از تأیید نهایی، محل هنرستان به‌صورت تأییدشده ثبت می‌شود.'
              : (isManagerAssign
                ? 'پس از بازبینی، با تأیید نهایی محل خارج هنرستان برای هنرجو ثبت و تأیید می‌شود.'
                : 'همه اطلاعات ثبت‌شده — از مشخصات هنرجو و ولی تا مرکز کارورزی و رضایت‌نامه — در بخش‌های زیر آمده است. پس از بررسی، «ثبت و ارسال برای بررسی مدیر» را بزنید.')
          )
        ),
        isManagerInsideAssign
          ? React.createElement('div', { className: 'rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-950 space-y-1' },
              React.createElement('div', { className: 'font-bold' }, 'محل کارورزی (داخل هنرستان)'),
              React.createElement('div', null, 'هنرستان: ' + sanitizeDisplayField(displayUser.school || user.school || hostSchool)),
              React.createElement('div', null, 'استان / منطقه: ' +
                sanitizeDisplayField(displayUser.province || user.province || hostProvince) +
                ' / ' +
                sanitizeDisplayField(displayUser.region || user.region || hostRegion)),
              React.createElement('div', { className: 'text-xs text-indigo-800/80 mt-1' },
                'نشانی و مشخصات مرکز با اطلاعات رسمی هنرستان در سرور تکمیل می‌شود.')
            )
          : null,
        renderReviewSummaryCard()
      );
    }

    return null;
  };

  if (!isManagerAssign && displayLoc && !showForm) return renderSummaryView();
  if (!isManagerAssign && !displayLoc && !showForm) return renderEmptyState();

  return React.createElement(React.Fragment, null,
    React.createElement('div', { className: 'space-y-6 fade-in w-full min-h-[calc(100vh-10.5rem)] flex flex-col' },
    React.createElement('div', null,
      React.createElement('h1', { className: 'text-2xl font-bold text-slate-900' },
        isManagerInsideAssign
          ? 'تعیین محل کارورزی داخل هنرستان برای هنرجو'
          : (isManagerAssign ? 'تعیین محل کارورزی خارج هنرستان برای هنرجو' : 'ثبت محل کارورزی و کارآموزی')),
      React.createElement('p', { className: 'text-slate-500 text-sm mt-1' },
        isManagerAssign
          ? ('هنرجو: ' + (displayUser.name || user.name || '') +
            (isManagerInsideAssign
              ? ' — تأیید اطلاعات پایه، ولی، رضایت‌نامه و بازبینی نهایی'
              : ' — تکمیل فرم با همان قوانین ثبت محل'))
          : 'فرم مرحله‌به‌مرحله را تکمیل کنید. امکان ذخیره پیش‌نویس در همه مراحل فعال است.')
    ),

    React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white px-2.5 py-3 md:px-4 overflow-x-auto' },
      React.createElement('div', {
        className: 'flex items-center gap-1.5 md:gap-2 md:min-w-0 ' +
          (isManagerInsideAssign ? 'min-w-[560px]' : 'min-w-[980px]')
      },
        steps.map(function (s, idx) {
          const isActive = idx === step;
          const isDone = idx < step;
          return React.createElement(React.Fragment, { key: s.key },
            React.createElement('div', { className: 'flex flex-col items-center text-center w-[100px] md:w-[112px]' },
              React.createElement('div', {
                className: `w-10 h-10 rounded-full border-2 flex items-center justify-center text-sm font-bold transition-all duration-300 ${isActive ? 'bg-blue-600 border-blue-600 text-white scale-110 shadow-[0_0_0_4px_rgba(59,130,246,0.18)]' : isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-300 text-slate-500'}`
              },
                isDone
                  ? React.createElement('span', { className: 'material-symbols-outlined text-[1rem] leading-none' }, 'done')
                  : fa(idx + 1)
              ),
              React.createElement('div', {
                className: `mt-1 text-[11px] md:text-xs leading-5 font-semibold transition-colors duration-300 ${isActive ? 'text-blue-700' : isDone ? 'text-emerald-700' : 'text-slate-500'}`
              }, s.title)
            ),
            idx < lastStep && React.createElement('div', {
              className: `h-0.5 flex-1 min-w-[24px] rounded-full transition-colors duration-300 ${idx < step ? 'bg-emerald-400' : idx === step ? 'bg-blue-300' : 'bg-slate-200'}`
            })
          );
        })
      )
    ),

    React.createElement(Card, { title: steps[step].title, className: 'flex-1' },
      React.createElement('div', { className: 'space-y-4' },
        React.createElement('div', { key: steps[step].key, className: 'fade-in' }, renderStepContent()),
        React.createElement('div', { className: 'pt-4 mt-2 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2' },
          React.createElement('div', { className: 'flex flex-wrap items-center gap-2' },
            !isManagerAssign
              ? React.createElement(Btn, { variant: 'outline', icon: 'save', onClick: saveDraft }, 'ذخیره پیش‌نویس')
              : null,
            step > 0 && React.createElement(Btn, { variant: 'secondary', icon: 'arrow_forward', onClick: goPrev }, 'قبلی'),
            step < lastStep && React.createElement(Btn, {
              icon: 'arrow_back',
              onClick: goNext,
              disabled: steps[step].key === 'people' && beFamily.loading,
            }, 'بعدی')
          ),
          React.createElement('div', { className: 'flex flex-wrap items-center gap-2' },
            React.createElement(Btn, { variant: 'ghost', onClick: handleCancel }, isManagerAssign ? 'انصراف' : 'بستن'),
            step === lastStep && React.createElement(Btn, {
              variant: 'success',
              icon: isManagerAssign ? 'check' : 'send',
              onClick: submitFinal,
            }, isManagerAssign
              ? (isManagerInsideAssign ? 'تأیید نهایی محل داخل هنرستان' : 'ثبت و تأیید محل برای هنرجو')
              : 'ثبت و ارسال برای بررسی مدیر')
          )
        )
      )
    )
  ),
    renderConsentPreviewModal(),
    renderLocationMapModal(),
    renderLocationMapViewModal()
  );
}



// ===================== STUDENT INTERNSHIP LOCATION (WRAPPER) =====================

function InternshipLocationPage({ user }) {
  return <ManualLocationWizard user={user} />;
}
