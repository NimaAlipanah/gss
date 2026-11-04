import { describe, expect, it } from 'vitest';
import { defaultHqAnalyticsDateWindow, HQ_ANALYTICS_DEFAULT_WINDOW_DAYS } from './hqAnalyticsDefaultWindow';

describe('defaultHqAnalyticsDateWindow', () => {
  it('returns gregorian YYYY-MM-DD with ~90 day span', () => {
    const { from, to } = defaultHqAnalyticsDateWindow();
    expect(from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const fromMs = Date.parse(`${from}T12:00:00`);
    const toMs = Date.parse(`${to}T12:00:00`);
    expect(toMs).toBeGreaterThanOrEqual(fromMs);
    const daySpan = Math.round((toMs - fromMs) / 86_400_000);
    expect(daySpan).toBeGreaterThanOrEqual(HQ_ANALYTICS_DEFAULT_WINDOW_DAYS - 2);
    expect(daySpan).toBeLessThanOrEqual(HQ_ANALYTICS_DEFAULT_WINDOW_DAYS + 2);
  });
});
