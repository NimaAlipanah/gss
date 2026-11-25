/**
 * ماشین حالت یکپارچه استعلام.
 * تصمیم D-01 و D-02 در docs/DECISIONS.md: چهار مدل وضعیت سند به S1..S8
 * گزارش‌ها (ص۹۳) نگاشت شده و با گردش BPMN ص۶۰ به بعد سازگار است.
 * «رد» مدیرکل در نمودار BPMN (ص۶۳) به معنی بازگشت به کارشناس است و در این
 * مدل وضعیت S4 است؛ رد نهایی و قطعی وضعیت جداگانه S7 است (PR-10 و گزارش G2).
 */

export const ROLES = [
  "ADMIN",
  "DIRECTOR_GENERAL",
  "LEGAL_EXPERT",
  "STUDENT",
  "CULTURAL",
  "AUDITOR",
] as const;
export type Role = (typeof ROLES)[number];

export const INQUIRY_STATUSES = [
  "SUBMITTED",
  "IN_REVIEW",
  "PENDING_APPROVAL",
  "RETURNED",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "EXPIRED",
  "CLOSED",
  "UNPUBLISHED",
] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const ACTIVE_STATUSES: InquiryStatus[] = ["SUBMITTED", "IN_REVIEW", "PENDING_APPROVAL", "RETURNED"];

export const DELIVERED_STATUSES: InquiryStatus[] = ["APPROVED", "PUBLISHED", "CLOSED", "UNPUBLISHED"];

export const CLOSED_STATUSES: InquiryStatus[] = ["PUBLISHED", "REJECTED", "EXPIRED", "CLOSED", "UNPUBLISHED"];

export const APPLICANT_ROLES: Role[] = ["CULTURAL", "STUDENT"];

export interface StatusMeta {
  code: string;
  label: string;
  publicLabel: string;
}

export const STATUS_META: Record<InquiryStatus, StatusMeta> = {
  SUBMITTED: { code: "S1", label: "ثبت‌شده", publicLabel: "ثبت‌شده" },
  IN_REVIEW: { code: "S2", label: "در حال بررسی", publicLabel: "در حال بررسی" },
  PENDING_APPROVAL: { code: "S3", label: "در انتظار تأیید", publicLabel: "در حال بررسی" },
  RETURNED: { code: "S4", label: "بازگشتی جهت اصلاح", publicLabel: "در حال بررسی" },
  APPROVED: { code: "S5", label: "تأییدشده — در انتظار انتشار", publicLabel: "در حال بررسی" },
  PUBLISHED: { code: "S6", label: "منتشرشده", publicLabel: "پاسخ داده شد" },
  REJECTED: { code: "S7", label: "رد شده", publicLabel: "رد شد" },
  EXPIRED: { code: "S8", label: "منقضی", publicLabel: "منقضی شد" },
  CLOSED: { code: "S9", label: "مختومه", publicLabel: "پاسخ داده شد" },
  UNPUBLISHED: { code: "S10", label: "خارج از انتشار", publicLabel: "پاسخ داده شد" },
};

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "مدیر سیستم",
  DIRECTOR_GENERAL: "مدیرکل حقوقی",
  LEGAL_EXPERT: "کارشناس حقوقی ستاد",
  STUDENT: "دانش‌آموز",
  CULTURAL: "فرهنگی",
  AUDITOR: "واحد نظارتی",
};

export const CATEGORY_CODES = ["EMPLOYMENT", "ADMINISTRATIVE", "DISCIPLINARY", "OTHER"] as const;
export type CategoryCode = (typeof CATEGORY_CODES)[number];

export const CATEGORY_LABELS: Record<CategoryCode, string> = {
  EMPLOYMENT: "استخدامی",
  ADMINISTRATIVE: "اداری",
  DISCIPLINARY: "انضباطی",
  OTHER: "سایر موضوعات حقوقی",
};

