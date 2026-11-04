// ===================== GRADE ENTRY GUIDE (Appendix 2) =====================

var GRADE_GUIDE_STANDARD_CLASS = {
  high: 'bg-emerald-100 text-emerald-900 font-semibold text-center',
  mid: 'bg-white text-slate-800 text-center',
  low: 'bg-rose-100 text-rose-900 font-semibold text-center',
  record: 'bg-emerald-50 text-emerald-900 font-semibold text-center',
  fail: 'bg-rose-100 text-rose-900 font-semibold text-center',
};

function gradeGuideCell(text, className, props) {
  var extra = props || {};
  var cellKey = extra.key;
  var domProps = Object.assign({}, extra);
  delete domProps.key;
  return React.createElement('td', Object.assign({
    key: cellKey,
    className: 'border border-slate-300 px-2.5 py-2 text-[11px] leading-6 text-slate-800 align-middle ' + (className || ''),
  }, domProps), text);
}

function gradeGuideAppendixSection(section) {
  var taskGroups = section.taskGroups || [];
  var totalRows = 0;
  taskGroups.forEach(function (g) { totalRows += (g.levels || []).length; });

  var bodyRows = [];
  var globalRow = 0;

  taskGroups.forEach(function (group, groupIdx) {
    (group.levels || []).forEach(function (level, levelIdx) {
      var cells = [];

      if (globalRow === 0) {
        cells.push(gradeGuideCell(
          React.createElement('div', { className: 'text-center space-y-2 py-1' },
            React.createElement('div', { className: 'font-bold text-sm text-slate-900' }, section.evaluator),
            section.formulaNote && React.createElement('div', {
              className: 'text-[10px] leading-5 text-slate-600 font-normal px-1',
            }, section.formulaNote),
          ),
          'font-bold bg-slate-50 text-center',
          { rowSpan: totalRows, key: section.key + '-evaluator' },
        ));
      }

      if (levelIdx === 0) {
        cells.push(gradeGuideCell(
          group.task,
          'bg-white text-right font-medium',
          { rowSpan: group.levels.length, key: section.key + '-task-' + groupIdx },
        ));
      }

      cells.push(gradeGuideCell(level.standard, GRADE_GUIDE_STANDARD_CLASS[level.tone] || GRADE_GUIDE_STANDARD_CLASS.mid, { key: section.key + '-std-' + globalRow }));
      cells.push(gradeGuideCell(level.level, 'text-center font-bold whitespace-nowrap', { key: section.key + '-lvl-' + globalRow }));
      cells.push(gradeGuideCell(level.index, 'text-right', { key: section.key + '-idx-' + globalRow }));

      bodyRows.push(React.createElement('tr', { key: section.key + '-' + globalRow, className: 'bg-white' }, cells));
      globalRow += 1;
    });
  });

  return bodyRows;
}

