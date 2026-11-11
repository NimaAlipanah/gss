/** Inquiry lifecycle statuses S1–S8 (PRD §4.1). Archival is independent via `is_archived`. */
export type InquiryStatus =
  | "USER_SUBMITTED"
  | "DRAFT"
  | "PENDING"
  | "RETURNED"
  | "APPROVED"
  | "PUBLISHED"
  | "REJECTED"
  | "EXPIRED";

export type InquiryStatusCode = "S1" | "S2" | "S3" | "S4" | "S5" | "S6" | "S7" | "S8";

export type SystemRole =
  | "ROLE_USER"
  | "ROLE_EXPERT"
  | "ROLE_MANAGER"
  | "ROLE_ADMIN"
  | "GUEST_INACTIVE";

export type ApplicantType = "TEACHER" | "STUDENT" | "HEIR" | "PUBLIC";

export type InquirySource = "PORTAL" | "PEYKAR" | "INTERNAL";

export type PeykarSyncStatus = "SYNCED" | "FAILED" | "INCOMPLETE_INPUT" | "QUEUED" | "NONE";

export const PEYKAR_SYNC_STATUS_LABELS: Record<PeykarSyncStatus, string> = {
  SYNCED: "همگام‌شده",
  FAILED: "ناموفق",
  INCOMPLETE_INPUT: "ورودی ناقص",
  QUEUED: "در صف ارسال",
  NONE: "بدون همگام‌سازی",
};

export type CommentStatus = "PENDING_EXPERT" | "PENDING_MANAGER" | "APPROVED" | "REJECTED";

export type CommentType = "GENERAL" | "FOLLOW_UP" | "ERROR_REPORT" | "SUGGESTION";

export type HeirRelation = "SPOUSE" | "CHILD" | "FATHER" | "MOTHER" | "LEGAL_GUARDIAN";

export type RejectionCategory =
  | "INCOMPLETE_DOCS"
  | "OUT_OF_SCOPE"
  | "DUPLICATE"
  | "HEIR_NOT_VERIFIED"
  | "POLICY_REJECT"
  | "OTHER";

export type LegalCategorySlug =
  | "employment"
  | "administrative"
  | "disciplinary"
  | "real-estate"
  | "private-schools"
  | "other";

export interface HRMProfile {
  national_id: string;
  personnel_code?: string;
  full_name: string;
  province: string;
  phone: string;
  org_unit?: string;
  employment_status?: string;
  last_sync_jalali?: string;
}

export interface HeirFields {
  deceased_national_id: string;
  deceased_full_name: string;
  deceased_personnel_code?: string;
  deceased_last_province?: string;
  heir_relation: HeirRelation;
  probate_doc_url: string;
  death_certificate_url?: string;
}

export interface AnswerVersion {
  version: number;
  response_text: string;
  legal_references: string;
  created_at_jalali: string;
  created_by_id: string;
  created_by_name: string;
}

export interface Attachment {
  id: string;
  file_name: string;
  file_url: string;
  mime_type: string;
  size_kb: number;
  uploaded_by: string;
  uploaded_at_jalali: string;
}

export interface AuditLog {
  id: string;
  inquiry_id?: string;
  actor_id: string;
  actor_name: string;
  actor_role: SystemRole | "SYSTEM";
  action: string;
  details: string;
  created_at_jalali: string;
  created_at_iso: string;
}

export interface UserComment {
  id: string;
  inquiry_id: string;
  author_display: string;
  type: CommentType;
  text: string;
  status: CommentStatus;
  expert_reply?: string;
  rejection_reason?: string;
  created_at_jalali: string;
  is_anonymous: boolean;
}

export interface LegalCategory {
  id: string;
  slug: LegalCategorySlug;
  title: string;
  parent_id?: string;
  description: string;
  is_active: boolean;
  inquiry_count: number;
}

export interface PeykarSyncLog {
  id: string;
  inquiry_id: string;
  peykar_reference_id: string;
  operation: "INBOUND_LETTER" | "OUTBOUND_RESPONSE" | "RETRY" | "CANCEL";
  status: PeykarSyncStatus;
  error_code?: string;
  error_message?: string;
  attempt_count: number;
  created_at_jalali: string;
  payload_json?: string;
  manually_handled?: boolean;
}

