// ===================== STUDENTS DIRECTORY PAGE (MANAGER) =====================

var MANAGER_ASSIGN_LOCATION_ENABLED = true;

/** تشخیص داخل/خارج هنرستان از فیلدهای ثبت محل */
function studentsDirLocationScope(location) {
  if (!location) return '';
  var mode = String(location.placementMode || location.decisionMode || '').trim();
  var scope = String(
    location.workplaceLocationScope || location.locationScope || '',
  ).trim();
  if (mode === 'inside_school_classify' || scope === 'inside_school') return 'inside';
  if (mode === 'standard' || scope === 'outside_school') return 'outside';
  return '';
}

/**
 * نمایش یکپارچهٔ «عنوان رشته / کد رشته» برای لیست هنرجویان
 */
function studentsDirResolveMajorParts(student) {
  var rawMajor = String((student && student.major) || '').trim();
  var code = String(
    (student && (student.majorCode || student.sidaMajorId)) ||
      (/^\d+$/.test(rawMajor) ? rawMajor : '') ||
      '',
  ).trim();
  var title = String(
    (student && (student.majorTitle || student.majorLabel)) ||
      (!/^\d+$/.test(rawMajor) ? rawMajor : '') ||
      '',
  ).trim();
  if ((!title || title === code) && code && typeof getSidaMajorLabel === 'function') {
    var fromCatalog = getSidaMajorLabel(code);
    if (fromCatalog && fromCatalog !== ('رشته ' + code)) title = fromCatalog;
  }
  return { code: code, title: title };
}

function studentsDirMajorDisplay(student) {
  var parts = studentsDirResolveMajorParts(student);
  var faDigits =
    typeof Formatters !== 'undefined' && Formatters.toPersianDigits
      ? function (v) {
          return Formatters.toPersianDigits(v);
        }
      : function (v) {
          return String(v || '');
        };
  if (parts.title && parts.code && parts.title !== parts.code) {
    return parts.title + ' / ' + faDigits(parts.code);
  }
  if (parts.title) return parts.title;
  if (parts.code) return faDigits(parts.code);
  return '—';
}

/** کلید پایدار فیلتر رشته (ترجیح کد سیدا، وگرنه عنوان) */
function studentsDirMajorFilterKey(student) {
  var parts = studentsDirResolveMajorParts(student);
  if (parts.code) return 'code:' + parts.code;
  if (parts.title) return 'title:' + parts.title;
  return '';
}

/**
 * برچسب و رنگ وضعیت محل برای لیست هنرجویان
 * @returns {{ key: string, label: string, variant: string }}
 */
function studentsDirLocationBadge(location) {
  if (!location) {
    return { key: 'none', label: 'ثبت نشده', variant: 'default' };
  }
  var status = String(location.status || '').trim().toLowerCase();
  var scope = studentsDirLocationScope(location);

  if (status === 'approved' || status === 'finalized') {
    if (scope === 'inside') {
      return {
        key: 'approved_inside',
        label: 'تأیید شده - داخل هنرستان',
        variant: 'teal',
      };
    }
    if (scope === 'outside') {
      return {
        key: 'approved_outside',
        label: 'تأیید شده - خارج هنرستان',
        variant: 'success',
      };
    }
    return { key: 'approved', label: 'تأیید شده', variant: 'success' };
  }
  if (status === 'returned') {
    return {
      key: 'returned',
      label: 'برگشت داده شده جهت اصلاح',
      variant: 'warning',
    };
  }
  if (status === 'rejected') {
    return { key: 'rejected', label: 'رد شده', variant: 'danger' };
  }
  if (status === 'submitted' || status === 'pending' || status === 'in_progress') {
    return {
      key: 'submitted',
      label: 'در انتظار تأیید',
      variant: 'info',
    };
  }
  if (status === 'draft') {
    return { key: 'draft', label: 'پیش‌نویس', variant: 'purple' };
  }
  return {
    key: status || 'unknown',
    label: (typeof STATUS_LABELS !== 'undefined' && STATUS_LABELS[status]) || status || 'نامشخص',
    variant: 'default',
  };
}

/** محل ارسال‌شده / تأییدشده — دیگر برای ثبت تکی یا گروهی داخل واجد نیست. */
function studentsDirHasBlockingLocation(row) {
  var k = String((row && row.locationStatusKey) || '').toLowerCase();
  var badge = String((row && row.locationBadgeKey) || '').toLowerCase();
  if (
    k === 'submitted' ||
    k === 'pending' ||
    k === 'in_progress' ||
    k === 'approved' ||
    k === 'finalized' ||
    k === 'approved_inside' ||
    k === 'approved_outside'
  ) {
    return true;
  }
  return (
    badge === 'submitted' ||
    badge === 'approved' ||
    badge === 'approved_inside' ||
    badge === 'approved_outside'
  );
}

function studentsDirNeedsLocationAssign(row) {
  return !studentsDirHasBlockingLocation(row);
}

function StudentsDirectoryPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var data = useStore(function (s) {
    return {
      users: s.users || [],
      classes: s.classes || [],
      reports: s.reports || [],
      scores: s.scores || [],
      locations: s.locations || [],
      certificates: s.certificates || [],
      approvalRequests: s.approvalRequests || []
    };
  });
  var users = data.users;
  var classes = data.classes;
  var reports = data.reports;
  var scores = data.scores;
  var locations = data.locations;
  var certificates = data.certificates;
  var approvalRequests = data.approvalRequests;

  var managerSchool = String((currentUser && currentUser.school) || '').trim();
  var managerProvince = String((currentUser && currentUser.province) || '').trim();
  var managerRegion = String((currentUser && currentUser.region) || '').trim();

  var _moduleAccessTick = React.useState(0);
  var moduleAccessTick = _moduleAccessTick[0];
  var setModuleAccessTick = _moduleAccessTick[1];
  React.useEffect(function () {
    function bumpModuleAccess() {
      setModuleAccessTick(function (n) { return n + 1; });
    }
    window.addEventListener('internship:module-access-ready', bumpModuleAccess);
    window.addEventListener('internship:legacy-session-ready', bumpModuleAccess);
    var api =
      typeof getModuleAccessApi === 'function'
        ? getModuleAccessApi()
        : (typeof window !== 'undefined' ? window.__INTERNSHIP_MODULE_ACCESS_API__ : null);
    if (api && api.ready) bumpModuleAccess();
    return function () {
      window.removeEventListener('internship:module-access-ready', bumpModuleAccess);
      window.removeEventListener('internship:legacy-session-ready', bumpModuleAccess);
    };
  }, []);
  void moduleAccessTick;

  var dirWriteAccess =
    typeof resolveLegacyRouteWriteAccess === 'function'
      ? resolveLegacyRouteWriteAccess('students-directory', currentUser)
      : { canWrite: true, loading: false, message: '' };
  var locWriteAccess =
    typeof resolveLegacyRouteWriteAccess === 'function'
      ? resolveLegacyRouteWriteAccess('location-review', currentUser)
      : { canWrite: true, loading: false, message: '' };
  var canWriteLocation = !!(dirWriteAccess.canWrite || locWriteAccess.canWrite);
  var canWriteDirectory = !!dirWriteAccess.canWrite;
  var locationWriteLoading =
    !canWriteLocation && !!(dirWriteAccess.loading || locWriteAccess.loading);
  var locationWriteDisabledTitle = canWriteLocation
    ? ''
    : (locationWriteLoading
      ? (dirWriteAccess.message || locWriteAccess.message || 'تنظیمات دسترسی هنوز بارگذاری نشده است.')
      : (dirWriteAccess.message || locWriteAccess.message || 'دسترسی نوشتن فعال نیست'));

  var _useState = React.useState('all');
  var gradeFilter = _useState[0];
  var setGradeFilter = _useState[1];

  var _useState2 = React.useState('all');
  var majorFilter = _useState2[0];
  var setMajorFilter = _useState2[1];

  var _useState3 = React.useState('all');
  var classFilter = _useState3[0];
  var setClassFilter = _useState3[1];

  var _useState4 = React.useState('');
  var search = _useState4[0];
  var setSearch = _useState4[1];

  var _useState5 = React.useState('all');
  var locationFilter = _useState5[0];
  var setLocationFilter = _useState5[1];

  var _useState6 = React.useState(null);
  var selectedStudentId = _useState6[0];
  var setSelectedStudentId = _useState6[1];

  var _useState7 = React.useState(false);
  var guestModalOpen = _useState7[0];
  var setGuestModalOpen = _useState7[1];

  var _useState8 = React.useState('');
  var guestNationalId = _useState8[0];
  var setGuestNationalId = _useState8[1];

  var _useState8b = React.useState(null);
  var guestLookupResult = _useState8b[0];
  var setGuestLookupResult = _useState8b[1];

  var _useStateGuestError = React.useState('');
  var guestFormError = _useStateGuestError[0];
  var setGuestFormError = _useStateGuestError[1];

  var _useStateGuestBusy = React.useState(false);
  var guestInquiryBusy = _useStateGuestBusy[0];
  var setGuestInquiryBusy = _useStateGuestBusy[1];

  var _useStateGuestAck = React.useState(false);
  var guestResponsibilityAck = _useStateGuestAck[0];
  var setGuestResponsibilityAck = _useStateGuestAck[1];

  var _useStateGuestPolicy = React.useState(false);
  var guestStudentAddEnabled = _useStateGuestPolicy[0];
  var setGuestStudentAddEnabled = _useStateGuestPolicy[1];

  var _useStateGuestRemovalPolicy = React.useState(false);
  var guestStudentRemovalEnabled = _useStateGuestRemovalPolicy[0];
  var setGuestStudentRemovalEnabled = _useStateGuestRemovalPolicy[1];

  var _useStateGuestRemoveRow = React.useState(null);
  var guestRemoveRow = _useStateGuestRemoveRow[0];
  var setGuestRemoveRow = _useStateGuestRemoveRow[1];

  var _useStateGuestRemoveReason = React.useState('');
  var guestRemoveReason = _useStateGuestRemoveReason[0];
  var setGuestRemoveReason = _useStateGuestRemoveReason[1];

  var _useStateGuestRemoveError = React.useState('');
  var guestRemoveError = _useStateGuestRemoveError[0];
  var setGuestRemoveError = _useStateGuestRemoveError[1];

  var _useStateGuestRemoveBusy = React.useState(false);
  var guestRemoveBusy = _useStateGuestRemoveBusy[0];
  var setGuestRemoveBusy = _useStateGuestRemoveBusy[1];

  var _useStateGuestRemoveImpact = React.useState(null);
  var guestRemoveImpact = _useStateGuestRemoveImpact[0];
  var setGuestRemoveImpact = _useStateGuestRemoveImpact[1];

  var _useStateGuestRemoveAck = React.useState(false);
  var guestRemoveAck = _useStateGuestRemoveAck[0];
  var setGuestRemoveAck = _useStateGuestRemoveAck[1];

  var GUEST_RESPONSIBILITY_ACK_TEXT =
    'تأیید می‌کنم فرایند قانونی پذیرش هنرجوی مهمان در سامانه سیدا و فرایند اداری مربوطه در اداره منطقه انجام شده و مستندات ارائه‌شده مورد تأیید است. مسئولیت صحت و اعتبار اطلاعات و مستندات بر عهده اینجانب است.';

  React.useEffect(function () {
    if (typeof GuestStudentApi === 'undefined' || !GuestStudentApi.fetchPolicy) {
      setGuestStudentAddEnabled(false);
      return;
    }
    var cancelled = false;
    GuestStudentApi.fetchPolicy()
      .then(function (policy) {
        if (cancelled) return;
        setGuestStudentAddEnabled(!!(policy && policy.enabled));
        setGuestStudentRemovalEnabled(!!(policy && policy.removalEnabled));
      })
      .catch(function () {
        if (cancelled) return;
        setGuestStudentAddEnabled(false);
        setGuestStudentRemovalEnabled(false);
      });
    return function () { cancelled = true; };
  }, []);

  var _useState9 = React.useState(false);
  var filtersOpen = _useState9[0];
  var setFiltersOpen = _useState9[1];
  var filtersMenuRef = React.useRef(null);

  var _useStateListPage = React.useState(1);
  var listPage = _useStateListPage[0];
  var setListPage = _useStateListPage[1];

  var _useStateListPageSize = React.useState(10);
  var listPageSize = _useStateListPageSize[0];
  var setListPageSize = _useStateListPageSize[1];

  React.useEffect(function () {
    if (!filtersOpen) return undefined;
    function onDocPointerDown(e) {
      var root = filtersMenuRef.current;
      if (!root || !e.target) return;
      if (root.contains(e.target)) return;
      setFiltersOpen(false);
    }
    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('touchstart', onDocPointerDown);
    return function () {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('touchstart', onDocPointerDown);
    };
  }, [filtersOpen]);

  var _useState10 = React.useState(false);
  var locationModalOpen = _useState10[0];
  var setLocationModalOpen = _useState10[1];

  var _useState11 = React.useState(null);
  var locationTargetId = _useState11[0];
  var setLocationTargetId = _useState11[1];

  var _useStateAssignPhase = React.useState('scope');
  var assignPhase = _useStateAssignPhase[0];
  var setAssignPhase = _useStateAssignPhase[1];

  var _useStateRevise = React.useState(false);
  var locationReviseMode = _useStateRevise[0];
  var setLocationReviseMode = _useStateRevise[1];

  var _useStateReviseReason = React.useState('');
  var locationReviseReason = _useStateReviseReason[0];
  var setLocationReviseReason = _useStateReviseReason[1];

  var _useStateReviseReg = React.useState('');
  var locationReviseRegistrationId = _useStateReviseReg[0];
  var setLocationReviseRegistrationId = _useStateReviseReg[1];

  var _useStateReviseModal = React.useState({
    open: false,
    studentId: null,
    registrationId: '',
    reason: '',
    guidance: '',
    requireReason: true,
    submitting: false,
  });
  var reviseReasonModal = _useStateReviseModal[0];
  var setReviseReasonModal = _useStateReviseModal[1];

  var _useStateLocPolicy = React.useState(null);
  var locationRevisePolicyEnabled = _useStateLocPolicy[0];
  var setLocationRevisePolicyEnabled = _useStateLocPolicy[1];

  var _useStateInsidePermit = React.useState({ loading: false, data: null, error: '' });
  var insidePermitState = _useStateInsidePermit[0];
  var setInsidePermitState = _useStateInsidePermit[1];

  var _insideBulkIds = React.useState([]);
  var insideBulkIds = _insideBulkIds[0];
  var setInsideBulkIds = _insideBulkIds[1];
  var _insideBulkSelectionMode = React.useState(false);
  var insideBulkSelectionMode = _insideBulkSelectionMode[0];
  var setInsideBulkSelectionMode = _insideBulkSelectionMode[1];

  var students = React.useMemo(function () {
    var managerPath = String((currentUser && currentUser.path) || '').trim();
    return users.filter(function (u) {
      if (u.role !== ROLES.STUDENT) return false;
      var ownSchool = String(u.school || '').trim() === managerSchool;
      var samePath = managerPath && String(u.path || u.orgPath || '').trim() === managerPath;
      var guestHosted = !!u.internshipGuestActive && String(u.internshipHostSchool || '').trim() === managerSchool;
      return ownSchool || samePath || guestHosted;
    });
  }, [users, managerSchool, currentUser]);

  var studentById = React.useMemo(function () {
    var map = {};
    students.forEach(function (s) { map[String(s.id)] = s; });
    return map;
  }, [students]);

  var scopedClasses = React.useMemo(function () {
    return classes.filter(function (cls) {
      var clsSchool = String((cls && cls.school) || '').trim();
      if (clsSchool && clsSchool === managerSchool) return true;
      var ids = Array.isArray(cls.studentIds) ? cls.studentIds : [];
      return ids.some(function (sid) { return !!studentById[String(sid)]; });
    });
  }, [classes, managerSchool, studentById]);

  var classOfStudent = React.useMemo(function () {
    var map = {};
    scopedClasses.forEach(function (cls) {
      (Array.isArray(cls.studentIds) ? cls.studentIds : []).forEach(function (sid) {
        if (!map[String(sid)]) map[String(sid)] = cls;
      });
    });
    return map;
  }, [scopedClasses]);

  function computeProgressModel(student, location, score, certificate, certApproval) {
    var locationWeight = 25;
    var reportsWeight = 35;
    var scoringWeight = 20;
    var certWeight = 20;

    var phase1Score = 0;
    var phase1Stage = 'محل کارورزی انتخاب نشده';
    if (location) {
      if (location.status === 'approved') {
        phase1Score = locationWeight;
        phase1Stage = 'محل کارورزی تایید شده';
      } else if (location.status === 'submitted') {
        phase1Score = 18;
        phase1Stage = 'محل انتخاب شده و در انتظار تایید مدیر';
      } else if (location.status === 'returned') {
        phase1Score = 12;
        phase1Stage = 'محل انتخاب شده و نیازمند اصلاح';
      } else if (location.status === 'draft') {
        phase1Score = 8;
        phase1Stage = 'محل به صورت پیش‌نویس ثبت شده';
      } else if (location.status === 'rejected') {
        phase1Score = 6;
        phase1Stage = 'محل رد شده و نیازمند انتخاب مجدد';
      } else {
        phase1Score = 10;
        phase1Stage = 'محل کارورزی در حال بررسی';
      }
    }

    var requiredHours = Number(student && student.courseHours ? student.courseHours : 120);
    if (!Number.isFinite(requiredHours) || requiredHours <= 0) requiredHours = 120;
    var studentReports = reports.filter(function (r) { return String(r.studentId) === String(student.id) && r.status !== 'draft'; });
    var loggedHours = studentReports.length * 4;
    var reportRatio = Math.min(1, loggedHours / requiredHours);
    var phase2Score = Math.round(reportRatio * reportsWeight);
    var phase2Stage = 'گزارشات روزانه: ' + loggedHours + ' از ' + requiredHours + ' ساعت تقریبی';

    var phase3Score = 0;
    var phase3Stage = 'نمره‌دهی شروع نشده';
    if (score) {
      if (score.isFinalized || score.finalScore != null) {
        phase3Score = scoringWeight;
        phase3Stage = 'نمره نهایی ثبت و قطعی شده';
      } else {
        if (score.supervisorScore && score.supervisorScore.calculated != null) phase3Score += 8;
        if (score.workshopScore && score.workshopScore.calculated != null) phase3Score += 6;
        if (score.nonTechnical) phase3Score += 3;
        if (phase3Score > scoringWeight) phase3Score = scoringWeight;
        phase3Stage = 'نمره‌دهی در حال تکمیل';
      }
    }

    var phase4Score = 0;
    var phase4Stage = 'گواهی صادر نشده';
    if (certificate) {
      if (certApproval) {
        if (certApproval.status === 'approved') {
          phase4Score = certWeight;
          phase4Stage = 'گواهی تایید نهایی شده';
        } else if (certApproval.status === 'in_progress') {
          var passedLevels = certApproval.levels.filter(function (l) { return l.status === 'approved'; }).length;
          var levelRatio = certApproval.levels.length ? (passedLevels / certApproval.levels.length) : 0;
          phase4Score = Math.max(8, Math.round(levelRatio * certWeight));
          var curLevel = certApproval.levels[certApproval.currentLevel];
          phase4Stage = 'گواهی در حال تایید (' + (curLevel ? curLevel.label : 'مرحله جاری') + ')';
        } else if (certApproval.status === 'returned') {
          phase4Score = 8;
          phase4Stage = 'گواهی بازگشت خورده و نیازمند اصلاح';
        } else if (certApproval.status === 'rejected') {
          phase4Score = 6;
          phase4Stage = 'گواهی رد شده';
        }
      } else if (certificate.stage2Approved) {
        phase4Score = certWeight;
        phase4Stage = 'گواهی نهایی آماده است';
      } else if (certificate.stage1Approved) {
        phase4Score = 10;
        phase4Stage = 'گواهی صادر شده و در مسیر تایید نهایی';
      } else {
        phase4Score = 6;
        phase4Stage = 'گواهی اولیه ثبت شده';
      }
    }

    var total = phase1Score + phase2Score + phase3Score + phase4Score;
    if (total > 100) total = 100;

    var currentStage = '';
    if (phase1Score < locationWeight) currentStage = phase1Stage;
    else if (phase2Score < reportsWeight) currentStage = phase2Stage;
    else if (phase3Score < scoringWeight) currentStage = phase3Stage;
    else currentStage = phase4Stage;

    return {
      totalPercent: total,
      currentStage: currentStage,
      phases: [
        { key: 'location', title: 'فاز ۱: انتخاب محل کارورزی', score: phase1Score, weight: locationWeight, stage: phase1Stage },
        { key: 'reports', title: 'فاز ۲: گزارشات روزانه', score: phase2Score, weight: reportsWeight, stage: phase2Stage },
        { key: 'scoring', title: 'فاز ۳: نمره‌دهی', score: phase3Score, weight: scoringWeight, stage: phase3Stage },
        { key: 'certificate', title: 'فاز ۴: ارائه مدرک', score: phase4Score, weight: certWeight, stage: phase4Stage }
      ]
    };
  }

  var rows = React.useMemo(function () {
    return students.map(function (s) {
      var cls = classOfStudent[String(s.id)] || null;
      var sc = scores.find(function (x) { return String(x.studentId) === String(s.id); });
      var location = locations.find(function (l) { return String(l.studentId) === String(s.id); });
      var cert = certificates.find(function (c) { return String(c.studentId) === String(s.id); });
      var certApproval = cert && cert.approvalRequestId
        ? approvalRequests.find(function (ar) { return String(ar.id) === String(cert.approvalRequestId); })
        : null;
      var progress = computeProgressModel(s, location, sc, cert, certApproval);
      var isGuest = !!s.internshipGuestActive && String(s.internshipHostSchool || '').trim() === managerSchool && String(s.school || '').trim() !== managerSchool;
      var guestExported = !!s.internshipGuestExported || !!s.internshipGuestLocked;
      var locBadge = studentsDirLocationBadge(location);
      var majorDisplay = studentsDirMajorDisplay(s);
      var majorFilterKey = studentsDirMajorFilterKey(s);
      return {
        id: s.id,
        name: s.name,
        studentCode: s.studentCode || '-',
        nationalCode: String(s.nationalId || s.natCode || '').trim() || '-',
        grade: s.grade,
        major: majorDisplay,
        majorFilterKey: majorFilterKey,
        majorCode: studentsDirResolveMajorParts(s).code || '',
        majorTitle: studentsDirResolveMajorParts(s).title || '',
        school: s.school || '-',
        isGuest: isGuest,
        guestExported: guestExported,
        guestMembershipId: String(s.internshipGuestMembershipId || '').trim(),
        guestRemovalLocked: !!(sc && (sc.isFinalized || sc.finalScore != null))
          || !!(cert && (
            cert.stage2Approved
            || cert.status === 'issued'
            || (certApproval && certApproval.status === 'approved')
          )),
        guestHostSchool: String(s.internshipHostSchool || '').trim(),
        className: cls ? cls.name : 'بدون کلاس',
        progressPercent: progress.totalPercent,
        currentStage: progress.currentStage,
        progressPhases: progress.phases,
        hasLocation: !!location,
        locationStatusKey: location ? String(location.status || '') : '',
        locationBadgeKey: locBadge.key,
        locationStatus: locBadge.label,
        locationBadgeVariant: locBadge.variant,
        score: sc && sc.finalScore != null ? Number(sc.finalScore).toFixed(1) : '-'
      };
    });
  }, [students, classOfStudent, scores, locations, managerSchool, reports, certificates, approvalRequests]);

  var filteredRows = React.useMemo(function () {
    var q = String(search || '').trim().toLowerCase();
    return rows.filter(function (r) {
      if (gradeFilter !== 'all' && String(r.grade) !== String(gradeFilter)) return false;
      if (majorFilter !== 'all' && String(r.majorFilterKey || '') !== String(majorFilter)) return false;
      if (classFilter !== 'all' && String(r.className) !== String(classFilter)) return false;
      if (locationFilter === 'no_location') {
        if (studentsDirHasBlockingLocation(r)) return false;
      } else if (locationFilter !== 'all') {
        if (String(r.locationBadgeKey || '') !== String(locationFilter)) return false;
      }
      if (!q) return true;
      return String(r.name || '').toLowerCase().indexOf(q) >= 0 ||
        String(r.nationalCode || '').toLowerCase().indexOf(q) >= 0 ||
        String(r.studentCode || '').toLowerCase().indexOf(q) >= 0;
    });
  }, [rows, gradeFilter, majorFilter, classFilter, locationFilter, search]);

  var noLocationStudentsForBulk = React.useMemo(function () {
    var q = String(search || '').trim().toLowerCase();
    return rows
      .filter(function (r) {
        if (r.guestExported) return false;
        if (!studentsDirNeedsLocationAssign(r)) return false;
        if (gradeFilter !== 'all' && String(r.grade) !== String(gradeFilter)) return false;
        if (majorFilter !== 'all' && String(r.majorFilterKey || '') !== String(majorFilter)) return false;
        if (classFilter !== 'all' && String(r.className) !== String(classFilter)) return false;
        if (!q) return true;
        return String(r.name || '').toLowerCase().indexOf(q) >= 0 ||
          String(r.nationalCode || '').toLowerCase().indexOf(q) >= 0 ||
          String(r.studentCode || '').toLowerCase().indexOf(q) >= 0;
      })
      .map(function (r) {
        var u = studentById[String(r.id)] || {};
        return {
          id: r.id,
          fullName: r.name || u.name || String(r.id),
          nationalCode: u.nationalId || u.natCode || r.nationalCode || '',
          grade: r.grade != null ? r.grade : u.grade,
          major: r.major || u.majorTitle || u.major || '',
          majorCode: u.majorCode || u.major || '',
        };
      });
  }, [rows, gradeFilter, majorFilter, classFilter, search, studentById]);

  function toggleInsideBulkId(sid) {
    var id = String(sid);
    setInsideBulkIds(function (prev) {
      var list = Array.isArray(prev) ? prev : [];
      if (list.indexOf(id) >= 0) return list.filter(function (x) { return x !== id; });
      return list.concat([id]);
    });
  }

  var selectedRow = selectedStudentId ? rows.find(function (r) { return String(r.id) === String(selectedStudentId); }) : null;
  var selectedStudent = selectedStudentId ? students.find(function (s) { return String(s.id) === String(selectedStudentId); }) : null;

  var gradeOptions = [{ value: 'all', label: 'همه پایه‌ها' }, { value: '11', label: 'پایه 11' }, { value: '12', label: 'پایه 12' }];
  var majorOptions = [{ value: 'all', label: 'همه رشته‌ها' }].concat(
    (function () {
      var byKey = {};
      rows.forEach(function (r) {
        var key = String(r.majorFilterKey || '').trim();
        var label = String(r.major || '').trim();
        if (!key || key === '—' || !label || label === '—') return;
        if (!byKey[key]) byKey[key] = label;
      });
      return Object.keys(byKey)
        .sort(function (a, b) {
          return String(byKey[a]).localeCompare(String(byKey[b]), 'fa');
        })
        .map(function (k) {
          return { value: k, label: byKey[k] };
        });
    })()
  );
  var classOptions = [{ value: 'all', label: 'همه کلاس‌ها' }].concat(
    [...new Set(rows.map(function (r) { return r.className; }).filter(Boolean))]
      .sort(function (a, b) { return String(a).localeCompare(String(b), 'fa'); })
      .map(function (c) { return { value: c, label: c }; })
  );
  var locationFilterOptions = [
    { value: 'all', label: 'همه هنرجویان' },
    { value: 'no_location', label: 'ثبت نشده / بدون محل تأییدشده' },
    { value: 'approved_inside', label: 'تأیید شده - داخل هنرستان' },
    { value: 'approved_outside', label: 'تأیید شده - خارج هنرستان' },
    { value: 'returned', label: 'برگشت داده شده جهت اصلاح' },
    { value: 'submitted', label: 'در انتظار تأیید' },
    { value: 'rejected', label: 'رد شده' },
    { value: 'draft', label: 'پیش‌نویس' },
  ];

  function resetGuestForm() {
    setGuestNationalId('');
    setGuestLookupResult(null);
    setGuestFormError('');
    setGuestInquiryBusy(false);
    setGuestResponsibilityAck(false);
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
    if (guestNationalId.length === 8) {
      return 'کد ملی باید ۱۰ رقم باشد؛ کد هنرجو کافی نیست.';
    }
    if (guestNationalId.length !== 10) {
      return 'کد ملی باید دقیقاً ۱۰ رقم باشد (فارسی یا انگلیسی). صفر ابتدای کد را هم وارد کنید.';
    }
    return '';
  }

  function clearAllFilters() {
    setLocationFilter('all');
    setGradeFilter('all');
    setMajorFilter('all');
    setClassFilter('all');
    setSearch('');
  }

  var directoryFilterFields = [
    { key: 'location', label: 'وضعیت محل کارورزی', value: locationFilter, setValue: setLocationFilter, options: locationFilterOptions },
    { key: 'grade', label: 'پایه', value: gradeFilter, setValue: setGradeFilter, options: gradeOptions },
    { key: 'major', label: 'رشته', value: majorFilter, setValue: setMajorFilter, options: majorOptions },
    { key: 'class', label: 'کلاس', value: classFilter, setValue: setClassFilter, options: classOptions },
  ];

  function listActiveFilters() {
    return directoryFilterFields.filter(function (field) {
      return field.value && String(field.value) !== 'all';
    });
  }

  function handleListPageSizeChange(size) {
    setListPageSize(Number(size) || 10);
    setListPage(1);
  }

  React.useEffect(function () {
    setListPage(1);
  }, [locationFilter, gradeFilter, majorFilter, classFilter, search, listPageSize]);

  var listFiltered = Array.isArray(filteredRows) ? filteredRows : [];
  var listTotalPages = Math.max(1, Math.ceil(listFiltered.length / listPageSize) || 1);
  var listSafePage = Math.min(listPage, listTotalPages);
  var listPageRows = React.useMemo(function () {
    var start = (listSafePage - 1) * listPageSize;
    var src = Array.isArray(filteredRows) ? filteredRows : [];
    return src.slice(start, start + listPageSize);
  }, [filteredRows, listSafePage, listPageSize]);

  React.useEffect(function () {
    if (listPage !== listSafePage) setListPage(listSafePage);
  }, [listPage, listSafePage]);

  function openAssignLocationModal(studentId) {
    var target = students.find(function (s) { return String(s.id) === String(studentId); });
    if (!target) {
      Actions.showToast('هنرجو یافت نشد.', 'error');
      return;
    }
    if (target.internshipGuestExported || target.internshipGuestLocked) {
      Actions.showToast('این هنرجو مهمان هنرستان دیگری است. ثبت محل فقط با مدیر هنرستان میزبان انجام می‌شود.', 'warning');
      return;
    }
    setLocationReviseMode(false);
    setLocationReviseReason('');
    setLocationReviseRegistrationId('');
    setLocationTargetId(studentId);
    setAssignPhase('scope');
    setInsidePermitState({ loading: false, data: null, error: '' });
    setLocationModalOpen(true);
  }

  function openReviseLocationModal(studentId) {
    var target = students.find(function (s) { return String(s.id) === String(studentId); });
    if (!target) {
      Actions.showToast('هنرجو یافت نشد.', 'error');
      return;
    }
    var loc = (locations || []).find(function (l) {
      return String(l.studentId) === String(studentId);
    });
    if (!loc || !loc.id) {
      Actions.showToast('محل تأییدشده‌ای برای این هنرجو یافت نشد.', 'error');
      return;
    }
    var st = String(loc.status || '').toLowerCase();
    if (st !== 'approved' && st !== 'finalized') {
      Actions.showToast('فقط محل تأییدشده قابل ویرایش است.', 'warning');
      return;
    }
    if (!Actions.fetchLocationPostCompletionActions) {
      Actions.showToast('قابلیت ویرایش محل در دسترس نیست.', 'error');
      return;
    }
    Actions.fetchLocationPostCompletionActions(loc.id).then(function (actions) {
      if (!actions) {
        return;
      }
      var enabled = !!(actions.policy && actions.policy.enabled);
      setLocationRevisePolicyEnabled(enabled);
      if (!actions.canRevise || !actions.canRevise.allowed) {
        Actions.showToast(
          (actions.canRevise && actions.canRevise.message) ||
            'ویرایش محل در حال حاضر مجاز نیست.',
          'warning',
        );
        return;
      }
      setReviseReasonModal({
        open: true,
        studentId: studentId,
        registrationId: String(loc.id),
        reason: '',
        guidance: (actions.guidance && actions.guidance.edit) || '',
        requireReason: !(actions.policy && actions.policy.requireReason === false),
        submitting: false,
      });
    });
  }

  function confirmReviseReasonAndOpenWizard() {
    var reason = String(reviseReasonModal.reason || '').trim();
    if (reviseReasonModal.requireReason && reason.length < 3) {
      Actions.showToast('لطفاً علت ویرایش را بنویسید.', 'warning');
      return;
    }
    setLocationReviseMode(true);
    setLocationReviseReason(reason);
    setLocationReviseRegistrationId(String(reviseReasonModal.registrationId || ''));
    setLocationTargetId(reviseReasonModal.studentId);
    setAssignPhase('scope');
    setInsidePermitState({ loading: false, data: null, error: '' });
    setReviseReasonModal(Object.assign({}, reviseReasonModal, { open: false }));
    setLocationModalOpen(true);
  }

  function closeAssignLocationModal() {
    setLocationModalOpen(false);
    setLocationTargetId(null);
    setAssignPhase('scope');
    setLocationReviseMode(false);
    setLocationReviseReason('');
    setLocationReviseRegistrationId('');
  }

  function locationTargetStudent() {
    if (!locationTargetId) return null;
    return students.find(function (s) { return String(s.id) === String(locationTargetId); }) || null;
  }

  function chooseAssignScope(scope) {
    var target = locationTargetStudent();
    if (!target) return;
    if (scope === 'outside_school') {
      setAssignPhase('outside');
      return;
    }
    setAssignPhase('inside');
    setInsidePermitState({ loading: true, data: null, error: '' });
    if (typeof LocationInsidePermitApi !== 'undefined' && LocationInsidePermitApi.checkEligibilityFromServer) {
      LocationInsidePermitApi.checkEligibilityFromServer(target.majorCode || target.major, target.majorTitle || '')
        .then(function (data) {
          setInsidePermitState({ loading: false, data: data || null, error: '' });
        })
        .catch(function (err) {
          setInsidePermitState({
            loading: false,
            data: null,
            error: (err && err.message) || 'بررسی مجوز داخل هنرستان ناموفق بود.',
          });
        });
    } else {
      setInsidePermitState({ loading: false, data: { eligible: true }, error: '' });
    }
  }

  function handleGuestInquiry() {
    var nationalId = normalizeGuestNationalId(guestNationalId);
    if (nationalId !== guestNationalId) setGuestNationalId(nationalId);
    if (nationalId.length !== 10) {
      var formatMsg = guestNationalIdFieldError() || 'کد ملی باید دقیقاً ۱۰ رقم باشد.';
      setGuestFormError(formatMsg);
      Actions.showToast(formatMsg, 'warning', { mirrorToNotifications: false });
      return;
    }
    if (typeof GuestStudentApi === 'undefined' || !GuestStudentApi.inquireByNationalId) {
      var unavailableMsg = 'سرویس استعلام هنرجوی مهمان در دسترس نیست.';
      setGuestFormError(unavailableMsg);
      Actions.showToast(unavailableMsg, 'error', { mirrorToNotifications: false });
      return;
    }
    setGuestFormError('');
    setGuestLookupResult(null);
    setGuestInquiryBusy(true);
    GuestStudentApi.inquireByNationalId(nationalId)
      .then(function (result) {
        setGuestLookupResult(result || null);
        if (!result || result.canAssign === false) {
          setGuestResponsibilityAck(false);
          var blockMsg = (result && result.message) || 'امکان افزودن این هنرجو وجود ندارد.';
          var alreadyAdded = result && result.blockReason === 'already_guest_this_host';
          setGuestFormError(blockMsg);
          Actions.showToast(blockMsg, alreadyAdded ? 'error' : 'warning', {
            mirrorToNotifications: false,
          });
          return;
        }
        setGuestFormError('');
        if (result.message) {
          Actions.showToast(result.message, 'success', {
            mirrorToNotifications: false,
          });
        }
      })
      .catch(function (err) {
        var msg = (err && err.message) || 'استعلام هنرجوی مهمان ناموفق بود.';
        setGuestLookupResult(null);
        setGuestResponsibilityAck(false);
        setGuestFormError(msg);
        Actions.showToast(msg, 'error', { mirrorToNotifications: false });
      })
      .then(function () {
        setGuestInquiryBusy(false);
      });
  }

  function handleAssignGuestStudent() {
    if (!guestLookupResult || !guestLookupResult.nationalId) {
      var needInquiryMsg = 'ابتدا هنرجو را استعلام کنید.';
      setGuestFormError(needInquiryMsg);
      Actions.showToast(needInquiryMsg, 'warning', { mirrorToNotifications: false });
      return;
    }
    if (guestLookupResult.canAssign === false) {
      var cannotAssignMsg = guestLookupResult.message || 'امکان افزودن این هنرجو وجود ندارد.';
      setGuestFormError(cannotAssignMsg);
      Actions.showToast(cannotAssignMsg, 'warning', { mirrorToNotifications: false });
      return;
    }
    if (!guestResponsibilityAck) {
      var needAckMsg = 'برای افزودن هنرجوی مهمان، تأیید مسئولیت الزامی است.';
      setGuestFormError(needAckMsg);
      Actions.showToast(needAckMsg, 'warning', { mirrorToNotifications: false });
      return;
    }
    if (typeof GuestStudentApi === 'undefined' || !GuestStudentApi.assignByNationalId) {
      var assignUnavailableMsg = 'سرویس ثبت هنرجوی مهمان در دسترس نیست.';
      setGuestFormError(assignUnavailableMsg);
      Actions.showToast(assignUnavailableMsg, 'error', { mirrorToNotifications: false });
      return;
    }
    setGuestFormError('');
    GuestStudentApi.assignByNationalId(guestLookupResult.nationalId, {
      legalProcessAcknowledged: true,
    })
      .then(function (data) {
        if (data && data.alreadyAssigned) {
          var alreadyMsg = 'این هنرجو قبلاً به هنرستان شما اضافه شده است.';
          setGuestFormError(alreadyMsg);
          Actions.showToast(alreadyMsg, 'error', { mirrorToNotifications: false });
          return;
        }
        Actions.showToast('هنرجوی مهمان با موفقیت به مدرسه شما اضافه شد.', 'success');
        setGuestModalOpen(false);
        resetGuestForm();
        if (typeof window !== 'undefined' && typeof window.refreshInternshipRemoteModel === 'function') {
          window.refreshInternshipRemoteModel('users', null, { force: true });
        } else if (typeof Store !== 'undefined' && Store.reset) {
          Store.reset('users');
        }
      })
      .catch(function (err) {
        var msg = (err && err.message) || 'ثبت هنرجوی مهمان ناموفق بود.';
        setGuestFormError(msg);
        Actions.showToast(msg, 'error', { mirrorToNotifications: false });
      });
  }

  function guestRowCanRemove(row) {
    if (!row || !row.isGuest || row.guestExported) return false;
    if (row.guestRemovalLocked) return false;
    if (!row.guestMembershipId) return false;
    return true;
  }

  function guestRowRemoveTitle(row) {
    if (!canWriteDirectory) return 'دسترسی نوشتن برای فهرست هنرجویان فعال نیست';
    if (row.guestRemovalLocked) return 'این هنرجو نمرهٔ تأیید نهایی یا گواهی دارد. درخواست حذف ممکن نیست.';
    if (!row.guestMembershipId) return 'شناسه عضویت مهمان در دسترس نیست';
    return 'حذف از فهرست هنرجویان';
  }

  function openGuestRemoveModal(row) {
    if (!canWriteDirectory) {
      Actions.showToast(dirWriteAccess.message || 'دسترسی نوشتن فعال نیست', 'warning');
      return;
    }
    if (!guestRowCanRemove(row)) {
      Actions.showToast(guestRowRemoveTitle(row), 'warning');
      return;
    }
    setGuestRemoveRow(row);
    setGuestRemoveReason('');
    setGuestRemoveError('');
    setGuestRemoveAck(false);
    setGuestRemoveImpact(null);
    if (typeof GuestStudentApi === 'undefined' || !GuestStudentApi.fetchRemovalImpact) {
      setGuestRemoveError('سرویس عواقب حذف در دسترس نیست.');
      return;
    }
    GuestStudentApi.fetchRemovalImpact(row.guestMembershipId)
      .then(function (impact) {
        setGuestRemoveImpact(impact || null);
      })
      .catch(function (err) {
        setGuestRemoveError((err && err.message) || 'بارگذاری عواقب حذف ناموفق بود.');
      });
  }

  function closeGuestRemoveModal() {
    if (guestRemoveBusy) return;
    setGuestRemoveRow(null);
    setGuestRemoveReason('');
    setGuestRemoveError('');
    setGuestRemoveAck(false);
    setGuestRemoveImpact(null);
  }

  function handleEndGuestStudent() {
    if (!guestRemoveRow || !guestRemoveRow.guestMembershipId) return;
    if (!canWriteDirectory) {
      Actions.showToast(dirWriteAccess.message || 'دسترسی نوشتن فعال نیست', 'warning');
      return;
    }
    var reason = String(guestRemoveReason || '').trim();
    if (reason.length < 3) {
      setGuestRemoveError('علت حذف را با حداقل ۳ نویسه وارد کنید.');
      return;
    }
    if (guestRemoveImpact && guestRemoveImpact.canRemove === false) {
      setGuestRemoveError(guestRemoveImpact.message || 'حذف این هنرجو ممکن نیست.');
      return;
    }
    if (!guestRemoveAck) {
      setGuestRemoveError('برای حذف، باید عواقب نمایش‌داده‌شده را بپذیرید.');
      return;
    }
    if (typeof GuestStudentApi === 'undefined' || !GuestStudentApi.endMembership) {
      setGuestRemoveError('سرویس حذف هنرجوی مهمان در دسترس نیست.');
      return;
    }
    setGuestRemoveBusy(true);
    setGuestRemoveError('');
    GuestStudentApi.endMembership(guestRemoveRow.guestMembershipId, reason, {
      consequencesAcknowledged: true,
    })
      .then(function () {
        Actions.showToast('هنرجوی مهمان از فهرست هنرستان شما حذف شد. سوابق در سامانه ماند.', 'success');
        setGuestRemoveBusy(false);
        setGuestRemoveRow(null);
        setGuestRemoveReason('');
        if (typeof window !== 'undefined' && typeof window.refreshInternshipRemoteModel === 'function') {
          window.refreshInternshipRemoteModel('users', null, { force: true });
        } else if (typeof Store !== 'undefined' && Store.reset) {
          Store.reset('users');
        }
      })
      .catch(function (err) {
        var msg = (err && err.message) || 'حذف هنرجوی مهمان از فهرست ناموفق بود.';
        setGuestRemoveBusy(false);
        setGuestRemoveError(msg);
        Actions.showToast(msg, 'error', { mirrorToNotifications: false });
      });
  }

  var shownFilters = listActiveFilters();

  return React.createElement('div', { className: 'clsf-list fade-in' },
    React.createElement('header', { className: 'clsf-head' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'clsf-title' }, 'لیست جامع هنرجویان'),
        React.createElement('p', { className: 'clsf-lead' }, 'نمایش وضعیت کامل هنرجویان مدرسه و مهمانان کارورزی')
      ),
      React.createElement('button', {
        type: 'button',
        className: 'clsf-btn clsf-btn--primary',
        disabled: !guestStudentAddEnabled,
        onClick: function () {
          if (!guestStudentAddEnabled) {
            Actions.showToast('افزودن هنرجوی مهمان از تنظیمات فرایند غیرفعال است.', 'warning');
            return;
          }
          setGuestModalOpen(true);
          resetGuestForm();
        }
      },
        React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'person_add'),
        'افزودن هنرجوی مهمان'
      )
    ),

    React.createElement('div', { className: 'clsf-stat-grid' },
      React.createElement(StatCard, { label: 'کل هنرجویان', value: rows.length, icon: 'groups', color: 'blue' }),
      React.createElement(StatCard, { label: 'هنرجوی مهمان', value: rows.filter(function (r) { return r.isGuest; }).length, icon: 'person_pin_circle', color: 'purple' }),
      React.createElement(StatCard, { label: 'دارای کلاس', value: rows.filter(function (r) { return r.className !== 'بدون کلاس'; }).length, icon: 'class', color: 'green' }),
      React.createElement(StatCard, { label: 'میانگین پیشرفت', value: (rows.length ? Math.round(rows.reduce(function (sum, r) { return sum + r.progressPercent; }, 0) / rows.length) : 0) + '%', icon: 'trending_up', color: 'amber' })
    ),

    React.createElement('div', { className: 'clsf-toolbar' },
      React.createElement('label', { className: 'clsf-search' },
        React.createElement('span', { className: 'sr-only' }, 'جستجو'),
        React.createElement('span', { className: 'material-symbols-outlined clsf-search__icon', 'aria-hidden': true }, 'search'),
        React.createElement('input', {
          type: 'search',
          value: search,
          placeholder: 'نام یا کد ملی...',
          onChange: function (e) { setSearch(e.target.value); },
        })
      ),
      React.createElement('div', { className: 'clsf-filter-menu', ref: filtersMenuRef },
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
              directoryFilterFields.map(function (field) {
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
                    onClick: clearAllFilters,
                  },
                    React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'filter_alt_off'),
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
              onClick: function () { field.setValue('all'); },
            },
              (field.label ? field.label + ': ' : '') + ((opt && opt.label) || field.value),
              React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, 'close')
            );
          }),
          React.createElement('button', { type: 'button', className: 'clsf-link', onClick: clearAllFilters }, 'پاک کردن همه')
        )
      : null,

    MANAGER_ASSIGN_LOCATION_ENABLED && typeof ClassificationInsideBulkAssignPanel === 'function'
      ? React.createElement(ClassificationInsideBulkAssignPanel, {
          selectionMode: insideBulkSelectionMode,
          setSelectionMode: function (on) {
            var next = !!on;
            setInsideBulkSelectionMode(next);
            if (next) setLocationFilter('no_location');
          },
          canWrite: canWriteLocation,
          writeDisabledTitle: locationWriteDisabledTitle,
          missingStudents: noLocationStudentsForBulk,
          bulkIds: insideBulkIds,
          setBulkIds: setInsideBulkIds,
          managerUser: currentUser,
          selectedCourse: null,
          onAssigned: function () {
            setInsideBulkIds([]);
            setInsideBulkSelectionMode(false);
          },
        })
      : null,

    React.createElement('div', { className: 'clsf-table-wrap clsf-table-wrap--paged' },
      React.createElement('div', { className: 'clsf-table-scroll' },
        React.createElement('table', { className: 'clsf-table clsf-table--compact' },
          React.createElement('thead', null,
            React.createElement('tr', null,
              insideBulkSelectionMode
                ? React.createElement('th', { className: 'clsf-col-check', title: 'انتخاب برای ثبت گروهی محل داخل' }, 'انتخاب')
                : null,
              React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
              React.createElement('th', null, 'هنرجو'),
              React.createElement('th', null, 'کد ملی'),
              React.createElement('th', null, 'پایه'),
              React.createElement('th', null, 'رشته / کد رشته'),
              React.createElement('th', null, 'کلاس'),
              React.createElement('th', null, 'پیشرفت کارورزی'),
              React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت محل'),
              React.createElement('th', null, 'نمره نهایی'),
              React.createElement('th', { className: 'clsf-col-type' }, 'نوع'),
              React.createElement('th', { className: 'clsf-col-actions' }, 'اقدام')
            )
          ),
          React.createElement('tbody', null,
            !listFiltered.length
              ? React.createElement('tr', null,
                  React.createElement('td', {
                    colSpan: insideBulkSelectionMode ? 12 : 11,
                    className: 'text-center text-slate-500 py-8',
                  },
                    'هنرجویی برای نمایش یافت نشد'
                  )
                )
              : listPageRows.map(function (row, idx) {
                  var rowNo = (listSafePage - 1) * listPageSize + idx + 1;
                  var needsLocationBulk = studentsDirNeedsLocationAssign(row);
                  var sid = String(row.id);
                  var bulkChecked = insideBulkSelectionMode && insideBulkIds.indexOf(sid) >= 0;
                  var needsLocationAction = studentsDirNeedsLocationAssign(row);
                  var isApproved =
                    row.locationStatusKey === 'approved' ||
                    row.locationStatusKey === 'finalized' ||
                    row.locationStatusKey === 'approved_inside' ||
                    row.locationStatusKey === 'approved_outside';

                  var bulkCell = null;
                  if (insideBulkSelectionMode) {
                    if (!needsLocationBulk || !MANAGER_ASSIGN_LOCATION_ENABLED || row.guestExported) {
                      bulkCell = React.createElement('span', { className: 'text-xs text-slate-300' }, '—');
                    } else {
                      bulkCell = React.createElement('input', {
                        type: 'checkbox',
                        checked: bulkChecked,
                        disabled: !canWriteLocation,
                        title: 'انتخاب برای ثبت گروهی محل داخل هنرستان',
                        onChange: function () { toggleInsideBulkId(sid); },
                      });
                    }
                  }

                  var nameCell = React.createElement('button', {
                    type: 'button',
                    onClick: function () { setSelectedStudentId(row.id); },
                    className: 'clsf-name-btn' + (row.guestExported ? ' is-muted' : ''),
                  },
                    React.createElement('span', { className: row.guestExported ? 'line-through decoration-slate-300' : '' }, row.name),
                    row.guestExported
                      ? React.createElement('span', { className: 'block text-[11px] font-normal text-slate-500 no-underline' }, 'غیرفعال — مهمان هنرستان دیگر')
                      : null
                  );

                  var nationalCell =
                    row.nationalCode == null || row.nationalCode === '' || row.nationalCode === '-'
                      ? '—'
                      : (typeof fa === 'function' ? fa(row.nationalCode) : String(row.nationalCode));

                  var progressCell = React.createElement('div', { className: 'min-w-0' },
                    React.createElement(ProgressBar, { value: row.progressPercent, max: 100, color: 'blue' }),
                    React.createElement('div', { className: 'text-xs text-slate-500 mt-1' }, row.progressPercent + '%'),
                    React.createElement('div', { className: 'text-[11px] text-slate-500 mt-0.5 line-clamp-2' }, row.currentStage || '-')
                  );

                  var locationCell = React.createElement(
                    ClassificationStatusTag,
                    {
                      tone: clsfToneFromBadgeVariant(row.locationBadgeVariant),
                      title: row.locationStatus || 'ثبت نشده',
                    },
                    row.locationStatus || 'ثبت نشده',
                  );

                  var typeCell;
                  if (row.guestExported) {
                    typeCell = React.createElement(ClassificationStatusTag, { tone: 'neutral' }, 'خارج‌شده');
                  } else if (row.isGuest) {
                    typeCell = React.createElement(ClassificationStatusTag, { tone: 'warning' }, 'مهمان');
                  } else {
                    typeCell = React.createElement(ClassificationStatusTag, { tone: 'primary' }, 'اصلی');
                  }

                  var actionButtons = [
                    React.createElement(ClassificationIconBtn, {
                      key: 'view',
                      icon: 'visibility',
                      label: 'مشاهده جزئیات',
                      tone: 'info',
                      onClick: function () { setSelectedStudentId(row.id); },
                    }),
                  ];

                  if (row.guestExported) {
                    actionButtons.push(
                      React.createElement(ClassificationIconBtn, {
                        key: 'host-only',
                        icon: 'lock',
                        label: 'فقط مدیر میزبان',
                        tone: 'neutral',
                        disabled: true,
                      })
                    );
                  } else if (isApproved) {
                    var reviseDisabled = !canWriteLocation || locationRevisePolicyEnabled === false;
                    actionButtons.push(
                      React.createElement(ClassificationIconBtn, {
                        key: 'revise',
                        icon: 'edit_location_alt',
                        label:
                          locationRevisePolicyEnabled === false
                            ? 'ویرایش محل پس از تأیید توسط ستاد غیرفعال است'
                            : 'ویرایش محل تأییدشده',
                        tone: 'primary',
                        disabled: reviseDisabled,
                        onClick: function () {
                          if (reviseDisabled) {
                            if (locationRevisePolicyEnabled === false) {
                              Actions.showToast('ویرایش محل پس از تأیید توسط ستاد غیرفعال است.', 'warning');
                            }
                            return;
                          }
                          openReviseLocationModal(row.id);
                        },
                      })
                    );
                  } else if (needsLocationAction) {
                    actionButtons.push(
                      React.createElement(ClassificationIconBtn, {
                        key: 'assign',
                        icon: 'add_location_alt',
                        label: 'انتخاب محل کارورزی',
                        tone: 'primary',
                        disabled: !MANAGER_ASSIGN_LOCATION_ENABLED,
                        onClick: function () {
                          if (!MANAGER_ASSIGN_LOCATION_ENABLED) return;
                          openAssignLocationModal(row.id);
                        },
                      })
                    );
                  }

                  if (guestStudentRemovalEnabled && row.isGuest && !row.guestExported) {
                    var removeDisabled = !canWriteDirectory || !guestRowCanRemove(row);
                    actionButtons.push(
                      React.createElement(ClassificationIconBtn, {
                        key: 'remove-guest',
                        icon: 'person_remove',
                        label: guestRowRemoveTitle(row),
                        tone: 'danger',
                        disabled: removeDisabled,
                        onClick: function () {
                          if (removeDisabled) {
                            Actions.showToast(guestRowRemoveTitle(row), 'warning');
                            return;
                          }
                          openGuestRemoveModal(row);
                        },
                      })
                    );
                  }

                  var rowClass = [];
                  if (row.guestExported) rowClass.push('is-muted');
                  if (bulkChecked) rowClass.push('is-selected');

                  return React.createElement('tr', {
                    key: row.id,
                    className: rowClass.join(' '),
                  },
                    insideBulkSelectionMode
                      ? React.createElement('td', { className: 'clsf-col-check' }, bulkCell)
                      : null,
                    React.createElement('td', { className: 'clsf-row-num' }, typeof fa === 'function' ? fa(rowNo) : String(rowNo)),
                    React.createElement('td', { className: 'clsf-cell-title', title: row.name || '' }, nameCell),
                    React.createElement('td', { className: 'whitespace-nowrap' }, nationalCell),
                    React.createElement('td', { className: 'whitespace-nowrap' }, 'پایه ' + row.grade),
                    React.createElement('td', {
                      className: 'clsf-cell-clip',
                      title: row.major || '',
                    }, React.createElement('div', { className: 'truncate' }, row.major || '—')),
                    React.createElement('td', { className: 'whitespace-nowrap' }, row.className),
                    React.createElement('td', null, progressCell),
                    React.createElement('td', { className: 'clsf-col-status' }, locationCell),
                    React.createElement('td', { className: 'whitespace-nowrap' }, row.score),
                    React.createElement('td', { className: 'clsf-col-type' }, typeCell),
                    React.createElement('td', { className: 'clsf-col-actions' },
                      React.createElement('div', { className: 'clsf-row-actions' }, actionButtons)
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
      open: !!selectedRow,
      onClose: function () { setSelectedStudentId(null); },
      title: selectedRow ? ('جزئیات هنرجو: ' + selectedRow.name) : 'جزئیات هنرجو',
      size: 'lg'
    },
      selectedRow && selectedStudent && React.createElement('div', { className: 'space-y-4' },
        selectedRow.guestExported && React.createElement('div', { className: 'rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-700' },
          'این هنرجو برای کارورزی به هنرستان «' + (selectedRow.guestHostSchool || 'میزبان') + '» منتقل شده است. در فهرست هنرستان مبدأ غیرفعال است و ثبت یا ویرایش محل فقط با مدیر هنرستان میزبان انجام می‌شود.'
        ),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm' },
          [
            {
              k: 'کد ملی',
              v: selectedRow.nationalCode && selectedRow.nationalCode !== '-'
                ? (typeof fa === 'function' ? fa(selectedRow.nationalCode) : selectedRow.nationalCode)
                : '—',
            },
            { k: 'پایه', v: 'پایه ' + (selectedRow.grade || '-') },
            { k: 'رشته / کد رشته', v: selectedRow.major || '-' },
            { k: 'کلاس', v: selectedRow.className || 'بدون کلاس' },
            { k: 'مدرسه اصلی', v: selectedStudent.school || '-' },
            { k: 'وضعیت', v: selectedRow.isGuest ? 'مهمان کارورزی' : 'هنرجوی اصلی مدرسه' },
            {
              k: 'وضعیت محل',
              v: React.createElement(
                Badge,
                { variant: selectedRow.locationBadgeVariant || 'default' },
                selectedRow.locationStatus || 'ثبت نشده',
              ),
            },
          ].map(function (item) {
            return React.createElement('div', { key: item.k, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2' },
              React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, item.k),
              React.createElement('div', { className: 'text-sm font-semibold text-slate-800' }, item.v)
            );
          })
        ),
        React.createElement(Card, { title: 'پیشرفت کارورزی (فازبندی‌شده)' },
          React.createElement('div', { className: 'space-y-3' },
            React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-slate-50 p-3' },
              React.createElement('div', { className: 'flex items-center justify-between gap-2' },
                React.createElement('div', { className: 'text-sm font-semibold text-slate-800' }, 'پیشرفت کل'),
                React.createElement('div', { className: 'text-sm font-bold text-blue-700' }, selectedRow.progressPercent + '%')
              ),
              React.createElement('div', { className: 'mt-2' },
                React.createElement(ProgressBar, {
                  value: selectedRow.progressPercent,
                  max: 100,
                  color: 'blue'
                })
              ),
              React.createElement('p', { className: 'text-xs text-slate-600 mt-2' }, 'مرحله فعلی: ' + (selectedRow.currentStage || '-'))
            ),
            React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-white px-3 py-3 space-y-2' },
              React.createElement('div', { className: 'text-sm font-semibold text-slate-800' }, 'نمودار یکپارچه فازها'),
              React.createElement('div', { className: 'phase-progress-track flex overflow-hidden' },
                selectedRow.progressPhases.map(function (phase) {
                  var colorMap = {
                    location: 'bg-indigo-500',
                    reports: 'bg-cyan-500',
                    scoring: 'bg-amber-500',
                    certificate: 'bg-emerald-500'
                  };
                  var width = Math.max(0, Math.min(100, phase.score));
                  if (!width) return null;
                  return React.createElement('div', {
                    key: phase.key,
                    className: colorMap[phase.key] || 'bg-blue-500',
                    style: { width: width + '%' }
                  });
                })
              ),
              React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs' },
                selectedRow.progressPhases.map(function (phase) {
                  var colorDotMap = {
                    location: 'bg-indigo-500',
                    reports: 'bg-cyan-500',
                    scoring: 'bg-amber-500',
                    certificate: 'bg-emerald-500'
                  };
                  return React.createElement('div', { key: phase.key, className: 'flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2 py-1.5' },
                    React.createElement('div', { className: 'flex items-center gap-1.5 min-w-0' },
                      React.createElement('span', { className: 'w-2.5 h-2.5 rounded-full ' + (colorDotMap[phase.key] || 'bg-blue-500') }),
                      React.createElement('span', { className: 'truncate text-slate-700' }, phase.title)
                    ),
                    React.createElement('span', { className: 'font-semibold text-slate-600' }, phase.score + '/' + phase.weight)
                  );
                })
              ),
              React.createElement('p', { className: 'text-xs text-slate-500 mt-1' },
                'توضیح مرحله فعلی: ' + (selectedRow.currentStage || '-')
              )
            ),
            React.createElement('p', { className: 'text-xs text-slate-500' }, 'وزن تقریبی فازها: محل کارورزی ۲۵٪، گزارشات روزانه ۳۵٪، نمره‌دهی ۲۰٪، ارائه مدرک ۲۰٪.')
          )
        ),
        (!selectedRow.guestExported && studentsDirNeedsLocationAssign(selectedRow)) && React.createElement(Card, { title: 'اقدام مدیر برای محل کارورزی' },
          React.createElement('div', { className: 'flex items-center justify-between gap-3 flex-wrap' },
            React.createElement('p', { className: 'text-sm text-slate-600' }, 'برای این هنرجو هنوز محل کارورزی ارسال/تایید نشده است.'),
            React.createElement(Btn, {
              variant: 'primary',
              icon: 'add_location_alt',
              disabled: !MANAGER_ASSIGN_LOCATION_ENABLED,
              onClick: function () {
                if (!MANAGER_ASSIGN_LOCATION_ENABLED) return;
                openAssignLocationModal(selectedRow.id);
              }
            }, 'ثبت محل کارورزی برای هنرجو')
          )
        ),
        (!selectedRow.guestExported && (selectedRow.locationStatusKey === 'approved' ||
          selectedRow.locationStatusKey === 'finalized' ||
          selectedRow.locationStatusKey === 'approved_inside' ||
          selectedRow.locationStatusKey === 'approved_outside') && React.createElement(Card, { title: 'ویرایش محل تأییدشده' },
          React.createElement('div', { className: 'flex items-center justify-between gap-3 flex-wrap' },
            React.createElement('p', { className: 'text-sm text-slate-600' },
              'در صورت نیاز می‌توانید جزئیات یا نوع محل (داخل/خارج) را ویرایش کنید. ذخیره همان‌جا نهایی است.'
            ),
            React.createElement(Btn, {
              variant: 'outline',
              icon: 'edit_location_alt',
              disabled: !canWriteLocation || locationRevisePolicyEnabled === false,
              className: (!canWriteLocation || locationRevisePolicyEnabled === false) ? 'opacity-50 cursor-not-allowed' : '',
              onClick: function () {
                if (!canWriteLocation || locationRevisePolicyEnabled === false) {
                  if (locationRevisePolicyEnabled === false) {
                    Actions.showToast('ویرایش محل پس از تأیید توسط ستاد غیرفعال است.', 'warning');
                  }
                  return;
                }
                openReviseLocationModal(selectedRow.id);
              }
            }, 'ویرایش محل')
          )
        )),
        selectedStudent.internshipGuestActive && selectedStudent.internshipHostSchool && React.createElement('div', { className: 'rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800' },
          'این هنرجو برای دوره کارورزی به «' + selectedStudent.internshipHostSchool + '» منتقل شده است.'
        ),
        guestStudentRemovalEnabled && selectedRow && selectedRow.isGuest && !selectedRow.guestExported && React.createElement(Card, { title: 'حذف هنرجوی مهمان' },
          React.createElement('div', { className: 'flex items-center justify-between gap-3 flex-wrap' },
            React.createElement('p', { className: 'text-sm text-slate-600' },
              'با حذف، این هنرجو از فهرست هنرستان میزبان خارج می‌شود. سابقهٔ عضویت و ردیف‌های باطل‌شده در سامانه باقی می‌ماند.'
            ),
            React.createElement(Btn, {
              variant: 'danger',
              icon: 'person_remove',
              disabled: !canWriteDirectory || !guestRowCanRemove(selectedRow),
              className: (!canWriteDirectory || !guestRowCanRemove(selectedRow)) ? 'opacity-50 cursor-not-allowed' : '',
              onClick: function () {
                openGuestRemoveModal(selectedRow);
              }
            }, 'حذف از فهرست')
          )
        )
      )
    ),

    React.createElement(Modal, {
      open: !!guestRemoveRow,
      onClose: closeGuestRemoveModal,
      title: 'تأیید حذف هنرجوی مهمان',
      size: 'md',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, {
          variant: 'secondary',
          disabled: guestRemoveBusy,
          onClick: closeGuestRemoveModal
        }, guestRemoveImpact && guestRemoveImpact.canRemove === false ? 'بستن' : 'انصراف'),
        guestRemoveImpact && guestRemoveImpact.canRemove === false
          ? null
          : React.createElement(Btn, {
              variant: 'danger',
              icon: 'person_remove',
              disabled: guestRemoveBusy
                || !guestRemoveAck
                || !guestRemoveImpact
                || String(guestRemoveReason || '').trim().length < 3,
              onClick: handleEndGuestStudent
            }, guestRemoveBusy ? 'در حال حذف…' : 'تأیید حذف')
      )
    },
      guestRemoveRow
        ? React.createElement('div', { className: 'space-y-4' },
            React.createElement('p', { className: 'text-sm text-slate-700 leading-7' },
              guestRemoveImpact && guestRemoveImpact.message
                ? guestRemoveImpact.message
                : ('آیا از حذف هنرجوی مهمان «' + (guestRemoveRow.name || '') + '» از فهرست این هنرستان اطمینان دارید؟')
            ),
            guestRemoveImpact && Array.isArray(guestRemoveImpact.consequencesFa) && guestRemoveImpact.consequencesFa.length
              ? React.createElement('ul', { className: 'list-disc pr-5 text-sm text-slate-700 leading-7 space-y-1' },
                  guestRemoveImpact.consequencesFa.map(function (line, idx) {
                    return React.createElement('li', { key: idx }, line);
                  })
                )
              : React.createElement('p', { className: 'text-sm text-slate-500' }, 'در حال بارگذاری عواقب…'),
            guestRemoveImpact && guestRemoveImpact.canRemove !== false
              ? React.createElement('label', {
                  className: 'flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 cursor-pointer',
                },
                  React.createElement('input', {
                    type: 'checkbox',
                    checked: guestRemoveAck,
                    disabled: guestRemoveBusy,
                    onChange: function (e) { setGuestRemoveAck(!!e.target.checked); },
                    className: 'mt-1 accent-amber-600 shrink-0',
                  }),
                  React.createElement('span', { className: 'text-sm leading-7 text-amber-950' },
                    'عواقب بالا را خواندم و حذف را تأیید می‌کنم. رکوردها و لاگ‌ها پاک نمی‌شوند.')
                )
              : null,
            guestRemoveImpact && guestRemoveImpact.canRemove !== false
              ? React.createElement(Textarea, {
                  label: 'علت حذف',
                  name: 'guestRemoveReason',
                  value: guestRemoveReason,
                  maxLength: 500,
                  rows: 4,
                  disabled: guestRemoveBusy,
                  placeholder: 'مثلاً اشتباه در ثبت، یا بازگشت هنرجو به هنرستان مبدأ',
                  onChange: function (v) {
                    setGuestRemoveReason(v);
                    if (guestRemoveError) setGuestRemoveError('');
                  },
                })
              : null,
            guestRemoveError
              ? React.createElement('div', {
                  className: 'rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800',
                  role: 'alert'
                }, guestRemoveError)
              : null
          )
        : null
    ),

    React.createElement(Modal, {
      open: guestModalOpen,
      onClose: function () { setGuestModalOpen(false); },
      title: 'افزودن هنرجوی مهمان برای کارورزی',
      size: 'lg',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, { variant: 'secondary', onClick: function () { setGuestModalOpen(false); } }, 'انصراف'),
        guestLookupResult && React.createElement(Btn, {
          variant: 'primary',
          icon: 'check',
          disabled: guestLookupResult.canAssign === false || !guestResponsibilityAck,
          onClick: handleAssignGuestStudent
        }, 'افزودن هنرجوی مهمان')
      )
    },
      React.createElement('div', { className: 'space-y-5' },
        React.createElement('div', {
          className: 'flex flex-col sm:flex-row sm:items-end gap-3'
        },
          React.createElement('div', { className: 'flex-1 min-w-0' },
            React.createElement(Input, {
              label: 'کد ملی',
              name: 'guestNationalId',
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
              disabled: guestInquiryBusy
            })
          ),
          React.createElement('div', { className: 'sm:pb-0.5 shrink-0' },
            React.createElement(Btn, {
              variant: 'outline',
              icon: guestInquiryBusy ? 'hourglass_top' : 'search',
              disabled: guestInquiryBusy || guestNationalId.length !== 10,
              onClick: handleGuestInquiry,
              className: 'w-full sm:w-auto'
            }, guestInquiryBusy ? 'در حال استعلام…' : 'استعلام هنرجو')
          )
        ),
        guestFormError && React.createElement('div', {
          className: 'rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800',
          role: 'alert'
        }, guestFormError),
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
            className: 'rounded-xl border p-4 ' + cardTone
          },
            React.createElement('div', {
              className: 'flex items-center gap-2 text-sm font-semibold mb-3 ' + titleTone
            },
              React.createElement('span', {
                className: 'material-symbols-outlined text-[20px]',
                'aria-hidden': true
              }, iconName),
              'اطلاعات هنرجو'
            ),
            React.createElement('div', {
              className: 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm ' + bodyTone
            },
              [
                { label: 'نام', value: guestLookupResult.name || '-' },
                { label: 'کد ملی', value: guestLookupResult.nationalId || '-' },
                { label: 'کد هنرجو', value: guestLookupResult.studentCode || '-' },
                { label: 'پایه و رشته', value: (guestLookupResult.grade || '-') + ' - ' + (guestLookupResult.major || '-') },
              ].map(function (item) {
                return React.createElement('div', {
                  key: item.label,
                  className: 'rounded-lg bg-white/60 border border-black/5 px-3 py-2'
                },
                  React.createElement('div', { className: 'text-xs opacity-70 mb-0.5' }, item.label),
                  React.createElement('div', { className: 'font-medium leading-relaxed' }, item.value)
                );
              }),
              React.createElement('div', {
                className: 'sm:col-span-2 rounded-lg bg-white/60 border border-black/5 px-3 py-2'
              },
                React.createElement('div', { className: 'text-xs opacity-70 mb-0.5' }, 'مدرسه مبدا'),
                React.createElement('div', { className: 'font-medium leading-relaxed' },
                  (guestLookupResult.school || '-') + ' (' + (guestLookupResult.province || '-') + ' / ' + (guestLookupResult.region || '-') + ')'
                )
              )
            ),
            guestLookupResult.message && React.createElement('div', {
              className: 'mt-3 text-sm font-medium leading-6 ' + msgTone
            }, guestLookupResult.message)
          );
        })(),
        guestLookupResult && guestLookupResult.canAssign !== false && React.createElement('label', {
          className: 'flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 cursor-pointer'
        },
          React.createElement('input', {
            type: 'checkbox',
            checked: !!guestResponsibilityAck,
            onChange: function (e) {
              setGuestResponsibilityAck(!!e.target.checked);
              if (e.target.checked) setGuestFormError('');
            },
            className: 'mt-1 accent-amber-600 shrink-0'
          }),
          React.createElement('div', { className: 'space-y-1 min-w-0' },
            React.createElement('div', {
              className: 'flex items-center gap-1.5 text-sm font-semibold text-amber-950'
            },
              React.createElement('span', {
                className: 'material-symbols-outlined text-[18px] text-amber-700',
                'aria-hidden': true
              }, 'gavel'),
              'تأیید مسئولیت مدیر'
            ),
            React.createElement('p', {
              className: 'text-sm text-amber-950/90 leading-7'
            }, GUEST_RESPONSIBILITY_ACK_TEXT)
          )
        )
      )
    ),

    React.createElement(Modal, {
      open: locationModalOpen,
      onClose: closeAssignLocationModal,
      title: locationReviseMode
        ? (assignPhase === 'outside'
          ? 'ویرایش محل خارج هنرستان'
          : assignPhase === 'inside'
            ? 'ویرایش محل داخل هنرستان'
            : 'ویرایش نوع محل کارورزی')
        : (assignPhase === 'outside'
        ? 'ثبت محل خارج هنرستان'
        : assignPhase === 'inside'
          ? 'ثبت محل داخل هنرستان'
          : 'انتخاب نوع محل کارورزی'),
      size: (assignPhase === 'outside' || assignPhase === 'inside') ? 'xl' : 'lg',
      footer: (assignPhase === 'outside' || assignPhase === 'inside')
        ? null
        : React.createElement(React.Fragment, null,
            React.createElement(Btn, {
              variant: 'secondary',
              onClick: closeAssignLocationModal,
            }, 'انصراف')
          )
    },
      (function () {
        var target = locationTargetStudent();
        if (!target) {
          return React.createElement('p', { className: 'text-sm text-slate-500' }, 'هنرجو یافت نشد.');
        }
        if (assignPhase === 'scope') {
          return React.createElement('div', { className: 'space-y-4' },
            locationReviseMode && React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900' },
              'ویرایش محل تأییدشده — پس از ذخیره، محل جدید جایگزین می‌شود و همان‌جا نهایی است.'
            ),
            React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700' },
              React.createElement('div', { className: 'font-semibold text-slate-900' }, target.name || 'هنرجو'),
              React.createElement('div', { className: 'mt-1 text-xs text-slate-500' },
                'پایه ' + (target.grade || '—') + ' · ' + (target.major || target.majorTitle || '—')
              )
            ),
            React.createElement('p', { className: 'text-sm text-slate-600' },
              locationReviseMode
                ? 'نوع محل جدید را انتخاب کنید.'
                : 'نوع محل کارورزی را انتخاب کنید. برای هر دو مسیر، اطلاعات پایه هنرجو، ولی و رضایت‌نامه (با فرم خام ستاد) مرحله‌به‌مرحله تأیید می‌شود.'
            ),
            React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-3' },
              React.createElement('button', {
                type: 'button',
                className: 'rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-right hover:border-indigo-400 transition',
                onClick: function () { chooseAssignScope('inside_school'); },
              },
                React.createElement('div', { className: 'text-sm font-bold text-indigo-950' }, 'داخل هنرستان'),
                React.createElement('p', { className: 'text-xs text-indigo-900/80 mt-1 leading-6' },
                  'تأیید اطلاعات پایه و ولی، دانلود فرم خام رضایت‌نامه ستاد، آپلود فایل تکمیل‌شده و بازبینی نهایی.'
                )
              ),
              React.createElement('button', {
                type: 'button',
                className: 'rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-right hover:border-emerald-400 transition',
                onClick: function () { chooseAssignScope('outside_school'); },
              },
                React.createElement('div', { className: 'text-sm font-bold text-emerald-950' }, 'خارج هنرستان'),
                React.createElement('p', { className: 'text-xs text-emerald-900/80 mt-1 leading-6' },
                  'تکمیل فرم کامل مرکز، نشانی، سرپرست، ولی و رضایت‌نامه با همان اعتبارسنجی‌ها.'
                )
              )
            )
          );
        }
        if ((assignPhase === 'inside' || assignPhase === 'outside') && typeof ManualLocationWizard === 'function') {
          var permit = insidePermitState.data;
          var permitBanner = null;
          if (assignPhase === 'inside') {
            permitBanner = insidePermitState.loading
              ? React.createElement('p', { className: 'text-sm text-slate-500 mb-3' }, 'در حال بررسی مجوز داخل هنرستان…')
              : insidePermitState.error
                ? React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 mb-3' }, insidePermitState.error)
                : permit && permit.eligible === false
                  ? React.createElement('div', { className: 'rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 mb-3' },
                      permit.reason || 'مجوز داخل هنرستان برای رشته این هنرجو یافت نشد. می‌توانید همچنان ادامه دهید یا مسیر خارج را انتخاب کنید.')
                  : React.createElement('div', { className: 'rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 mb-3' },
                      'مجوز داخل هنرستان برای رشته هنرجو قابل استفاده است.');
          }
          return React.createElement('div', { className: 'max-h-[75vh] overflow-y-auto -mx-1 px-1 space-y-3' },
            permitBanner,
            React.createElement(ManualLocationWizard, {
              user: target,
              assignMode: {
                enabled: true,
                reviseMode: !!locationReviseMode,
                reason: locationReviseReason,
                registrationId: locationReviseRegistrationId,
                decisionMode: assignPhase === 'inside' ? 'inside_school_classify' : 'standard',
                managerUser: currentUser,
                onComplete: function () { closeAssignLocationModal(); },
                onCancel: function () { setAssignPhase('scope'); },
              },
            })
          );
        }
        return React.createElement('p', { className: 'text-sm text-amber-700' },
          'ویزارد ثبت محل در دسترس نیست. صفحه را تازه کنید.');
      })()
    ),

    React.createElement(Modal, {
      open: !!reviseReasonModal.open,
      onClose: function () {
        if (reviseReasonModal.submitting) return;
        setReviseReasonModal(Object.assign({}, reviseReasonModal, { open: false }));
      },
      title: 'ویرایش محل پس از تأیید',
      size: 'md',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, {
          variant: 'secondary',
          disabled: !!reviseReasonModal.submitting,
          onClick: function () {
            setReviseReasonModal(Object.assign({}, reviseReasonModal, { open: false }));
          },
        }, 'انصراف'),
        React.createElement(Btn, {
          variant: 'primary',
          disabled: !!reviseReasonModal.submitting,
          onClick: confirmReviseReasonAndOpenWizard,
        }, 'ادامه و انتخاب محل جدید')
      ),
    },
      React.createElement('div', { className: 'space-y-3' },
        React.createElement('p', { className: 'text-sm text-slate-600 leading-7' },
          reviseReasonModal.guidance ||
            'با ذخیره، محل جدید جایگزین می‌شود و همان‌جا نهایی است.'
        ),
        React.createElement('div', null,
          React.createElement('label', { className: 'block text-sm font-medium text-slate-700 mb-1' },
            reviseReasonModal.requireReason ? 'علت ویرایش (الزامی)' : 'علت ویرایش'
          ),
          React.createElement('textarea', {
            className: 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[96px]',
            value: reviseReasonModal.reason || '',
            disabled: !!reviseReasonModal.submitting,
            onChange: function (e) {
              setReviseReasonModal(
                Object.assign({}, reviseReasonModal, { reason: e.target.value }),
              );
            },
            placeholder: 'مثلاً: تغییر محل کارورزی به درخواست هنرجو',
          })
        )
      )
    )
  );
}
