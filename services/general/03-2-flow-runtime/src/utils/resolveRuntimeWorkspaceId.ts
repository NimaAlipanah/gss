import type { Request, Response } from 'express';
import { query } from '../db/index.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let defaultWorkspaceIdCache: string | null = null;

export function isUuidString(value: string): boolean {
  return UUID_RE.test(String(value || '').trim());
}

function trimUuidCandidate(raw: unknown): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  const s = String(Array.isArray(raw) ? raw[0] : raw).trim();
  return s.length > 0 ? s : undefined;
}

/**
 * شناسهٔ ورک‌اسپیس پیش‌فرض (کلید ministry-of-education) — کش در حافظه پس از اولین کوئری.
 */
export async function getDefaultWorkspaceId(): Promise<string> {
  if (defaultWorkspaceIdCache) return defaultWorkspaceIdCache;
  const r = await query(
    `SELECT id::text AS id FROM workspaces WHERE key = $1 AND is_active = TRUE LIMIT 1`,
    ['ministry-of-education'],
  );
  const id = r.rows[0]?.id as string | undefined;
  if (!id) {
    throw new Error(
      'Default workspace ministry-of-education not found; apply patch-flow-admin-workspaces and seed workspaces',
    );
  }
  defaultWorkspaceIdCache = String(id).toLowerCase();
  return defaultWorkspaceIdCache;
}

/**
 * ترتیب: هدر X-Workspace-Id، سپس query workspaceId / workspace_id، سپس body.workspaceId.
 * اگر مقدار صریح نامعتبر (غیر UUID) باشد، خطا با code = INVALID_WORKSPACE_ID.
 */
export async function resolveRuntimeWorkspaceId(req: Request): Promise<string> {
  const headerRaw = trimUuidCandidate(req.headers['x-workspace-id']);
  if (headerRaw !== undefined) {
    if (!isUuidString(headerRaw)) {
      const err = new Error('Invalid X-Workspace-Id');
      (err as Error & { code?: string }).code = 'INVALID_WORKSPACE_ID';
      throw err;
    }
    return headerRaw.toLowerCase();
  }

  const queryRaw =
    trimUuidCandidate(req.query.workspaceId) ?? trimUuidCandidate(req.query.workspace_id);
  if (queryRaw !== undefined) {
    if (!isUuidString(queryRaw)) {
      const err = new Error('Invalid workspaceId query parameter');
      (err as Error & { code?: string }).code = 'INVALID_WORKSPACE_ID';
      throw err;
    }
    return queryRaw.toLowerCase();
  }

  const body = req.body as { workspaceId?: unknown } | undefined;
  const bodyRaw = trimUuidCandidate(body?.workspaceId);
  if (bodyRaw !== undefined) {
    if (!isUuidString(bodyRaw)) {
      const err = new Error('Invalid workspaceId in body');
      (err as Error & { code?: string }).code = 'INVALID_WORKSPACE_ID';
      throw err;
    }
    return bodyRaw.toLowerCase();
  }

  return getDefaultWorkspaceId();
}

export function workspaceIdsMatch(a: string, b: string): boolean {
  return String(a).toLowerCase() === String(b).toLowerCase();
}

/** برای کنترلرها: در صورت نامعتبر بودن UUID، پاسخ ۴۰۰ و null برمی‌گرداند. */
export async function resolveRuntimeWorkspaceIdForHttp(
  req: Request,
  res: Response,
): Promise<string | null> {
  try {
    return await resolveRuntimeWorkspaceId(req);
  } catch (e) {
    if ((e as Error & { code?: string })?.code === 'INVALID_WORKSPACE_ID') {
      res.status(400).json({
        ok: false,
        error: 'شناسه ورک‌اسپیس نامعتبر است',
        code: 'INVALID_WORKSPACE_ID',
      });
      return null;
    }
    throw e;
  }
}
