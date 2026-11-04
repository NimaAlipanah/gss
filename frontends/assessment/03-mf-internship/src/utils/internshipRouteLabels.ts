import { IMPLIED_LAUNCH_CHILD_ROUTES } from '../launchPhases';

/** برچسب فارسی مسیرها — هم‌تراز با legacy-prototype/helper/store/route.js و عناوین سایدبار */
export const INTERNSHIP_ROUTE_LABELS_FA: Record<string, string> = {
  dashboard: 'داشبورد',
  requests: 'مدیریت درخواست‌ها',
  notifications: 'اعلان‌ها',
  location: 'محل کارآموزی',
  reports: 'دفتر گزارشات',
  'reports-create': 'ثبت گزارش روزانه',
  'reports-detail': 'جزئیات گزارش روزانه',
  survey: 'نظرسنجی',
  centers: 'بانک مراکز',
  'centers-detail': 'جزئیات مرکز',
  'centers-experiences-queue': 'صف بررسی تجربیات مراکز',
  'experiences-review': 'تجربیات هنرجویان',
  'course-experience': 'تجربه دوره',
  experiences: 'ثبت تجربه',
  certificate: 'گواهی پایان دوره',
  'location-review': 'بررسی محل کارورزی',
  'students-directory': 'لیست هنرجویان',
  classes: 'لیست کلاس‌ها',
  'class-classification': 'ثبت کلاس جدید',
  'class-detail': 'جزئیات کلاس',
  hr: 'نیروی انسانی',
  'admin-staff-assignment': 'تخصیص عوامل اداری',
  'admin-staff-assignment-form': 'فرم تخصیص عوامل اداری',
  'admin-staff-region-review': 'بررسی عوامل اداری',
  'reports-review': 'گزارشات روزانه (بررسی)',
  grades: 'ارزیابی و نمرات',
  'certificate-issue': 'صدور گواهی',
  'my-classes': 'کلاس‌های من',
  'grade-entry': 'ثبت نمرات',
  'survey-results': 'نتایج نظرسنجی',
  'location-verify': 'تأیید محل کارآموزی',
  'course-approval': 'تأیید دوره‌ها',
  'certificate-approve': 'تأیید گواهی‌ها',
  'reports-list': 'دفتر گزارشات',
  'timing-permission': 'مجوز دوره کارآموزی',
  'timing-permission-create': 'ثبت درخواست مجوز جدید',
  'timing-approvals': 'گردش تأیید مجوزها',
  'timing-approvals-detail': 'جزئیات گردش تأیید مجوز',
  'hq-settings': 'تنظیمات ستاد',
  'workflows/hq-analytics': 'گزارش‌های تحلیلی',
  'workflows/permit-monitoring': 'رصد فرآیندهای کارآموزی',
  'workflows/permit-verify': 'راستی‌آزمایی مجوز',
  'workflows/hq-runtime': 'تنظیمات زمان اجرا',
  'workflows/hq-users': 'مدیریت کاربران',
  'workflows/hq-impersonate': 'ورود نمایشی (پایلوت)',
  'workflows/hq-role-access': 'مدیریت نقش‌ها و دسترسی',
  'workflows/hq-reset': 'ریست فرایند',
  'action-feedback': 'پیام نتیجه عملیات',
};

const INTERNSHIP_SIDEBAR_ROUTES = new Set([
  'dashboard',
  'requests',
  'location',
  'reports',
  'survey',
  'centers',
  'certificate',
  'timing-permission',
  'timing-approvals',
  'workflows/permit-monitoring',
  'workflows/permit-verify',
  'location-review',
  'classes',
  'students-directory',
  'hr',
  'admin-staff-assignment',
  'reports-review',
  'survey-results',
  'grades',
  'certificate-issue',
  'my-classes',
  'grade-entry',
  'location-verify',
  'workflows/hq-analytics',
  'admin-staff-region-review',
  'course-approval',
  'certificate-approve',
  'reports-list',
  'workflows/hq-runtime',
  'workflows/hq-users',
  'workflows/hq-impersonate',
  'workflows/hq-role-access',
  'workflows/hq-reset',
  'hq-settings',
]);

