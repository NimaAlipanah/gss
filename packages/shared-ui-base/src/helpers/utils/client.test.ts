import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { registerHttpForbiddenReporter, registerHttpServerErrorReporter } from '../auth/httpAccessGate';
import { fetchJson } from './client';

describe('fetchJson access gate', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    registerHttpForbiddenReporter(null);
    registerHttpServerErrorReporter(null);
    vi.unstubAllGlobals();
  });

  it('does not report full-page forbidden on GET 403 by default', async () => {
    const reporter = vi.fn();
    registerHttpForbiddenReporter(reporter);
    vi.mocked(fetch).mockResolvedValue({
      status: 403,
      ok: false,
      clone: () => ({
        json: async () => ({ message: 'دسترسی ندارید' }),
      }),
    } as Response);

    await expect(fetchJson('/api/x')).rejects.toMatchObject({ status: 403 });
    expect(reporter).not.toHaveBeenCalled();
  });

  it('reports full-page forbidden on POST 403', async () => {
    const reporter = vi.fn();
    registerHttpForbiddenReporter(reporter);
    vi.mocked(fetch).mockResolvedValue({
      status: 403,
      ok: false,
      clone: () => ({
        json: async () => ({ message: 'دسترسی ندارید' }),
      }),
    } as Response);

    await expect(fetchJson('/api/x', { method: 'POST' })).rejects.toMatchObject({ status: 403 });
    expect(reporter).toHaveBeenCalledWith('دسترسی ندارید');
  });

  it('reports full-page forbidden on GET 403 when accessGateOnGet403', async () => {
    const reporter = vi.fn();
    registerHttpForbiddenReporter(reporter);
    vi.mocked(fetch).mockResolvedValue({
      status: 403,
      ok: false,
      clone: () => ({
        json: async () => ({ message: 'ممنوع' }),
      }),
    } as Response);

    await expect(fetchJson('/api/x', { accessGateOnGet403: true })).rejects.toMatchObject({ status: 403 });
    expect(reporter).toHaveBeenCalledWith('ممنوع');
  });

  it('reports full-page server error on GET 502 by default', async () => {
    const reporter = vi.fn();
    registerHttpServerErrorReporter(reporter);
    vi.mocked(fetch).mockResolvedValue({
      status: 502,
      ok: false,
      statusText: 'Bad Gateway',
      json: async () => ({ message: 'upstream failed' }),
    } as Response);

    await expect(fetchJson('/api/x')).rejects.toMatchObject({ status: 502 });
    expect(reporter).toHaveBeenCalledWith({ status: 502, message: 'upstream failed' });
  });

  it('reports full-page server error on GET 503 by default', async () => {
    const reporter = vi.fn();
    registerHttpServerErrorReporter(reporter);
    vi.mocked(fetch).mockResolvedValue({
      status: 503,
      ok: false,
      statusText: 'Service Unavailable',
      json: async () => ({ message: 'در حال نگهداری' }),
    } as Response);

    await expect(fetchJson('/api/x')).rejects.toMatchObject({ status: 503 });
    expect(reporter).toHaveBeenCalledWith({ status: 503, message: 'در حال نگهداری' });
  });

  it('does not report server error on POST 500', async () => {
    const reporter = vi.fn();
    registerHttpServerErrorReporter(reporter);
    vi.mocked(fetch).mockResolvedValue({
      status: 500,
      ok: false,
      statusText: 'Internal Server Error',
      json: async () => ({ message: 'validation failed' }),
    } as Response);

    await expect(fetchJson('/api/x', { method: 'POST' })).rejects.toMatchObject({ status: 500 });
    expect(reporter).not.toHaveBeenCalled();
  });

  it('skips access gate when skipAccessGate is true', async () => {
    const reporter = vi.fn();
    registerHttpForbiddenReporter(reporter);
    vi.mocked(fetch).mockResolvedValue({
      status: 403,
      ok: false,
      clone: () => ({
        json: async () => ({ message: 'probe deny' }),
      }),
    } as Response);

    await expect(fetchJson('/api/x', { skipAccessGate: true })).rejects.toMatchObject({ status: 403 });
    expect(reporter).not.toHaveBeenCalled();
  });
});