/** نوع متقاضی روی فرم — جدا از نقش IAM؛ TEACHER = فرهنگی. */
export const APPLICANT_TYPES = ["TEACHER", "STUDENT", "CULTURAL", "HEIR", "STAFF"] as const;
export type ApplicantType = (typeof APPLICANT_TYPES)[number];

export const APPLICANT_TYPE_LABELS: Record<ApplicantType, string> = {
  TEACHER: "فرهنگی",
  STUDENT: "دانش‌آموز",
  CULTURAL: "فرهنگی / عموم",
  HEIR: "وراث",
  STAFF: "کارمند ستادی",
};

export const REJECT_REASONS = {
  OUT_OF_SCOPE: "خارج از حیطه وظایف",
  INSUFFICIENT_DOCS: "عدم ارائه مستندات کافی",
  DUPLICATE: "تکراری",
  OTHER: "سایر موارد",
} as const;

export const UNPUBLISH_REASONS = {
  LAW_CHANGED: "تغییر قانون یا مقرره",
  ERROR_REPORTED: "گزارش خطا",
  SUPERSEDED: "جایگزین شده",
  OTHER: "سایر",
} as const;
export type RejectReason = keyof typeof REJECT_REASONS;

export const RETURN_REASONS = {
  NEEDS_REVISION: "نیاز به اصلاح پاسخ",
  NEEDS_RECHECK: "نیاز به بررسی مجدد",
  OTHER: "سایر",
} as const;
export type ReturnReason = keyof typeof RETURN_REASONS;

export const COMMENT_TYPES = ["NORMAL", "SUPPLEMENTARY", "ERROR_REPORT"] as const;
export type CommentType = (typeof COMMENT_TYPES)[number];
export const COMMENT_TYPE_LABELS: Record<CommentType, string> = {
  NORMAL: "نظر عادی",
  SUPPLEMENTARY: "سؤال تکمیلی",
  ERROR_REPORT: "گزارش خطا",
};

export const COMMENT_STATUSES = ["PENDING_EXPERT", "APPROVED", "REJECTED", "PENDING_MANAGER"] as const;
export type CommentStatus = (typeof COMMENT_STATUSES)[number];
export const COMMENT_STATUS_LABELS: Record<CommentStatus, string> = {
  PENDING_EXPERT: "در انتظار کارشناس",
  APPROVED: "تأیید و منتشر شده",
  REJECTED: "رد شده",
  PENDING_MANAGER: "ارجاع به مدیرکل",
};

export type ActorKind = "APPLICANT" | "EXPERT" | "DIRECTOR" | "ADMIN" | "AUDITOR" | "SYSTEM";

export function actorKind(role: Role): ActorKind {
  switch (role) {
    case "LEGAL_EXPERT":
      return "EXPERT";
    case "DIRECTOR_GENERAL":
      return "DIRECTOR";
    case "ADMIN":
      return "ADMIN";
    case "AUDITOR":
      return "AUDITOR";
    default:
      return "APPLICANT";
  }
}

export type InquiryAction =
  | { type: "ACCEPT" }
  | { type: "REJECT_INITIAL"; reasonCode?: string; note?: string }
  | { type: "WITHDRAW" }
  | { type: "SUBMIT_FOR_APPROVAL"; responseLength: number; hasLegalReference: boolean }
  | { type: "APPROVE"; isAuthor: boolean; isSubmitter: boolean }
  | { type: "RETURN"; reasonCode?: string; note?: string }
  | { type: "REJECT_FINAL"; reasonCode?: string; note?: string }
  | { type: "PUBLISH"; publishToFaq?: boolean }
  | { type: "CLOSE_ANSWERED" }
  | { type: "UNPUBLISH"; note?: string }
  | { type: "REPUBLISH"; superseded?: boolean }
  | { type: "EXPIRE" };

export type TransitionResult =
  | { ok: true; to: InquiryStatus }
  | { ok: false; error: string; code: string };

const MIN_RESPONSE = 50;
const MIN_NOTE = 10;

