export type RepeaterRowValue = Record<string, unknown>;

export type RowRepeaterSelectOption = { value: string; label: string };

/** پیکربندی kind `row-repeater` — تمام متن‌ها و گزینه‌ها از form-spec */
export type RowRepeaterConfig = {
  minRows?: number;
  sectionTitle?: string;
  addRowLabel?: string;
  emptyStateTitle?: string;
  emptyStateDescription?: string;
  requiredHint?: string;
  defaultRow?: RepeaterRowValue;
  stageFilterContextKey?: string;
  shiftOptions?: RowRepeaterSelectOption[];
  gradeOptions?: RowRepeaterSelectOption[];
  stageGradeSets?: Record<string, number[]>;
  branchOptions?: RowRepeaterSelectOption[];
  majorsByBranch?: Record<string, RowRepeaterSelectOption[]>;
  labels?: Record<string, string>;
  placeholders?: Record<string, string>;
  validation?: { branchMajorMinGrade?: number; branchMajorMaxGrade?: number };
  messages?: Record<string, string>;
  hints?: Record<string, string>;
  gradesListChrome?: Record<string, string>;
  /** برچسب‌های هدر لیست (مثلاً editModeBadge) — از form-spec */
  header?: Record<string, string>;
  rowChrome?: Record<string, string>;
  alerts?: Record<string, string>;
  studentsPerClassUi?: {
    warnAbove?: number;
    errorAbove?: number;
    labels?: Record<string, string>;
  };
  uniqueKeyFields?: string[];
  requiredFields?: string[];
};
