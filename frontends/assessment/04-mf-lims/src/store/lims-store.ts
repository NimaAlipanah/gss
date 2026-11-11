import { create } from "zustand";
import { persist } from "zustand/middleware";

import {
  DEMO_PERSONAS,
  DEMO_STAFF_EXTRAS,
  LEGAL_CATEGORIES,
  SEED_AUDIT_LOGS,
  SEED_COMMENTS,
  SEED_INQUIRIES,
  SEED_PEYKAR_LOGS,
} from "@/data/seed";
import { pickAutoAssignee } from "@/lib/auto-assign";
import { buildInquiryCode, dateToJalaliParts, formatJalaliNow } from "@/lib/jalali";
import { validateLegalRefsForPending } from "@/lib/legal-refs";
import { filterPeykarLogsForExpert } from "@/lib/peykar-scope";
import {
  LIMS_DECISIONS,
  LIMS_FLOW_NODES,
  LIMS_FORM_KEYS,
  LIMS_INQUIRY_FLOW_KEY,
  STATUS_TO_FLOW_NODE,
  isLimsDecisionAllowed,
  newFlowInstanceId,
  withFlowMirror,
} from "@/lib/limsFlowCatalog";
import { getHomePathForRole } from "@/lib/role-routing";
import {
  findDuplicateNationalIdCategory,
  findSimilarPublishedInquiries,
  type SimilarityMatch,
} from "@/lib/similarity";
import type {
  ApplicantType,
  Attachment,
  AuditLog,
  CommentType,
  DemoPersona,
  HeirFields,
  HeirRelation,
  Inquiry,
  LegalCategory,
  LegalCategorySlug,
  PeykarSyncLog,
  RejectionCategory,
  SessionUser,
  SystemRole,
  UserComment,
} from "@/types";

export interface BadgeCounters {
  assignedInbox: number;
  unassigned: number;
  /** سازگاری: DRAFT + RETURNED تخصیص‌یافته به کارشناس */
  draftsReturned: number;
  /** DRAFT تخصیص‌یافته به کارشناس جاری */
  expertInReview: number;
  /** RETURNED تخصیص‌یافته به کارشناس جاری */
  expertReturned: number;
  outbound: number;
  comments: number;
  peykarErrors: number;
  slaAlarms: number;
}

export interface SubmitInquiryInput {
  title: string;
  question_text: string;
  category_id: string;
  applicant_type: ApplicantType;
  attachments?: Attachment[];
  heir?: HeirFields;
  is_similar_override?: boolean;
  similar_inquiry_id?: string;
}

export interface SubmitCommentInput {
  inquiry_id: string;
  type: CommentType;
  text: string;
}

export interface ExpertAnswerInput {
  inquiryId: string;
  category_id: string;
  title: string;
  question_text: string;
  response_text: string;
  legal_references: string;
  attachments: Attachment[];
}

export interface SystemSettings {
  expert_sla_hours: number;
  manager_sla_hours: number;
  total_cycle_days: number;
  session_timeout_minutes: number;
  auto_escalation_enabled: boolean;
  calendar_mode: "continuous" | "business";
  shad_enabled: boolean;
  shad_webhook: string;
  bale_enabled: boolean;
  bale_webhook: string;
  /** سقف حجم پیوست (MB) — پیش‌فرض ۱۰؛ حداکثر ۲۰. */
  maxAttachmentSizeMB: number;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  expert_sla_hours: 72,
  manager_sla_hours: 48,
  total_cycle_days: 30,
  session_timeout_minutes: 30,
  auto_escalation_enabled: true,
  calendar_mode: "continuous",
  shad_enabled: true,
  shad_webhook: "https://shad.example.medu.ir/hooks/lims",
  bale_enabled: true,
  bale_webhook: "https://bale.example.medu.ir/hooks/lims",
  maxAttachmentSizeMB: 10,
};

interface LimsState {
  personas: DemoPersona[];
  activePersonaId: string;
  currentUser: SessionUser;
  inquiries: Inquiry[];
  comments: UserComment[];
  auditLogs: AuditLog[];
  peykarLogs: PeykarSyncLog[];
  categories: LegalCategory[];
  selectedInquiryId: string | null;
  ratedInquiryIds: Record<string, "up" | "down">;
  commentTimestampsByUser: Record<string, string[]>;
  inquirySerial: number;
  systemSettings: SystemSettings;
  staffDirectory: SessionUser[];
  setActivePersona: (personaId: string) => void;
  setApplicantType: (type: ApplicantType) => void;
  selectInquiry: (id: string | null) => void;
  claimInquiry: (inquiryId: string, expertId: string, expertName: string) => void;
  updateInquiry: (inquiryId: string, patch: Partial<Inquiry>) => void;
  appendAudit: (
    entry: Omit<AuditLog, "id" | "created_at_iso" | "created_at_jalali"> & {
      created_at_jalali?: string;
    },
  ) => void;
  getBadgeCounters: () => BadgeCounters;
  getHomePath: () => string;
  getActivePersona: () => DemoPersona;
  getPublishedInquiries: () => Inquiry[];
  getMyInquiries: () => Inquiry[];
  findSimilarityMatch: (title: string, description: string) => SimilarityMatch | null;
  findDuplicateRecentInquiry: (categoryId: string) => Inquiry | null;
  submitInquiry: (input: SubmitInquiryInput) => Inquiry;
  rateInquiry: (inquiryId: string, vote: "up" | "down") => { ok: boolean; message: string };
  incrementViewCount: (inquiryId: string) => void;
  getApprovedComments: (inquiryId: string) => UserComment[];
  getRecentCommentCount: (userId?: string) => number;
  submitComment: (input: SubmitCommentInput) => { ok: boolean; message: string; comment?: UserComment };
  saveExpertDraft: (input: ExpertAnswerInput) => { ok: boolean; message: string };
  submitExpertToManager: (input: ExpertAnswerInput) => { ok: boolean; message: string };
  /** Mode A: پیش‌نویس INTERNAL جدید برای FAQ پیش‌دستانه — وضعیت DRAFT، تخصیص به کارشناس جاری. */
  createInternalFaqDraft: (input?: {
    title?: string;
    question_text?: string;
    category_id?: string;
  }) => { ok: boolean; message: string; inquiry?: Inquiry };
  moderateComment: (
    commentId: string,
    action: "APPROVE" | "REJECT" | "ESCALATE",
    payload?: { expert_reply?: string; rejection_reason?: string },
  ) => { ok: boolean; message: string };
  retryPeykarSync: (logId: string) => { ok: boolean; message: string };
  cancelPeykarSync: (logId: string) => { ok: boolean; message: string };
  createCategory: (input: {
    title: string;
    description: string;
    parent_id?: string;
    slug: LegalCategorySlug;
  }) => { ok: boolean; message: string };
  updateCategory: (
    categoryId: string,
    patch: Partial<Pick<LegalCategory, "title" | "description" | "is_active" | "parent_id">>,
  ) => { ok: boolean; message: string };
  deactivateCategory: (categoryId: string) => { ok: boolean; message: string };
  /** حذف قطعی فقط پس از مهاجرت یا بدون استعلام مرتبط */
  deleteCategory: (
    categoryId: string,
    opts?: { reassignToCategoryId?: string },
  ) => { ok: boolean; message: string; blockedByInquiries?: boolean };
  transferCartable: (input: {
    fromExpertId: string;
    toExpertId: string;
    inquiryIds: string[] | "all";
    reason: string;
  }) => { ok: boolean; message: string; transferred: number };
  toggleStaffActive: (staffId: string) => { ok: boolean; message: string; is_active: boolean };
  updateMyInquiry: (
    inquiryId: string,
    patch: Partial<Pick<Inquiry, "title" | "question_text" | "category_id" | "category_title" | "category_slug" | "attachments">>,
  ) => { ok: boolean; message: string };
  /** تصمیم فلو APPROVE روی manager_gate → وضعیت APPROVED / نود publish */
  managerApprove: (inquiryId: string) => { ok: boolean; message: string };
  /** task.send publish → PUBLISHED */
  publishInquiry: (inquiryId: string) => { ok: boolean; message: string };
  /** سازگاری UI: APPROVE سپس PUBLISH مطابق گراف فلو */
  approveAndPublish: (inquiryId: string) => { ok: boolean; message: string };
  returnToExpert: (inquiryId: string, returnNote: string) => { ok: boolean; message: string };
  rejectInquiry: (
    inquiryId: string,
    rejection_category: RejectionCategory,
    rejection_reason: string,
  ) => { ok: boolean; message: string };
  /** Expert rejection of user inquiry (S1/S2/S4 → S7). */
  rejectByExpert: (
    inquiryId: string,
    rejection_category: RejectionCategory,
    rejection_reason: string,
  ) => { ok: boolean; message: string };
  reassignInquiry: (
    inquiryId: string,
    toExpertId: string,
    toExpertName: string,
    reason: string,
  ) => { ok: boolean; message: string };
  withdrawMyInquiry: (inquiryId: string) => { ok: boolean; message: string };
  expireStaleInquiries: () => number;
  /** یادآور گام مدیرکل برای PENDINGهای گذشته از SLA مدیرکل — حداکثر ۳ audit */
  remindManagerStep: () => number;
  updateSystemSettings: (patch: Partial<SystemSettings>) => { ok: boolean; message: string };
  assignStaffRole: (
    staffId: string,
    role: SystemRole,
  ) => { ok: boolean; message: string };
}

