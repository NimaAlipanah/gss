// ===================== CLASS DETAIL PAGE =====================

function classDetailFaDigits(value) {
  if (value == null || value === '') return '—';
  if (typeof classificationFaDigits === 'function') return classificationFaDigits(value);
  return typeof fa === 'function' ? fa(value) : String(value);
}

function classDetailLocationLabel(value) {
  if (typeof classificationLocationScopeLabel === 'function') {
    return classificationLocationScopeLabel(value);
  }
  if (value === 'inside_school') return 'داخل هنرستان';
  if (value === 'outside_school') return 'خارج هنرستان';
  return value || '—';
}

function classDetailPeriodLabel(value) {
  if (typeof classificationPeriodTypeLabel === 'function') {
    return classificationPeriodTypeLabel(value);
  }
  if (value === 'during_year') return 'ضمن\u200cسال';
  if (value === 'summer') return 'تابستان';
  return value || '—';
}

function classDetailGradeLabel(grade) {
  if (typeof classificationGradeLabel === 'function') return classificationGradeLabel(grade);
  var g = String(grade || '').trim();
  if (!g) return '—';
  return 'پایه ' + classDetailFaDigits(g);
}

function classDetailFormData(cls) {
  return cls && cls.formData && typeof cls.formData === 'object' ? cls.formData : {};
}

function classDetailInfoTile(item) {
  return React.createElement('div', {
    key: item.label,
    className: 'rounded-lg bg-white/80 border border-slate-200 px-3 py-2',
  },
    React.createElement('div', { className: 'text-[11px] text-slate-500' }, item.label),
    React.createElement('div', {
      className: 'font-semibold text-slate-900 mt-0.5 break-words',
      title: String(item.value || ''),
    }, item.value || '—')
  );
}

function classDetailStaffPersonBlock(opts) {
  var title = opts && opts.title ? opts.title : '—';
  var icon = opts && opts.icon ? opts.icon : 'badge';
  var name = String((opts && opts.name) || '').trim() || '—';
  var nationalId = String((opts && opts.nationalId) || '').trim();
  return React.createElement('div', {
    className: 'rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 h-full',
  },
    React.createElement('div', { className: 'flex items-center gap-2 mb-3' },
      React.createElement('span', {
        className: 'inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700',
      },
        React.createElement('span', { className: 'material-symbols-outlined text-lg leading-none' }, icon)
      ),
      React.createElement('span', { className: 'text-sm font-bold text-slate-800' }, title)
    ),
    React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm' },
      classDetailInfoTile({ label: 'نام', value: name }),
      classDetailInfoTile({
        label: 'کد ملی',
        value: nationalId ? classDetailFaDigits(nationalId) : '—',
      })
    )
  );
}

function classDetailCollapsibleSection(props) {
  var title = props.title || '';
  var icon = props.icon || 'folder';
  var subtitle = props.subtitle || '';
  var badge = props.badge || null;
  var defaultOpen = props.defaultOpen === true;
  var _st = React.useState(defaultOpen);
  var open = _st[0];
  var setOpen = _st[1];
  return React.createElement('section', { className: 'card dashboard-card-shell' },
    React.createElement('button', {
      type: 'button',
      className:
        'w-full dashboard-card-head flex items-center justify-between gap-3 flex-wrap px-4 md:px-5 py-3 border-b border-[var(--border)] text-right bg-transparent cursor-pointer hover:bg-slate-50/80 transition-colors',
      onClick: function () { setOpen(function (v) { return !v; }); },
      'aria-expanded': open,
    },
      React.createElement('div', { className: 'flex items-center gap-2 min-w-0 flex-1' },
        icon
          ? React.createElement('span', { className: 'material-symbols-outlined text-slate-500 text-lg' }, icon)
          : null,
        React.createElement('div', { className: 'min-w-0 text-right' },
          React.createElement('h3', { className: 'font-bold text-slate-900 text-sm md:text-[0.95rem] truncate' }, title),
          subtitle
            ? React.createElement('p', { className: 'text-xs text-slate-500 mt-0.5 truncate' }, subtitle)
            : null
        )
      ),
      React.createElement('div', { className: 'flex items-center gap-2 shrink-0' },
        badge,
        React.createElement('span', { className: 'material-symbols-outlined text-slate-500' }, open ? 'expand_less' : 'expand_more')
      )
    ),
    open
      ? React.createElement('div', { className: 'p-4 md:p-5 fade-in' }, props.children)
      : null
  );
}

function classDetailWorkflowEventRow(ev, rowKey) {
  var meta = classDetailEventActionMeta(ev.action, ev.actionFa);
  return React.createElement('div', {
    key: rowKey,
    className: 'rounded-xl border border-slate-200 bg-white px-2.5 py-2',
  },
    React.createElement('div', { className: 'flex items-center justify-between gap-2 flex-wrap' },
      React.createElement('div', { className: 'flex items-center gap-1.5 flex-wrap' },
        React.createElement('span', {
          className: 'inline-flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600',
        },
          React.createElement('span', { className: 'material-symbols-outlined text-[14px] leading-none' }, meta.icon)
        ),
        React.createElement('span', { className: 'text-[11px] font-bold text-slate-800' }, meta.label),
        React.createElement(Badge, { variant: meta.badgeVariant }, 'ثبت شده')
      ),
      React.createElement('span', { className: 'text-[11px] text-slate-500' },
        classDetailFormatEventTime(ev.createdAt)
      )
    ),
    React.createElement('p', { className: 'mt-1 text-[11px] text-slate-500' },
      'توسط ' + classDetailActorRoleFa(ev.actorRole)
    ),
    React.createElement('p', { className: 'mt-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-600' },
      classDetailStatusRouteLabel(ev.fromStatus, ev.toStatus)
    ),
    React.createElement('p', { className: 'mt-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-700' },
      ev.comment || 'برای این اقدام توضیحی ثبت نشده است.'
    )
  );
}

