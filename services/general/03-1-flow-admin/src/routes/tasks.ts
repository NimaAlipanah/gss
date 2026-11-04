import { Router, Request, Response, IRouter } from 'express';
import { query } from '../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

const router: IRouter = Router();

// Get tasks (inbox for role)
router.get('/', async (req: Request, res: Response) => {
  try {
    const { assignedRole, status, instanceId, subjectId, domain, page = '1', limit = '20' } = req.query;
    const workspaceId = resolveWorkspaceId(req);
    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 100);
    const offset = (pageNum - 1) * limitNum;

    let sql = `SELECT ti.*, 
               fi.flow_key, fi.subject_type, fi.subject_id, fi.current_node as instance_state,
               fi.runtime_context,
               fs.name as flow_name,
               fs.domain as domain
               FROM task_instances ti
               JOIN flow_instances fi ON ti.instance_id = fi.id
               LEFT JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version AND fs.workspace_id = $1
               WHERE 1=1`;
    const params: unknown[] = [workspaceId];
    let paramIdx = 2;

    if (assignedRole) {
      sql += ` AND ti.assigned_role = $${paramIdx++}`;
      params.push(assignedRole);
    }
    if (status) {
      sql += ` AND ti.status = $${paramIdx++}`;
      params.push(status);
    }
    if (instanceId) {
      sql += ` AND ti.instance_id = $${paramIdx++}`;
      params.push(instanceId);
    }
    if (subjectId) {
      sql += ` AND fi.subject_id = $${paramIdx++}`;
      params.push(subjectId);
    }
    if (domain) {
      sql += ` AND fs.domain = $${paramIdx++}`;
      params.push(domain);
    }

    let countSql = `SELECT COUNT(*) FROM task_instances ti
               JOIN flow_instances fi ON ti.instance_id = fi.id
               LEFT JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version AND fs.workspace_id = $1
               WHERE 1=1`;
    const countParams: unknown[] = [workspaceId];
    let countIdx = 2;
    if (assignedRole) {
      countSql += ` AND ti.assigned_role = $${countIdx++}`;
      countParams.push(assignedRole);
    }
    if (status) {
      countSql += ` AND ti.status = $${countIdx++}`;
      countParams.push(status);
    }
    if (instanceId) {
      countSql += ` AND ti.instance_id = $${countIdx++}`;
      countParams.push(instanceId);
    }
    if (subjectId) {
      countSql += ` AND fi.subject_id = $${countIdx++}`;
      countParams.push(subjectId);
    }
    if (domain) {
      countSql += ` AND fs.domain = $${countIdx++}`;
      countParams.push(domain);
    }

    const countResult = await query(countSql, countParams);
    const total = countResult.rows[0] ? parseInt((countResult.rows[0] as { count: string }).count) : 0;

    sql += ` ORDER BY ti.created_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx}`;
    params.push(limitNum, offset);

    const result = await query(sql, params);

    // Transform tasks to match expected format and extract subject_name
    const transformedTasks = result.rows.map((row: Record<string, unknown>) => {
      const runtimeContext = row.runtime_context as { formData?: { orgUnitName?: string; schoolName?: string; orgUnitCode?: string; schoolCode?: string } } | null;
      const formData = runtimeContext?.formData || {};
      const subjectName = formData.orgUnitName || formData.schoolName || null;
      const subjectCode = formData.orgUnitCode || formData.schoolCode || null;
      
      return {
        ...row,
        task_key: row.task_key || row.node_id,
        state_key: row.node_id,
        subject_name: subjectName,
        subject_code: subjectCode,
        runtime_context: undefined, // Don't send large runtime_context to list
      };
    });

    res.json({
      items: transformedTasks,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) }
    });
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({ error: 'خطا در دریافت لیست وظایف' });
  }
});

// Get single task
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const result = await query(
      `SELECT ti.*, 
              fi.flow_key, fi.subject_type, fi.subject_id, fi.current_node, fi.runtime_context,
              fs.name as flow_name
       FROM task_instances ti
       JOIN flow_instances fi ON ti.instance_id = fi.id
       LEFT JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE ti.id = $1 AND fs.workspace_id = $2`,
      [req.params.id, workspaceId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'وظیفه یافت نشد' });
    }

    const row = result.rows[0] as Record<string, unknown>;
    res.json({
      ...row,
      task_key: row.task_key || row.node_id,
      state_key: row.node_id,
    });
  } catch (error) {
    console.error('Error fetching task:', error);
    res.status(500).json({ error: 'خطا در دریافت وظیفه' });
  }
});

