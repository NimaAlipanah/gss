import type { IconName } from "./icon";

/** حساب‌های آزمایشی — ورود فقط با username؛ نقش از سرور/UPRO می‌آید. */
export const DEMO_ACCOUNTS = [
  { username: "cultural", name: "فاطمه نوری", role: "CULTURAL", hint: "ثبت و پیگیری استعلام" },
  { username: "student", name: "علی رضایی", role: "STUDENT", hint: "roles.student" },
  { username: "citizen", name: "مریم حسینی", role: "CULTURAL", hint: "فرهنگی / عموم" },
  { username: "expert", name: "سارا احمدی", role: "LEGAL_EXPERT", hint: "کارتابل ستاد، دامنه ملی" },
  { username: "expert2", name: "حسین کریمی", role: "LEGAL_EXPERT", hint: "دامنه استانی" },
  { username: "director", name: "رضا محمدی", role: "DIRECTOR_GENERAL", hint: "تأیید، بازگشت یا رد" },
  { username: "admin", name: "نگار سلیمانی", role: "ADMIN", hint: "تنظیمات، بدون متن پرونده" },
  { username: "auditor", name: "واحد بازرسی", role: "AUDITOR", hint: "مشاهده ممیزی" },
] as const;

export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

export const DEMO_ACCOUNT_ICONS: Record<DemoAccount["role"], IconName> = {
  CULTURAL: "book",
  STUDENT: "student",
  LEGAL_EXPERT: "inbox",
  DIRECTOR_GENERAL: "check",
  ADMIN: "settings",
  AUDITOR: "shield",
};

export function demoRoleLabel(account: DemoAccount, roleFa: Record<string, string>): string {
  if (account.username === "expert2") return "کارشناس استان اصفهان";
  return roleFa[account.role] ?? account.role;
}