function computeBadges(
  inquiries: Inquiry[],
  comments: UserComment[],
  peykarLogs: PeykarSyncLog[],
  role: SystemRole,
  userId: string,
  expertProvince?: string,
): BadgeCounters {
  const assignedInbox =
    role === "ROLE_MANAGER"
      ? inquiries.filter((i) => i.status === "PENDING" && !i.is_archived).length
      : inquiries.filter(
          (i) =>
            i.assigned_expert_id === userId &&
            i.status === "USER_SUBMITTED" &&
            !i.is_archived,
        ).length;

  const unassigned = inquiries.filter((i) => {
    if (i.status !== "USER_SUBMITTED" || i.assigned_expert_id || i.is_archived) return false;
    // کارشناس: فقط صف حوزه استان خودش
    if (role === "ROLE_EXPERT" && expertProvince && i.province !== expertProvince) return false;
    return true;
  }).length;

  const expertInReview = inquiries.filter(
    (i) => i.assigned_expert_id === userId && i.status === "DRAFT" && !i.is_archived,
  ).length;

  const expertReturned = inquiries.filter(
    (i) => i.assigned_expert_id === userId && i.status === "RETURNED" && !i.is_archived,
  ).length;

  const draftsReturned = expertInReview + expertReturned;

  const outbound = inquiries.filter(
    (i) =>
      i.status === "PENDING" &&
      !i.is_archived &&
      (role === "ROLE_MANAGER" || i.assigned_expert_id === userId),
  ).length;

  const pendingComments = comments.filter((c) =>
    role === "ROLE_MANAGER" ? c.status === "PENDING_MANAGER" : c.status === "PENDING_EXPERT",
  ).length;

  const peykarErrors =
    role === "ROLE_EXPERT"
      ? filterPeykarLogsForExpert(peykarLogs, inquiries, userId, expertProvince).length
      : peykarLogs.filter(
          (p) =>
            (p.status === "FAILED" || p.status === "INCOMPLETE_INPUT") && !p.manually_handled,
        ).length;

  const slaAlarms = inquiries.filter(
    (i) =>
      !i.is_archived &&
      ["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED"].includes(i.status) &&
      (i.sla_elapsed_hours > 40 || i.total_days_elapsed > 25),
  ).length;

  return {
    assignedInbox,
    unassigned,
    draftsReturned,
    expertInReview,
    expertReturned,
    outbound,
    comments: pendingComments,
    peykarErrors,
    slaAlarms,
  };
}

/** کد رهگیری با سال شمسی پویا — هم‌تراز seed: ۱۴۰۴/۰۰۰۰۰۱ */
function nextTrackingCode(serial: number, now: Date = new Date()): string {
  const [jy] = dateToJalaliParts(now);
  return buildInquiryCode(jy, serial);
}

function applicantProfilePatch(type: ApplicantType, base: SessionUser): Partial<SessionUser> {
  if (type === "HEIR") {
    return {
      full_name: "مینا رضایی",
      avatar_initials: "مر",
      hrm: {
        ...base.hrm,
        full_name: "مینا رضایی",
        national_id: "0078901234",
        personnel_code: undefined,
        phone: "09123334400",
        org_unit: "وارث فرهنگی",
        employment_status: undefined,
      },
    };
  }
  if (type === "STUDENT") {
    return {
      full_name: "پارسا موسوی",
      avatar_initials: "پم",
      hrm: {
        ...base.hrm,
        full_name: "پارسا موسوی",
        national_id: "0089012345",
        personnel_code: undefined,
        phone: "09161112233",
        org_unit: "دانش‌آموز",
        employment_status: undefined,
        province: "خوزستان",
      },
      province: "خوزستان",
    };
  }
  if (type === "PUBLIC") {
    return {
      full_name: "نادر قاسمی",
      avatar_initials: "نق",
      hrm: {
        ...base.hrm,
        full_name: "نادر قاسمی",
        national_id: "0056789012",
        personnel_code: undefined,
        phone: "09125556688",
        org_unit: "عموم",
        employment_status: undefined,
      },
    };
  }
  return {
    full_name: "علی محمدی",
    avatar_initials: "ام",
    province: "تهران",
    hrm: {
      ...base.hrm,
      full_name: "علی محمدی",
      national_id: "0012345678",
      personnel_code: "1456789",
      phone: "09121234567",
      org_unit: "آموزش و پرورش منطقه ۵",
      employment_status: "رسمی قطعی",
      province: "تهران",
    },
  };
}

function isMine(inquiry: Inquiry, user: SessionUser): boolean {
  if (inquiry.applicant_hrm.national_id === user.hrm.national_id) return true;
  if (inquiry.applicant_name === user.full_name) return true;
  if (user.applicant_type === "HEIR" && inquiry.applicant_type === "HEIR") {
    return inquiry.applicant_hrm.national_id === user.hrm.national_id;
  }
  return false;
}

const defaultPersona = DEMO_PERSONAS[0];

