/**
 * HTTP امنیتی تجربیات: IDOR، POST حذف staff، قفل after seen، GET بدون side-effect.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { Router } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  DEFAULT_WORKPLACE_EXPERIENCES_POLICY,
  mergeWorkplaceExperiencesPolicyFromDb,
} from '../lib/workplaceExperiencesPolicy.js';
import { experienceReviewPageBounds, experienceReviewSearchPredicateSql } from '../lib/workplaceExperiencesRepo.js';
import type { WorkplaceExperienceRow } from '../lib/workplaceExperiencesRepo.js';
import {
  registerWorkplaceExperienceAccessRoutes,
  shouldStaffReceiveExperienceBody,
} from './workplaceExperiencesAccessHttp.js';

const EXP_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ID = '22222222-2222-4222-8222-222222222222';
const SECRET_BODY = 'متن محرمانه تجربه هنرجو';

const STUDENT = {
  id: 'stu-1',
  roles: ['roles.student@IR2O2O8OhO3w'],
  activeRole: 'roles.student@IR2O2O8OhO3w',
};
const OTHER_STUDENT = {
  id: 'stu-2',
  roles: ['roles.student@IR2O2O8OhO3w'],
  activeRole: 'roles.student@IR2O2O8OhO3w',
};
const STAFF = {
  id: 'mgr-1',
  roles: ['school_manager'],
  activeRole: 'school_manager',
  role: { level: 'school' as const },
};

function isStudentSession(req: AuthenticatedRequest): boolean {
  const active = String(req.user?.activeRole || '').toLowerCase();
  if (active.includes('student') || active.includes('roles.student')) return true;
  const roles = Array.isArray(req.user?.roles) ? req.user!.roles! : [];
  return roles.some((r) => {
    const lower = String(r || '').toLowerCase();
    return lower.includes('roles.student') || (lower.includes('student') && lower.includes('@'));
  });
}

function baseRow(over: Partial<WorkplaceExperienceRow> = {}): WorkplaceExperienceRow {
  return {
    id: EXP_ID,
    workplace_id: '33333333-3333-4333-8333-333333333333',
    student_user_id: STUDENT.id,
    student_name: 'هنرجو',
    school_org_path: 'IR2O2O8OhO3w',
    body: SECRET_BODY,
    rating: 5,
    status: 'pending_review',
    rating_subject: 'workplace',
    location_scope: 'outside_school',
    location_registration_id: null,
    operational_class_id: null,
    course_permission_id: '',
    context_snapshot: null,
    reviewer_user_id: '',
    reviewed_at: null,
    withdrawn_at: null,
    manager_seen_at: null,
    created_at: '2026-10-01T00:00:00.000Z',
    updated_at: '2026-10-01T00:00:00.000Z',
    ...over,
  };
}

function createFakeStore(opts?: { withdrawOnMark?: boolean; failMark?: boolean }) {
  const rows = new Map<string, WorkplaceExperienceRow>();
  return {
    rows,
    seed(row: WorkplaceExperienceRow) {
      rows.set(row.id, { ...row });
    },
    getExperienceById: async (id: string) => {
      const row = rows.get(id);
      return row ? { ...row } : null;
    },
    markWorkplaceExperiencesManagerSeen: async (ids: string[]) => {
      if (opts?.failMark) throw new Error('db mark failed');
      let n = 0;
      for (const id of ids) {
        const row = rows.get(id);
        if (!row) continue;
        if (opts?.withdrawOnMark) {
          row.status = 'withdrawn';
          row.withdrawn_at = '2026-10-05T12:00:00.000Z';
          continue;
        }
        const st = String(row.status || '').toLowerCase();
        if (row.manager_seen_at) continue;
        if (st !== 'pending_review' && st !== 'submitted') continue;
        row.manager_seen_at = '2026-10-05T12:00:00.000Z';
        n += 1;
      }
      return n;
    },
    withdrawOwnExperience: async (input: {
      id: string;
      studentUserId: string;
      until: 'before_manager_seen' | 'before_review_decision';
    }) => {
      const row = rows.get(input.id);
      if (!row || row.student_user_id !== input.studentUserId) return null;
      const st = String(row.status || '').toLowerCase();
      if (st === 'draft') {
        row.status = 'withdrawn';
        return { ...row };
      }
      if (st === 'pending_review') {
        if (input.until === 'before_review_decision' || !row.manager_seen_at) {
          row.status = 'withdrawn';
          return { ...row };
        }
        return null;
      }
      if (st === 'submitted' && !row.manager_seen_at) {
        row.status = 'withdrawn';
        return { ...row };
      }
      return null;
    },
  };
}

function listen(app: express.Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('no port'));
        return;
      }
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((done, fail) => {
            server.close((err) => (err ? fail(err) : done()));
          }),
      });
    });
  });
}

async function withApp(
  store: ReturnType<typeof createFakeStore>,
  fn: (baseUrl: string, setUser: (u: typeof STUDENT | typeof STAFF | typeof OTHER_STUDENT) => void) => Promise<void>,
) {
  let currentUser: typeof STUDENT | typeof STAFF | typeof OTHER_STUDENT = STUDENT;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as AuthenticatedRequest).user = currentUser as AuthenticatedRequest['user'];
    next();
  });
  const expRouter = Router();
  const policy = mergeWorkplaceExperiencesPolicyFromDb({});
  registerWorkplaceExperienceAccessRoutes(expRouter, {
    getExperienceById: store.getExperienceById,
    markWorkplaceExperiencesManagerSeen: store.markWorkplaceExperiencesManagerSeen,
    withdrawOwnExperience: store.withdrawOwnExperience,
    loadWorkplaceExperiencesPolicy: async () => policy,
    isStudentSession,
    assertStaffCanViewExperience: async (req) => {
      if (req.user?.id === STAFF.id) return { ok: true };
      return { ok: false, status: 403, message: 'این تجربه در قلمرو مدرسه شما نیست.' };
    },
    toStaffDto: async (row, includeBody) => ({
      id: row.id,
      status: row.status,
      body: includeBody ? row.body : '',
      bodyHidden: includeBody ? undefined : true,
      managerSeenAt: row.manager_seen_at,
    }),
    toStudentDto: async (row) => ({
      id: row.id,
      status: row.status,
      body: row.body,
      canWithdraw: true,
    }),
  });
  app.use('/workplace-experiences', expRouter);
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    res.status(500).json({ ok: false, message: 'خطای داخلی سرویس' });
  });

  const { baseUrl, close } = await listen(app);
  try {
    await fn(baseUrl, (u) => {
      currentUser = u;
    });
  } finally {
    await close();
  }
}

async function jsonReq(
  baseUrl: string,
  path: string,
  init?: RequestInit,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

test('review search predicate does not match experience body', () => {
  const sql = experienceReviewSearchPredicateSql(4);
  assert.doesNotMatch(sql, /\be\.body\b/i);
  assert.match(sql, /e\.student_name/);
  assert.match(sql, /w\.name/);
  assert.match(sql, /schoolName/);
  assert.match(sql, /className/);
});

test('experience review page bounds stay inside one server page', () => {
  assert.deepEqual(experienceReviewPageBounds(undefined, undefined), { limit: 20, offset: 0 });
  assert.deepEqual(experienceReviewPageBounds(500, -4), { limit: 100, offset: 0 });
  assert.deepEqual(experienceReviewPageBounds(50, 40), { limit: 50, offset: 40 });
});

test('shouldStaffReceiveExperienceBody — unseen pending hidden; seen or approved open', () => {
  assert.equal(
    shouldStaffReceiveExperienceBody({ status: 'pending_review', manager_seen_at: null }),
    false,
  );
  assert.equal(
    shouldStaffReceiveExperienceBody({
      status: 'submitted',
      manager_seen_at: '2026-10-05T12:00:00Z',
    }),
    true,
  );
  assert.equal(shouldStaffReceiveExperienceBody({ status: 'approved' }), true);
});

test('GET staff unseen pending — no body and does not mark seen', async () => {
  const store = createFakeStore();
  store.seed(baseRow());
  await withApp(store, async (baseUrl, setUser) => {
    setUser(STAFF);
    const { status, json } = await jsonReq(baseUrl, `/workplace-experiences/${EXP_ID}`);
    assert.equal(status, 200);
    const data = json.data as { body?: string; bodyHidden?: boolean };
    assert.equal(data.body, '');
    assert.equal(data.bodyHidden, true);
    assert.equal(JSON.stringify(json).includes(SECRET_BODY), false);
    assert.equal(store.rows.get(EXP_ID)?.manager_seen_at, null);
  });
});

test('POST /seen then re-read — body only after lock; withdrawn race returns 404 without body', async () => {
  const store = createFakeStore();
  store.seed(baseRow());
  await withApp(store, async (baseUrl, setUser) => {
    setUser(STAFF);
    const opened = await jsonReq(baseUrl, `/workplace-experiences/${EXP_ID}/seen`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(opened.status, 200);
    const data = opened.json.data as { body?: string };
    assert.equal(data.body, SECRET_BODY);
    assert.ok(store.rows.get(EXP_ID)?.manager_seen_at);
  });

  const race = createFakeStore({ withdrawOnMark: true });
  race.seed(baseRow());
  await withApp(race, async (baseUrl, setUser) => {
    setUser(STAFF);
    const { status, json } = await jsonReq(baseUrl, `/workplace-experiences/${EXP_ID}/seen`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(status, 404);
    assert.equal(json.message, 'تجربه یافت نشد.');
    assert.equal(JSON.stringify(json).includes(SECRET_BODY), false);
  });
});

test('POST /seen mark failure is fail-closed — 500 without body', async () => {
  const store = createFakeStore({ failMark: true });
  store.seed(baseRow());
  await withApp(store, async (baseUrl, setUser) => {
    setUser(STAFF);
    const { status, json } = await jsonReq(baseUrl, `/workplace-experiences/${EXP_ID}/seen`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(status, 500);
    assert.equal(JSON.stringify(json).includes(SECRET_BODY), false);
    assert.equal(store.rows.get(EXP_ID)?.manager_seen_at, null);
  });
});

test('IDOR — student GET of another student experience is 404 without body', async () => {
  const store = createFakeStore();
  store.seed(baseRow({ id: OTHER_ID, student_user_id: OTHER_STUDENT.id }));
  await withApp(store, async (baseUrl, setUser) => {
    setUser(STUDENT);
    const { status, json } = await jsonReq(baseUrl, `/workplace-experiences/${OTHER_ID}`);
    assert.equal(status, 404);
    assert.equal(json.message, 'تجربه یافت نشد.');
    assert.equal(JSON.stringify(json).includes(SECRET_BODY), false);
  });
});

test('IDOR — student POST withdraw of another experience is 404', async () => {
  const store = createFakeStore();
  store.seed(baseRow({ id: OTHER_ID, student_user_id: OTHER_STUDENT.id }));
  await withApp(store, async (baseUrl, setUser) => {
    setUser(STUDENT);
    const { status, json } = await jsonReq(baseUrl, `/workplace-experiences/${OTHER_ID}/withdraw`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(status, 404);
    assert.equal(json.message, 'تجربه یافت نشد.');
    assert.equal(store.rows.get(OTHER_ID)?.status, 'pending_review');
  });
});

test('staff POST withdraw is 403', async () => {
  const store = createFakeStore();
  store.seed(baseRow());
  await withApp(store, async (baseUrl, setUser) => {
    setUser(STAFF);
    const { status, json } = await jsonReq(baseUrl, `/workplace-experiences/${EXP_ID}/withdraw`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(status, 403);
    assert.equal(store.rows.get(EXP_ID)?.status, 'pending_review');
    assert.match(String(json.message || ''), /هنرجو/);
  });
});

test('student withdraw after staff POST /seen is 409', async () => {
  const store = createFakeStore();
  store.seed(baseRow());
  await withApp(store, async (baseUrl, setUser) => {
    setUser(STAFF);
    const seen = await jsonReq(baseUrl, `/workplace-experiences/${EXP_ID}/seen`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(seen.status, 200);
    setUser(STUDENT);
    const { status, json } = await jsonReq(baseUrl, `/workplace-experiences/${EXP_ID}/withdraw`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(status, 409);
    assert.equal(json.code, 'cutoff');
    assert.equal(json.message, DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw.afterCutoffMessageFa);
    assert.equal(store.rows.get(EXP_ID)?.status, 'pending_review');
  });
});

test('student may withdraw unseen pending', async () => {
  const store = createFakeStore();
  store.seed(baseRow());
  await withApp(store, async (baseUrl, setUser) => {
    setUser(STUDENT);
    const { status, json } = await jsonReq(baseUrl, `/workplace-experiences/${EXP_ID}/withdraw`, {
      method: 'POST',
      body: '{}',
    });
    assert.equal(status, 200);
    const data = json.data as { status?: string };
    assert.equal(data.status, 'withdrawn');
  });
});
