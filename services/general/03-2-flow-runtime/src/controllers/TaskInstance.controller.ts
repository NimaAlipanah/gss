import { Request, Response } from 'express';
import { getMyTasks, claimTask } from '../actions/index.js';
import { taskInstanceRepository } from '../repositories/index.js';
import { resolveRuntimeWorkspaceIdForHttp } from '../utils/resolveRuntimeWorkspaceId.js';
import { resolveFlowRoleFromIam } from '../utils/resolveFlowRoleFromIam.js';

export class TaskInstanceController {
  async getMyTasks(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const reqWithUser = req as Request & { user?: { id: string; roles?: string[] } };
      const headerUserId = reqWithUser.user?.id;
      const headerUserRole = reqWithUser.user?.roles?.[0];
      const { userRole: queryRole, userId: queryUserId, orgId, regionId, districtId, flowKey, status } = req.query;
      const rawRole = (headerUserRole as string) || (queryRole as string);
      const userRole = rawRole
        ? await resolveFlowRoleFromIam(workspaceId, rawRole, flowKey as string | undefined)
        : '';
      const userId = (headerUserId as string) || (queryUserId as string);

      if (!userRole) {
        res.status(400).json({ ok: false, error: 'userRole الزامی است' });
        return;
      }

      const result = await getMyTasks({
        workspaceId,
        userRole,
        userId,
        orgId: orgId as string,
        regionId: regionId as string,
        districtId: districtId as string,
        flowKey: flowKey as string,
        status: status as string,
      });

      if (!result.success) {
        res.status(400).json({ ok: false, error: result.error });
        return;
      }

      res.json({
        ok: true,
        data: result.tasks,
      });
    } catch (error) {
      console.error('Error fetching tasks:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت تسک‌ها' });
    }
  }

  async claim(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { taskId } = req.params;
      const reqWithUser = req as Request & { user?: { id: string } };
      const userId = reqWithUser.user?.id ?? req.body?.userId;
      if (!userId) {
        res.status(400).json({ ok: false, error: 'شناسه کاربر یافت نشد. درخواست باید از طریق Gateway ارسال شود.' });
        return;
      }

      const taskWithInst = await taskInstanceRepository.findByIdWithInstance(taskId);
      const inst = taskWithInst && (taskWithInst as { flowInstance?: { workspaceId?: string } }).flowInstance;
      if (!taskWithInst || !inst || inst.workspaceId !== workspaceId) {
        res.status(404).json({ ok: false, error: 'وظیفه یافت نشد' });
        return;
      }

      const result = await claimTask({ taskId, userId });

      if (!result.success) {
        res.status(400).json({ 
          ok: false, 
          error: result.error 
        });
        return;
      }

      res.json({ ok: true, data: result.task });
    } catch (error) {
      console.error('Error claiming task:', error);
      res.status(500).json({ ok: false, error: 'خطا در گرفتن تسک' });
    }
  }

  /** ثبت تصمیم روی تسک برای مسیرهای بیزینسی (سازگار با مصرف‌کننده‌های قدیمی) */
  async decide(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { taskId } = req.params;
      const { decision, comment, payload, actorUserId, actorRole } = req.body ?? {};
      if (!decision || typeof decision !== 'string') {
        res.status(400).json({ ok: false, error: 'decision الزامی است' });
        return;
      }
      const task = await taskInstanceRepository.findByIdWithInstance(taskId);
      const inst = task && (task as { flowInstance?: { workspaceId?: string } }).flowInstance;
      if (!task || !inst || inst.workspaceId !== workspaceId) {
        res.status(404).json({ ok: false, error: 'وظیفه یافت نشد' });
        return;
      }
      if (task.status !== 'OPEN' && task.status !== 'IN_PROGRESS') {
        res.status(400).json({ ok: false, error: 'وظیفه قبلاً انجام شده است' });
        return;
      }
      await taskInstanceRepository.update(taskId, {
        status: 'COMPLETED',
        decision: JSON.stringify({ decision, comment, payload, actorUserId, actorRole }),
        comment: typeof comment === 'string' ? comment : undefined,
      });
      const updated = await taskInstanceRepository.findById(taskId);
      const plain = updated && typeof (updated as { get?: unknown }).get === 'function'
        ? (updated as { get: (opts: { plain: boolean }) => unknown }).get({ plain: true })
        : updated;
      res.json({
        ok: true,
        data: plain,
      });
    } catch (error) {
      console.error('Error deciding task:', error);
      res.status(500).json({ ok: false, error: 'خطا در ثبت تصمیم تسک' });
    }
  }
}

export default new TaskInstanceController();