export function transition(from: InquiryStatus, action: InquiryAction, actor: ActorKind): TransitionResult {
  const fail = (error: string, code = "INVALID_TRANSITION"): TransitionResult => ({ ok: false, error, code });

  if (from === "REJECTED" || from === "EXPIRED" || from === "CLOSED") {
    return fail("پرونده مختومه است و فقط قابل مشاهده است", "LOCKED");
  }
  if (from === "PUBLISHED" && action.type !== "UNPUBLISH") {
    return fail("پرونده منتشرشده فقط قابل خروج از انتشار است", "LOCKED");
  }
  if (from === "UNPUBLISHED" && action.type !== "REPUBLISH") {
    return fail("این پرونده خارج از انتشار است", "LOCKED");
  }
  if (from === "APPROVED" && action.type !== "PUBLISH" && action.type !== "CLOSE_ANSWERED") {
    return fail("پس از تأیید فقط انتشار یا مختومهٔ خصوصی ممکن است", "LOCKED");
  }

  switch (action.type) {
    case "ACCEPT":
      if (actor !== "EXPERT") return fail("پذیرش استعلام فقط توسط کارشناس حقوقی مجاز است", "FORBIDDEN");
      if (from !== "SUBMITTED") return fail("پذیرش فقط از وضعیت ثبت‌شده ممکن است");
      return { ok: true, to: "IN_REVIEW" };

    case "REJECT_INITIAL":
      if (actor !== "EXPERT") return fail("رد اولیه فقط توسط کارشناس حقوقی مجاز است", "FORBIDDEN");
      if (from !== "SUBMITTED") return fail("رد اولیه فقط پیش از شروع تنظیم پاسخ ممکن است");
      if (!action.reasonCode || !(action.reasonCode in REJECT_REASONS)) {
        return fail("علت رد را از فهرست مجاز انتخاب کنید", "REASON_REQUIRED");
      }
      if (action.reasonCode === "OTHER" && (!action.note || action.note.trim().length < MIN_NOTE)) {
        return fail("برای علت «سایر» توضیح دست‌کم ده نویسه‌ای الزامی است", "NOTE_REQUIRED");
      }
      if (action.note && action.note.trim().length > 0 && action.note.trim().length < 5 && action.reasonCode !== "OTHER") {
        return fail("توضیح علت رد کوتاه است", "NOTE_REQUIRED");
      }
      return { ok: true, to: "REJECTED" };

    case "WITHDRAW":
      if (actor !== "APPLICANT") return fail("انصراف فقط برای متقاضی مالک ممکن است", "FORBIDDEN");
      if (from !== "SUBMITTED") return fail("انصراف فقط پیش از پذیرش کارشناس ممکن است");
      return { ok: true, to: "CLOSED" };

    case "SUBMIT_FOR_APPROVAL":
      if (actor !== "EXPERT") return fail("ارسال برای تأیید فقط توسط کارشناس مسئول مجاز است", "FORBIDDEN");
      if (from !== "IN_REVIEW" && from !== "RETURNED") {
        return fail("ارسال برای تأیید در این وضعیت مجاز نیست");
      }
      if (action.responseLength < MIN_RESPONSE) {
        return fail("پاسخ استعلام نمی‌تواند خالی باشد (حداقل ۵۰ کاراکتر)", "RESPONSE_REQUIRED");
      }
      if (!action.hasLegalReference) {
        return fail("پاسخ بدون درج منبع قانونی قابل ارسال برای تأیید نیست", "LEGAL_REFERENCE_REQUIRED");
      }
      return { ok: true, to: "PENDING_APPROVAL" };

    case "APPROVE":
      if (actor !== "DIRECTOR") return fail("تأیید نهایی فقط توسط مدیرکل حقوقی مجاز است", "FORBIDDEN");
      if (from !== "PENDING_APPROVAL") return fail("تأیید فقط در وضعیت در انتظار تأیید ممکن است");
      if (action.isAuthor || action.isSubmitter) {
        return fail("تأییدکننده نمی‌تواند نویسنده پاسخ یا ثبت‌کننده پرونده باشد", "SEGREGATION_OF_DUTIES");
      }
      return { ok: true, to: "APPROVED" };

    case "RETURN":
      if (actor !== "DIRECTOR") return fail("بازگشت پرونده فقط توسط مدیرکل حقوقی مجاز است", "FORBIDDEN");
      if (from !== "PENDING_APPROVAL") return fail("بازگشت فقط از وضعیت در انتظار تأیید ممکن است");
      if (!action.reasonCode || !(action.reasonCode in RETURN_REASONS)) {
        return fail("علت بازگشت را از فهرست مجاز انتخاب کنید", "REASON_REQUIRED");
      }
      if (!action.note || action.note.trim().length < MIN_NOTE) {
        return fail("درج توضیح اصلاح هنگام بازگشت الزامی است", "NOTE_REQUIRED");
      }
      return { ok: true, to: "RETURNED" };

    case "REJECT_FINAL":
      if (actor !== "DIRECTOR") return fail("رد نهایی فقط توسط مدیرکل حقوقی مجاز است", "FORBIDDEN");
      if (from !== "PENDING_APPROVAL") return fail("رد نهایی فقط از وضعیت در انتظار تأیید ممکن است");
      if (!action.reasonCode || !(action.reasonCode in REJECT_REASONS)) {
        return fail("علت رد را از فهرست مجاز انتخاب کنید", "REASON_REQUIRED");
      }
      if (!action.note || action.note.trim().length < MIN_NOTE) {
        return fail("توضیح علت رد الزامی است", "NOTE_REQUIRED");
      }
      return { ok: true, to: "REJECTED" };

    case "PUBLISH":
      if (actor !== "SYSTEM") return fail("انتشار فقط توسط سامانه و پس از تأیید مدیرکل انجام می‌شود", "FORBIDDEN");
      if (from !== "APPROVED") return fail("انتشار بدون تأیید مدیرکل مجاز نیست", "PUBLISH_GUARD");
      if (action.publishToFaq === false) return fail("انتشار عمومی انتخاب نشده است", "PUBLISH_GUARD");
      return { ok: true, to: "PUBLISHED" };

    case "CLOSE_ANSWERED":
      if (actor !== "SYSTEM") return fail("مختومهٔ خصوصی فقط توسط سامانه ثبت می‌شود", "FORBIDDEN");
      if (from !== "APPROVED") return fail("ابلاغ خصوصی فقط پس از تأیید ممکن است");
      return { ok: true, to: "CLOSED" };

    case "UNPUBLISH":
      if (actor !== "DIRECTOR" && actor !== "SYSTEM") return fail("خروج از انتشار فقط با مدیرکل است", "FORBIDDEN");
      if (from !== "PUBLISHED") return fail("فقط پاسخ منتشرشده از بانک خارج می‌شود");
      if (!action.note || action.note.trim().length < MIN_NOTE) {
        return fail("توضیح خروج از انتشار الزامی است", "NOTE_REQUIRED");
      }
      return { ok: true, to: "UNPUBLISHED" };

    case "REPUBLISH":
      if (actor !== "DIRECTOR") return fail("بازانتشار فقط با مدیرکل است", "FORBIDDEN");
      if (from !== "UNPUBLISHED") return fail("بازانتشار فقط از وضعیت خارج از انتشار ممکن است");
      if (action.superseded) return fail("پاسخ جایگزین‌شده قابل بازانتشار نیست", "SUPERSEDED");
      return { ok: true, to: "PUBLISHED" };

    case "EXPIRE":
      if (actor !== "SYSTEM") return fail("انقضای مهلت فقط توسط سامانه اعمال می‌شود", "FORBIDDEN");
      if (!ACTIVE_STATUSES.includes(from) || from === "APPROVED") {
        return fail("این وضعیت قابل انقضا نیست");
      }
      return { ok: true, to: "EXPIRED" };

    default:
      return fail("اقدام ناشناخته است");
  }
}

