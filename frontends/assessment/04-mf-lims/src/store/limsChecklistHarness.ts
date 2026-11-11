import {
  DEMO_PERSONAS,
  DEMO_STAFF_EXTRAS,
  LEGAL_CATEGORIES,
  SEED_AUDIT_LOGS,
  SEED_COMMENTS,
  SEED_INQUIRIES,
  SEED_PEYKAR_LOGS,
} from "@/data/seed";
import { withFlowMirror } from "@/lib/limsFlowCatalog";
import {
  DEFAULT_SYSTEM_SETTINGS,
  useLimsStore,
  type ExpertAnswerInput,
} from "@/store/lims-store";

function clone<T>(value: T): T {
  return structuredClone(value);
}

/** Reset persisted demo state so each checklist scenario starts clean. */
export function resetLimsStoreForTests(): void {
  localStorage.clear();
  const defaultPersona = DEMO_PERSONAS[0];
  useLimsStore.setState({
    personas: clone(DEMO_PERSONAS),
    activePersonaId: defaultPersona.id,
    currentUser: clone(defaultPersona.user),
    inquiries: clone(SEED_INQUIRIES).map((inq) => withFlowMirror(inq)),
    comments: clone(SEED_COMMENTS),
    auditLogs: clone(SEED_AUDIT_LOGS),
    peykarLogs: clone(SEED_PEYKAR_LOGS),
    categories: clone(LEGAL_CATEGORIES),
    selectedInquiryId: SEED_INQUIRIES[0]?.id ?? null,
    ratedInquiryIds: {},
    commentTimestampsByUser: {},
    inquirySerial: 1300,
    systemSettings: { ...DEFAULT_SYSTEM_SETTINGS },
    staffDirectory: [
      ...DEMO_PERSONAS.map((p) => ({
        ...clone(p.user),
        is_active: p.user.is_active !== false,
      })),
      ...DEMO_STAFF_EXTRAS.map((s) => ({
        ...clone(s),
        is_active: s.is_active !== false,
      })),
    ],
  });
}

export function asPersona(personaId: string): void {
  useLimsStore.getState().setActivePersona(personaId);
}

export function inquiryById(id: string) {
  return useLimsStore.getState().inquiries.find((i) => i.id === id);
}

export function managerPendingIds(): string[] {
  return useLimsStore
    .getState()
    .inquiries.filter((i) => i.status === "PENDING" && !i.is_archived)
    .map((i) => i.id);
}

export const LONG_RESPONSE =
  "این پاسخ تخصصی کارشناسی برای عبور از حداقل پنجاه کاراکتر اعتبارسنجی ارسال به مدیرکل نوشته شده است و شامل تحلیل حقوقی نمونه است.";

export const LEGAL_REFS = "ماده نمونه قانون مدیریت خدمات کشوری و آیین‌نامه مربوطه";

export const LEGAL_ATTACHMENT = {
  id: "att-legal-default",
  file_name: "legal-ref.pdf",
  file_url: "/mock/legal-ref.pdf",
  mime_type: "application/pdf",
  size_kb: 80,
  uploaded_by: "expert",
  uploaded_at_jalali: "۱۴۰۴/۰۱/۰۱",
};

export function expertAnswerFor(inquiryId: string, overrides?: Partial<ExpertAnswerInput>): ExpertAnswerInput {
  const inquiry = inquiryById(inquiryId);
  if (!inquiry) throw new Error(`missing inquiry ${inquiryId}`);
  return {
    inquiryId,
    category_id: inquiry.category_id,
    title: inquiry.title,
    question_text: inquiry.question_text,
    response_text: LONG_RESPONSE,
    legal_references: LEGAL_REFS,
    attachments: [LEGAL_ATTACHMENT],
    ...overrides,
  };
}
