import 'dotenv/config';
import express, { Request, Response } from 'express';
import cors from 'cors';
import pg from 'pg';

const { Pool } = pg;

const app = express();
const PORT = Number(process.env.FLOW_MONITOR_PORT || 4023);
const API_PREFIX = '/api/v1/flow-monitor';
const FLOW_RUNTIME_URL = String(process.env.FLOW_RUNTIME_URL || 'http://localhost:4021').replace(/\/+$/, '');

const pool = new Pool({
  host: process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
  port: parseInt(process.env.FLOW_ORCHESTRATOR_DB_PORT || '5432', 10),
  database: process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
  user: process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
  password: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
});

app.use(cors());
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, service: 'flow-monitor' });
  } catch (error) {
    console.error('flow-monitor health failed:', error);
    res.status(500).json({ ok: false, service: 'flow-monitor' });
  }
});

function normalizeInstanceStatus(status: unknown): string {
  const raw = String(status || '').toUpperCase();
  if (raw === 'CANCELED') return 'CANCELLED';
  return raw || 'UNKNOWN';
}

function normalizeTaskStatus(status: unknown): string {
  const raw = String(status || '').toUpperCase();
  if (raw === 'DONE') return 'COMPLETED';
  if (raw === 'CANCELED') return 'CANCELLED';
  return raw || 'UNKNOWN';
}

function pagination(query: Request['query']): { page: number; limit: number; offset: number } {
  const page = Math.max(parseInt(String(query.page || '1'), 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(String(query.limit || '20'), 10) || 20, 1), 100);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

app.get(`${API_PREFIX}/instances`, async (req: Request, res: Response) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const {
      flowKey,
      status,
      subjectType,
      subjectId,
      domain,
      q,
    } = req.query as Record<string, string | undefined>;

    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    const add = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (flowKey) where.push(`fi.flow_key = ${add(flowKey)}`);
    if (status) where.push(`UPPER(fi.status) = UPPER(${add(status)})`);
    if (subjectType) where.push(`fi.subject_type = ${add(subjectType)}`);
    if (subjectId) where.push(`fi.subject_id = ${add(subjectId)}`);
    if (domain) where.push(`fs.domain = ${add(domain)}`);
    if (q) {
      const like = `%${q}%`;
      where.push(
        `(fi.id::text ILIKE ${add(like)} OR fi.subject_id ILIKE ${add(like)} OR fi.flow_key ILIKE ${add(like)})`,
      );
    }

    const whereSql = where.join(' AND ');
    const countSql = `
      SELECT COUNT(*)::int AS total
      FROM flow_instances fi
      LEFT JOIN flow_specs fs
        ON fs.key = fi.flow_key AND fs.version = fi.flow_version
      WHERE ${whereSql}
    `;
    const countResult = await pool.query<{ total: number }>(countSql, params);
    const total = countResult.rows[0]?.total ?? 0;

    const listParams = [...params, limit, offset];
    const listSql = `
      SELECT
        fi.id,
        fi.flow_key,
        fi.flow_version,
        fi.subject_type,
        fi.subject_id,
        fi.current_node,
        fi.status,
        fi.org_id,
        fi.region_id,
        fi.district_id,
        fi.runtime_context,
        fi.created_at,
        fi.updated_at,
        fs.name AS flow_name,
        fs.domain,
        (
          SELECT COUNT(*)
          FROM task_instances ti
          WHERE ti.instance_id = fi.id
            AND UPPER(ti.status) IN ('OPEN', 'IN_PROGRESS')
        )::int AS open_jobs
      FROM flow_instances fi
      LEFT JOIN flow_specs fs
        ON fs.key = fi.flow_key AND fs.version = fi.flow_version
      WHERE ${whereSql}
      ORDER BY fi.updated_at DESC
      LIMIT $${params.length + 1}
      OFFSET $${params.length + 2}
    `;
    const result = await pool.query<Record<string, unknown>>(listSql, listParams);
    const items = result.rows.map((row) => ({
      ...row,
      status: normalizeInstanceStatus(row.status),
    }));

    res.json({
      ok: true,
      data: {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(Math.ceil(total / limit), 1),
        },
      },
    });
  } catch (error) {
    console.error('GET /instances failed:', error);
    res.status(500).json({ ok: false, error: 'خطا در دریافت لیست فرایندها' });
  }
});

