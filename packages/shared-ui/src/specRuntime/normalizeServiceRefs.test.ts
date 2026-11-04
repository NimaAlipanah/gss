import { describe, expect, it } from 'vitest';
import { normalizeServiceRefs } from './normalizeServiceRefs';

describe('normalizeServiceRefs', () => {
  it('returns empty for null/undefined', () => {
    expect(normalizeServiceRefs(null)).toEqual([]);
    expect(normalizeServiceRefs(undefined)).toEqual([]);
  });

  it('wraps single object in array', () => {
    const a = { name: 'x', controller: 'c', action: 'a' };
    expect(normalizeServiceRefs(a)).toEqual([a]);
  });

  it('keeps array order', () => {
    const a = { name: '1', controller: 'c', action: 'a' };
    const b = { name: '2', controller: 'c', action: 'b' };
    expect(normalizeServiceRefs([a, b])).toEqual([a, b]);
  });
});