var GRADE_APPENDIX_SECTIONS = [
  {
    key: 'supervisor',
    evaluator: 'مربی ناظر',
    formulaNote: 'میانگین نمرات در ۵ ضرب می\u200cشود؛ این بخش ۱۵ نمره از ۲۰ نمره دارد',
    taskGroups: [
      {
        task: 'انجام فعالیت\u200cهای تخصصی شغلی مربوط / انجام آزمون\u200cهای عملکرد در صورت نیاز',
        levels: [
          { standard: 'بالاتر از حد انتظار', level: '۳', index: 'بیش از ۸۰٪ تناسب تکالیف محول\u200cشده با محتوای درس', tone: 'high' },
          { standard: 'در حد انتظار', level: '۲', index: 'بیش از ۵۰٪ تناسب تکالیف محول\u200cشده با محتوای درس', tone: 'mid' },
          { standard: 'پایین\u200cتر از حد انتظار', level: '۱', index: 'کمتر از ۵۰٪ تناسب تکالیف محول\u200cشده با محتوای درس', tone: 'low' },
        ],
      },
      {
        task: 'گزارش\u200cهای کار مناسب',
        levels: [
          { standard: 'بالاتر از حد انتظار', level: '۳', index: 'نگارش گزارش روزانه بیش از ۸۰٪ زمان', tone: 'high' },
          { standard: 'در حد انتظار', level: '۲', index: 'نگارش گزارش روزانه بیش از ۵۰٪ زمان', tone: 'mid' },
          { standard: 'پایین\u200cتر از حد انتظار', level: '۱', index: 'نگارش گزارش روزانه کمتر از ۵۰٪ زمان', tone: 'low' },
        ],
      },
      {
        task: 'حضور به\u200cموقع',
        levels: [
          { standard: 'بالاتر از حد انتظار', level: '۳', index: '۱۰۰٪ حضور و به\u200cموقع بودن', tone: 'high' },
          { standard: 'در حد انتظار', level: '۲', index: 'بیش از ۸۰٪ حضور و به\u200cموقع بودن', tone: 'mid' },
          { standard: 'پایین\u200cتر از حد انتظار', level: '۱', index: 'کمتر از ۸۰٪ حضور و به\u200cموقع بودن', tone: 'low' },
        ],
      },
    ],
  },
  {
    key: 'workshop',
    evaluator: 'سرپرست کارگاه',
    formulaNote: 'میانگین نمرات در ۵/۳ ضرب می\u200cشود؛ این بخش ۵ نمره از ۲۰ نمره دارد',
    taskGroups: [
      {
        task: 'انجام فعالیت\u200cهای تخصصی شغلی مربوط',
        levels: [
          { standard: 'بالاتر از حد انتظار', level: '۳', index: 'بیش از ۸۰٪ تناسب تکالیف یا محتوای رشته', tone: 'high' },
          { standard: 'در حد انتظار', level: '۲', index: 'بیش از ۵۰٪ تناسب تکالیف یا محتوای رشته', tone: 'mid' },
          { standard: 'پایین\u200cتر از حد انتظار', level: '۱', index: 'کمتر از ۵۰٪ تناسب تکالیف یا محتوای رشته', tone: 'low' },
        ],
      },
      {
        task: 'حضور به\u200cموقع (ورود و خروج)',
        levels: [
          { standard: 'بالاتر از حد انتظار', level: '۳', index: '۱۰۰٪ حضور و رعایت دقیق ساعت ورود و خروج', tone: 'high' },
          { standard: 'در حد انتظار', level: '۲', index: 'بیش از ۸۰٪ حضور و رعایت ساعت ورود و خروج', tone: 'mid' },
          { standard: 'پایین\u200cتر از حد انتظار', level: '۱', index: 'کمتر از ۸۰٪ حضور و رعایت ساعت ورود و خروج', tone: 'low' },
        ],
      },
    ],
  },
];

var GRADE_NON_TECHNICAL_OPTIONS = [
  {
    key: 'attain',
    label: 'احراز شایستگی',
    tone: 'high',
    description:
      'هنرجو شایستگی\u200cهای غیرفنی (ایمنی، بهداشت و نگرش) را رعایت کرده است. نمره محاسبه می\u200cشود و در صورت رسیدن به حد نصاب، وضعیت «قبول» ثبت می\u200cگردد.',
  },
  {
    key: 'fail',
    label: 'عدم احراز شایستگی',
    tone: 'low',
    description:
      'عدم رعایت شایستگی\u200cهای غیرفنی (مانند نقض جدی HSE). هنرجو «مردود»، نمره نهایی ۰ و نمره\u200cدهی معیارهای مربی/کارگاه برای آن ردیف غیرفعال می\u200cشود.',
  },
];