app.get(`${API_PREFIX}/instances/:instanceId`, async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const instanceResult = await pool.query<Record<string, unknown>>(
      `
      SELECT
        fi.*,
        fs.name AS flow_name,
        fs.domain
      FROM flow_instances fi
      LEFT JOIN flow_specs fs
        ON fs.key = fi.flow_key AND fs.version = fi.flow_version
      WHERE fi.id = $1
      `,
      [instanceId],
    );
    const instance = instanceResult.rows[0];
    if (!instance) {
      res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
      return;
    }

    const tasksResult = await pool.query<Record<string, unknown>>(
      `
      SELECT
        ti.*,
        fi.flow_key,
        fi.subject_type,
        fi.subject_id,
        fs.name AS flow_name
      FROM task_instances ti
      JOIN flow_instances fi ON fi.id = ti.instance_id
      LEFT JOIN flow_specs fs ON fs.key = fi.flow_key AND fs.version = fi.flow_version
      WHERE ti.instance_id = $1
      ORDER BY ti.created_at DESC
      `,
      [instanceId],
    );

    const stateHistoryResult = await pool.query<Record<string, unknown>>(
      `
      SELECT
        id,
        instance_id,
        from_node,
        to_node,
        action,
        actor_user_id AS actor_id,
        actor_role,
        meta AS data,
        changed_at AS created_at
      FROM state_history
      WHERE instance_id = $1
      ORDER BY changed_at DESC
      `,
      [instanceId],
    );
    let history = stateHistoryResult.rows;
    if (history.length === 0) {
      const flowHistoryResult = await pool.query<Record<string, unknown>>(
        `
        SELECT
          id,
          instance_id,
          from_node,
          to_node,
          action,
          actor_id,
          actor_role,
          data,
          created_at
        FROM flow_instance_history
        WHERE instance_id = $1
        ORDER BY created_at DESC
        `,
        [instanceId],
      );
      history = flowHistoryResult.rows;
    }

    res.json({
      ok: true,
      data: {
        ...instance,
        status: normalizeInstanceStatus(instance.status),
        tasks: tasksResult.rows.map((row) => ({
          ...row,
          status: normalizeTaskStatus(row.status),
        })),
        history,
      },
    });
  } catch (error) {
    console.error('GET /instances/:instanceId failed:', error);
    res.status(500).json({ ok: false, error: 'خطا در دریافت جزئیات فرایند' });
  }
});