export type CommentAction = "EXPERT_APPROVE" | "EXPERT_REJECT" | "REFER" | "MANAGER_APPROVE" | "MANAGER_REJECT" | "SUGGEST_UNPUBLISH";

export type CommentTransition =
  | { ok: true; to: CommentStatus }
  | { ok: false; error: string; code: string };

export function transitionComment(
  from: CommentStatus,
  action: CommentAction,
  actor: ActorKind,
  note?: string,
): CommentTransition {
  const fail = (error: string, code = "INVALID_TRANSITION"): CommentTransition => ({ ok: false, error, code });
  if (action === "SUGGEST_UNPUBLISH") return fail("این اقدام وضعیت نظر را عوض نمی‌کند");
  if (from === "APPROVED" || from === "REJECTED") {
    return fail("نظر بسته‌شده قابل تغییر نیست", "LOCKED");
  }
  if (from === "PENDING_EXPERT") {
    if (actor !== "EXPERT") return fail("بررسی این نظر با کارشناس حقوقی است", "FORBIDDEN");
    if (action === "EXPERT_APPROVE") return { ok: true, to: "APPROVED" };
    if (action === "EXPERT_REJECT") {
      if (!note || note.trim().length < 5) return fail("دلیل رد نظر الزامی است", "NOTE_REQUIRED");
      return { ok: true, to: "REJECTED" };
    }
    if (action === "REFER") return { ok: true, to: "PENDING_MANAGER" };
    return fail("این تصمیم برای نظر در انتظار کارشناس مجاز نیست");
  }
  if (from === "PENDING_MANAGER") {
    if (actor !== "DIRECTOR") return fail("بررسی این نظر با مدیرکل حقوقی است", "FORBIDDEN");
    if (action === "MANAGER_APPROVE") return { ok: true, to: "APPROVED" };
    if (action === "MANAGER_REJECT") {
      if (!note || note.trim().length < 5) return fail("دلیل رد نظر الزامی است", "NOTE_REQUIRED");
      return { ok: true, to: "REJECTED" };
    }
    return fail("این تصمیم برای نظر ارجاع‌شده مجاز نیست");
  }
  return fail("وضعیت نظر نامعتبر است");
}

