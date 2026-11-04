import { iamApi, type FrontendSpecExportFrontend } from '../api/client';

const SPEC_RUNTIME_API = '/api/v1/idp-spec-runtime';

export type SpecRuntimeProductRole = { notation: string; title: string };

export type SpecRuntimeDetail = {
  specFolder: string;
  frontend: {
    frontends?: Array<{
      slug?: string;
      name?: string;
      title?: string;
      description?: string;
      base_url?: string;
      pages?: FrontendSpecExportFrontend['pages'];
    }>;
  };
  productRoles?: SpecRuntimeProductRole[];
};

type SpecListResponse = { items: string[]; workspace?: number };

export async function listSpecRuntimeFolders(workspace = 0): Promise<string[]> {
  const list = await fetchSpecJson<SpecListResponse>(`${SPEC_RUNTIME_API}/specs?workspace=${workspace}`);
  return Array.isArray(list.items) ? list.items : [];
}

async function fetchSpecJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'include' });
  if (res.status === 403) {
    const err = new Error('دسترسی غیرمجاز به spec-runtime.');
    (err as Error & { status: number }).status = 403;
    throw err;
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ message: res.statusText }));
    const msg = (errBody as { message?: string; error?: string }).message
      || (errBody as { error?: string }).error
      || res.statusText;
    throw new Error(typeof msg === 'string' ? msg : res.statusText);
  }
  return res.json() as Promise<T>;
}

/** آیتم `GET /specs/workspaces` — هر `index` همان پارامتر `?workspace=` در بقیهٔ APIهاست. */
export type SpecRuntimeWorkspaceItem = {
  index: number;
  path: string;
  label: string;
  categories?: string[];
  categoryTitles?: Record<string, string>;
  specFolders?: Array<{ slug: string; title: string; category: string }>;
};

export async function listSpecRuntimeWorkspaces(): Promise<SpecRuntimeWorkspaceItem[]> {
  const res = await fetchSpecJson<{ items: SpecRuntimeWorkspaceItem[] }>(
    `${SPEC_RUNTIME_API}/specs/workspaces`,
  );
  return Array.isArray(res.items) ? res.items : [];
}