app.get(`${API_PREFIX}/jobs`, async (req: Request, res: Response) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const {
      assignedRole,
      status,
      instanceId,
      subjectId,
      subjectType,
      flowKey,
      domain,
      q,
    } = req.query as Record<string, string | undefined>;

    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    const add = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (assignedRole) where.push(`ti.assigned_role = ${add(assignedRole)}`);
    if (status) where.push(`UPPER(ti.status) = UPPER(${add(status)})`);
    if (instanceId) where.push(`ti.instance_id = ${add(instanceId)}`);
    if (subjectId) where.push(`fi.subject_id = ${add(subjectId)}`);
    if (subjectType) where.push(`fi.subject_type = ${add(subjectType)}`);
    if (flowKey) where.push(`fi.flow_key = ${add(flowKey)}`);
    if (domain) where.push(`fs.domain = ${add(domain)}`);
    if (q) {
      const like = `%${q}%`;
      where.push(
        `(ti.id::text ILIKE ${add(like)} OR ti.instance_id::text ILIKE ${add(like)} OR fi.subject_id ILIKE ${add(like)} OR fi.flow_key ILIKE ${add(like)})`,
      );
    }

    const whereSql = where.join(' AND ');
    const countSql = `
      SELECT COUNT(*)::int AS total
      FROM task_instances ti
      JOIN flow_instances fi ON fi.id = ti.instance_id
      LEFT JOIN flow_specs fs ON fs.key = fi.flow_key AND fs.version = fi.flow_version
      WHERE ${whereSql}
    `;
    const countResult = await pool.query<{ total: number }>(countSql, params);
    const total = countResult.rows[0]?.total ?? 0;

    const listParams = [...params, limit, offset];
    const listSql = `
      SELECT
        ti.*,
        fi.flow_key,
        fi.subject_type,
        fi.subject_id,
        fi.current_node AS instance_state,
        fs.name AS flow_name,
        fs.domain
      FROM task_instances ti
      JOIN flow_instances fi ON fi.id = ti.instance_id
      LEFT JOIN flow_specs fs ON fs.key = fi.flow_key AND fs.version = fi.flow_version
      WHERE ${whereSql}
      ORDER BY ti.created_at DESC
      LIMIT $${params.length + 1}
      OFFSET $${params.length + 2}
    `;
    const result = await pool.query<Record<string, unknown>>(listSql, listParams);

    res.json({
      ok: true,
      data: {
        items: result.rows.map((row) => ({
          ...row,
          status: normalizeTaskStatus(row.status),
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(Math.ceil(total / limit), 1),
        },
      },
    });
  } catch (error) {
    console.error('GET /jobs failed:', error);
    res.status(500).json({ ok: false, error: 'خطا در دریافت لیست وظایف' });
  }
});

app.get(`${API_PREFIX}/jobs/:jobId`, async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const result = await pool.query<Record<string, unknown>>(
      `
      SELECT
        ti.*,
        fi.flow_key,
        fi.subject_type,
        fi.subject_id,
        fi.current_node AS instance_state,
        fi.runtime_context,
        fs.name AS flow_name
      FROM task_instances ti
      JOIN flow_instances fi ON fi.id = ti.instance_id
      LEFT JOIN flow_specs fs ON fs.key = fi.flow_key AND fs.version = fi.flow_version
      WHERE ti.id = $1
      `,
      [jobId],
    );
    const row = result.rows[0];
    if (!row) {
      res.status(404).json({ ok: false, error: 'وظیفه یافت نشد' });
      return;
    }
    res.json({
      ok: true,
      data: {
        ...row,
        status: normalizeTaskStatus(row.status),
      },
    });
  } catch (error) {
    console.error('GET /jobs/:jobId failed:', error);
    res.status(500).json({ ok: false, error: 'خطا در دریافت جزئیات وظیفه' });
  }
});

app.get(`${API_PREFIX}/stats`, async (_req: Request, res: Response) => {
  try {
    const [instancesByStatus, jobsByStatus, jobsByRole] = await Promise.all([
      pool.query<{ status: string; total: string }>(
        `
        SELECT status, COUNT(*)::text AS total
        FROM flow_instances
        GROUP BY status
        ORDER BY status
        `,
      ),
      pool.query<{ status: string; total: string }>(
        `
        SELECT status, COUNT(*)::text AS total
        FROM task_instances
        GROUP BY status
        ORDER BY status
        `,
      ),
      pool.query<{ assigned_role: string; total: string }>(
        `
        SELECT assigned_role, COUNT(*)::text AS total
        FROM task_instances
        WHERE UPPER(status) IN ('OPEN', 'IN_PROGRESS')
        GROUP BY assigned_role
        ORDER BY assigned_role
        `,
      ),
    ]);
    res.json({
      ok: true,
      data: {
        instancesByStatus: instancesByStatus.rows.map((r) => ({
          status: normalizeInstanceStatus(r.status),
          total: r.total,
        })),
        jobsByStatus: jobsByStatus.rows.map((r) => ({
          status: normalizeTaskStatus(r.status),
          total: r.total,
        })),
        jobsByRole: jobsByRole.rows.map((r) => ({
          assignedRole: r.assigned_role,
          total: r.total,
        })),
      },
    });
  } catch (error) {
    console.error('GET /stats failed:', error);
    res.status(500).json({ ok: false, error: 'خطا در دریافت آمار' });
  }
});