function GradeGuideNonTechnicalBlock() {
  return React.createElement('div', { className: 'rounded-lg border border-amber-200 overflow-hidden' },
    React.createElement('div', { className: 'bg-amber-50 px-3 py-2 border-b border-amber-200' },
      React.createElement('div', { className: 'text-xs font-bold text-amber-950' },
        'رعایت شایستگی\u200cهای غیرفنی* (ایمنی، بهداشت، نگرش)',
      ),
      React.createElement('div', { className: 'text-[10px] text-amber-900/90 mt-1 leading-5' },
        'در سامانه فقط دو گزینه «احراز» و «عدم احراز» ثبت می\u200cشود — پیش\u200cفرض: احراز.',
      ),
    ),
    React.createElement('table', { className: 'w-full border-collapse text-right' },
      React.createElement('thead', null,
        React.createElement('tr', { className: 'bg-amber-100/70' },
          React.createElement('th', { className: 'border border-amber-200 px-2.5 py-2 text-[11px] font-bold w-36' }, 'گزینه'),
          React.createElement('th', { className: 'border border-amber-200 px-2.5 py-2 text-[11px] font-bold' }, 'توضیح'),
        ),
      ),
      React.createElement('tbody', null,
        GRADE_NON_TECHNICAL_OPTIONS.map(function (opt) {
          return React.createElement('tr', { key: opt.key, className: 'bg-white' },
            React.createElement('td', {
              className:
                'border border-amber-200 px-2.5 py-2 text-[11px] font-bold text-center whitespace-nowrap ' +
                (opt.tone === 'high' ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'),
            }, opt.label),
            React.createElement('td', {
              className: 'border border-amber-200 px-2.5 py-2 text-[11px] leading-6 text-slate-700',
            }, opt.description),
          );
        }),
      ),
    ),
    React.createElement('p', { className: 'text-[10px] text-amber-900/80 px-3 py-2 bg-amber-50/50 leading-5' },
      '* این بخش در جمع عددی نمره لحاظ نمی\u200cشود؛ صرفاً تعیین\u200cکننده احراز یا مردودی ناشی از شایستگی\u200cهای غیرفنی است.',
    ),
  );
}

function GradeGuideAppendixTable() {
  var thead = React.createElement('thead', null,
    React.createElement('tr', { className: 'bg-sky-100 text-slate-900' },
      ['ارزیابی\u200cکننده', 'تکالیف عملکردی', 'استاندارد عملکرد', 'سطح', 'شاخص تحقق'].map(function (label) {
        return React.createElement('th', {
          key: label,
          className: 'border border-slate-300 px-2.5 py-2.5 text-xs font-bold text-center',
        }, label);
      }),
    ),
  );

  var tbodyRows = [];
  GRADE_APPENDIX_SECTIONS.forEach(function (section) {
    gradeGuideAppendixSection(section).forEach(function (row) { tbodyRows.push(row); });
  });

  return React.createElement('div', { className: 'overflow-x-auto rounded-lg border border-slate-300' },
    React.createElement('table', { className: 'w-full border-collapse min-w-[760px] text-right' },
      thead,
      React.createElement('tbody', null, tbodyRows),
    ),
  );
}

function GradeEntryGuideModal(props) {
  var open = props.open === true;
  var onClose = props.onClose || function () {};
  var passMin = Utils.GRADE_PASS_MIN_SCORE || 12;

  return React.createElement(Modal, {
    open: open,
    onClose: onClose,
    size: 'xl',
    title: 'پیوست ۲ — جدول ارزیابی شایستگی\u200cمحور اجرای کارآموزی/ کارورزی',
    footer: React.createElement(Btn, { variant: 'secondary', onClick: onClose }, 'بستن'),
  },
    React.createElement('div', { className: 'space-y-4 overflow-y-auto max-h-[75vh] px-0.5' },
      GradeGuideAppendixTable(),
      GradeGuideNonTechnicalBlock(),
      React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-[11px] text-slate-800 leading-6 space-y-1.5' },
        React.createElement('div', { className: 'font-bold text-slate-900 text-xs mb-1' }, 'فرمول محاسبه نمره در سامانه'),
        React.createElement('div', null, '• نمره مربی ناظر = (فعالیت تخصصی + گزارش کار + حضور) × ۵ ÷ ۳ — حداکثر ۱۵'),
        React.createElement('div', null, '• نمره سرپرست کارگاه = (فعالیت تخصصی + حضور) × ۵ ÷ ۶ — حداکثر ۵'),
        React.createElement('div', null, '• نمره = جمع دو بخش — حداکثر ۲۰'),
        React.createElement('div', null, '• نمره نهایی = در «احراز شایستگی» برابر جمع نمرات؛ در «عدم احراز» برابر ۰'),
        React.createElement('div', null, '• قبولی: احراز شایستگی\u200cهای غیرفنی + نمره ≥ ' + passMin),
        React.createElement('div', null, '• مردودی: «عدم احراز شایستگی» یا نمره زیر ' + passMin),
      ),
    ),
  );
}

function GradeTableTitleWithGuide() {
  var openState = React.useState(false);
  var open = openState[0];
  var setOpen = openState[1];

  return React.createElement(React.Fragment, null,
    React.createElement('span', { className: 'inline-flex items-center gap-2 min-w-0' },
      React.createElement('span', null, 'جدول نمرات'),
      React.createElement('button', {
        type: 'button',
        className:
          'inline-flex items-center justify-center w-7 h-7 rounded-full border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 hover:border-sky-300 transition-colors shrink-0',
        title: 'راهنمای پیوست ۲ — جدول ارزیابی',
        'aria-label': 'راهنمای پیوست ۲',
        onClick: function (e) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        },
      },
        React.createElement('span', { className: 'material-symbols-outlined text-[17px] leading-none' }, 'help'),
      ),
    ),
    React.createElement(GradeEntryGuideModal, {
      open: open,
      onClose: function () { setOpen(false); },
    }),
  );
}
