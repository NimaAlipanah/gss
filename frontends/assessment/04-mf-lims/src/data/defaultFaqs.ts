/**
 * آینهٔ فقط-عمومی از seed سرویس (`inq_published`, `inq_published_isf`, `inq_loop`).
 * بدون PII / کدپیگیری / استان.
 * فقط وقتی `VITE_FAQ_DEMO_SEED=1` — هرگز جایگزین خاموش 401 در استک یکپارچه نیست.
 */

export type FaqListItem = {
  id: string;
  title: string;
  excerpt: string;
  categoryName: string;
  publishedAt: string;
  viewCount: number;
};

export type FaqListResponse = {
  page: number;
  pageSize: number;
  total: number;
  items: FaqListItem[];
};

export type FaqDetail = {
  id: string;
  title: string;
  question: string;
  categoryName: string;
  publishedAt: string;
  viewCount: number;
  response: string;
  references: string[];
  signedAt: string | null;
  attachments: { id: string; fileName: string }[];
  helpful: number;
  unhelpful: number;
};

const PUBLISHED: FaqDetail[] = [
  {
    id: "inq_published",
    title: "غیبت در امتحان پایانی و شورا",
    question:
      "آیا غیبت دانش‌آموز در امتحان پایانی، بدون ذکر نام و مدرسه، مصداق تخلف انضباطی است و مرجع رسیدگی داخل مدرسه کدام نهاد است؟ این متن بازنویسی‌شده و بدون هویت متقاضی است.",
    categoryName: "انضباطی",
    publishedAt: "2026-11-06T00:00:00.000Z",
    viewCount: 42,
    response:
      "غیبت در امتحان پایانی به‌خودی‌خود تخلف انضباطی مستقل نیست و طبق آیین‌نامه اجرایی مدارس، ابتدا عذر موجه بررسی می‌شود. اگر غیبت غیرموجه باشد، نمره آن درس صفر منظور می‌گردد و فقط در صورت تکرار یا همراهی با بی‌انضباطی دیگر، پرونده به شورای انضباطی مدرسه ارجاع می‌شود. تصمیم شورا باید کتبی، مستند و قابل اعتراض باشد.",
    references: ["آیین‌نامه اجرایی مدارس، بخش امتحانات و شوراهای مدرسه"],
    signedAt: "2026-11-06T00:00:00.000Z",
    attachments: [],
    helpful: 1,
    unhelpful: 0,
  },
  {
    id: "inq_published_isf",
    title: "فوق‌العاده رتبه‌بندی در دوره آزمایشی",
    question:
      "اگر حکم رتبه‌بندی در دوره آزمایشی صادر شود، فوق‌العاده مربوط از چه تاریخی در حقوق قابل محاسبه است و کدام واحد اداری مابه‌التفاوت را اعمال می‌کند؟",
    categoryName: "استخدامی",
    publishedAt: "2026-10-21T00:00:00.000Z",
    viewCount: 18,
    response:
      "اعمال فوق‌العاده رتبه‌بندی تابع تاریخ اجرای حکم و دستورالعمل‌های صندوق و اداره کل امور اداری است. دوره آزمایشی، مانع اصل استحقاق نیست مگر آنکه دستورالعمل سال، شروع پرداخت را به تثبیت وضعیت موکول کرده باشد. منطقه باید مابه‌التفاوت را از تاریخ استحقاق محاسبه کند.",
    references: ["دستورالعمل اجرایی رتبه‌بندی معلمان و بخشنامه‌های امور اداری"],
    signedAt: "2026-10-21T00:00:00.000Z",
    attachments: [],
    helpful: 0,
    unhelpful: 0,
  },
  {
    id: "inq_loop",
    title: "ترتیب اعتراض به کسر حقوق",
    question:
      "اگر کسر حقوق اعمال شده باشد، ترتیب اعتراض اداری و مرجع رسیدگی، بدون ذکر نام شخص، کدام است؟ این متن برای بانک پرسش‌ها بازنویسی شده است.",
    categoryName: "اداری",
    publishedAt: "2026-11-15T00:00:00.000Z",
    viewCount: 0,
    response:
      "اعتراض نخست به کارگزینی منطقه داده می‌شود و در صورت رد، پرونده با مستندات به اداره کل امور اداری استان می‌رود. نسخه دوم این پاسخ پس از اصلاح منبع قانونی تأیید شد.",
    references: ["دستورالعمل رسیدگی به اعتراضات حقوقی کارکنان"],
    signedAt: "2026-11-15T00:00:00.000Z",
    attachments: [],
    helpful: 0,
    unhelpful: 0,
  },
];

const DETAIL_BY_ID = Object.fromEntries(PUBLISHED.map((item) => [item.id, item])) as Record<string, FaqDetail>;

/** لیست FAQ برای مهمان — شکل عین پاسخ `GET /api/faq`. */
export function defaultFaqList(query?: { q?: string; categoryCode?: string; page?: number }): FaqListResponse {
  const page = Math.max(1, Number(query?.page ?? 1) || 1);
  const pageSize = 10;
  const q = (query?.q ?? "").trim();
  const categoryCode = (query?.categoryCode ?? "").trim();
  const categoryName =
    categoryCode === "DISCIPLINARY"
      ? "انضباطی"
      : categoryCode === "EMPLOYMENT"
        ? "استخدامی"
        : categoryCode === "ADMINISTRATIVE"
          ? "اداری"
          : "";
  let items = PUBLISHED.map((row) => ({
    id: row.id,
    title: row.title,
    excerpt: row.question.slice(0, 180),
    categoryName: row.categoryName,
    publishedAt: row.publishedAt,
    viewCount: row.viewCount,
  }));
  if (q) {
    const needle = q.toLowerCase();
    items = items.filter(
      (item) => item.title.toLowerCase().includes(needle) || item.excerpt.toLowerCase().includes(needle),
    );
  }
  if (categoryName) items = items.filter((item) => item.categoryName === categoryName);
  const total = items.length;
  const start = (page - 1) * pageSize;
  return { page, pageSize, total, items: items.slice(start, start + pageSize) };
}

export function defaultFaqDetail(id: string): FaqDetail | null {
  return DETAIL_BY_ID[id] ?? null;
}

export const defaultFaqs = defaultFaqList();
