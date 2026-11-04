import { Request, Response, Router } from 'express';
import { getFlowInstance } from '../actions/flowInstance/GetFlowInstance.action.js';
import { parentReturnToSchoolReviewAfterStaleEdit } from '../actions/flowInstance/ParentReturnToSchoolReviewAfterStaleEdit.action.js';
import flowInstanceRepository from '../repositories/FlowInstance.repository.js';
import {
  getDefaultWorkspaceId,
  resolveRuntimeWorkspaceId,
} from '../utils/resolveRuntimeWorkspaceId.js';
import {
  PREREG_SHAHED_SCORING_FORM_KEY,
  upsertPublishedFormScoringExtension,
} from '../actions/formSpec/UpsertPublishedFormScoringExtension.action.js';
import { invalidatePreregShahedScoringAppConfigCache } from '../utils/resolveEffectivePreregShahedScoringSpec.js';

const router = Router();

function requireInternalSecret(req: Request, res: Response, next: () => void): void {
  const expected = (process.env.FLOW_RUNTIME_INTERNAL_SECRET || '').trim();
  const got = String(req.headers['x-internal-secret'] || '').trim();
  if (!expected || got !== expected) {
    res.status(403).json({ ok: false, error: 'Forbidden' });
    return;
  }
  next();
}

/**
 * فهرست نمونه‌های فلو با فیلتر (فقط سرویس‌های داخلی با همان secret).
 * GET /instances?flowKeys=pre_registration.grade_01,...&regionId=&districtId=&subjectType=&page=1&limit=50
 */
router.get('/instances', requireInternalSecret, async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const flowKeysRaw = String(req.query.flowKeys || '').trim();
    const flowKeysIn = flowKeysRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (flowKeysIn.length === 0) {
      res.status(400).json({ ok: false, error: 'flowKeys الزامی است (حداقل یک کلید فلو)' });
      return;
    }
    const regionId = String(req.query.regionId || '').trim() || undefined;
    const districtId = String(req.query.districtId || '').trim() || undefined;
    const subjectType = String(req.query.subjectType || '').trim() || undefined;
    const subjectIdExact = String(req.query.subjectId || '').trim() || undefined;
    const subjectIdPrefix = String(req.query.subjectIdPrefix || '').trim() || undefined;
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));

    const { items, pagination } = await flowInstanceRepository.findAll({
      workspaceId,
      flowKeysIn,
      regionId,
      districtId,
      subjectType,
      subjectIdExact,
      page,
      limit,
    });

    let rows = items;
    if (subjectIdPrefix) {
      rows = rows.filter((r) => String(r.subjectId || '').startsWith(subjectIdPrefix));
    }

    res.json({
      ok: true,
      data: {
        items: rows.map((r) => ({
          id: r.id,
          flowKey: r.flowKey,
          flowVersion: r.flowVersion,
          subjectType: r.subjectType,
          subjectId: r.subjectId,
          currentNode: r.currentNode,
          status: r.status,
          regionId: r.regionId,
          districtId: r.districtId,
          orgId: r.orgId,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        })),
        pagination: subjectIdPrefix
          ? { ...pagination, total: rows.length, totalPages: 1 }
          : pagination,
      },
    });
  } catch (e) {
    console.error('internal-flow GET /instances:', e);
    res.status(500).json({ ok: false, error: 'خطا در فهرست نمونه‌ها' });
  }
});

/** تایم‌لاین فقط‌خواندنی برای سرویس‌های داخلی (مثلاً رصد پیش‌ثبت‌نام) — بدون runtime_context کامل */
router.get('/instances/:instanceId/timeline', requireInternalSecret, async (req: Request, res: Response) => {
  try {
    const instanceId = String(req.params.instanceId || '').trim();
    if (!instanceId) {
      res.status(400).json({ ok: false, error: 'instanceId الزامی است' });
      return;
    }
    const result = await getFlowInstance({ instanceId, includeHistory: true, historyLimit: 100 });
    if (!result.found || !result.instance) {
      res.status(404).json({ ok: false, error: 'نمونه یافت نشد' });
      return;
    }
    const hist = (result.history || []).map((h) => ({
      id: h.id,
      fromNode: h.fromNode,
      toNode: h.toNode,
      action: h.action,
      actorId: h.actorId,
      actorRole: h.actorRole,
      data: h.data,
      createdAt: h.createdAt,
    }));
    res.json({
      ok: true,
      data: {
        instanceId: result.instance.id,
        flowKey: result.instance.flowKey,
        flowVersion: result.instance.flowVersion,
        status: result.instance.status,
        currentNode: result.instance.currentNode,
        currentNodeInfo: result.currentNodeInfo,
        history: hist,
      },
    });
  } catch (e) {
    console.error('internal-flow GET /instances/:instanceId/timeline:', e);
    res.status(500).json({ ok: false, error: 'خطا در تایم‌لاین' });
  }
});

