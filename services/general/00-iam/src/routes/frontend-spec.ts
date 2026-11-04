import { Router, Request, Response } from 'express';
import { Sequelize } from 'sequelize';
import { FrontendAccessSection } from '../models';

const router = Router();

/** فرمت خروجی export-for-iam از entity-core (و اسپک spec-runtime پس از نگاشت) */
interface ExportRoute {
  path: string;
  name: string;
  title?: string | null;
  function_type?: string;
  sort_order: number;
  meta?: Record<string, unknown> | null;
  /** اگر در JSON باشد (حتی [])، با قواعد spec-runtime/page روی بخش مسیر اعمال می‌شود. */
  allowed_roles?: string[];
}

interface ExportPage {
  path_pattern: string;
  name: string;
  title?: string | null;
  description?: string | null;
  sort_order: number;
  routes?: ExportRoute[];
  allowed_roles?: string[];
}

interface ExportFrontend {
  slug: string;
  name: string;
  title?: string | null;
  description?: string | null;
  base_url?: string;
  pages: ExportPage[];
}

interface ExportBody {
  exportedAt?: string;
  frontends: ExportFrontend[];
}

/** فقط برای ساخت path_full (URL نمایشی)؛ section_key از نام‌های سلسله‌مراتبی صفحه/مسیر/کامپوننت ساخته می‌شود. */
function buildSectionPath(pathPattern: string, routePath: string): { pathSuffix: string } {
  const r = (routePath || '/').replace(/^\//, '');
  const combined = pathPattern ? `${pathPattern.replace(/\/+$/, '')}/${r}`.replace(/\/+/g, '/') : r || '';
  const pathKey = combined.replace(/^\/+|\/+$/g, '') || 'index';
  const pathSuffix = pathKey === 'index' ? '' : `/${pathKey}`;
  return { pathSuffix };
}

/** یک بخش از section_key؛ اسلش داخل نام به خط تیره تبدیل می‌شود. */
function segmentName(raw: string | undefined | null, fallback: string): string {
  let s = (raw ?? '').trim();
  s = s.replace(/\//g, '-').replace(/\s+/g, ' ').trim();
  if (!s) s = fallback;
  return s.slice(0, 120);
}

function sanitizeComponentId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
}

function filterRoleStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((r): r is string => typeof r === 'string')
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
}

/** `undefined` = فیلد در JSON نبود (رفتار قدیمی ایمپورت). آرایه (حتی خالی) = صریح از اسپک. */
function readOptionalRolesField(obj: Record<string, unknown>, key: string): string[] | undefined {
  if (!Object.prototype.hasOwnProperty.call(obj, key)) return undefined;
  const v = obj[key];
  if (!Array.isArray(v)) return undefined;
  return filterRoleStrings(v);
}

/**
 * همان سلسلهٔ page → route در اسپک فرانت.
 * `undefined` یعنی هیچ فیلد `allowed_roles` در JSON نبود (ایمپورت از entity-core).
 */
function effectiveRouteRoles(page: ExportPage, route: ExportRoute): string[] | undefined {
  const pageR = readOptionalRolesField(page as unknown as Record<string, unknown>, 'allowed_roles');
  const routeR = readOptionalRolesField(route as unknown as Record<string, unknown>, 'allowed_roles');
  if (routeR !== undefined) {
    return routeR.length > 0 ? routeR : pageR ?? [];
  }
  if (pageR !== undefined) return pageR;
  return undefined;
}

/** `undefined` = بدون محدودیت در JSON؛ مقدار نقش‌ها را از مسیری که routeEff دارد به ارث ببر. */
function effectiveComponentAllowed(
  comp: Record<string, unknown>,
  routeEff: string[],
): string[] | undefined {
  const compR = readOptionalRolesField(comp, 'allowed_roles');
  if (compR !== undefined) {
    return compR.length > 0 ? compR : routeEff;
  }
  return undefined;
}

/** فقط برای بخش کامپوننت: مسیر مسیر والد + #نام_کامپوننت */
function pathFullWithComponentNameHash(physicalPath: string, componentNameSegment: string): string {
  const frag = segmentName(componentNameSegment, 'x').replace(/\s+/g, '-');
  const base = (physicalPath || '/').split('#')[0];
  const joined = `${base}#${frag}`;
  return joined.slice(0, 512);
}

/**
 * POST /frontend-spec/import
 * بدنه = خروجی GET /api/v1/entity-core/frontends/export-for-iam
 * (یا نگاشت همان شکل از اسپک spec-runtime).
 * section_key از نام صفحه، نام مسیر و نام کامپوننت (با /) سلسله‌مراتبی ساخته می‌شود؛ path_full برای صفحه/مسیر فقط مسیر فیزیکی است، برای کامپوننت مسیر مسیر + #نام_کامپوننت.
 * برای هر route یک بخش و به ازای هر کامپوننت در meta.components یک بخش جدا. صفحه بدون route: فقط نام صفحه.
 * اگر روی `pages[].allowed_roles` / `routes[].allowed_roles` / `meta.components[].allowed_roles` آرایهٔ `allowed_roles` باشد (حتی خالی)، با همان سلسلهٔ page→route→component اسپک فرانت روی بخش IAM اعمال می‌شود.
 */
