import { Request, Response } from 'express';
import {
  listFlowSpecs,
  getFlowSpec,
  createFlowSpec,
  updateFlowSpec,
  publishFlowSpec,
  archiveFlowSpec,
  cloneFlowSpec,
  deleteFlowSpec,
} from '../actions/index.js';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

export class FlowSpecController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const { status, domain, page = '1', limit = '20' } = req.query;
      
      const result = await listFlowSpecs({
        workspaceId: resolveWorkspaceId(req),
        status: status as string,
        domain: domain as string,
        page: parseInt(page as string),
        limit: parseInt(limit as string),
      });

      res.json(result);
    } catch (error) {
      console.error('Error fetching flow specs:', error);
      res.status(500).json({ error: 'خطا در دریافت لیست فلوها' });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await getFlowSpec({ id, workspaceId: resolveWorkspaceId(req) });

      if (!result.found) {
        res.status(404).json({ error: 'فلو یافت نشد' });
        return;
      }

      res.json(result.flowSpec);
    } catch (error) {
      console.error('Error fetching flow spec:', error);
      res.status(500).json({ error: 'خطا در دریافت فلو' });
    }
  }

  async getByKey(req: Request, res: Response): Promise<void> {
    try {
      const { key } = req.params;
      const result = await getFlowSpec({ key, published: true, workspaceId: resolveWorkspaceId(req) });

      if (!result.found) {
        res.status(404).json({ error: 'فلو یافت نشد' });
        return;
      }

      res.json(result.flowSpec);
    } catch (error) {
      console.error('Error fetching flow spec by key:', error);
      res.status(500).json({ error: 'خطا در دریافت فلو' });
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
      const result = await createFlowSpec({ workspaceId, key, spec, domain, createdBy });

      if (!result.success) {
        const statusCode = result.error?.includes('قبلاً وجود دارد') ? 409 : 400;
        res.status(statusCode).json({ error: result.error });
        return;
      }

      res.status(201).json(result.flowSpec);
    } catch (error) {
      console.error('Error creating flow spec:', error);
      res.status(500).json({ error: 'خطا در ایجاد فلو' });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { spec, domain } = req.body;
      
      const result = await updateFlowSpec({ id, spec, domain, workspaceId: resolveWorkspaceId(req) });

      if (!result.success) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json(result.flowSpec);
    } catch (error) {
      console.error('Error updating flow spec:', error);
      res.status(500).json({ error: 'خطا در بروزرسانی فلو' });
    }
  }

  async publish(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      const result = await publishFlowSpec({ id, workspaceId: resolveWorkspaceId(req) });

      if (!result.success) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json({ message: 'فلو منتشر شد', flowSpec: result.flowSpec });
    } catch (error) {
      console.error('Error publishing flow spec:', error);
      res.status(500).json({ error: 'خطا در انتشار فلو' });
    }
  }

  async archive(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      const result = await archiveFlowSpec({ id, workspaceId: resolveWorkspaceId(req) });

      if (!result.success) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json({ message: 'فلو آرشیو شد', flowSpec: result.flowSpec });
    } catch (error) {
      console.error('Error archiving flow spec:', error);
      res.status(500).json({ error: 'خطا در آرشیو فلو' });
    }
  }

  async clone(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { createdBy } = req.body;
      
      const result = await cloneFlowSpec({ id, createdBy, workspaceId: resolveWorkspaceId(req) });

      if (!result.success) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.status(201).json({ message: 'نسخه جدید فلو ایجاد شد', flowSpec: result.flowSpec });
    } catch (error) {
      console.error('Error cloning flow spec:', error);
      res.status(500).json({ error: 'خطا در ایجاد نسخه جدید فلو' });
    }
  }

  async revertToDraft(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { createdBy } = req.body;
      
      const workspaceId = resolveWorkspaceId(req);
      const existingResult = await getFlowSpec({ id, workspaceId });
      if (!existingResult.found) {
        res.status(404).json({ error: 'فلو یافت نشد' });
        return;
      }

      if (existingResult.flowSpec!.status === 'DRAFT') {
        res.status(400).json({ error: 'فلو در حال حاضر پیش‌نویس است' });
        return;
      }

      const result = await cloneFlowSpec({ id, createdBy, workspaceId });

      if (!result.success) {
        res.status(400).json({ error: result.error });
        return;
      }

      res.json({ 
        message: `نسخه ${result.flowSpec!.version} پیش‌نویس از فلو ایجاد شد`, 
        flowSpec: result.flowSpec 
      });
    } catch (error) {
      console.error('Error reverting flow spec to draft:', error);
      res.status(500).json({ error: 'خطا در ایجاد نسخه پیش‌نویس فلو' });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      const result = await deleteFlowSpec({ id, workspaceId: resolveWorkspaceId(req) });

      if (!result.success) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json({ message: 'فلو حذف شد' });
    } catch (error) {
      console.error('Error deleting flow spec:', error);
      res.status(500).json({ error: 'خطا در حذف فلو' });
    }
  }
}

export default new FlowSpecController();