export type FieldName =
  | "title"
  | "description"
  | "category"
  | "attachments"
  | "applicantContact"
  | "responseText"
  | "legalReferences"
  | "returnNote"
  | "rejectReason"
  | "status"
  | "trackingCode"
  | "sla"
  | "revisionCount"
  | "signature"
  | "hrm"
  | "tags";

export type Access = "hidden" | "read" | "write";

export interface FieldContext {
  role: Role;
  field: FieldName;
  status: InquiryStatus;
  isAssignee: boolean;
  responseLocked: boolean;
}

const SYSTEM_FIELDS: FieldName[] = ["trackingCode", "status", "sla", "revisionCount"];

/** دسترسی سطح فیلد. فیلدهای سیستمی برای همه فقط‌خواندنی‌اند (ص۸۴). */
export function fieldAccess(ctx: FieldContext): Access {
  const { role, field, status, isAssignee, responseLocked } = ctx;
  const staff = role === "LEGAL_EXPERT" || role === "DIRECTOR_GENERAL" || role === "AUDITOR";
  const applicant = APPLICANT_ROLES.includes(role);

  if (field === "revisionCount" && applicant) return "hidden";
  if (SYSTEM_FIELDS.includes(field)) return "read";

  if (role === "ADMIN") return "hidden";

  const auditor = role === "AUDITOR";
  const delivered = DELIVERED_STATUSES.includes(status);

  if (field === "hrm") {
    if (role === "DIRECTOR_GENERAL" && ACTIVE_STATUSES.includes(status)) return "read";
    if (role === "LEGAL_EXPERT" && isAssignee && ACTIVE_STATUSES.includes(status)) return "read";
    return "hidden";
  }

  if (field === "title" || field === "description" || field === "category" || field === "attachments" || field === "tags") {
    return "read";
  }

  if (field === "applicantContact") return applicant || staff ? "read" : "hidden";

  if (field === "responseText" || field === "legalReferences") {
    if (
      role === "LEGAL_EXPERT" &&
      isAssignee &&
      (status === "IN_REVIEW" || status === "RETURNED") &&
      !responseLocked
    ) {
      return "write";
    }
    if (auditor && status === "SUBMITTED") return "hidden";
    if (staff) return "read";
    if (applicant && delivered) return "read";
    return "hidden";
  }

  if (field === "returnNote") {
    if (role === "DIRECTOR_GENERAL" && status === "PENDING_APPROVAL") return "write";
    if (staff) return "read";
    return "hidden";
  }

  if (field === "rejectReason") {
    if (role === "LEGAL_EXPERT" && status === "SUBMITTED") return "write";
    if (role === "DIRECTOR_GENERAL" && status === "PENDING_APPROVAL") return "write";
    if (staff) return "read";
    if (applicant && status === "REJECTED") return "read";
    return "hidden";
  }

  if (field === "signature") {
    if (role === "DIRECTOR_GENERAL" && status === "PENDING_APPROVAL") return "write";
    if (staff) return "read";
    if (applicant && delivered) return "read";
    return "hidden";
  }

  return "hidden";
}

