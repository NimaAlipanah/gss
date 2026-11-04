import type { RepeaterRowValue, RowRepeaterConfig } from './types';

function asRows(value: unknown): RepeaterRowValue[] {
  if (!Array.isArray(value)) return [];
  return value.filter((r) => r != null && typeof r === 'object') as RepeaterRowValue[];
}

function isFilled(v: unknown): boolean {
  return v != null && String(v).trim() !== '';
}

export function validateRowRepeater(
  rows: unknown,
  config: RowRepeaterConfig | undefined,
): string | null {
  const rowValues = asRows(rows);
  const ui = config ?? {};
  const messages = ui.messages ?? {};

  const minRows = Number.isFinite(ui.minRows) ? Number(ui.minRows) : 0;
  if (minRows > 0 && rowValues.length < minRows) {
    return messages.minRows ?? null;
  }

  const requiredFields = Array.isArray(ui.requiredFields) ? ui.requiredFields : [];
  if (requiredFields.length > 0) {
    const missing = rowValues.some((r) => requiredFields.some((f) => !isFilled(r[f])));
    if (missing) return messages.requiredFields ?? null;
  }

  const valCfg = ui.validation ?? {};
  const branchMin = valCfg.branchMajorMinGrade;
  const branchMax = valCfg.branchMajorMaxGrade;
  if (Number.isFinite(branchMin) && Number.isFinite(branchMax)) {
    const missingBranchMajor = rowValues.some((r) => {
      const gradeLevel = parseInt(String(r.gradeLevel ?? ''), 10);
      if (Number.isNaN(gradeLevel) || gradeLevel < branchMin! || gradeLevel > branchMax!) return false;
      return !isFilled(r.branch) || !isFilled(r.major);
    });
    if (missingBranchMajor) return messages.branchMajorRequired ?? null;
  }

  const uniqueFields = Array.isArray(ui.uniqueKeyFields) ? ui.uniqueKeyFields : [];
  if (uniqueFields.length > 0) {
    const combos = rowValues.map((r) =>
      uniqueFields.map((f) => String(r[f] ?? '')).join('\0'),
    );
    if (combos.length !== new Set(combos).size) {
      return messages.duplicateCombo ?? null;
    }
  }

  const numericFields = ['requestedCapacity', 'numberOfClasses'].filter(
    (f) => requiredFields.includes(f) || rowValues.some((r) => r[f] != null && String(r[f]).trim() !== ''),
  );
  if (numericFields.length > 0) {
    const badNumber = rowValues.some((r) =>
      numericFields.some((f) => {
        const n = parseInt(String(r[f] ?? ''), 10);
        return !Number.isFinite(n) || n <= 0;
      }),
    );
    if (badNumber) return messages.positiveNumbers ?? null;
  }

  return null;
}

export function normalizeRowRepeaterForSubmit(rows: unknown): RepeaterRowValue[] {
  return asRows(rows).map((row) => {
    const out: RepeaterRowValue = { ...row };
    if (out.gradeLevel != null && out.gradeLevel !== '') {
      out.gradeLevel = parseInt(String(out.gradeLevel), 10);
    }
    if (out.requestedCapacity != null && out.requestedCapacity !== '') {
      out.requestedCapacity = parseInt(String(out.requestedCapacity), 10);
    }
    if (out.numberOfClasses != null && out.numberOfClasses !== '') {
      out.numberOfClasses = parseInt(String(out.numberOfClasses), 10);
    }
    if (!out.branch) delete out.branch;
    if (!out.major) delete out.major;
    return out;
  });
}
