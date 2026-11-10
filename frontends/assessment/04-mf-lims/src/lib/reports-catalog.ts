export type ReportCode =
  | "RPT-01"
  | "RPT-02"
  | "RPT-03"
  | "RPT-04"
  | "RPT-05"
  | "RPT-06"
  | "RPT-07"
  | "RPT-08"
  | "RPT-09"
  | "RPT-10"
  | "RPT-11"
  | "RPT-12";

export interface ReportDefinition {
  code: ReportCode;
  group: string;
  title: string;
  description: string;
}

export const REPORTS_CATALOG: ReportDefinition[] = [
  {
    code: "RPT-01",
    group: "G1 وضعیت",
    title: "توزیع وضعیت استعلامات",
    description: "جدول + نمودار دایره‌ای وضعیت‌های S1 تا S8",
  },
  {
    code: "RPT-02",
    group: "G2 وضعیت",
    title: "استعلامات رد شده",
    description: "علت رد، نقش صادرکننده و تعداد بازگشت قبل از رد",
  },
  {
    code: "RPT-03",
    group: "G3 وضعیت",
    title: "منقضی و بایگانی",
    description: "تفکیک EXPIRED از ARCHIVED و گلوگاه انقضا",
  },
  {
    code: "RPT-04",
    group: "G4 وضعیت",
    title: "استعلامات بازگشتی",
    description: "روند بازگشت و دلایل اصلاح",
  },
  {
    code: "RPT-05",
    group: "عملکرد",
    title: "مقایسه عملکرد کارشناسان",
    description: "حجم رسیدگی و خروجی هر کارشناس",
  },
  {
    code: "RPT-06",
    group: "G5 عملکرد",
    title: "زمان پاسخ‌گویی",
    description: "میانگین زمان کارشناس / مدیرکل و کل چرخه",
  },
  {
    code: "RPT-07",
    group: "عملکرد",
    title: "پایبندی به SLA",
    description: "درصد انطباق با مهلت‌های ۷۲س / ۴۸س / ۳۰روز",
  },
  {
    code: "RPT-08",
    group: "G5b عملکرد",
    title: "در معرض خطر نقض SLA",
    description: "جدول هشدار رنگی روزهای باقی‌مانده",
  },
  {
    code: "RPT-09",
    group: "G6 تحلیلی",
    title: "پارتو علل رد",
    description: "ریشه‌یابی فراوانی دلایل رد",
  },
  {
    code: "RPT-10",
    group: "تحلیلی",
    title: "روند ماهانه / فصلی",
    description: "مقایسه ثبت و انتشار در بازه‌های زمانی",
  },
  {
    code: "RPT-11",
    group: "G6 تحلیلی",
    title: "استفاده از بانک دانش",
    description: "پربازدیدترین پاسخ‌های منتشرشده",
  },
  {
    code: "RPT-12",
    group: "تحلیلی",
    title: "مقایسه عملکرد استان‌ها",
    description: "رادار شاخص‌های کلیدی استانی",
  },
];
