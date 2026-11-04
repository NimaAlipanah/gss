/**
 * API سازگار با flow-orchestrator برای مهاجرت exam-centers و حذف وابستگی به flow-orchestrator.
 * مسیرها: /api/flowspecs, /api/instances, /api/tasks
 */

import { Router, Request, Response, IRouter } from 'express';
import { flowSpecRepository, flowInstanceRepository, flowInstanceHistoryRepository, taskInstanceRepository } from '../repositories/index.js';
import { startFlow, advanceInstance } from '../actions/index.js';
import { toSnakeCase } from '../utils/toSnakeCase.js';
import { query } from '../db/index.js';
import type { FlowSpecStatus } from '../models/index.js';
import { resolveRuntimeWorkspaceId } from '../utils/resolveRuntimeWorkspaceId.js';

const router: IRouter = Router();
const LEGACY_FLOW_API_MODE = String(process.env.LEGACY_FLOW_API_MODE || 'compat').trim().toLowerCase();
const FLOWSPEC_LIST_CACHE_TTL_MS = Number(process.env.FLOWSPEC_LIST_CACHE_TTL_MS || 60_000);

type FlowSpecListCacheEntry = {
  expiresAt: number;
  payload: { items: unknown[]; pagination: unknown };
};

const flowSpecListMemoryCache = new Map<string, FlowSpecListCacheEntry>();

function wantsIncludeSpec(req: Request): boolean {
  const raw = req.query.includeSpec ?? req.query.include_spec;
  const v = String(Array.isArray(raw) ? raw[0] : raw ?? '')
    .trim()
    .toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function flowSpecListMemoryCacheKey(workspaceId: string, status: string, domain: string, includeSpec: boolean): string {
  return `${workspaceId}|${status}|${domain}|${includeSpec ? 'full' : 'summary'}`;
}

function readFlowSpecListMemoryCache(key: string): FlowSpecListCacheEntry['payload'] | null {
  const hit = flowSpecListMemoryCache.get(key);
  if (!hit || hit.expiresAt <= Date.now()) {
    if (hit) flowSpecListMemoryCache.delete(key);
    return null;
  }
  return hit.payload;
}

function writeFlowSpecListMemoryCache(key: string, payload: FlowSpecListCacheEntry['payload']): void {
  flowSpecListMemoryCache.set(key, { expiresAt: Date.now() + FLOWSPEC_LIST_CACHE_TTL_MS, payload });
}

function markLegacyResponse(req: Request, res: Response): void {
  res.setHeader('X-Flow-Legacy-API', 'true');
  res.setHeader('X-Flow-Legacy-Mode', LEGACY_FLOW_API_MODE || 'compat');
  // HTTP-date per RFC 9110; communicates that legacy endpoints are transitional.
  res.setHeader('Sunset', new Date('2027-01-01T00:00:00Z').toUTCString());
  res.setHeader(
    'Deprecation',
    'true',
  );
  const path = `${req.baseUrl || ''}${req.path || ''}`;
  console.warn(
    `[legacy-flow-api] ${req.method} ${path} ua="${String(req.headers['user-agent'] || '')}" mode=${LEGACY_FLOW_API_MODE || 'compat'}`,
  );
}

router.use((req: Request, res: Response, next) => {
  markLegacyResponse(req, res);
  next();
});

// ---------- GET /flowspecs?key=&status=PUBLISHED ----------
router.get('/flowspecs', async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const { key, status, domain } = req.query;
    if (key && status === 'PUBLISHED') {
      const spec = await flowSpecRepository.findLatestPublished(workspaceId, String(key));
      const items = spec ? [spec.get ? spec.get({ plain: true }) : spec] : [];
      const rows = items.map((r) => toSnakeCase(r));
      return res.json({ items: rows, pagination: { page: 1, limit: 1, total: rows.length, totalPages: rows.length } });
    }
    const domainStr =
      domain !== undefined && domain !== null ? String(Array.isArray(domain) ? domain[0] : domain).trim() : '';
    const statusStr = status != null ? String(Array.isArray(status) ? status[0] : status).trim() : '';
    const includeSpec = wantsIncludeSpec(req);

    if (!includeSpec) {
      const memKey = flowSpecListMemoryCacheKey(workspaceId, statusStr, domainStr, false);
      const memHit = readFlowSpecListMemoryCache(memKey);
      if (memHit) {
        res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=300');
        res.setHeader('X-Flowspec-List-Cache', 'memory-hit');
        return res.json(memHit);
      }

      const {
        cacheGetOrSet,
        flowSpecListRedisCacheKey,
        setHttpCacheHeader,
        shouldBypassHttpCache,
        ttlGeneralHttpCacheSeconds,
      } = await import('../lib/redisHttpCache/index.js');
      const redisKey = flowSpecListRedisCacheKey(workspaceId, statusStr, domainStr);
      const { value: cachedPayload, fromCache } = await cacheGetOrSet(
        redisKey,
        ttlGeneralHttpCacheSeconds(),
        async () => {
          const result = await flowSpecRepository.findAll({
            workspaceId,
            status: (statusStr as FlowSpecStatus) || undefined,
            ...(domainStr ? { domain: domainStr } : {}),
            limit: 100,
            includeSpec: false,
          });
          const items = result.items.map((r) => toSnakeCase(r.get ? r.get({ plain: true }) : r));
          return { items, pagination: result.pagination };
        },
        { bypass: shouldBypassHttpCache(req) },
      );
      writeFlowSpecListMemoryCache(memKey, cachedPayload);
      setHttpCacheHeader(res, fromCache);
      res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=300');
      return res.json(cachedPayload);
    }

    const result = await flowSpecRepository.findAll({
      workspaceId,
      status: (statusStr as FlowSpecStatus) || undefined,
      ...(domainStr ? { domain: domainStr } : {}),
      limit: 100,
      includeSpec: true,
    });
    const rows = result.items.map((r) => toSnakeCase(r.get ? r.get({ plain: true }) : r));
    res.json({ items: rows, pagination: result.pagination });
  } catch (error) {
    console.error('Legacy API GET /flowspecs:', error);
    res.status(500).json({ error: 'خطا در دریافت لیست فلوها' });
  }
});

