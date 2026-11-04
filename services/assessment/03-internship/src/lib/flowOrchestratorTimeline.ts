import { queryFlowOrchestrator } from './flowOrchestratorDb.js';
import { resolveFlowOrchestratorWallInstant } from './internshipTehranTime.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

type FlowHistoryRow = Record<string, unknown> & {
  id?: unknown;
  createdAt?: unknown;
  created_at?: unknown;
};

/** wall واقعی PG را روی history flow-runtime اعمال می‌کند (رفع باگ Sequelize+Asia/Tehran) */
export async function enrichFlowHistoryTimestampsFromPg(
  instanceId: string,
  history: FlowHistoryRow[],
): Promise<FlowHistoryRow[]> {
  const id = str(instanceId);
  if (!id || !history.length) return history;

  try {
    const result = await queryFlowOrchestrator<{ id: string; wall: string }>(
      `SELECT id::text AS id, created_at::text AS wall
       FROM flow_instance_history
       WHERE instance_id = $1::uuid
       ORDER BY created_at ASC`,
      [id],
    );
    const wallById = new Map<string, string>();
    for (const row of result.rows ?? []) {
      const hid = str(row.id);
      const wall = str(row.wall);
      if (hid && wall) wallById.set(hid, wall);
    }
    if (!wallById.size) return history;

    return history.map((ev) => {
      const hid = str(ev.id);
      const wall = hid ? wallById.get(hid) : undefined;
      if (!wall) return ev;
      const resolved = resolveFlowOrchestratorWallInstant(
        wall,
        ev.createdAt ?? ev.created_at,
      );
      if (!resolved) return ev;
      return { ...ev, createdAt: resolved };
    });
  } catch (e) {
    console.warn('[internship] flow history PG timestamp enrich skipped:', e);
    return history;
  }
}
