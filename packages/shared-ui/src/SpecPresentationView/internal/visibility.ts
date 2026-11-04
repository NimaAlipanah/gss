import { evaluateConditionGroup } from '../../DynamicFormRenderer/validation';
import type { ConditionGroup, ConditionObject } from '../presentationTypes';

export function isPresentationNodeVisible(
  showWhen: ConditionObject | ConditionGroup | undefined,
  values: Record<string, unknown>,
): boolean {
  if (showWhen == null) {
    return true;
  }
  return evaluateConditionGroup(showWhen, values);
}