/** توضیح یک‌خطی هر route در راهنمای جامع فاز لانچ */
const LAUNCH_ROUTE_GLOSSARY_FA: Record<string, string> = {
  dashboard: 'صفحهٔ شروع و خلاصه وضعیت برای هر نقش.',
  requests: 'مدیریت درخواست‌ها و پیام‌های کارتابل.',
  'timing-permission': 'ثبت و پیگیری درخواست مجوز دوره توسط مدیر هنرستان.',
  'timing-permission-create': 'فرم ثبت درخواست مجوز جدید — زیرصفحهٔ «مجوز دوره».',
  'timing-approvals': 'کارتابل گردش تأیید مجوز — مدیر، کارشناس منطقه/استان، ستاد.',
  'timing-approvals-detail': 'جزئیات یک پرونده مجوز — زیرصفحهٔ «گردش تأیید مجوزها».',
  'workflows/permit-monitoring': 'داشبورد رصد و پایش پرونده‌های مجوز و فرایندها.',
  'workflows/permit-verify': 'اعتبارسنجی اصالت مجوز با QR یا کد مجوز.',
  location: 'ثبت و پیگیری محل کارورزی توسط هنرجو.',
  'location-review': 'بررسی، تأیید یا بازگشت پرونده محل — مدیر؛ امکان افزودن به بانک مراکز.',
  'location-verify': 'تأیید محل کارآموزی توسط مربی ناظر یا سرپرست کارگاه.',
  centers: 'کاتالوگ مراکز + تجربیات هنرجو (API بانک مراکز) — در منو «بانک مراکز».',
  'centers-detail':
    'جزئیات یک مرکز؛ ثبت و مشاهده تجربه هنرجو از محل تأییدشده — زیرصفحهٔ «بانک مراکز».',
  'centers-experiences-queue': 'صف انتشار تجربهٔ محل خارج از هنرستان — فقط مدیر هنرستان.',
  'experiences-review': 'مشاهدهٔ نظر هنرجویان دربارهٔ دوره، در قلمرو نقش. بدون تأیید و رد.',
  'course-experience': 'ثبت تجربهٔ دوره برای هنرجوی داخل هنرستان.',
  experiences: 'صفحهٔ ثبت تجربهٔ هنرجو؛ داخل هنرستان برای دوره و خارج از هنرستان برای مرکز.',
  reports: 'لیست دفتر گزارشات روزانه — آیتم منوی هنرجو.',
  'reports-create': 'فرم ثبت گزارش جدید — زیرصفحه؛ با فعال‌سازی «دفتر گزارشات» معمولاً خودکار باز می‌شود.',
  'reports-detail':
    'مشاهده/ویرایش/بررسی یک گزارش — زیرصفحه؛ وابسته به «دفتر گزارشات» یا «گزارشات روزانه (بررسی)».',
  'reports-review': 'کارتابل بررسی گزارشات — مدیر، مربی، سرپرست.',
  classes: 'فهرست کلاس‌ها و کلاس‌بندی کارورزی.',
  'class-classification': 'ثبت کلاس جدید — زیرصفحهٔ «لیست کلاس‌ها».',
  'class-detail': 'جزئیات یک کلاس — زیرصفحهٔ «لیست کلاس‌ها».',
  'students-directory': 'لیست هنرجویان و پیشرفت دوره — مدیر.',
  hr: 'نیروی انسانی مرتبط با دوره — مبنای تخصیص عوامل اداری.',
  'admin-staff-assignment': 'تخصیص عوامل اداری به کلاس/دوره.',
  'admin-staff-assignment-form': 'فرم تخصیص — زیرصفحهٔ «تخصیص عوامل اداری».',
  'admin-staff-region-review': 'بررسی و تأیید نیروی اداری — کارشناس منطقه.',
  grades: 'کارتابل تأیید نمرات شایستگی — مدیر.',
  'grade-entry': 'ثبت و ارسال نمرات — مربی ناظر / سرپرست کارگاه.',
  certificate: 'مشاهده وضعیت و دریافت گواهی — هنرجو (پس از تأیید نهایی نمرات).',
  'certificate-issue': 'صدور و چاپ گواهی هنرجویان قبول‌شده — مدیر.',
  'certificate-approve': 'تأیید گواهی‌ها — کارشناس منطقه/استان.',
  survey: 'پرسشنامه نظرسنجی کیفیت دوره — هنرجو.',
  'survey-results': 'نتایج تجمیعی نظرسنجی — مدیر، مربی، سرپرست.',
  'my-classes': 'کلاس‌های تخصیص‌یافته — مربی / سرپرست.',
  'course-approval': 'تأیید دوره‌ها — کارشناس.',
  'reports-list': 'دفتر گزارشات تجمیعی — کارشناس منطقه / استان / ستاد.',
  'workflows/hq-analytics': 'گزارش جامع، گزارش عملکردی و گزارش‌های تخصصی فرایندهای کارورزی.',
  'workflows/hq-runtime': 'همین صفحه — سیاست‌ها، فاز لانچ، راهنماها.',
  'workflows/hq-users': 'مدیریت کاربران و نقش‌ها در محدودهٔ territory.',
  'workflows/hq-impersonate': 'ورود نمایشی برای تست (پایلوت).',
  'workflows/hq-role-access': 'ماتریس دسترسی read/write ماژول‌ها.',
  'workflows/hq-reset': 'ریست نرم فرایندهای انتخاب‌شده.',
  'hq-settings': 'تنظیمات عمومی ستاد.',
  'action-feedback': 'صفحهٔ موقت نمایش نتیجه عملیات — بدون آیتم منو.',
};

export type InternshipLaunchPhasingGuideItem = {
  routeKey: string;
  label: string;
  detail: string;
  kind: 'menu' | 'subpage' | 'hidden';
};

export type InternshipLaunchPhasingGuideSection = {
  title: string;
  intro?: string;
  bullets?: string[];
  items?: InternshipLaunchPhasingGuideItem[];
};

