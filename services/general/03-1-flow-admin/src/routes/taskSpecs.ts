import { Router, Request, Response, IRouter } from 'express';
import { query } from '../db/index.js';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

const router: IRouter = Router();

// List all task specs
router.get('/', async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 100, status, task_type, domain } = req.query;
    const workspaceId = resolveWorkspaceId(req);
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE workspace_id = $1';
    const params: unknown[] = [workspaceId];
    let paramCount = 1;

    if (status) {
      paramCount++;
      whereClause += ` AND status = $${paramCount}`;
      params.push(status);
    }

    if (task_type) {
      paramCount++;
      whereClause += ` AND task_type = $${paramCount}`;
      params.push(task_type);
    }

    if (domain) {
      paramCount++;
      whereClause += ` AND domain = $${paramCount}`;
      params.push(domain);
    }

    const countResult = await query(
      `SELECT COUNT(*) FROM task_specs ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    params.push(Number(limit));
    params.push(offset);

    const result = await query(
      `SELECT * FROM task_specs ${whereClause} 
       ORDER BY created_at DESC 
       LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`,
      params
    );

    res.json({
      items: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Error listing task specs:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single task spec
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await query('SELECT * FROM task_specs WHERE id = $1 AND workspace_id = $2', [id, resolveWorkspaceId(req)]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task spec not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error getting task spec:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get task spec by key
router.get('/by-key/:key', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { key } = req.params;
    const result = await query(
      `SELECT * FROM task_specs WHERE key = $1 AND workspace_id = $2 AND status = 'PUBLISHED' ORDER BY version DESC LIMIT 1`,
      [key, workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task spec not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error getting task spec by key:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new task spec
router.post('/', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { key, name, description, task_type, spec, domain } = req.body;

    if (!key || !task_type) {
      return res.status(400).json({ error: 'key and task_type are required' });
    }

    const result = await query(
      `INSERT INTO task_specs (workspace_id, key, name, description, task_type, domain, spec, status) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT') 
       RETURNING *`,
      [workspaceId, key, name, description, task_type, domain || 'default', JSON.stringify(spec || {})]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating task spec:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update task spec
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { id } = req.params;
    const { name, description, task_type, spec } = req.body;

    const existing = await query('SELECT * FROM task_specs WHERE id = $1 AND workspace_id = $2', [id, workspaceId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Task spec not found' });
    }

    if (existing.rows[0].status !== 'DRAFT') {
      return res.status(400).json({ error: 'Can only update DRAFT task specs' });
    }

    const result = await query(
      `UPDATE task_specs 
       SET name = COALESCE($1, name), 
           description = COALESCE($2, description),
           task_type = COALESCE($3, task_type),
           spec = COALESCE($4, spec),
           updated_at = NOW() 
       WHERE id = $5 
         AND workspace_id = $6
       RETURNING *`,
      [name, description, task_type, spec ? JSON.stringify(spec) : null, id, workspaceId]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating task spec:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Publish task spec
router.post('/:id/publish', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { id } = req.params;

    const existing = await query('SELECT * FROM task_specs WHERE id = $1 AND workspace_id = $2', [id, workspaceId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Task spec not found' });
    }

    if (existing.rows[0].status !== 'DRAFT') {
      return res.status(400).json({ error: 'Can only publish DRAFT task specs' });
    }

    const result = await query(
      `UPDATE task_specs SET status = 'PUBLISHED', updated_at = NOW() WHERE id = $1 AND workspace_id = $2 RETURNING *`,
      [id, workspaceId]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error publishing task spec:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Archive task spec
router.post('/:id/archive', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { id } = req.params;

    const result = await query(
      `UPDATE task_specs SET status = 'ARCHIVED', updated_at = NOW() WHERE id = $1 AND workspace_id = $2 RETURNING *`,
      [id, workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task spec not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error archiving task spec:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Clone task spec
router.post('/:id/clone', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { id } = req.params;

    const existing = await query('SELECT * FROM task_specs WHERE id = $1 AND workspace_id = $2', [id, workspaceId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Task spec not found' });
    }

    const spec = existing.rows[0];
    const maxVersionResult = await query(
      'SELECT COALESCE(MAX(version), 0) as max_version FROM task_specs WHERE key = $1 AND workspace_id = $2',
      [spec.key, workspaceId]
    );
    const newVersion = maxVersionResult.rows[0].max_version + 1;

    const result = await query(
      `INSERT INTO task_specs (workspace_id, key, version, name, description, task_type, spec, status) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT') 
       RETURNING *`,
      [workspaceId, spec.key, newVersion, spec.name, spec.description, spec.task_type, JSON.stringify(spec.spec)]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error cloning task spec:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Revert to draft - creates a new draft version
router.post('/:id/revert-to-draft', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { id } = req.params;

    const existing = await query('SELECT * FROM task_specs WHERE id = $1 AND workspace_id = $2', [id, workspaceId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Task spec not found' });
    }

    const spec = existing.rows[0];

    if (spec.status === 'DRAFT') {
      return res.status(400).json({ error: 'Task spec is already in DRAFT status' });
    }

    // Get max version for this key
    const maxVersionResult = await query(
      'SELECT COALESCE(MAX(version), 0) as max_version FROM task_specs WHERE key = $1 AND workspace_id = $2',
      [spec.key, workspaceId]
    );
    const newVersion = maxVersionResult.rows[0].max_version + 1;

    // Create a new draft version
    const result = await query(
      `INSERT INTO task_specs (workspace_id, key, version, name, description, task_type, spec, status) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT') 
       RETURNING *`,
      [workspaceId, spec.key, newVersion, spec.name, spec.description, spec.task_type, JSON.stringify(spec.spec)]
    );

    res.json({
      message: `نسخه ${newVersion} پیش‌نویس از تسک ایجاد شد`,
      taskSpec: result.rows[0]
    });
  } catch (error) {
    console.error('Error reverting task spec to draft:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete task spec
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { id } = req.params;

    const existing = await query('SELECT * FROM task_specs WHERE id = $1 AND workspace_id = $2', [id, workspaceId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Task spec not found' });
    }

    if (existing.rows[0].status !== 'DRAFT') {
      return res.status(400).json({ error: 'Can only delete DRAFT task specs' });
    }

    await query('DELETE FROM task_specs WHERE id = $1 AND workspace_id = $2', [id, workspaceId]);
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting task spec:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
