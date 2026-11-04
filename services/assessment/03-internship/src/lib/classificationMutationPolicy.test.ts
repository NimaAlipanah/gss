import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_CLASSIFICATION_MUTATION,
  normalizeClassificationMutationParams,
  resolveClassificationMutationParams,
} from './internshipRuntimePolicies.js';
import {
  CLASSIFICATION_DELETE_DRAFT_ONLY_FA,
  CLASSIFICATION_DELETE_LOCKED_BY_SIDA_FA,
  CLASSIFICATION_EDIT_BLOCKED_AFTER_GRADES_FA,
  CLASSIFICATION_EDIT_LOCKED_BY_SIDA_FA,
  CLASSIFICATION_EDIT_META_ONLY_AFTER_GRADES_FA,
  classificationMutationUiFlags,
  evaluateClassificationCompletedEdit,
  evaluateClassificationDelete,
} from './classificationMutationPolicy.js';

test('normalize — پیش‌فرض امن و معتبر', () => {
  const p = normalizeClassificationMutationParams({});
  assert.equal(p.editEnabled, true);
  assert.equal(p.editWhenGradesFinal, 'roster_allowed');
  assert.equal(p.deleteEnabled, true);
  assert.equal(p.deleteMode, 'before_grades_final');
});

test('resolve از سند خالی — پیش‌فرض کلاس‌بندی', () => {
  const p = resolveClassificationMutationParams({});
  assert.deepEqual(p, DEFAULT_CLASSIFICATION_MUTATION);
});

test('ویرایش — غیرفعال در سیاست', () => {
  const gate = evaluateClassificationCompletedEdit({
    policy: { ...DEFAULT_CLASSIFICATION_MUTATION, editEnabled: false },
    gradesFinalized: false,
    sidaExported: false,
    rosterChanged: false,
    metaChanged: true,
  });
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.code, 'EDIT_DISABLED_BY_POLICY');
});

test('ویرایش — بعد از نمره نهایی blocked', () => {
  const gate = evaluateClassificationCompletedEdit({
    policy: { ...DEFAULT_CLASSIFICATION_MUTATION, editWhenGradesFinal: 'blocked' },
    gradesFinalized: true,
    sidaExported: false,
    rosterChanged: false,
    metaChanged: true,
  });
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.message, CLASSIFICATION_EDIT_BLOCKED_AFTER_GRADES_FA);
});

test('ویرایش — meta_only جلوی تغییر هنرجو را می‌گیرد', () => {
  const gate = evaluateClassificationCompletedEdit({
    policy: { ...DEFAULT_CLASSIFICATION_MUTATION, editWhenGradesFinal: 'meta_only' },
    gradesFinalized: true,
    sidaExported: false,
    rosterChanged: true,
    metaChanged: false,
  });
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.message, CLASSIFICATION_EDIT_META_ONLY_AFTER_GRADES_FA);
});

test('ویرایش — roster_allowed بعد از نمره نهایی مجاز است', () => {
  const gate = evaluateClassificationCompletedEdit({
    policy: DEFAULT_CLASSIFICATION_MUTATION,
    gradesFinalized: true,
    sidaExported: false,
    rosterChanged: true,
    metaChanged: false,
  });
  assert.equal(gate.ok, true);
});

test('حذف — draft_only کلاس تکمیل‌شده را رد می‌کند', () => {
  const gate = evaluateClassificationDelete({
    policy: { ...DEFAULT_CLASSIFICATION_MUTATION, deleteMode: 'draft_only' },
    isDraft: false,
    gradesFinalized: false,
    sidaExported: false,
  });
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.message, CLASSIFICATION_DELETE_DRAFT_ONLY_FA);
});

test('حذف — before_grades_final بعد از نمره نهایی رد می‌شود', () => {
  const gate = evaluateClassificationDelete({
    policy: DEFAULT_CLASSIFICATION_MUTATION,
    isDraft: false,
    gradesFinalized: true,
    sidaExported: false,
  });
  assert.equal(gate.ok, false);
});

test('UI flags — کلاس نهایی + blocked → بدون ویرایش/حذف', () => {
  const flags = classificationMutationUiFlags({
    policy: {
      editEnabled: true,
      editWhenGradesFinal: 'blocked',
      deleteEnabled: true,
      deleteMode: 'before_grades_final',
    },
    classificationComplete: true,
    isDraft: false,
    gradesFinalized: true,
    sidaExported: false,
  });
  assert.equal(flags.canEditClassification, false);
  assert.equal(flags.canDeleteClassification, false);
});

test('UI flags — پیش‌نویس همیشه قابل ویرایش است', () => {
  const flags = classificationMutationUiFlags({
    policy: { ...DEFAULT_CLASSIFICATION_MUTATION, editEnabled: false },
    classificationComplete: false,
    isDraft: true,
    gradesFinalized: false,
    sidaExported: false,
  });
  assert.equal(flags.canEditClassification, true);
});

test('سیدا — فقط تغییر نام/مربی هم با roster_allowed رد می‌شود', () => {
  const gate = evaluateClassificationCompletedEdit({
    policy: DEFAULT_CLASSIFICATION_MUTATION,
    gradesFinalized: true,
    sidaExported: true,
    rosterChanged: false,
    metaChanged: true,
  });
  assert.equal(gate.ok, false);
  if (!gate.ok) {
    assert.equal(gate.code, 'SIDA_LOCKED');
    assert.equal(gate.message, CLASSIFICATION_EDIT_LOCKED_BY_SIDA_FA);
  }
});

test('سیدا — ذخیرهٔ بدون تغییر هم رد می‌شود', () => {
  const gate = evaluateClassificationCompletedEdit({
    policy: DEFAULT_CLASSIFICATION_MUTATION,
    gradesFinalized: false,
    sidaExported: true,
    rosterChanged: false,
    metaChanged: false,
  });
  assert.equal(gate.ok, false);
});

test('سیدا — حذف قبل از نمرهٔ نهایی هم رد می‌شود', () => {
  const gate = evaluateClassificationDelete({
    policy: DEFAULT_CLASSIFICATION_MUTATION,
    isDraft: false,
    gradesFinalized: false,
    sidaExported: true,
  });
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.message, CLASSIFICATION_DELETE_LOCKED_BY_SIDA_FA);
});

test('UI flags — سیدا ارسال‌شده → بدون ویرایش/حذف', () => {
  const flags = classificationMutationUiFlags({
    policy: DEFAULT_CLASSIFICATION_MUTATION,
    classificationComplete: true,
    isDraft: false,
    gradesFinalized: true,
    sidaExported: true,
  });
  assert.equal(flags.canEditClassification, false);
  assert.equal(flags.canDeleteClassification, false);
});
