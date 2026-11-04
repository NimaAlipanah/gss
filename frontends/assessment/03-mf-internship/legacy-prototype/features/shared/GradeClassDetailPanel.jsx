// ===================== GRADE CLASS DETAIL (compact) =====================

function renderGradeFlowTimelineEmbed(classId) {
  var id = String(classId || '').trim();
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return React.createElement(
      'div',
      { className: 'text-sm text-slate-500 py-4 text-center' },
      'گردش\u200cکار پس از شروع ثبت نمره نمایش داده می\u200cشود.',
    );
  }
  return React.createElement('div', {
    className: 'internship-grade-flow-timeline-embed w-full min-h-[240px]',
    'data-operational-class-id': id,
  });
}

function gradeDispatchTimelineResync(classId) {
  if (typeof window === 'undefined' || !classId) return;
  window.dispatchEvent(
    new CustomEvent('internship:grade-timeline-resync', {
      detail: { operationalClassId: String(classId) },
    }),
  );
}

function gradeLooksLikeOpaqueId(value) {
  var v = String(value || '').trim();
  if (!v) return false;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) return true;
  if (/^cll:/i.test(v)) return true;
  if (v.length >= 18 && !/\s/.test(v)) return true;
  return false;
}

function gradeResolveSummaryMajorLabel(classSummary) {
  if (!classSummary) return '—';
  var labeled = String(classSummary.majorLabel || '').trim();
  if (labeled && !gradeLooksLikeOpaqueId(labeled) && !/^\d+$/.test(labeled)) return labeled;
  var raw = String(classSummary.major || classSummary.majorLabel || '').trim();
  if (/^\d+$/.test(raw) && typeof getSidaMajorLabel === 'function') {
    return String(getSidaMajorLabel(raw) || '').trim() || '—';
  }
  return labeled || raw || '—';
}

function gradeResolveSummaryMajorGroupLabel(classSummary) {
  if (!classSummary) return '—';
  var labeled = String(classSummary.majorGroupLabel || '').trim();
  if (labeled && !gradeLooksLikeCatalogCode(labeled)) return labeled;
  var majorId = String(classSummary.major || classSummary.majorLabel || '').trim();
  if (/^\d+$/.test(majorId) && typeof getSidaMajorBranch === 'function') {
    var branch = String(getSidaMajorBranch(majorId) || '').trim();
    if (branch && !gradeLooksLikeCatalogCode(branch)) return branch;
  }
  return '—';
}

function gradeResolvePersonLine(name, nationalId) {
  var n = String(name || '').trim();
  var nat = String(nationalId || '').trim();
  if (n && !gradeLooksLikeOpaqueId(n)) return n + (nat ? (' · ' + classDetailFaDigits(nat)) : '');
  if (nat) return 'کد ملی ' + classDetailFaDigits(nat);
  return '—';
}

function gradeCompactSummaryRow(label, value) {
  return React.createElement('div', {
    key: label,
    className: 'flex items-baseline justify-between gap-3 py-1 border-b border-slate-100 last:border-0',
  },
    React.createElement('span', { className: 'text-[11px] text-slate-500 shrink-0' }, label),
    React.createElement('span', {
      className: 'text-xs font-semibold text-slate-800 text-left truncate',
      title: String(value || ''),
    }, value || '—'),
  );
}

function GradeClassDetailPanel(props) {
  var classSummary = props.classSummary;
  var profile = props.profile || {};
  var isOutside = classSummary && String(classSummary.locationScope || '') === 'outside_school';
  var majorLabel = gradeResolveSummaryMajorLabel(classSummary);
  var majorGroupLabel = gradeResolveSummaryMajorGroupLabel(classSummary);
  var permitLabel = classSummary && classSummary.courseTitle
    ? classSummary.courseTitle
    : (classSummary && classSummary.permitCode && !gradeLooksLikeOpaqueId(classSummary.permitCode)
      ? classSummary.permitCode
      : '—');
  var progressLabel = profile
    ? gradeFa(profile.studentsCompleteCount || 0) + ' از ' + gradeFa(profile.studentCount || 0) + ' هنرجو'
    : classSummary
      ? gradeFa(classSummary.studentCount || 0) + ' هنرجو'
      : '—';

  return React.createElement(Card, { title: 'خلاصه کلاس', padding: true },
    props.returnedAlert,
    props.sectionLockedAlert,
    React.createElement('div', { className: 'flex flex-wrap items-center gap-1.5 mb-2' },
      React.createElement(Badge, { variant: profile.isFinalized ? 'success' : 'primary' },
        profile.workflowStatusLabel || 'شروع نشده',
      ),
      profile.pendingManagerReview && React.createElement(Badge, { variant: 'warning' }, 'در دست بررسی'),
      profile.returnedToSupervisor && React.createElement(Badge, { variant: 'warning' }, 'بازگشت برای اصلاح'),
      (profile.gradesIncomplete || profile.classificationRosterStaleActive) &&
        React.createElement(Badge, { variant: 'warning' }, 'نمرات ناقص'),
      profile.isFinalized && React.createElement(Badge, { variant: 'success' }, 'نهایی'),
    ),
    (profile.gradesIncomplete || profile.classificationRosterStaleActive) &&
      React.createElement(Alert, { variant: 'warning', className: 'mb-2 py-2 text-xs' },
        profile.gradesIncompleteMessage ||
          'نمرات این کلاس ناقص است. مدیر باید نمرات را ویرایش و تکمیل کند.',
      ),
    props.showSupervisorSubmittedAlert && React.createElement(Alert, { variant: 'info', className: 'mb-2 py-2 text-xs' },
      profile.supervisorSubmittedBadge || 'نمره ثبت\u200cشده توسط مربی ناظر',
    ),
    classSummary
      ? React.createElement('div', { className: 'space-y-0.5' },
          gradeCompactSummaryRow('مجوز دوره', permitLabel),
          gradeCompactSummaryRow('رشته', majorLabel),
          gradeCompactSummaryRow('گروه رشته', majorGroupLabel),
          gradeCompactSummaryRow(
            'پایه / سال',
            classDetailGradeLabel(classSummary.grade) +
              ' · ' +
              classDetailFaDigits(classSummary.academicYear || '—'),
          ),
          gradeCompactSummaryRow(
            'محل / نوع',
            classDetailLocationLabel(classSummary.locationScope) +
              ' · ' +
              classDetailPeriodLabel(classSummary.periodType),
          ),
          gradeCompactSummaryRow('پیشرفت ثبت', progressLabel),
          gradeCompactSummaryRow(
            'مربی ناظر',
            gradeResolvePersonLine(classSummary.supervisorName, classSummary.supervisorNationalId),
          ),
          isOutside && gradeCompactSummaryRow(
            'کارشناس کارگاه',
            gradeResolvePersonLine(classSummary.workshopExpertName, classSummary.workshopExpertNationalId),
          ),
        )
      : React.createElement('p', { className: 'text-xs text-slate-500' }, 'اطلاعات کلاس در دسترس نیست.'),
  );
}
