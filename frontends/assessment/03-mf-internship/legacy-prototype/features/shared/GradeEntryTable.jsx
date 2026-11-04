// ===================== SHARED GRADE ENTRY TABLE =====================

var GRADE_LEVEL_OPTIONS = [
  { value: 3, label: 'بالاتر از حد انتظار', tone: 'high' },
  { value: 2, label: 'در حد انتظار', tone: 'mid' },
  { value: 1, label: 'پایین\u200cتر از حد انتظار', tone: 'low' },
];

var GRADE_LEVEL_SELECTED_CLASS = {
  high: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
  mid: 'bg-sky-600 text-white border-sky-600 shadow-sm',
  low: 'bg-rose-600 text-white border-rose-600 shadow-sm',
};

function gradeLevelLabel(value) {
  var n = Number(value);
  var match = GRADE_LEVEL_OPTIONS.find(function (opt) { return opt.value === n; });
  return match ? match.label : '';
}

function resolveCompetencyAttained(value) {
  return value !== false;
}

function gradeLevelValue(v) {
  if (v === null || v === undefined || v === '') return null;
  var n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function gradePreviewScore(line, student, preferStoredTotals) {
  var competency = resolveCompetencyAttained(line.competencyAttained);
  var supTech = gradeLevelValue(line.supervisorTech);
  var supReport = gradeLevelValue(line.supervisorReport);
  var supAtt = gradeLevelValue(line.supervisorAttendance);
  var sup =
    supTech != null && supReport != null && supAtt != null
      ? Utils.calcSupervisorScore(supTech, supReport, supAtt)
      : 0;
  var wsTech = gradeLevelValue(line.workshopTech);
  var wsAtt = gradeLevelValue(line.workshopAttendance);
  var ws =
    wsTech != null && wsAtt != null
      ? Utils.calcWorkshopScore(wsTech, wsAtt)
      : 0;
  var continuous = Utils.calcFinalScore(sup, ws);
  var finalScore = line.competencyAttained === false ? 0 : continuous;
  var competencyFailed = line.competencyAttained === false;
  var supComplete = supTech != null && supReport != null && supAtt != null;
  var wsComplete = wsTech != null && wsAtt != null;
  // عدم احراز شایستگی = ارزیابی کامل با نمره ۰ (معیارهای مربی/کارگاه لازم نیست)
  var complete = competencyFailed || (supComplete && wsComplete);
  var pass = !competencyFailed && complete && Utils.isGradePassing(continuous, line.competencyAttained);
  // در حالت فقط‌خواندن/نهایی: نمرهٔ ذخیره‌شدهٔ DB را نشان بده تا اعشار نامتعارف قایم نشود
  if (
    preferStoredTotals &&
    student &&
    student.finalScore != null &&
    Number.isFinite(Number(student.finalScore))
  ) {
    continuous =
      student.continuousScore != null && Number.isFinite(Number(student.continuousScore))
        ? Number(student.continuousScore)
        : continuous;
    finalScore = Number(student.finalScore);
    if (student.passStatus === 'pass' || student.passStatus === 'fail') {
      pass = student.passStatus === 'pass';
    } else {
      pass = !competencyFailed && complete && Utils.isGradePassing(continuous, line.competencyAttained);
    }
  }
  return {
    sup: sup,
    ws: ws,
    continuous: continuous,
    finalScore: finalScore,
    pass: pass,
    complete: complete,
    competency: competency,
    competencyFailed: competencyFailed,
  };
}

function gradeRowStateClass(score, profile, readOnly) {
  var classes = ['transition-colors'];
  if (score.competencyFailed) {
    classes.push('bg-rose-50/70');
  } else if (readOnly || (profile && profile.isFinalized)) {
    classes.push('bg-slate-50/70');
  } else if (!score.complete) {
    classes.push('bg-amber-50/40 hover:bg-amber-50/70');
  } else if (score.pass) {
    classes.push('bg-emerald-50/50 hover:bg-emerald-50/80');
  } else {
    classes.push('bg-rose-50/40 hover:bg-rose-50/70');
  }
  return classes.join(' ');
}

function gradeProfileHint(profile, actorRole) {
  if (!profile) return null;
  if (profile.isFinalized) {
    return React.createElement('div', {
      className: 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800',
    }, 'نمرات این کلاس نهایی شده است.');
  }
  if (profile.returnedToSupervisor) {
    return React.createElement('div', {
      className: 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900',
    }, 'کلاس برای اصلاح به مربی بازگشته است.');
  }
  if (actorRole === 'manager' && profile.pendingManagerReview) {
    return React.createElement('div', {
      className: 'rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900',
    }, 'ارسال مربی/کارگاه — آماده بررسی مدیر.');
  }
  if (actorRole === 'supervisor' && profile.supervisorSubmitStatus === 'submitted' && !profile.supervisorUnlocked) {
    return React.createElement('div', {
      className: 'rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-900',
    }, 'بخش مربی ناظر ثبت و ارسال شده — تا بازگشت یا بازگشایی قفل است.');
  }
  if (actorRole === 'workshop_expert' && profile.workshopSubmitStatus === 'submitted' && !profile.workshopUnlocked) {
    return React.createElement('div', {
      className: 'rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-900',
    }, 'بخش کارگاه ثبت و ارسال شده — تا بازگشت یا بازگشایی قفل است.');
  }
  return null;
}

function GradeEntryTable(props) {
  var actorRole = props.actorRole || 'supervisor';
  var profile = props.profile || {};
  var students = props.students || [];
  var draft = props.draft || {};
  var onDraftChange = props.onDraftChange || function () {};
  var canWrite = props.canWrite !== false;
  var readOnly = props.readOnly === true || profile.isFinalized;

  var showSupervisorCols = actorRole === 'manager' || actorRole === 'supervisor';
  var showWorkshopCols = actorRole === 'manager' || actorRole === 'workshop_expert';
  var showCompetencyCol = actorRole === 'manager';
  var supColCount = showSupervisorCols ? 3 : 0;
  var wsColCount = showWorkshopCols ? 2 : 0;

  function lineFor(student) {
    var sid = student.studentUserId;
    var fromDraft = draft[sid];
    var base = fromDraft || {
      supervisorTech: student.supervisor && student.supervisor.technicalActivity,
      supervisorReport: student.supervisor && student.supervisor.reportQuality,
      supervisorAttendance: student.supervisor && student.supervisor.attendance,
      workshopTech: student.workshop && student.workshop.technicalActivity,
      workshopAttendance: student.workshop && student.workshop.attendance,
      competencyAttained: student.competencyAttained,
    };
    var competency = fromDraft && fromDraft.competencyAttained === false
      ? false
      : resolveCompetencyAttained(base.competencyAttained);
    return Object.assign({}, base, { competencyAttained: competency });
  }

  function setField(sid, patch) {
    onDraftChange(Object.assign({}, draft, {
      [sid]: Object.assign({}, lineFor({ studentUserId: sid, supervisor: {}, workshop: {} }), draft[sid] || {}, patch),
    }));
  }

  function levelButtons(sid, field, value, disabled, sectionTone) {
    var current = gradeLevelValue(value);
    var lockedClass = sectionTone === 'workshop'
      ? 'ring-1 ring-violet-100'
      : 'ring-1 ring-indigo-100';
    return React.createElement('div', {
      className: 'flex flex-col gap-1 min-w-[108px] ' + (disabled ? 'opacity-60' : lockedClass),
    },
      GRADE_LEVEL_OPTIONS.map(function (opt) {
        var isSelected = current === opt.value;
        return React.createElement('button', {
          key: opt.value,
          type: 'button',
          disabled: disabled,
          title: opt.label,
          onClick: function () {
            if (disabled) return;
            setField(sid, { [field]: isSelected ? null : opt.value });
          },
          className:
            'px-2 py-1 rounded-lg text-[10px] leading-snug font-semibold border transition-all text-center ' +
            (isSelected
              ? GRADE_LEVEL_SELECTED_CLASS[opt.tone]
              : 'border-slate-200 text-slate-600 hover:border-teal-300 hover:bg-teal-50/50') +
            (disabled ? ' cursor-not-allowed' : ''),
        }, opt.label);
      }),
    );
  }

  function canEditSupervisor() {
    if (readOnly) return false;
    if (actorRole === 'workshop_expert') return false;
    if (actorRole === 'manager') return true;
    if (actorRole === 'supervisor' && profile.supervisorSubmitStatus === 'submitted' && !profile.supervisorUnlocked) return false;
    return actorRole === 'supervisor';
  }

  function canEditWorkshop() {
    if (readOnly) return false;
    if (actorRole === 'supervisor') return false;
    if (actorRole === 'manager') return true;
    if (actorRole === 'workshop_expert' && profile.workshopSubmitStatus === 'submitted' && !profile.workshopUnlocked) return false;
    return actorRole === 'workshop_expert';
  }

  function canEditCompetency() {
    return !readOnly && actorRole === 'manager' && canWrite;
  }

  function competencyCell(sid, line) {
    var attained = resolveCompetencyAttained(line.competencyAttained);
    return React.createElement('div', { className: 'flex flex-col gap-1.5 min-w-[132px]' },
      React.createElement('button', {
        type: 'button',
        disabled: !canEditCompetency(),
        onClick: function () { setField(sid, { competencyAttained: true }); },
        className:
          'px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ' +
          (attained
            ? 'bg-emerald-100 text-emerald-800 border-emerald-300 shadow-sm'
            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-200'),
      }, 'احراز شایستگی'),
      React.createElement('button', {
        type: 'button',
        disabled: !canEditCompetency(),
        onClick: function () { setField(sid, { competencyAttained: false }); },
        className:
          'px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ' +
          (line.competencyAttained === false
            ? 'bg-rose-100 text-rose-800 border-rose-300 shadow-sm'
            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-rose-200'),
      }, 'عدم احراز شایستگی'),
      line.competencyAttained === false &&
        React.createElement('p', {
          className: 'text-[10px] leading-5 text-slate-500 mt-0.5',
        }, 'مردود — نمره\u200cدهی غیرفعال'),
    );
  }

  function statusCell(score, line) {
    if (line.competencyAttained === false || score.competencyFailed) {
      return React.createElement(Badge, { variant: 'danger' }, 'مردود');
    }
    if (!score.complete) {
      return React.createElement(Badge, { variant: 'warning' }, 'ناقص');
    }
    return React.createElement(
      Badge,
      { variant: score.pass ? 'success' : 'danger' },
      score.pass ? 'قبول' : 'مردود',
    );
  }

  function formatStoredGradeScore(value) {
  var n = Number(value);
  if (!Number.isFinite(n)) return '—';
  // تا ۲ رقم تا اعشار نامتعارف (مثل ۱۷٫۸۳) دیده شود؛ ربع‌ها هم واضح بمانند
  return (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '.0');
}

function scoreCell(score) {
    if (score.competencyFailed) {
      return React.createElement('div', { className: 'flex flex-col items-center justify-center text-center leading-tight' },
        React.createElement('div', { className: 'font-bold text-base text-rose-700' }, '0.0'),
        React.createElement('div', { className: 'text-[10px] text-rose-600 mt-0.5' }, 'عدم احراز شایستگی'),
      );
    }
    var tone = !score.complete
      ? 'text-slate-500'
      : score.pass
        ? 'text-emerald-700'
        : 'text-rose-700';
    return React.createElement('div', { className: 'flex flex-col items-center justify-center text-center leading-tight' },
      React.createElement('div', { className: 'font-bold text-base ' + tone }, formatStoredGradeScore(score.finalScore)),
      score.complete && !score.pass && score.competency &&
        React.createElement('div', { className: 'text-[10px] text-rose-600 mt-0.5' },
          'زیر ' + Utils.GRADE_PASS_MIN_SCORE,
        ),
    );
  }

  var supLocked = !canEditSupervisor();
  var wsLocked = !canEditWorkshop();
  var thBase = 'p-2 border border-slate-200 text-xs font-semibold';
  var tdBase = 'p-2 border border-slate-200 align-top';
  var tdCenter = 'p-2 border border-slate-200 text-center align-middle';

  function centeredCellContent(children) {
    return React.createElement(
      'div',
      { className: 'flex h-full min-h-[84px] w-full items-center justify-center' },
      children,
    );
  }

  return React.createElement('div', { className: 'overflow-x-auto space-y-3' },
    gradeProfileHint(profile, actorRole),
    React.createElement('div', {
      className: 'rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-600 leading-6',
    },
      React.createElement('span', { className: 'font-semibold text-slate-700' }, 'سطح ارزیابی: '),
      GRADE_LEVEL_OPTIONS.map(function (opt, idx) {
        return React.createElement(React.Fragment, { key: opt.value },
          idx > 0 && React.createElement('span', { className: 'mx-1.5 text-slate-300' }, '|'),
          React.createElement('span', null, opt.label),
        );
      }),
      React.createElement('span', { className: 'mx-2 text-slate-300' }, '•'),
      React.createElement('span', null,
        'حداقل نمره برای قبولی: ',
        React.createElement('span', { className: 'font-bold text-slate-800' }, Utils.GRADE_PASS_MIN_SCORE),
      ),
    ),
    React.createElement('table', { className: 'w-full text-sm border-collapse min-w-[960px]' },
      React.createElement('thead', null,
        React.createElement('tr', { className: 'bg-slate-100 text-slate-700' },
          React.createElement('th', { className: thBase + ' w-12 text-center', rowSpan: 2 }, 'ردیف'),
          React.createElement('th', { className: thBase + ' min-w-[140px] text-center', rowSpan: 2 }, 'نام و نام\u200cخانوادگی'),
          showCompetencyCol && React.createElement('th', {
            className: thBase + ' min-w-[150px] text-center',
            rowSpan: 2,
          },
            React.createElement('div', { className: 'leading-5' }, 'شایستگی\u200cهای غیرفنی ایمنی و بهداشت و نگرش'),
            React.createElement('div', { className: 'text-[10px] font-normal text-slate-500 mt-1' },
              'احراز / عدم احراز — در جمع نمره لحاظ نمی\u200cشود',
            ),
          ),
          React.createElement('th', { className: thBase + ' w-20 text-center', rowSpan: 2 }, 'وضعیت'),
          React.createElement('th', { className: thBase + ' w-24 text-center', rowSpan: 2 }, 'نمره'),
          showSupervisorCols && React.createElement('th', {
            className: thBase + ' text-center bg-indigo-50 text-indigo-900',
            colSpan: supColCount,
          }, 'معیارهای ارزشیابی مربی ناظر'),
          showWorkshopCols && React.createElement('th', {
            className: thBase + ' text-center bg-violet-50 text-violet-900',
            colSpan: wsColCount,
          }, 'معیارهای ارزشیابی سرپرست کارگاه'),
        ),
        React.createElement('tr', { className: 'bg-slate-50 text-slate-600' },
          showSupervisorCols && React.createElement('th', { className: thBase + ' bg-indigo-50/60' }, 'فعالیت تخصصی'),
          showSupervisorCols && React.createElement('th', { className: thBase + ' bg-indigo-50/60' }, 'گزارش کار'),
          showSupervisorCols && React.createElement('th', { className: thBase + ' bg-indigo-50/60' }, 'حضور'),
          showWorkshopCols && React.createElement('th', { className: thBase + ' bg-violet-50/60' }, 'فعالیت تخصصی'),
          showWorkshopCols && React.createElement('th', { className: thBase + ' bg-violet-50/60' }, 'حضور'),
        ),
      ),
      React.createElement('tbody', null,
        students.map(function (student, idx) {
          var line = lineFor(student);
          var preferStored =
            !!readOnly || !!(profile && profile.isFinalized);
          var score = gradePreviewScore(line, student, preferStored);
          var competencyBlocked = line.competencyAttained === false;
          var sidaRowLocked = !!student.sidaSentAt;
          return React.createElement('tr', {
            key: student.studentUserId,
            className: gradeRowStateClass(score, profile, readOnly),
          },
            React.createElement('td', { className: tdCenter + ' text-slate-500 font-medium' },
              centeredCellContent(idx + 1),
            ),
            React.createElement('td', { className: tdCenter + ' font-semibold text-slate-800' },
              centeredCellContent(student.studentName || '—'),
            ),
            showCompetencyCol && React.createElement('td', { className: tdBase },
              sidaRowLocked
                ? React.createElement('span', { className: 'text-xs text-slate-500' }, 'ثبت‌شده در سیدا')
                : competencyCell(student.studentUserId, line),
            ),
            React.createElement('td', { className: tdCenter },
              centeredCellContent(statusCell(score, line)),
            ),
            React.createElement('td', { className: tdCenter },
              centeredCellContent(scoreCell(score)),
            ),
            showSupervisorCols && React.createElement('td', { className: tdBase + ' bg-indigo-50/20' },
              levelButtons(student.studentUserId, 'supervisorTech', line.supervisorTech, supLocked || !canWrite || competencyBlocked || sidaRowLocked, 'supervisor'),
            ),
            showSupervisorCols && React.createElement('td', { className: tdBase + ' bg-indigo-50/20' },
              levelButtons(student.studentUserId, 'supervisorReport', line.supervisorReport, supLocked || !canWrite || competencyBlocked || sidaRowLocked, 'supervisor'),
            ),
            showSupervisorCols && React.createElement('td', { className: tdBase + ' bg-indigo-50/20' },
              levelButtons(student.studentUserId, 'supervisorAttendance', line.supervisorAttendance, supLocked || !canWrite || competencyBlocked || sidaRowLocked, 'supervisor'),
            ),
            showWorkshopCols && React.createElement('td', { className: tdBase + ' bg-violet-50/20' },
              levelButtons(student.studentUserId, 'workshopTech', line.workshopTech, wsLocked || !canWrite || competencyBlocked || sidaRowLocked, 'workshop'),
            ),
            showWorkshopCols && React.createElement('td', { className: tdBase + ' bg-violet-50/20' },
              levelButtons(student.studentUserId, 'workshopAttendance', line.workshopAttendance, wsLocked || !canWrite || competencyBlocked || sidaRowLocked, 'workshop'),
            ),
          );
        }),
      ),
    ),
  );
}

function buildGradeLinesFromDraft(students, draft) {
  return (students || []).map(function (student) {
    var sid = student.studentUserId;
    var line = draft[sid] || {};
    return {
      studentUserId: sid,
      supervisorTech: line.supervisorTech,
      supervisorReport: line.supervisorReport,
      supervisorAttendance: line.supervisorAttendance,
      workshopTech: line.workshopTech,
      workshopAttendance: line.workshopAttendance,
      competencyAttained: line.competencyAttained === false ? false : true,
    };
  });
}

function initGradeDraftFromStudents(students) {
  var draft = {};
  (students || []).forEach(function (s) {
    draft[s.studentUserId] = {
      supervisorTech: s.supervisor && s.supervisor.technicalActivity,
      supervisorReport: s.supervisor && s.supervisor.reportQuality,
      supervisorAttendance: s.supervisor && s.supervisor.attendance,
      workshopTech: s.workshop && s.workshop.technicalActivity,
      workshopAttendance: s.workshop && s.workshop.attendance,
      competencyAttained: s.competencyAttained !== false,
    };
  });
  return draft;
}