// ---------- POST /instances (معادل ایجاد نمونه + شروع فلو با حلقه query) ----------
router.post('/instances', async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const { flowKey, flowVersion, subjectType, subjectId, orgId, regionId, districtId, initialContext, actorUserId, actorRole } = req.body;
    if (!flowKey || !subjectType || !subjectId) {
      return res.status(400).json({ error: 'flowKey، subjectType و subjectId الزامی هستند' });
    }
    const result = await startFlow({
      workspaceId,
      flowKey,
      subjectType,
      subjectId,
      orgId: orgId || undefined,
      regionId: regionId || undefined,
      districtId: districtId || undefined,
      initialData: (initialContext as Record<string, unknown>) || undefined,
      userId: actorUserId,
      userRole: actorRole,
    });
    if (!result.success || !result.instance) {
      const code = result.code || 'START_FAILED';
      const statusCode = code === 'INSTANCE_EXISTS' ? 409 : code === 'FLOW_NOT_FOUND' ? 404 : 400;
      return res.status(statusCode).json({ error: result.error, code });
    }
    const row = result.instance.get ? result.instance.get({ plain: true }) : result.instance;
    res.status(201).json(toSnakeCase(row));
  } catch (error) {
    console.error('Legacy API POST /instances:', error);
    res.status(500).json({ error: 'خطا در ایجاد نمونه' });
  }
});

