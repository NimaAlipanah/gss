import { Request, Response } from 'express';
import {
  cacheGetOrSet,
  setHttpCacheHeader,
  ttlFormSpecSeconds,
} from '../lib/redisHttpCache/cache.js';
import { getFormSpec } from '../actions/index.js';
import { formSpecRedisCacheKey, shouldBypassHttpCache } from '../lib/formSpecRedisCache.js';
import { resolveRuntimeWorkspaceIdForHttp } from '../utils/resolveRuntimeWorkspaceId.js';

type FormSpecResponseData = {
  key: string;
  version: number;
  name: string | null;
  description: string | null;
  spec: unknown;
};

export class FormSpecController {
  async getByKey(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = await resolveRuntimeWorkspaceIdForHttp(req, res);
      if (!workspaceId) return;

      const { key } = req.params;
      const versionRaw = req.query.version;
      const mode = typeof req.query.mode === 'string' ? req.query.mode : undefined;

      const versionStr =
        versionRaw !== undefined && versionRaw !== null ? String(versionRaw).trim() : '';
      const versionNum = versionStr.length > 0 ? parseInt(versionStr, 10) : NaN;
      const resolvedVersion = !Number.isNaN(versionNum) ? versionNum : undefined;

      const cacheKey = formSpecRedisCacheKey(workspaceId, key, {
        mode,
        version: resolvedVersion,
      });

      const { value: data, fromCache } = await cacheGetOrSet<FormSpecResponseData | null>(
        cacheKey,
        ttlFormSpecSeconds(),
        async () => {
          let result: Awaited<ReturnType<typeof getFormSpec>>;
          if (mode === 'latest' || mode === 'any') {
            result = await getFormSpec({ workspaceId, key, published: false });
          } else if (resolvedVersion != null) {
            result = await getFormSpec({ workspaceId, key, version: resolvedVersion });
          } else {
            result = await getFormSpec({ workspaceId, key, published: true });
          }
          if (!result.found || !result.formSpec) return null;
          return {
            key: result.formSpec.key,
            version: result.formSpec.version,
            name: result.formSpec.name,
            description: result.formSpec.description,
            spec: result.formSpec.spec,
          };
        },
        { bypass: shouldBypassHttpCache(req) },
      );

      if (!data) {
        res.status(404).json({
          ok: false,
          error: 'فرم یافت نشد',
          code: 'FORM_NOT_FOUND',
        });
        return;
      }

      setHttpCacheHeader(res, fromCache);
      res.json({
        ok: true,
        data,
      });
    } catch (error) {
      console.error('Error fetching form spec by key:', error);
      res.status(500).json({ ok: false, error: 'خطا در دریافت فرم' });
    }
  }
}

export default new FormSpecController();