export interface Inquiry {
  id: string;
  tracking_code: string;
  title: string;
  question_text: string;
  status: InquiryStatus;
  is_archived: boolean;
  archived_at_jalali?: string;
  applicant_type: ApplicantType;
  applicant_name: string;
  applicant_hrm: HRMProfile;
  heir?: HeirFields;
  category_id: string;
  category_slug: LegalCategorySlug;
  category_title: string;
  province: string;
  source: InquirySource;
  assigned_expert_id?: string;
  assigned_expert_name?: string;
  priority: "NORMAL" | "MEDIUM" | "HIGH" | "URGENT";
  peykar_reference_id?: string;
  peykar_sync_status: PeykarSyncStatus;
  answers: AnswerVersion[];
  revision_count: number;
  return_note?: string;
  rejection_category?: RejectionCategory;
  rejection_reason?: string;
  is_digitally_signed: boolean;
  digital_signature_hash?: string;
  sla_elapsed_hours: number;
  total_days_elapsed: number;
  is_similar_override?: boolean;
  similar_inquiry_id?: string;
  attachments: Attachment[];
  tags: string[];
  view_count: number;
  useful_count: number;
  not_useful_count: number;
  created_at_jalali: string;
  updated_at_jalali: string;
  published_at_jalali?: string;
  /** آینه Flow Runtime — هم‌تراز lims.inquiry.lifecycle.v1 */
  flow_key?: string;
  flow_instance_id?: string;
  flow_current_node?: string;
  flow_last_decision?: string;
}

export interface SessionUser {
  id: string;
  full_name: string;
  role: SystemRole;
  applicant_type?: ApplicantType;
  province: string;
  org_unit?: string;
  avatar_initials: string;
  hrm: HRMProfile;
  /** وضعیت فعال‌سازی حساب ستادی — پیش‌فرض true */
  is_active?: boolean;
}

export interface DemoPersona {
  id: string;
  label: string;
  description: string;
  role: SystemRole;
  applicant_type?: ApplicantType;
  user: SessionUser;
  homePath: string;
}

export const STATUS_META: Record<
  InquiryStatus,
  { code: InquiryStatusCode; label: string; tone: "safe" | "warning" | "danger" | "draft" }
> = {
  USER_SUBMITTED: { code: "S1", label: "ثبت‌شده", tone: "draft" },
  DRAFT: { code: "S2", label: "در حال بررسی / پیش‌نویس", tone: "draft" },
  PENDING: { code: "S3", label: "در انتظار تأیید مدیرکل", tone: "warning" },
  RETURNED: { code: "S4", label: "بازگشتی جهت اصلاح", tone: "warning" },
  APPROVED: { code: "S5", label: "تأییدشده", tone: "safe" },
  PUBLISHED: { code: "S6", label: "منتشرشده", tone: "safe" },
  REJECTED: { code: "S7", label: "رد شده", tone: "danger" },
  EXPIRED: { code: "S8", label: "منقضی‌شده", tone: "danger" },
};

export const APPLICANT_TYPE_LABELS: Record<ApplicantType, string> = {
  TEACHER: "فرهنگیان",
  STUDENT: "دانش‌آموزان",
  HEIR: "وراث (زیرزمینه)",
  PUBLIC: "عموم",
};

export const ROLE_LABELS: Record<SystemRole, string> = {
  ROLE_USER: "کاربر نهایی پورتال (سطح ۳)",
  ROLE_EXPERT: "کارشناس حقوقی ستاد",
  ROLE_MANAGER: "مدیرکل حقوقی (سطح ملی)",
  ROLE_ADMIN: "مدیر سیستم",
  GUEST_INACTIVE: "کاربر فاقد نقش",
};

export const HEIR_RELATION_LABELS: Record<HeirRelation, string> = {
  SPOUSE: "همسر",
  CHILD: "فرزند",
  FATHER: "پدر",
  MOTHER: "مادر",
  LEGAL_GUARDIAN: "قیم قانونی",
};

export const REJECTION_CATEGORY_LABELS: Record<RejectionCategory, string> = {
  INCOMPLETE_DOCS: "نقص مدارک",
  OUT_OF_SCOPE: "خارج از حوزه اختیارات",
  DUPLICATE: "تکراری",
  HEIR_NOT_VERIFIED: "عدم احراز وراثت",
  POLICY_REJECT: "عدم انطباق با مقررات",
  OTHER: "سایر",
};