// ---------- GET /instances/:id (instance + tasks + history از state_history) ----------
router.get('/instances/:id', async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const instance = await flowInstanceRepository.findById(req.params.id);
    if (!instance || instance.workspaceId !== workspaceId) {
      return res.status(404).json({ error: 'نمونه یافت نشد' });
    }
    const tasks = await taskInstanceRepository.findByInstanceId(req.params.id);
    let history: unknown[] = [];
    try {
      const histResult = await query(
        'SELECT * FROM state_history WHERE instance_id = $1 ORDER BY changed_at DESC',
        [req.params.id]
      );
      history = histResult.rows || [];
    } catch {
      const hist = await flowInstanceHistoryRepository.findByInstanceId(req.params.id, 50);
      history = hist.map((h) => ({
        from_node: h.fromNode,
        to_node: h.toNode,
        action: h.action,
        actor_user_id: h.actorId,
        actor_role: h.actorRole,
        meta: h.data,
        changed_at: h.createdAt,
      }));
    }
    const instancePlain = instance.get ? instance.get({ plain: true }) : instance;
    const tasksPlain = tasks.map((t) => (t.get ? t.get({ plain: true }) : t));
    res.json({
      ...toSnakeCase(instancePlain),
      tasks: tasksPlain.map((t) => toSnakeCase(t)),
      history,
    });
  } catch (error) {
    console.error('Legacy API GET /instances/:id:', error);
    res.status(500).json({ error: 'خطا در دریافت نمونه' });
  }
});

// ---------- PATCH /instances/:id (ادغام context_data در runtime_context) ----------
router.patch('/instances/:id', async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const { context_data } = req.body;
    const instance = await flowInstanceRepository.findById(req.params.id);
    if (!instance || instance.workspaceId !== workspaceId) {
      return res.status(404).json({ error: 'نمونه یافت نشد' });
    }
    const merged = {
      ...(instance.runtimeContext as Record<string, unknown>),
      ...(context_data || {}),
    };
    await flowInstanceRepository.update(req.params.id, { runtimeContext: merged as object });
    const updated = await flowInstanceRepository.findById(req.params.id);
    const row = updated?.get ? updated.get({ plain: true }) : updated;
    res.json(toSnakeCase(row));
  } catch (error) {
    console.error('Legacy API PATCH /instances/:id:', error);
    res.status(500).json({ error: 'خطا در به‌روزرسانی نمونه' });
  }
});

// ---------- POST /instances/:id/advance ----------
router.post('/instances/:id/advance', async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const { action, payload, comment, actorUserId, actorRole } = req.body;
    const result = await advanceInstance({
      instanceId: req.params.id,
      expectedWorkspaceId: workspaceId,
      action,
      payload,
      comment,
      actorUserId,
      actorRole,
    });
    if (!result.success) {
      const statusCode = result.code === 'NOT_FOUND' ? 404 : result.code === 'QUERY_TASK_INVALID' ? 400 : 400;
      return res.status(statusCode).json({ error: result.error, code: result.code });
    }
    res.json({
      message: 'انتقال انجام شد',
      instance: result.instance ? toSnakeCase(result.instance) : undefined,
      previousNode: result.previousNode,
      newNode: result.newNode,
    });
  } catch (error) {
    console.error('Legacy API POST /instances/:id/advance:', error);
    res.status(500).json({ error: 'خطا در انتقال وضعیت' });
  }
});

// ---------- POST /tasks/:id/decide ----------
router.post('/tasks/:id/decide', async (req: Request, res: Response) => {
  try {
    const { decision, comment, payload, actorUserId, actorRole } = req.body;
    if (!decision) {
      return res.status(400).json({ error: 'decision الزامی است' });
    }
    const task = await taskInstanceRepository.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'وظیفه یافت نشد' });
    }
    if (task.status !== 'OPEN' && task.status !== 'IN_PROGRESS') {
      return res.status(400).json({ error: 'وظیفه قبلاً انجام شده است' });
    }
    await taskInstanceRepository.update(req.params.id, {
      status: 'COMPLETED',
      decision: JSON.stringify({ decision, comment, payload, actorUserId, actorRole }),
      comment: comment ?? undefined,
    });
    const updated = await taskInstanceRepository.findById(req.params.id);
    const row = updated?.get ? updated.get({ plain: true }) : updated;
    res.json({ message: 'تصمیم ثبت شد', task: toSnakeCase(row) });
  } catch (error) {
    console.error('Legacy API POST /tasks/:id/decide:', error);
    res.status(500).json({ error: 'خطا در ثبت تصمیم' });
  }
});

export default router;