router.post('/import', async (req: Request, res: Response) => {
  try {
    const body = req.body as ExportBody;
    if (!body || !Array.isArray(body.frontends)) {
      return res.status(400).json({ error: 'Bad Request', message: 'frontends آرایه الزامی است.' });
    }
    const overwriteRoles = req.query.overwrite_roles === 'true';
    let created = 0;
    let updated = 0;

    for (const f of body.frontends) {
      const slug = (f.slug || f.name || '').trim();
      if (!slug) continue;
      const baseUrl = (f.base_url || '').trim().replace(/\/+$/, '');
      const pages = Array.isArray(f.pages) ? f.pages : [];

      for (const p of pages) {
        const pathPattern = (p.path_pattern || p.name || '').trim().replace(/^\//, '') || 'index';
        const routes = Array.isArray(p.routes) ? p.routes : [];
        const pageSortOrder = typeof p.sort_order === 'number' ? p.sort_order : 0;
        const pageLabel = (p.title || p.name || pathPattern) || null;

        if (routes.length === 0) {
          const sectionKey = segmentName(p.name, 'page');
          const pathFull =
            pathPattern === 'index' || pathPattern === ''
              ? (baseUrl || '/').replace(/\/+/g, '/')
              : (baseUrl ? `${baseUrl}/${pathPattern}` : `/${pathPattern}`).replace(/\/+/g, '/');
          const pageSpecRoles = readOptionalRolesField(p as unknown as Record<string, unknown>, 'allowed_roles');
          const defaultPageRoles = pageSpecRoles !== undefined ? pageSpecRoles : [];
          const [section, createdRecord] = await FrontendAccessSection.findOrCreate({
            where: { frontend_slug: slug, section_key: sectionKey },
            defaults: {
              frontend_slug: slug,
              section_key: sectionKey,
              path_full: pathFull,
              label: pageLabel,
              sort_order: pageSortOrder,
              allowed_roles: defaultPageRoles,
            },
          });
          if (createdRecord) created++;
          else {
            (section as any).path_full = pathFull;
            (section as any).label = pageLabel;
            (section as any).sort_order = pageSortOrder;
            if (pageSpecRoles !== undefined) {
              (section as any).allowed_roles = pageSpecRoles;
            } else if (overwriteRoles) {
              (section as any).allowed_roles = [];
            }
            await section.save();
            updated++;
          }
          continue;
        }

        const pageSeg = segmentName(p.name, 'page');
        const seenRouteKeys = new Set<string>();

        for (let routeIndex = 0; routeIndex < routes.length; routeIndex++) {
          const route = routes[routeIndex];
          const { pathSuffix } = buildSectionPath(pathPattern, route.path);
          const pathFullBase = baseUrl ? `${baseUrl}${pathSuffix}`.replace(/\/+/g, '/') : pathSuffix || '/';
          const label = (route.title || route.name || pageLabel) || null;
          const routeSort = typeof route.sort_order === 'number' ? route.sort_order : routeIndex;
          const routeBlock = pageSortOrder * 100000 + routeSort * 1000;
          const routeSortOrder = routeBlock;

          let routeSeg = segmentName(route.name, 'route');
          let sectionKey = `${pageSeg}/${routeSeg}`;
          if (seenRouteKeys.has(sectionKey)) {
            routeSeg = `${routeSeg}_${routeIndex}`;
            sectionKey = `${pageSeg}/${routeSeg}`;
          }
          seenRouteKeys.add(sectionKey);

          const pathFull = pathFullBase;

          const routeEff = effectiveRouteRoles(p, route);
          const routeDefaultRoles = routeEff ?? [];

          const [section, createdRecord] = await FrontendAccessSection.findOrCreate({
            where: { frontend_slug: slug, section_key: sectionKey },
            defaults: {
              frontend_slug: slug,
              section_key: sectionKey,
              path_full: pathFull,
              label,
              sort_order: routeSortOrder,
              allowed_roles: routeDefaultRoles,
            },
          });

          if (createdRecord) {
            created++;
          } else {
            (section as any).path_full = pathFull;
            (section as any).label = label;
            (section as any).sort_order = routeSortOrder;
            if (routeEff !== undefined) {
              (section as any).allowed_roles = routeEff;
            } else if (overwriteRoles) {
              (section as any).allowed_roles = [];
            }
            await section.save();
            updated++;
          }

          const meta =
            route.meta != null && typeof route.meta === 'object' && !Array.isArray(route.meta) ? route.meta : {};
          const rawComps = Array.isArray((meta as { components?: unknown }).components)
            ? (meta as { components: unknown[] }).components
            : [];
          const seenCompKeys = new Set<string>();
          for (let ci = 0; ci < rawComps.length; ci++) {
            const comp = rawComps[ci];
            if (!comp || typeof comp !== 'object') continue;
            const o = comp as Record<string, unknown>;
            const cid = typeof o.id === 'string' && o.id.trim() ? o.id.trim() : `i${ci}`;
            const kind = typeof o.kind === 'string' && o.kind.trim() ? o.kind.trim() : 'component';
            const compTitle = typeof o.label === 'string' && o.label.trim() ? o.label.trim() : kind;
            const nameRaw = typeof o.name === 'string' ? o.name : '';
            let compSeg = segmentName(nameRaw, '');
            if (!compSeg) compSeg = `${kind}_${ci}`;
            let compSectionKey = `${pageSeg}/${routeSeg}/${compSeg}`;
            if (seenCompKeys.has(compSectionKey)) {
              compSeg = `${compSeg}_${sanitizeComponentId(cid).slice(0, 16)}`;
              compSectionKey = `${pageSeg}/${routeSeg}/${compSeg}`;
            }
            seenCompKeys.add(compSectionKey);
            const compSortOrder = routeBlock + 10 + ci;
            const compPathFull = pathFullWithComponentNameHash(pathFullBase, compSeg);
            const compLabel = `${label ?? route.name ?? ''} — کامپوننت: ${compTitle} (${kind})`.trim();

            const compEff = effectiveComponentAllowed(o, routeDefaultRoles);
            const compDefaultRoles = compEff !== undefined ? compEff : routeDefaultRoles;

            const [compSection, compCreated] = await FrontendAccessSection.findOrCreate({
              where: { frontend_slug: slug, section_key: compSectionKey },
              defaults: {
                frontend_slug: slug,
                section_key: compSectionKey,
                path_full: compPathFull,
                label: compLabel,
                sort_order: compSortOrder,
                allowed_roles: compDefaultRoles,
              },
            });

            if (compCreated) {
              created++;
            } else {
              (compSection as any).path_full = compPathFull;
              (compSection as any).label = compLabel;
              (compSection as any).sort_order = compSortOrder;
              if (compEff !== undefined) {
                (compSection as any).allowed_roles = compEff;
              } else if (overwriteRoles) {
                (compSection as any).allowed_roles = [];
              }
              await compSection.save();
              updated++;
            }
          }
        }
      }
    }

    res.status(200).json({
      ok: true,
      message: 'ایمپورت انجام شد.',
      created,
      updated,
    });
  } catch (err) {
    console.error('Frontend spec import error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: (err as Error).message });
  }
});

/**
 * GET /frontend-spec/sections
 * ?frontend_slug=... اختیاری — فیلتر بر اساس فرانت
 */
router.get('/sections', async (req: Request, res: Response) => {
  try {
    const frontendSlug = typeof req.query.frontend_slug === 'string' ? req.query.frontend_slug.trim() : undefined;
    const where = frontendSlug ? { frontend_slug: frontendSlug } : {};
    const list = await FrontendAccessSection.findAll({
      where,
      /** ترتیب نمایش: فرانت، سپس مسیر کامل (path_full)؛ COALESCE تا رکوردهای بدون path آخر بیایند */
      order: [
        ['frontend_slug', 'ASC'],
        [Sequelize.fn('COALESCE', Sequelize.col('path_full'), ''), 'ASC'],
        ['section_key', 'ASC'],
      ],
    });
    res.json({
      data: list.map((r) => ({
        id: r.id,
        frontend_slug: r.frontend_slug,
        section_key: r.section_key,
        path_full: r.path_full,
        label: r.label,
        sort_order: r.sort_order,
        allowed_roles: Array.isArray((r as any).allowed_roles) ? (r as any).allowed_roles : [],
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
      total: list.length,
    });
  } catch (err) {
    console.error('Frontend spec sections list error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: (err as Error).message });
  }
});

/**
 * PATCH /frontend-spec/sections/:id
 * body: { allowed_roles: string[] }
 */
router.patch('/sections/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
    const section = await FrontendAccessSection.findByPk(id);
    if (!section) return res.status(404).json({ error: 'Not Found', message: 'بخش یافت نشد.' });

    const allowedRoles = req.body?.allowed_roles;
    if (Array.isArray(allowedRoles)) {
      (section as any).allowed_roles = allowedRoles.filter((r: unknown) => typeof r === 'string').map((r: string) => r.trim()).filter(Boolean);
    }
    await section.save();

    res.json({
      id: section.id,
      frontend_slug: section.frontend_slug,
      section_key: section.section_key,
      path_full: section.path_full,
      label: section.label,
      sort_order: section.sort_order,
      allowed_roles: (section as any).allowed_roles || [],
      updated_at: section.updated_at,
    });
  } catch (err) {
    console.error('Frontend spec section update error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: (err as Error).message });
  }
});

export default router;