/**
 * جاب/اسweep پیش‌ثبت‌نام: بازگردانی فلو به school_manager_review (تراکنش داخل اکشن).
 * POST /instances/:instanceId/parent-return-to-school-review-after-stale-edit
 */
router.post(
  '/instances/:instanceId/parent-return-to-school-review-after-stale-edit',
  requireInternalSecret,
  async (req: Request, res: Response) => {
    try {
      const instanceId = String(req.params.instanceId || '').trim();
      if (!instanceId) {
        res.status(400).json({ ok: false, error: 'instanceId الزامی است' });
        return;
      }
      let workspaceId: string;
      try {
        workspaceId = await resolveRuntimeWorkspaceId(req);
      } catch {
        workspaceId = await getDefaultWorkspaceId();
      }
      const body = (req.body ?? {}) as {
        userId?: string;
        actorRole?: string;
        reason?: string;
        formDataOverride?: Record<string, unknown> | null;
      };
      const result = await parentReturnToSchoolReviewAfterStaleEdit({
        instanceId,
        expectedWorkspaceId: workspaceId,
        userId: typeof body.userId === 'string' ? body.userId : 'system:prereg-stale-return',
        actorRole: typeof body.actorRole === 'string' ? body.actorRole : 'SYSTEM',
        reason: typeof body.reason === 'string' ? body.reason : undefined,
        formDataOverride:
          body.formDataOverride && typeof body.formDataOverride === 'object'
            ? body.formDataOverride
            : body.formDataOverride === null
              ? null
              : undefined,
      });
      if (!result.success) {
        const statusCode =
          result.code === 'INSTANCE_NOT_FOUND'
            ? 404
            : result.code === 'INSTANCE_NOT_ACTIVE' ||
                result.code === 'FLOW_SPEC_NOT_FOUND' ||
                result.code === 'SCHOOL_REVIEW_NODE_NOT_FOUND' ||
                result.code === 'NOT_IN_PARENT_EDIT_AFTER_SUBMIT' ||
                result.code === 'INVALID_FORM_DATA_OVERRIDE'
              ? 409
              : 400;
        res.status(statusCode).json({ ok: false, error: result.error, code: result.code });
        return;
      }
      res.json({
        ok: true,
        data: {
          instanceId,
          currentNode: result.currentNode,
          fromNode: result.fromNode ?? null,
          formDataSource: result.formDataSource,
          noop: Boolean(result.noop),
        },
      });
    } catch (e) {
      console.error('internal-flow POST parent-return-to-school-review-after-stale-edit:', e);
      res.status(500).json({ ok: false, error: 'خطا در بازگردانی فلو به کارتابل مدرسه' });
    }
  },
);

router.delete('/instances/:instanceId', requireInternalSecret, async (req: Request, res: Response) => {
  try {
    const instanceId = String(req.params.instanceId || '').trim();
    if (!instanceId) {
      res.status(400).json({ ok: false, error: 'instanceId الزامی است' });
      return;
    }
    const ok = await flowInstanceRepository.hardDeleteById(instanceId);
    if (!ok) {
      res.status(404).json({ ok: false, error: 'نمونه یافت نشد' });
      return;
    }
    res.json({ ok: true, data: { deleted: true, instanceId } });
  } catch (e) {
    console.error('internal-flow DELETE /instances:', e);
    res.status(500).json({ ok: false, error: 'خطا در حذف نمونه' });
  }
});

/**
 * به‌روزرسانی extensions.formScoring / shahedScoring روی آخرین فرم PUBLISHED (ستاد / پیش‌ثبت‌نام).
 * PUT /form-specs/scoring-extension  body: { formKey?, spec }
 */
router.put('/form-specs/scoring-extension', requireInternalSecret, async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const formKey = String(req.body?.formKey ?? PREREG_SHAHED_SCORING_FORM_KEY).trim();
    const flowKey = String(req.body?.flowKey ?? '').trim() || undefined;
    const scoringSpec = req.body?.spec ?? req.body?.data?.spec;
    const result = await upsertPublishedFormScoringExtension({
      workspaceId,
      formKey,
      flowKey,
      scoringSpec,
    });
    if (!result.success) {
      res.status(result.error === 'فرم منتشرشده یافت نشد' ? 404 : 400).json({
        ok: false,
        message: result.error,
      });
      return;
    }
    res.json({
      ok: true,
      data: { formKey, formSpecId: result.formSpecId },
      serverNowIso: new Date().toISOString(),
    });
  } catch (e) {
    console.error('internal-flow PUT /form-specs/scoring-extension:', e);
    res.status(500).json({ ok: false, error: 'خطا در به‌روزرسانی اسپک فرم' });
  }
});

/** باطل کردن کش اسپک app_config پس از ذخیره HQ */
router.post('/scoring-spec-cache/invalidate', requireInternalSecret, (req: Request, res: Response) => {
  const flowKey = String(req.body?.flowKey ?? '').trim() || undefined;
  invalidatePreregShahedScoringAppConfigCache(flowKey);
  res.json({ ok: true, flowKey: flowKey ?? null });
});

export default router;
