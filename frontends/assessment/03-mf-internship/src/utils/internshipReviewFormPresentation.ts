/** کلید مخفی در initialValues — با dependencies در form_specs فلو، فیلدهای هر اقدام نمایش داده می‌شوند. */
export const REVIEW_DECISION_FIELD = '__reviewDecision';

export type ReviewDecisionAction = 'approve' | 'reject' | 'return';

export const REVIEW_DECISION_VALUE: Record<ReviewDecisionAction, string> = {
  approve: 'APPROVE',
  reject: 'REJECT',
  return: 'RETURN',
};

export function initialValuesForReviewDecision(action: ReviewDecisionAction): Record<string, unknown> {
  return { [REVIEW_DECISION_FIELD]: REVIEW_DECISION_VALUE[action] };
}

/** استخراج comment برای API — بر اساس id فیلدهای spec فلو. */
export function commentFromReviewValues(values: Record<string, unknown>): string {
  return String(
    values.reviewNote ||
      values.provinceApprovalNote ||
      values.hqFinalNote ||
      values.rejectionReason ||
      values.returnReason ||
      values.comment ||
      '',
  ).trim();
}
