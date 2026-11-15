import { z } from "zod";
import {
  APPLICANT_TYPES,
  CATEGORY_CODES,
  COMMENT_TYPES,
  LIMITS,
  REJECT_REASONS,
  RETURN_REASONS,
} from "./domain";
import { normalizePersian, stripHtml, toEnDigits } from "./persian";
import { findBlockedContent, findPii, isValidNationalCode } from "./text";

/**
 * قواعد فرم F01 طبق متن ص۸۹–۹۰، نه ماکاپ ص۹۱.
 * موضوع ۱۰ تا ۲۰۰ (نه ۱۵۰)، شرح ۵۰ تا ۱۵٬۰۰۰ (نه ۱۰۰۰)،
 * حداکثر ۱۰ فایل (نه ۵)، مراجع ۱۰ تا ۲۰۰ (نه ۲۵۰).
 * نوع متقاضی، تلفن، استان و کد ملی در جدول فیلد نیستند ولی در رفتار دکمه ثبت (ص۹۰) الزامی شده‌اند.
 */

const MSG_SUBJECT = "موضوع استعلام نمی‌تواند خالی باشد (حداقل ۱۰ کاراکتر)";
const MSG_DESCRIPTION = "شرح استعلام نمی‌تواند خالی باشد (حداقل ۵۰ کاراکتر)";
const MSG_ANSWER = "پاسخ استعلام نمی‌تواند خالی باشد (حداقل ۵۰ کاراکتر)";
const MSG_REQUIRED = "لطفاً تمام فیلدهای الزامی را تکمیل کنید";

function cleaned(value: string): string {
  return normalizePersian(stripHtml(value));
}

const subjectField = z.string().transform(cleaned).superRefine((value, ctx) => {
  if (value.length < LIMITS.subjectMin) ctx.addIssue({ code: z.ZodIssueCode.custom, message: MSG_SUBJECT });
  else if (value.length > LIMITS.subjectMax) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "موضوع استعلام نباید بیش از ۲۰۰ کاراکتر باشد" });
  }
});

const descriptionField = z.string().transform(cleaned).superRefine((value, ctx) => {
  if (value.length < LIMITS.bodyMin) ctx.addIssue({ code: z.ZodIssueCode.custom, message: MSG_DESCRIPTION });
  else if (value.length > LIMITS.bodyMax) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "شرح استعلام نباید بیش از ۱۵۰۰۰ کاراکتر باشد" });
  }
});

const answerField = z.string().transform(cleaned).superRefine((value, ctx) => {
  if (value.length < LIMITS.bodyMin) ctx.addIssue({ code: z.ZodIssueCode.custom, message: MSG_ANSWER });
  else if (value.length > LIMITS.bodyMax) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "پاسخ استعلام نباید بیش از ۱۵۰۰۰ کاراکتر باشد" });
  }
});

const phoneField = z
  .string()
  .transform((v) => toEnDigits(v).replace(/\s/g, ""))
  .refine((v) => /^09\d{9}$/.test(v), "شماره تماس باید با ۰۹ شروع شود و ۱۱ رقم باشد");

const nationalCodeField = z
  .string()
  .transform((v) => toEnDigits(v).replace(/\s/g, ""))
  .refine(isValidNationalCode, "کد ملی معتبر نیست");

const provinceField = z.string().transform(cleaned).refine((v) => v.length >= 2, "انتخاب استان الزامی است");

const referencesField = z
  .array(
    z.string().transform(cleaned).superRefine((value, ctx) => {
      if (value.length < LIMITS.referenceMin || value.length > LIMITS.referenceMax) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "هر مرجع باید بین ۱۰ تا ۲۰۰ کاراکتر باشد",
        });
      }
    }),
  )
  .max(20)
  .optional()
  .default([]);

