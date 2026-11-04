import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Request, Response } from 'express';
import { classifyRouteError, respondWithRouteError } from './routeErrors.js';
import { StaffAssignmentProfileConflictError } from './staffAssignmentProfileLock.js';

function pgError(code: string, message: string): Error {
  return Object.assign(new Error(message), {
    code,
    severity: 'ERROR',
    routine: 'checkInsertTargets',
  });
}

function fakeReqRes() {
  const state: { status?: number; body?: Record<string, unknown>; headers: Record<string, string> } = {
    headers: {},
  };
  const res = {
    headersSent: false,
    setHeader(name: string, value: string) {
      state.headers[name] = value;
      return res;
    },
    status(code: number) {
      state.status = code;
      return res;
    },
    json(body: Record<string, unknown>) {
      state.body = body;
      return res;
    },
  } as unknown as Response;
  const req = {
    method: 'POST',
    originalUrl: '/api/v1/internship/course-staff-profiles/x/submit-region',
    headers: { 'x-user-id': 'u1' },
  } as unknown as Request;
  return { req, res, state };
}

describe('classifyRouteError', () => {
  it('Persian business validation → 409 with original message', () => {
    const out = classifyRouteError(new Error('عوامل اداری باید از پرسنل اداری هنرستان انتخاب شوند.'));
    assert.equal(out.status, 409);
    assert.equal(out.kind, 'business');
    assert.equal(out.publicMessage, 'عوامل اداری باید از پرسنل اداری هنرستان انتخاب شوند.');
  });

  it('profile lock conflict → 409 business', () => {
    const out = classifyRouteError(new StaffAssignmentProfileConflictError('پرونده در حال ویرایش است.'));
    assert.equal(out.status, 409);
    assert.equal(out.kind, 'business');
  });

  it('missing column (42703) → 500 database, SQL text not exposed', () => {
    const out = classifyRouteError(
      pgError('42703', 'column "personnel_source" of relation "course_admin_staff_assignments" does not exist'),
    );
    assert.equal(out.status, 500);
    assert.equal(out.kind, 'database');
    assert.doesNotMatch(out.publicMessage, /personnel_source/);
  });

  it('unique violation (23505) → 409 db_conflict', () => {
    const out = classifyRouteError(pgError('23505', 'duplicate key value violates unique constraint'));
    assert.equal(out.status, 409);
    assert.equal(out.kind, 'db_conflict');
  });

  it('db connection failure (08006) → 503 db_unavailable', () => {
    const out = classifyRouteError(pgError('08006', 'connection failure'));
    assert.equal(out.status, 503);
    assert.equal(out.kind, 'db_unavailable');
  });

  it('error with explicit status 403 keeps status and message', () => {
    const err = Object.assign(new Error('دسترسی به این کلاس مجاز نیست.'), { status: 403 });
    const out = classifyRouteError(err);
    assert.equal(out.status, 403);
    assert.equal(out.kind, 'http');
    assert.equal(out.publicMessage, 'دسترسی به این کلاس مجاز نیست.');
  });

  it('fetch failure with ECONNREFUSED cause → 503 upstream', () => {
    const err = new TypeError('fetch failed', { cause: Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }) });
    const out = classifyRouteError(err);
    assert.equal(out.status, 503);
    assert.equal(out.kind, 'upstream');
  });

  it('programming bug (TypeError) → 500 internal', () => {
    const out = classifyRouteError(new TypeError("Cannot read properties of undefined (reading 'id')"));
    assert.equal(out.status, 500);
    assert.equal(out.kind, 'internal');
  });

  it('English plain Error → 500 internal (not shown as business)', () => {
    const out = classifyRouteError(new Error('flow runtime returned 500'));
    assert.equal(out.status, 500);
    assert.equal(out.kind, 'internal');
  });
});

describe('respondWithRouteError', () => {
  it('returns errorId in body + header and tracking code for 5xx', () => {
    const { req, res, state } = fakeReqRes();
    const origError = console.error;
    console.error = () => {};
    try {
      respondWithRouteError(req, res, pgError('42703', 'column "x" does not exist'), { route: 'submit-region' });
    } finally {
      console.error = origError;
    }
    assert.equal(state.status, 500);
    const errorId = String(state.body?.errorId);
    assert.match(errorId, /^[0-9a-f]{8}$/);
    assert.equal(state.headers['X-Error-Id'], errorId);
    assert.match(String(state.body?.message), new RegExp(errorId));
    assert.equal(state.body?.errorKind, 'database');
  });

  it('business error message returned unchanged without tracking suffix', () => {
    const { req, res, state } = fakeReqRes();
    const origWarn = console.warn;
    console.warn = () => {};
    try {
      respondWithRouteError(req, res, new Error('سقف ساعت تخصیصی فرد رعایت نشده است.'));
    } finally {
      console.warn = origWarn;
    }
    assert.equal(state.status, 409);
    assert.equal(state.body?.message, 'سقف ساعت تخصیصی فرد رعایت نشده است.');
  });
});