app.get(`${API_PREFIX}/dashboard`, async (_req: Request, res: Response) => {
  try {
    const [
      instancesTotalRes,
      jobsTotalRes,
      activeInstancesRes,
      openJobsRes,
      instancesByStatus,
      jobsByStatus,
      jobsByRole,
      domainsBreakdown,
      flowsBreakdown,
      recentInstances,
    ] = await Promise.all([
      pool.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM flow_instances`),
      pool.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM task_instances`),
      pool.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM flow_instances WHERE UPPER(status) = 'ACTIVE'`),
      pool.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM task_instances WHERE UPPER(status) IN ('OPEN', 'IN_PROGRESS')`,
      ),
      pool.query<{ status: string; total: string }>(
        `SELECT status, COUNT(*)::text AS total FROM flow_instances GROUP BY status ORDER BY status`,
      ),
      pool.query<{ status: string; total: string }>(
        `SELECT status, COUNT(*)::text AS total FROM task_instances GROUP BY status ORDER BY status`,
      ),
      pool.query<{ assigned_role: string; total: string }>(
        `
        SELECT assigned_role, COUNT(*)::text AS total
        FROM task_instances
        WHERE UPPER(status) IN ('OPEN', 'IN_PROGRESS')
        GROUP BY assigned_role
        ORDER BY assigned_role
        `,
      ),
      pool.query<{ domain: string; instances_count: string; open_jobs_count: string }>(
        `
        SELECT
          COALESCE(fs.domain, 'default') AS domain,
          COUNT(DISTINCT fi.id)::text AS instances_count,
          COUNT(ti.id)::text AS open_jobs_count
        FROM flow_instances fi
        LEFT JOIN flow_specs fs
          ON fs.key = fi.flow_key AND fs.version = fi.flow_version
        LEFT JOIN task_instances ti
          ON ti.instance_id = fi.id AND UPPER(ti.status) IN ('OPEN', 'IN_PROGRESS')
        GROUP BY COALESCE(fs.domain, 'default')
        ORDER BY COUNT(DISTINCT fi.id) DESC
        `,
      ),
      pool.query<{ flow_key: string; flow_name: string | null; instances_count: string; open_jobs_count: string }>(
        `
        SELECT
          fi.flow_key,
          MAX(fs.name) AS flow_name,
          COUNT(DISTINCT fi.id)::text AS instances_count,
          COUNT(ti.id)::text AS open_jobs_count
        FROM flow_instances fi
        LEFT JOIN flow_specs fs
          ON fs.key = fi.flow_key AND fs.version = fi.flow_version
        LEFT JOIN task_instances ti
          ON ti.instance_id = fi.id AND UPPER(ti.status) IN ('OPEN', 'IN_PROGRESS')
        GROUP BY fi.flow_key
        ORDER BY COUNT(DISTINCT fi.id) DESC
        LIMIT 20
        `,
      ),
      pool.query<Record<string, unknown>>(
        `
        SELECT
          fi.id,
          fi.flow_key,
          fi.status,
          fi.current_node,
          fi.subject_type,
          fi.subject_id,
          fi.updated_at,
          fs.name AS flow_name
        FROM flow_instances fi
        LEFT JOIN flow_specs fs
          ON fs.key = fi.flow_key AND fs.version = fi.flow_version
        ORDER BY fi.updated_at DESC
        LIMIT 10
        `,
      ),
    ]);

    res.json({
      ok: true,
      data: {
        kpis: {
          totalInstances: Number(instancesTotalRes.rows[0]?.total || 0),
          totalJobs: Number(jobsTotalRes.rows[0]?.total || 0),
          activeInstances: Number(activeInstancesRes.rows[0]?.total || 0),
          openJobs: Number(openJobsRes.rows[0]?.total || 0),
          domainsCount: domainsBreakdown.rows.length,
          flowsCount: flowsBreakdown.rows.length,
        },
        instancesByStatus: instancesByStatus.rows.map((r) => ({
          status: normalizeInstanceStatus(r.status),
          total: Number(r.total),
        })),
        jobsByStatus: jobsByStatus.rows.map((r) => ({
          status: normalizeTaskStatus(r.status),
          total: Number(r.total),
        })),
        jobsByRole: jobsByRole.rows.map((r) => ({
          assignedRole: r.assigned_role,
          total: Number(r.total),
        })),
        byDomain: domainsBreakdown.rows.map((r) => ({
          domain: r.domain,
          instancesCount: Number(r.instances_count),
          openJobsCount: Number(r.open_jobs_count),
        })),
        byFlow: flowsBreakdown.rows.map((r) => ({
          flowKey: r.flow_key,
          flowName: r.flow_name,
          instancesCount: Number(r.instances_count),
          openJobsCount: Number(r.open_jobs_count),
        })),
        recentInstances: recentInstances.rows.map((r) => ({
          ...r,
          status: normalizeInstanceStatus(r.status),
        })),
      },
    });
  } catch (error) {
    console.error('GET /dashboard failed:', error);
    res.status(500).json({ ok: false, error: 'خطا در دریافت داشبورد' });
  }
});

