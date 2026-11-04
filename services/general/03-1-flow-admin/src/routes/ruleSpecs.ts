import { Router, Request, Response, IRouter } from 'express';
import { query } from '../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

const router: IRouter = Router();

// Get all rule specs
router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, domain, page = '1', limit = '20' } = req.query;
    const workspaceId = resolveWorkspaceId(req);
    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 100);
    const offset = (pageNum - 1) * limitNum;

    let sql = `SELECT id, workspace_id, key, version, status, name, description, domain, created_by, created_at, updated_at 
               FROM rule_specs WHERE workspace_id = $1`;
    const params: unknown[] = [];
    let paramIdx = 2;
    params.push(workspaceId);

    if (status) {
      sql += ` AND status = $${paramIdx++}`;
      params.push(status);
    }
    if (domain) {
      sql += ` AND domain = $${paramIdx++}`;
      params.push(domain);
    }

    let countSql = 'SELECT COUNT(*) FROM rule_specs WHERE workspace_id = $1';
    const countParams: unknown[] = [workspaceId];
    let countIdx = 2;
    if (status) {
      countSql += ` AND status = $${countIdx++}`;
      countParams.push(status);
    }
    if (domain) {
      countSql += ` AND domain = $${countIdx++}`;
      countParams.push(domain);
    }

    const countResult = await query(countSql, countParams);
    const total = countResult.rows[0] ? parseInt((countResult.rows[0] as { count: string }).count) : 0;

    sql += ` ORDER BY updated_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx}`;
    params.push(limitNum, offset);

    const result = await query(sql, params);

    res.json({
      items: result.rows,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) }
    });
  } catch (error) {
    console.error('Error fetching rule specs:', error);
    res.status(500).json({ error: 'خطا در دریافت لیست قوانین' });
  }
});

// Get single rule spec
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await query('SELECT * FROM rule_specs WHERE id = $1 AND workspace_id = $2', [req.params.id, resolveWorkspaceId(req)]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'قانون یافت نشد' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching rule spec:', error);
    res.status(500).json({ error: 'خطا در دریافت قانون' });
  }
});

// Create new rule spec
router.post('/', async (req: Request, res: Response) => {
  try {
    const { key, spec, domain } = req.body;
    const workspaceId = resolveWorkspaceId(req);
    if (!key || !spec) {
      return res.status(400).json({ error: 'key و spec الزامی هستند' });
    }

    const id = uuidv4();
    const result = await query(
      `INSERT INTO rule_specs (id, workspace_id, key, version, status, name, description, domain, spec, created_by)
       VALUES ($1, $2, $3, 1, 'DRAFT', $4, $5, $6, $7, $8)
       RETURNING *`,
      [id, workspaceId, key, spec.name || key, spec.description || '', domain || 'default', JSON.stringify(spec), req.body.createdBy || 'system']
    );

    res.status(201).json(result.rows[0]);
  } catch (error: unknown) {
    console.error('Error creating rule spec:', error);
    const pgError = error as { code?: string };
    if (pgError.code === '23505') {
      return res.status(409).json({ error: 'قانون با این کلید قبلاً وجود دارد' });
    }
    res.status(500).json({ error: 'خطا در ایجاد قانون' });
  }
});

// Update rule spec
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { spec } = req.body;
    const result = await query(
      `UPDATE rule_specs SET spec = $1, name = $2, description = $3, updated_at = NOW()
       WHERE id = $4 AND status = 'DRAFT' AND workspace_id = $5
       RETURNING *`,
      [JSON.stringify(spec), spec.name, spec.description, req.params.id, workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'قانون یافت نشد یا قابل ویرایش نیست' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating rule spec:', error);
    res.status(500).json({ error: 'خطا در بروزرسانی قانون' });
  }
});

// Publish rule spec
router.post('/:id/publish', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const result = await query(
      `UPDATE rule_specs SET status = 'PUBLISHED', updated_at = NOW()
       WHERE id = $1 AND status = 'DRAFT' AND workspace_id = $2
       RETURNING *`,
      [req.params.id, workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'قانون یافت نشد یا قابل انتشار نیست' });
    }
    res.json({ message: 'قانون منتشر شد', ruleSpec: result.rows[0] });
  } catch (error) {
    console.error('Error publishing rule spec:', error);
    res.status(500).json({ error: 'خطا در انتشار قانون' });
  }
});

