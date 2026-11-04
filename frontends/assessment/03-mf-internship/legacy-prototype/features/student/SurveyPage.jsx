// ===================== SURVEY PAGE =====================

function surveyOptionSelectedClass(value) {
  var v = String(value || '');
  if (v === 'excellent' || v === '3_per_week') {
    return 'border-emerald-500 bg-emerald-50 text-emerald-800 font-semibold shadow-sm ring-1 ring-emerald-200';
  }
  if (v === 'good' || v === '2_per_week') {
    return 'border-sky-500 bg-sky-50 text-sky-800 font-semibold shadow-sm ring-1 ring-sky-200';
  }
  if (v === 'average' || v === '1_per_week') {
    return 'border-amber-500 bg-amber-50 text-amber-900 font-semibold shadow-sm ring-1 ring-amber-200';
  }
  if (v === 'poor' || v === 'not_done') {
    return 'border-rose-500 bg-rose-50 text-rose-800 font-semibold shadow-sm ring-1 ring-rose-200';
  }
  return 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] font-semibold shadow-sm';
}

function surveyOptionIconClass(value) {
  var v = String(value || '');
  if (v === 'excellent' || v === '3_per_week') return 'text-emerald-600';
  if (v === 'good' || v === '2_per_week') return 'text-sky-600';
  if (v === 'average' || v === '1_per_week') return 'text-amber-600';
  if (v === 'poor' || v === 'not_done') return 'text-rose-600';
  return 'text-[var(--primary)]';
}

