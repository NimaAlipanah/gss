// ===================== BULK INSIDE LOCATION ASSIGN (MANAGER) =====================
// چندانتخابی هنرجویان بدون محل + بررسی ولی + ثبت/تأیید محل داخل هنرستان
// محل استفاده اصلی: StudentsDirectoryPage (لیست هنرجویان)

function classificationNormalizeGuardianPhone(value) {
  var raw = String(value || '').replace(/\D/g, '');
  if (raw.length === 10 && raw.charAt(0) === '9') raw = '0' + raw;
  return raw.slice(0, 11);
}

function classificationGuardianIsComplete(guardian) {
  if (!guardian) return false;
  var first = String(guardian.firstName || '').trim();
  var last = String(guardian.lastName || '').trim();
  var phone = classificationNormalizeGuardianPhone(guardian.phone);
  var relation = String(guardian.relation || '').trim().toLowerCase();
  if (!first || !last) return false;
  if (!/^09\d{9}$/.test(phone)) return false;
  if (relation !== 'father' && relation !== 'mother' && relation !== 'پدر' && relation !== 'مادر') {
    // relation optional if names+phone ok from BE
    return true;
  }
  return true;
}

function classificationGuardianIssueReason(guardian, fetchError) {
  if (fetchError) return String(fetchError);
  if (!guardian) return 'اطلاعات ولی در پایگاه اشخاص یافت نشد';
  var first = String(guardian.firstName || '').trim();
  var last = String(guardian.lastName || '').trim();
  var phone = classificationNormalizeGuardianPhone(guardian.phone);
  if (!first || !last) return 'نام ولی ناقص است';
  if (!/^09\d{9}$/.test(phone)) return 'شماره تماس ولی ناقص یا نامعتبر است';
  return 'اطلاعات ولی ناقص است';
}

/**
 * @param {object} props
 * @param {boolean} props.selectionMode — حالت انتخاب گروهی فعال است
 * @param {function} props.setSelectionMode
 * @param {object[]} props.missingStudents — هنرجویان بدون محل
 * @param {string[]} props.bulkIds
 * @param {function} props.setBulkIds
 * @param {object} props.managerUser
 * @param {object} [props.selectedCourse] — اختیاری؛ فقط برای fallback رشته
 * @param {function} props.onAssigned — بعد از ثبت موفق (برای رفرش لیست)
 * @param {boolean} props.canWrite
 */
