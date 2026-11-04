import { describe, expect, it } from 'vitest';
import {
  resolvePersistedClassName,
  normalizePersistedClassName,
  normalizeClassNameKey,
  shouldEnforceClassNameUniqueness,
  DUPLICATE_CLASS_NAME_MESSAGE,
} from './classNamingRules.js';

describe('classNamingRules', () => {
  it('normalizePersistedClassName trims and truncates', () => {
    expect(normalizePersistedClassName('  الف  ')).toBe('الف');
    expect(normalizePersistedClassName('x'.repeat(120)).length).toBe(100);
  });

  it('normalizeClassNameKey is case-insensitive', () => {
    expect(normalizeClassNameKey('  کلاس الف  ')).toBe('کلاس الف');
    expect(normalizeClassNameKey('ABC')).toBe('abc');
  });

  it('shouldEnforceClassNameUniqueness skips empty and auto drafts', () => {
    expect(shouldEnforceClassNameUniqueness('', true)).toBe(false);
    expect(shouldEnforceClassNameUniqueness('پیش‌نویس — دوره', true)).toBe(false);
    expect(shouldEnforceClassNameUniqueness('کلاس الف', true)).toBe(true);
    expect(shouldEnforceClassNameUniqueness('کلاس الف', false)).toBe(true);
    expect(shouldEnforceClassNameUniqueness('پیش‌نویس — دوره', false)).toBe(true);
  });

  it('resolvePersistedClassName keeps proposed name', async () => {
    const name = await resolvePersistedClassName({
      schoolOrgPath: '/a',
      coursePermissionId: 'p1',
      proposedName: 'کلاس الف',
    });
    expect(name).toBe('کلاس الف');
  });

  it('exposes duplicate message', () => {
    expect(DUPLICATE_CLASS_NAME_MESSAGE).toContain('قبلاً کلاسی با این نام');
  });
});