function SurveyPage({ user }) {
  const display =
    typeof Formatters !== 'undefined' && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === '' ? '—' : String(v);
        };

  const surveys = useStore((s) => s.surveys || []);
  const currentUser = useStore((s) => s.currentUser);
  const users = useStore((s) => s.users || []);
  const mySurveyFromStore = surveys.find((s) => s.studentId === user.id);
  const [answers, setAnswers] = React.useState({});
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [access, setAccess] = React.useState(null);
  const [mine, setMine] = React.useState(mySurveyFromStore || null);
  const [error, setError] = React.useState('');
  const [attemptedSubmit, setAttemptedSubmit] = React.useState(false);
  const [profileExtra, setProfileExtra] = React.useState(null);
  const [formStarted, setFormStarted] = React.useState(false);

  const profileUser = React.useMemo(
    function () {
      var fromStore =
        users.find(function (item) {
          return String(item.id) === String(user.id);
        }) ||
        currentUser ||
        user;
      if (typeof mergeStudentProfileFields === 'function') {
        return mergeStudentProfileFields(fromStore, profileExtra || {});
      }
      return Object.assign({}, fromStore, profileExtra || {});
    },
    [users, currentUser, user, profileExtra],
  );

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setFormStarted(false);
    var accessPromise = Actions.getCourseSurveyAccessState();
    var profilePromise =
      typeof fetchMyInternshipStudentProfile === 'function'
        ? fetchMyInternshipStudentProfile().catch(function () {
            return null;
          })
        : Promise.resolve(null);

    Promise.all([accessPromise, profilePromise])
      .then(function (pair) {
        if (cancelled) return;
        var accessData = pair[0];
        var profileData = pair[1];
        setAccess(accessData || { allowed: false, reason: 'خطا در دریافت وضعیت' });
        if (accessData && accessData.mine && accessData.mine.id) {
          setMine(accessData.mine);
        }
        if (profileData && typeof studentProfilePatchFromApi === 'function') {
          setProfileExtra(studentProfilePatchFromApi(profileData));
        } else if (profileData) {
          setProfileExtra(profileData);
        }
        setLoading(false);
      })
      .catch(function (err) {
        if (cancelled) return;
        setAccess({
          allowed: false,
          reason: (err && err.message) || 'خطا در دریافت وضعیت',
        });
        setLoading(false);
      });
    return function () {
      cancelled = true;
    };
  }, [user.id]);

  const questions =
    (access && access.content) ||
    (mine && Array.isArray(mine.responses) && mine.responses.length
      ? mine.responses
      : null) ||
    (mine && mine.content) ||
    (typeof SURVEY_QUESTIONS !== 'undefined' ? SURVEY_QUESTIONS : []);

  const formTexts = (access && access.form) || {
    titleFa: 'نظرسنجی کیفیت دوره',
    subtitleFa: 'بازخورد شما برای بهبود کیفیت دوره‌های کارورزی استفاده می‌شود.',
    successTitleFa: 'نظرسنجی ثبت شد',
    successBodyFa:
      'با تشکر از شرکت در نظرسنجی. نظرات شما برای بهبود کیفیت دوره‌ها استفاده می‌شود.',
  };

  const submitted = Boolean(mine && mine.id);
  const classLabel =
    (mine && mine.className) ||
    (access && access.membership && access.membership.className) ||
    '';
  const locationLabel =
    (access && access.location && access.location.orgName) ||
    (mine && mine.locationOrgName) ||
    '';
  const permitTitle =
    (access && access.membership && access.membership.coursePermissionTitle) ||
    (access && access.window && access.window.planTitle) ||
    (mine && mine.coursePermissionTitle) ||
    '';
  const permitId =
    (mine && mine.coursePermissionId) ||
    (access && access.membership && access.membership.coursePermissionId) ||
    '';

  const answeredCount = questions.reduce(function (sum, q) {
    return answers[q.key] != null && answers[q.key] !== '' ? sum + 1 : sum;
  }, 0);
  const totalQuestions = questions.length;
  const remainingCount = Math.max(0, totalQuestions - answeredCount);

  const contextChips = [
    classLabel
      ? { key: 'class', label: 'کلاس', value: display(classLabel), tone: 'blue' }
      : null,
    locationLabel
      ? { key: 'location', label: 'محل', value: display(locationLabel), tone: 'teal' }
      : null,
    permitTitle
      ? { key: 'permit', label: 'مجوز', value: display(permitTitle), tone: 'violet' }
      : permitId
        ? { key: 'permit', label: 'مجوز', value: display(permitId), tone: 'violet' }
        : null,
  ].filter(Boolean);

  function contextChipClass(tone) {
    if (tone === 'teal') {
      return 'border-teal-200 bg-teal-50 text-teal-800';
    }
    if (tone === 'violet') {
      return 'border-violet-200 bg-violet-50 text-violet-800';
    }
    return 'border-sky-200 bg-sky-50 text-sky-800';
  }

  const schoolLabel =
    typeof Formatters !== 'undefined' && Formatters.formatSchoolNameWithLocalId
      ? Formatters.formatSchoolNameWithLocalId(
          profileUser.school,
          profileUser.schoolLocalId,
        ) ||
        profileUser.school ||
        '—'
      : profileUser.school || '—';
  const majorTitle = String(
    profileUser.majorTitle || profileUser.major || profileUser.majorCode || '',
  ).trim();
  const majorCode = String(profileUser.majorCode || '').trim();
  const majorLabel =
    majorTitle && majorCode && majorTitle !== majorCode
      ? display(majorTitle) + ' ' + display(majorCode)
      : majorTitle
        ? display(majorTitle)
        : '—';
  const provinceRegion = [profileUser.province, profileUser.region]
    .filter(Boolean)
    .join(' / ');

  const profileRows = [
    [
      { label: 'نام و نام خانوادگی', value: display(profileUser.name || user.name) },
      { label: 'کد ملی', value: display(profileUser.natCode || profileUser.nationalId) },
      {
        label: 'استان / منطقه',
        value: provinceRegion ? display(provinceRegion) : '—',
      },
    ],
    [
      { label: 'هنرستان', value: display(schoolLabel) },
      {
        label: 'پایه تحصیلی',
        value:
          profileUser.grade != null && profileUser.grade !== ''
            ? display(profileUser.grade)
            : '—',
      },
      { label: 'رشته / کد رشته', value: majorLabel },
    ],
    [
      { label: 'درس', value: 'کارآموزی' },
      {
        label: 'بازه دوره',
        value:
          access &&
          access.window &&
          access.window.startDate &&
          access.window.endDate
            ? display(access.window.startDate) +
              ' تا ' +
              display(access.window.endDate)
            : '—',
      },
      {
        label: 'ساعت دوره',
        value:
          profileUser.courseHours != null && profileUser.courseHours !== ''
            ? display(profileUser.courseHours) + ' ساعت'
            : '—',
      },
    ],
  ];

  function setAnswer(key, value) {
    setAnswers(function (prev) {
      var next = Object.assign({}, prev);
      next[key] = value;
      return next;
    });
  }

  function handleSubmit() {
    setAttemptedSubmit(true);
    if (!questions.length) {
      Actions.showToast('سؤالات نظرسنجی در دسترس نیست', 'warning');
      return;
    }
    if (answeredCount < questions.length) {
      Actions.showToast('لطفاً به تمام سؤالات پاسخ دهید', 'warning');
      return;
    }
    setSubmitting(true);
    setError('');
    Promise.resolve(Actions.submitSurvey({ answers: answers })).then(function (row) {
      setSubmitting(false);
      if (row && row.id) {
        setMine(row);
        return;
      }
      setError('ثبت ناموفق بود. لطفاً دوباره تلاش کنید.');
    });
  }

  function renderProfileCard() {
    return (
      <div className="mt-4 rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-600">
          <span className="material-symbols-outlined text-base text-[var(--primary)]">
            badge
          </span>
          مشخصات هنرجو
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {profileRows.map(function (col, colIdx) {
            return (
              <div key={colIdx} className="space-y-2.5">
                {col.map(function (row) {
                  return (
                    <div key={row.label} className="text-sm leading-6">
                      <span className="text-slate-500">{row.label}: </span>
                      <span className="font-semibold text-slate-800">{row.value}</span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        {contextChips.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {contextChips.map(function (chip) {
              return (
                <span
                  key={chip.key}
                  className={
                    'inline-flex max-w-full items-center gap-1 rounded-full border px-3 py-1 text-[11px] leading-5 ' +
                    contextChipClass(chip.tone)
                  }
                >
                  <span className="font-semibold whitespace-nowrap">{chip.label}:</span>
                  <span className="truncate font-medium">{chip.value}</span>
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="fade-in flex min-h-[40vh] items-center justify-center text-slate-500 text-sm">
        در حال بارگذاری نظرسنجی…
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="dashboard-page space-y-5 fade-in">
        <div className="overflow-hidden rounded-2xl border border-[var(--role-100)] bg-gradient-to-l from-[var(--role-50)] via-white to-white p-5 shadow-sm relative">
          <div className="pointer-events-none absolute -top-8 left-8 h-24 w-24 rounded-full bg-[var(--primary)]/10 blur-2xl" />
          <div className="relative min-w-0">
            <p className="text-xs font-semibold tracking-wide text-[var(--role-700)]">
              بازخورد پایان دوره
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {formTexts.successTitleFa}
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
              {formTexts.successBodyFa}
            </p>
            {renderProfileCard()}
            <div className="page-header-actions mt-4">
              <Btn
                variant="secondary"
                icon="home"
                onClick={function () {
                  Actions.navigate('dashboard');
                }}
              >
                بازگشت به داشبورد
              </Btn>
            </div>
          </div>
        </div>
        <Card
          state="success"
          stateTitle={formTexts.successTitleFa}
          stateMessage={formTexts.successBodyFa}
        />
      </div>
    );
  }

  const blocked = access && access.allowed === false && !submitted;

  return (
    <div className="dashboard-page space-y-5 fade-in">
      <div className="overflow-hidden rounded-2xl border border-[var(--role-100)] bg-gradient-to-l from-[var(--role-50)] via-white to-white p-5 shadow-sm relative">
        <div className="pointer-events-none absolute -top-8 left-8 h-24 w-24 rounded-full bg-[var(--primary)]/10 blur-2xl" />
        <div className="relative min-w-0">
          <p className="text-xs font-semibold tracking-wide text-[var(--role-700)]">
            بازخورد پایان دوره
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{formTexts.titleFa}</h1>
            {formStarted ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-xs text-[var(--role-800)] ring-1 ring-[var(--role-100)]">
                <span className="material-symbols-outlined text-sm">poll</span>
                {display(answeredCount)} از {display(totalQuestions || 0)} پاسخ
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-800 ring-1 ring-amber-200">
                <span className="material-symbols-outlined text-sm">pending</span>
                هنوز شرکت نکرده‌اید
              </span>
            )}
          </div>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
            {formTexts.subtitleFa}
          </p>
          {renderProfileCard()}
        </div>
      </div>

      {blocked ? (
        <Card
          state="error"
          stateTitle="ثبت نظرسنجی ممکن نیست"
          stateMessage={
            (access && access.reason) ||
            'در حال حاضر امکان ثبت نظرسنجی وجود ندارد.'
          }
          stateAction={
            <Btn
              variant="secondary"
              icon="home"
              onClick={function () {
                Actions.navigate('dashboard');
              }}
            >
              بازگشت به داشبورد
            </Btn>
          }
        />
      ) : !questions.length ? (
        <EmptyState
          icon="quiz"
          title="سؤالی برای نمایش نیست"
          description="محتوای نظرسنجی از سرویس دریافت نشد. کمی بعد دوباره تلاش کنید."
          action={
            <Btn
              icon="refresh"
              onClick={function () {
                setLoading(true);
                Actions.getCourseSurveyAccessState()
                  .then(function (accessData) {
                    setAccess(accessData || { allowed: false, reason: 'خطا در دریافت وضعیت' });
                    if (accessData && accessData.mine && accessData.mine.id) {
                      setMine(accessData.mine);
                    }
                    setLoading(false);
                  })
                  .catch(function (err) {
                    setAccess({
                      allowed: false,
                      reason: (err && err.message) || 'خطا در دریافت وضعیت',
                    });
                    setLoading(false);
                  });
              }}
            >
              تلاش مجدد
            </Btn>
          }
        />
      ) : !formStarted ? (
        <Card>
          <div className="flex flex-col items-center text-center px-2 py-6 sm:py-8">
            <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700">
              <span className="material-symbols-outlined text-4xl leading-none">
                rate_review
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              هنوز در نظرسنجی شرکت نکرده‌اید
            </h2>
            <p className="mt-2 max-w-md text-sm leading-7 text-slate-500">
              برای ثبت بازخورد کیفیت دوره کارورزی، وارد نظرسنجی شوید. پاسخ به همهٔ
              سؤالات الزامی است و پس از ارسال قابل ویرایش نیست.
            </p>
            <div className="mt-6 grid w-full max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
              <Btn
                className="w-full justify-center"
                icon="arrow_back"
                size="lg"
                onClick={function () {
                  setFormStarted(true);
                }}
              >
                ورود به نظرسنجی
              </Btn>
              <Btn
                className="w-full justify-center"
                variant="secondary"
                icon="home"
                size="lg"
                onClick={function () {
                  Actions.navigate('dashboard');
                }}
              >
                بازگشت به داشبورد
              </Btn>
            </div>
          </div>
        </Card>
      ) : (
        <Card
          title="سؤالات نظرسنجی"
          subtitle={
            'به هر سؤال یک گزینه انتخاب کنید · ' +
            display(answeredCount) +
            ' از ' +
            display(totalQuestions) +
            ' تکمیل شده'
          }
          actions={
            <Btn
              variant="ghost"
              size="sm"
              icon="undo"
              onClick={function () {
                setFormStarted(false);
              }}
            >
              بازگشت
            </Btn>
          }
        >
          <div className="space-y-5">
            {questions.map(function (q, i) {
              var selected = answers[q.key];
              var missing = attemptedSubmit && (selected == null || selected === '');
              return (
                <div
                  key={q.key}
                  className={
                    'rounded-2xl border p-4 transition-colors ' +
                    (missing
                      ? 'border-amber-300 bg-amber-50/60'
                      : selected != null && selected !== ''
                        ? 'border-[var(--role-200)] bg-[var(--role-50)]/40'
                        : 'border-[var(--border)] bg-white')
                  }
                >
                  <div className="mb-3 flex items-start gap-3">
                    <div className="inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-white text-xs font-bold text-[var(--primary)] shadow-sm">
                      {display(i + 1)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-slate-900 leading-6">
                        {q.label}
                      </h4>
                      {missing ? (
                        <p className="mt-1 text-[11px] text-amber-800">
                          این سؤال هنوز پاسخ داده نشده است.
                        </p>
                      ) : null}
                    </div>
                    {selected != null && selected !== '' ? (
                      <span
                        className={
                          'material-symbols-outlined text-xl leading-none ' +
                          surveyOptionIconClass(selected)
                        }
                      >
                        task_alt
                      </span>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(q.options || []).map(function (opt) {
                      var isActive = selected === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={function () {
                            setAnswer(q.key, opt.value);
                          }}
                          className={
                            'focus-ring flex items-center gap-2 rounded-xl border px-3 py-2.5 text-right text-sm transition-all ' +
                            (isActive
                              ? surveyOptionSelectedClass(opt.value)
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50')
                          }
                        >
                          <span
                            className={
                              'material-symbols-outlined text-base leading-none ' +
                              (isActive
                                ? surveyOptionIconClass(opt.value)
                                : 'text-slate-400')
                            }
                          >
                            {isActive ? 'radio_button_checked' : 'radio_button_unchecked'}
                          </span>
                          <span className="flex-1">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                {remainingCount > 0
                  ? display(remainingCount) + ' سؤال باقی مانده است.'
                  : 'همه سؤالات پاسخ داده شده‌اند؛ می‌توانید ارسال کنید.'}
              </p>
              <Btn
                onClick={handleSubmit}
                icon={submitting ? 'hourglass_top' : 'send'}
                size="lg"
                disabled={submitting}
              >
                {submitting ? 'در حال ارسال…' : 'ارسال نظرسنجی'}
              </Btn>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