export const useLimsStore = create<LimsState>()(
  persist(
    (set, get) => ({
      personas: DEMO_PERSONAS,
      activePersonaId: defaultPersona.id,
      currentUser: defaultPersona.user,
      inquiries: SEED_INQUIRIES.map((inq) => withFlowMirror(inq)),
      comments: SEED_COMMENTS,
      auditLogs: SEED_AUDIT_LOGS,
      peykarLogs: SEED_PEYKAR_LOGS,
      categories: LEGAL_CATEGORIES,
      selectedInquiryId: SEED_INQUIRIES[0]?.id ?? null,
      ratedInquiryIds: {},
      commentTimestampsByUser: {},
      inquirySerial: 1300,
      systemSettings: DEFAULT_SYSTEM_SETTINGS,
      staffDirectory: [
        ...DEMO_PERSONAS.map((p) => ({ ...p.user, is_active: p.user.is_active !== false })),
        ...DEMO_STAFF_EXTRAS.map((s) => ({ ...s, is_active: s.is_active !== false })),
      ],

      setActivePersona: (personaId) => {
        const persona = get().personas.find((p) => p.id === personaId);
        if (!persona) return;
        set({
          activePersonaId: persona.id,
          currentUser: { ...persona.user },
        });
      },

      setApplicantType: (type) => {
        const { currentUser } = get();
        if (currentUser.role !== "ROLE_USER") return;
        set({
          currentUser: {
            ...currentUser,
            applicant_type: type,
            ...applicantProfilePatch(type, currentUser),
          },
        });
      },

      selectInquiry: (id) => set({ selectedInquiryId: id }),

      claimInquiry: (inquiryId, expertId, expertName) => {
        const { currentUser, inquiries } = get();
        if (currentUser.role !== "ROLE_EXPERT") return;
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry || inquiry.status !== "USER_SUBMITTED") return;

        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? withFlowMirror(
                  {
                    ...inq,
                    assigned_expert_id: expertId,
                    assigned_expert_name: expertName,
                    status: "DRAFT",
                    updated_at_jalali: formatJalaliNow({ withTime: true }),
                  },
                  {
                    flow_current_node: LIMS_FLOW_NODES.expertWork,
                    flow_last_decision: LIMS_DECISIONS.CLAIM,
                  },
                )
              : inq,
          ),
        }));
        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: expertId,
          actor_name: expertName,
          actor_role: "ROLE_EXPERT",
          action: "FLOW_DECISION_CLAIM",
          details: `decision=${LIMS_DECISIONS.CLAIM} node=${LIMS_FLOW_NODES.expertWork} توسط ${expertName}`,
        });
      },

      updateInquiry: (inquiryId, patch) => {
        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? { ...inq, ...patch, updated_at_jalali: formatJalaliNow({ withTime: true }) }
              : inq,
          ),
        }));
      },

      appendAudit: (entry) => {
        const id = `aud-${Date.now()}`;
        set((state) => ({
          auditLogs: [
            {
              id,
              created_at_iso: new Date().toISOString(),
              created_at_jalali: entry.created_at_jalali ?? formatJalaliNow({ withTime: true }),
              ...entry,
            },
            ...state.auditLogs,
          ],
        }));
      },

      getBadgeCounters: () => {
        const { inquiries, comments, peykarLogs, currentUser } = get();
        return computeBadges(
          inquiries,
          comments,
          peykarLogs,
          currentUser.role,
          currentUser.id,
          currentUser.province,
        );
      },

      getHomePath: () => getHomePathForRole(get().currentUser.role),

      getActivePersona: () => {
        const { personas, activePersonaId } = get();
        return personas.find((p) => p.id === activePersonaId) ?? personas[0];
      },

      getPublishedInquiries: () =>
        get().inquiries.filter((i) => i.status === "PUBLISHED" && !i.is_archived),

      getMyInquiries: () => {
        const { inquiries, currentUser } = get();
        return inquiries
          .filter((i) => isMine(i, currentUser))
          .sort((a, b) => b.created_at_jalali.localeCompare(a.created_at_jalali));
      },

      findSimilarityMatch: (title, description) =>
        findSimilarPublishedInquiries(title, description, get().inquiries, 0.9),

      findDuplicateRecentInquiry: (categoryId) => {
        const { inquiries, currentUser } = get();
        return findDuplicateNationalIdCategory(
          currentUser.hrm.national_id,
          categoryId,
          inquiries,
          7,
        );
      },

      submitInquiry: (input) => {
        const { currentUser, categories, inquirySerial, staffDirectory, inquiries } = get();
        const category = categories.find((c) => c.id === input.category_id) ?? categories[0];
        const serial = inquirySerial + 1;
        const now = formatJalaliNow({ withTime: true });
        const tracking = nextTrackingCode(serial);
        if (!isLimsDecisionAllowed("submit", LIMS_DECISIONS.SUBMIT)) {
          throw new Error("decision SUBMIT not allowed by form spec");
        }
        const id = `inq-${serial}`;
        // PR-04/A1: تخصیص خودکار best-effort؛ وضعیت USER_SUBMITTED می‌ماند تا claim=پذیرش
        const auto = pickAutoAssignee(staffDirectory, inquiries, {
          province: currentUser.province,
          orgUnit: currentUser.org_unit ?? currentUser.hrm.org_unit,
        });
        const inquiry: Inquiry = withFlowMirror({
          id,
          tracking_code: tracking,
          title: input.title.trim(),
          question_text: input.question_text.trim(),
          status: "USER_SUBMITTED",
          is_archived: false,
          applicant_type: input.applicant_type,
          applicant_name: currentUser.full_name,
          applicant_hrm: { ...currentUser.hrm },
          heir: input.heir,
          category_id: category.id,
          category_slug: category.slug as LegalCategorySlug,
          category_title: category.title,
          province: currentUser.province,
          source: "PORTAL",
          priority: "NORMAL",
          peykar_sync_status: "NONE",
          answers: [],
          revision_count: 0,
          is_digitally_signed: false,
          sla_elapsed_hours: 0,
          total_days_elapsed: 0,
          is_similar_override: input.is_similar_override,
          similar_inquiry_id: input.similar_inquiry_id,
          attachments: input.attachments ?? [],
          tags: [],
          view_count: 0,
          useful_count: 0,
          not_useful_count: 0,
          created_at_jalali: now,
          updated_at_jalali: now,
          ...(auto
            ? {
                assigned_expert_id: auto.id,
                assigned_expert_name: auto.full_name,
              }
            : {}),
        }, {
          flow_key: LIMS_INQUIRY_FLOW_KEY,
          flow_instance_id: newFlowInstanceId(id),
          flow_current_node: LIMS_FLOW_NODES.expertWork,
          flow_last_decision: LIMS_DECISIONS.SUBMIT,
        });

        set((state) => ({
          inquiries: [inquiry, ...state.inquiries],
          inquirySerial: serial,
          selectedInquiryId: inquiry.id,
          categories: state.categories.map((cat) =>
            cat.id === category.id ? { ...cat, inquiry_count: cat.inquiry_count + 1 } : cat,
          ),
        }));

        get().appendAudit({
          inquiry_id: inquiry.id,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_USER",
          action: "FLOW_DECISION_SUBMIT",
          details: auto
            ? `form=${LIMS_FORM_KEYS.submit} decision=${LIMS_DECISIONS.SUBMIT} → node=${LIMS_FLOW_NODES.expertWork}; کد ${tracking}; auto-assign=${auto.full_name} (${auto.id}) status=USER_SUBMITTED`
            : `form=${LIMS_FORM_KEYS.submit} decision=${LIMS_DECISIONS.SUBMIT} → node=${LIMS_FLOW_NODES.expertWork}; کد ${tracking}; auto-assign=none (صف بدون مسئول)`,
        });

        return inquiry;
      },

      rateInquiry: (inquiryId, vote) => {
        const { ratedInquiryIds, currentUser } = get();
        const key = `${currentUser.id}:${inquiryId}`;
        if (ratedInquiryIds[key]) {
          return { ok: false, message: "شما قبلاً به این پاسخ امتیاز داده‌اید." };
        }

        set((state) => ({
          ratedInquiryIds: { ...state.ratedInquiryIds, [key]: vote },
          inquiries: state.inquiries.map((inq) => {
            if (inq.id !== inquiryId) return inq;
            return {
              ...inq,
              useful_count: vote === "up" ? inq.useful_count + 1 : inq.useful_count,
              not_useful_count: vote === "down" ? inq.not_useful_count + 1 : inq.not_useful_count,
            };
          }),
        }));

        return {
          ok: true,
          message: vote === "up" ? "از بازخورد مثبت شما سپاسگزاریم." : "بازخورد شما ثبت شد.",
        };
      },

      incrementViewCount: (inquiryId) => {
        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId ? { ...inq, view_count: inq.view_count + 1 } : inq,
          ),
        }));
      },

      getApprovedComments: (inquiryId) =>
        get().comments.filter((c) => c.inquiry_id === inquiryId && c.status === "APPROVED"),

      getRecentCommentCount: (userId) => {
        const id = userId ?? get().currentUser.id;
        const stamps = get().commentTimestampsByUser[id] ?? [];
        const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
        return stamps.filter((iso) => new Date(iso).getTime() >= dayAgo).length;
      },

      submitComment: (input) => {
        const text = input.text.trim();
        if (!text) return { ok: false, message: "متن نظر نمی‌تواند خالی باشد." };
        if (text.length > 1000) {
          return { ok: false, message: "حداکثر ۱۰۰۰ کاراکتر مجاز است." };
        }

        const recent = get().getRecentCommentCount();
        if (recent >= 3) {
          return {
            ok: false,
            message: "محدودیت ثبت نظر در ۲۴ ساعت (حداکثر ۳ نظر).",
          };
        }

        const { currentUser } = get();
        const nowIso = new Date().toISOString();
        const comment: UserComment = {
          id: `cmt-${Date.now()}`,
          inquiry_id: input.inquiry_id,
          author_display: "کاربر ناشناس",
          type: input.type,
          text,
          status: "PENDING_EXPERT",
          created_at_jalali: formatJalaliNow({ withTime: true }),
          is_anonymous: true,
        };

        set((state) => ({
          comments: [comment, ...state.comments],
          commentTimestampsByUser: {
            ...state.commentTimestampsByUser,
            [currentUser.id]: [...(state.commentTimestampsByUser[currentUser.id] ?? []), nowIso],
          },
        }));

        get().appendAudit({
          inquiry_id: input.inquiry_id,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_USER",
          action: "COMMENT_SUBMITTED",
          details: `ثبت نظر از نوع ${input.type}`,
        });

        return {
          ok: true,
          message: "نظر شما ثبت شد و پس از بررسی کارشناس نمایش داده می‌شود.",
          comment,
        };
      },

      saveExpertDraft: (input) => {
        const result = applyExpertAnswer(get, set, input, "DRAFT");
        return result;
      },

      /**
       * Smoke (دستی):
       * S1 USER_SUBMITTED → ارسال با پاسخ≥۵۰ و مرجع≥۱۰ → status=PENDING؛ در manager inbox و expert outbox دیده شود.
       * ارسال بدون مرجع قانونی → ok=false با پیام قرمز؛ PENDING نشود.
       */
      submitExpertToManager: (input) => {
        const result = applyExpertAnswer(get, set, input, "PENDING");
        return result;
      },

      createInternalFaqDraft: (input) => {
        const { currentUser, categories, inquirySerial } = get();
        if (currentUser.role !== "ROLE_EXPERT" && currentUser.role !== "ROLE_ADMIN") {
          return { ok: false, message: "فقط کارشناس مجاز به ایجاد FAQ پیش‌دستانه است." };
        }
        const category =
          categories.find((c) => c.id === input?.category_id && c.is_active) ??
          categories.find((c) => c.is_active) ??
          categories[0];
        if (!category) {
          return { ok: false, message: "دسته‌بندی فعالی برای FAQ یافت نشد." };
        }
        const serial = inquirySerial + 1;
        const now = formatJalaliNow({ withTime: true });
        const tracking = nextTrackingCode(serial);
        const id = `inq-${serial}`;
        const title =
          input?.title?.trim() ||
          "پیش‌نویس FAQ پیش‌دستانه — عنوان را تکمیل کنید";
        const question_text =
          input?.question_text?.trim() ||
          "شرح سوال FAQ پیش‌دستانه را اینجا تکمیل کنید. این پرونده داخلی است و متن سوال قابل ویرایش می‌ماند.";
        const inquiry: Inquiry = withFlowMirror(
          {
            id,
            tracking_code: tracking,
            title,
            question_text,
            status: "DRAFT",
            is_archived: false,
            applicant_type: "TEACHER",
            applicant_name: "ثبت داخلی کارشناس",
            applicant_hrm: { ...currentUser.hrm },
            category_id: category.id,
            category_slug: category.slug as LegalCategorySlug,
            category_title: category.title,
            province: currentUser.province,
            source: "INTERNAL",
            assigned_expert_id: currentUser.id,
            assigned_expert_name: currentUser.full_name,
            priority: "NORMAL",
            peykar_sync_status: "NONE",
            answers: [],
            revision_count: 0,
            is_digitally_signed: false,
            sla_elapsed_hours: 0,
            total_days_elapsed: 0,
            attachments: [],
            tags: ["faq", "internal"],
            view_count: 0,
            useful_count: 0,
            not_useful_count: 0,
            created_at_jalali: now,
            updated_at_jalali: now,
          },
          {
            flow_key: LIMS_INQUIRY_FLOW_KEY,
            flow_instance_id: newFlowInstanceId(id),
            flow_current_node: LIMS_FLOW_NODES.expertWork,
            flow_last_decision: LIMS_DECISIONS.SAVE_DRAFT,
          },
        );

        set((state) => ({
          inquiries: [inquiry, ...state.inquiries],
          inquirySerial: serial,
          selectedInquiryId: inquiry.id,
          categories: state.categories.map((cat) =>
            cat.id === category.id ? { ...cat, inquiry_count: cat.inquiry_count + 1 } : cat,
          ),
        }));

        get().appendAudit({
          inquiry_id: inquiry.id,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: currentUser.role,
          action: "INTERNAL_FAQ_DRAFT_CREATED",
          details: `Mode A FAQ INTERNAL DRAFT ${tracking} assigned=${currentUser.id}`,
        });

        return {
          ok: true,
          message: "پیش‌نویس FAQ داخلی ایجاد شد.",
          inquiry,
        };
      },

      moderateComment: (commentId, action, payload) => {
        const { currentUser, comments } = get();
        const target = comments.find((c) => c.id === commentId);
        if (!target) return { ok: false, message: "نظر یافت نشد." };

        if (target.status === "PENDING_EXPERT" && currentUser.role !== "ROLE_EXPERT") {
          return { ok: false, message: "فقط کارشناس مجاز به رسیدگی نظرات PENDING_EXPERT است." };
        }
        if (target.status === "PENDING_MANAGER" && currentUser.role !== "ROLE_MANAGER") {
          return { ok: false, message: "فقط مدیرکل مجاز به رسیدگی نظرات ارجاعی است." };
        }
        if (action === "ESCALATE" && currentUser.role !== "ROLE_EXPERT") {
          return { ok: false, message: "ارجاع به مدیرکل فقط توسط کارشناس مجاز است." };
        }
        if (target.status === "PENDING_MANAGER" && action === "ESCALATE") {
          return { ok: false, message: "نظر هم‌اکنون در کارتابل مدیرکل است." };
        }

        const nextStatus =
          action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : "PENDING_MANAGER";

        if (action === "REJECT" && (!payload?.rejection_reason || payload.rejection_reason.trim().length < 10)) {
          return { ok: false, message: "علت رد نظر حداقل ۱۰ کاراکتر الزامی است." };
        }

        set((state) => ({
          comments: state.comments.map((c) =>
            c.id === commentId
              ? {
                  ...c,
                  status: nextStatus,
                  expert_reply: payload?.expert_reply?.trim() || c.expert_reply,
                  rejection_reason: payload?.rejection_reason?.trim() || c.rejection_reason,
                }
              : c,
          ),
        }));

        get().appendAudit({
          inquiry_id: target.inquiry_id,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: currentUser.role,
          action: `COMMENT_${action}`,
          details: `تعیین تکلیف نظر کاربر: ${nextStatus}`,
        });

        return {
          ok: true,
          message:
            action === "APPROVE"
              ? "نظر تأیید و برای نمایش عمومی آماده شد."
              : action === "REJECT"
                ? "نظر رد شد."
                : "نظر به کارتابل مدیرکل ارجاع شد.",
        };
      },

      retryPeykarSync: (logId) => {
        const { currentUser, peykarLogs } = get();
        const log = peykarLogs.find((item) => item.id === logId);
        if (!log) return { ok: false, message: "رکورد همگام‌سازی یافت نشد." };

        const success = log.attempt_count >= 2;
        set((state) => ({
          peykarLogs: state.peykarLogs.map((item) =>
            item.id === logId
              ? {
                  ...item,
                  attempt_count: item.attempt_count + 1,
                  status: success ? "SYNCED" : "FAILED",
                  operation: "RETRY",
                  error_message: success ? undefined : item.error_message,
                  manually_handled: false,
                  created_at_jalali: formatJalaliNow({ withTime: true }),
                }
              : item,
          ),
          inquiries: state.inquiries.map((inq) =>
            inq.id === log.inquiry_id
              ? {
                  ...inq,
                  peykar_sync_status: success ? "SYNCED" : "FAILED",
                  updated_at_jalali: formatJalaliNow({ withTime: true }),
                }
              : inq,
          ),
        }));

        get().appendAudit({
          inquiry_id: log.inquiry_id,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_EXPERT",
          action: "PEYKAR_RETRY",
          details: success
            ? `تلاش مجدد موفق برای ${log.peykar_reference_id}`
            : `تلاش مجدد ناموفق برای ${log.peykar_reference_id}`,
        });

        return {
          ok: true,
          message: success
            ? "ارسال مجدد به پرگار با موفقیت شبیه‌سازی شد."
            : "تلاش مجدد انجام شد اما خطا همچنان برقرار است.",
        };
      },

      cancelPeykarSync: (logId) => {
        const { currentUser, peykarLogs } = get();
        const log = peykarLogs.find((item) => item.id === logId);
        if (!log) return { ok: false, message: "رکورد همگام‌سازی یافت نشد." };

        set((state) => ({
          peykarLogs: state.peykarLogs.map((item) =>
            item.id === logId
              ? {
                  ...item,
                  operation: "CANCEL",
                  manually_handled: true,
                  status: "FAILED",
                  created_at_jalali: formatJalaliNow({ withTime: true }),
                }
              : item,
          ),
        }));

        get().appendAudit({
          inquiry_id: log.inquiry_id,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_EXPERT",
          action: "PEYKAR_CANCEL",
          details: `انصراف از ارسال سیستمی برای ${log.peykar_reference_id}`,
        });

        return { ok: true, message: "ارسال سیستمی لغو و به‌عنوان رسیدگی دستی علامت‌گذاری شد." };
      },

      createCategory: (input) => {
        const title = input.title.trim();
        if (title.length < 3) return { ok: false, message: "عنوان دسته‌بندی حداقل ۳ کاراکتر باشد." };
        const id = `cat-${Date.now()}`;
        const category: LegalCategory = {
          id,
          slug: input.slug,
          title,
          description: input.description.trim() || title,
          parent_id: input.parent_id,
          is_active: true,
          inquiry_count: 0,
        };
        set((state) => ({ categories: [...state.categories, category] }));
        return { ok: true, message: "دسته‌بندی جدید ایجاد شد." };
      },

      updateCategory: (categoryId, patch) => {
        const exists = get().categories.some((c) => c.id === categoryId);
        if (!exists) return { ok: false, message: "دسته‌بندی یافت نشد." };
        set((state) => ({
          categories: state.categories.map((c) => (c.id === categoryId ? { ...c, ...patch } : c)),
        }));
        return { ok: true, message: "دسته‌بندی به‌روزرسانی شد." };
      },

      deactivateCategory: (categoryId) => {
        const category = get().categories.find((c) => c.id === categoryId);
        if (!category) return { ok: false, message: "دسته‌بندی یافت نشد." };
        const hasChildren = get().categories.some(
          (c) => c.parent_id === categoryId && c.is_active,
        );
        if (hasChildren) {
          return { ok: false, message: "ابتدا زیردسته‌های فعال را غیرفعال کنید." };
        }
        set((state) => ({
          categories: state.categories.map((c) =>
            c.id === categoryId ? { ...c, is_active: false } : c,
          ),
        }));
        get().appendAudit({
          actor_id: get().currentUser.id,
          actor_name: get().currentUser.full_name,
          actor_role: get().currentUser.role,
          action: "DEACTIVATE_CATEGORY",
          details: `غیرفعال‌سازی دسته‌بندی ${category.title} (${categoryId})`,
        });
        return { ok: true, message: "دسته‌بندی غیرفعال شد و از ثبت استعلام جدید مخفی گردید." };
      },

      deleteCategory: (categoryId, opts) => {
        const { categories, inquiries, currentUser } = get();
        const category = categories.find((c) => c.id === categoryId);
        if (!category) return { ok: false, message: "دسته‌بندی یافت نشد." };
        const linked = inquiries.filter((i) => i.category_id === categoryId);
        const hasChildren = categories.some((c) => c.parent_id === categoryId);
        if (hasChildren) {
          return { ok: false, message: "حذف گره والد دارای زیردسته مجاز نیست." };
        }

        if (linked.length > 0) {
          const targetId = opts?.reassignToCategoryId;
          if (!targetId) {
            return {
              ok: false,
              message: "برای حذف، ابتدا استعلام‌های مرتبط را به دسته دیگر منتقل کنید یا غیرفعال‌سازی را انتخاب نمایید.",
              blockedByInquiries: true,
            };
          }
          const target = categories.find((c) => c.id === targetId && c.is_active);
          if (!target || target.id === categoryId) {
            return { ok: false, message: "دسته مقصد معتبر نیست." };
          }
          set((state) => ({
            inquiries: state.inquiries.map((inq) =>
              inq.category_id === categoryId
                ? {
                    ...inq,
                    category_id: target.id,
                    category_title: target.title,
                    category_slug: target.slug,
                  }
                : inq,
            ),
            categories: state.categories
              .filter((c) => c.id !== categoryId)
              .map((c) =>
                c.id === target.id
                  ? { ...c, inquiry_count: c.inquiry_count + linked.length }
                  : c,
              ),
          }));
          get().appendAudit({
            actor_id: currentUser.id,
            actor_name: currentUser.full_name,
            actor_role: currentUser.role,
            action: "REASSIGN_AND_DELETE_CATEGORY",
            details: `مهاجرت ${linked.length} استعلام از ${category.title} به ${target.title} و حذف دسته مبدأ`,
          });
          return {
            ok: true,
            message: `استعلام‌ها به «${target.title}» منتقل و دسته مبدأ حذف شد.`,
          };
        }

        set((state) => ({
          categories: state.categories.filter((c) => c.id !== categoryId),
        }));
        get().appendAudit({
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: currentUser.role,
          action: "DELETE_CATEGORY",
          details: `حذف دسته‌بندی بدون استعلام مرتبط: ${category.title}`,
        });
        return { ok: true, message: "دسته‌بندی حذف شد." };
      },

      transferCartable: ({ fromExpertId, toExpertId, inquiryIds, reason }) => {
        const note = reason.trim();
        if (note.length < 10) {
          return { ok: false, message: "علت انتقال حداقل ۱۰ کاراکتر الزامی است.", transferred: 0 };
        }
        const { currentUser, staffDirectory, inquiries } = get();
        if (currentUser.role !== "ROLE_ADMIN") {
          return { ok: false, message: "فقط مدیر سیستم مجاز به انتقال کارتابل است.", transferred: 0 };
        }
        const from = staffDirectory.find((s) => s.id === fromExpertId && s.role === "ROLE_EXPERT");
        const to = staffDirectory.find((s) => s.id === toExpertId && s.role === "ROLE_EXPERT");
        if (!from || !to) {
          return { ok: false, message: "کارشناس مبدأ یا مقصد یافت نشد.", transferred: 0 };
        }
        if (fromExpertId === toExpertId) {
          return { ok: false, message: "مبدأ و مقصد نمی‌توانند یکسان باشند.", transferred: 0 };
        }

        const open = new Set(["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED"]);
        const candidates = inquiries.filter(
          (i) =>
            i.assigned_expert_id === fromExpertId &&
            !i.is_archived &&
            open.has(i.status) &&
            (inquiryIds === "all" || inquiryIds.includes(i.id)),
        );
        if (candidates.length === 0) {
          return { ok: false, message: "پرونده‌ای برای انتقال یافت نشد.", transferred: 0 };
        }

        const ids = new Set(candidates.map((c) => c.id));
        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            ids.has(inq.id)
              ? {
                  ...inq,
                  assigned_expert_id: to.id,
                  assigned_expert_name: to.full_name,
                  updated_at_jalali: formatJalaliNow({ withTime: true }),
                }
              : inq,
          ),
        }));

        candidates.forEach((inq) => {
          get().appendAudit({
            inquiry_id: inq.id,
            actor_id: currentUser.id,
            actor_name: currentUser.full_name,
            actor_role: "ROLE_ADMIN",
            action: "TRANSFER_CARTABLE",
            details: `انتقال کارتابل از ${from.full_name} به ${to.full_name}: ${note}`,
          });
        });

        return {
          ok: true,
          message: `${candidates.length} پرونده از کارتابل ${from.full_name} به ${to.full_name} منتقل شد.`,
          transferred: candidates.length,
        };
      },

      toggleStaffActive: (staffId) => {
        const { currentUser, staffDirectory } = get();
        if (currentUser.id === staffId) {
          return { ok: false, message: "تغییر وضعیت حساب خودتان مجاز نیست.", is_active: true };
        }
        const staff = staffDirectory.find((s) => s.id === staffId);
        if (!staff) return { ok: false, message: "کاربر یافت نشد.", is_active: false };
        if (currentUser.role === "ROLE_MANAGER") {
          // RFP سطح ملی: مدیرکل همه کارشناسان را می‌بیند/مدیریت می‌کند (بدون قفل استان)
          if (staff.role !== "ROLE_EXPERT") {
            return {
              ok: false,
              message: "مدیرکل فقط کارشناسان حقوقی را می‌تواند مدیریت کند.",
              is_active: Boolean(staff.is_active !== false),
            };
          }
        } else if (currentUser.role !== "ROLE_ADMIN") {
          return { ok: false, message: "دسترسی کافی نیست.", is_active: true };
        }
        const next = staff.is_active === false;
        set((state) => ({
          staffDirectory: state.staffDirectory.map((s) =>
            s.id === staffId ? { ...s, is_active: next } : s,
          ),
        }));
        get().appendAudit({
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: currentUser.role,
          action: next ? "ACTIVATE_STAFF" : "DEACTIVATE_STAFF",
          details: `${next ? "فعال‌سازی" : "غیرفعال‌سازی"} کاربر ${staff.full_name}`,
        });
        return {
          ok: true,
          message: next ? "کاربر فعال شد." : "کاربر غیرفعال شد.",
          is_active: next,
        };
      },

      updateMyInquiry: (inquiryId, patch) => {
        const { currentUser, inquiries } = get();
        if (currentUser.role !== "ROLE_USER") {
          return { ok: false, message: "فقط متقاضی مجاز به ویرایش استعلام شخصی است." };
        }
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };
        if (!isMine(inquiry, currentUser)) {
          return { ok: false, message: "دسترسی به این پرونده ندارید." };
        }
        // PR-04: auto-assign ≠ پذیرش؛ ویرایش تا قبل از claim (خروج از USER_SUBMITTED) مجاز است
        if (inquiry.status !== "USER_SUBMITTED") {
          return {
            ok: false,
            message: "ویرایش فقط تا پیش از برداشت پرونده توسط کارشناس (وضعیت ثبت‌شده) مجاز است.",
          };
        }
        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? {
                  ...inq,
                  ...patch,
                  updated_at_jalali: formatJalaliNow({ withTime: true }),
                }
              : inq,
          ),
        }));
        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_USER",
          action: "UPDATE_MY_INQUIRY",
          details: `ویرایش استعلام ${inquiry.tracking_code} در وضعیت USER_SUBMITTED`,
        });
        return { ok: true, message: "استعلام با موفقیت به‌روزرسانی شد." };
      },

      managerApprove: (inquiryId) => {
        const { currentUser, inquiries } = get();
        if (currentUser.role !== "ROLE_MANAGER") {
          return { ok: false, message: "فقط مدیرکل حقوقی مجاز به تأیید است." };
        }
        if (!isLimsDecisionAllowed("managerReview", LIMS_DECISIONS.APPROVE)) {
          return { ok: false, message: "decision APPROVE در form spec مجاز نیست." };
        }
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };
        if (inquiry.status !== "PENDING") {
          return { ok: false, message: "فقط پرونده‌های PENDING (نود manager_gate) قابل تأیید هستند." };
        }
        const now = formatJalaliNow({ withTime: true });
        const signature = `sig-${inquiryId}-${Date.now()}`;

        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? withFlowMirror(
                  {
                    ...inq,
                    status: "APPROVED",
                    is_digitally_signed: true,
                    digital_signature_hash: signature,
                    updated_at_jalali: now,
                  },
                  {
                    flow_current_node: LIMS_FLOW_NODES.publish,
                    flow_last_decision: LIMS_DECISIONS.APPROVE,
                  },
                )
              : inq,
          ),
        }));

        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_MANAGER",
          action: "FLOW_DECISION_APPROVE",
          details: `form=${LIMS_FORM_KEYS.managerReview} decision=${LIMS_DECISIONS.APPROVE} → node=${LIMS_FLOW_NODES.publish}`,
        });

        return { ok: true, message: "تأیید مدیرکل ثبت شد؛ در انتظار task.send انتشار." };
      },

      publishInquiry: (inquiryId) => {
        const { currentUser, inquiries, peykarLogs, systemSettings } = get();
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };
        if (inquiry.status !== "APPROVED") {
          return { ok: false, message: "انتشار فقط پس از APPROVE (نود publish) مجاز است." };
        }
        const now = formatJalaliNow({ withTime: true });
        const peykarReferenceId =
          inquiry.peykar_reference_id?.trim() || `PKR-OUT-${Date.now()}`;
        const hasActiveOutbound = peykarLogs.some(
          (log) =>
            log.inquiry_id === inquiryId &&
            log.operation === "OUTBOUND_RESPONSE" &&
            (log.status === "QUEUED" || (log.status as string) === "SENT"),
        );

        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? withFlowMirror(
                  {
                    ...inq,
                    status: "PUBLISHED",
                    published_at_jalali: now,
                    updated_at_jalali: now,
                    peykar_reference_id: peykarReferenceId,
                    peykar_sync_status: "QUEUED",
                  },
                  {
                    flow_current_node: LIMS_FLOW_NODES.endPublished,
                    flow_last_decision: LIMS_DECISIONS.PUBLISH,
                  },
                )
              : inq,
          ),
          peykarLogs: hasActiveOutbound
            ? state.peykarLogs
            : [
                {
                  id: `pkr-${Date.now()}`,
                  inquiry_id: inquiryId,
                  peykar_reference_id: peykarReferenceId,
                  operation: "OUTBOUND_RESPONSE" as const,
                  status: "QUEUED" as const,
                  attempt_count: 0,
                  created_at_jalali: now,
                  payload_json: JSON.stringify(
                    {
                      inquiryId,
                      tracking: inquiry.tracking_code,
                      signed: inquiry.is_digitally_signed,
                      signature: inquiry.digital_signature_hash,
                      flowNode: LIMS_FLOW_NODES.publish,
                      source: inquiry.source,
                    },
                    null,
                    2,
                  ),
                },
                ...state.peykarLogs,
              ],
        }));

        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: currentUser.role,
          action: "FLOW_TASK_SEND_PUBLISH",
          details: `task.send node=${LIMS_FLOW_NODES.publish} decision=${LIMS_DECISIONS.PUBLISH} → ${LIMS_FLOW_NODES.endPublished}`,
        });

        const channels: string[] = [];
        if (systemSettings.shad_enabled) channels.push("شاد");
        if (systemSettings.bale_enabled) channels.push("بله");
        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: currentUser.role,
          action: "FINAL_NOTICE",
          details:
            channels.length > 0
              ? `اعلان نهایی ثبت شد؛ کانال‌های روشن: ${channels.join("، ")}`
              : "اعلان نهایی ثبت شد و کانالی روشن نبود",
        });

        return {
          ok: true,
          message: "پاسخ از طریق task.send منتشر شد (PUBLISHED).",
        };
      },

      approveAndPublish: (inquiryId) => {
        const approved = get().managerApprove(inquiryId);
        if (!approved.ok) return approved;
        return get().publishInquiry(inquiryId);
      },

      returnToExpert: (inquiryId, returnNote) => {
        const note = returnNote.trim();
        if (note.length < 20) {
          return { ok: false, message: "ثبت دلیل بازگردانی با حداقل ۲۰ کاراکتر الزامی است." };
        }
        const { currentUser, inquiries } = get();
        if (currentUser.role !== "ROLE_MANAGER") {
          return { ok: false, message: "فقط مدیرکل حقوقی مجاز به بازگردانی پرونده است." };
        }
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };
        if (inquiry.status !== "PENDING") {
          return { ok: false, message: "فقط پرونده PENDING قابل بازگردانی است." };
        }

        if (!isLimsDecisionAllowed("managerReview", LIMS_DECISIONS.RETURN)) {
          return { ok: false, message: "decision RETURN در form spec مجاز نیست." };
        }
        const revision_count = inquiry.revision_count + 1;
        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? withFlowMirror(
                  {
                    ...inq,
                    status: "RETURNED",
                    return_note: note,
                    revision_count,
                    updated_at_jalali: formatJalaliNow({ withTime: true }),
                    sla_elapsed_hours: 0,
                  },
                  {
                    flow_current_node: LIMS_FLOW_NODES.expertWork,
                    flow_last_decision: LIMS_DECISIONS.RETURN,
                  },
                )
              : inq,
          ),
        }));

        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_MANAGER",
          action: "FLOW_DECISION_RETURN",
          details: `form=${LIMS_FORM_KEYS.managerReview} decision=${LIMS_DECISIONS.RETURN} → node=${LIMS_FLOW_NODES.expertWork}; revision=${revision_count}: ${note}`,
        });

        if (revision_count > 3) {
          get().appendAudit({
            inquiry_id: inquiryId,
            actor_id: "SYSTEM",
            actor_name: "موتور هشدار",
            actor_role: "SYSTEM",
            action: "REVISION_THRESHOLD_BREACH",
            details: "revision_count > 3 — هشدار بازتخصیص برای مدیر ارشد",
          });
        }

        return {
          ok: true,
          message:
            revision_count > 3
              ? "پرونده بازگردانده شد و به‌دلیل تکرار بازگشت بیش از ۳ بار علامت هشدار اجرایی گرفت."
              : "پرونده برای اصلاح به کارشناس بازگردانده شد.",
        };
      },

      rejectInquiry: (inquiryId, rejection_category, rejection_reason) => {
        const reason = rejection_reason.trim();
        if (reason.length < 20) {
          return { ok: false, message: "ثبت دلیل رد با حداقل ۲۰ کاراکتر الزامی است." };
        }
        if (!rejection_category) {
          return { ok: false, message: "انتخاب دسته علت رد الزامی است." };
        }
        const { currentUser, inquiries } = get();
        if (currentUser.role !== "ROLE_MANAGER") {
          return { ok: false, message: "فقط مدیرکل حقوقی مجاز به رد از کارتابل تأیید است." };
        }
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };
        if (inquiry.status !== "PENDING") {
          return { ok: false, message: "فقط پرونده PENDING قابل رد توسط مدیرکل است." };
        }

        if (!isLimsDecisionAllowed("managerReview", LIMS_DECISIONS.REJECT)) {
          return { ok: false, message: "decision REJECT در form spec مجاز نیست." };
        }
        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? withFlowMirror(
                  {
                    ...inq,
                    status: "REJECTED",
                    rejection_category,
                    rejection_reason: reason,
                    updated_at_jalali: formatJalaliNow({ withTime: true }),
                  },
                  {
                    flow_current_node: LIMS_FLOW_NODES.endRejected,
                    flow_last_decision: LIMS_DECISIONS.REJECT,
                  },
                )
              : inq,
          ),
        }));

        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_MANAGER",
          action: "REJECT_INQUIRY",
          details: `form=${LIMS_FORM_KEYS.managerReview} decision=${LIMS_DECISIONS.REJECT} → node=${LIMS_FLOW_NODES.endRejected}; (${rejection_category}): ${reason}`,
        });

        return {
          ok: true,
          message: "استعلام به‌صورت قطعی رد شد و مختومه گردید.",
        };
      },

      rejectByExpert: (inquiryId, rejection_category, rejection_reason) => {
        const reason = rejection_reason.trim();
        if (reason.length < 20) {
          return { ok: false, message: "ثبت دلیل رد با حداقل ۲۰ کاراکتر الزامی است." };
        }
        const { currentUser, inquiries } = get();
        if (currentUser.role !== "ROLE_EXPERT") {
          return { ok: false, message: "فقط کارشناس حقوقی مجاز به رد اولیه استعلام است." };
        }
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };
        if (!["USER_SUBMITTED", "DRAFT", "RETURNED"].includes(inquiry.status)) {
          return {
            ok: false,
            message: "رد کارشناس فقط برای پرونده‌های ثبت‌شده، پیش‌نویس یا بازگشتی مجاز است.",
          };
        }
        if (
          inquiry.assigned_expert_id &&
          inquiry.assigned_expert_id !== currentUser.id &&
          inquiry.status !== "USER_SUBMITTED"
        ) {
          return { ok: false, message: "این پرونده به کارشناس دیگری تخصیص یافته است." };
        }

        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? {
                  ...inq,
                  status: "REJECTED",
                  rejection_category,
                  rejection_reason: reason,
                  assigned_expert_id: currentUser.id,
                  assigned_expert_name: currentUser.full_name,
                  updated_at_jalali: formatJalaliNow({ withTime: true }),
                }
              : inq,
          ),
        }));

        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_EXPERT",
          action: "EXPERT_REJECT_INQUIRY",
          details: `رد اولیه کارشناس (${rejection_category}): ${reason}`,
        });

        return { ok: true, message: "استعلام توسط کارشناس رد و مختومه شد." };
      },

      reassignInquiry: (inquiryId, toExpertId, toExpertName, reason) => {
        const note = reason.trim();
        if (note.length < 10) {
          return { ok: false, message: "ثبت علت بازتخصیص حداقل ۱۰ کاراکتر الزامی است." };
        }
        const { currentUser, inquiries } = get();
        if (currentUser.role !== "ROLE_MANAGER") {
          return { ok: false, message: "فقط مدیرکل حقوقی مجاز به بازتخصیص است." };
        }
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };
        if (["PUBLISHED", "REJECTED", "EXPIRED", "APPROVED"].includes(inquiry.status)) {
          return { ok: false, message: "پرونده مختومه قابل بازتخصیص نیست." };
        }

        const fromId = inquiry.assigned_expert_id ?? "unassigned";
        const fromName = inquiry.assigned_expert_name ?? "بدون مسئول";

        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            inq.id === inquiryId
              ? {
                  ...inq,
                  assigned_expert_id: toExpertId,
                  assigned_expert_name: toExpertName,
                  status:
                    inq.status === "PENDING"
                      ? "RETURNED"
                      : inq.status === "USER_SUBMITTED"
                        ? "DRAFT"
                        : inq.status,
                  return_note:
                    inq.status === "PENDING" ? `بازتخصیص توسط مدیرکل: ${note}` : inq.return_note,
                  updated_at_jalali: formatJalaliNow({ withTime: true }),
                }
              : inq,
          ),
        }));

        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_MANAGER",
          action: "REASSIGN_INQUIRY",
          details: `بازتخصیص از ${fromName} (${fromId}) به ${toExpertName} (${toExpertId}): ${note}`,
        });

        return { ok: true, message: `پرونده به ${toExpertName} بازتخصیص شد.` };
      },

      withdrawMyInquiry: (inquiryId) => {
        const { currentUser, inquiries } = get();
        if (currentUser.role !== "ROLE_USER") {
          return { ok: false, message: "فقط متقاضی مجاز به انصراف از استعلام شخصی است." };
        }
        const inquiry = inquiries.find((i) => i.id === inquiryId);
        if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };
        if (!isMine(inquiry, currentUser)) {
          return { ok: false, message: "دسترسی به این پرونده ندارید." };
        }
        // PR-04: auto-assign ≠ پذیرش؛ انصراف تا قبل از claim مجاز است
        if (inquiry.status !== "USER_SUBMITTED") {
          return {
            ok: false,
            message: "انصراف فقط پیش از برداشت پرونده توسط کارشناس (وضعیت ثبت‌شده) مجاز است.",
          };
        }

        set((state) => ({
          inquiries: state.inquiries.filter((inq) => inq.id !== inquiryId),
        }));

        get().appendAudit({
          inquiry_id: inquiryId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_USER",
          action: "WITHDRAW_INQUIRY",
          details: `انصراف متقاضی از استعلام ${inquiry.tracking_code} پیش از بررسی کارشناس`,
        });

        return { ok: true, message: "استعلام پیش از بررسی کارشناس حذف شد." };
      },

      expireStaleInquiries: () => {
        const { inquiries, systemSettings } = get();
        const limit = systemSettings.total_cycle_days;
        const open = new Set(["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED", "APPROVED"]);
        const staleIds = new Set(
          inquiries
            .filter(
              (inq) =>
                open.has(inq.status) && !inq.is_archived && inq.total_days_elapsed >= limit,
            )
            .map((inq) => inq.id),
        );
        if (staleIds.size === 0) return 0;

        const now = formatJalaliNow({ withTime: true });
        set((state) => ({
          inquiries: state.inquiries.map((inq) =>
            staleIds.has(inq.id)
              ? withFlowMirror(
                  { ...inq, status: "EXPIRED" as const, updated_at_jalali: now },
                  {
                    flow_current_node: LIMS_FLOW_NODES.endExpired,
                    flow_last_decision: LIMS_DECISIONS.EXPIRE,
                  },
                )
              : inq,
          ),
        }));

        get().appendAudit({
          actor_id: "SYSTEM",
          actor_name: "موتور SLA / flow expire",
          actor_role: "SYSTEM",
          action: "FLOW_TASK_SEND_EXPIRE",
          details: `task.send node=${LIMS_FLOW_NODES.expire} → ${LIMS_FLOW_NODES.endExpired}; count=${staleIds.size}; cycleDays=${limit}`,
        });

        return staleIds.size;
      },

      remindManagerStep: () => {
        const { inquiries, auditLogs, systemSettings } = get();
        const limitHours = systemSettings.manager_sla_hours;
        const reminderActions = [
          "MANAGER_STEP_REMINDER_1",
          "MANAGER_STEP_REMINDER_2",
          "MANAGER_STEP_REMINDER_3",
        ] as const;
        let written = 0;

        for (const inquiry of inquiries) {
          if (inquiry.status !== "PENDING" || inquiry.is_archived) continue;
          if (inquiry.sla_elapsed_hours < limitHours) continue;

          const existing = new Set(
            auditLogs
              .filter(
                (log) =>
                  log.inquiry_id === inquiry.id &&
                  reminderActions.includes(
                    log.action as (typeof reminderActions)[number],
                  ),
              )
              .map((log) => log.action),
          );
          if (existing.size >= 3) continue;

          const nextAction = reminderActions.find((action) => !existing.has(action));
          if (!nextAction) continue;

          get().appendAudit({
            inquiry_id: inquiry.id,
            actor_id: "SYSTEM",
            actor_name: "موتور یادآور مدیرکل",
            actor_role: "SYSTEM",
            action: nextAction,
            details: `یادآور گام مدیرکل (${nextAction})؛ sla_elapsed_hours=${inquiry.sla_elapsed_hours} ≥ manager_sla_hours=${limitHours}`,
          });
          written += 1;
        }

        return written;
      },

      updateSystemSettings: (patch) => {
        const { currentUser } = get();
        const nextPatch = { ...patch };
        if (nextPatch.maxAttachmentSizeMB != null) {
          nextPatch.maxAttachmentSizeMB = Math.min(
            20,
            Math.max(1, Number(nextPatch.maxAttachmentSizeMB) || 10),
          );
        }
        set((state) => ({
          systemSettings: { ...state.systemSettings, ...nextPatch },
        }));
        get().appendAudit({
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_ADMIN",
          action: "UPDATE_SYSTEM_SETTINGS",
          details: `به‌روزرسانی تنظیمات سیستم: ${Object.keys(nextPatch).join(", ")}`,
        });
        return { ok: true, message: "تنظیمات سیستم ذخیره شد." };
      },

      assignStaffRole: (staffId, role) => {
        const { currentUser, staffDirectory, personas } = get();
        if (currentUser.id === staffId) {
          return { ok: false, message: "تغییر نقش حساب خودتان مجاز نیست." };
        }
        const staff = staffDirectory.find((s) => s.id === staffId);
        if (!staff) return { ok: false, message: "کاربر ستادی یافت نشد." };

        set((state) => ({
          staffDirectory: state.staffDirectory.map((s) =>
            s.id === staffId ? { ...s, role } : s,
          ),
          personas: state.personas.map((p) =>
            p.user.id === staffId
              ? {
                  ...p,
                  role: role === "GUEST_INACTIVE" ? "GUEST_INACTIVE" : role,
                  user: { ...p.user, role },
                  homePath:
                    role === "ROLE_EXPERT"
                      ? "/admin/expert/inbox"
                      : role === "ROLE_MANAGER"
                        ? "/admin/manager/inbox"
                        : role === "ROLE_ADMIN"
                          ? "/admin/system/dashboard"
                          : role === "ROLE_USER"
                            ? "/portal"
                            : "/inactive",
                }
              : p,
          ),
          currentUser:
            state.currentUser.id === staffId ? { ...state.currentUser, role } : state.currentUser,
        }));

        get().appendAudit({
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: "ROLE_ADMIN",
          action: "ASSIGN_ROLE",
          details: `تخصیص نقش ${role} به ${staff.full_name}`,
        });

        void personas;
        return { ok: true, message: `نقش ${role} برای ${staff.full_name} ثبت شد.` };
      },
    }),
    {
      name: "lims-phase1-store",
      partialize: (state) => ({
        activePersonaId: state.activePersonaId,
        currentUser: state.currentUser,
        inquiries: state.inquiries,
        comments: state.comments,
        categories: state.categories,
        peykarLogs: state.peykarLogs,
        selectedInquiryId: state.selectedInquiryId,
        ratedInquiryIds: state.ratedInquiryIds,
        commentTimestampsByUser: state.commentTimestampsByUser,
        inquirySerial: state.inquirySerial,
        systemSettings: state.systemSettings,
        staffDirectory: state.staffDirectory,
        auditLogs: state.auditLogs,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<LimsState>;
        return {
          ...current,
          ...p,
          systemSettings: {
            ...DEFAULT_SYSTEM_SETTINGS,
            ...((p.systemSettings as SystemSettings | undefined) ?? {}),
          },
        };
      },
    },
  ),
);