// Create task (usually done by system during state transition)
router.post('/', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { instanceId, taskKey, nodeId, assignedRole, assignedUserId, dueAt } = req.body;

    const finalNodeId = nodeId || taskKey;
    if (!instanceId || !finalNodeId || !assignedRole) {
      return res.status(400).json({ error: 'instanceId، nodeId (یا taskKey) و assignedRole الزامی هستند' });
    }

    const visibleInstance = await query(
      `SELECT fi.id
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE fi.id = $1 AND fs.workspace_id = $2`,
      [instanceId, workspaceId]
    );
    if (!visibleInstance.rows.length) {
      return res.status(404).json({ error: 'نمونه در ورک‌اسپیس انتخابی یافت نشد' });
    }

    const id = uuidv4();
    const result = await query(
      `INSERT INTO task_instances (id, instance_id, node_id, task_key, assigned_role, assigned_user_id, due_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (instance_id, node_id) DO UPDATE SET 
         assigned_role = EXCLUDED.assigned_role,
         assigned_user_id = EXCLUDED.assigned_user_id,
         due_at = EXCLUDED.due_at,
         status = 'OPEN',
         updated_at = NOW()
       RETURNING *`,
      [id, instanceId, finalNodeId, taskKey || finalNodeId, assignedRole, assignedUserId, dueAt]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({ error: 'خطا در ایجاد وظیفه' });
  }
});

// Submit task decision
router.post('/:id/decide', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { decision, comment, payload, actorUserId, actorRole } = req.body;

    if (!decision) {
      return res.status(400).json({ error: 'decision الزامی است' });
    }

    // Get task
    const taskResult = await query(
      `SELECT ti.*
       FROM task_instances ti
       JOIN flow_instances fi ON ti.instance_id = fi.id
       JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE ti.id = $1 AND fs.workspace_id = $2`,
      [req.params.id, workspaceId]
    );
    if (taskResult.rows.length === 0) {
      return res.status(404).json({ error: 'وظیفه یافت نشد' });
    }

    const task = taskResult.rows[0] as { status: string; instance_id: string };
    if (task.status !== 'OPEN') {
      return res.status(400).json({ error: 'وظیفه قبلاً انجام شده است' });
    }

    // Update task
    const updateResult = await query(
      `UPDATE task_instances 
       SET status = 'DONE', decision = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [JSON.stringify({ decision, comment, payload, actorUserId, actorRole }), req.params.id]
    );

    res.json({
      message: 'تصمیم ثبت شد',
      task: updateResult.rows[0],
    });
  } catch (error) {
    console.error('Error deciding task:', error);
    res.status(500).json({ error: 'خطا در ثبت تصمیم' });
  }
});

// Claim task (assign to specific user)
// کاربر از Gateway (X-User-Id) — سرویس session ندارد و پارامتریک است
router.post('/:id/claim', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const userId = (req as Request & { user?: { id: string } }).user?.id ?? req.body?.userId;
    if (!userId) {
      return res.status(400).json({ error: 'شناسه کاربر یافت نشد. درخواست باید از طریق Gateway ارسال شود.' });
    }

    const result = await query(
      `UPDATE task_instances 
       SET assigned_user_id = $1, updated_at = NOW()
       WHERE id = $2 AND status = 'OPEN'
         AND instance_id IN (
           SELECT fi.id
           FROM flow_instances fi
           JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
           WHERE fs.workspace_id = $3
         )
       RETURNING *`,
      [userId, req.params.id, workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'وظیفه یافت نشد یا قابل تخصیص نیست' });
    }

    res.json({ message: 'وظیفه به شما اختصاص یافت', task: result.rows[0] });
  } catch (error) {
    console.error('Error claiming task:', error);
    res.status(500).json({ error: 'خطا در تخصیص وظیفه' });
  }
});

// Cancel task
router.post('/:id/cancel', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const result = await query(
      `UPDATE task_instances SET status = 'CANCELED', updated_at = NOW()
       WHERE id = $1 AND status = 'OPEN'
         AND instance_id IN (
           SELECT fi.id
           FROM flow_instances fi
           JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
           WHERE fs.workspace_id = $2
         )
       RETURNING *`,
      [req.params.id, workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'وظیفه یافت نشد یا قابل لغو نیست' });
    }

    res.json({ message: 'وظیفه لغو شد', task: result.rows[0] });
  } catch (error) {
    console.error('Error canceling task:', error);
    res.status(500).json({ error: 'خطا در لغو وظیفه' });
  }
});

export default router;