export function internshipRouteLabelFa(route: string): string {
  return INTERNSHIP_ROUTE_LABELS_FA[route] ?? route.replace(/\//g, ' › ').replace(/-/g, ' ');
}

export function internshipRouteIsImplicitChild(route: string): boolean {
  return Object.prototype.hasOwnProperty.call(IMPLIED_LAUNCH_CHILD_ROUTES, route);
}

function launchGuideItem(route: string): InternshipLaunchPhasingGuideItem {
  const kind = internshipRouteIsImplicitChild(route)
    ? 'subpage'
    : INTERNSHIP_SIDEBAR_ROUTES.has(route)
      ? 'menu'
      : 'hidden';
  return {
    routeKey: route,
    label: internshipRouteLabelFa(route),
    detail:
      LAUNCH_ROUTE_GLOSSARY_FA[route] ??
      (kind === 'subpage'
        ? 'زیرصفحه — با فعال‌سازی بخش والد در منو قابل دسترس می‌شود.'
        : 'بخش قابل فعال‌سازی در فاز لانچ.'),
    kind,
  };
}

function launchGuideItems(routes: string[]): InternshipLaunchPhasingGuideItem[] {
  return routes.map(launchGuideItem);
}

/** راهنمای جامع واحد — همهٔ بخش‌های فاز لانچ */
export function internshipLaunchPhasingOverviewGuideFa(): {
  title: string;
  summary: string;
  sections: InternshipLaunchPhasingGuideSection[];
} {
  return {
    title: 'راهنمای فازبندی راه‌اندازی تدریجی',
    summary:
      'در این بخش برای هر نقش مشخص می‌کنید کدام صفحات در فاز جاری فعال باشند. بخش‌های غیرفعال کم‌رنگ (dimmed) یا مخفی (hidden) می‌شوند. «زیرصفحه» در منوی سایدبار جدا دیده نمی‌شود؛ با فعال‌سازی بخش والد معمولاً خودکار باز می‌شود.',
    sections: [
      {
        title: 'نحوه کار',
        bullets: [
          '«مرحلهٔ فعلی راه‌اندازی» تعیین می‌کند کدام preset فاز (مجوز، محل، کلاس، …) مبناست.',
          'برای هر نقش می‌توانید «فعال‌سازی همه» بزنید یا تک‌تک بخش‌ها را انتخاب کنید.',
          'پس از ذخیره، یک‌بار رفرش برای اعمال در منوی کاربران کافی است.',
        ],
      },
      {
        title: 'مراحل پیش‌فرض راه‌اندازی',
        bullets: [
          'timing_permission — فقط مجوز دوره کارآموزی',
          'location_registration — مجوز + ثبت محل کارورزی',
          'class_classification — کلاس‌بندی و تخصیص نیرو',
          'full — همهٔ بخش‌ها',
        ],
      },
      {
        title: 'بانک مراکز',
        items: launchGuideItems([
          'centers',
          'centers-detail',
          'centers-experiences-queue',
          'experiences-review',
          'course-experience',
          'experiences',
        ]),
      },
      {
        title: 'مجوز دوره کارآموزی',
        items: launchGuideItems([
          'timing-permission',
          'timing-permission-create',
          'timing-approvals',
          'timing-approvals-detail',
          'workflows/permit-monitoring',
          'workflows/permit-verify',
        ]),
      },
      {
        title: 'ثبت و بررسی محل کارورزی',
        items: launchGuideItems(['location', 'location-review', 'location-verify']),
      },
      {
        title: 'گزارشات روزانه',
        intro: 'یک ماژول، چند صفحه — create و detail زیرصفحه‌اند نه ماژول جدا.',
        items: launchGuideItems(['reports', 'reports-create', 'reports-detail', 'reports-review']),
      },
      {
        title: 'کلاس‌بندی، هنرجویان و نیرو',
        items: launchGuideItems([
          'classes',
          'class-classification',
          'class-detail',
          'students-directory',
          'hr',
          'admin-staff-assignment',
          'admin-staff-assignment-form',
          'admin-staff-region-review',
          'my-classes',
        ]),
      },
      {
        title: 'نمرات، گواهی و نظرسنجی',
        items: launchGuideItems([
          'grade-entry',
          'grades',
          'certificate',
          'certificate-issue',
          'certificate-approve',
          'survey',
          'survey-results',
        ]),
      },
      {
        title: 'عمومی و کارشناسی',
        items: launchGuideItems([
          'dashboard',
          'requests',
          'course-approval',
          'reports-list',
          'workflows/hq-analytics',
          'hq-settings',
          'action-feedback',
        ]),
      },
      {
        title: 'ابزارهای ستاد (مدیر اپ)',
        items: launchGuideItems([
          'workflows/hq-runtime',
          'workflows/hq-role-access',
          'workflows/hq-users',
          'workflows/hq-impersonate',
          'workflows/hq-reset',
        ]),
      },
    ],
  };
}

/** مسیرهای والد اول، سپس زیرصفحه‌ها — برای نمایش در فاز لانچ */
export function sortInternshipLaunchRoutes(routes: string[]): string[] {
  const main = routes.filter((r) => !internshipRouteIsImplicitChild(r));
  const child = routes.filter((r) => internshipRouteIsImplicitChild(r));
  return [...main, ...child];
}
