import { Request, Response } from 'express';
import {
  listFormSpecs,
  getFormSpec,
  createFormSpec,
  updateFormSpec,
  publishFormSpec,
  revertFormSpecToDraft,
} from '../actions/index.js';
import { formSpecRepository } from '../repositories/index.js';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

export class FormSpecController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const { status, domain, page = '1', limit = '20' } = req.query;
      
      const result = await listFormSpecs({
        workspaceId: resolveWorkspaceId(req),
        status: status as string,
        domain: domain as string,
        page: parseInt(page as string),
        limit: parseInt(limit as string),
      });

      res.json(result);
    } catch (error) {
      console.error('Error fetching form specs:', error);
      res.status(500).json({ error: 'خطا در دریافت لیست فرم‌ها' });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await getFormSpec({ id, workspaceId: resolveWorkspaceId(req) });

      if (!result.found) {
        res.status(404).json({ error: 'فرم یافت نشد' });
        return;
      }

      res.json(result.formSpec);
    } catch (error) {
      console.error('Error fetching form spec:', error);
      res.status(500).json({ error: 'خطا در دریافت فرم' });
    }
  }

  async getByKey(req: Request, res: Response): Promise<void> {
    try {
      const { key } = req.params;
      const { version } = req.query;

      const result = await getFormSpec({ 
        workspaceId: resolveWorkspaceId(req),
        key, 
        version: version ? parseInt(version as string) : undefined,
        published: !version,
      });

      if (!result.found) {
        res.status(404).json({ 
          ok: false, 
          error: 'فرم یافت نشد',
          code: 'FORM_NOT_FOUND' 
        });
        return;
      }

      res.json({
        ok: true,
        data: {
          key: result.formSpec!.key,
          version: result.formSpec!.version,
          name: result.formSpec!.name,
          description: result.formSpec!.description,
          spec: result.formSpec!.spec,
        }
      });
    } catch (error) {
      console.error('Error fetching form spec by key:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت فرم' });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const { key, spec, domain, createdBy } = req.body;
      
      const workspaceId = resolveWorkspaceId(req);
      if (!workspaceId) {
        res.status(400).json({ error: 'workspaceId الزامی است' });
        return;
      }
      const result = await createFormSpec({ workspaceId, key, spec, domain, createdBy });

      if (!result.success) {
        const statusCode = result.error?.includes('قبلاً وجود دارد') ? 409 : 400;
        res.status(statusCode).json({ error: result.error });
        return;
      }

      res.status(201).json(result.formSpec);
    } catch (error) {
      console.error('Error creating form spec:', error);
      res.status(500).json({ error: 'خطا در ایجاد فرم' });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { spec } = req.body;
      
      const result = await updateFormSpec({ id, spec, workspaceId: resolveWorkspaceId(req) });

      if (!result.success) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json(result.formSpec);
    } catch (error) {
      console.error('Error updating form spec:', error);
      res.status(500).json({ error: 'خطا در بروزرسانی فرم' });
    }
  }

  async publish(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      const result = await publishFormSpec({ id, workspaceId: resolveWorkspaceId(req) });

      if (!result.success) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json({ message: 'فرم منتشر شد', formSpec: result.formSpec });
    } catch (error) {
      console.error('Error publishing form spec:', error);
      res.status(500).json({ error: 'خطا در انتشار فرم' });
    }
  }

  async revertToDraft(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await revertFormSpecToDraft({ id, workspaceId: resolveWorkspaceId(req) });

      if (!result.success) {
        const statusCode = result.error?.includes('یافت نشد') ? 404 : 400;
        res.status(statusCode).json({ error: result.error });
        return;
      }

      res.json({
        message: `نسخه ${result.formSpec!.version} پیش‌نویس از فرم ایجاد شد`,
        formSpec: result.formSpec,
      });
    } catch (error) {
      console.error('Error reverting form spec to draft:', error);
      res.status(500).json({ error: 'خطا در ایجاد نسخه پیش‌نویس' });
    }
  }

  /** حذف فقط برای وضعیت پیش‌نویس (DRAFT) */
  async delete(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const deletedCount = await formSpecRepository.delete(id, resolveWorkspaceId(req));

      if (deletedCount === 0) {
        res.status(404).json({
          error: 'فرم یافت نشد یا فقط فرمهای پیش‌نویس قابل حذف هستند',
        });
        return;
      }

      res.json({ message: 'فرم با موفقیت حذف شد' });
    } catch (error) {
      console.error('Error deleting form spec:', error);
      res.status(500).json({ error: 'خطا در حذف فرم' });
    }
  }
}

export default new FormSpecController();
