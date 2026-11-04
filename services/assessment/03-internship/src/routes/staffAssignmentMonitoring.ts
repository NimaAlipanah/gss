/**
 * رصد تخصیص نیروی اداری — جدا از monitoring.ts برای حداقل‌سازی diff روی zone تأییدشده.
 */
import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { buildStaffAssignmentMonitoringScope } from '../lib/internshipMonitoringScope.js';
import {
  buildStaffAssignmentTerritoryTree,
  listStaffAssignmentMonitoringCases,
  queryStaffAssignmentMonitoringAggRows,
  staffAssignmentMonitoringCaseInScope,
} from '../lib/staffAssignmentMonitoringAggregate.js';
import { enrichProvinceTerritoryTracks } from '../lib/monitoringTerritoryPresentation.js';
import { resolveCourseStaffTimelineById } from '../lib/courseStaffWorkflowTimeline.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

router.get('/staff-assignment-cases', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildStaffAssignmentMonitoringScope(req, {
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
    const result = await listStaffAssignmentMonitoringCases({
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
    console.error('GET /hq/monitoring/staff-assignment-cases:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت فهرست تخصیص نیروی اداری' });
  }
});

router.get('/staff-assignment-cases/:profileId/timeline', async (req: AuthenticatedRequest, res) => {
  try {
    const profileId = str(req.params.profileId);
    if (!profileId) {
      return res.status(400).json({ ok: false, message: 'شناسه پروفایل نامعتبر است' });
    }
    const scope = buildStaffAssignmentMonitoringScope(req, {});
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const allowed = await staffAssignmentMonitoringCaseInScope(profileId, scope);
    if (!allowed) {
      return res.status(403).json({ ok: false, message: 'دسترسی به گردش کار این پرونده مجاز نیست' });
    }
    const timeline = await resolveCourseStaffTimelineById(profileId, req);
    if (!timeline) {
      return res.status(404).json({ ok: false, message: 'پروفایل یافت نشد' });
    }
    return res.json({ ok: true, data: timeline });
  } catch (e) {
    console.error('GET /hq/monitoring/staff-assignment-cases/:profileId/timeline:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت گردش کار' });
  }
});

router.get('/staff-assignment-summary', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildStaffAssignmentMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const aggRows = await queryStaffAssignmentMonitoringAggRows(scope);
    const staffAssignmentCases = buildStaffAssignmentTerritoryTree(aggRows);
    await enrichProvinceTerritoryTracks(req, staffAssignmentCases.byProvince, scope.orgToken || undefined);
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
        staffAssignmentCases,
      },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/staff-assignment-summary:', e);
    return res.status(500).json({ ok: false, message: 'خطا در دریافت خلاصه رصد تخصیص نیروی اداری' });
  }
});

export default router;
