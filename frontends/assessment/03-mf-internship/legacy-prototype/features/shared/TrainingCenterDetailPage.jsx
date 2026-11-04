// ===================== TRAINING CENTER DETAIL PAGE =====================
// Redesign Presentation: فقط نقش مدیر واحد (ROLES.MANAGER) — سایر نقش‌ها UI قبلی
// ارزیابی مرکز: فقط q2–q7 (q1 مربوط به بازدید مربی ناظر است، نه خود مرکز)

/** تب داخلی جزئیات مرکز — از query مثل ?tab=experiences */
function resolveCenterDetailTab(hashQuery) {
  var raw = String(
    (hashQuery && (hashQuery.tab || hashQuery.section || hashQuery.view)) || '',
  )
    .trim()
    .toLowerCase();
  if (raw === 'experiences' || raw === 'experience' || raw === 'exp') return 'experiences';
  if (
    raw === 'survey' ||
    raw === 'evaluations' ||
    raw === 'evaluation' ||
    raw === 'assessments' ||
    raw === 'assessment'
  ) {
    return 'survey';
  }
  return 'profile';
}

var CENTER_RELATED_SURVEY_KEYS = {
  q2: true,
  q3: true,
  q4: true,
  q5: true,
  q6: true,
  q7: true,
};

function centerSurveyNormalizeName(value) {
  return String(value == null ? '' : value)
    .trim()
    .replace(/\s+/g, ' ');
}

function centerSurveyScoreTone(avg) {
  var n = Number(avg) || 0;
  if (n >= 3) return { chip: 'bg-emerald-50 text-emerald-800', status: 'مطلوب' };
  if (n >= 2) return { chip: 'bg-amber-50 text-amber-900', status: 'نیازمند توجه' };
  if (n > 0) return { chip: 'bg-rose-50 text-rose-800', status: 'بحرانی' };
  return { chip: 'bg-slate-50 text-slate-700', status: 'بدون داده' };
}

function centerSurveyQuestionIcon(key) {
  var k = String(key || '');
  if (k === 'q2') return 'build';
  if (k === 'q3') return 'verified_user';
  if (k === 'q4') return 'handshake';
  if (k === 'q5') return 'menu_book';
  if (k === 'q6') return 'conversion_path';
  if (k === 'q7') return 'trending_up';
  return '';
}

function centerSurveyOptionTone(value) {
  var v = String(value || '');
  if (v === 'excellent' || v === '3_per_week') return 'bg-emerald-500';
  if (v === 'good' || v === '2_per_week') return 'bg-sky-500';
  if (v === 'average' || v === '1_per_week') return 'bg-amber-500';
  if (v === 'poor' || v === 'not_done') return 'bg-rose-500';
  return 'bg-slate-400';
}

function centerSurveyItemMatchesWorkplace(item, workplace) {
  if (!item || !workplace) return false;
  var regId = String(item.locationRegistrationId || item.location_registration_id || '').trim();
  var sourceId = String(workplace.sourceRegistrationId || '').trim();
  if (sourceId && regId && sourceId === regId) return true;
  var orgName = centerSurveyNormalizeName(item.locationOrgName || item.location_org_name);
  var workplaceName = centerSurveyNormalizeName(workplace.name);
  return !!(orgName && workplaceName && orgName === workplaceName);
}

