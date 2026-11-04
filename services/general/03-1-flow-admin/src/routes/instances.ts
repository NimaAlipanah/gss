import { Router, Request, Response, IRouter } from 'express';
import { query } from '../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

const router: IRouter = Router();

// Get all instances with flow info
router.get('/', async (req: Request, res: Response) => {
  try {
    const { flowKey, status, subjectType, domain, page = '1', limit = '20' } = req.query;
    const workspaceId = resolveWorkspaceId(req);
    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 100);
    const offset = (pageNum - 1) * limitNum;

    let sql = `SELECT fi.*, 
               fs.name as flow_name,
               fs.domain as domain,
               (SELECT COUNT(*) FROM task_instances ti WHERE ti.instance_id = fi.id AND ti.status = 'OPEN') as open_tasks
               FROM flow_instances fi
               LEFT JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version AND fs.workspace_id = $1
               WHERE 1=1`;
    const params: unknown[] = [workspaceId];
    let paramIdx = 2;

    if (flowKey) {
      sql += ` AND fi.flow_key = $${paramIdx++}`;
      params.push(flowKey);
    }
    if (status) {
      sql += ` AND fi.status = $${paramIdx++}`;
      params.push(status);
    }
    if (subjectType) {
      sql += ` AND fi.subject_type = $${paramIdx++}`;
      params.push(subjectType);
    }
    if (domain) {
      sql += ` AND fs.domain = $${paramIdx++}`;
      params.push(domain);
    }

    let countSql = `SELECT COUNT(*) FROM flow_instances fi`;
    if (domain) {
      countSql += ` LEFT JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version AND fs.workspace_id = $1 WHERE 1=1`;
    } else {
      countSql += ` WHERE 1=1`;
    }
    const countParams: unknown[] = domain ? [workspaceId] : [];
    let countIdx = domain ? 2 : 1;
    if (flowKey) {
      countSql += ` AND fi.flow_key = $${countIdx++}`;
      countParams.push(flowKey);
    }
    if (status) {
      countSql += ` AND fi.status = $${countIdx++}`;
      countParams.push(status);
    }
    if (subjectType) {
      countSql += ` AND fi.subject_type = $${countIdx++}`;
      countParams.push(subjectType);
    }
    if (domain) {
      countSql += ` AND fs.domain = $${countIdx++}`;
      countParams.push(domain);
    }

    const countResult = await query(countSql, countParams);
    const total = countResult.rows[0] ? parseInt((countResult.rows[0] as { count: string }).count) : 0;

    sql += ` ORDER BY fi.updated_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx}`;
    params.push(limitNum, offset);

    const result = await query(sql, params);

    res.json({
      items: result.rows,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) }
    });
  } catch (error) {
    console.error('Error fetching instances:', error);
    res.status(500).json({ error: 'خطا در دریافت لیست نمونه‌ها' });
  }
});

// Get single instance with tasks and history
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const instanceResult = await query(
      `SELECT fi.*
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE fi.id = $1 AND fs.workspace_id = $2`,
      [req.params.id, workspaceId]
    );
    if (instanceResult.rows.length === 0) {
      return res.status(404).json({ error: 'نمونه یافت نشد' });
    }

    const tasksResult = await query(
      'SELECT * FROM task_instances WHERE instance_id = $1 ORDER BY created_at DESC',
      [req.params.id]
    );

    const historyResult = await query(
      'SELECT * FROM state_history WHERE instance_id = $1 ORDER BY changed_at DESC',
      [req.params.id]
    );

    res.json({
      ...instanceResult.rows[0],
      tasks: tasksResult.rows,
      history: historyResult.rows,
    });
  } catch (error) {
    console.error('Error fetching instance:', error);
    res.status(500).json({ error: 'خطا در دریافت نمونه' });
  }
});

// Create new instance
router.post('/', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { flowKey, flowVersion, subjectType, subjectId, orgId, regionId, districtId, initialContext } = req.body;

    if (!flowKey || !subjectType || !subjectId) {
      return res.status(400).json({ error: 'flowKey، subjectType و subjectId الزامی هستند' });
    }

    // Get flow spec
    let flowSpec;
    if (flowVersion) {
      const specResult = await query(
        `SELECT * FROM flow_specs WHERE key = $1 AND version = $2 AND workspace_id = $3 AND status = 'PUBLISHED'`,
        [flowKey, flowVersion, workspaceId]
      );
      flowSpec = specResult.rows[0];
    } else {
      const specResult = await query(
        `SELECT * FROM flow_specs WHERE key = $1 AND workspace_id = $2 AND status = 'PUBLISHED' ORDER BY version DESC LIMIT 1`,
        [flowKey, workspaceId]
      );
      flowSpec = specResult.rows[0];
    }

    if (!flowSpec) {
      return res.status(404).json({ error: 'فلو منتشر شده‌ای یافت نشد' });
    }

    const spec = flowSpec.spec as { nodes?: Record<string, unknown>; startNode?: string; initialState?: string; states?: Record<string, unknown> };
    // Support both node-based and state-based flows
    const initialNode = spec.startNode || spec.initialState || (spec.nodes ? Object.keys(spec.nodes)[0] : (spec.states ? Object.keys(spec.states)[0] : 'start'));

    const id = uuidv4();
    const result = await query(
      `INSERT INTO flow_instances (id, flow_key, flow_version, subject_type, subject_id, current_node, status, org_id, region_id, district_id, runtime_context)
       VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', $7, $8, $9, $10)
       RETURNING *`,
      [id, flowKey, flowSpec.version, subjectType, subjectId, initialNode, orgId, regionId, districtId, JSON.stringify(initialContext || {})]
    );

    // Record initial state in history
    await query(
      `INSERT INTO state_history (instance_id, from_node, to_node, action, actor_user_id, actor_role)
       VALUES ($1, '', $2, 'CREATE', $3, $4)`,
      [id, initialNode, req.body.actorUserId || 'system', req.body.actorRole || 'system']
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating instance:', error);
    res.status(500).json({ error: 'خطا در ایجاد نمونه' });
  }
});