export interface ViewUser {
  id: string;
  role: Role;
  scope: "NATIONAL" | "PROVINCE";
  province: string | null;
}

export interface ViewInquiry {
  submitterId: string;
  assignedExpertId: string | null;
  province: string;
  status: InquiryStatus;
}

/** کارشناسِ غیرمسئول فقط صف S1 و پاسخ‌های S6/S10 را می‌بیند [D-23]. */
export function canViewInquiry(user: ViewUser, inquiry: ViewInquiry): boolean {
  if (user.role === "ADMIN" || user.role === "AUDITOR" || user.role === "DIRECTOR_GENERAL") return true;
  if (user.role === "LEGAL_EXPERT") {
    if (inquiry.assignedExpertId === user.id) return true;
    if (inquiry.status === "PUBLISHED" || inquiry.status === "UNPUBLISHED") return true;
    const pool = inquiry.status === "SUBMITTED" && !inquiry.assignedExpertId;
    if (!pool) return false;
    if (user.scope === "NATIONAL") return true;
    return inquiry.province === user.province;
  }
  return inquiry.submitterId === user.id;
}

export interface CapabilityContext {
  role: Role;
  status: InquiryStatus;
  isAssignee: boolean;
  assignedExpertId: string | null;
  inScope: boolean;
  isOwner: boolean;
  isAuthor: boolean;
  responseLocked: boolean;
  archived: boolean;
  authenticated: boolean;
  source?: string;
  closeReason?: string | null;
  expertToExpert?: boolean;
  withdrawEnabled?: boolean;
  superseded?: boolean;
}

export interface Capabilities {
  accept: boolean;
  rejectInitial: boolean;
  withdraw: boolean;
  release: boolean;
  refer: boolean;
  reassign: boolean;
  editResponse: boolean;
  submitForApproval: boolean;
  approve: boolean;
  returnForFix: boolean;
  rejectFinal: boolean;
  unpublish: boolean;
  republish: boolean;
  comment: boolean;
  rate: boolean;
  archive: boolean;
}