function classificationStatusBadge(cls) {
  if (cls && cls.gradesFinalized === true) {
    return React.createElement(ClassificationStatusTag, { tone: 'warning' }, 'نمرات نهایی‌شده');
  }
  var state = String(cls.flowBusinessState || cls.currentNode || cls.status || '').trim();
  if (
    cls.classificationComplete === true ||
    state === 'classification_complete' ||
    state === 'end_classification_complete' ||
    state === 'ready_for_staff' ||
    state === 'end_class_ready_for_staff'
  ) {
    if (state === 'ready_for_staff' || state === 'end_class_ready_for_staff') {
      return React.createElement(ClassificationStatusTag, { tone: 'warning' }, 'آماده تخصیص نیرو');
    }
    return React.createElement(ClassificationStatusTag, { tone: 'success' }, 'کلاس‌بندی تکمیل‌شده');
  }
  if (String(cls.status || '') === 'draft' || state === 'draft' || state === 'end_draft_saved') {
    return React.createElement(ClassificationStatusTag, { tone: 'neutral' }, 'پیش‌نویس');
  }
  if (String(cls.status || '') === 'active') {
    return React.createElement(ClassificationStatusTag, { tone: 'info' }, 'فعال');
  }
  return React.createElement(ClassificationStatusTag, { tone: 'neutral' }, cls.status || '—');
}

function classDetailFormatEventTime(value) {
  if (!value) return '—';
  try {
    if (typeof Formatters !== 'undefined' && Formatters.toPersianDigits && typeof DateUtils !== 'undefined' && DateUtils.formatDisplayDateTime) {
      return Formatters.toPersianDigits(DateUtils.formatDisplayDateTime(value));
    }
  } catch (e) { /* fallback */ }
  return classDetailFaDigits(value);
}

function classDetailActorRoleFa(role) {
  var r = String(role || '').trim().toLowerCase();
  if (r === 'manager' || r === 'school_manager') return 'مدیر هنرستان';
  if (r === 'system' || r === 'flow' || r === 'flow_runtime') return 'سامانه';
  if (r === 'region_expert') return 'کارشناس منطقه';
  if (r === 'province_expert') return 'کارشناس استان';
  if (r === 'hq') return 'ستاد';
  return role || 'سامانه';
}

function classDetailNodeFa(raw) {
  var v = String(raw || '').trim();
  if (!v) return '';
  var map = {
    draft: 'پیش‌نویس',
    active: 'فعال',
    archived: 'بایگانی',
    course_selected: 'مجوز انتخاب شد',
    class_created: 'کلاس ساخته شد',
    supervisor_assigned: 'مربی تخصیص یافت',
    classification_complete: 'کلاس‌بندی تکمیل شد',
    ready_for_staff: 'آماده تخصیص نیرو',
    end_draft_saved: 'پایان ذخیره پیش‌نویس',
    end_classification_complete: 'پایان تکمیل کلاس‌بندی',
    end_class_ready_for_staff: 'آماده تخصیص نیروی اداری',
    end_cancelled: 'لغو شده',
    step_select_course: 'انتخاب مجوز',
    step_create_class: 'ایجاد کلاس و هنرجویان',
    step_assign_supervisor: 'تخصیص مربی ناظر',
    step_classification_summary: 'خلاصه و تأیید نهایی',
    side_effect_finalize_class: 'نهایی‌سازی کلاس',
    notify_class_ready_for_staff: 'اعلان آمادگی تخصیص نیرو',
    start: 'شروع',
  };
  return map[v] || map[v.toLowerCase()] || v;
}

