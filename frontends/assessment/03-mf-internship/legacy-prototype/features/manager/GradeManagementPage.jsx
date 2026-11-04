// ===================== GRADE MANAGEMENT PAGE (MANAGER) =====================

function GradeManagementPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var _moduleAccessTick = React.useState(0);
  var moduleAccessTick = _moduleAccessTick[0];
  var setModuleAccessTick = _moduleAccessTick[1];
  var writeAccess = gradeWriteAccess('grades', currentUser);
  var canWriteGrades = writeAccess.canWrite;
  void moduleAccessTick;

  React.useEffect(function () {
    function onModuleAccessReady() {
      setModuleAccessTick(function (n) { return n + 1; });
    }
    window.addEventListener('internship:module-access-ready', onModuleAccessReady);
    return function () {
      window.removeEventListener('internship:module-access-ready', onModuleAccessReady);
    };
  }, []);

  var _state = React.useState({
    listScope: 'kartabl',
    allClasses: [],
    loading: true,
    error: '',
    selectedClassId: '',
    selectedClassTitle: '',
    profile: null,
    classSummary: null,
    students: [],
    draft: {},
    editMode: false,
    displayMode: 'default',
    sidaPreview: null,
  });
  var state = _state[0];
  var setState = _state[1];
  var _returnPopup = React.useState({ open: false, note: '' });
  var returnPopup = _returnPopup[0];
  var setReturnPopup = _returnPopup[1];
  var _revisionModal = React.useState({
    open: false,
    reason: '',
    guidance: '',
    submitting: false,
  });
  var revisionModal = _revisionModal[0];
  var setRevisionModal = _revisionModal[1];
  var _advancedSearch = React.useState('');
  var advancedSearch = _advancedSearch[0];
  var setAdvancedSearch = _advancedSearch[1];
  var _advancedFilters = React.useState(gradeDefaultAdvancedFilters());
  var advancedFilters = _advancedFilters[0];
  var setAdvancedFilters = _advancedFilters[1];
  var _sidaModal = React.useState({ open: false, submitting: false, result: null });
  var sidaModal = _sidaModal[0];
  var setSidaModal = _sidaModal[1];
  var _busy = React.useState(false);
  var busy = _busy[0];
  var setBusy = _busy[1];
  var _majorLabelsTick = React.useState(0);
  var majorLabelsTick = _majorLabelsTick[0];
  var setMajorLabelsTick = _majorLabelsTick[1];
  var _permissionLabelsTick = React.useState(0);
  var permissionLabelsTick = _permissionLabelsTick[0];
  var setPermissionLabelsTick = _permissionLabelsTick[1];

  function hydrateGradeCoursePermissionLabels() {
    if (typeof ClassificationFlowApi === 'undefined' || !ClassificationFlowApi.loadApprovedCourses) {
      return Promise.resolve();
    }
    return ClassificationFlowApi.loadApprovedCourses()
      .then(function (courses) {
        var map = {};
        (Array.isArray(courses) ? courses : []).forEach(function (course) {
          var id = String((course && (course.coursePermissionId || course.id)) || '').trim();
          if (!id) return;
          var label = String(
            (course && (course.displayName || course.planTitle)) || '',
          ).trim();
          if (label) map[id] = label;
        });
        if (typeof setGradeCoursePermissionLabels === 'function') {
          setGradeCoursePermissionLabels(map);
        }
        setPermissionLabelsTick(function (n) { return n + 1; });
      })
      .catch(function () { /* optional catalog */ });
  }

  function loadClasses() {
    if (!window.ClassGradesApi) return;
    setState(function (p) { return Object.assign({}, p, { loading: true, error: '' }); });
    window.ClassGradesApi.listClasses('all')
      .then(function (payload) {
        var classes = payload && payload.classes ? payload.classes : (Array.isArray(payload) ? payload : []);
        setState(function (p) {
          return Object.assign({}, p, { loading: false, allClasses: classes, error: '' });
        });
        if (typeof fetchSidaMajorLabels === 'function') {
          var majorIds = classes
            .map(function (row) { return String((row && row.major) || '').trim(); })
            .filter(function (code) { return /^\d+$/.test(code); });
          if (majorIds.length) {
            fetchSidaMajorLabels(majorIds)
              .then(function () { setMajorLabelsTick(function (n) { return n + 1; }); })
              .catch(function () { /* optional */ });
          }
        }
      })
      .catch(function (err) {
        setState(function (p) { return Object.assign({}, p, { loading: false, error: err.message || 'خطا' }); });
      });
  }

  React.useEffect(function () { loadClasses(); hydrateGradeCoursePermissionLabels(); }, []);

  React.useEffect(function () {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('internship:grade-certificate-resync'));
  }, [state.selectedClassId, state.profile && state.profile.isFinalized]);

  function scopedClasses() {
    var list = state.allClasses || [];
    if (state.listScope === 'kartabl') {
      return list.filter(function (row) { return gradeClassIsKartabl(row); });
    }
    return list;
  }

  function filteredPresented() {
    var scoped = scopedClasses();
    var filteredRows = scoped.filter(function (row) {
      return gradeClassMatchesAdvancedFilters(row, advancedSearch, advancedFilters);
    });
    return filteredRows.map(gradeClassPresentation);
  }

  function resetGradeFilters() {
    setAdvancedSearch('');
    setAdvancedFilters(gradeDefaultAdvancedFilters());
  }

  function gradeStats() {
    var all = state.allClasses || [];
    return {
      total: all.length,
      kartabl: all.filter(function (row) { return gradeClassIsKartabl(row); }).length,
    };
  }

  function openClass(classId, presentation) {
    setBusy(true);
    window.ClassGradesApi.loadStudents(classId)
      .then(function (data) {
        setState(function (p) {
          return Object.assign({}, p, {
            selectedClassId: classId,
            selectedClassTitle: (presentation && presentation.title) || p.selectedClassTitle,
            profile: data.profile,
          classSummary: data.classSummary || null,
          students: data.students || [],
            draft: initGradeDraftFromStudents(data.students || []),
            editMode: false,
            error: '',
          });
        });
        if (data && data.profile && data.profile.isFinalized) loadSidaPreview(classId);
        else setState(function (p) { return Object.assign({}, p, { sidaPreview: null }); });
      })
      .catch(function (err) {
        setState(function (p) { return Object.assign({}, p, { error: err.message }); });
      })
      .finally(function () { setBusy(false); });
  }

  function loadSidaPreview(classId) {
    if (!window.ClassGradesApi || !window.ClassGradesApi.loadSidaExport) return;
    window.ClassGradesApi.loadSidaExport(classId)
      .then(function (data) {
        setState(function (p) {
          if (p.selectedClassId && p.selectedClassId !== classId) return p;
          return Object.assign({}, p, { sidaPreview: data || null });
        });
      })
      .catch(function () { /* پیش‌نمایش جدا نشان داده می‌شود */ });
  }

  function closeClassDetail() {
    setState(function (p) {
      return Object.assign({}, p, {
        selectedClassId: '',
        selectedClassTitle: '',
        profile: null,
        classSummary: null,
        students: [],
        editMode: false,
        sidaPreview: null,
      });
    });
    setReturnPopup({ open: false, note: '' });
    setSidaModal({ open: false, submitting: false, result: null });
  }

  function reloadClass() {
    if (!state.selectedClassId || !window.ClassGradesApi) return;
    setBusy(true);
    window.ClassGradesApi.loadStudents(state.selectedClassId)
      .then(function (data) {
        setState(function (p) {
          return Object.assign({}, p, {
            profile: data.profile,
            classSummary: data.classSummary || p.classSummary,
            students: data.students || [],
            draft: initGradeDraftFromStudents(data.students || []),
            error: '',
          });
        });
        if (data && data.profile && data.profile.isFinalized) loadSidaPreview(state.selectedClassId);
        else setState(function (p) { return Object.assign({}, p, { sidaPreview: null }); });
      })
      .catch(function (err) {
        setState(function (p) { return Object.assign({}, p, { error: err.message || 'خطا' }); });
      })
      .finally(function () { setBusy(false); });
  }

  function saveOrApprove(approve) {
    var lines = buildGradeLinesFromDraft(state.students, state.draft);
    var keepEditMode = state.editMode;
    setBusy(true);
    var chain = approve
      ? window.ClassGradesApi.managerApprove(state.selectedClassId, lines)
      : window.ClassGradesApi.saveDraft(state.selectedClassId, lines);
    chain
      .then(function (data) {
        if (!approve && data && data.students) {
          setState(function (p) {
            return Object.assign({}, p, {
              students: data.students,
              draft: initGradeDraftFromStudents(data.students),
              editMode: keepEditMode,
            });
          });
        }
        return window.ClassGradesApi.loadStudents(state.selectedClassId);
      })
      .then(function (data) {
        if (!data) return;
        setState(function (p) {
          return Object.assign({}, p, {
            profile: data.profile,
            classSummary: data.classSummary || p.classSummary,
            students: data.students || p.students,
            draft: initGradeDraftFromStudents(data.students || p.students || []),
            editMode: keepEditMode,
            error: '',
          });
        });
        loadClasses();
        if (data.profile && data.profile.isFinalized) loadSidaPreview(state.selectedClassId);
        gradeShowToast(
          approve
            ? 'نمرات نهایی شد. اکنون می\u200cتوانید گواهی هنرجویان قبول\u200cشده را در همین صفحه صادر کنید.'
            : 'پیش\u200cنویس ذخیره شد.',
          'success',
        );
        if (approve && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('internship:grade-certificate-resync'));
        }
        gradeDispatchTimelineResync(state.selectedClassId);
      })
      .catch(function (err) { gradeShowToast(err.message, 'error'); })
      .finally(function () { setBusy(false); });
  }

  function unlockSupervisorGrades() {
    setBusy(true);
    window.ClassGradesApi.managerUnlock(state.selectedClassId, 'supervisor')
      .then(function () {
        setState(function (p) { return Object.assign({}, p, { editMode: true }); });
        reloadClass();
        gradeShowToast('قفل نمرات مربی باز شد — اکنون می‌توانید ویرایش کنید.', 'success');
        gradeDispatchTimelineResync(state.selectedClassId);
      })
      .catch(function (err) { gradeShowToast(err.message, 'error'); })
      .finally(function () { setBusy(false); });
  }

  function openRevisionModal() {
    var pc = state.profile && state.profile.postCompletion;
    if (pc && pc.canRequestRevision && pc.canRequestRevision.allowed === false) {
      return;
    }
    setRevisionModal({
      open: true,
      reason: '',
      guidance:
        (pc && pc.guidance && pc.guidance.edit) ||
        (pc && pc.canRequestRevision && pc.canRequestRevision.message) ||
        'با تأیید این درخواست، می‌توانید نمرات را اصلاح کنید. بعد از اصلاح، دوباره «تأیید و ثبت نهایی» را بزنید. اگر برای این کلاس گواهی صادر شده باشد، گواهی‌ها باطل می‌شوند و پس از تأیید دوباره قابل صدور خواهند بود.',
      submitting: false,
    });
  }

  function openSidaModal() {
    var preview = state.sidaPreview;
    if (!preview || preview.canSend !== true || sidaModal.submitting) return;
    setSidaModal({ open: true, submitting: false, result: null });
  }

  function closeSidaModal() {
    if (sidaModal.submitting) return;
    setSidaModal({ open: false, submitting: false, result: null });
  }

  function confirmSidaSend() {
    if (!state.selectedClassId || sidaModal.submitting) return;
    setSidaModal(Object.assign({}, sidaModal, { submitting: true }));
    window.ClassGradesApi.sendSidaExport(state.selectedClassId)
      .then(function (data) {
        setSidaModal({ open: true, submitting: false, result: data });
        reloadClass();
        gradeDispatchTimelineResync(state.selectedClassId);
      })
      .catch(function (err) {
        setSidaModal({ open: false, submitting: false, result: null });
        gradeShowToast(err.message || 'ارسال به سیدا انجام نشد.', 'error');
      });
  }

  function closeRevisionModal() {
    if (revisionModal.submitting) return;
    setRevisionModal({ open: false, reason: '', guidance: '', submitting: false });
  }

  function submitRevisionModal() {
    var reason = String(revisionModal.reason || '').trim();
    if (reason.length < 3) {
      gradeShowToast('علت باید حداقل ۳ نویسه باشد', 'warning');
      return;
    }
    setRevisionModal(Object.assign({}, revisionModal, { submitting: true }));
    window.ClassGradesApi.requestRevision(state.selectedClassId, reason)
      .then(function (data) {
        setRevisionModal({ open: false, reason: '', guidance: '', submitting: false });
        setState(function (p) {
          return Object.assign({}, p, {
            profile: data && data.profile ? data.profile : p.profile,
            students: data && data.students ? data.students : p.students,
            classSummary: data && data.classSummary ? data.classSummary : p.classSummary,
            draft: initGradeDraftFromStudents(
              (data && data.students) || p.students || [],
            ),
            editMode: true,
            error: '',
          });
        });
        loadClasses();
        gradeShowToast(
          (data && data.message) || 'نمرات برای ویرایش باز شد. پس از اصلاح دوباره تأیید نهایی کنید.',
          'success',
        );
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('internship:grade-certificate-resync'));
        }
        gradeDispatchTimelineResync(state.selectedClassId);
      })
      .catch(function (err) {
        setRevisionModal(Object.assign({}, revisionModal, { submitting: false }));
        gradeShowToast(err.message || 'درخواست ویرایش ناموفق بود', 'error');
      });
  }

  function renderRevisionModal() {
    if (!revisionModal.open) return null;
    return React.createElement(
      Modal,
      {
        open: !!revisionModal.open,
        onClose: closeRevisionModal,
        title: 'ویرایش نمرات پس از تأیید',
        size: 'md',
        footer: React.createElement(
          React.Fragment,
          null,
          React.createElement(
            'button',
            {
              type: 'button',
              disabled: !!revisionModal.submitting,
              onClick: closeRevisionModal,
              className:
                'px-4 py-2 text-sm border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors',
            },
            'انصراف',
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              disabled: !!revisionModal.submitting,
              onClick: submitRevisionModal,
              className:
                'px-4 py-2 text-sm text-white rounded-lg bg-blue-600 hover:bg-blue-700 transition-colors',
            },
            revisionModal.submitting ? 'در حال ثبت...' : 'ادامه و باز کردن ویرایش',
          ),
        ),
      },
      React.createElement(
        'div',
        { className: 'space-y-4' },
        React.createElement(
          'div',
          {
            className:
              'rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-700',
          },
          revisionModal.guidance || '',
        ),
        React.createElement(
          'div',
          null,
          React.createElement(
            'label',
            { className: 'block text-sm font-semibold text-slate-800 mb-1.5' },
            'علت ویرایش (الزامی)',
          ),
          React.createElement('textarea', {
            rows: 4,
            value: revisionModal.reason || '',
            disabled: !!revisionModal.submitting,
            onChange: function (e) {
              setRevisionModal(
                Object.assign({}, revisionModal, { reason: e.target.value }),
              );
            },
            placeholder: 'مثلاً اشتباه در ثبت نمره یا اصلاح وضعیت قبولی/مردودی…',
            className:
              'w-full rounded-2xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-400',
          }),
          React.createElement(
            'p',
            { className: 'mt-1.5 text-xs text-slate-500' },
            'حداقل ۳ نویسه',
          ),
        ),
      ),
    );
  }

  function openReturnPopup() {
    if (!state.profile || !state.profile.canManagerReturn) {
      gradeShowToast('بازگشت در این وضعیت مجاز نیست.', 'error');
      return;
    }
    setReturnPopup({ open: true, note: '' });
    gradeShowToast('دلیل بازگشت را در پنجره بازشده وارد کنید.', 'info');
  }

  function closeReturnPopup() {
    if (busy) return;
    setReturnPopup({ open: false, note: '' });
  }

  function submitReturnPopup() {
    var note = String((returnPopup && returnPopup.note) || '').trim();
    if (!note) {
      gradeShowToast('برای بازگشت جهت اصلاح، نوشتن دلیل الزامی است.', 'error');
      return;
    }
    returnToSupervisor(note);
  }

  function returnToSupervisor(noteInput) {
    var note = String(noteInput || '').trim();
    if (!note) {
      gradeShowToast('ثبت توضیحات برای بازگشت الزامی است.', 'error');
      return;
    }
    setBusy(true);
    window.ClassGradesApi.managerReturn(state.selectedClassId, 'supervisor', note)
      .then(function () {
        setReturnPopup({ open: false, note: '' });
        closeClassDetail();
        loadClasses();
        gradeShowToast('نمرات برای اصلاح به مربی ناظر برگشت.', 'success');
      })
      .catch(function (err) { gradeShowToast(err.message, 'error'); })
      .finally(function () { setBusy(false); });
  }

  function renderGradeReturnPopup() {
    if (!returnPopup.open) return null;
    return React.createElement('div', {
      className: 'fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-3 sm:p-4',
      style: { zIndex: 'var(--z-layout-overlay)' },
      onClick: function (e) {
        if (e.target === e.currentTarget) closeReturnPopup();
      },
    },
      React.createElement('div', { className: 'w-full max-w-lg rounded-2xl border border-[var(--border)] bg-white shadow-2xl overflow-hidden slide-up' },
        React.createElement('div', { className: 'px-4 py-3 border-b border-[var(--border)] bg-slate-50 flex items-center justify-between' },
          React.createElement('div', { className: 'font-bold text-slate-800 text-sm' }, 'بازگشت جهت اصلاح'),
          React.createElement('button', {
            type: 'button',
            onClick: closeReturnPopup,
            disabled: busy,
            className: 'focus-ring w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center',
            'aria-label': 'بستن',
          }, React.createElement('span', { className: 'material-symbols-outlined text-base' }, 'close')),
        ),
        React.createElement('div', { className: 'p-4 space-y-3' },
          React.createElement('p', { className: 'text-sm text-slate-600 leading-6' },
            'دلیل بازگشت نمرات به مربی ناظر را بنویسید. این توضیح در گردش کار ثبت می\u200cشود.',
          ),
          React.createElement('textarea', {
            value: returnPopup.note,
            onChange: function (e) {
              var value = e.target.value;
              setReturnPopup(function (prev) { return Object.assign({}, prev, { note: value }); });
            },
            placeholder: 'موارد نیازمند اصلاح را بنویسید…',
            className: 'focus-ring w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm resize-none outline-none bg-white',
            rows: 4,
            maxLength: 400,
            disabled: busy,
          }),
          React.createElement('div', { className: 'flex items-center justify-end gap-2' },
            React.createElement(Btn, { variant: 'secondary', onClick: closeReturnPopup, disabled: busy }, 'انصراف'),
            React.createElement(Btn, { variant: 'warning', onClick: submitReturnPopup, disabled: busy },
              busy ? 'در حال ثبت…' : 'ثبت بازگشت',
            ),
          ),
        ),
      ),
    );
  }

  function renderSidaExportCard(preview, opts) {
    var issues = [];
    if (preview && preview.classIssues) {
      preview.classIssues.forEach(function (item) {
        if (!item || item.severity === 'info') return;
        issues.push(item.message);
      });
    }
    if (preview && preview.students) {
      preview.students.forEach(function (student) {
        (student.issues || []).forEach(function (item) {
          if (item && item.message) issues.push(item.message);
        });
      });
    }
    var sent = preview && preview.exportStatus === 'sent';
    var partial = preview && preview.exportStatus === 'partial';
    var variant = sent ? 'success' : issues.length ? 'warning' : 'info';
    var text = !preview
      ? 'در حال بررسی امکان ارسال به سیدا…'
      : (preview.summaryFa || 'وضعیت ارسال به سیدا');
    return React.createElement(Card, { title: 'ارسال به سیدا', padding: true },
      React.createElement(Alert, { variant: variant, className: 'mb-4' }, text),
      issues.length ? React.createElement('ul', { className: 'mb-4 space-y-1 text-sm text-slate-700 list-disc pr-5' },
        issues.map(function (message, idx) {
          return React.createElement('li', { key: 'sida-issue-' + idx }, message);
        }),
      ) : null,
      partial && preview && preview.results ? null : null,
      React.createElement('div', { className: 'flex flex-wrap gap-3 justify-end' },
        React.createElement(Btn, {
          variant: sent ? 'secondary' : 'success',
          icon: 'send',
          disabled: opts.busy || opts.writeBlocked || !preview || preview.canSend !== true,
          title: opts.writeBlocked
            ? opts.writeBlockedTitle
            : (preview && preview.summaryFa) || undefined,
          onClick: opts.onSend,
        }, sent ? 'در سیدا ثبت شده' : partial ? 'ارسال دوباره موارد ناموفق' : 'ارسال به سیدا'),
      ),
    );
  }

  function renderSidaExportModal(modal, preview, opts) {
    if (!modal || !modal.open) return null;
    var zeros = (preview && preview.zeroScoreStudents) || [];
    var result = modal.result;
    var resultLines = result && result.results ? result.results : [];
    return React.createElement(Modal, {
      open: true,
      onClose: opts.onClose,
      title: result ? 'نتیجه ارسال به سیدا' : 'تأیید ارسال به سیدا',
      size: 'md',
      footer: React.createElement('div', { className: 'flex items-center justify-end gap-2' },
        React.createElement(Btn, {
          variant: 'secondary',
          onClick: opts.onClose,
          disabled: modal.submitting,
        }, result ? 'بستن' : 'انصراف'),
        !result && React.createElement(Btn, {
          variant: 'success',
          onClick: opts.onConfirm,
          disabled: modal.submitting,
        }, modal.submitting ? 'در حال ارسال…' : 'تأیید و ارسال'),
      ),
    },
      result
        ? React.createElement('div', { className: 'space-y-3 text-sm text-slate-700' },
            React.createElement('p', null, result.summaryFa || ''),
            React.createElement('ul', { className: 'space-y-1 list-disc pr-5' },
              resultLines.map(function (row) {
                return React.createElement('li', { key: row.studentUserId },
                  row.ok ? (row.studentName + ' ثبت شد.') : row.message,
                );
              }),
            ),
            result.locked
              ? React.createElement(Alert, { variant: 'warning' }, 'همه ثبت شدند. ویرایش نمرات این کلاس قفل شد.')
              : null,
          )
        : React.createElement('div', { className: 'space-y-3 text-sm text-slate-700' },
            React.createElement('p', null,
              'با تأیید، نمره هنرجویان این کلاس در سیدا ثبت می‌شود. اگر همه ثبت شوند، دیگر امکان ویرایش نیست.',
            ),
            zeros.length
              ? React.createElement('div', null,
                  React.createElement('p', { className: 'font-medium mb-1' }, 'این هنرجویان با نمره صفر (عدم احراز شایستگی) ارسال می‌شوند:'),
                  React.createElement('ul', { className: 'list-disc pr-5' },
                    zeros.map(function (row) {
                      return React.createElement('li', { key: row.studentUserId }, row.studentName);
                    }),
                  ),
                )
              : null,
          ),
    );
  }

  if (state.selectedClassId) {
    var profile = state.profile || {};
    var showSupervisorBadge = profile.pendingManagerReview || profile.supervisorSubmitted;
    var sidaStatus =
      (state.sidaPreview && state.sidaPreview.exportStatus) ||
      profile.sidaExportStatus ||
      'none';
    var sidaPartial = sidaStatus === 'partial';
    var sidaLocked = sidaStatus === 'sent' || !!(state.sidaPreview && state.sidaPreview.locked);
    var sidaBlockRevision = sidaLocked || !!(state.sidaPreview && state.sidaPreview.blockRevision);
    var tableReadOnly = sidaPartial
      ? false
      : profile.isFinalized ||
        (showSupervisorBadge && !state.editMode && !profile.supervisorUnlocked);
    var detailTitle = state.selectedClassTitle || profile.className || 'ثبت نمره کلاس';

    var writeBlocked = writeAccess.readOnly || writeAccess.loading;
    var writeBlockedTitle = writeAccess.message || '';
    var tableCanWrite = canWriteGrades && !tableReadOnly;

    return React.createElement('div', { className: 'space-y-6 fade-in' },
      LegacyModuleReadOnlyBanner({ route: 'grades', user: currentUser }),
      GradePageHeader({
        title: detailTitle,
        subtitle: 'بررسی، بازگشت، ویرایش یا تأیید نهایی نمرات شایستگی',
        actions: React.createElement(Btn, {
          variant: 'secondary',
          icon: 'arrow_back',
          size: 'sm',
          onClick: closeClassDetail,
        }, 'بازگشت به فهرست'),
      }),
      state.error && React.createElement(Alert, { variant: 'error' }, state.error),
      React.createElement(GradeClassDetailPanel, {
        classSummary: state.classSummary,
        profile: profile,
        actorRole: 'manager',
        showSupervisorSubmittedAlert: showSupervisorBadge,
        returnedAlert: null,
        sectionLockedAlert: null,
      }),
      React.createElement(Card, { title: React.createElement(GradeTableTitleWithGuide), padding: true },
        busy && React.createElement('div', { className: 'pb-4 flex justify-center' }, React.createElement(Spinner, { size: 'sm' })),
        GradeEntryTable({
          actorRole: 'manager',
          profile: Object.assign({}, profile, {
            supervisorUnlocked: state.editMode || profile.supervisorUnlocked,
            isFinalized: profile.isFinalized && !sidaPartial,
          }),
          students: state.students,
          draft: state.draft,
          onDraftChange: function (d) { setState(function (p) { return Object.assign({}, p, { draft: d }); }); },
          canWrite: tableCanWrite,
        }),
        (!profile.isFinalized || sidaPartial) && React.createElement('div', { className: 'mt-6 space-y-4' },
          !sidaPartial && showSupervisorBadge && !state.editMode && !profile.supervisorUnlocked &&
            React.createElement('div', { className: 'flex justify-end' },
              React.createElement(Btn, {
                variant: 'outline',
                disabled: busy || writeBlocked,
                title: writeBlockedTitle || undefined,
                onClick: unlockSupervisorGrades,
              }, 'ویرایش'),
            ),
          React.createElement('div', { className: 'flex flex-wrap gap-3 justify-end border-t pt-4' },
            !sidaPartial && profile.canManagerReturn &&
              !profile.postApprovalRevisionActive &&
              profile.entryPath !== 'manager_post_approval_revision' &&
              React.createElement(Btn, {
              variant: 'warning',
              icon: 'undo',
              disabled: busy || writeBlocked,
              title: writeBlockedTitle || undefined,
              onClick: openReturnPopup,
            }, 'بازگشت جهت اصلاح'),
            React.createElement(Btn, {
              variant: 'secondary',
              disabled: busy || writeBlocked,
              title: writeBlockedTitle || undefined,
              onClick: function () { saveOrApprove(false); },
            }, 'ذخیره پیش‌نویس'),
            !sidaPartial && React.createElement(Btn, {
              variant: 'success',
              disabled: busy || writeBlocked,
              title: writeBlockedTitle || undefined,
              onClick: function () { saveOrApprove(true); },
            }, 'تأیید و ثبت نهایی'),
          ),
        ),
      ),
      profile.isFinalized && renderSidaExportCard(state.sidaPreview, {
        busy: busy,
        writeBlocked: writeBlocked,
        writeBlockedTitle: writeBlockedTitle,
        onSend: openSidaModal,
      }),
      profile.isFinalized && React.createElement(Card, {
        title: 'ویرایش پس از تأیید نهایی',
        padding: true,
      },
        React.createElement(Alert, {
          variant: (
            profile.gradesIncomplete ||
            (profile.postCompletion &&
            profile.postCompletion.canRequestRevision &&
            profile.postCompletion.canRequestRevision.allowed)
          ) ? (profile.gradesIncomplete ? 'warning' : 'info') : 'warning',
          className: 'mb-4',
        },
          sidaLocked
            ? 'نمرات این کلاس در سیدا ثبت شده و ویرایش قفل است.'
            : profile.gradesIncomplete
            ? ((profile.gradesIncompleteMessage || 'نمرات این کلاس ناقص است. مدیر باید نمرات را ویرایش و تکمیل کند.') +
              ' برای تکمیل، «ویرایش نمرات» را بزنید.')
            : ((profile.postCompletion && profile.postCompletion.guidance && profile.postCompletion.guidance.edit) ||
            'ویرایش بعد از تأیید نهایی غیرفعال شده است.'),
        ),
        React.createElement('div', { className: 'flex flex-wrap gap-3 justify-end' },
          (function () {
            var revisionAllowed = !sidaBlockRevision && !!(
              profile.postCompletion &&
              profile.postCompletion.canRequestRevision &&
              profile.postCompletion.canRequestRevision.allowed
            );
            var revisionDisabled = busy || writeBlocked || !revisionAllowed;
            var revisionTitle = sidaBlockRevision
              ? 'نمرات این کلاس به سیدا ارسال شده و ویرایش کل کلاس قفل است.'
              : writeBlocked
              ? writeBlockedTitle
              : !revisionAllowed
                ? (
                    (profile.postCompletion &&
                      profile.postCompletion.canRequestRevision &&
                      profile.postCompletion.canRequestRevision.message) ||
                    'ویرایش بعد از تأیید نهایی غیرفعال شده است.'
                  )
                : 'اصلاح نمرات پس از تأیید نهایی';
            return React.createElement(Btn, {
              variant: revisionAllowed ? 'outline' : 'secondary',
              icon: 'edit',
              disabled: revisionDisabled,
              title: revisionTitle || undefined,
              className: revisionAllowed
                ? ''
                : 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-100 hover:border-slate-200 shadow-none',
              onClick: function () {
                if (revisionDisabled) return;
                openRevisionModal();
              },
            }, 'ویرایش نمرات');
          })(),
        ),
      ),
      profile.isFinalized && React.createElement(Card, {
        title: 'صدور گواهی پایان دوره',
        padding: true,
      },
        React.createElement(Alert, { variant: 'success', className: 'mb-4' },
          'نمرات این کلاس تأیید نهایی شده است. برای هنرجویان قبول\u200cشده می\u200cتوانید گواهی صادر و چاپ کنید.',
        ),
        React.createElement('div', {
          className: 'internship-grade-certificate-embed-root w-full min-h-[120px]',
          'data-class-id': state.selectedClassId,
          'data-class-title': detailTitle,
          'data-class-subtitle': state.classSummary
            ? [
                state.classSummary.majorLabel || state.classSummary.major || '',
                state.classSummary.grade ? 'پایه ' + state.classSummary.grade : '',
                state.classSummary.courseDisplayName || '',
              ].filter(Boolean).join(' — ')
            : '',
        }),
      ),
      React.createElement(Card, { title: 'تاریخچه گردش\u200cکار', padding: true },
        renderGradeFlowTimelineEmbed(state.selectedClassId),
      ),
      renderGradeReturnPopup(),
      renderRevisionModal(),
      renderSidaExportModal(sidaModal, state.sidaPreview, {
        onClose: closeSidaModal,
        onConfirm: confirmSidaSend,
      }),
    );
  }

  var stats = gradeStats();
  var tabbedRows = scopedClasses();
  var presented = filteredPresented();
  void majorLabelsTick;
  void permissionLabelsTick;
  var advancedFilterFields = gradeAdvancedFilterFields(tabbedRows, advancedFilters);
  var gradeTabConfigs = [
    {
      key: 'kartabl',
      label: 'نیاز به اقدام',
      count: stats.kartabl,
      icon: 'inbox',
      description: 'کلاس\u200cهایی که مربی یا کارگاه ارسال کرده، نمرات ناقص دارند، یا منتظر تأیید/اصلاح مدیر هستند',
      sectionTitle: 'کارتابل نمرات',
      statusBadge: 'نیازمند اقدام',
    },
    {
      key: 'all',
      label: 'همه کلاس\u200cها',
      count: stats.total,
      icon: 'groups',
      description: 'تمام کلاس\u200cهای فعال با کلاس\u200cبندی تکمیل\u200cشده — شامل ثبت مستقیم نمرات توسط مدیر',
      sectionTitle: 'فهرست کلاس\u200cها',
      statusBadge: 'فهرست کامل',
    },
  ];
  var activeTabMeta = gradeTabConfigs.find(function (item) { return item.key === state.listScope; }) || gradeTabConfigs[0];

  return React.createElement('div', { className: 'space-y-4 fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'grades', user: currentUser }),
    GradeUnifiedListHeader({
      icon: 'grade',
      title: 'ارزیابی و نمرات',
      subtitle: 'کارتابل تأیید نمرات شایستگی — کلاس\u200cهایی که مربی ارسال کرده، نمرات ناقص دارند، یا نیاز به تکمیل/تأیید دارند',
      hint: 'پس از ارسال مربی/کارگاه یا ناقص شدن نمرات، پرونده در کارتابل مدیر قرار می\u200cگیرد',
      pills: [
        React.createElement('span', {
          key: 'kartabl',
          className: 'inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1',
        },
          React.createElement('span', { className: 'material-symbols-outlined text-[14px] leading-none text-[var(--primary)]' }, 'inbox'),
          gradeFa(stats.kartabl) + ' در کارتابل',
        ),
        React.createElement('span', {
          key: 'all',
          className: 'inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1',
        },
          React.createElement('span', { className: 'material-symbols-outlined text-[14px] leading-none text-[var(--primary)]' }, 'groups'),
          gradeFa(stats.total) + ' کلاس فعال',
        ),
      ],
    }),
    state.error && React.createElement(Alert, { variant: 'error' }, state.error),
    (function () {
      var incompleteCount = (state.allClasses || []).filter(function (row) {
        return !!(row && (row.gradesIncomplete || row.classificationRosterStaleActive));
      }).length;
      if (!incompleteCount) return null;
      return React.createElement(Alert, { variant: 'warning' },
        'نمرات ' + gradeFa(incompleteCount) + ' کلاس ناقص است. مدیر باید نمرات را ویرایش و تکمیل کند.',
      );
    })(),
    GradeScopeTabs({
      activeKey: state.listScope,
      onChange: function (key) { setState(function (p) { return Object.assign({}, p, { listScope: key }); }); },
      tabs: gradeTabConfigs,
    }),
    typeof AdvancedFilterPanel === 'function' && React.createElement(AdvancedFilterPanel, {
      title: 'فیلتر پیشرفته نمرات',
      subtitle: 'جست\u200cوجو و پالایش بر اساس مجوز، رشته، پایه، محل اجرا، نوع دوره و وضعیت فرایند',
      searchValue: advancedSearch,
      onSearchChange: setAdvancedSearch,
      filters: advancedFilterFields,
      onFilterChange: function (key, value) {
        setAdvancedFilters(function (prev) {
          var next = Object.assign({}, prev);
          next[key] = value;
          return next;
        });
      },
      onReset: resetGradeFilters,
      totalCount: tabbedRows.length,
      filteredCount: presented.length,
      defaultOpen: false,
    }),
    GradeListSection({
      title: activeTabMeta.sectionTitle,
      subtitle: activeTabMeta.description + ' | ' + gradeFa(presented.length) + ' مورد',
      statusBadge: activeTabMeta.statusBadge,
      children: React.createElement('div', { className: 'space-y-4' },
        GradeDisplayModeBar({
          displayMode: state.displayMode,
          visibleCount: presented.length,
          onChange: function (mode) { setState(function (p) { return Object.assign({}, p, { displayMode: mode }); }); },
        }),
        renderGradeClassListContent({
          items: presented,
          displayMode: state.displayMode,
          loading: state.loading,
          emptyTitle: state.listScope === 'kartabl' ? 'موردی در کارتابل نیست' : 'کلاسی یافت نشد',
          emptyDescription: state.listScope === 'kartabl'
            ? 'کلاس\u200cهایی که مربی ارسال کرده، نمرات ناقص دارند، یا نیاز به تکمیل/تأیید دارند اینجا نمایش داده می\u200cشوند.'
            : 'برای ثبت مستقیم نمرات، کلاس را انتخاب کنید.',
          onOpen: function (classId, row) { openClass(classId, row); },
        }),
      ),
    }),
  );
}
