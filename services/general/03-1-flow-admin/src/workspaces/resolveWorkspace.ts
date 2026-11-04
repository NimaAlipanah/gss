import { Request } from 'express';
import { getDefaultWorkspaceId } from './context.js';

export function resolveWorkspaceId(req: Request): string | undefined {
  const fromQuery = typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
  const fromHeader = typeof req.headers['x-workspace-id'] === 'string' ? req.headers['x-workspace-id'] : undefined;
  return fromQuery || fromHeader || getDefaultWorkspaceId();
}