function classDetailEventActionMeta(action, actionFa) {
  var a = String(action || '').trim().toLowerCase();
  var fallback = {
    flow_started: 'شروع گردش‌کار',
    draft_saved: 'ذخیره پیش‌نویس',
    wizard_step_saved: 'ذخیره گام ویزارد',
    classification_complete: 'تکمیل کلاس‌بندی',
    updated: 'به‌روزرسانی کلاس',
    archived: 'بایگانی کلاس',
    submitted: 'ارسال برای ادامه',
    flow_step: 'پیشرفت گردش‌کار',
    rejected: 'لغو فرایند',
  };
  var labelRaw = String(actionFa || '').trim() || fallback[a] || action || 'رویداد';
  // اگر هنوز انگلیسی آمد، برگردان فارسی
  var label = fallback[String(labelRaw).toLowerCase()] || classDetailNodeFa(labelRaw) || labelRaw;
  if (/^[a-z0-9_\-]+$/i.test(label)) {
    label = fallback[label.toLowerCase()] || classDetailNodeFa(label) || 'رویداد فرایند';
  }
  var map = {
    flow_started: { icon: 'flag', badgeVariant: 'primary', iconClass: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
    draft_saved: { icon: 'draft', badgeVariant: 'warning', iconClass: 'border-amber-200 bg-amber-50 text-amber-700' },
    wizard_step_saved: { icon: 'save', badgeVariant: 'info', iconClass: 'border-sky-200 bg-sky-50 text-sky-700' },
    classification_complete: { icon: 'task_alt', badgeVariant: 'success', iconClass: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
    updated: { icon: 'edit_note', badgeVariant: 'primary', iconClass: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
    archived: { icon: 'inventory_2', badgeVariant: 'default', iconClass: 'border-slate-200 bg-slate-50 text-slate-600' },
    submitted: { icon: 'send', badgeVariant: 'primary', iconClass: 'border-blue-200 bg-blue-50 text-blue-700' },
    flow_step: { icon: 'alt_route', badgeVariant: 'info', iconClass: 'border-cyan-200 bg-cyan-50 text-cyan-700' },
    rejected: { icon: 'cancel', badgeVariant: 'danger', iconClass: 'border-red-200 bg-red-50 text-red-700' },
  };
  var base = map[a] || { icon: 'history', badgeVariant: 'default', iconClass: 'border-slate-200 bg-slate-50 text-slate-600' };
  return Object.assign({ label: label }, base);
}

function classDetailStatusRouteLabel(fromStatus, toStatus) {
  var from = classDetailNodeFa(fromStatus) || String(fromStatus || '').trim();
  var to = classDetailNodeFa(toStatus) || String(toStatus || '').trim();
  if (!from && !to) return 'تغییر وضعیت ثبت نشده است.';
  return (from || '—') + ' ← ' + (to || '—');
}

var CLASS_DETAIL_PROCESS_STAGES = [
  {
    key: 'course',
    title: 'انتخاب مجوز',
    description: 'انتخاب مجوز تأییدشده دوره',
    icon: 'verified',
    nodes: ['step_select_course', 'start'],
  },
  {
    key: 'class',
    title: 'ایجاد کلاس و هنرجویان',
    description: 'نام کلاس و فهرست هنرجویان',
    icon: 'groups',
    nodes: ['step_create_class'],
  },
  {
    key: 'supervisor',
    title: 'تخصیص مربی ناظر',
    description: 'انتخاب مربی ناظر',
    icon: 'badge',
    nodes: ['step_assign_supervisor'],
  },
  {
    key: 'summary',
    title: 'خلاصه و تأیید',
    description: 'بازبینی نهایی قبل از ثبت',
    icon: 'fact_check',
    nodes: ['step_classification_summary'],
  },
  {
    key: 'complete',
    title: 'تکمیل کلاس‌بندی',
    description: 'هدف نهایی فرایند — کلاس آماده ادامه مسیر',
    icon: 'flag',
    nodes: [
      'end_classification_complete',
      'end_class_ready_for_staff',
      'classification_complete',
      'side_effect_finalize_class',
      'notify_class_ready_for_staff',
      'ready_for_staff',
    ],
    isFinal: true,
  },
];

function classDetailResolveStageIndex(cls, timeline) {
  if (cls && (cls.classificationComplete === true || String(cls.status || '') === 'active')) {
    return CLASS_DETAIL_PROCESS_STAGES.length - 1;
  }
  var node = String((timeline && timeline.currentNode) || (cls && cls.currentNode) || '').trim();
  var business = String((cls && cls.flowBusinessState) || '').trim();
  var wizardStep = timeline && timeline.summary && typeof timeline.summary.wizardStep === 'number'
    ? timeline.summary.wizardStep
    : (cls && typeof cls.wizardStep === 'number' ? cls.wizardStep : null);

  for (var i = 0; i < CLASS_DETAIL_PROCESS_STAGES.length; i += 1) {
    var stage = CLASS_DETAIL_PROCESS_STAGES[i];
    if (stage.nodes.indexOf(node) >= 0) return i;
  }
  if (business === 'classification_complete' || business === 'ready_for_staff') {
    return CLASS_DETAIL_PROCESS_STAGES.length - 1;
  }
  if (business === 'supervisor_assigned') return 3;
  if (business === 'class_created') return 2;
  if (business === 'course_selected') return 1;
  if (wizardStep != null && Number.isFinite(wizardStep)) {
    return Math.max(0, Math.min(3, Math.trunc(wizardStep)));
  }
  if (String(cls && cls.status || '') === 'draft' || business === 'draft') return 0;
  return 0;
}

function classDetailEventStageIndex(ev) {
  var action = String((ev && ev.action) || '').toLowerCase();
  var meta = (ev && ev.meta && typeof ev.meta === 'object') ? ev.meta : {};
  var toNode = String(meta.toNode || meta.currentNode || ev.toStatus || '').trim();
  var fromNode = String(meta.fromNode || ev.fromStatus || '').trim();
  var wizardStep = typeof meta.wizardStep === 'number' ? meta.wizardStep : null;

  if (action === 'classification_complete' || action === 'archived') {
    return CLASS_DETAIL_PROCESS_STAGES.length - 1;
  }
  if (action === 'flow_started') return 0;
  if (wizardStep != null && Number.isFinite(wizardStep)) {
    return Math.max(0, Math.min(3, Math.trunc(wizardStep)));
  }
  for (var i = 0; i < CLASS_DETAIL_PROCESS_STAGES.length; i += 1) {
    var stage = CLASS_DETAIL_PROCESS_STAGES[i];
    if (stage.nodes.indexOf(toNode) >= 0 || stage.nodes.indexOf(classDetailNodeKey(toNode)) >= 0) {
      return i;
    }
    if (stage.nodes.indexOf(fromNode) >= 0 || stage.nodes.indexOf(classDetailNodeKey(fromNode)) >= 0) {
      return i;
    }
  }
  if (action === 'draft_saved' || action === 'wizard_step_saved' || action === 'updated') {
    return wizardStep != null ? Math.max(0, Math.min(3, Math.trunc(wizardStep))) : 1;
  }
  return 0;
}

function classDetailNodeKey(labelOrKey) {
  var v = String(labelOrKey || '').trim();
  var reverse = {
    'پیش‌نویس': 'draft',
    'انتخاب مجوز': 'step_select_course',
    'ایجاد کلاس و هنرجویان': 'step_create_class',
    'تخصیص مربی ناظر': 'step_assign_supervisor',
    'خلاصه و تأیید نهایی': 'step_classification_summary',
    'کلاس‌بندی تکمیل شد': 'classification_complete',
    'پایان تکمیل کلاس‌بندی': 'end_classification_complete',
    'آماده تخصیص نیروی اداری': 'end_class_ready_for_staff',
    'آماده تخصیص نیرو': 'ready_for_staff',
  };
  return reverse[v] || v;
}

function ClassDetailWorkflowHistory(props) {
  var cls = props.cls;
  var timeline = props.timeline;
  var events = Array.isArray(props.events) ? props.events.slice() : [];
  events.sort(function (a, b) {
    var ta = Date.parse(String((a && a.createdAt) || '')) || 0;
    var tb = Date.parse(String((b && b.createdAt) || '')) || 0;
    return ta - tb; // قدیمی → جدید مثل بقیه فرایندها
  });

  var activeStage = classDetailResolveStageIndex(cls, timeline);
  var isComplete = activeStage >= CLASS_DETAIL_PROCESS_STAGES.length - 1 &&
    !!(cls && (cls.classificationComplete === true || String(cls.status || '') === 'active'));
  var latestAt = events.length ? events[events.length - 1].createdAt : null;
  var trackingFromSummary = timeline && timeline.summary && timeline.summary.trackingCode;
  var currentNodeFa = classDetailNodeFa((timeline && timeline.currentNode) || (cls && cls.currentNode) || '');

  var eventsByStage = {};
  CLASS_DETAIL_PROCESS_STAGES.forEach(function (_s, idx) { eventsByStage[idx] = []; });
  events.forEach(function (ev) {
    var idx = classDetailEventStageIndex(ev);
    if (!eventsByStage[idx]) eventsByStage[idx] = [];
    eventsByStage[idx].push(ev);
  });

  var workflowBody = React.createElement('div', { className: 'space-y-4' },
    React.createElement('div', {
      className: 'flex items-center justify-between gap-3 flex-wrap rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3',
    },
      React.createElement('div', { className: 'flex items-center gap-2 text-sm font-semibold text-slate-800' },
        React.createElement('span', { className: 'material-symbols-outlined text-base text-slate-500' }, 'account_tree'),
        'مسیر گردش‌کار تا تکمیل کلاس‌بندی'
      ),
      React.createElement('div', { className: 'flex gap-2 flex-wrap text-xs text-slate-500' },
        React.createElement('span', { className: 'rounded-full bg-white px-3 py-1 border border-slate-200' },
          'رویدادها: ' + classDetailFaDigits(events.length)
        ),
        currentNodeFa
          ? React.createElement('span', { className: 'rounded-full bg-white px-3 py-1 border border-slate-200' },
              'مرحله فعلی: ' + currentNodeFa
            )
          : null,
        trackingFromSummary
          ? React.createElement('span', { className: 'rounded-full bg-white px-3 py-1 border border-slate-200' },
              'پیگیری: ' + classDetailFaDigits(trackingFromSummary)
            )
          : null,
        latestAt
          ? React.createElement('span', { className: 'rounded-full bg-white px-3 py-1 border border-slate-200' },
              'آخرین تغییر: ' + classDetailFormatEventTime(latestAt)
            )
          : null
      )
    ),

    React.createElement('div', {
      className: 'mb-1 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/60 px-3 py-2.5',
    },
      React.createElement('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
        React.createElement('div', { className: 'flex items-center gap-2' },
          React.createElement('span', {
            className: 'inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm',
          },
            React.createElement('span', { className: 'material-symbols-outlined text-base' }, 'flag')
          ),
          React.createElement('div', null,
            React.createElement('p', { className: 'text-sm font-bold text-indigo-800' }, 'شروع فرآیند کلاس‌بندی'),
            React.createElement('p', { className: 'text-[11px] text-slate-600' },
              'از انتخاب مجوز تا تکمیل کلاس\u200cبندی — رویدادها زیر هر مرحله ثبت می\u200cشوند'
            )
          )
        ),
        React.createElement('div', { className: 'flex items-center gap-1 text-[11px] font-semibold text-slate-500' },
          React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'south'),
          React.createElement('span', null, 'از بالا به پایین · قدیمی‌تر ← جدیدتر')
        )
      )
    ),

    React.createElement('div', { className: 'relative py-1' },
      CLASS_DETAIL_PROCESS_STAGES.map(function (stage, i) {
        var done = i < activeStage || (isComplete && i <= activeStage);
        var current = !isComplete && i === activeStage;
        var waiting = i > activeStage;
        var tone = done
          ? { dot: 'bg-emerald-100 text-emerald-700 border-emerald-200', line: 'bg-emerald-300', badge: 'success', badgeLabel: 'انجام شد' }
          : current
            ? { dot: 'bg-blue-100 text-blue-700 border-blue-200', line: 'bg-blue-200', badge: 'primary', badgeLabel: 'در حال انجام' }
            : { dot: 'bg-slate-100 text-slate-400 border-slate-200', line: 'bg-slate-200', badge: 'default', badgeLabel: 'در انتظار' };
        if (stage.isFinal && isComplete) {
          tone = { dot: 'bg-emerald-100 text-emerald-700 border-emerald-200', line: 'bg-emerald-300', badge: 'success', badgeLabel: 'هدف نهایی محقق شد' };
        } else if (stage.isFinal && current) {
          tone = { dot: 'bg-indigo-100 text-indigo-700 border-indigo-200', line: 'bg-indigo-200', badge: 'purple', badgeLabel: 'هدف نهایی' };
        }
        var stageEvents = eventsByStage[i] || [];
        var isLast = i === CLASS_DETAIL_PROCESS_STAGES.length - 1;

        return React.createElement('div', { key: stage.key, className: 'relative flex gap-3' },
          React.createElement('div', { className: 'flex flex-col items-center' },
            React.createElement('div', {
              className:
                'flex h-11 w-11 items-center justify-center rounded-2xl border shadow-sm transition-all ' +
                tone.dot +
                (current ? ' ring-2 ring-blue-300 ring-offset-2' : ''),
            },
              React.createElement('span', { className: 'material-symbols-outlined text-xl leading-none' },
                done && !current ? 'task_alt' : stage.icon
              )
            ),
            !isLast
              ? React.createElement('span', {
                  className: 'material-symbols-outlined mt-1 text-base leading-none ' + (
                    done || current ? 'text-slate-400' : 'text-slate-300'
                  ),
                  'aria-hidden': 'true',
                }, 'south')
              : null
          ),
          React.createElement('div', { className: 'min-w-0 flex-1 pb-5' },
            React.createElement('div', { className: 'flex items-center gap-2 flex-wrap' },
              React.createElement('span', {
                className:
                  'inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 shadow-sm ' +
                  (current ? 'border-blue-200 text-blue-700' : '') +
                  (stage.isFinal ? ' border-indigo-200 text-indigo-700' : ''),
              },
                React.createElement('span', { className: 'material-symbols-outlined text-xl leading-none' }, stage.icon)
              ),
              React.createElement('span', {
                className: 'text-sm font-semibold ' + (current ? 'text-blue-700' : (stage.isFinal ? 'text-indigo-800' : 'text-slate-800')),
              }, stage.title),
              React.createElement(Badge, { variant: tone.badge }, tone.badgeLabel)
            ),
            React.createElement('p', { className: 'mt-1 text-xs text-slate-500' }, stage.description),
            stageEvents.length
              ? React.createElement('div', { className: 'mt-2.5 space-y-2' },
                  stageEvents.map(function (ev, entryIndex) {
                    return classDetailWorkflowEventRow(ev, String(ev.id || i + '_' + entryIndex));
                  })
                )
              : (waiting
                ? React.createElement('p', { className: 'mt-2 text-[11px] text-slate-400' }, 'هنوز رویدادی در این مرحله ثبت نشده است.')
                : null)
          )
        );
      })
    ),

    React.createElement('div', {
      className:
        'rounded-2xl border px-3 py-3 ' +
        (isComplete
          ? 'border-emerald-200 bg-emerald-50/70'
          : 'border-indigo-200 bg-indigo-50/50'),
    },
      React.createElement('div', { className: 'flex items-start gap-2' },
        React.createElement('span', {
          className:
            'inline-flex h-9 w-9 items-center justify-center rounded-2xl text-white shadow-sm ' +
            (isComplete ? 'bg-emerald-600' : 'bg-indigo-600'),
        },
          React.createElement('span', { className: 'material-symbols-outlined text-lg' },
            isComplete ? 'verified' : 'flag'
          )
        ),
        React.createElement('div', { className: 'min-w-0' },
          React.createElement('p', {
            className: 'text-sm font-bold ' + (isComplete ? 'text-emerald-900' : 'text-indigo-900'),
          }, isComplete ? 'هدف نهایی محقق شد: تکمیل کلاس‌بندی' : 'هدف نهایی فرایند: تکمیل کلاس‌بندی'),
          React.createElement('p', {
            className: 'mt-0.5 text-[11px] ' + (isComplete ? 'text-emerald-800/80' : 'text-indigo-800/80'),
          }, isComplete
            ? 'کلاس ثبت نهایی شده و آماده ادامه مسیر (تخصیص نیروی اداری در صورت نیاز) است.'
            : 'با ثبت نهایی در مرحله خلاصه، کلاس تکمیل می‌شود و رویداد تکمیل در همین مسیر ثبت خواهد شد.')
        )
      )
    )
  );

  return React.createElement('div', { className: 'clsf-history__body mt-3' },
    React.createElement('div', {
      className: 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5',
    },
      React.createElement('p', { className: 'm-0 text-xs text-slate-600' },
        currentNodeFa
          ? ('مرحله فعلی: ' + currentNodeFa)
          : (latestAt ? ('آخرین تغییر: ' + classDetailFormatEventTime(latestAt)) : 'مسیر و رویدادهای کلاس‌بندی')
      ),
      React.createElement(Badge, { variant: isComplete ? 'success' : 'default' },
        classDetailFaDigits(events.length) + ' رویداد'
      )
    ),
    workflowBody
  );
}

function ClassDetailPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var hashQuery = typeof getHashQueryParams === 'function' ? getHashQueryParams() : {};
  var classId = String(hashQuery.id || hashQuery.classId || '').trim();

  var _timeline = React.useState(null);
  var timeline = _timeline[0];
  var setTimeline = _timeline[1];
  var _cls = React.useState(null);
  var remoteCls = _cls[0];
  var setRemoteCls = _cls[1];
  var _loading = React.useState(true);
  var loading = _loading[0];
  var setLoading = _loading[1];
  var _error = React.useState('');
  var error = _error[0];
  var setError = _error[1];
  var _deleteOpen = React.useState(false);
  var deleteOpen = _deleteOpen[0];
  var setDeleteOpen = _deleteOpen[1];
  var _permitOpen = React.useState(false);
  var permitOpen = _permitOpen[0];
  var setPermitOpen = _permitOpen[1];

  var storeClasses = useStore(function (s) { return s.classes || []; });
  var users = useStore(function (s) { return s.users || []; });

  var cls = React.useMemo(function () {
    var fromStore = (storeClasses || []).find(function (c) { return String(c.id) === classId; });
    if (fromStore && remoteCls && String(remoteCls.id) === classId) {
      return Object.assign({}, fromStore, remoteCls);
    }
    if (fromStore) return fromStore;
    return remoteCls;
  }, [storeClasses, classId, remoteCls]);

  var canWrite = legacyCanRenderWriteActions('classes', currentUser);

  React.useEffect(function () {
    if (!classId) {
      setLoading(false);
      setError('شناسه کلاس مشخص نیست.');
      return;
    }
    if (typeof ClassificationFlowApi === 'undefined') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    Promise.all([
      ClassificationFlowApi.loadOperationalClassById(classId),
      ClassificationFlowApi.loadClassTimeline(classId),
    ])
      .then(function (results) {
        var classData = results[0];
        var timelineData = results[1];
        if (classData && classData.id) {
          setRemoteCls(classData);
          if (typeof Store !== 'undefined' && Store.update) {
            Store.update(function (prev) {
              var existing = prev.classes || [];
              var merged = existing.some(function (c) { return String(c.id) === String(classData.id); })
                ? existing.map(function (c) {
                    return String(c.id) === String(classData.id) ? Object.assign({}, c, classData) : c;
                  })
                : existing.concat([classData]);
              return { classes: merged };
            });
          }
        } else {
          setRemoteCls(null);
        }
        setTimeline(timelineData || null);
      })
      .catch(function (err) {
        console.error('[ClassDetailPage] load', err);
        setRemoteCls(null);
        setTimeline(null);
        setError(err.message || 'خطا در بارگذاری کلاس از سرویس');
      })
      .finally(function () { setLoading(false); });
  }, [classId]);

  var studentsById = React.useMemo(function () {
    var map = {};
    (users || []).forEach(function (u) { map[String(u.id)] = u; });
    return map;
  }, [users]);

  var studentRows = React.useMemo(function () {
    if (!cls) return [];
    var fd = classDetailFormData(cls);
    var snapshot = Array.isArray(cls.classifiedStudents)
      ? cls.classifiedStudents
      : Array.isArray(fd.classifiedStudents)
        ? fd.classifiedStudents
        : Array.isArray(fd.selectedStudentsDetail)
          ? fd.selectedStudentsDetail
          : null;

    if (snapshot && snapshot.length) {
      return snapshot.map(function (st, idx) {
        var id = String(st.id || st.studentUserId || idx);
        var fromStore = studentsById[id];
        return {
          id: id,
          fullName: st.fullName || st.name || (fromStore && fromStore.name) || ('هنرجو ' + id),
          nationalCode: st.nationalCode || st.nationalId || (fromStore && (fromStore.nationalId || fromStore.natCode)) || '',
          studentCode: st.studentCode || '',
          grade: st.grade != null ? st.grade : (fromStore && fromStore.grade) || cls.grade,
          major: st.major || st.majorLabel || (fromStore && fromStore.major) || '—',
          majorGroup: st.majorGroupLabel || st.majorGroup || (fromStore && fromStore.majorGroup) || '—',
          gender: st.gender || st.registrantGender || '',
          internshipCenterName: st.internshipCenterName || '—',
          matchScore: st.matchScore,
        };
      });
    }

    if (!Array.isArray(cls.studentIds)) return [];
    return cls.studentIds.map(function (sid) {
      var st = studentsById[String(sid)];
      return {
        id: sid,
        fullName: st ? st.name : 'هنرجو ' + sid,
        nationalCode: st ? (st.nationalId || st.natCode || '') : '',
        studentCode: st ? (st.studentCode || '') : '',
        major: st ? st.major : '—',
        majorGroup: st ? (st.majorGroup || '—') : '—',
        grade: st ? st.grade : cls.grade,
        gender: '',
        internshipCenterName: '—',
        matchScore: null,
      };
    });
  }, [cls, studentsById]);

  if (!classId) {
    return React.createElement('div', { className: 'space-y-4 fade-in' },
      React.createElement(EmptyState, {
        icon: 'error',
        title: 'کلاس یافت نشد',
        description: 'شناسه کلاس در آدرس صفحه نیست.',
        action: React.createElement(Btn, {
          variant: 'secondary',
          onClick: function () { Actions.navigate('classes'); },
        }, 'بازگشت به فهرست'),
      })
    );
  }

  if (!cls && !loading) {
    return React.createElement('div', { className: 'space-y-4 fade-in' },
      React.createElement(EmptyState, {
        icon: 'groups',
        title: 'کلاس یافت نشد',
        description: error || 'این کلاس در سرویس موجود نیست یا دسترسی ندارید.',
        action: React.createElement(Btn, {
          variant: 'secondary',
          onClick: function () { Actions.navigate('classes'); },
        }, 'بازگشت به فهرست'),
      })
    );
  }

  var summary = (timeline && timeline.summary) || {};
  var events = (timeline && timeline.events) || [];
  var isDraftCls =
    !!cls &&
    String(cls.status || '') === 'draft' &&
    cls.classificationComplete !== true;
  var isCompletedActive =
    !!cls &&
    cls.classificationComplete === true &&
    String(cls.status || '') === 'active';
  var gradesFinalized = !!(cls && cls.gradesFinalized === true);
  var canDeleteClass =
    canWrite &&
    (!cls || cls.canDeleteClassification !== false) &&
    (isDraftCls || isCompletedActive) &&
    !gradesFinalized;
  var canEditClassification = canWrite && !!cls && cls.canEditClassification !== false;

  var fd = cls ? classDetailFormData(cls) : {};
  var maxStudents = Number(cls && (cls.maxStudents || fd.maxStudents)) || 30;
  var studentCount = studentRows.length || (cls && Array.isArray(cls.studentIds) ? cls.studentIds.length : 0);
  var isOutside =
    !!cls && String(cls.locationScope || fd.locationScope || '') === 'outside_school';
  var permitCode = String(
    (cls && cls.permitNumber) ||
    fd.permitNumber ||
    (cls && cls.coursePermissionId) ||
    ''
  ).trim();
  var courseTitle = String(
    (cls && (cls.courseDisplayName || cls.planTitle)) ||
    fd.courseDisplayName ||
    fd.planTitle ||
    ''
  ).trim() || '—';
  var majorGroupLabel = String(
    (cls && (cls.majorGroupLabel || cls.majorGroup)) ||
    fd.majorGroupLabel ||
    fd.majorGroup ||
    ''
  ).trim() || '—';
  var majorLabel = String(
    (cls && (cls.majorLabel || cls.major)) ||
    fd.majorLabel ||
    fd.major ||
    ''
  ).trim() || '—';
  var mentorName = String(
    (cls && cls.internalMentorName) ||
    fd.internalMentorName ||
    fd.internalMentorDisplayName ||
    ''
  ).trim();
  var mentorNat = String(
    (cls && cls.internalMentorNationalId) ||
    fd.internalMentorNationalId ||
    ''
  ).trim();
  var mentorId = String((cls && cls.internalMentorId) || fd.internalMentorId || '').trim();
  if (mentorName && mentorId && mentorName === mentorId) mentorName = '';
  if (mentorName && mentorName.length >= 20 && !/\s/.test(mentorName)) mentorName = '';
  var workshopName = String(
    (cls && cls.workshopExpertName) ||
    fd.workshopExpertName ||
    fd.workshopExpertDisplayName ||
    ''
  ).trim();
  var workshopNat = String(
    (cls && cls.workshopExpertNationalId) ||
    fd.workshopExpertNationalId ||
    ''
  ).trim();
  var workshopId = String((cls && cls.workshopExpertId) || fd.workshopExpertId || '').trim();
  if (workshopName && workshopId && workshopName === workshopId) workshopName = '';
  if (workshopName && workshopName.length >= 20 && !/\s/.test(workshopName)) workshopName = '';
  var totalHours = Number((cls && cls.totalHours) || fd.courseHours || fd.totalHours) || 0;
  var trackingCode = String(
    (cls && cls.trackingCode) ||
    fd.trackingCode ||
    summary.trackingCode ||
    ''
  ).trim();

  var summaryItems = cls
    ? [
        { label: 'نام کلاس', value: cls.name || cls.className || '—' },
        { label: 'عنوان مجوز', value: courseTitle },
        { label: 'کد مجوز', value: classDetailFaDigits(permitCode || '—') },
        { label: 'گروه رشته', value: majorGroupLabel },
        { label: 'رشته', value: majorLabel },
        { label: 'پایه', value: classDetailGradeLabel(cls.grade || fd.grade) },
        { label: 'محل اجرا', value: classDetailLocationLabel(cls.locationScope || fd.locationScope) },
        { label: 'نوع دوره', value: classDetailPeriodLabel(cls.periodType || fd.periodType) },
        { label: 'سال تحصیلی', value: classDetailFaDigits(cls.academicYear || fd.academicYear) },
        {
          label: 'ساعت کل دوره',
          value: totalHours ? classDetailFaDigits(totalHours) + ' ساعت' : '—',
        },
        {
          label: 'ظرفیت هنرجو',
          value:
            classDetailFaDigits(studentCount) +
            ' از ' +
            classDetailFaDigits(maxStudents) +
            ' نفر',
        },
        { label: 'مدرسه', value: cls.school || fd.school || fd.schoolName || '—' },
        {
          label: 'کد پیگیری',
          value: classDetailFaDigits(trackingCode || '—'),
        },
      ].filter(Boolean)
    : [];

  var mentorPosition = String(
    (cls && (cls.internalMentorPosition || cls.supervisorPosition)) ||
    fd.internalMentorPosition ||
    ''
  ).trim();
  var isDraftView = !!(cls && (String(cls.status || '') === 'draft' || cls.classificationComplete === false) && cls.classificationComplete !== true);

  return React.createElement('div', { className: 'clsf-detail fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'class-detail', user: currentUser }),
    React.createElement('header', { className: 'clsf-head' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'clsf-title' },
          cls ? (cls.name || cls.className || 'جزئیات کلاس') : 'جزئیات کلاس'
        ),
        cls
          ? React.createElement('div', { style: { marginTop: '0.45rem' } }, classificationStatusBadge(cls))
          : null
      ),
      React.createElement('div', { className: 'clsf-row-actions' },
        React.createElement('button', {
          type: 'button',
          className: 'clsf-btn clsf-btn--quiet',
          onClick: function () { Actions.navigate('classes'); },
        }, 'بازگشت به لیست کلاس‌ها'),
        canEditClassification
          ? React.createElement('button', {
              type: 'button',
              className: 'clsf-btn clsf-btn--primary',
              onClick: function () {
                Actions.navigate('class-classification', { id: classId, coursePermissionId: cls.coursePermissionId || '' });
              },
            }, isDraftView ? 'ادامه کلاس‌بندی' : 'ویرایش کلاس')
          : null,
        canDeleteClass
          ? React.createElement(ClassificationIconBtn, {
              icon: 'delete',
              label: 'حذف کلاس',
              tone: 'danger',
              onClick: function () { setDeleteOpen(true); },
            })
          : null
      )
    ),
    gradesFinalized
      ? React.createElement(ClassificationAlert, {
          tone: 'warning',
          icon: 'lock',
          text: cls && cls.classificationGradeStale
            ? 'نمرات نهایی است؛ خروجی تارگت پس از تغییر هنرجو تا تأیید مجدد معتبر نیست. حذف کلاس مجاز نیست.'
            : 'نمرات تأیید نهایی شده؛ حذف کلاس مجاز نیست. ویرایش نام، مربی و هنرجو ممکن است.',
        })
      : null,
    loading && !cls
      ? React.createElement(ClassificationTableSkeleton, null)
      : null,
    cls
      ? React.createElement('section', { className: 'clsf-review' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h2', { className: 'clsf-section__title' }, 'اطلاعات کلاس')
          ),
          React.createElement(ClassificationKvGrid, {
            items: [
              { label: 'نام کلاس', value: cls.name || cls.className || '—' },
              { label: 'کد کلاس', value: classDetailFaDigits(trackingCode || '—') },
              { label: 'گروه رشته', value: majorGroupLabel },
              { label: 'رشته', value: majorLabel },
              { label: 'پایه', value: classDetailGradeLabel(cls.grade || fd.grade) },
              { label: 'محل اجرا', value: classDetailLocationLabel(cls.locationScope || fd.locationScope) },
              { label: 'نوع دوره', value: classDetailPeriodLabel(cls.periodType || fd.periodType) },
              { label: 'سال تحصیلی', value: classDetailFaDigits(cls.academicYear || fd.academicYear) },
              { label: 'ظرفیت', value: classDetailFaDigits(maxStudents) },
              { label: 'تعداد هنرجویان', value: classDetailFaDigits(studentCount) },
            ],
          })
        )
      : null,
    cls
      ? React.createElement('section', { className: 'clsf-review' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h2', { className: 'clsf-section__title' }, 'مجوز'),
            React.createElement('button', { type: 'button', className: 'clsf-link', onClick: function () { setPermitOpen(true); } }, 'مشاهده جزئیات مجوز')
          ),
          React.createElement(ClassificationKvGrid, {
            compact: true,
            items: [
              { label: 'عنوان مجوز', value: courseTitle },
              { label: 'کد مجوز', value: classDetailFaDigits(permitCode || '—') },
            ],
          })
        )
      : null,
    cls
      ? React.createElement('section', { className: 'clsf-review' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h2', { className: 'clsf-section__title' }, 'مربی ناظر')
          ),
          (mentorName || mentorNat)
            ? React.createElement(ClassificationKvGrid, {
                compact: true,
                items: [
                  { label: 'نام', value: mentorName || '—' },
                  { label: 'کد ملی', value: classDetailFaDigits(mentorNat || '—') },
                  { label: 'سمت', value: mentorPosition || '—' },
                ],
              })
            : React.createElement('p', { className: 'clsf-help' }, 'مربی ناظر تعیین نشده است.'),
          cls.internalMentorHrmBacked === false
            ? hrmWageWarningBanner((mentorName || 'مربی ناظر') + ':')
            : null,
          cls.internalMentorManualRosterAdd === true && typeof manualRosterHint === 'function'
            ? manualRosterHint({ managerGrantActive: true })
            : null
        )
      : null,
    cls && isOutside && (workshopName || workshopId)
      ? React.createElement('section', { className: 'clsf-review' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h2', { className: 'clsf-section__title' }, 'کارشناس کارگاه')
          ),
          React.createElement(ClassificationKvGrid, {
            compact: true,
            items: [
              { label: 'نام', value: workshopName || '—' },
              { label: 'کد ملی', value: classDetailFaDigits(workshopNat || '—') },
            ],
          }),
          cls.workshopExpertHrmBacked === false
            ? hrmWageWarningBanner((workshopName || 'کارشناس کارگاه') + ':')
            : null,
          cls.workshopExpertManualRosterAdd === true && typeof manualRosterHint === 'function'
            ? manualRosterHint({ managerGrantActive: true })
            : null
        )
      : null,
    cls
      ? React.createElement('section', { className: 'clsf-review' },
          React.createElement('div', { className: 'clsf-review__head' },
            React.createElement('h2', { className: 'clsf-section__title' }, 'هنرجویان کلاس'),
            React.createElement('span', { className: 'clsf-count' }, classDetailFaDigits(studentCount) + ' نفر')
          ),
          studentRows.length === 0
            ? React.createElement('p', { className: 'clsf-help' }, 'هنرجویی در این کلاس ثبت نشده است.')
            : React.createElement('div', { className: 'clsf-table-wrap' },
                React.createElement('table', { className: 'clsf-table clsf-table--compact' },
                  React.createElement('thead', null,
                    React.createElement('tr', null,
                      React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
                      React.createElement('th', null, 'نام و نام خانوادگی'),
                      React.createElement('th', null, 'کد ملی'),
                      React.createElement('th', null, 'پایه'),
                      React.createElement('th', null, 'رشته'),
                      React.createElement('th', null, 'محل کارورزی')
                    )
                  ),
                  React.createElement('tbody', null,
                    studentRows.map(function (st, idx) {
                      return React.createElement('tr', { key: st.id },
                        React.createElement('td', { className: 'clsf-row-num' }, classDetailFaDigits(idx + 1)),
                        React.createElement('td', { className: 'clsf-cell-title' }, st.fullName || '—'),
                        React.createElement('td', { className: 'clsf-cell-code' }, classDetailFaDigits(st.nationalCode || st.studentCode || '—')),
                        React.createElement('td', null, classDetailGradeLabel(st.grade)),
                        React.createElement('td', null, st.major || '—'),
                        React.createElement('td', null, st.internshipCenterName || '—')
                      );
                    })
                  )
                )
              )
        )
      : null,
    cls
      ? React.createElement('details', { className: 'clsf-history' },
          React.createElement('summary', null, 'تاریخچه گردش کار'),
          React.createElement(ClassDetailWorkflowHistory, {
            cls: cls,
            timeline: timeline,
            events: events,
          })
        )
      : null,
    permitOpen
      ? React.createElement(Modal, {
          open: true,
          onClose: function () { setPermitOpen(false); },
          title: 'جزئیات مجوز',
          size: 'md',
        }, React.createElement(ClassificationKvGrid, {
          items: [
            { label: 'عنوان', value: courseTitle },
            { label: 'کد مجوز', value: classDetailFaDigits(permitCode || '—') },
            { label: 'گروه رشته', value: majorGroupLabel },
            { label: 'رشته', value: majorLabel },
            { label: 'پایه', value: classDetailGradeLabel(cls && (cls.grade || fd.grade)) },
            { label: 'محل اجرا', value: classDetailLocationLabel(cls && (cls.locationScope || fd.locationScope)) },
            { label: 'نوع دوره', value: classDetailPeriodLabel(cls && (cls.periodType || fd.periodType)) },
            { label: 'سال تحصیلی', value: classDetailFaDigits((cls && cls.academicYear) || fd.academicYear) },
            { label: 'ساعت کل', value: totalHours ? classDetailFaDigits(totalHours) + ' ساعت' : '—' },
          ],
        }))
      : null,
    React.createElement(ClassificationConfirmDialog, {
      open: deleteOpen,
      danger: true,
      title: 'حذف کلاس',
      text: 'هنرجویان از این کلاس آزاد می‌شوند و کلاس از فهرست حذف می‌شود.',
      confirmLabel: 'حذف کلاس',
      cancelLabel: 'انصراف',
      onClose: function () { setDeleteOpen(false); },
      onConfirm: function () {
        var uid = currentUser && currentUser.id;
        setDeleteOpen(false);
        if (!uid || !cls) return;
        var deleted = Actions.deleteClassificationClass(cls.id, uid);
        if (deleted) Actions.navigate('classes');
      },
    })
  );
}