const applicantShape = {
  categoryCode: z.enum(CATEGORY_CODES, { message: "انتخاب دسته‌بندی موضوعی الزامی است" }),
  categoryId: z.string().optional(),
  subject: subjectField,
  description: descriptionField,
  applicantType: z.enum(APPLICANT_TYPES, { message: "انتخاب نوع متقاضی الزامی است" }),
  province: provinceField,
  phone: phoneField,
  nationalCode: nationalCodeField,
  personnelCode: z
    .string()
    .transform((v) => toEnDigits(v).trim())
    .optional()
    .default(""),
  contactEmail: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "نشانی ایمیل معتبر نیست")
    .optional()
    .default(""),
  acknowledgeDifferent: z.boolean().optional().default(false),
  differentReason: z.string().optional().default(""),
  confirmDuplicate: z.boolean().optional().default(false),
  captchaId: z.string().min(1, MSG_REQUIRED),
  captchaAnswer: z.string().min(1, "کد امنیتی را وارد کنید"),
};

export const applicantInquirySchema = z.object({
  ...applicantShape,
  phone: z
    .string()
    .optional()
    .default("")
    .transform((value) => toEnDigits(value).replace(/\s/g, ""))
    .refine((value) => value === "" || /^09\d{9}$/.test(value), "شماره تماس باید با ۰۹ شروع شود و ۱۱ رقم باشد"),
  nationalCode: z
    .string()
    .optional()
    .default("")
    .transform((value) => toEnDigits(value).replace(/\s/g, ""))
    .refine((value) => value === "" || isValidNationalCode(value), "کد ملی معتبر نیست"),
  personnelCode: z.string().optional().default(""),
});

export const f01Schema = z.object({
  categoryCode: applicantShape.categoryCode,
  subject: subjectField,
  description: descriptionField,
  applicantType: applicantShape.applicantType,
  province: provinceField,
  phone: phoneField,
  nationalCode: nationalCodeField,
  personnelCode: applicantShape.personnelCode,
  contactEmail: applicantShape.contactEmail,
  answer: answerField,
  references: referencesField,
  tags: z.array(z.string().transform(cleaned).refine((v) => v.length >= 2 && v.length <= 40)).max(10).optional().default([]),
  confirmDuplicate: z.boolean().optional().default(false),
});

export const responseDraftSchema = z.object({
  text: z.string().transform(cleaned).refine((v) => v.length <= LIMITS.bodyMax, "پاسخ استعلام نباید بیش از ۱۵۰۰۰ کاراکتر باشد"),
  references: referencesField,
  tags: z.array(z.string().transform(cleaned)).max(10).optional().default([]),
  publishProposed: z.boolean().optional(),
  publicTitle: z.string().optional(),
  publicQuestion: z.string().optional(),
});

export const decisionSchema = z.discriminatedUnion("decision", [
  z.object({
    decision: z.literal("APPROVE"),
    confirmSign: z.literal(true, { errorMap: () => ({ message: "تأیید امضای دیجیتال الزامی است" }) }),
    publishToFaq: z.boolean(),
    responseVersionId: z.string().min(1, "شناسه نسخه پاسخ الزامی است"),
  }),
  z.object({
    decision: z.literal("RETURN"),
    reasonCode: z.enum(["NEEDS_REVISION", "NEEDS_RECHECK", "OTHER"] as const, {
      message: "علت بازگشت را از فهرست مجاز انتخاب کنید",
    }),
    note: z.string().transform(cleaned).refine((v) => v.length >= 10, "درج توضیح اصلاح هنگام بازگشت الزامی است"),
  }),
  z.object({
    decision: z.literal("REJECT"),
    reasonCode: z.enum(["OUT_OF_SCOPE", "INSUFFICIENT_DOCS", "DUPLICATE", "OTHER"] as const, {
      message: "علت رد را از فهرست مجاز انتخاب کنید",
    }),
    note: z.string().transform(cleaned).refine((v) => v.length >= 10, "توضیح علت رد الزامی است"),
  }),
]);