type StoreGet = () => LimsState;
type StoreSet = (
  partial: Partial<LimsState> | ((state: LimsState) => Partial<LimsState>),
) => void;

function applyExpertAnswer(
  get: StoreGet,
  set: StoreSet,
  input: ExpertAnswerInput,
  nextStatus: "DRAFT" | "PENDING",
): { ok: boolean; message: string } {
  const { currentUser, inquiries, categories } = get();
  if (currentUser.role !== "ROLE_EXPERT") {
    return { ok: false, message: "فقط کارشناس حقوقی مجاز به تدوین پاسخ است." };
  }

  const inquiry = inquiries.find((i) => i.id === input.inquiryId);
  if (!inquiry) return { ok: false, message: "پرونده یافت نشد." };

  if (
    inquiry.status === "PENDING" ||
    inquiry.status === "APPROVED" ||
    inquiry.status === "PUBLISHED" ||
    inquiry.status === "REJECTED" ||
    inquiry.status === "EXPIRED"
  ) {
    return { ok: false, message: "این پرونده برای کارشناس قفل شده است." };
  }

  if (
    inquiry.assigned_expert_id &&
    inquiry.assigned_expert_id !== currentUser.id &&
    inquiry.status !== "USER_SUBMITTED"
  ) {
    return { ok: false, message: "این پرونده به کارشناس دیگری تخصیص یافته است." };
  }

  // PRD: PENDING فقط از DRAFT/RETURNED؛ از S1 هم claim+submit اتمیک مجاز است
  if (
    nextStatus === "PENDING" &&
    !["DRAFT", "RETURNED", "USER_SUBMITTED"].includes(inquiry.status)
  ) {
    return {
      ok: false,
      message: "ارسال به مدیرکل از این وضعیت پرونده مجاز نیست.",
    };
  }

  const response = input.response_text.trim();
  const references = input.legal_references.trim();
  if (nextStatus === "PENDING") {
    if (response.length < 50) {
      return { ok: false, message: "پاسخ تخصصی نمی‌تواند کمتر از ۵۰ کاراکتر باشد." };
    }
    const refsError = validateLegalRefsForPending(references);
    if (refsError) {
      return { ok: false, message: refsError };
    }
    if (!input.attachments || input.attachments.length < 1) {
      return {
        ok: false,
        message: "ارسال به مدیرکل (PENDING) بدون حداقل یک پیوست قانونی مجاز نیست.",
      };
    }
  }

  const category = categories.find((c) => c.id === input.category_id) ?? categories[0];
  const now = formatJalaliNow({ withTime: true });
  const lockedQuestion = inquiry.source !== "INTERNAL";
  const needsAtomicClaim =
    nextStatus === "PENDING" && inquiry.status === "USER_SUBMITTED";

  let answers = inquiry.answers;
  if (response.length > 0) {
    const latest = inquiry.answers[inquiry.answers.length - 1];
    const shouldVersion =
      nextStatus === "PENDING" ||
      inquiry.status === "RETURNED" ||
      !latest ||
      latest.response_text !== response ||
      latest.legal_references !== references;

    if (shouldVersion) {
      const version = (latest?.version ?? 0) + 1;
      answers = [
        ...inquiry.answers,
        {
          version,
          response_text: response,
          legal_references: references,
          created_at_jalali: now,
          created_by_id: currentUser.id,
          created_by_name: currentUser.full_name,
        },
      ];
    }
  }

  const decision =
    nextStatus === "PENDING" ? LIMS_DECISIONS.SUBMIT_TO_MANAGER : LIMS_DECISIONS.SAVE_DRAFT;
  if (!isLimsDecisionAllowed("expertAnswer", decision)) {
    return { ok: false, message: `decision ${decision} در form spec مجاز نیست.` };
  }

  set((state) => ({
    inquiries: state.inquiries.map((inq) =>
      inq.id === input.inquiryId
        ? withFlowMirror(
            {
              ...inq,
              status: nextStatus,
              category_id: category.id,
              category_slug: category.slug,
              category_title: category.title,
              title: lockedQuestion ? inq.title : input.title.trim() || inq.title,
              question_text: lockedQuestion
                ? inq.question_text
                : input.question_text.trim() || inq.question_text,
              attachments: input.attachments,
              answers,
              assigned_expert_id: currentUser.id,
              assigned_expert_name: currentUser.full_name,
              return_note: nextStatus === "PENDING" ? undefined : inq.return_note,
              updated_at_jalali: now,
              sla_elapsed_hours: nextStatus === "PENDING" ? 0 : inq.sla_elapsed_hours,
            },
            {
              flow_current_node:
                nextStatus === "PENDING" ? LIMS_FLOW_NODES.managerGate : LIMS_FLOW_NODES.expertWork,
              flow_last_decision: decision,
            },
          )
        : inq,
    ),
  }));

  if (needsAtomicClaim) {
    get().appendAudit({
      inquiry_id: input.inquiryId,
      actor_id: currentUser.id,
      actor_name: currentUser.full_name,
      actor_role: "ROLE_EXPERT",
      action: "FLOW_DECISION_CLAIM",
      details: `decision=${LIMS_DECISIONS.CLAIM} node=${LIMS_FLOW_NODES.expertWork} (atomic با ارسال به مدیرکل) توسط ${currentUser.full_name}`,
    });
  }

  get().appendAudit({
    inquiry_id: input.inquiryId,
    actor_id: currentUser.id,
    actor_name: currentUser.full_name,
    actor_role: "ROLE_EXPERT",
    action: nextStatus === "PENDING" ? "FLOW_DECISION_SUBMIT_TO_MANAGER" : "FLOW_DECISION_SAVE_DRAFT",
    details: `form=${LIMS_FORM_KEYS.expertAnswer} decision=${decision} → node=${
      nextStatus === "PENDING" ? LIMS_FLOW_NODES.managerGate : LIMS_FLOW_NODES.expertWork
    }`,
  });

  return {
    ok: true,
    message:
      nextStatus === "PENDING"
        ? "به کارتابل مدیرکل ارسال شد"
        : "پیش‌نویس با موفقیت ذخیره شد.",
  };
}

export type { HeirRelation };
