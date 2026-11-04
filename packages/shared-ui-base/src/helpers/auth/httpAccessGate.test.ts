import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_FORBIDDEN_MESSAGE_FA,
  DEFAULT_BAD_GATEWAY_MESSAGE_FA,
  DEFAULT_GATEWAY_TIMEOUT_MESSAGE_FA,
  DEFAULT_INTERNAL_SERVER_ERROR_MESSAGE_FA,
  DEFAULT_SERVICE_UNAVAILABLE_MESSAGE_FA,
  isHttpForbiddenError,
  isHttpServerError,
  isHttpServerErrorStatus,
  isStandaloneErrorPath,
  registerHttpForbiddenReporter,
  registerHttpServerErrorReporter,
  reportHttpForbidden,
  reportHttpServerError,
  runWithHttpForbiddenReportingSuppressed,
  serverErrorPathForStatus,
} from './httpAccessGate';

describe('httpAccessGate', () => {
  it('reports forbidden message to active reporter', () => {
    const reporter = vi.fn();
    registerHttpForbiddenReporter(reporter);
    reportHttpForbidden('پیام تست');
    expect(reporter).toHaveBeenCalledWith('پیام تست');
    registerHttpForbiddenReporter(null);
  });

  it('uses default message when reporter receives empty text', () => {
    const reporter = vi.fn();
    registerHttpForbiddenReporter(reporter);
    reportHttpForbidden('   ');
    expect(reporter).toHaveBeenCalledWith(DEFAULT_FORBIDDEN_MESSAGE_FA);
    registerHttpForbiddenReporter(null);
  });

  it('does not throw when no reporter is registered', () => {
    registerHttpForbiddenReporter(null);
    expect(() => reportHttpForbidden()).not.toThrow();
  });

  it('suppresses forbidden reporting during bootstrap wrapper', async () => {
    const reporter = vi.fn();
    registerHttpForbiddenReporter(reporter);
    await runWithHttpForbiddenReportingSuppressed(async () => {
      reportHttpForbidden('probe');
    });
    expect(reporter).not.toHaveBeenCalled();
    reportHttpForbidden('after');
    expect(reporter).toHaveBeenCalledWith('after');
    registerHttpForbiddenReporter(null);
  });

  it('detects fetchJson-style 403 errors', () => {
    const err = new Error('denied');
    (err as Error & { status: number }).status = 403;
    expect(isHttpForbiddenError(err)).toBe(true);
    expect(isHttpForbiddenError(new Error('x'))).toBe(false);
  });

  it('reports server error status and message', () => {
    const reporter = vi.fn();
    registerHttpServerErrorReporter(reporter);
    reportHttpServerError(503, 'در حال نگهداری');
    expect(reporter).toHaveBeenCalledWith({ status: 503, message: 'در حال نگهداری' });
    registerHttpServerErrorReporter(null);
  });

  it('uses default server error messages', () => {
    const reporter = vi.fn();
    registerHttpServerErrorReporter(reporter);
    reportHttpServerError(500);
    reportHttpServerError(502);
    reportHttpServerError(503);
    reportHttpServerError(504);
    expect(reporter).toHaveBeenNthCalledWith(1, {
      status: 500,
      message: DEFAULT_INTERNAL_SERVER_ERROR_MESSAGE_FA,
    });
    expect(reporter).toHaveBeenNthCalledWith(2, {
      status: 502,
      message: DEFAULT_BAD_GATEWAY_MESSAGE_FA,
    });
    expect(reporter).toHaveBeenNthCalledWith(3, {
      status: 503,
      message: DEFAULT_SERVICE_UNAVAILABLE_MESSAGE_FA,
    });
    expect(reporter).toHaveBeenNthCalledWith(4, {
      status: 504,
      message: DEFAULT_GATEWAY_TIMEOUT_MESSAGE_FA,
    });
    registerHttpServerErrorReporter(null);
  });

  it('detects server error statuses and paths', () => {
    expect(isHttpServerErrorStatus(500)).toBe(true);
    expect(isHttpServerErrorStatus(502)).toBe(true);
    expect(isHttpServerErrorStatus(503)).toBe(true);
    expect(isHttpServerErrorStatus(504)).toBe(true);
    expect(isHttpServerErrorStatus(501)).toBe(false);
    expect(serverErrorPathForStatus(502)).toBe('/502');
    expect(serverErrorPathForStatus(503)).toBe('/503');

    const err = new Error('timeout');
    (err as Error & { status: number }).status = 504;
    expect(isHttpServerError(err)).toBe(true);
  });

  it('treats standalone error paths as special', () => {
    expect(isStandaloneErrorPath('/403')).toBe(true);
    expect(isStandaloneErrorPath('/404/')).toBe(true);
    expect(isStandaloneErrorPath('/500')).toBe(true);
    expect(isStandaloneErrorPath('/502')).toBe(true);
    expect(isStandaloneErrorPath('/503')).toBe(true);
    expect(isStandaloneErrorPath('/504')).toBe(true);
    expect(isStandaloneErrorPath('/workdesk/inbox')).toBe(false);
  });
});