export const initialRejectSchema = z.object({
  reasonCode: z.enum(["OUT_OF_SCOPE", "INSUFFICIENT_DOCS", "DUPLICATE", "OTHER"] as const, {
    message: "علت رد را از فهرست مجاز انتخاب کنید",
  }),
  note: z.string().transform(cleaned).optional().default(""),
});

export const referSchema = z.object({
  toExpertId: z.string().min(1, "کارشناس مقصد را انتخاب کنید"),
  note: z.string().transform(cleaned).refine((v) => v.length >= 10 && v.length <= 1000, "علت ارجاع الزامی است"),
});

export const reassignSchema = referSchema;
export const releaseSchema = z.object({
  reason: z.string().transform(cleaned).refine((v) => v.length >= 10, "علت بازگرداندن به صف الزامی است"),
});

export const unpublishSchema = z.object({
  reasonCode: z.enum(["LAW_CHANGED", "ERROR_REPORTED", "SUPERSEDED", "OTHER"]),
  note: z.string().transform(cleaned).refine((v) => v.length >= 10, "توضیح خروج از انتشار الزامی است"),
});

export const republishSchema = z.object({
  note: z.string().transform(cleaned).refine((v) => v.length >= 10, "توضیح بازانتشار الزامی است"),
});

export const submitSchema = z.object({
  publishProposed: z.boolean().optional().default(false),
  publicTitle: z.string().optional().default(""),
  publicQuestion: z.string().optional().default(""),
});

export const commentSchema = z.object({
  type: z.enum(COMMENT_TYPES, { message: "نوع نظر را انتخاب کنید" }),
  text: z
    .string()
    .transform(cleaned)
    .superRefine((value, ctx) => {
      if (value.length < 1) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "متن نظر نمی‌تواند خالی باشد" });
      if (value.length > LIMITS.commentMax) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "حداکثر ۱۰۰۰ کاراکتر مجاز است" });
      }
    }),
  captchaId: z.string().min(1, "کد امنیتی را وارد کنید"),
  captchaAnswer: z.string().min(1, "کد امنیتی را وارد کنید"),
});

export const categorySchema = z.object({
  name: z.string().transform(cleaned).refine((v) => v.length >= 2 && v.length <= 80, "نام دسته‌بندی باید بین ۲ تا ۸۰ کاراکتر باشد"),
  parentId: z.string().nullable().optional(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
});

export const commentDecisionSchema = z.object({
  action: z.enum(["EXPERT_APPROVE", "EXPERT_REJECT", "REFER", "MANAGER_APPROVE", "MANAGER_REJECT", "SUGGEST_UNPUBLISH"]),
  note: z.string().optional().default(""),
  expertReply: z
    .string()
    .optional()
    .default("")
    .transform(cleaned)
    .superRefine((value, ctx) => {
      if (value.length > 2000) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "پاسخ کارشناس حداکثر ۲۰۰۰ نویسه است" });
      const blocked = value ? findBlockedContent(value) : null;
      if (blocked) ctx.addIssue({ code: z.ZodIssueCode.custom, message: blocked });
    }),
});

export function assertPublicText(input: { publishProposed?: boolean; publicTitle?: string; publicQuestion?: string }, applicantName?: string): string | null {
  if (!input.publishProposed) return null;
  const title = cleaned(input.publicTitle ?? "");
  const question = cleaned(input.publicQuestion ?? "");
  if (title.length < 10 || title.length > 200) return "عنوان عمومی باید بین ۱۰ تا ۲۰۰ نویسه باشد";
  if (question.length < 50 || question.length > 5000) return "متن عمومی سؤال باید بین ۵۰ تا ۵۰۰۰ نویسه باشد";
  return findPii(`${title} ${question}`, applicantName);
}

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const REQUIRED_FORM_MESSAGE = MSG_REQUIRED;

export function reasonLabel(kind: "reject" | "return", code: string): string {
  if (kind === "reject") return REJECT_REASONS[code as keyof typeof REJECT_REASONS] ?? code;
  return RETURN_REASONS[code as keyof typeof RETURN_REASONS] ?? code;
}