// Archive rule spec
router.post('/:id/archive', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const result = await query(
      `UPDATE rule_specs SET status = 'ARCHIVED', updated_at = NOW()
       WHERE id = $1 AND workspace_id = $2
       RETURNING *`,
      [req.params.id, workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'قانون یافت نشد' });
    }
    res.json({ message: 'قانون آرشیو شد', ruleSpec: result.rows[0] });
  } catch (error) {
    console.error('Error archiving rule spec:', error);
    res.status(500).json({ error: 'خطا در آرشیو قانون' });
  }
});

// Clone rule spec (create new draft from existing)
router.post('/:id/clone', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const existingResult = await query('SELECT * FROM rule_specs WHERE id = $1 AND workspace_id = $2', [req.params.id, workspaceId]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: 'قانون یافت نشد' });
    }

    const existing = existingResult.rows[0] as { key: string; spec: unknown; name: string; description: string };
    
    // Get latest version for this key
    const versionResult = await query(
      'SELECT MAX(version) as max_version FROM rule_specs WHERE key = $1 AND workspace_id = $2',
      [existing.key, workspaceId]
    );
    const newVersion = ((versionResult.rows[0] as { max_version: number })?.max_version || 0) + 1;

    const id = uuidv4();
    const result = await query(
      `INSERT INTO rule_specs (id, workspace_id, key, version, status, name, description, spec, created_by)
       VALUES ($1, $2, $3, $4, 'DRAFT', $5, $6, $7, $8)
       RETURNING *`,
      [id, workspaceId, existing.key, newVersion, existing.name, existing.description, JSON.stringify(existing.spec), req.body.createdBy || 'system']
    );

    res.status(201).json({ message: 'نسخه جدید قانون ایجاد شد', ruleSpec: result.rows[0] });
  } catch (error) {
    console.error('Error cloning rule spec:', error);
    res.status(500).json({ error: 'خطا در ایجاد نسخه جدید قانون' });
  }
});

// Revert rule spec to draft - creates a new draft version
router.post('/:id/revert-to-draft', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const existingResult = await query('SELECT * FROM rule_specs WHERE id = $1 AND workspace_id = $2', [req.params.id, workspaceId]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: 'قانون یافت نشد' });
    }

    const existing = existingResult.rows[0] as { 
      key: string; 
      spec: unknown; 
      name: string; 
      description: string;
      status: string;
    };

    if (existing.status === 'DRAFT') {
      return res.status(400).json({ error: 'قانون در حال حاضر پیش‌نویس است' });
    }
    
    // Get latest version for this key
    const versionResult = await query(
      'SELECT MAX(version) as max_version FROM rule_specs WHERE key = $1 AND workspace_id = $2',
      [existing.key, workspaceId]
    );
    const newVersion = ((versionResult.rows[0] as { max_version: number })?.max_version || 0) + 1;

    const id = uuidv4();
    const result = await query(
      `INSERT INTO rule_specs (id, workspace_id, key, version, status, name, description, spec, created_by)
       VALUES ($1, $2, $3, $4, 'DRAFT', $5, $6, $7, $8)
       RETURNING *`,
      [id, workspaceId, existing.key, newVersion, existing.name, existing.description, JSON.stringify(existing.spec), req.body.createdBy || 'system']
    );

    res.json({ 
      message: `نسخه ${newVersion} پیش‌نویس از قانون ایجاد شد`, 
      ruleSpec: result.rows[0] 
    });
  } catch (error) {
    console.error('Error reverting rule spec to draft:', error);
    res.status(500).json({ error: 'خطا در ایجاد نسخه پیش‌نویس قانون' });
  }
});

// Delete rule spec (only drafts)
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const result = await query(
      `DELETE FROM rule_specs WHERE id = $1 AND status = 'DRAFT' AND workspace_id = $2 RETURNING id`,
      [req.params.id, workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'قانون یافت نشد یا قابل حذف نیست' });
    }
    res.json({ message: 'قانون حذف شد' });
  } catch (error) {
    console.error('Error deleting rule spec:', error);
    res.status(500).json({ error: 'خطا در حذف قانون' });
  }
});

export default router;