function ClassificationInsideBulkAssignPanel(props) {
  var selectionMode = !!props.selectionMode;
  var setSelectionMode = typeof props.setSelectionMode === 'function' ? props.setSelectionMode : function () {};
  var missingStudents = Array.isArray(props.missingStudents) ? props.missingStudents : [];
  var bulkIds = Array.isArray(props.bulkIds) ? props.bulkIds : [];
  var setBulkIds = typeof props.setBulkIds === 'function' ? props.setBulkIds : function () {};
  var managerUser = props.managerUser || null;
  var selectedCourse = props.selectedCourse || null;
  var onAssigned = typeof props.onAssigned === 'function' ? props.onAssigned : function () {};
  var canWrite = props.canWrite !== false;
  var writeDisabledTitle = props.writeDisabledTitle
    ? String(props.writeDisabledTitle)
    : 'دسترسی نوشتن فعال نیست';

  var _modalOpen = React.useState(false);
  var modalOpen = _modalOpen[0];
  var setModalOpen = _modalOpen[1];

  var _phase = React.useState('idle'); // idle | checking | report | assigning | done
  var phase = _phase[0];
  var setPhase = _phase[1];

  var _rows = React.useState([]);
  var rows = _rows[0];
  var setRows = _rows[1];

  var _editingId = React.useState('');
  var editingId = _editingId[0];
  var setEditingId = _editingId[1];

  var _guardianDraft = React.useState({
    firstName: '',
    lastName: '',
    phone: '',
    relation: 'father',
  });
  var guardianDraft = _guardianDraft[0];
  var setGuardianDraft = _guardianDraft[1];

  function exitSelectionMode() {
    setSelectionMode(false);
    setBulkIds([]);
    setModalOpen(false);
    setPhase('idle');
    setRows([]);
    setEditingId('');
  }

  React.useEffect(function () {
    var allowed = {};
    missingStudents.forEach(function (st) {
      allowed[String(st.id)] = true;
    });
    setBulkIds(function (prev) {
      var list = Array.isArray(prev) ? prev : [];
      return list.filter(function (id) { return allowed[String(id)]; });
    });
  }, [missingStudents]);

  React.useEffect(function () {
    if (selectionMode && missingStudents.length === 0) {
      exitSelectionMode();
    }
  }, [selectionMode, missingStudents.length]);

  function resolveStoreUser(studentId) {
    var users = (typeof Store !== 'undefined' && Store.get().users) || [];
    var sid = String(studentId);
    return users.find(function (u) { return String(u.id) === sid; }) || null;
  }

  function preflightSelected() {
    if (!canWrite) {
      Actions.showToast(writeDisabledTitle, 'warning');
      return;
    }
    if (!managerUser || !managerUser.id) {
      Actions.showToast('نشست مدیر معتبر نیست.', 'error');
      return;
    }
    if (!bulkIds.length) {
      Actions.showToast('حداقل یک هنرجوی بدون محل را انتخاب کنید.', 'warning');
      return;
    }
    setModalOpen(true);
    setPhase('checking');
    setEditingId('');
    setRows([]);

    var selected = missingStudents.filter(function (st) {
      return bulkIds.indexOf(String(st.id)) >= 0;
    });

    Promise.all(
      selected.map(function (st) {
        var sid = String(st.id);
        var storeUser = resolveStoreUser(sid) || {
          id: sid,
          name: st.fullName,
          nationalId: st.nationalCode,
          natCode: st.nationalCode,
          major: st.majorCode || st.major,
          majorCode: st.majorCode,
          majorTitle: st.major,
          grade: st.grade,
        };
        if (typeof fetchStudentFamilyForStudentUser !== 'function') {
          return Promise.resolve({
            id: sid,
            fullName: st.fullName || sid,
            status: 'guardian_issue',
            included: true,
            reason: 'سرویس اطلاعات ولی در دسترس نیست',
            guardian: null,
            student: storeUser,
          });
        }
        return fetchStudentFamilyForStudentUser(storeUser)
          .then(function (family) {
            var g = family && family.guardian ? family.guardian : null;
            var ok = classificationGuardianIsComplete(g);
            return {
              id: sid,
              fullName: st.fullName || (family.student && family.student.fullName) || sid,
              status: ok ? 'ready' : 'guardian_issue',
              included: true,
              reason: ok ? '' : classificationGuardianIssueReason(g, ''),
              guardian: g,
              student: storeUser,
            };
          })
          .catch(function (err) {
            return {
              id: sid,
              fullName: st.fullName || sid,
              status: 'guardian_issue',
              included: true,
              reason: classificationGuardianIssueReason(null, (err && err.message) || 'خطا در استعلام ولی'),
              guardian: null,
              student: storeUser,
            };
          });
      }),
    ).then(function (list) {
      setRows(list);
      setPhase('report');
    });
  }

  function setRowIncluded(id, included) {
    setRows(function (prev) {
      return prev.map(function (r) {
        if (String(r.id) !== String(id)) return r;
        return Object.assign({}, r, { included: !!included });
      });
    });
  }

  function openGuardianEditor(row) {
    var g = row.guardian || {};
    setEditingId(String(row.id));
    setGuardianDraft({
      firstName: String(g.firstName || ''),
      lastName: String(g.lastName || ''),
      phone: classificationNormalizeGuardianPhone(g.phone),
      relation: String(g.relation || 'father') === 'mother' ? 'mother' : 'father',
    });
  }

  function saveGuardianDraft() {
    var first = String(guardianDraft.firstName || '').trim();
    var last = String(guardianDraft.lastName || '').trim();
    var phone = classificationNormalizeGuardianPhone(guardianDraft.phone);
    var relation = guardianDraft.relation === 'mother' ? 'mother' : 'father';
    if (!first || !last) {
      Actions.showToast('نام و نام خانوادگی ولی الزامی است.', 'warning');
      return;
    }
    if (!/^09\d{9}$/.test(phone)) {
      Actions.showToast('شماره تماس ولی باید با فرمت 09xxxxxxxxx باشد.', 'warning');
      return;
    }
    var nextGuardian = {
      firstName: first,
      lastName: last,
      fullName: first + ' ' + last,
      phone: phone,
      relation: relation,
      manualEntry: true,
    };
    setRows(function (prev) {
      return prev.map(function (r) {
        if (String(r.id) !== String(editingId)) return r;
        return Object.assign({}, r, {
          status: 'ready',
          reason: '',
          included: true,
          guardian: nextGuardian,
        });
      });
    });
    setEditingId('');
  }

  function readyIncludedRows() {
    return rows.filter(function (r) {
      return r.included !== false && r.status === 'ready';
    });
  }

  function issueIncludedRows() {
    return rows.filter(function (r) {
      return r.included !== false && r.status === 'guardian_issue';
    });
  }

  function buildInsideAssignPayload(row) {
    var g = row.guardian || {};
    var student = row.student || {};
    var schoolName =
      (managerUser && (managerUser.school || managerUser.schoolName)) ||
      student.school ||
      '';
    return {
      decisionMode: 'inside_school_classify',
      studentConfirmed: true,
      workplaceLocationScope: 'inside_school',
      orgName: schoolName,
      orgType: 'governmental',
      activityField: 'کارگاه هنرستان',
      consentNotRequired: true,
      consentWaivedReason: 'inside_school_manager_assign',
      parentInfoConfirmed: true,
      parentFirstName: String(g.firstName || ''),
      parentLastName: String(g.lastName || ''),
      parentPhone: classificationNormalizeGuardianPhone(g.phone),
      parentRelation: g.relation === 'mother' ? 'mother' : 'father',
      guardianName: String(g.fullName || [g.firstName, g.lastName].filter(Boolean).join(' ')),
      guardianPhone: classificationNormalizeGuardianPhone(g.phone),
      guardianRelation: g.relation === 'mother' ? 'mother' : 'father',
      guardianManualEntry: !!g.manualEntry,
      guardianSource: g.manualEntry ? 'manager_manual' : 'base_entity',
      major: student.majorCode || student.major || (selectedCourse && selectedCourse.major) || '',
      majorCode: student.majorCode || student.major || '',
      majorTitle: student.majorTitle || student.major || '',
      grade: student.grade,
      silent: true,
    };
  }

  function confirmAssignReady(evt) {
    if (evt && typeof evt.preventDefault === 'function') evt.preventDefault();
    if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
    var ready = readyIncludedRows();
    var unresolved = issueIncludedRows();
    if (!ready.length) {
      Actions.showToast(
        unresolved.length
          ? 'همهٔ انتخاب‌شده‌ها مورد دارند؛ تا تعیین تکلیف ولی هیچ ثبت محل داخلی انجام نمی‌شود.'
          : 'هیچ هنرجوی آماده‌ای برای ثبت محل داخل باقی نمانده است.',
        'warning',
        { mirrorToNotifications: false, durationMs: 5000 },
      );
      setPhase('report');
      return;
    }
    if (unresolved.length) {
      Actions.showToast(
        (typeof fa === 'function' ? fa(unresolved.length) : unresolved.length) +
          ' نفر هنوز مشکل ولی دارند و از ثبت کنار گذاشته می‌شوند.',
        'info',
        { mirrorToNotifications: false },
      );
    }
    if (!managerUser || !managerUser.id) {
      Actions.showToast('نشست مدیر معتبر نیست.', 'error', { mirrorToNotifications: false });
      return;
    }
    setPhase('assigning');
    var okCount = 0;
    var failList = [];
    var chain = Promise.resolve();
    ready.forEach(function (row) {
      chain = chain.then(function () {
        return Promise.resolve(
          Actions.assignLocationToStudent(
            row.id,
            buildInsideAssignPayload(row),
            managerUser.id,
          ),
        ).then(function (saved) {
          if (saved) {
            okCount += 1;
            setRows(function (prev) {
              return prev.map(function (r) {
                if (String(r.id) !== String(row.id)) return r;
                return Object.assign({}, r, { status: 'assigned', reason: '' });
              });
            });
          } else {
            failList.push(row.fullName || row.id);
            setRows(function (prev) {
              return prev.map(function (r) {
                if (String(r.id) !== String(row.id)) return r;
                return Object.assign({}, r, {
                  status: 'error',
                  reason: 'ثبت محل ناموفق بود',
                });
              });
            });
          }
        }).catch(function (err) {
          console.error('[ClassificationInsideBulkAssign] assign failed', err);
          failList.push(row.fullName || row.id);
          setRows(function (prev) {
            return prev.map(function (r) {
              if (String(r.id) !== String(row.id)) return r;
              return Object.assign({}, r, {
                status: 'error',
                reason: (err && err.message) || 'ثبت محل ناموفق بود',
              });
            });
          });
        });
      });
    });
    chain.then(function () {
      setPhase('done');
      if (okCount > 0) {
        Actions.showToast(
          (typeof fa === 'function' ? fa(okCount) : okCount) +
            ' هنرجو محل داخل هنرستان گرفتند.',
          'success',
          { mirrorToNotifications: false },
        );
        var assignedIds = {};
        ready.forEach(function (r) { assignedIds[String(r.id)] = true; });
        setBulkIds(function (prev) {
          return (Array.isArray(prev) ? prev : []).filter(function (id) {
            return !assignedIds[String(id)];
          });
        });
        onAssigned({ assignedCount: okCount, failedNames: failList });
      } else {
        Actions.showToast(
          'ثبت محل داخلی انجام نشد. در همین صفحه بمانید و موردها را اصلاح کنید.',
          'error',
          { mirrorToNotifications: false, durationMs: 5000 },
        );
        setPhase('report');
      }
      if (failList.length) {
        Actions.showToast(
          'ثبت برای این افراد ناموفق بود: ' + failList.join('، '),
          'warning',
          { mirrorToNotifications: false },
        );
      }
    }).catch(function (err) {
      console.error('[ClassificationInsideBulkAssign] chain failed', err);
      setPhase('report');
      Actions.showToast(
        (err && err.message) || 'خطا در ثبت گروهی محل داخل. لطفاً دوباره تلاش کنید.',
        'error',
        { mirrorToNotifications: false },
      );
    });
  }

  function closeModal() {
    if (phase === 'checking' || phase === 'assigning') return;
    setModalOpen(false);
    setPhase('idle');
    setEditingId('');
    if (phase === 'done') {
      setBulkIds([]);
      setRows([]);
      setSelectionMode(false);
    }
  }

  var readyCount = rows.filter(function (r) { return r.status === 'ready' && r.included !== false; }).length;
  var issueCount = rows.filter(function (r) { return r.status === 'guardian_issue' && r.included !== false; }).length;
  var assignedCount = rows.filter(function (r) { return r.status === 'assigned'; }).length;

  var faDigits = typeof fa === 'function' ? fa : function (v) { return v; };
  var missingCount = missingStudents.length;
  var selectedCount = bulkIds.length;
  var hasSelection = selectedCount > 0;
  var showCue = !selectionMode && missingCount > 0;
  var showActionBar = selectionMode && missingCount > 0;

  if (!showCue && !showActionBar && !modalOpen) return null;

  var cueBar = showCue
    ? React.createElement('section', {
        className: 'clsf-bulk-cue',
        'aria-label': 'ثبت گروهی محل داخل هنرستان',
      },
        React.createElement('div', { className: 'clsf-bulk-cue__text' },
          React.createElement('span', {
            className: 'material-symbols-outlined clsf-bulk-cue__icon',
            'aria-hidden': 'true',
          }, 'info'),
          React.createElement('p', null,
            faDigits(missingCount) + ' هنرجو بدون محل — می‌توانید محل داخل هنرستان را گروهی ثبت کنید'
          )
        ),
        React.createElement('button', {
          type: 'button',
          className: 'clsf-btn clsf-btn--primary clsf-bulk-cue__btn',
          disabled: !canWrite,
          title: canWrite ? '' : writeDisabledTitle,
          onClick: function () {
            if (!canWrite) return;
            setBulkIds(missingStudents.map(function (st) { return String(st.id); }));
            setSelectionMode(true);
          },
        },
          React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, 'group_add'),
          'شروع ثبت گروهی'
        )
      )
    : null;

  var actionBar = showActionBar
    ? React.createElement('section', {
        className: 'clsf-bulk-action',
        'aria-label': 'انتخاب هنرجو برای ثبت گروهی محل داخل',
      },
        React.createElement('div', { className: 'clsf-bulk-action__meta' },
          React.createElement('span', {
            className: 'material-symbols-outlined clsf-bulk-action__icon',
            'aria-hidden': 'true',
          }, 'checklist'),
          React.createElement('p', { className: 'clsf-bulk-action__summary' },
            hasSelection
              ? (faDigits(selectedCount) + ' نفر انتخاب شده از ' + faDigits(missingCount) + ' بدون محل')
              : ('هنرجویان بدون محل را از جدول تیک بزنید (' + faDigits(missingCount) + ')')
          )
        ),
        React.createElement('div', { className: 'clsf-bulk-action__controls' },
          hasSelection
            ? React.createElement('button', {
                type: 'button',
                className: 'clsf-link clsf-link--danger',
                onClick: exitSelectionMode,
              }, 'پاک کردن انتخاب')
            : null,
          React.createElement('button', {
            type: 'button',
            className: 'clsf-btn clsf-btn--primary',
            onClick: preflightSelected,
            disabled: !canWrite || !hasSelection,
            title: !canWrite
              ? writeDisabledTitle
              : (hasSelection ? '' : 'ابتدا حداقل یک هنرجو را انتخاب کنید'),
          },
            React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, 'home_work'),
            hasSelection
              ? ('ادامه — بررسی و ثبت (' + faDigits(selectedCount) + ')')
              : 'ادامه — بررسی و ثبت'
          )
        )
      )
    : null;

  return React.createElement(React.Fragment, null,
    cueBar,
    actionBar,

    React.createElement(Modal, {
      open: modalOpen,
      onClose: closeModal,
      title: 'ثبت محل داخل هنرستان — گزارش هنرجویان',
      size: 'xl',
      closeOnBackdrop: phase !== 'checking' && phase !== 'assigning',
      footer: React.createElement(React.Fragment, null,
        React.createElement(Btn, {
          variant: 'secondary',
          onClick: closeModal,
          disabled: phase === 'checking' || phase === 'assigning',
        }, phase === 'done' ? 'بستن' : 'انصراف'),
        phase === 'report'
          ? React.createElement(Btn, {
              variant: 'success',
              icon: 'check',
              onClick: confirmAssignReady,
              disabled: !!editingId || readyCount === 0,
              title: readyCount === 0
                ? 'تا وقتی حداقل یک نفر آماده نباشد، ثبت انجام نمی‌شود'
                : undefined,
            }, readyCount === 0
              ? 'ثبت ممکن نیست — همه مورددارند'
              : ('تأیید و ثبت محل برای آماده‌ها (' + faDigits(readyCount) + ')'))
          : null
      ),
    },
      phase === 'checking'
        ? React.createElement('div', { className: 'py-8 text-center text-sm text-slate-600 flex flex-col items-center gap-2' },
            React.createElement('span', { className: 'material-symbols-outlined animate-spin text-2xl text-sky-600' }, 'progress_activity'),
            'در حال بررسی اطلاعات ولی…'
          )
        : null,

      phase === 'assigning'
        ? React.createElement('div', { className: 'py-8 text-center text-sm text-slate-600 flex flex-col items-center gap-2' },
            React.createElement('span', { className: 'material-symbols-outlined animate-spin text-2xl text-emerald-600' }, 'progress_activity'),
            'در حال ثبت محل داخل هنرستان…'
          )
        : null,

      (phase === 'report' || phase === 'done')
        ? React.createElement('div', { className: 'space-y-4' },
            phase === 'report' && readyCount === 0
              ? React.createElement('div', {
                  className: 'rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-950 leading-relaxed',
                },
                  'هیچ هنرجوی آماده‌ای برای ثبت نیست. ابتدا اطلاعات ولی را برای مورددارها وارد کنید یا آن‌ها را از انتخاب خارج کنید؛ در غیر این صورت ثبت محل داخلی انجام نمی‌شود.'
                )
              : null,
            React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-3 gap-2' },
              React.createElement('div', { className: 'rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2' },
                React.createElement('div', { className: 'text-[11px] text-emerald-800/80' },
                  phase === 'done' ? 'ثبت‌شده بدون مشکل' : 'آماده ثبت'
                ),
                React.createElement('div', { className: 'text-lg font-bold text-emerald-900' },
                  faDigits(phase === 'done' ? assignedCount : readyCount)
                )
              ),
              React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 px-3 py-2' },
                React.createElement('div', { className: 'text-[11px] text-amber-800/80' }, 'مشکل اطلاعات ولی'),
                React.createElement('div', { className: 'text-lg font-bold text-amber-900' }, faDigits(issueCount))
              ),
              React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2' },
                React.createElement('div', { className: 'text-[11px] text-slate-500' }, 'کل بررسی‌شده'),
                React.createElement('div', { className: 'text-lg font-bold text-slate-800' }, faDigits(rows.length))
              )
            ),
            React.createElement('p', { className: 'text-xs text-slate-600 leading-relaxed' },
              phase === 'done'
                ? 'ثبت محل داخل فقط برای هنرجویان بدون مشکل انجام شد. وضعیت محل در همین صفحه به‌روز می‌شود.'
                : 'هنرجویان مورددار را از انتخاب خارج کنید یا اطلاعات ولی را وارد کنید. اگر همه مورددار بمانند، هیچ ثبت محلی انجام نمی‌شود.'
            ),
            React.createElement('div', { className: 'overflow-x-auto rounded-xl border border-slate-200' },
              React.createElement('table', { className: 'min-w-full text-sm' },
                React.createElement('thead', null,
                  React.createElement('tr', { className: 'border-b bg-slate-50 text-right text-slate-600' },
                    React.createElement('th', { className: 'py-2 px-3 w-12' }, 'شامل'),
                    React.createElement('th', { className: 'py-2 px-3' }, 'هنرجو'),
                    React.createElement('th', { className: 'py-2 px-3' }, 'وضعیت'),
                    React.createElement('th', { className: 'py-2 px-3' }, 'اقدام')
                  )
                ),
                React.createElement('tbody', null,
                  rows.map(function (row) {
                    var isIssue = row.status === 'guardian_issue';
                    var isReady = row.status === 'ready';
                    var isAssigned = row.status === 'assigned';
                    var isEditing = String(editingId) === String(row.id);
                    return React.createElement(React.Fragment, { key: row.id },
                      React.createElement('tr', {
                        className: 'border-b last:border-0 ' + (isIssue ? 'bg-amber-50/40' : ''),
                      },
                        React.createElement('td', { className: 'py-2 px-3' },
                          phase === 'report' && !isAssigned
                            ? React.createElement('input', {
                                type: 'checkbox',
                                checked: row.included !== false,
                                onChange: function (e) {
                                  setRowIncluded(row.id, e.target.checked);
                                },
                              })
                            : React.createElement('span', { className: 'text-slate-400' }, '—')
                        ),
                        React.createElement('td', { className: 'py-2 px-3 font-medium text-slate-800' }, row.fullName || row.id),
                        React.createElement('td', { className: 'py-2 px-3 text-xs' },
                          isAssigned
                            ? React.createElement(Badge, { variant: 'success' }, 'محل داخل ثبت شد')
                            : isReady
                              ? React.createElement(Badge, { variant: 'success' }, 'آماده ثبت')
                              : row.status === 'error'
                                ? React.createElement('span', { className: 'text-red-700' }, row.reason || 'خطا')
                                : React.createElement('span', { className: 'text-amber-800' }, row.reason || 'مشکل ولی')
                        ),
                        React.createElement('td', { className: 'py-2 px-3' },
                          phase === 'report' && isIssue
                            ? React.createElement(Btn, {
                                size: 'sm',
                                variant: 'secondary',
                                icon: 'edit',
                                onClick: function () { openGuardianEditor(row); },
                              }, isEditing ? 'در حال ویرایش…' : 'ورود اطلاعات ولی')
                            : null
                        )
                      ),
                      isEditing
                        ? React.createElement('tr', { key: row.id + '-edit', className: 'bg-white border-b' },
                            React.createElement('td', { colSpan: 4, className: 'px-3 py-3' },
                              React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-2' },
                                React.createElement(Input, {
                                  label: 'نام ولی',
                                  name: 'gFirst',
                                  value: guardianDraft.firstName,
                                  onChange: function (v) {
                                    setGuardianDraft(function (d) { return Object.assign({}, d, { firstName: v }); });
                                  },
                                }),
                                React.createElement(Input, {
                                  label: 'نام خانوادگی ولی',
                                  name: 'gLast',
                                  value: guardianDraft.lastName,
                                  onChange: function (v) {
                                    setGuardianDraft(function (d) { return Object.assign({}, d, { lastName: v }); });
                                  },
                                }),
                                React.createElement(Input, {
                                  label: 'شماره تماس ولی',
                                  name: 'gPhone',
                                  value: guardianDraft.phone,
                                  onChange: function (v) {
                                    setGuardianDraft(function (d) {
                                      return Object.assign({}, d, {
                                        phone: classificationNormalizeGuardianPhone(v),
                                      });
                                    });
                                  },
                                  placeholder: '09xxxxxxxxx',
                                  maxLength: 11,
                                }),
                                React.createElement(Select, {
                                  label: 'نسبت',
                                  name: 'gRel',
                                  value: guardianDraft.relation,
                                  onChange: function (v) {
                                    setGuardianDraft(function (d) { return Object.assign({}, d, { relation: v }); });
                                  },
                                  options: [
                                    { value: 'father', label: 'پدر' },
                                    { value: 'mother', label: 'مادر' },
                                  ],
                                })
                              ),
                              React.createElement('div', { className: 'flex gap-2 mt-3' },
                                React.createElement(Btn, { size: 'sm', icon: 'save', onClick: saveGuardianDraft }, 'ذخیره ولی و آماده کردن'),
                                React.createElement(Btn, {
                                  size: 'sm',
                                  variant: 'ghost',
                                  onClick: function () { setEditingId(''); },
                                }, 'لغو')
                              )
                            )
                          )
                        : null
                    );
                  })
                )
              )
            )
          )
        : null
    )
  );
}