// Advance instance (transition)
router.post('/:id/advance', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { action, payload, comment, actorUserId, actorRole } = req.body;

    // Get current instance
    const instanceResult = await query(
      `SELECT fi.*
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE fi.id = $1 AND fs.workspace_id = $2`,
      [req.params.id, workspaceId]
    );
    if (instanceResult.rows.length === 0) {
      return res.status(404).json({ error: 'نمونه یافت نشد' });
    }

    const instance = instanceResult.rows[0] as {
      id: string;
      flow_key: string;
      flow_version: number;
      current_node: string;
      status: string;
      runtime_context: Record<string, unknown>;
    };
    
    if (instance.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'نمونه فعال نیست' });
    }

    // Get flow spec
    const specResult = await query(
      'SELECT * FROM flow_specs WHERE key = $1 AND version = $2 AND workspace_id = $3',
      [instance.flow_key, instance.flow_version, workspaceId]
    );
    const flowSpec = specResult.rows[0] as { 
      spec: { 
        nodes?: Record<string, { type?: string; next?: string; branches?: Array<{ condition: string; target: string; decision?: string }> }>;
        states?: Record<string, { allowedTransitions: Array<{ action: string; to: string }> }>; 
        terminalStates?: string[];
        endNodes?: string[];
      } 
    };

    let newNode: string;
    let isTerminal = false;

    // Support both node-based and state-based flows
    if (flowSpec.spec.nodes) {
      // Node-based flow
      const currentNode = flowSpec.spec.nodes[instance.current_node];
      if (!currentNode) {
        return res.status(400).json({ error: 'نود فعلی نامعتبر است' });
      }

      // Find next node based on action/decision or default next
      if (currentNode.branches && action) {
        const branch = currentNode.branches.find((b: { decision?: string }) => b.decision === action);
        if (branch) {
          newNode = branch.target;
        } else {
          return res.status(400).json({ error: `شاخه ${action} در نود ${instance.current_node} یافت نشد` });
        }
      } else if (currentNode.next) {
        newNode = currentNode.next;
      } else {
        return res.status(400).json({ error: 'نود بعدی تعریف نشده است' });
      }

      const nextNodeDef = flowSpec.spec.nodes[newNode];
      isTerminal = nextNodeDef?.type === 'task.end' || (flowSpec.spec.endNodes || []).includes(newNode);
    } else if (flowSpec.spec.states) {
      // State-based flow (legacy)
      const currentStateSpec = flowSpec.spec.states[instance.current_node];
      if (!currentStateSpec) {
        return res.status(400).json({ error: 'وضعیت فعلی نامعتبر است' });
      }

      const transition = currentStateSpec.allowedTransitions?.find((t: { action: string }) => t.action === action);
      if (!transition) {
        return res.status(400).json({ error: `انتقال ${action} از وضعیت ${instance.current_node} مجاز نیست` });
      }

      newNode = transition.to;
      isTerminal = flowSpec.spec.terminalStates?.includes(newNode) || false;
    } else {
      return res.status(400).json({ error: 'ساختار فلو نامعتبر است' });
    }

    // Update instance
    const updateResult = await query(
      `UPDATE flow_instances 
       SET current_node = $1, status = $2, runtime_context = runtime_context || $3, updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [newNode, isTerminal ? 'COMPLETED' : 'ACTIVE', JSON.stringify(payload || {}), req.params.id]
    );

    // Record in history
    await query(
      `INSERT INTO state_history (instance_id, from_node, to_node, action, actor_user_id, actor_role, meta)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [req.params.id, instance.current_node, newNode, action, actorUserId, actorRole, JSON.stringify({ comment, payload })]
    );

    res.json({
      message: 'انتقال انجام شد',
      instance: updateResult.rows[0],
      previousNode: instance.current_node,
      newNode,
    });
  } catch (error) {
    console.error('Error advancing instance:', error);
    res.status(500).json({ error: 'خطا در انتقال وضعیت' });
  }
});

// Cancel instance
router.post('/:id/cancel', async (req: Request, res: Response) => {
  try {
    const workspaceId = resolveWorkspaceId(req);
    const { reason, actorUserId, actorRole } = req.body;

    const instanceResult = await query(
      `SELECT fi.*
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE fi.id = $1 AND fs.workspace_id = $2`,
      [req.params.id, workspaceId]
    );
    if (instanceResult.rows.length === 0) {
      return res.status(404).json({ error: 'نمونه یافت نشد' });
    }

    const instance = instanceResult.rows[0] as { current_node: string };

    const updateResult = await query(
      `UPDATE flow_instances SET status = 'CANCELED', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [req.params.id]
    );

    // Cancel all open tasks
    await query(
      `UPDATE task_instances SET status = 'CANCELED', updated_at = NOW() WHERE instance_id = $1 AND status = 'OPEN'`,
      [req.params.id]
    );

    // Record in history
    await query(
      `INSERT INTO state_history (instance_id, from_node, to_node, action, actor_user_id, actor_role, meta)
       VALUES ($1, $2, 'CANCELED', 'CANCEL', $3, $4, $5)`,
      [req.params.id, instance.current_node, actorUserId, actorRole, JSON.stringify({ reason })]
    );

    res.json({ message: 'نمونه لغو شد', instance: updateResult.rows[0] });
  } catch (error) {
    console.error('Error canceling instance:', error);
    res.status(500).json({ error: 'خطا در لغو نمونه' });
  }
});

export default router;
