/** هشدار دستمزد فقط برای کسی است که واقعاً ابلاغ HRM ندارد. افزودن دستی جدا برچسب می‌خورد. */

var HRM_WAGE_WARNING_FA =
  'این فرد در ابلاغ HRM نیست. انتخاب او فقط پروندهٔ کارورزی را جلو می‌برد و هیچ دستمزد، ساعت موظف مالی یا ابلاغ حقوق برای او ثبت نمی‌شود.';

var MANUAL_ROSTER_ADD_ACK_FA =
  'این شخص در پایگاه اشخاص و در ابلاغ HRM هست، ولی به‌خاطر ناقص بودن داده در فهرست این هنرستان دیده نمی‌شود. با این تأیید فقط به فهرست نیروی انسانی همین هنرستان اضافه می‌شود. ابلاغ جدید، نقش ورود به سامانه و دستمزد تازه‌ای ساخته نمی‌شود. اگر در سامانه کلاس فعال کارورزی داشته باشد، افزودن رد می‌شود. داشتن ساعت عامل اداری در هنرستان دیگر مانع افزودن به این هنرستان نیست. هنگام تخصیص ساعت، سقف هر فرد و سقف دوره مثل بقیهٔ عوامل اداری رعایت می‌شود.';

var MANUAL_ROSTER_CONSEQUENCES_FA = [
  'فقط به فهرست نیروی انسانی همین هنرستان اضافه می‌شود.',
  'ابلاغ جدید، نقش ورود به سامانه و دستمزد تازه‌ای ساخته نمی‌شود.',
  'سمت نمایش او در این فهرست، همان پستی است که مدیر انتخاب می‌کند.',
  'اگر کلاس فعال کارورزی داشته باشد، افزودن رد می‌شود.',
  'داشتن ساعت در هنرستان دیگر (مدرسهٔ اصلی یا ضمیمه) مانع افزودن به این فهرست نیست.',
  'سقف ساعت هر فرد و سقف دوره، هنگام تخصیص، مثل بقیه اعمال می‌شود.',
  'حذف از همین هنرستان فقط وقتی ممکن است که در همین هنرستان کلاس یا ساعت نداشته باشد.',
];

var MANUAL_ROSTER_POSITIONS = [
  { cadreKind: 'educational', code: 'ART_TEACHER', labelFa: 'هنرآموز' },
  { cadreKind: 'educational', code: 'MASTER_CRAFTSMAN', labelFa: 'استادکار' },
  { cadreKind: 'administrative', code: 'WAREHOUSE_KEEPER_VOCATIONAL', labelFa: 'انباردار بخش هنرستان' },
  { cadreKind: 'administrative', code: 'JANITOR', labelFa: 'خدمتگزار' },
  { cadreKind: 'administrative', code: 'CARETAKER_JANITOR', labelFa: 'سرایداروخدمتگزار' },
  { cadreKind: 'administrative', code: 'DEPARTMENT_HEAD', labelFa: 'سرپرست بخش' },
  { cadreKind: 'administrative', code: 'MANAGER_LITERACY_CENTER', labelFa: 'مدیر پایگاه سوادآموزی' },
  { cadreKind: 'administrative', code: 'MANAGER_SPECIAL_SCHOOL', labelFa: 'مدیر مدرسه استثنائی' },
  { cadreKind: 'administrative', code: 'MANAGER_TECHNICAL_SCHOOL', labelFa: 'مدیر هنرستان فنی' },
  { cadreKind: 'administrative', code: 'MANAGER_KARDANESH_SCHOOL', labelFa: 'مدیر هنرستان کارودانش' },
  { cadreKind: 'administrative', code: 'COUNSELOR', labelFa: 'مشاور' },
  { cadreKind: 'administrative', code: 'DEPUTY_EDUCATIONAL', labelFa: 'معاون آموزشی مدرسه' },
  { cadreKind: 'administrative', code: 'DEPUTY_EDUCATIONAL_RESEARCH', labelFa: 'معاون آموزشی و پژوهشی' },
  { cadreKind: 'administrative', code: 'DEPUTY_EXECUTIVE', labelFa: 'معاون اجرایی مدارس' },
  { cadreKind: 'administrative', code: 'DEPUTY_GENERAL_AFFAIRS', labelFa: 'معاون امورعمومی مدارس' },
  { cadreKind: 'administrative', code: 'DEPUTY_CULTURAL_PE', labelFa: 'معاون پرورشی و تربیت بدنی مدرسه' },
  { cadreKind: 'administrative', code: 'DEPUTY_TECHNICAL', labelFa: 'معاون فنی و مهارتی' },
];

function manualRosterAcceptanceFa(positionLabel) {
  var label = String(positionLabel || '').trim() || 'انتخاب‌شده';
  return 'من به‌عنوان مدیر این هنرستان، عواقب افزودن این شخص با پست «' + label + '» را می‌پذیرم.';
}

function isManualRosterPerson(row) {
  if (!row) return false;
  if (row.managerGrantActive === true || row.manualRosterAdd === true) return true;
  return row.source === 'manager_grant';
}

function personLacksHrmBacking(row) {
  if (isManualRosterPerson(row)) return false;
  return !!(row && row.hrmBacked === false);
}

function manualRosterOriginLabel() {
  return 'نیرو دستی توسط مدیر اضافه شده';
}

function rosterOriginNote(row) {
  if (typeof React === 'undefined') return null;
  if (isManualRosterPerson(row)) {
    return React.createElement(
      'div',
      { className: 'text-[11px] font-medium text-slate-600 mt-0.5' },
      manualRosterOriginLabel(),
    );
  }
  if (personLacksHrmBacking(row)) {
    return React.createElement(
      'div',
      { className: 'text-[11px] font-medium text-amber-800 mt-0.5' },
      'بدون ابلاغ HRM',
    );
  }
  return null;
}

function manualRosterHint(row) {
  if (!isManualRosterPerson(row) || typeof React === 'undefined') return null;
  return React.createElement(
    'p',
    { className: 'text-xs leading-6 text-slate-600' },
    'این شخص به‌صورت دستی به فهرست این هنرستان اضافه شده است. ابلاغ HRM دارد و سقف ساعت سامانه برای او مثل بقیه اعمال می‌شود.',
  );
}

function hrmWageWarningBanner(lead) {
  return React.createElement(
    'div',
    {
      className: 'rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm leading-7 text-amber-950',
      role: 'status',
    },
    lead
      ? React.createElement('span', { className: 'font-semibold' }, lead + ' ')
      : null,
    HRM_WAGE_WARNING_FA,
  );
}

function hrmUnbackedPeopleLead(rows) {
  var names = (rows || [])
    .filter(personLacksHrmBacking)
    .map(function (row) {
      return String(row.displayName || row.fullName || row.name || '').trim();
    })
    .filter(Boolean);
  if (!names.length) return '';
  var shown = names.slice(0, 4).join('، ');
  if (names.length > 4) shown += ' و ' + String(names.length - 4) + ' نفر دیگر';
  return shown + ':';
}