function TrainingCenterDetailPage({ user }) {
  var display =
    typeof Formatters !== 'undefined' && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === '' ? '—' : String(v);
        };
  var fa =
    typeof Formatters !== 'undefined' && Formatters.toPersianDigits
      ? Formatters.toPersianDigits.bind(Formatters)
      : function (v) {
          return v == null ? '' : String(v);
        };

  var hashQuery = typeof getHashQueryParams === 'function' ? getHashQueryParams() : {};
  var centerId = String(hashQuery.id || hashQuery.centerId || '').trim();
  var isStudent = user && user.role === ROLES.STUDENT;
  var isManager = user && user.role === ROLES.MANAGER;
  var isExpertRole =
    user &&
    [ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].indexOf(user.role) >= 0;
  var isModeratorRole =
    user &&
    [ROLES.MANAGER, ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].indexOf(user.role) >= 0;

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

  var centersWriteAccess =
    typeof resolveLegacyRouteWriteAccess === 'function'
      ? resolveLegacyRouteWriteAccess('centers', user)
      : {
          canWrite:
            typeof legacyCanRenderWriteActions === 'function' &&
            legacyCanRenderWriteActions('centers', user),
          loading: false,
          message: '',
        };
  var experiencesWriteAccess =
    typeof resolveLegacyRouteWriteAccess === 'function'
      ? resolveLegacyRouteWriteAccess('centers-experiences-queue', user)
      : {
          canWrite:
            typeof legacyCanRenderWriteActions === 'function' &&
            (legacyCanRenderWriteActions('centers-experiences-queue', user) ||
              (isManager && legacyCanRenderWriteActions('centers', user))),
          loading: false,
          message: '',
        };
  // تأیید/رد در انتظار: write روی ماژول تجربیات (یا برای مدیر روی بانک مراکز)
  var canWriteReview = !!(
    experiencesWriteAccess &&
    experiencesWriteAccess.canWrite &&
    !experiencesWriteAccess.loading
  );
  if (
    isManager &&
    !canWriteReview &&
    !centersWriteAccess.loading &&
    centersWriteAccess.canWrite
  ) {
    canWriteReview = true;
  }
  var isCentersWriteForbidden = !centersWriteAccess.loading && !centersWriteAccess.canWrite;
  var hasCentersWrite = !isCentersWriteForbidden;
  var writeLoading = !!(centersWriteAccess.loading || experiencesWriteAccess.loading);
  /** null تا پاسخ API؛ سرور با سیاست reviewStages سطح نقش را مشخص می‌کند */
  var [policyCanReview, setPolicyCanReview] = React.useState(null);
  var [policyCanRevoke, setPolicyCanRevoke] = React.useState(null);
  var [canManageCatalog, setCanManageCatalog] = React.useState(isExpertRole);
  var [catalogFormOpen, setCatalogFormOpen] = React.useState(false);
  var [catalogBusy, setCatalogBusy] = React.useState(false);
  var [statusBusy, setStatusBusy] = React.useState(false);
  /** صف بررسی و تأیید/رد درخواست‌های در انتظار — فقط مدیر هنرستان */
  var canReviewQueue =
    isManager && policyCanReview !== false && hasCentersWrite;
  /** حذف از انتشار روی تجربیات تأییدشده — مدیر و کارشناسان */
  var canRevokePublished =
    isModeratorRole && policyCanRevoke !== false && hasCentersWrite;
  /** تب/دکمه‌های تأیید در انتظار — فقط مدیر */
  var canReviewPending = canReviewQueue;
  var canManage =
    canManageCatalog &&
    isExpertRole &&
    hasCentersWrite;

  var [loading, setLoading] = React.useState(true);
  var [error, setError] = React.useState('');
  var [workplace, setWorkplace] = React.useState(null);
  var [approved, setApproved] = React.useState([]);
  var [mine, setMine] = React.useState([]);
  var [pendingReview, setPendingReview] = React.useState([]);
  var [formOpen, setFormOpen] = React.useState(false);
  var [formBody, setFormBody] = React.useState('');
  var [formRating, setFormRating] = React.useState(null);
  var [formErrors, setFormErrors] = React.useState({});
  var [submitting, setSubmitting] = React.useState(false);
  var [formLabels, setFormLabels] = React.useState({
    titleFa: 'تجربه از مرکز کارورزی',
    subtitleFa: 'تجربهٔ خود را بنویسید؛ پس از تأیید مدیر در صفحهٔ مرکز نمایش داده می‌شود.',
  });
  var [policyCanCreate, setPolicyCanCreate] = React.useState(false);
  var [createBlockedMessage, setCreateBlockedMessage] = React.useState('');
  var [editingId, setEditingId] = React.useState('');
  var [experienceTab, setExperienceTab] = React.useState(function () {
    var tab = String(hashQuery.expTab || hashQuery.experienceTab || '').toLowerCase();
    if (isStudent && tab === 'mine') return 'mine';
    if (tab === 'review' || tab === 'pending') return 'review';
    if (tab === 'approved' || tab === 'published') return 'approved';
    return 'approved';
  });
  var [decisionPopup, setDecisionPopup] = React.useState({
    open: false,
    item: null,
    kind: '',
  });
  var [withdrawPopup, setWithdrawPopup] = React.useState({
    open: false,
    item: null,
  });
  var [staffViewItem, setStaffViewItem] = React.useState(null);
  var [busyId, setBusyId] = React.useState('');
  var isManagerRedesign = isManagerUnitCentersBankRedesign(user);
  var isStudentRedesign =
    typeof isStudentCentersBankRedesign === 'function'
      ? isStudentCentersBankRedesign(user)
      : !!(isStudent);
  var isCentersRedesign =
    typeof isCentersBankUiRedesign === 'function'
      ? isCentersBankUiRedesign(user)
      : isManagerRedesign || isStudentRedesign;
  var requestedDetailTab = resolveCenterDetailTab(hashQuery);
  var [detailTab, setDetailTab] = React.useState(requestedDetailTab);
  var [surveyLoading, setSurveyLoading] = React.useState(false);
  var [surveyError, setSurveyError] = React.useState('');
  var [surveyItems, setSurveyItems] = React.useState([]);
  var [surveyCatalog, setSurveyCatalog] = React.useState([]);
  var [selectedCenterSurveyKey, setSelectedCenterSurveyKey] = React.useState('');

  React.useEffect(
    function () {
      var next = requestedDetailTab;
      if (isStudentRedesign && next === 'survey') next = 'profile';
      setDetailTab(next);
    },
    [requestedDetailTab, centerId, isStudentRedesign],
  );

  function selectDetailTab(nextTab) {
    var key =
      nextTab === 'experiences' ? 'experiences' : nextTab === 'survey' ? 'survey' : 'profile';
    if (isStudentRedesign && key === 'survey') key = 'profile';
    setDetailTab(key);
    if (typeof Actions !== 'undefined' && Actions.navigate && centerId) {
      Actions.navigate('centers-detail', { id: centerId, tab: key });
    }
  }

  function loadDetail() {
    if (!centerId || typeof window === 'undefined' || !window.WorkplacesApi) {
      setError('سرویس بانک مراکز در دسترس نیست');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    window.WorkplacesApi.getDetail(centerId)
      .then(function (data) {
        setWorkplace((data && data.workplace) || null);
        var exp = (data && data.experiences) || {};
        setApproved(exp.approved || []);
        setMine(
          (exp.mine || []).filter(function (item) {
            return String((item && item.status) || '').toLowerCase() !== 'withdrawn';
          }),
        );
        setPendingReview(exp.pendingReview || []);
        if (data && data.policy && data.policy.form) {
          setFormLabels({
            titleFa: data.policy.form.titleFa || 'تجربه از مرکز کارورزی',
            subtitleFa:
              data.policy.form.subtitleFa ||
              'تجربهٔ خود را بنویسید؛ پس از تأیید مدیر در صفحهٔ مرکز نمایش داده می‌شود.',
          });
        }
        setPolicyCanCreate(!!(data && data.policy && data.policy.canCreate));
        setPolicyCanReview(
          data && data.policy && typeof data.policy.canReview === 'boolean'
            ? !!data.policy.canReview
            : isManager,
        );
        setPolicyCanRevoke(
          data && data.policy && typeof data.policy.canRevokePublished === 'boolean'
            ? !!data.policy.canRevokePublished
            : isModeratorRole,
        );
        setCanManageCatalog(
          data && data.policy && typeof data.policy.canManage === 'boolean'
            ? !!data.policy.canManage && isExpertRole
            : isExpertRole,
        );
        setCreateBlockedMessage(
          (data && data.policy && data.policy.createBlockedMessage) || '',
        );
      })
      .catch(function (err) {
        setError((err && err.message) || 'خطا در بارگذاری جزئیات مرکز');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(
    function () {
      loadDetail();
    },
    [centerId],
  );

  React.useEffect(
    function () {
      if (!isManagerRedesign || !workplace) {
        setSurveyItems([]);
        setSurveyCatalog([]);
        setSurveyError('');
        setSurveyLoading(false);
        return;
      }
      if (typeof window === 'undefined' || !window.CourseSurveysApi) {
        setSurveyError('سرویس نتایج نظرسنجی در دسترس نیست');
        setSurveyItems([]);
        setSurveyCatalog([]);
        setSurveyLoading(false);
        return;
      }
      var cancelled = false;
      setSurveyLoading(true);
      setSurveyError('');
      // Prefer server-side filter when workplace is linked to a location registration;
      // client still re-matches (id + name) so orphan/unlinked centers stay correct.
      var surveyFilters = {};
      var sourceRegId = String((workplace && workplace.sourceRegistrationId) || '').trim();
      if (sourceRegId) surveyFilters.locationRegistrationId = sourceRegId;
      window.CourseSurveysApi.listResults(surveyFilters)
        .then(function (data) {
          if (cancelled) return;
          setSurveyItems((data && data.items) || []);
          setSurveyCatalog((data && data.catalog) || []);
        })
        .catch(function (err) {
          if (cancelled) return;
          setSurveyError((err && err.message) || 'خطا در بارگذاری ارزیابی هنرجویان');
          setSurveyItems([]);
          setSurveyCatalog([]);
        })
        .finally(function () {
          if (!cancelled) setSurveyLoading(false);
        });
      return function () {
        cancelled = true;
      };
    },
    [isManagerRedesign, workplace && workplace.id, workplace && workplace.name, workplace && workplace.sourceRegistrationId],
  );

  var activeMine = React.useMemo(
    function () {
      return (mine || []).find(function (item) {
        var s = String(item.status || '').toLowerCase();
        return s === 'draft' || s === 'pending_review' || s === 'approved';
      });
    },
    [mine],
  );

  React.useEffect(
    function () {
      if (!isStudent || loading) return;
      if (String(hashQuery.openExperience || '') !== '1') return;
      if (!policyCanCreate || activeMine) return;
      setExperienceTab('mine');
      setFormOpen(true);
    },
    [isStudent, loading, policyCanCreate, activeMine, hashQuery.openExperience],
  );

  var draftMine = React.useMemo(
    function () {
      return (mine || []).find(function (item) {
        return String(item.status || '').toLowerCase() === 'draft';
      });
    },
    [mine],
  );

  var canCreateNew = isStudent && policyCanCreate && !activeMine;

  var centerSurveyAnalytics = React.useMemo(
    function () {
      if (!isManagerRedesign || !workplace) {
        return { respondentCount: 0, overallAvg: 0, averages: [], distributions: [] };
      }
      var matched = (surveyItems || []).filter(function (item) {
        return centerSurveyItemMatchesWorkplace(item, workplace);
      });
      var catalog =
        (surveyCatalog && surveyCatalog.length
          ? surveyCatalog
          : typeof SURVEY_QUESTIONS !== 'undefined'
            ? SURVEY_QUESTIONS
            : []) || [];
      var questions = catalog.filter(function (q) {
        return q && CENTER_RELATED_SURVEY_KEYS[String(q.key)];
      });
      var SCORE = {
        excellent: 4,
        good: 3,
        average: 2,
        poor: 1,
      };
      function answersOf(item) {
        if (item.answers && typeof item.answers === 'object') return item.answers;
        var out = {};
        (item.responses || []).forEach(function (r) {
          if (r && r.key && r.answer) out[r.key] = r.answer;
        });
        return out;
      }
      if (!matched.length || !questions.length) {
        return { respondentCount: matched.length, overallAvg: 0, averages: [], distributions: [] };
      }
      var averages = questions.map(function (q) {
        var vals = matched.map(function (item) {
          return SCORE[String(answersOf(item)[q.key] || '').trim()] || 0;
        });
        var avg =
          vals.reduce(function (a, b) {
            return a + b;
          }, 0) / vals.length;
        return {
          key: q.key,
          label: q.label,
          avg: Math.round(avg * 10) / 10,
          pct: Math.round((avg / 4) * 100),
        };
      });
      var overallAvg =
        averages.length === 0
          ? 0
          : Math.round(
              (averages.reduce(function (a, b) {
                return a + Number(b.avg || 0);
              }, 0) /
                averages.length) *
                10,
            ) / 10;
      var distributions = questions.map(function (q) {
        var counts = {};
        (q.options || []).forEach(function (o) {
          counts[o.value] = 0;
        });
        matched.forEach(function (item) {
          var ans = String(answersOf(item)[q.key] || '').trim();
          if (!ans) return;
          counts[ans] = (counts[ans] || 0) + 1;
        });
        var avgItem = averages.find(function (a) {
          return a.key === q.key;
        });
        return {
          key: q.key,
          label: q.label,
          avg: avgItem ? avgItem.avg : 0,
          pct: avgItem ? avgItem.pct : 0,
          options: (q.options || []).map(function (o) {
            var count = counts[o.value] || 0;
            return {
              value: o.value,
              label: o.label,
              count: count,
              pct: Math.round((count / matched.length) * 100),
            };
          }),
        };
      });
      return {
        respondentCount: matched.length,
        overallAvg: overallAvg,
        averages: averages,
        distributions: distributions,
      };
    },
    [isManagerRedesign, workplace, surveyItems, surveyCatalog],
  );

  React.useEffect(
    function () {
      var avgs = centerSurveyAnalytics.averages || [];
      if (!avgs.length) {
        setSelectedCenterSurveyKey('');
        return;
      }
      setSelectedCenterSurveyKey(function (prev) {
        var stillValid = avgs.some(function (a) {
          return String(a.key) === String(prev);
        });
        return stillValid ? prev : avgs[0].key;
      });
    },
    [centerSurveyAnalytics.averages],
  );

  function statusChip(status) {
    var s = String(status || '').toLowerCase();
    if (s === 'approved') {
      return React.createElement(Badge, { variant: 'success' }, 'منتشرشده');
    }
    if (s === 'pending_review') {
      return React.createElement(Badge, { variant: 'warning' }, 'در انتظار تأیید');
    }
    if (s === 'rejected') {
      return React.createElement(Badge, { variant: 'danger' }, 'ردشده');
    }
    return React.createElement(Badge, { variant: 'default' }, 'پیش‌نویس');
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId('');
    setFormBody('');
    setFormRating(null);
    setFormErrors({});
  }

  function openCreateForm() {
    if (!canCreateNew) {
      if (draftMine) {
        openEditForm(draftMine);
        return;
      }
      if (activeMine) {
        Actions.showToast('برای این مرکز قبلاً تجربه‌ای فعال ثبت کرده‌اید', 'warning');
        return;
      }
      Actions.showToast(
        createBlockedMessage || 'امکان ثبت تجربه برای این مرکز وجود ندارد.',
        'warning',
      );
      return;
    }
    setEditingId('');
    setFormBody('');
    setFormRating(null);
    setFormErrors({});
    setFormOpen(true);
  }

  function openEditForm(item) {
    setEditingId(item.id);
    setFormBody(item.body || '');
    setFormRating(item.rating != null ? Number(item.rating) : null);
    setFormErrors({});
    setFormOpen(true);
  }

  function submitExperience(action) {
    if (!window.WorkplacesApi || !centerId) return;
    var errs = {};
    if (action === 'SUBMIT' && !String(formBody || '').trim()) {
      errs.body = 'متن تجربه الزامی است';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length) return;

    var payload = {
      body: formBody,
      rating: formRating != null ? Number(formRating) : undefined,
      action: action,
    };
    setSubmitting(true);
    var promise = editingId
      ? window.WorkplacesApi.updateExperience(editingId, payload)
      : window.WorkplacesApi.createExperience(centerId, payload);
    promise
      .then(function () {
        Actions.showToast(
          action === 'SAVE_DRAFT' ? 'پیش‌نویس ذخیره شد' : 'تجربه برای بررسی مدیر ارسال شد',
          'success',
        );
        closeForm();
        loadDetail();
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'ثبت تجربه ناموفق بود', 'error');
      })
      .finally(function () {
        setSubmitting(false);
      });
  }

  function openDecision(item, kind) {
    if (writeLoading) {
      Actions.showToast('در حال بررسی دسترسی…', 'info');
      return;
    }
    var isRevokeApproved =
      kind === 'REJECT' && String(item && item.status || '').toLowerCase() === 'approved';
    if (isRevokeApproved) {
      if (!hasCentersWrite) {
        Actions.showToast(
          (centersWriteAccess && centersWriteAccess.message) || 'دسترسی فقط‌خواندنی است',
          'warning',
        );
        return;
      }
    } else if (!canWriteReview) {
      Actions.showToast(
        (experiencesWriteAccess && experiencesWriteAccess.message) || 'دسترسی فقط‌خواندنی است',
        'warning',
      );
      return;
    }
    if (!window.WorkplacesApi || typeof window.WorkplacesApi.openExperience !== 'function') {
      Actions.showToast('باز کردن تجربه در این نسخه در دسترس نیست.', 'error');
      return;
    }
    setBusyId(item.id);
    window.WorkplacesApi.openExperience(item.id)
      .then(function (full) {
        setDecisionPopup({ open: true, item: full || item, kind: kind });
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'بارگذاری تجربه ناموفق بود.', 'error');
        loadDetail();
      })
      .finally(function () {
        setBusyId('');
      });
  }

  function closeDecision() {
    if (busyId) return;
    setDecisionPopup({ open: false, item: null, kind: '' });
  }

  function submitDecision() {
    var item = decisionPopup.item;
    var decision = decisionPopup.kind;
    if (!item || !decision || !window.WorkplacesApi) return;
    var wasApproved = String(item.status || '').toLowerCase() === 'approved';
    var isRevokeApproved = decision === 'REJECT' && wasApproved;
    if (isRevokeApproved) {
      if (!hasCentersWrite) {
        Actions.showToast('دسترسی فقط‌خواندنی است', 'warning');
        return;
      }
    } else if (!canWriteReview) {
      Actions.showToast('دسترسی فقط‌خواندنی است', 'warning');
      return;
    }
    setBusyId(item.id);
    window.WorkplacesApi.decideExperience(item.id, { decision: decision })
      .then(function () {
        var message =
          decision === 'APPROVE'
            ? 'تجربه تأیید و منتشر شد'
            : wasApproved
              ? 'تجربه از انتشار حذف شد'
              : 'تجربه رد شد';
        Actions.showToast(message, 'success');
        setDecisionPopup({ open: false, item: null, kind: '' });
        setExperienceTab(decision === 'APPROVE' ? 'approved' : wasApproved ? 'approved' : 'review');
        loadDetail();
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'ثبت تصمیم ناموفق بود', 'error');
      })
      .finally(function () {
        setBusyId('');
      });
  }

  function openWithdraw(item) {
    if (!item || item.canWithdraw !== true) {
      Actions.showToast('این تجربه دیگر قابل حذف نیست.', 'warning');
      return;
    }
    setWithdrawPopup({ open: true, item: item });
  }

  function closeWithdraw() {
    if (busyId) return;
    setWithdrawPopup({ open: false, item: null });
  }

  function submitWithdraw() {
    var item = withdrawPopup.item;
    if (!item || !window.WorkplacesApi || typeof window.WorkplacesApi.withdrawExperience !== 'function') {
      return;
    }
    setBusyId(item.id);
    window.WorkplacesApi.withdrawExperience(item.id)
      .then(function () {
        Actions.showToast('تجربه حذف شد.', 'success');
        setWithdrawPopup({ open: false, item: null });
        loadDetail();
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'حذف تجربه ناموفق بود.', 'error');
        loadDetail();
      })
      .finally(function () {
        setBusyId('');
      });
  }

  function detailFieldCell(label, value, key) {
    if (isManagerRedesign) {
      return React.createElement(
        'div',
        { key: key || label, className: 'min-w-0 py-1.5' },
        React.createElement('div', { className: 'text-[11px] font-medium text-slate-500' }, label),
        React.createElement(
          'div',
          { className: 'mt-0.5 break-words text-sm font-semibold text-slate-800' },
          value == null || value === '' ? '—' : value,
        ),
      );
    }
    return React.createElement(
      'div',
      { key: key || label, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2' },
      React.createElement('div', { className: 'mb-1 text-xs text-slate-500' }, label),
      React.createElement(
        'div',
        { className: 'break-words text-sm font-semibold text-slate-800' },
        value == null || value === '' ? '—' : value,
      ),
    );
  }

  function detailFieldWide(label, value, key) {
    if (isManagerRedesign) {
      return React.createElement(
        'div',
        { key: key || label, className: 'min-w-0 py-1.5 sm:col-span-2' },
        React.createElement('div', { className: 'text-[11px] font-medium text-slate-500' }, label),
        React.createElement(
          'div',
          { className: 'mt-0.5 break-words text-sm font-medium leading-relaxed text-slate-800' },
          value == null || value === '' ? '—' : value,
        ),
      );
    }
    return React.createElement(
      'div',
      { key: key || label, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 sm:col-span-2' },
      React.createElement('div', { className: 'mb-1 text-xs text-slate-500' }, label),
      React.createElement(
        'div',
        { className: 'break-words text-sm font-medium leading-relaxed text-slate-800' },
        value == null || value === '' ? '—' : value,
      ),
    );
  }

  function renderDetailSection(section) {
    if (isManagerRedesign) {
      var sectionKey = String(section.key || '');
      var identity =
        sectionKey === 'center-survey'
          ? {
              shell: 'border-sky-200/70 bg-sky-50/25',
              header: 'border-b border-sky-100/80 bg-sky-50/40 px-4 py-2.5',
              icon: section.icon || 'bar_chart',
              iconWrap: 'bg-sky-100/80 text-sky-800',
            }
          : sectionKey === 'experiences'
            ? {
                shell: 'border-violet-200/60 bg-white',
                header: 'border-b border-violet-100/80 bg-violet-50/30 px-4 py-2.5',
                icon: section.icon || 'forum',
                iconWrap: 'bg-violet-100/70 text-violet-800',
              }
            : {
                shell: 'border-slate-200 bg-white',
                header: 'border-b border-slate-100 px-4 py-2.5',
                icon: section.icon || 'apartment',
                iconWrap: 'bg-slate-100 text-slate-600',
              };
      return React.createElement(
        'div',
        {
          key: section.key,
          className: 'overflow-hidden rounded-xl border ' + identity.shell,
        },
        React.createElement(
          'div',
          { className: 'flex items-start justify-between gap-3 ' + identity.header },
          React.createElement(
            'div',
            { className: 'flex min-w-0 flex-1 items-start gap-2.5' },
            React.createElement(
              'span',
              {
                className:
                  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ' +
                  identity.iconWrap,
                'aria-hidden': 'true',
              },
              React.createElement(
                'span',
                { className: 'material-symbols-outlined text-[18px] leading-none' },
                identity.icon,
              ),
            ),
            React.createElement(
              'div',
              { className: 'min-w-0 flex-1' },
              React.createElement('h2', { className: 'text-sm font-bold text-slate-900' }, section.title),
              section.subtitle
                ? React.createElement(
                    'p',
                    { className: 'mt-0.5 text-[11px] leading-5 text-slate-500' },
                    section.subtitle,
                  )
                : null,
            ),
          ),
          section.actions || null,
        ),
        section.body
          ? React.createElement('div', { className: 'px-4 py-3' }, section.body)
          : React.createElement(
              'div',
              { className: 'grid grid-cols-1 gap-x-6 gap-y-1 px-4 py-2 sm:grid-cols-2 divide-y divide-slate-50 sm:divide-y-0' },
              (section.fields || []).map(function (field) {
                if (field.wide) return detailFieldWide(field.label, field.value, field.key || field.label);
                return detailFieldCell(field.label, field.value, field.key || field.label);
              }),
            ),
      );
    }
    return React.createElement(
      'div',
      {
        key: section.key,
        className: 'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm',
      },
      React.createElement(
        'div',
        { className: 'flex items-start gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3' },
        React.createElement(
          'span',
          {
            className:
              'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-blue-700 shadow-sm',
          },
          React.createElement(
            'span',
            { className: 'material-symbols-outlined text-[20px] leading-none' },
            section.icon,
          ),
        ),
        React.createElement(
          'div',
          { className: 'min-w-0 flex-1' },
          React.createElement('h2', { className: 'text-sm font-bold text-slate-900' }, section.title),
          section.subtitle
            ? React.createElement(
                'p',
                { className: 'mt-0.5 text-xs leading-6 text-slate-500' },
                section.subtitle,
              )
            : null,
        ),
        section.actions || null,
      ),
      section.body
        ? React.createElement('div', { className: 'p-4' }, section.body)
        : React.createElement(
            'div',
            { className: 'grid grid-cols-1 gap-3 p-4 sm:grid-cols-2' },
            (section.fields || []).map(function (field) {
              if (field.wide) return detailFieldWide(field.label, field.value, field.key || field.label);
              return detailFieldCell(field.label, field.value, field.key || field.label);
            }),
          ),
    );
  }

  function formatDateTime(value) {
    if (value == null || value === '') return '—';
    if (typeof Formatters !== 'undefined' && Formatters.displayValue) {
      return Formatters.displayValue(value, { kind: 'datetime' });
    }
    return String(value);
  }

  function periodEntryLabel(item) {
    var parts = [];
    if (item.studentPeriodTypeLabel) parts.push(item.studentPeriodTypeLabel);
    else if (item.studentPeriodType) parts.push(String(item.studentPeriodType));
    if (item.studentAcademicYear) parts.push('سال ' + fa(item.studentAcademicYear));
    return parts.length ? parts.join(' · ') : '—';
  }

  function metaTile(label, value, opts) {
    var options = opts || {};
    return React.createElement(
      'div',
      { className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2' },
      React.createElement('div', { className: 'text-[10px] text-slate-500' }, label),
      React.createElement(
        'div',
        {
          className:
            'mt-0.5 text-xs font-semibold text-slate-800 ' +
            (options.wrap ? 'break-words whitespace-normal' : 'truncate'),
        },
        value,
      ),
    );
  }

  function renderExperienceCard(item, opts) {
    var options = opts || {};
    var dateLabel = formatDateTime(
      String(item.status || '').toLowerCase() === 'pending_review'
        ? item.updatedAt || item.createdAt
        : item.reviewedAt || item.createdAt,
    );
    var dateTitle =
      String(item.status || '').toLowerCase() === 'approved' ||
      String(item.status || '').toLowerCase() === 'rejected'
        ? 'تاریخ بررسی'
        : String(item.status || '').toLowerCase() === 'pending_review'
          ? 'تاریخ ارسال'
          : 'تاریخ ثبت';
    return React.createElement(
      'div',
      {
        key: item.id,
        className: 'rounded-xl border border-[var(--border)] bg-white p-4 shadow-sm',
      },
      React.createElement(
        'div',
        { className: 'mb-2 flex flex-wrap items-center justify-between gap-2' },
        React.createElement(
          'div',
          { className: 'flex min-w-0 items-center gap-2' },
          React.createElement(
            'span',
            {
              className:
                'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-700 ring-1 ring-sky-100',
            },
            React.createElement('span', { className: 'material-symbols-outlined text-base' }, 'person'),
          ),
            React.createElement(
              'div',
              { className: 'min-w-0' },
              React.createElement(
                'span',
                { className: 'block truncate font-semibold text-slate-800' },
                display(item.studentName || 'هنرجو'),
              ),
              !options.showAuthor
                ? React.createElement('div', { className: 'mt-1' }, statusChip(item.status))
                : null,
            ),
        ),
        React.createElement(
          'div',
          { className: 'flex flex-wrap items-center gap-2' },
          item.rating != null
            ? React.createElement(Stars, {
                rating: Number(item.rating),
                showValue: false,
              })
            : null,
          options.allowEditDraft && String(item.status).toLowerCase() === 'draft'
            ? React.createElement(
                Btn,
                {
                  size: 'sm',
                  variant: 'secondary',
                  icon: 'edit',
                  onClick: function () {
                    openEditForm(item);
                  },
                },
                'ویرایش',
              )
            : null,
          options.allowEditDraft && item.canWithdraw === true
            ? React.createElement(
                Btn,
                {
                  size: 'sm',
                  variant: 'danger',
                  icon: 'delete',
                  disabled: !!busyId,
                  onClick: function () {
                    openWithdraw(item);
                  },
                },
                'حذف',
              )
            : null,
        ),
      ),
      React.createElement(
        'div',
        { className: 'mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4' },
        metaTile(dateTitle, dateLabel),
        metaTile('دوره ورود به محل', periodEntryLabel(item)),
        metaTile(
          'رشته',
          display(item.studentMajorLabel || item.studentMajorTitle || item.studentMajor || '—'),
          { wrap: true },
        ),
        metaTile('پایه', display(item.studentGrade || '—')),
      ),
      React.createElement(
        options.allowReview ? 'div' : 'p',
        options.allowReview
          ? { className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm leading-6 text-slate-600' }
          : { className: 'text-sm leading-7 text-slate-700 whitespace-pre-wrap' },
        options.allowReview
          ? 'متن تجربه در فهرست بررسی نیست؛ برای خواندن، «مشاهده تجربه» را بزنید.'
          : display(item.body || '—'),
      ),
      options.allowReview
        ? React.createElement(
            'div',
            { className: 'mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3' },
            React.createElement(
              Btn,
              {
                size: 'sm',
                variant: 'secondary',
                icon: 'visibility',
                disabled: !!busyId,
                onClick: function () {
                  if (!window.WorkplacesApi || typeof window.WorkplacesApi.openExperience !== 'function') return;
                  setBusyId(item.id);
                  window.WorkplacesApi.openExperience(item.id)
                    .then(function (full) {
                      setStaffViewItem(full || item);
                    })
                    .catch(function (err) {
                      Actions.showToast((err && err.message) || 'بارگذاری تجربه ناموفق بود.', 'error');
                      loadDetail();
                    })
                    .finally(function () {
                      setBusyId('');
                    });
                },
              },
              busyId === item.id ? '…' : 'مشاهده تجربه',
            ),
            React.createElement(
              Btn,
              {
                size: 'sm',
                variant: 'danger',
                icon: 'close',
                disabled: !!busyId || (!canWriteReview && !writeLoading),
                title:
                  !canWriteReview && !writeLoading
                    ? (experiencesWriteAccess && experiencesWriteAccess.message) || 'فقط مشاهده'
                    : null,
                onClick: function () {
                  openDecision(item, 'REJECT');
                },
              },
              busyId === item.id ? '…' : 'رد',
            ),
            React.createElement(
              Btn,
              {
                size: 'sm',
                icon: 'check',
                disabled: !!busyId || (!canWriteReview && !writeLoading),
                title:
                  !canWriteReview && !writeLoading
                    ? (experiencesWriteAccess && experiencesWriteAccess.message) || 'فقط مشاهده'
                    : null,
                onClick: function () {
                  openDecision(item, 'APPROVE');
                },
              },
              busyId === item.id ? '…' : 'تأیید و انتشار',
            ),
          )
        : null,
      options.allowRevoke && String(item.status || '').toLowerCase() === 'approved'
        ? React.createElement(
            'div',
            { className: 'mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3' },
            React.createElement(
              Btn,
              {
                size: 'sm',
                variant: 'danger',
                icon: 'visibility_off',
                disabled: !!busyId || (!hasCentersWrite && !writeLoading),
                title:
                  !hasCentersWrite && !writeLoading
                    ? (centersWriteAccess && centersWriteAccess.message) || 'فقط مشاهده'
                    : null,
                onClick: function () {
                  openDecision(item, 'REJECT');
                },
              },
              busyId === item.id ? '…' : 'حذف از انتشار',
            ),
          )
        : null,
    );
  }

  function renderDecisionModal() {
    if (!decisionPopup.open || !decisionPopup.item || typeof Modal !== 'function') return null;
    var isReject = decisionPopup.kind === 'REJECT';
    var item = decisionPopup.item;
    var isRevoke = isReject && String(item.status || '').toLowerCase() === 'approved';
    return React.createElement(
      Modal,
      {
        open: true,
        onClose: closeDecision,
        title: isRevoke ? 'حذف از انتشار' : isReject ? 'رد تجربه' : 'تأیید و انتشار تجربه',
        size: 'md',
        footer: React.createElement(
          React.Fragment,
          null,
          React.createElement(
            Btn,
            { variant: 'secondary', disabled: !!busyId, onClick: closeDecision },
            'انصراف',
          ),
          React.createElement(
            Btn,
            {
              variant: isReject ? 'danger' : 'primary',
              icon: isReject ? 'close' : 'check',
              disabled: !!busyId,
              onClick: submitDecision,
            },
            busyId ? '…' : isRevoke ? 'حذف از انتشار' : isReject ? 'ثبت رد' : 'تأیید و انتشار',
          ),
        ),
      },
      React.createElement(
        'div',
        { className: 'space-y-3' },
        React.createElement(
          'div',
          { className: 'rounded-xl border border-[var(--border)] bg-slate-50/80 px-3 py-3' },
          React.createElement(
            'p',
            { className: 'text-sm font-semibold text-slate-800' },
            display(item.studentName || 'هنرجو'),
          ),
          React.createElement(
            'p',
            { className: 'mt-0.5 text-xs text-slate-500' },
            periodEntryLabel(item) !== '—'
              ? 'دوره ورود: ' + periodEntryLabel(item)
              : 'دوره ورود به محل ثبت نشده',
          ),
          React.createElement(
            'p',
            { className: 'mt-0.5 text-[11px] tabular-nums text-slate-500' },
            'ارسال: ' + formatDateTime(item.updatedAt || item.createdAt),
          ),
          React.createElement(
            'p',
            { className: 'mt-2 text-sm leading-7 text-slate-700 whitespace-pre-wrap' },
            display(item.body || '—'),
          ),
          item.rating != null
            ? React.createElement(
                'div',
                { className: 'mt-2' },
                React.createElement(Stars, { rating: Number(item.rating), showValue: false }),
              )
            : null,
        ),
        React.createElement(
          'p',
          { className: 'text-[11px] ' + (isReject ? 'text-rose-600' : 'text-emerald-700') },
          isRevoke
            ? 'این تجربه از انتشار خارج می‌شود و دیگر در صفحهٔ مرکز دیده نمی‌شود.'
            : isReject
              ? 'با رد، تجربه در صفحهٔ مرکز منتشر نمی‌شود.'
              : 'با تأیید، تجربه در تب تجربیات هنرجویان همین مرکز نمایش داده می‌شود.',
        ),
      ),
    );
  }

  function renderWithdrawModal() {
    if (!withdrawPopup.open || !withdrawPopup.item || typeof Modal !== 'function') return null;
    var item = withdrawPopup.item;
    return React.createElement(
      Modal,
      {
        open: true,
        onClose: closeWithdraw,
        title: 'حذف تجربه',
        size: 'md',
        footer: React.createElement(
          React.Fragment,
          null,
          React.createElement(Btn, { variant: 'secondary', disabled: !!busyId, onClick: closeWithdraw }, 'انصراف'),
          React.createElement(
            Btn,
            {
              variant: 'danger',
              icon: 'delete',
              disabled: !!busyId,
              onClick: submitWithdraw,
            },
            busyId ? 'در حال حذف…' : 'حذف تجربه',
          ),
        ),
      },
      React.createElement(
        'p',
        { className: 'text-sm leading-7 text-slate-700' },
        'پس از حذف، این تجربه برای شما و مدیر هنرستان نمایش داده نمی‌شود.',
      ),
    );
  }

  function renderStaffViewModal() {
    if (!staffViewItem || typeof Modal !== 'function') return null;
    return React.createElement(
      Modal,
      {
        open: true,
        onClose: function () {
          setStaffViewItem(null);
        },
        title: display(staffViewItem.studentName || 'تجربه'),
        size: 'lg',
        footer: React.createElement(
          Btn,
          {
            variant: 'secondary',
            onClick: function () {
              setStaffViewItem(null);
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
          staffViewItem.publishLabel || 'در انتظار بررسی',
        ),
        staffViewItem.rating != null
          ? React.createElement(
              'p',
              { className: 'text-sm font-semibold text-slate-700' },
              'امتیاز: ' + display(staffViewItem.rating) + ' از ۵',
            )
          : null,
        React.createElement(
          'p',
          { className: 'whitespace-pre-wrap text-sm leading-7 text-slate-800' },
          display(staffViewItem.body || 'متنی ثبت نشده است.'),
        ),
      ),
    );
  }

  function renderFormModal() {
    if (typeof Modal !== 'function') return null;
    return React.createElement(
      Modal,
      {
        open: formOpen,
        onClose: function () {
          if (!submitting) closeForm();
        },
        title: editingId ? 'ویرایش پیش‌نویس تجربه' : formLabels.titleFa,
        size: 'lg',
        footer: React.createElement(
          React.Fragment,
          null,
          React.createElement(
            Btn,
            {
              variant: 'secondary',
              disabled: submitting,
              onClick: closeForm,
            },
            'انصراف',
          ),
          React.createElement(
            Btn,
            {
              variant: 'secondary',
              icon: 'save',
              disabled: submitting,
              onClick: function () {
                submitExperience('SAVE_DRAFT');
              },
            },
            submitting ? '…' : 'ذخیره پیش‌نویس',
          ),
          React.createElement(
            Btn,
            {
              icon: 'send',
              disabled: submitting,
              onClick: function () {
                submitExperience('SUBMIT');
              },
            },
            submitting ? '…' : 'ارسال برای تأیید',
          ),
        ),
      },
      React.createElement(
        'div',
        { className: 'space-y-5' },
        React.createElement(
          'p',
          { className: 'text-sm leading-6 text-slate-500' },
          formLabels.subtitleFa,
        ),
        React.createElement(Textarea, {
          label: 'متن تجربه',
          name: 'experienceBody',
          value: formBody,
          onChange: function (v) {
            setFormBody(v);
            if (formErrors.body) setFormErrors({});
          },
          rows: 5,
          maxLength: 2000,
          required: true,
          error: formErrors.body,
          placeholder: 'تجربهٔ خود از این مرکز را بنویسید…',
        }),
        React.createElement(
          'div',
          { className: 'space-y-2' },
          React.createElement(
            'label',
            { className: 'block text-sm font-semibold text-slate-700' },
            'امتیاز شما (اختیاری)',
          ),
          React.createElement(
            'div',
            {
              className:
                'rounded-xl border border-[var(--border)] bg-slate-50/70 px-4 py-3',
            },
            React.createElement(Stars, {
              rating: formRating,
              onRate: function (value) {
                setFormRating(value);
              },
            }),
          ),
          React.createElement(
            'p',
            { className: 'text-[11px] text-slate-400' },
            'برای حذف امتیاز، دوباره همان ستاره را بزنید. این امتیاز، امتیاز مرکز است و پس از تأیید مدیر در میانگین مرکز می‌آید.',
          ),
        ),
      ),
    );
  }

  if (loading) {
    return React.createElement(
      'div',
      { className: 'fade-in flex min-h-[40vh] items-center justify-center text-slate-500' },
      'در حال بارگذاری…',
    );
  }

  function renderPageHeader(title, subtitle, actions) {
    if (isCentersRedesign) {
      return React.createElement(
        'div',
        { className: 'space-y-2' },
        React.createElement(
          Btn,
          {
            size: 'sm',
            variant: 'ghost',
            icon: 'arrow_forward',
            onClick: function () {
              Actions.navigate('centers');
            },
          },
          'بازگشت به بانک مراکز',
        ),
        React.createElement(
          'div',
          { className: 'flex flex-wrap items-start justify-between gap-3' },
          React.createElement(
            'div',
            { className: 'min-w-0 flex-1' },
            React.createElement('h1', { className: 'text-xl font-bold leading-snug text-slate-900' }, title),
            subtitle
              ? React.createElement('p', { className: 'mt-0.5 text-xs text-slate-500' }, subtitle)
              : null,
          ),
          actions || null,
        ),
      );
    }
    return React.createElement(
      'div',
      {
        className:
          'overflow-hidden rounded-2xl border border-sky-100 bg-gradient-to-l from-sky-50 via-white to-white p-5 shadow-sm',
      },
      React.createElement(
        Btn,
        {
          size: 'sm',
          variant: 'ghost',
          icon: 'arrow_forward',
          onClick: function () {
            Actions.navigate('centers');
          },
        },
        'بازگشت به بانک مراکز',
      ),
      React.createElement(
        'div',
        { className: 'mt-3 flex flex-wrap items-start justify-between gap-3' },
        React.createElement(
          'div',
          { className: 'min-w-0 flex-1' },
          React.createElement('h1', { className: 'text-2xl font-bold leading-snug text-slate-900' }, title),
          subtitle
            ? React.createElement('p', { className: 'mt-1 text-sm text-slate-500' }, subtitle)
            : null,
        ),
        actions || null,
      ),
    );
  }

  if (error || !workplace) {
    return React.createElement(
      'div',
      { className: 'fade-in space-y-4' },
      renderPageHeader('جزئیات مرکز', null, null),
      React.createElement(Card, {
        state: 'error',
        stateTitle: 'مرکز یافت نشد',
        stateMessage: error || 'شناسه مرکز نامعتبر است.',
        stateAction: React.createElement(
          Btn,
          {
            variant: 'secondary',
            onClick: function () {
              Actions.navigate('centers');
            },
          },
          'بازگشت',
        ),
      }),
    );
  }

  var orgTypeFa = workplace.orgType === 'private' ? 'خصوصی' : 'دولتی';
  var locationLine =
    (workplace.province || '') + (workplace.region ? ' — ' + workplace.region : '');
  var publishedCount =
    workplace.approvedExperienceCount != null ? workplace.approvedExperienceCount : approved.length;

  var workplaceFields = [
    { label: 'نوع مرکز', value: orgTypeFa },
    { label: 'حوزه فعالیت', value: display(workplace.activityField || '—') },
    { label: 'استان / منطقه', value: display(locationLine || '—') },
    {
      label: 'امتیاز مرکز',
      value:
        workplace.averageRating != null
          ? React.createElement(Stars, {
              rating: workplace.averageRating,
              total: workplace.totalRatings || 0,
            })
          : 'بدون امتیاز',
    },
    {
      label: 'تجربیات منتشرشده',
      value: fa(publishedCount) + ' مورد',
    },
    { label: 'آدرس', value: display(workplace.address || '—'), wide: true, key: 'address' },
  ];

  function managerProfileFact(label, value, key) {
    return React.createElement(
      'div',
      { key: key || label, className: 'min-w-0' },
      React.createElement('div', { className: 'text-[11px] font-medium text-slate-500' }, label),
      React.createElement(
        'div',
        { className: 'mt-0.5 break-words text-sm font-semibold leading-6 text-slate-800' },
        value == null || value === '' ? '—' : value,
      ),
    );
  }

  var managerWorkplaceBody = null;
  if (isManagerRedesign) {
    managerWorkplaceBody = React.createElement(
      'div',
      {
        className:
          'overflow-hidden rounded-xl border border-slate-200 bg-white',
      },
      React.createElement(
        'div',
        { className: 'border-b border-slate-100 px-4 py-2.5' },
        React.createElement('h2', { className: 'text-sm font-bold text-slate-900' }, 'مشخصات مرکز'),
        React.createElement(
          'p',
          { className: 'mt-0.5 text-[11px] leading-5 text-slate-500' },
          'اطلاعات ثبت‌شده در بانک مراکز کارآموزی',
        ),
      ),
      React.createElement(
        'div',
        { className: 'grid grid-cols-2 gap-x-6 gap-y-3.5 px-4 py-3 lg:grid-cols-4' },
        managerProfileFact('نوع مرکز', orgTypeFa, 'orgType'),
        managerProfileFact('حوزه فعالیت', display(workplace.activityField || '—'), 'activity'),
        managerProfileFact(
          'امتیاز مرکز',
          workplace.averageRating != null
            ? fa(workplace.averageRating) +
                (workplace.totalRatings
                  ? ' (' + fa(workplace.totalRatings) + ')'
                  : '')
            : 'بدون امتیاز',
          'rating',
        ),
        managerProfileFact('تجربیات منتشرشده', fa(publishedCount) + ' مورد', 'published'),
        managerProfileFact('استان / منطقه', display(locationLine || '—'), 'region'),
        managerProfileFact('آدرس', display(workplace.address || '—'), 'address'),
      ),
    );
  }

  var studentWorkplaceBody = null;
  if (isStudentRedesign) {
    studentWorkplaceBody = React.createElement(
      'div',
      { className: 'overflow-hidden rounded-xl border border-slate-200 bg-white' },
      React.createElement(
        'div',
        { className: 'border-b border-slate-100 px-4 py-2.5' },
        React.createElement('h2', { className: 'text-sm font-bold text-slate-900' }, 'مشخصات مرکز'),
        React.createElement(
          'p',
          { className: 'mt-0.5 text-[11px] leading-5 text-slate-500' },
          'اطلاعات ثبت‌شده در بانک مراکز کارآموزی',
        ),
      ),
      React.createElement(
        'div',
        { className: 'grid grid-cols-2 gap-x-6 gap-y-3.5 px-4 py-3 lg:grid-cols-4' },
        workplaceFields.map(function (field) {
          return managerProfileFact(field.label, field.value, field.key || field.label);
        }),
      ),
    );
  }

  var experienceTabs = [];
  experienceTabs.push({
    key: 'approved',
    label: 'تجربیات هنرجویان',
    icon: 'forum',
    count: approved.length,
  });
  if (isStudent) {
    experienceTabs.push({
      key: 'mine',
      label: 'تجربهٔ من',
      icon: 'edit_note',
      count: mine.length,
    });
  } else if (canReviewPending) {
    experienceTabs.push({
      key: 'review',
      label: 'بررسی تجربه‌ها',
      icon: 'rate_review',
      count: pendingReview.length,
    });
  }

  var activeExperienceTab = experienceTab;
  if (
    experienceTabs.every(function (tab) {
      return tab.key !== activeExperienceTab;
    })
  ) {
    activeExperienceTab = 'approved';
  }

  var experienceSectionActions = null;
  if (isStudent && activeExperienceTab === 'mine') {
    if (canCreateNew) {
      experienceSectionActions = React.createElement(
        Btn,
        { size: 'sm', icon: 'add', onClick: openCreateForm },
        'ثبت تجربه جدید',
      );
    } else if (draftMine) {
      experienceSectionActions = React.createElement(
        Btn,
        {
          size: 'sm',
          variant: 'secondary',
          icon: 'edit',
          onClick: function () {
            openEditForm(draftMine);
          },
        },
        'ادامه پیش‌نویس',
      );
    }
  }

  function compactExperienceEmpty(icon, title, description, action) {
    if (!isCentersRedesign) {
      return React.createElement(EmptyState, {
        icon: icon,
        title: title,
        description: description,
        action: action || null,
      });
    }
    return React.createElement(
      'div',
      { className: 'flex flex-col items-center justify-center px-3 py-6 text-center' },
      React.createElement(
        'span',
        {
          className:
            'mb-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500',
          'aria-hidden': 'true',
        },
        React.createElement(
          'span',
          { className: 'material-symbols-outlined text-[20px] leading-none' },
          icon,
        ),
      ),
      React.createElement('p', { className: 'text-sm font-semibold text-slate-800' }, title),
      description
        ? React.createElement(
            'p',
            { className: 'mt-1 max-w-md text-xs leading-5 text-slate-500' },
            description,
          )
        : null,
      action ? React.createElement('div', { className: 'mt-3' }, action) : null,
    );
  }

  var experienceBody = null;
  if (activeExperienceTab === 'mine') {
    experienceBody =
      mine.length === 0
        ? compactExperienceEmpty(
            'edit_note',
            policyCanCreate ? 'هنوز تجربه‌ای ثبت نکرده‌اید' : 'ثبت تجربه برای این مرکز مجاز نیست',
            policyCanCreate
              ? 'می‌توانید تجربهٔ خود از این مرکز را ثبت کنید؛ پس از تأیید مدیر منتشر می‌شود.'
              : createBlockedMessage ||
                'فقط برای محل کارورزی تأییدشدهٔ خود می‌توانید تجربه ثبت کنید.',
            policyCanCreate
              ? React.createElement(Btn, { icon: 'add', onClick: openCreateForm }, 'ثبت تجربه جدید')
              : null,
          )
        : React.createElement(
            'div',
            { className: 'space-y-3' },
            mine.map(function (item) {
              return renderExperienceCard(item, { allowEditDraft: true });
            }),
          );
  } else if (activeExperienceTab === 'review') {
    experienceBody =
      pendingReview.length === 0
        ? compactExperienceEmpty(
            'rate_review',
            'درخواستی برای بررسی نیست',
            'هنرجویی برای این مرکز تجربه‌ای در انتظار تأیید ارسال نکرده است.',
          )
        : React.createElement(
            'div',
            { className: 'space-y-3' },
            pendingReview.map(function (item) {
              return renderExperienceCard(item, { showAuthor: true, allowReview: true });
            }),
          );
  } else {
    experienceBody =
      approved.length === 0
        ? compactExperienceEmpty(
            'forum',
            'هنوز تجربهٔ تأییدشده‌ای نیست',
            isStudent
              ? 'پس از ارسال و تأیید مدیر، تجربهٔ شما اینجا دیده می‌شود.'
              : 'پس از تأیید موارد بررسی، اینجا فهرست می‌شوند.',
          )
        : React.createElement(
            'div',
            { className: 'space-y-3' },
            approved.map(function (item) {
              return renderExperienceCard(item, { showAuthor: true, allowRevoke: canRevokePublished });
            }),
          );
  }

  var experienceSectionBody;
  if (isCentersRedesign) {
    var expSwitchOptions = [];
    var redesignExpView = 'approved';
    if (isManagerRedesign && canReviewPending) {
      expSwitchOptions = [
        { key: 'review', label: 'در انتظار بررسی', count: pendingReview.length },
        { key: 'approved', label: 'منتشرشده', count: approved.length },
      ];
      redesignExpView = experienceTab === 'review' ? 'review' : 'approved';
    } else if (isStudentRedesign) {
      expSwitchOptions = [
        { key: 'approved', label: 'تجربیات هنرجویان', count: approved.length },
        { key: 'mine', label: 'تجربهٔ من', count: mine.length },
      ];
      redesignExpView = experienceTab === 'mine' ? 'mine' : 'approved';
    } else if (isManagerRedesign) {
      redesignExpView = 'approved';
    }

    var redesignExpListBody = experienceBody;
    if (isManagerRedesign) {
      redesignExpListBody =
        redesignExpView === 'review'
          ? pendingReview.length === 0
            ? compactExperienceEmpty(
                'rate_review',
                'درخواستی برای بررسی نیست',
                'هنرجویی برای این مرکز تجربه‌ای در انتظار تأیید ارسال نکرده است.',
              )
            : React.createElement(
                'div',
                { className: 'space-y-3' },
                pendingReview.map(function (item) {
                  return renderExperienceCard(item, { showAuthor: true, allowReview: true });
                }),
              )
          : approved.length === 0
            ? compactExperienceEmpty(
                'forum',
                'هنوز تجربهٔ تأییدشده‌ای نیست',
                'پس از تأیید موارد بررسی، اینجا فهرست می‌شوند.',
              )
            : React.createElement(
                'div',
                { className: 'space-y-3' },
                approved.map(function (item) {
                  return renderExperienceCard(item, {
                    showAuthor: true,
                    allowRevoke: canRevokePublished,
                  });
                }),
              );
    }

    var redesignExpSwitch =
      expSwitchOptions.length > 1
        ? React.createElement(
            'div',
            {
              className:
                'grid w-full grid-cols-2 gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5',
              role: 'group',
              'aria-label': 'نمای تجربیات',
            },
            expSwitchOptions.map(function (opt) {
              var active = redesignExpView === opt.key;
              return React.createElement(
                'button',
                {
                  key: opt.key,
                  type: 'button',
                  'aria-pressed': active ? 'true' : 'false',
                  onClick: function () {
                    setExperienceTab(opt.key);
                  },
                  className:
                    'inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold transition ' +
                    (active
                      ? 'border border-slate-200 bg-white text-slate-900 shadow-sm'
                      : 'border border-transparent bg-transparent text-slate-500 hover:bg-white/70 hover:text-slate-700'),
                },
                opt.label,
                React.createElement(
                  'span',
                  {
                    className:
                      'inline-flex min-w-4 items-center justify-center rounded-full px-1 py-0 text-[10px] font-bold tabular-nums leading-4 ' +
                      (active ? 'bg-slate-100 text-slate-700' : 'bg-slate-200/70 text-slate-500'),
                  },
                  fa(opt.count),
                ),
              );
            }),
          )
        : null;

    experienceSectionBody = React.createElement(
      'div',
      { className: 'overflow-hidden rounded-xl border border-slate-200 bg-white' },
      React.createElement(
        'div',
        { className: 'space-y-2 border-b border-slate-100 px-4 py-2.5' },
        React.createElement('h2', { className: 'text-sm font-bold text-slate-900' }, 'تجربیات'),
        redesignExpSwitch,
      ),
      React.createElement('div', { className: 'px-4 py-3' }, redesignExpListBody),
    );
  } else {
    var showExperienceTabs = experienceTabs.length > 1;
    experienceSectionBody = React.createElement(
      'div',
      { className: 'space-y-3' },
      showExperienceTabs
        ? React.createElement(
            'div',
            { className: 'flex flex-wrap gap-2' },
            experienceTabs.map(function (tab) {
              var isActive = activeExperienceTab === tab.key;
              return React.createElement(
                'button',
                {
                  key: tab.key,
                  type: 'button',
                  onClick: function () {
                    setExperienceTab(tab.key);
                  },
                  className:
                    'inline-flex items-center gap-2 rounded-full border px-3 py-2 text-right transition-all ' +
                    (isActive
                      ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm'
                      : 'border-[var(--border)] bg-white text-slate-700 hover:border-[var(--border-strong)] hover:bg-[var(--surface-soft)]'),
                },
                React.createElement(
                  'span',
                  {
                    className:
                      'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ' +
                      (isActive
                        ? 'border border-[var(--border)] bg-white text-[var(--primary)]'
                        : 'border border-transparent bg-[var(--surface-soft)] text-[var(--text-soft)]'),
                  },
                  React.createElement(
                    'span',
                    { className: 'material-symbols-outlined text-[15px] leading-none' },
                    tab.icon,
                  ),
                ),
                React.createElement('span', { className: 'text-sm font-semibold' }, tab.label),
                React.createElement(
                  'span',
                  {
                    className:
                      'inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ' +
                      (isActive
                        ? 'bg-white text-[var(--primary)]'
                        : 'bg-[var(--surface-soft)] text-[var(--text-soft)]'),
                  },
                  fa(tab.count),
                ),
              );
            }),
          )
        : null,
      experienceBody,
    );
  }

  var selectedCenterSurveyDist = (centerSurveyAnalytics.distributions || []).find(function (d) {
    return String(d.key) === String(selectedCenterSurveyKey);
  });
  var selectedCenterSurveyAvg = (centerSurveyAnalytics.averages || []).find(function (a) {
    return String(a.key) === String(selectedCenterSurveyKey);
  });
  var selectedCenterSurveyTone = selectedCenterSurveyDist
    ? centerSurveyScoreTone(
        selectedCenterSurveyAvg ? selectedCenterSurveyAvg.avg : selectedCenterSurveyDist.avg,
      )
    : null;

  var centerSurveySection = null;
  if (isManagerRedesign) {
    var surveyBody = null;
    if (surveyLoading) {
      surveyBody = React.createElement(
        'p',
        { className: 'px-1 py-4 text-sm text-slate-500' },
        'در حال بارگذاری ارزیابی هنرجویان…',
      );
    } else if (surveyError) {
      surveyBody = React.createElement(
        'p',
        { className: 'px-1 py-4 text-sm text-rose-600' },
        surveyError,
      );
    } else if (!centerSurveyAnalytics.respondentCount) {
      surveyBody = compactExperienceEmpty(
        'poll',
        'هنوز داده نظرسنجی برای این مرکز ثبت نشده است',
        'پس از تکمیل نظرسنجی توسط هنرجویان مرتبط با این محل، میانگین و توزیع پاسخ‌ها اینجا نمایش داده می‌شود.',
      );
    } else {
      surveyBody = React.createElement(
        'div',
        { className: 'space-y-4' },
        React.createElement(
          'div',
          { className: 'flex flex-wrap items-center justify-between gap-3 border-b border-sky-100/80 pb-3' },
          React.createElement(
            'div',
            { className: 'flex min-w-0 flex-wrap items-center gap-3' },
            React.createElement(
              'div',
              { className: 'inline-flex items-baseline gap-1.5' },
              React.createElement(
                'span',
                { className: 'text-[28px] font-bold tabular-nums leading-none text-slate-900' },
                fa(display(centerSurveyAnalytics.overallAvg)),
              ),
              React.createElement(
                'span',
                { className: 'text-sm font-medium text-slate-400' },
                '/',
              ),
              React.createElement(
                'span',
                { className: 'text-base font-semibold tabular-nums text-slate-500' },
                '۴',
              ),
            ),
            React.createElement(
              'span',
              {
                className:
                  'inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ' +
                  centerSurveyScoreTone(centerSurveyAnalytics.overallAvg).chip,
              },
              centerSurveyScoreTone(centerSurveyAnalytics.overallAvg).status,
            ),
          ),
          React.createElement(
            'p',
            { className: 'text-xs font-medium text-slate-500' },
            fa(centerSurveyAnalytics.respondentCount) + ' پاسخ ثبت‌شده',
          ),
        ),
        React.createElement(
          'div',
          { className: 'grid grid-cols-1 gap-4 xl:grid-cols-12 xl:gap-6' },
          React.createElement(
            'div',
            { className: 'xl:col-span-7 min-w-0 space-y-1' },
            React.createElement(
              'p',
              { className: 'mb-2 text-[11px] font-semibold text-slate-500' },
              'شاخص‌های مرتبط با مرکز',
            ),
            (centerSurveyAnalytics.averages || []).map(function (item) {
              var tone = centerSurveyScoreTone(item.avg);
              var selected = String(item.key) === String(selectedCenterSurveyKey);
              var qIcon = centerSurveyQuestionIcon(item.key);
              return React.createElement(
                'button',
                {
                  key: item.key,
                  type: 'button',
                  onClick: function () {
                    setSelectedCenterSurveyKey(item.key);
                  },
                  className:
                    'w-full rounded-lg px-2.5 py-2.5 text-right transition ' +
                    (selected ? 'bg-[var(--role-50)]' : 'hover:bg-white/70'),
                },
                React.createElement(
                  'div',
                  { className: 'flex flex-wrap items-baseline justify-between gap-2' },
                  React.createElement(
                    'span',
                    { className: 'inline-flex min-w-0 items-center gap-1.5' },
                    qIcon
                      ? React.createElement(
                          'span',
                          {
                            className: 'material-symbols-outlined text-[16px] leading-none text-slate-400',
                            'aria-hidden': 'true',
                          },
                          qIcon,
                        )
                      : null,
                    React.createElement(
                      'span',
                      { className: 'text-sm font-bold text-slate-900' },
                      item.label,
                    ),
                  ),
                  React.createElement(
                    'span',
                    { className: 'inline-flex items-center gap-2' },
                    React.createElement(
                      'span',
                      {
                        className:
                          'inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold ' + tone.chip,
                      },
                      tone.status,
                    ),
                    React.createElement(
                      'span',
                      { className: 'text-sm tabular-nums font-semibold text-slate-800' },
                      display(item.avg) + ' / ۴',
                    ),
                  ),
                ),
                React.createElement(
                  'div',
                  { className: 'mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100' },
                  React.createElement('div', {
                    className: 'h-full rounded-full bg-slate-400',
                    style: { width: Math.max(0, Math.min(100, Number(item.pct) || 0)) + '%' },
                  }),
                ),
              );
            }),
          ),
          React.createElement(
            'div',
            { className: 'xl:col-span-5 min-w-0 border-t border-slate-100 pt-3 xl:border-t-0 xl:border-r xl:border-slate-100 xl:pr-4 xl:pt-0' },
            !selectedCenterSurveyDist
              ? React.createElement(
                  'p',
                  { className: 'py-6 text-center text-sm text-slate-500' },
                  'شاخصی برای نمایش جزئیات انتخاب نشده است.',
                )
              : React.createElement(
                  'div',
                  null,
                  React.createElement(
                    'p',
                    { className: 'text-sm font-bold leading-6 text-slate-900' },
                    selectedCenterSurveyDist.label,
                  ),
                  React.createElement(
                    'div',
                    { className: 'mt-1.5 flex flex-wrap items-center gap-2' },
                    React.createElement(
                      'span',
                      { className: 'text-xs tabular-nums text-slate-500' },
                      'میانگین ' + display(selectedCenterSurveyDist.avg) + ' از ۴',
                    ),
                    selectedCenterSurveyTone
                      ? React.createElement(
                          'span',
                          {
                            className:
                              'inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold ' +
                              selectedCenterSurveyTone.chip,
                          },
                          selectedCenterSurveyTone.status,
                        )
                      : null,
                  ),
                  React.createElement(
                    'div',
                    { className: 'mt-4 space-y-3' },
                    (selectedCenterSurveyDist.options || []).map(function (opt) {
                      return React.createElement(
                        'div',
                        { key: opt.value, className: 'space-y-1.5' },
                        React.createElement(
                          'div',
                          { className: 'flex items-baseline justify-between gap-3' },
                          React.createElement(
                            'span',
                            { className: 'text-sm font-medium text-slate-700' },
                            opt.label,
                          ),
                          React.createElement(
                            'span',
                            { className: 'shrink-0 whitespace-nowrap text-xs tabular-nums text-slate-500' },
                            fa(display(opt.count)) +
                              ' نفر · ' +
                              fa(display(opt.pct)) +
                              '٪',
                          ),
                        ),
                        React.createElement(
                          'div',
                          { className: 'h-2 w-full overflow-hidden rounded-full bg-slate-100' },
                          React.createElement('div', {
                            className: 'h-full rounded-full ' + centerSurveyOptionTone(opt.value),
                            style: {
                              width: Math.max(0, Math.min(100, Number(opt.pct) || 0)) + '%',
                            },
                          }),
                        ),
                      );
                    }),
                  ),
                ),
          ),
        ),
      );
    }

    // برای تب داخلی نگه داشته می‌شود؛ رندر سکشن بلند فقط برای UI غیرریدیزاین
    centerSurveySection = surveyBody;
  }

  var experiencesSectionNode = renderDetailSection({
    key: 'experiences',
    icon: 'forum',
    title: 'تجربیات',
    subtitle: isStudent
      ? 'تجربهٔ خود و تجربیات تأییدشدهٔ هنرجویان در یک بخش'
      : canReviewPending
        ? 'تجربیات منتشرشده و درخواست‌های در انتظار تأیید همین مرکز'
        : approved.length
          ? fa(approved.length) + ' تجربهٔ تأییدشده'
          : 'فقط موارد تأییدشده توسط مدیر نمایش داده می‌شود',
    actions: experienceSectionActions,
    body: experienceSectionBody,
  });

  var headerActions = React.createElement(
    'div',
    { className: 'flex flex-wrap gap-2' },
    canManage
      ? React.createElement(
          Btn,
          {
            variant: 'secondary',
            icon: 'edit',
            onClick: function () {
              setCatalogFormOpen(true);
            },
          },
          'ویرایش مرکز',
        )
      : null,
    canManage
      ? React.createElement(
          Btn,
          {
            variant:
              String(workplace.status || '').toLowerCase() === 'active' ? 'outline' : 'success',
            icon:
              String(workplace.status || '').toLowerCase() === 'active'
                ? 'block'
                : 'check_circle',
            disabled: !!statusBusy,
            onClick: function () {
              if (!window.WorkplacesApi || !workplace.id) return;
              var isActive = String(workplace.status || '').toLowerCase() === 'active';
              setStatusBusy(true);
              window.WorkplacesApi.setStatus(workplace.id, isActive ? 'DEACTIVATE' : 'ACTIVATE')
                .then(function () {
                  if (typeof Actions !== 'undefined' && Actions.showToast) {
                    Actions.showToast(
                      isActive ? 'مرکز غیرفعال شد.' : 'مرکز فعال شد.',
                      'success',
                    );
                  }
                  loadDetail();
                })
                .catch(function (err) {
                  if (typeof Actions !== 'undefined' && Actions.showToast) {
                    Actions.showToast((err && err.message) || 'خطا در تغییر وضعیت', 'error');
                  }
                })
                .finally(function () {
                  setStatusBusy(false);
                });
            },
          },
          statusBusy
            ? '…'
            : String(workplace.status || '').toLowerCase() === 'active'
              ? 'غیرفعال\u200cسازی'
              : 'فعال\u200cسازی',
        )
      : null,
    canReviewQueue && !isManagerRedesign
      ? React.createElement(
          Btn,
          {
            variant: 'secondary',
            icon: 'rate_review',
            onClick: function () {
              Actions.navigate('centers-experiences-queue');
            },
          },
          'مدیریت تجربیات',
        )
      : null,
  );

  var pageModals = [
    renderFormModal(),
    renderDecisionModal(),
    renderWithdrawModal(),
    renderStaffViewModal(),
    React.createElement(WorkplaceCatalogFormModal, {
      key: 'catalog-form',
      open: catalogFormOpen,
      mode: 'edit',
      initial: workplace,
      user: user,
      busy: catalogBusy,
      onClose: function () {
        if (!catalogBusy) setCatalogFormOpen(false);
      },
      onSubmit: function (payload) {
        if (!window.WorkplacesApi || !workplace || !workplace.id) return;
        setCatalogBusy(true);
        window.WorkplacesApi.update(workplace.id, payload)
          .then(function () {
            if (typeof Actions !== 'undefined' && Actions.showToast) {
              Actions.showToast('مرکز به‌روزرسانی شد.', 'success');
            }
            setCatalogFormOpen(false);
            loadDetail();
          })
          .catch(function (err) {
            if (typeof Actions !== 'undefined' && Actions.showToast) {
              Actions.showToast((err && err.message) || 'خطا در ذخیره مرکز', 'error');
            }
          })
          .finally(function () {
            setCatalogBusy(false);
          });
      },
    }),
  ];

  if (isCentersRedesign) {
    var detailTabs = isManagerRedesign
      ? [
          { key: 'profile', label: 'مشخصات مرکز' },
          { key: 'survey', label: 'ارزیابی هنرجویان از این مرکز' },
          {
            key: 'experiences',
            label: 'تجربیات',
            count: publishedCount + (canReviewPending ? pendingReview.length : 0),
          },
        ]
      : [
          { key: 'profile', label: 'مشخصات مرکز' },
          {
            key: 'experiences',
            label: 'تجربیات',
            count: approved.length + mine.length,
          },
        ];
    var activeTabContent = null;
    if (isManagerRedesign && detailTab === 'survey') {
      activeTabContent = React.createElement(
        'div',
        { className: 'min-w-0' },
        centerSurveySection,
      );
    } else if (detailTab === 'experiences') {
      activeTabContent = React.createElement(
        'div',
        { className: 'space-y-3' },
        experienceSectionActions
          ? React.createElement(
              'div',
              { className: 'flex flex-wrap items-center justify-end gap-2' },
              experienceSectionActions,
            )
          : null,
        experienceSectionBody,
      );
    } else {
      activeTabContent = isManagerRedesign ? managerWorkplaceBody : studentWorkplaceBody;
    }

    return React.createElement(
      'div',
      { className: 'fade-in space-y-4' },
      React.createElement(LegacyModuleReadOnlyBanner, { route: 'centers', user: user }),
      renderPageHeader(display(workplace.name), null, headerActions),
      React.createElement(
        'nav',
        {
          className: 'center-detail-subnav',
          'aria-label': 'بخش‌های جزئیات مرکز',
        },
        detailTabs.map(function (tab) {
          var active = detailTab === tab.key;
          return React.createElement(
            'button',
            {
              key: tab.key,
              type: 'button',
              'aria-current': active ? 'page' : undefined,
              onClick: function () {
                selectDetailTab(tab.key);
              },
              className: 'center-detail-subnav__link' + (active ? ' is-active' : ''),
            },
            tab.label,
            tab.count != null
              ? React.createElement(
                  'span',
                  {
                    className:
                      'center-detail-subnav__count' +
                      (active ? ' is-active' : ''),
                  },
                  fa(tab.count),
                )
              : null,
          );
        }),
      ),
      React.createElement('div', { className: 'min-w-0' }, activeTabContent),
      pageModals,
    );
  }

  return React.createElement(
    'div',
    { className: 'fade-in space-y-5' },
    React.createElement(LegacyModuleReadOnlyBanner, { route: 'centers', user: user }),
    renderPageHeader(display(workplace.name), 'جزئیات مرکز کارآموزی', headerActions),
    renderDetailSection({
      key: 'workplace',
      icon: 'business',
      title: 'مشخصات مرکز',
      subtitle: 'اطلاعات ثبت‌شده در بانک مراکز کارآموزی',
      fields: workplaceFields,
    }),
    experiencesSectionNode,
    pageModals,
  );
}
