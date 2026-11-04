import { Request, Response } from 'express';
import { resolveRuntimeWorkspaceIdForHttp } from '../utils/resolveRuntimeWorkspaceId.js';
import {
  startFlow,
  getFlowInstance,
  getInitialForm,
  submitForm,
  saveDraft,
  advanceInstance,
  getInstancesBySubject,
  getInstancesForGuardian,
  getPublishedFlowSpec,
  revertParentWizardStep as revertParentWizardStepAction,
  parentRetryAfterSchoolReject as parentRetryAfterSchoolRejectAction,
  parentRecallToPreviewBeforeSchoolReview as parentRecallToPreviewBeforeSchoolReviewAction,
  parentReturnToSchoolReviewAfterStaleEdit as parentReturnToSchoolReviewAfterStaleEditAction,
  ensureHumanTaskForInstance,
} from '../actions/index.js';
import { FlowInstanceHistory } from '../models/index.js';
import { flowInstanceHistoryRepository, flowInstanceRepository, taskInstanceRepository } from '../repositories/index.js';

export class FlowInstanceController {
  async start(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { flowKey } = req.params;
      const { 
        subjectType, 
        subjectId, 
        orgId, 
        regionId, 
        districtId,
        initialData,
        userId,
        userRole 
      } = req.body;

      const result = await startFlow({
        workspaceId,
        flowKey,
        subjectType,
        subjectId,
        orgId,
        regionId,
        districtId,
        initialData,
        userId,
        userRole,
      });

      if (!result.success) {
        const statusCode = result.code === 'INSTANCE_EXISTS' ? 409 : 
                          result.code === 'FLOW_NOT_FOUND' ? 404 : 400;
        res.status(statusCode).json({
          ok: false,
          error: result.error,
          code: result.code,
          existingInstanceId: result.existingInstanceId,
        });
        return;
      }

      res.status(201).json({
        ok: true,
        data: {
          instanceId: result.instance!.id,
          workspaceId: result.instance!.workspaceId,
          flowKey: result.instance!.flowKey,
          flowVersion: result.instance!.flowVersion,
          currentNode: result.instance!.currentNode,
          status: result.instance!.status,
        }
      });
    } catch (error) {
      console.error('Error starting flow:', error);
      res.status(500).json({ ok: false, error: 'خطا در شروع فرایند' });
    }
  }

  async getInitialForm(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { flowKey } = req.params;
      const result = await getInitialForm({ workspaceId, flowKey });
      res.json({
        ok: true,
        data: { formKey: result.formKey, formVersion: result.formVersion },
      });
    } catch (error) {
      console.error('Error getting initial form:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت اطلاعات فرم اولیه فلو' });
    }
  }

  /** آخرین نسخهٔ منتشرشدهٔ فلو (برای UI مثل گام‌ویزارد میکروفرانت) */
  async getPublishedSpec(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { flowKey } = req.params;
      const {
        cacheGetOrSet,
        flowSpecRedisCacheKey,
        setHttpCacheHeader,
        shouldBypassHttpCache,
        ttlGeneralHttpCacheSeconds,
      } = await import('../lib/redisHttpCache/index.js');
      const cacheKey = flowSpecRedisCacheKey(workspaceId, flowKey);
      const { value: result, fromCache } = await cacheGetOrSet(
        cacheKey,
        ttlGeneralHttpCacheSeconds(),
        () => getPublishedFlowSpec(flowKey, workspaceId),
        { bypass: shouldBypassHttpCache(req) },
      );
      if (!result.ok) {
        res.status(404).json({
          ok: false,
          error: 'فلو منتشرشده یافت نشد',
          code: result.code,
        });
        return;
      }
      setHttpCacheHeader(res, fromCache);
      res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=300');
      res.json({ ok: true, data: result.data });
    } catch (error) {
      console.error('Error fetching published flow spec:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت تعریف فلو' });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      
      const result = await getFlowInstance({ instanceId, includeHistory: true });

      if (!result.found || !result.instance || result.instance.workspaceId !== workspaceId) {
        res.status(404).json({ 
          ok: false, 
          error: 'فرایند یافت نشد',
          code: 'INSTANCE_NOT_FOUND'
        });
        return;
      }

      res.json({
        ok: true,
        data: {
          id: result.instance!.id,
          workspaceId: result.instance!.workspaceId,
          flowKey: result.instance!.flowKey,
          flowVersion: result.instance!.flowVersion,
          flowName: result.flowSpec?.name,
          subjectType: result.instance!.subjectType,
          subjectId: result.instance!.subjectId,
          currentNode: result.instance!.currentNode,
          currentNodeInfo: result.currentNodeInfo,
          status: result.instance!.status,
          runtimeContext: result.instance!.runtimeContext,
          orgId: result.instance!.orgId,
          regionId: result.instance!.regionId,
          districtId: result.instance!.districtId,
          createdAt: result.instance!.createdAt,
          updatedAt: result.instance!.updatedAt,
          history: result.history,
        }
      });
    } catch (error) {
      console.error('Error fetching instance:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت وضعیت فرایند' });
    }
  }

  /**
   * کارتابل منطقه: درخواست‌های ظرفیت (فلو پیش‌ثبت‌نام) در نود فعلی مناسب نقش.
   */
  async getCapacityInbox(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const lane = String(req.query.lane || '').toUpperCase();
      const scopePath = String(req.query.reviewerScopePath || '').trim();
      if (!['EDUCATION', 'PARTICIPATION', 'PLANNING'].includes(lane)) {
        res.status(400).json({ ok: false, error: 'lane باید EDUCATION|PARTICIPATION|PLANNING باشد' });
        return;
      }
      if (!scopePath) {
        res.status(400).json({ ok: false, error: 'reviewerScopePath الزامی است' });
        return;
      }
      const items = await flowInstanceRepository.findPreRegistrationCapacityInbox({
        workspaceId,
        lane: lane as 'EDUCATION' | 'PARTICIPATION' | 'PLANNING',
        reviewerScopePath: scopePath,
      });
      res.json({
        ok: true,
        data: { items },
      });
    } catch (error) {
      console.error('Error fetching capacity inbox:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت کارتابل ظرفیت' });
    }
  }

  /** گزارش وضعیت درخواست‌های ظرفیت در محدودهٔ سازمانی کارشناس (منطقه یا استان) + تاریخچهٔ اقدامات */
  async getCapacityScopeReport(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const lane = String(req.query.lane || '').toUpperCase();
      const scopePath = String(req.query.reviewerScopePath || '').trim();
      if (!['EDUCATION', 'PARTICIPATION', 'PLANNING'].includes(lane)) {
        res.status(400).json({ ok: false, error: 'lane باید EDUCATION|PARTICIPATION|PLANNING باشد' });
        return;
      }
      if (!scopePath) {
        res.status(400).json({ ok: false, error: 'reviewerScopePath الزامی است' });
        return;
      }
      const instances = await flowInstanceRepository.findPreRegistrationCapacityScopeReport({
        workspaceId,
        lane: lane as 'EDUCATION' | 'PARTICIPATION' | 'PLANNING',
        reviewerScopePath: scopePath,
      });
      const ids = instances.map((i) => i.id);
      const historyRows = await flowInstanceHistoryRepository.findByInstanceIds(ids);
      const historyByInstance = new Map<string, FlowInstanceHistory[]>();
      for (const h of historyRows) {
        const hid = h.instanceId;
        if (!historyByInstance.has(hid)) historyByInstance.set(hid, []);
        historyByInstance.get(hid)!.push(h);
      }

      const items = instances.map((inst) => {
        const plain = inst.get({ plain: true }) as unknown as Record<string, unknown>;
        const hist = historyByInstance.get(inst.id) || [];
        return {
          ...plain,
          history: hist.map((h) => ({
            id: h.id,
            instanceId: h.instanceId,
            fromNode: h.fromNode,
            toNode: h.toNode,
            action: h.action,
            actorId: h.actorId,
            actorRole: h.actorRole,
            data: h.data,
            createdAt: h.createdAt,
          })),
        };
      });

      res.json({
        ok: true,
        data: { items, lane },
      });
    } catch (error) {
      console.error('Error fetching capacity scope report:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت گزارش وضعیت ظرفیت' });
    }
  }

  async getBySubject(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { subjectType, subjectId } = req.params;
      const { flowKey, status } = req.query;

      const result = await getInstancesBySubject({
        workspaceId,
        subjectType,
        subjectId,
        flowKey: flowKey as string,
        status: status as string,
      });

      res.json({
        ok: true,
        data: result.instances,
      });
    } catch (error) {
      console.error('Error fetching instances by subject:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت فرایندها' });
    }
  }

  /** لیست نمونه‌های پیش‌ثبت‌نام والد (چند فرزند / چند فلو) */
  async getForGuardian(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { guardianId } = req.params;
      const raw = req.query.flowKeys;
      const flowKeys =
        typeof raw === 'string' && raw.trim()
          ? raw
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;

      const result = await getInstancesForGuardian({
        workspaceId,
        guardianRowId: guardianId,
        flowKeys,
      });

      res.json({
        ok: true,
        data: result.instances,
      });
    } catch (error) {
      console.error('Error fetching instances for guardian:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت فرایندهای والد' });
    }
  }

  async submitForm(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const { formData, decision, userId, userRole, comment, skipValidation } = req.body;

      const result = await submitForm({
        instanceId,
        expectedWorkspaceId: workspaceId,
        formData,
        decision,
        userId,
        userRole,
        comment,
        skipValidation,
      });

      if (!result.success) {
        const statusCode = result.code === 'VALIDATION_ERROR' ? 400 : 
                          result.code === 'INSTANCE_NOT_FOUND' ? 404 : 400;
        res.status(statusCode).json({
          ok: false,
          error: result.error,
          code: result.code,
          validationErrors: result.validationErrors,
        });
        return;
      }

      res.json({
        ok: true,
        data: {
          instanceId,
          previousNode: result.previousNode,
          currentNode: result.currentNode,
          status: result.status,
          decision: result.decision,
        }
      });
    } catch (error) {
      console.error('Error submitting form:', error);
      res.status(500).json({ ok: false, error: 'خطا در ثبت فرم' });
    }
  }

  async saveDraft(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const { formData, userId } = req.body;

      const result = await saveDraft({
        instanceId,
        expectedWorkspaceId: workspaceId,
        formData,
        userId,
      });

      if (!result.success) {
        res.status(404).json({ ok: false, error: result.error });
        return;
      }

      res.json({
        ok: true,
        data: { instanceId, savedAt: result.savedAt }
      });
    } catch (error) {
      console.error('Error saving draft:', error);
      res.status(500).json({ ok: false, error: 'خطا در ذخیره پیش‌نویس' });
    }
  }

  /** سازگاری برای مصرف‌کننده‌های بیزینسی: ادغام context جزئی در runtimeContext */
  async patchContext(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const contextData = (req.body?.context_data ?? req.body?.contextData ?? {}) as Record<string, unknown>;
      const instance = await flowInstanceRepository.findById(instanceId);
      if (!instance || instance.workspaceId !== workspaceId) {
        res.status(404).json({ ok: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' });
        return;
      }
      const merged = {
        ...((instance.runtimeContext as Record<string, unknown>) || {}),
        ...contextData,
      };
      await flowInstanceRepository.update(instanceId, {
        runtimeContext: merged as object,
      });
      const updated = await flowInstanceRepository.findById(instanceId);
      const plain = updated && typeof (updated as { get?: unknown }).get === 'function'
        ? (updated as { get: (opts: { plain: boolean }) => unknown }).get({ plain: true })
        : updated;
      res.json({
        ok: true,
        data: plain,
      });
    } catch (error) {
      console.error('Error patching instance context:', error);
      res.status(500).json({ ok: false, error: 'خطا در به‌روزرسانی context فرایند' });
    }
  }

  /** پیشروی عمومی فرایند برای مصرف‌کننده‌های بیزینسی (action/payload) */
  async advance(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const { action, payload, comment, actorUserId, actorRole } = req.body ?? {};
      const result = await advanceInstance({
        instanceId,
        expectedWorkspaceId: workspaceId,
        action: typeof action === 'string' ? action : undefined,
        payload: payload && typeof payload === 'object' ? payload : undefined,
        comment: typeof comment === 'string' ? comment : undefined,
        actorUserId: typeof actorUserId === 'string' ? actorUserId : undefined,
        actorRole: typeof actorRole === 'string' ? actorRole : undefined,
      });
      if (!result.success) {
        const statusCode = result.code === 'NOT_FOUND' ? 404 : result.code === 'QUERY_TASK_INVALID' ? 400 : 400;
        res.status(statusCode).json({
          ok: false,
          error: result.error,
          code: result.code,
        });
        return;
      }
      res.json({
        ok: true,
        data: {
          instance: result.instance,
          previousNode: result.previousNode,
          newNode: result.newNode,
        },
      });
    } catch (error) {
      console.error('Error advancing instance:', error);
      res.status(500).json({ ok: false, error: 'خطا در پیشروی فرایند' });
    }
  }

  /** پمپ نودهای میانی و ساخت/باز کردن task کارتابل برای نود انسانی فعلی */
  async ensureHumanTask(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const result = await ensureHumanTaskForInstance({
        instanceId,
        expectedWorkspaceId: workspaceId,
      });
      if (!result.success) {
        const statusCode = result.code === 'NOT_FOUND' ? 404 : 400;
        res.status(statusCode).json({ ok: false, error: result.error, code: result.code });
        return;
      }
      res.json({ ok: true, data: result });
    } catch (error) {
      console.error('Error ensuring human task:', error);
      res.status(500).json({ ok: false, error: 'خطا در اطمینان از task کارتابل' });
    }
  }

  /** لغو نمونهٔ فلو برای بیزینس‌ها (جایگزین flow-admin از دید کلاینت) */
  async cancel(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const { reason, actorUserId, actorRole } = (req.body ?? {}) as {
        reason?: string;
        actorUserId?: string;
        actorRole?: string;
      };
      const instance = await flowInstanceRepository.findById(instanceId);
      if (!instance || instance.workspaceId !== workspaceId) {
        res.status(404).json({ ok: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' });
        return;
      }
      if (instance.status === 'CANCELLED') {
        res.json({
          ok: true,
          data: { instanceId, status: 'CANCELLED', alreadyCancelled: true },
        });
        return;
      }

      await flowInstanceRepository.cancel(instanceId);

      const tasks = await taskInstanceRepository.findByInstanceId(instanceId);
      const cancellable = tasks.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS');
      await Promise.all(cancellable.map((t) => taskInstanceRepository.cancel(t.id)));

      await flowInstanceHistoryRepository.create({
        instanceId,
        fromNode: instance.currentNode ?? null,
        toNode: 'CANCELLED',
        action: 'CANCEL',
        actorId: actorUserId || null,
        actorRole: actorRole || null,
        data: {
          reason: reason || null,
        },
      });

      res.json({
        ok: true,
        data: {
          instanceId,
          status: 'CANCELLED',
        },
      });
    } catch (error) {
      console.error('Error cancelling flow instance:', error);
      res.status(500).json({ ok: false, error: 'خطا در لغو فرایند' });
    }
  }

  /**
   * پس از ویرایش والد نیمه‌کاره / جاب کهنگی: بازگرداندن نمونه به بررسی مدیر مدرسه
   * (معکوس parent-recall-to-preview-before-school-review)
   */
  async parentReturnToSchoolReviewAfterStaleEdit(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const body = (req.body ?? {}) as {
        userId?: string;
        actorRole?: string;
        reason?: string;
        formDataOverride?: Record<string, unknown> | null;
      };

      const result = await parentReturnToSchoolReviewAfterStaleEditAction({
        instanceId,
        expectedWorkspaceId: workspaceId,
        userId: typeof body.userId === 'string' ? body.userId : undefined,
        actorRole: typeof body.actorRole === 'string' ? body.actorRole : undefined,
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
    } catch (error) {
      console.error('Error parent return to school review after stale edit:', error);
      res.status(500).json({ ok: false, error: 'خطا در بازگردانی فلو به کارتابل مدرسه' });
    }
  }

  /** تا قبل از تصمیم مدیر مدرسه: بازگرداندن نمونه به گام پیش‌نمایش والد (بدون پاک‌کردن دادهٔ فرم) */
  async parentRecallToPreviewBeforeSchoolReview(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const { userId } = (req.body ?? {}) as { userId?: string };

      const result = await parentRecallToPreviewBeforeSchoolReviewAction({
        instanceId,
        expectedWorkspaceId: workspaceId,
        userId: typeof userId === 'string' ? userId : undefined,
      });

      if (!result.success) {
        const statusCode =
          result.code === 'INSTANCE_NOT_FOUND'
            ? 404
            : result.code === 'INSTANCE_NOT_ACTIVE' ||
                result.code === 'FLOW_SPEC_NOT_FOUND' ||
                result.code === 'NOT_AT_SCHOOL_MANAGER_REVIEW' ||
                result.code === 'PREVIEW_NODE_NOT_FOUND'
              ? 409
              : 400;
        res.status(statusCode).json({ ok: false, error: result.error, code: result.code });
        return;
      }

      res.json({
        ok: true,
        data: { instanceId, currentNode: result.currentNode },
      });
    } catch (error) {
      console.error('Error parent recall to preview before school review:', error);
      res.status(500).json({ ok: false, error: 'خطا در بازگردانی به پیش‌نمایش' });
    }
  }

  async parentRetryAfterSchoolReject(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const { userId } = (req.body ?? {}) as { userId?: string };

      const result = await parentRetryAfterSchoolRejectAction({
        instanceId,
        expectedWorkspaceId: workspaceId,
        userId: typeof userId === 'string' ? userId : undefined,
      });

      if (!result.success) {
        const statusCode =
          result.code === 'INSTANCE_NOT_FOUND'
            ? 404
            : result.code === 'INSTANCE_NOT_ACTIVE' || result.code === 'FLOW_SPEC_NOT_FOUND'
              ? 400
              : 400;
        res.status(statusCode).json({ ok: false, error: result.error, code: result.code });
        return;
      }

      res.json({
        ok: true,
        data: { instanceId, currentNode: result.currentNode },
      });
    } catch (error) {
      console.error('Error parent retry after school reject:', error);
      res.status(500).json({ ok: false, error: 'خطا در آماده‌سازی مجدد انتخاب مدرسه' });
    }
  }

  /** بازگشت به گام قبلی ویزارد والد (بدون اعتبارسنجی فرم جاری) */
  async revertParentWizardStep(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { instanceId } = req.params;
      const { userId, userRole } = req.body ?? {};

      const result = await revertParentWizardStepAction({
        instanceId,
        expectedWorkspaceId: workspaceId,
        userId: typeof userId === 'string' ? userId : undefined,
        userRole: typeof userRole === 'string' ? userRole : undefined,
      });

      if (!result.success) {
        const statusCode =
          result.code === 'INSTANCE_NOT_FOUND'
            ? 404
            : result.code === 'ALREADY_FIRST_PARENT_STEP' || result.code === 'NO_PARENT_STEPS'
              ? 409
              : 400;
        res.status(statusCode).json({
          ok: false,
          error: result.error,
          code: result.code,
        });
        return;
      }

      res.json({
        ok: true,
        data: {
          instanceId,
          previousNode: result.previousNode,
          currentNode: result.currentNode,
        },
      });
    } catch (error) {
      console.error('Error reverting parent wizard step:', error);
      res.status(500).json({ ok: false, error: 'خطا در بازگشت به گام قبلی' });
    }
  }
}

export default new FlowInstanceController();
