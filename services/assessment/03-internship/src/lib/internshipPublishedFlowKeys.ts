import { INTERNSHIP_FLOW_KEY } from './flowRuntime.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from './locationFlowKeys.js';
import { CLASSIFICATION_FLOW_KEY } from './classificationFlowKeys.js';
import { STAFF_ASSIGNMENT_FLOW_KEY } from './staffAssignmentFlowKeys.js';
import { GRADE_SUBMISSION_FLOW_KEY } from './classGradeFlowKeys.js';

/** فلوهای منتشرشدهٔ کارورزی — برای تنظیمات زمان اجرا / رصد / گزارش. */
export const INTERNSHIP_PUBLISHED_FLOW_KEYS = [
  INTERNSHIP_FLOW_KEY,
  LOCATION_REGISTRATION_FLOW_KEY,
  CLASSIFICATION_FLOW_KEY,
  STAFF_ASSIGNMENT_FLOW_KEY,
  GRADE_SUBMISSION_FLOW_KEY,
] as const;

export const INTERNSHIP_PUBLISHED_FLOW_LABELS: Record<string, string> = {
  [INTERNSHIP_FLOW_KEY]: 'فرآیند کسب مجوز زمان‌بندی',
  [LOCATION_REGISTRATION_FLOW_KEY]: 'ثبت محل کارورزی',
  [CLASSIFICATION_FLOW_KEY]: 'کلاس‌بندی',
  [STAFF_ASSIGNMENT_FLOW_KEY]: 'تخصیص نیروی اداری',
  [GRADE_SUBMISSION_FLOW_KEY]: 'ثبت نمره شایستگی',
};