/** جدول هنرجویان بدون محل با چک‌باکس جدا برای ثبت گروهی داخل */
function ClassificationMissingLocationTable(props) {
  var rows = Array.isArray(props.rows) ? props.rows : [];
  var bulkIds = Array.isArray(props.bulkIds) ? props.bulkIds : [];
  var onToggleBulk = typeof props.onToggleBulk === 'function' ? props.onToggleBulk : function () {};
  var canWrite = props.canWrite !== false;
  var emptyTitle = props.emptyTitle || 'موردی نیست';
  var enableBulk = !!props.enableBulk;

  if (!rows.length) {
    return React.createElement('p', { className: 'text-xs text-slate-500 py-3' }, emptyTitle);
  }

  return React.createElement('div', { className: 'overflow-x-auto rounded-xl border border-slate-200' },
    React.createElement('table', { className: 'min-w-full text-sm' },
      React.createElement('thead', null,
        React.createElement('tr', { className: 'border-b bg-slate-50 text-right text-slate-600' },
          enableBulk
            ? React.createElement('th', { className: 'py-2.5 px-3 w-14' }, 'ثبت محل')
            : React.createElement('th', { className: 'py-2.5 px-3 w-12' }, 'انتخاب'),
          React.createElement('th', { className: 'py-2.5 px-3' }, 'نام'),
          React.createElement('th', { className: 'py-2.5 px-3' }, 'پایه'),
          React.createElement('th', { className: 'py-2.5 px-3' }, 'رشته'),
          React.createElement('th', { className: 'py-2.5 px-3' }, 'وضعیت')
        )
      ),
      React.createElement('tbody', null,
        rows.map(function (st) {
          var sid = String(st.id);
          var bulkChecked = bulkIds.indexOf(sid) >= 0;
          return React.createElement('tr', {
            key: sid,
            className: 'border-b last:border-0 opacity-90 hover:bg-slate-50/80',
          },
            React.createElement('td', { className: 'py-2.5 px-3' },
              enableBulk
                ? React.createElement('input', {
                    type: 'checkbox',
                    disabled: !canWrite,
                    checked: bulkChecked,
                    onChange: function () { onToggleBulk(sid); },
                    title: 'انتخاب برای ثبت محل داخل هنرستان',
                  })
                : React.createElement('input', {
                    type: 'checkbox',
                    disabled: true,
                    checked: false,
                  })
            ),
            React.createElement('td', { className: 'py-2.5 px-3 font-medium text-slate-800' }, st.fullName || '—'),
            React.createElement('td', { className: 'py-2.5 px-3' },
              typeof classificationGradeLabel === 'function'
                ? classificationGradeLabel(st.grade)
                : String(st.grade || '—')
            ),
            React.createElement('td', { className: 'py-2.5 px-3' }, st.major || '—'),
            React.createElement('td', { className: 'py-2.5 px-3 text-xs text-amber-700' },
              st.ineligibilityReason || 'محل تأییدشده ندارد'
            )
          );
        })
      )
    )
  );
}
