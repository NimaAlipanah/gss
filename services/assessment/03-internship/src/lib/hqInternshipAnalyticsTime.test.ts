import { describe, expect, it } from 'vitest';
import { buildTehranSubmittedAtRangeSql, buildTehranTimestampRangeSql } from './hqInternshipAnalyticsTime.js';

describe('hqInternshipAnalyticsTime', () => {
  it('prefixes AND for timestamp range filters', () => {
    const range = buildTehranTimestampRangeSql('COALESCE(lr.updated_at, lr.created_at)', '2026-04-15', '2026-07-14', 1);
    expect(range.sql).toMatch(/^ AND /);
    expect(range.sql).toContain('$1::date');
    expect(range.sql).toContain('$2::date');
    expect(range.params).toEqual(['2026-04-15', '2026-07-14']);
  });

  it('prefixes AND for submitted_at range filters', () => {
    const range = buildTehranSubmittedAtRangeSql('2026-04-15', '2026-07-14', 1);
    expect(range.sql).toMatch(/^AND /);
    expect(range.params).toEqual(['2026-04-15', '2026-07-14']);
  });
});
