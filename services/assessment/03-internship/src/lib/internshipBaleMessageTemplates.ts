import { query } from '../db/index.js';

export const INTERNSHIP_BALE_MESSAGE_TEMPLATES_CONFIG_KEY = 'hq_internship_bale_message_templates';

export const INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS = {
  MANAGER_SUBMITTED: 'ثبت درخواست — اطلاع به مدیر هنرستان',
  REGION_TASK_ASSIGNED: 'ارجاع جدید — اطلاع به کارشناس منطقه',
  PROVINCE_TASK_ASSIGNED: 'ارجاع جدید — اطلاع به کارشناس استان',
  HQ_TASK_ASSIGNED: 'ارجاع جدید — اطلاع به کارشناس ستاد',
  PERMIT_ISSUED: 'صدور مجوز — اطلاع به مدیر هنرستان',
  NO_PERMIT_REQUIRED: 'عدم نیاز به مجوز — اطلاع به مدیر هنرستان',
  REJECTED: 'رد درخواست — اطلاع به مدیر هنرستان',
  RETURNED_FOR_EDIT: 'بازگشت به مدیر هنرستان برای اصلاح',
  RETURNED_TO_REGION: 'بازگشت به کارشناس منطقه',
  RETURNED_TO_PROVINCE: 'بازگشت به کارشناس استان',
  LOCATION_SUBMITTED_TO_MANAGER: 'ثبت محل کارورزی — اطلاع به مدیر',
  LOCATION_RETURNED_TO_STUDENT: 'بازگشت محل کارورزی — اطلاع به هنرجو',
  LOCATION_APPROVED: 'تایید محل کارورزی — اطلاع به هنرجو',
} as const;

export type InternshipBaleMessageTemplateKey = keyof typeof INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS;

export type InternshipBaleMessageTemplatesDocument = {
  templates: Record<InternshipBaleMessageTemplateKey, string>;
};

export const INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES = [
  'managerName',
  'schoolName',
  'caseTitle',
  'trackingCode',
  'courseLabel',
] as const;

export const DEFAULT_INTERNSHIP_BALE_MESSAGE_TEMPLATES: Record<InternshipBaleMessageTemplateKey, string> = {
  MANAGER_SUBMITTED: [
    'مدیر محترم،',
    '',
    'درخواست مجوز دوره کارآموزی «{{courseLabel}}» برای «{{schoolName}}» با موفقیت ثبت و به کارشناس منطقه ارجاع شد.',
    'عنوان پرونده: {{caseTitle}}',
    'شماره پیگیری: {{trackingCode}}',
  ].join('\n'),
  REGION_TASK_ASSIGNED:
    'کارشناس محترم منطقه، درخواست مجوز «{{courseLabel}}» مدرسه «{{schoolName}}» در کارتابل شما ثبت شد. پیگیری: {{trackingCode}}',
  PROVINCE_TASK_ASSIGNED:
    'کارشناس محترم استان، درخواست مجوز «{{courseLabel}}» مدرسه «{{schoolName}}» پس از تایید منطقه در کارتابل شماست. پیگیری: {{trackingCode}}',
  HQ_TASK_ASSIGNED:
    'کارشناس محترم ستاد، درخواست مجوز «{{courseLabel}}» مدرسه «{{schoolName}}» پس از تایید استان در کارتابل شماست. پیگیری: {{trackingCode}}',
  PERMIT_ISSUED:
    'مجوز دوره کارآموزی «{{courseLabel}}» برای «{{schoolName}}» صادر شد. کد رهگیری: {{trackingCode}}',
  NO_PERMIT_REQUIRED:
    'برای دوره «{{courseLabel}}» مدرسه «{{schoolName}}» نیاز به مجوز جداگانه نیست. پیگیری: {{trackingCode}}',
  REJECTED:
    'درخواست مجوز «{{courseLabel}}» مدرسه «{{schoolName}}» رد شد. پیگیری: {{trackingCode}}',
  RETURNED_FOR_EDIT:
    'درخواست مجوز «{{courseLabel}}» مدرسه «{{schoolName}}» برای اصلاح به شما بازگردانده شد. پیگیری: {{trackingCode}}',
  RETURNED_TO_REGION:
    'درخواست مجوز «{{courseLabel}}» مدرسه «{{schoolName}}» از استان به منطقه بازگردانده شد. پیگیری: {{trackingCode}}',
  RETURNED_TO_PROVINCE:
    'درخواست مجوز «{{courseLabel}}» مدرسه «{{schoolName}}» از ستاد به استان بازگردانده شد. پیگیری: {{trackingCode}}',
  LOCATION_SUBMITTED_TO_MANAGER:
    'مدیر محترم، درخواست ثبت محل کارورزی هنرجو «{{studentName}}» در «{{schoolName}}» برای بررسی در کارتابل شما ثبت شد. پیگیری: {{trackingCode}}',
  LOCATION_RETURNED_TO_STUDENT:
    'هنرجوی گرامی، درخواست محل کارورزی شما برای اصلاح بازگردانده شد. لطفاً فرم را ویرایش و مجدداً ارسال کنید. پیگیری: {{trackingCode}}',
  LOCATION_APPROVED:
    'هنرجوی گرامی، محل کارورزی شما در «{{orgName}}» تایید شد. کد پیگیری: {{trackingCode}}',
};

/** کلیدهای قدیمی HQ (قبل از ارسال واقعی فلو) */
const LEGACY_TEMPLATE_KEY_MAP: Record<string, InternshipBaleMessageTemplateKey> = {
  REGION_FORWARDED: 'PROVINCE_TASK_ASSIGNED',
  PROVINCE_FORWARDED: 'HQ_TASK_ASSIGNED',
};

export function mergeInternshipBaleMessageTemplatesFromDb(raw: unknown): InternshipBaleMessageTemplatesDocument {
  const src =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as { templates?: unknown }).templates
      : null;
  const templates = { ...DEFAULT_INTERNSHIP_BALE_MESSAGE_TEMPLATES };
  if (src && typeof src === 'object' && !Array.isArray(src)) {
    for (const [rawKey, v] of Object.entries(src as Record<string, unknown>)) {
      if (typeof v !== 'string') continue;
      const mapped = LEGACY_TEMPLATE_KEY_MAP[rawKey];
      const key = (mapped ?? rawKey) as InternshipBaleMessageTemplateKey;
      if (key in INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS) templates[key] = v;
    }
  }
  return { templates };
}

export function renderInternshipBaleTemplate(
  key: InternshipBaleMessageTemplateKey,
  templates: InternshipBaleMessageTemplatesDocument,
  ctx: Partial<Record<(typeof INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES)[number], string>>,
): string {
  let text = templates.templates[key] ?? DEFAULT_INTERNSHIP_BALE_MESSAGE_TEMPLATES[key] ?? '';
  for (const v of INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES) {
    const val = String(ctx[v] ?? '').trim();
    text = text.replace(new RegExp(`\\{\\{${v}\\}\\}`, 'g'), val);
  }
  return text;
}

export async function loadInternshipBaleTemplatesFromDb(): Promise<InternshipBaleMessageTemplatesDocument> {
  const r = await query<{ config_data: unknown }>(
    `SELECT config_data FROM internship.app_config
     WHERE config_key = $1 AND is_active = true LIMIT 1`,
    [INTERNSHIP_BALE_MESSAGE_TEMPLATES_CONFIG_KEY],
  );
  return mergeInternshipBaleMessageTemplatesFromDb(r.rows[0]?.config_data);
}