async function proxyToFlowRuntime(req: Request, res: Response, path: string): Promise<void> {
  try {
    const url = `${FLOW_RUNTIME_URL}/api/v1/flow-runtime${path}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const xUserId = req.headers['x-user-id'];
    const xUserRoles = req.headers['x-user-roles'];
    if (xUserId) headers['x-user-id'] = String(xUserId);
    if (xUserRoles) headers['x-user-roles'] = String(xUserRoles);
    const upstream = await fetch(url, {
      method: req.method,
      headers,
      body: req.method === 'GET' ? undefined : JSON.stringify(req.body ?? {}),
    });
    const text = await upstream.text();
    res.status(upstream.status);
    try {
      res.json(JSON.parse(text));
    } catch {
      res.send(text);
    }
  } catch (error) {
    console.error(`Proxy to flow-runtime failed (${path}):`, error);
    res.status(502).json({ ok: false, error: 'خطا در ارتباط با flow-runtime' });
  }
}

app.post(`${API_PREFIX}/instances/:instanceId/cancel`, async (req: Request, res: Response) => {
  await proxyToFlowRuntime(req, res, `/business/instances/${encodeURIComponent(req.params.instanceId)}/cancel`);
});

app.post(`${API_PREFIX}/instances/:instanceId/advance`, async (req: Request, res: Response) => {
  await proxyToFlowRuntime(req, res, `/business/instances/${encodeURIComponent(req.params.instanceId)}/advance`);
});

app.post(`${API_PREFIX}/jobs/:jobId/claim`, async (req: Request, res: Response) => {
  await proxyToFlowRuntime(req, res, `/business/tasks/${encodeURIComponent(req.params.jobId)}/claim`);
});

app.post(`${API_PREFIX}/jobs/:jobId/decide`, async (req: Request, res: Response) => {
  await proxyToFlowRuntime(req, res, `/business/tasks/${encodeURIComponent(req.params.jobId)}/decide`);
});

app.post(`${API_PREFIX}/jobs/:jobId/cancel`, async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const result = await pool.query(
      `
      UPDATE task_instances
      SET status = 'CANCELLED', updated_at = NOW()
      WHERE id = $1 AND UPPER(status) IN ('OPEN', 'IN_PROGRESS')
      RETURNING *
      `,
      [jobId],
    );
    const row = result.rows[0];
    if (!row) {
      res.status(404).json({ ok: false, error: 'وظیفه قابل لغو یافت نشد' });
      return;
    }
    res.json({
      ok: true,
      data: {
        ...row,
        status: normalizeTaskStatus(row.status),
      },
    });
  } catch (error) {
    console.error('POST /jobs/:jobId/cancel failed:', error);
    res.status(500).json({ ok: false, error: 'خطا در لغو وظیفه' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Flow Monitor Service is running on http://localhost:${PORT}`);
  console.log(`   API base: ${API_PREFIX}`);
});
