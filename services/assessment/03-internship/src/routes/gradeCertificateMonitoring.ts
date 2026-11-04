import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { buildGradeCertificateMonitoringScope } from '../lib/internshipMonitoringScope.js';
import {
  buildGradeCertificateMonitoringCaseDetail,
  buildGradeCertificateTerritoryTree,
  gradeCertificateCaseInScope,
  listGradeCertificateMonitoringCases,
  queryGradeCertificateMonitoringAggRows,
} from '../lib/gradeCertificateMonitoringAggregate.js';
import { enrichProvinceTerritoryTracks } from '../lib/monitoringTerritoryPresentation.js';
import { resolveClassGradeTimelineByOperationalClassId } from '../lib/classGradeWorkflowTimeline.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

router.get('/grade-certificate-cases', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildGradeCertificateMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const page = Math.max(1, parseInt(str(req.query.page) || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(5, parseInt(str(req.query.pageSize) || '20', 10) || 20));
    const result = await listGradeCertificateMonitoringCases({
      scope,
      page,
      pageSize,
      schoolKey: str(req.query.schoolKey) || null,
      workflowStatus: str(req.query.workflowStatus) || null,
    });
    return res.json({
      ok: true,
      data: { items: result.items, total: result.total, page, pageSize },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/grade-certificate-cases:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت فهرست نمرات/گواهی' });
  }
});

router.get('/grade-certificate-cases/:operationalClassId/detail', async (req, res) => {
  try {
    const operationalClassId = str(req.params.operationalClassId);
    if (!operationalClassId) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است' });
    }
    const scope = buildGradeCertificateMonitoringScope(req, {});
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const allowed = await gradeCertificateCaseInScope(operationalClassId, scope);
    if (!allowed) {
      return res.status(403).json({ ok: false, message: 'دسترسی به جزئیات این کلاس مجاز نیست' });
    }
    const detail = await buildGradeCertificateMonitoringCaseDetail(operationalClassId);
    if (!detail) {
      return res.status(404).json({ ok: false, message: 'کلاس یافت نشد' });
    }
    return res.json({ ok: true, data: detail });
  } catch (e) {
    console.error('GET /hq/monitoring/grade-certificate-cases/:id/detail:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت جزئیات نمرات/گواهی' });
  }
});

router.get('/grade-certificate-cases/:operationalClassId/timeline', async (req: AuthenticatedRequest, res) => {
  try {
    const operationalClassId = str(req.params.operationalClassId);
    if (!operationalClassId) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است' });
    }
    const scope = buildGradeCertificateMonitoringScope(req, {});
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const allowed = await gradeCertificateCaseInScope(operationalClassId, scope);
    if (!allowed) {
      return res.status(403).json({ ok: false, message: 'دسترسی به گردش کار این پرونده مجاز نیست' });
    }
    const timeline = await resolveClassGradeTimelineByOperationalClassId(operationalClassId, req);
    if (!timeline) {
      return res.status(404).json({ ok: false, message: 'کلاس یافت نشد' });
    }
    return res.json({ ok: true, data: timeline });
  } catch (e) {
    console.error('GET /hq/monitoring/grade-certificate-cases/:id/timeline:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت گردش کار' });
  }
});

router.get('/grade-certificate-summary', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildGradeCertificateMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const aggRows = await queryGradeCertificateMonitoringAggRows(scope);
    const gradeCertificateCases = buildGradeCertificateTerritoryTree(aggRows);
    await enrichProvinceTerritoryTracks(req, gradeCertificateCases.byProvince, scope.orgToken || undefined);
    return res.json({
      ok: true,
      data: {
        generatedAt: new Date().toISOString(),
        scope: {
          actor: scope.actor,
          orgToken: scope.orgToken,
          canGeoFilter: scope.canGeoFilter,
        },
        gradeCertificateCases,
      },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/grade-certificate-summary:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت خلاصه نمرات/گواهی' });
  }
});

export default router;
