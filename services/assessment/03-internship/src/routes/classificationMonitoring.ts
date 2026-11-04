/**
 * رصد کلاس‌بندی — جدا از monitoring.ts برای حداقل‌سازی diff روی zone تأییدشده.
 */
import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { buildClassificationMonitoringScope } from '../lib/internshipMonitoringScope.js';
import {
  buildClassificationTerritoryTree,
  listClassificationMonitoringCases,
  queryClassificationMonitoringAggRows,
} from '../lib/classificationMonitoringAggregate.js';
import { enrichProvinceTerritoryTracks } from '../lib/monitoringTerritoryPresentation.js';
import {
  buildClassificationMonitoringCaseDetail,
  classificationMonitoringCaseInScope,
} from '../lib/classificationMonitoringDetail.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

router.get('/classification-cases', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildClassificationMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const page = Math.max(1, parseInt(str(req.query.page) || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(5, parseInt(str(req.query.pageSize) || '20', 10) || 20));
    const statusQ = str(req.query.status).toLowerCase();
    const currentNodeQ = str(req.query.currentNode);
    const result = await listClassificationMonitoringCases({
      scope,
      page,
      pageSize,
      status: statusQ || null,
      currentNode: currentNodeQ || null,
    });
    return res.json({
      ok: true,
      data: { items: result.items, total: result.total, page, pageSize },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/classification-cases:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت فهرست کلاس‌بندی' });
  }
});

router.get('/classification-cases/:operationalClassId/detail', async (req: AuthenticatedRequest, res) => {
  try {
    const operationalClassId = str(req.params.operationalClassId);
    if (!operationalClassId) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است' });
    }
    const scope = buildClassificationMonitoringScope(req, {});
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const allowed = await classificationMonitoringCaseInScope(operationalClassId, scope);
    if (!allowed) {
      return res.status(403).json({ ok: false, message: 'دسترسی به جزئیات این کلاس مجاز نیست' });
    }
    const detail = await buildClassificationMonitoringCaseDetail(req, operationalClassId);
    if (!detail) {
      return res.status(404).json({ ok: false, message: 'کلاس یافت نشد' });
    }
    return res.json({ ok: true, data: detail });
  } catch (e) {
    console.error('GET /hq/monitoring/classification-cases/:id/detail:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت جزئیات کلاس‌بندی' });
  }
});

router.get('/classification-summary', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildClassificationMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const aggRows = await queryClassificationMonitoringAggRows(scope);
    const classificationCases = buildClassificationTerritoryTree(aggRows);
    await enrichProvinceTerritoryTracks(req, classificationCases.byProvince, scope.orgToken || undefined);
    return res.json({
      ok: true,
      data: {
        generatedAt: new Date().toISOString(),
        scope: {
          actor: scope.actor,
          orgToken: scope.orgToken,
          canGeoFilter: scope.canGeoFilter,
          allowSchoolCodeLookup: scope.allowSchoolCodeLookup,
        },
        classificationCases,
      },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/classification-summary:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت خلاصه رصد کلاس‌بندی' });
  }
});

export default router;