export function buildExportPayloadFromSpecRuntime(
  detail: SpecRuntimeDetail,
  slugOverride?: string,
): {
  exportedAt: string;
  frontends: FrontendSpecExportFrontend[];
} {
  const specFolder = String(slugOverride ?? detail.specFolder ?? '').trim();
  const feList = Array.isArray(detail.frontend?.frontends) ? detail.frontend!.frontends! : [];
  const mergedPages: FrontendSpecExportFrontend['pages'] = [];
  let baseUrl = '';
  let feTitle: string | null = null;

  for (const fe of feList) {
    const bu = typeof fe.base_url === 'string' ? fe.base_url.trim() : '';
    if (bu && !baseUrl) baseUrl = bu.replace(/\/+$/, '');
    if (!feTitle) {
      const t = typeof fe.title === 'string' ? fe.title.trim() : '';
      feTitle = t || null;
    }
    const pages = Array.isArray(fe.pages) ? fe.pages : [];
    for (const p of pages) {
      mergedPages.push(p);
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    frontends: [
      {
        slug: specFolder,
        name: specFolder,
        title: feTitle ?? specFolder,
        description: null,
        base_url: baseUrl,
        pages: mergedPages,
      },
    ],
  };
}

function isConflictError(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  const m = e.message;
  return m.includes('409') || m.includes('Conflict') || m.includes('از قبل وجود دارد');
}

async function ensureProductRolesInIam(productRoles: SpecRuntimeProductRole[] | undefined): Promise<void> {
  for (const pr of productRoles ?? []) {
    const name = typeof pr.notation === 'string' ? pr.notation.trim() : '';
    if (!name) continue;
    try {
      await iamApi.createRole({
        name,
        title: typeof pr.title === 'string' && pr.title.trim() ? pr.title.trim() : null,
        description: null,
      });
    } catch (e) {
      if (!isConflictError(e)) throw e;
    }
  }
}

async function upsertIamAppForSpecFolder(
  specFolder: string,
  productRoles: SpecRuntimeProductRole[] | undefined,
  titleHint: string | null,
): Promise<void> {
  const notations = Array.from(
    new Set(
      (productRoles ?? [])
        .map((r) => (typeof r.notation === 'string' ? r.notation.trim() : ''))
        .filter((n) => n.length > 0),
    ),
  );
  const title = titleHint && titleHint.trim() ? titleHint.trim() : specFolder;

  const appsRes = await iamApi.getIamApps({ q: specFolder, limit: 500, offset: 0 });
  const existing = (appsRes.data || []).find((a) => a.name === specFolder);

  if (existing) {
    await iamApi.updateIamApp(existing.id, {
      name: specFolder,
      title,
      description: existing.description ?? null,
      related_roles: notations,
    });
  } else {
    await iamApi.createIamApp({
      name: specFolder,
      title,
      description: null,
      related_roles: notations,
    });
  }
}

/**
 * برای هر پوشهٔ اسپک در workspace: نقش‌های محصول در IAM، اپ به نام پوشه، سپس ایمپورت بخش‌های فرانت (با نقش‌های مجاز از اسپک).
 * اگر `onlyFolders` غیرخالی باشد، فقط همان پوشه‌ها (به همان ترتیب) پردازش می‌شوند؛ در غیر این صورت همهٔ پوشه‌های لیست workspace.
 */
export async function importAllSpecsFromSpecRuntime(params: {
  overwriteRoles: boolean;
  workspace?: number;
  /** اگر آرایهٔ غیرخالی باشد، فقط این شناسه‌های پوشه ایمپورت می‌شوند. */
  onlyFolders?: string[];
}): Promise<{ ok: number; fail: number; lines: string[] }> {
  const ws = params.workspace ?? 0;
  const list = await fetchSpecJson<SpecListResponse>(`${SPEC_RUNTIME_API}/specs?workspace=${ws}`);
  const listed = Array.isArray(list.items) ? list.items : [];
  const lines: string[] = [];
  let ok = 0;
  let fail = 0;

  const onlyRaw = Array.isArray(params.onlyFolders) ? params.onlyFolders : [];
  const only = Array.from(
    new Set(onlyRaw.map((f) => String(f ?? '').trim()).filter((f) => f.length > 0)),
  );

  const folders = only.length > 0 ? only : listed;

  if (only.length > 0) {
    const missing = only.filter((f) => !listed.includes(f));
    if (missing.length > 0) {
      lines.push(
        `توجه: این پوشه‌ها در فهرست workspace=${ws} دیده نشدند و در صورت وجود فیزیکی باز هم ایمپورت امتحان می‌شوند: ${missing.join('، ')}`,
      );
    }
  }

  if (folders.length === 0) {
    lines.push(
      only.length > 0
        ? 'هیچ پوشه‌ای برای ایمپورت انتخاب نشده یا نامعتبر است.'
        : 'هیچ پوشهٔ اسپکی در spec-runtime یافت نشد (یا دسترسی لیست ندارید).',
    );
    return { ok: 0, fail: 0, lines };
  }

  for (const folder of folders) {
    const specFolder = String(folder).trim();
    if (!specFolder) continue;
    try {
      const detail = await fetchSpecJson<SpecRuntimeDetail>(
        `${SPEC_RUNTIME_API}/specs/${encodeURIComponent(specFolder)}?workspace=${ws}`,
      );
      await ensureProductRolesInIam(detail.productRoles);
      const exportBody = buildExportPayloadFromSpecRuntime(detail, specFolder);
      const titleHint = exportBody.frontends[0]?.title ?? null;
      await upsertIamAppForSpecFolder(specFolder, detail.productRoles, titleHint);
      const r = await iamApi.frontendSpecImport(exportBody, params.overwriteRoles);
      ok += 1;
      lines.push(
        `«${specFolder}»: ایمپورت بخش‌ها — ${r.created ?? 0} ایجاد، ${r.updated ?? 0} به‌روزرسانی.`,
      );
    } catch (e) {
      fail += 1;
      lines.push(`«${specFolder}»: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { ok, fail, lines };
}
