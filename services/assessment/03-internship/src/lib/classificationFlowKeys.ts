export const CLASSIFICATION_FLOW_KEY = 'internship.classification.v1';
export const CLASSIFICATION_SUBJECT_TYPE = 'internship_operational_class';

export function classificationSubjectId(operationalClassId: string): string {
  return `oc:${String(operationalClassId || '').trim()}`;
}

export function parseClassificationSubjectId(subjectId: string): string | null {
  const raw = String(subjectId || '').trim();
  if (!raw.startsWith('oc:')) return null;
  const id = raw.slice(3);
  return id || null;
}