export function capabilities(p: CapabilityContext): Capabilities {
  const expert = p.role === "LEGAL_EXPERT" && p.inScope;
  const pool = !p.assignedExpertId;
  const editing =
    expert && p.isAssignee && !p.responseLocked && (p.status === "IN_REVIEW" || p.status === "RETURNED");
  const director = p.role === "DIRECTOR_GENERAL" && p.status === "PENDING_APPROVAL" && !p.isAuthor;
  const loggedApplicant = APPLICANT_ROLES.includes(p.role) && p.authenticated;
  return {
    accept: expert && p.status === "SUBMITTED" && (p.isAssignee || pool),
    rejectInitial: expert && p.isAssignee && p.status === "SUBMITTED",
    withdraw: loggedApplicant && p.isOwner && p.status === "SUBMITTED" && p.source === "PORTAL" && p.withdrawEnabled !== false,
    release: expert && p.isAssignee && p.status === "SUBMITTED",
    refer: Boolean(p.expertToExpert) && expert && p.isAssignee && (p.status === "SUBMITTED" || p.status === "IN_REVIEW" || p.status === "RETURNED"),
    reassign: p.role === "DIRECTOR_GENERAL" && (p.status === "SUBMITTED" || p.status === "IN_REVIEW" || p.status === "RETURNED"),
    editResponse: editing,
    submitForApproval: editing,
    approve: director,
    returnForFix: director,
    rejectFinal: director,
    unpublish: p.role === "DIRECTOR_GENERAL" && p.status === "PUBLISHED",
    republish: p.role === "DIRECTOR_GENERAL" && p.status === "UNPUBLISHED" && !p.superseded,
    comment: loggedApplicant && p.status === "PUBLISHED",
    rate:
      (loggedApplicant && p.status === "PUBLISHED") ||
      (p.isOwner && p.status === "CLOSED" && p.closeReason === "ANSWERED_NOT_PUBLISHED"),
    archive:
      p.role === "DIRECTOR_GENERAL" &&
      (p.status === "PUBLISHED" || p.status === "REJECTED" || p.status === "EXPIRED" || p.status === "CLOSED") &&
      !p.archived,
  };
}

export type SlaLevel = "ok" | "yellow" | "red" | "expired" | "closed";

export function slaLevel(createdAt: Date, status: InquiryStatus, totalDays = 30, now = new Date()): SlaLevel {
  if (CLOSED_STATUSES.includes(status)) return "closed";
  const elapsed = (now.getTime() - createdAt.getTime()) / 86_400_000;
  const remaining = totalDays - elapsed;
  if (remaining <= 0) return "expired";
  if (remaining < 5) return "red";
  if (remaining <= 10) return "yellow";
  return "ok";
}

export const SLA_LEVEL_LABELS: Record<SlaLevel, string> = {
  ok: "در مهلت",
  yellow: "نزدیک به مهلت",
  red: "در معرض نقض",
  expired: "مهلت گذشته",
  closed: "بسته‌شده",
};

export const FILE_RULES = {
  maxBytes: 10 * 1024 * 1024,
  maxCount: 10,
  extensions: ["pdf", "jpg", "jpeg", "png", "doc", "docx", "zip"] as const,
  message: "فرمت یا حجم فایل مجاز نیست",
};

export function extensionOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

export function validateFiles(files: { name: string; size: number }[]): string | null {
  if (files.length > FILE_RULES.maxCount) return FILE_RULES.message;
  for (const file of files) {
    const ext = extensionOf(file.name);
    if (!FILE_RULES.extensions.includes(ext as (typeof FILE_RULES.extensions)[number])) return FILE_RULES.message;
    if (file.size <= 0 || file.size > FILE_RULES.maxBytes) return FILE_RULES.message;
  }
  return null;
}

export const LIMITS = {
  subjectMin: 10,
  subjectMax: 200,
  bodyMin: 50,
  bodyMax: 15000,
  referenceMin: 10,
  referenceMax: 200,
  commentMax: 1000,
  commentsPerDay: 3,
  duplicateWindowDays: 7,
  stepHours: 48,
  totalDays: 30,
  maxReminders: 3,
  sessionIdleMinutes: 30,
  revisionAlertAfter: 3,
  excelMaxRows: 200,
};
