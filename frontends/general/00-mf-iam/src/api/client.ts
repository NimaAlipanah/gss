const BASE = '/api/v1/iam';
const BASE_ENTITY_ORGANS = '/api/v1/base-entity/organs';
const BASE_ENTITY_PERSONS_DISPLAY_NAMES = '/api/v1/base-entity/persons/display-names';
const BASE_ENTITY_PROFILES = '/api/v1/base-entity/profiles';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', ...options });
  if (res.status === 403) {
    const err = new Error('دسترسی غیرمجاز. شما به این بخش دسترسی ندارید.');
    (err as Error & { status: number }).status = 403;
    throw err;
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    const msg = (err as { message?: string }).message || res.statusText;
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface ApiAccessRule {
  id: number;
  path_prefix: string;
  method: string;
  allowed_roles: string[];
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface IamRole {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface RulesListResponse {
  data: ApiAccessRule[];
  total: number;
  limit: number;
  offset: number;
}

export interface RolesListResponse {
  data: IamRole[];
  total: number;
  limit: number;
  offset: number;
}

export interface GatewayApiItem {
  id: number;
  path: string;
  method: string;
  is_enabled: boolean;
  first_seen_at: string | null;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GatewayApisListResponse {
  data: GatewayApiItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface IamUser {
  id: number;
  ucid: string;
  persons_ucid: string;
  display_name: string | null;
  status: number;
  roles: string[];
  created_at: string;
  updated_at: string;
}

export interface UsersListResponse {
  data: IamUser[];
  total: number;
  limit: number;
  offset: number;
}

export interface PathPatternItem {
  id: number;
  prefix: string;
  param_name: string;
  sort_order: number | null;
  created_at: string;
  updated_at: string;
}

export interface PathPatternsListResponse {
  data: PathPatternItem[];
  total: number;
  limit: number;
  offset: number;
}

// ——— مرجع‌های نوتیشن نقش (اپ، پک، نام نقش، مسیر سازمانی) ———
export interface IamAppItem {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
  /** نوتیشن نقش‌های مرتبط با این اپ (اختیاری) */
  related_roles: string[] | null;
  created_at: string;
  updated_at: string;
}
export interface IamPackageItem {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}
export interface IamRoleNameItem {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}
export interface IamOrganPathItem {
  id: number;
  path: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}
export interface IamTagItem {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface IamRefListResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface PersonProfileRequestItem {
  id: number;
  requester_user_id: number;
  person_rand_id: string;
  or_rand_id: string;
  role_id: number | null;
  branch: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by_user_id: number | null;
  reviewed_at: string | null;
  comment: string | null;
  created_at: string;
  updated_at: string;
}

/** آیتم سازمان از base-entity (برای مسیر دقیق در نوتیشن نقش). سرویس 02-base-entity با camelCase برمی‌گرداند. */
export interface BaseEntityOrganItem {
  row_id?: number;
  rowId?: number;
  rand_id?: string;
  randId?: string;
  name: string | null;
  path: string[] | null;
  local_id?: string | null;
  localId?: string | null;
  status?: number;
}

/** جستجوی سازمان‌ها از base-entity با نام و مسیر */
export async function getBaseEntityOrgans(params: { q?: string; limit?: number }): Promise<{ data: BaseEntityOrganItem[]; total: number }> {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set('q', params.q.trim());
  if (params.limit != null) sp.set('limit', String(params.limit));
  const url = `${BASE_ENTITY_ORGANS}${sp.toString() ? `?${sp}` : ''}`;
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { message?: string }).message || 'خطا در دریافت لیست سازمان‌ها');
  }
  const json = await res.json();
  const data = (json as { data?: BaseEntityOrganItem[] }).data ?? [];
  const pagination = (json as { pagination?: { total?: number } }).pagination;
  const total = (json as { total?: number }).total ?? pagination?.total ?? 0;
  return { data: Array.isArray(data) ? data : [], total };
}

/** ایجاد پروفایل شخص–سازمان در base-entity (فرانت مستقیماً به /api/v1/base-entity درخواست می‌زند) */
export async function createBaseEntityProfile(body: {
  pr_rand_id: string;
  or_rand_id: string;
  branch?: string;
  or_path?: string[] | null;
}): Promise<unknown> {
  const today = new Date().toISOString().slice(0, 10);
  const res = await fetch(BASE_ENTITY_PROFILES, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pr_rand_id: body.pr_rand_id,
      or_rand_id: body.or_rand_id,
      branch: body.branch ?? 'default',
      or_path: body.or_path ?? null,
      status: 1,
      start_date: today,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json as { message?: string }).message || 'خطا در ثبت پروفایل در base-entity.';
    throw new Error(msg);
  }
  return json;
}

export const iamApi = {
  // ——— Rules ———
  getRules: (params?: { path_prefix?: string; method?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.path_prefix) sp.set('path_prefix', params.path_prefix);
    if (params?.method) sp.set('method', params.method);
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    const q = sp.toString();
    return fetchJson<RulesListResponse>(`${BASE}/rules${q ? `?${q}` : ''}`);
  },

  getRule: (id: number) =>
    fetchJson<ApiAccessRule>(`${BASE}/rules/${id}`),

  createRule: (body: { path_prefix: string; method?: string; allowed_roles?: string[]; is_public?: boolean }) =>
    fetchJson<ApiAccessRule>(`${BASE}/rules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateRule: (id: number, body: Partial<{ path_prefix: string; method: string; allowed_roles: string[]; is_public: boolean }>) =>
    fetchJson<ApiAccessRule>(`${BASE}/rules/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  deleteRule: (id: number) =>
    fetchJson<void>(`${BASE}/rules/${id}`, { method: 'DELETE' }),

  /** اعتبارسنجی یک مقدار نقش برای allowed_roles (نقش ساده یا نقش با مسیر و wildcard). */
  validateRole: (q: string) =>
    fetchJson<{ valid: boolean; error?: string; parsed?: { roleSpec: string; organPath: string | null; tag: string | null } }>(
      `${BASE}/rules/validate-role?q=${encodeURIComponent(q)}`
    ),

  // ——— Roles ———
  getRoles: (params?: { limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    const q = sp.toString();
    return fetchJson<RolesListResponse>(`${BASE}/roles${q ? `?${q}` : ''}`);
  },

  getRole: (id: number) =>
    fetchJson<IamRole>(`${BASE}/roles/${id}`),

  createRole: (body: { name: string; title?: string | null; description?: string | null }) =>
    fetchJson<IamRole>(`${BASE}/roles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateRole: (id: number, body: Partial<{ name: string; title: string | null; description: string | null }>) =>
    fetchJson<IamRole>(`${BASE}/roles/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  deleteRole: (id: number) =>
    fetchJson<void>(`${BASE}/roles/${id}`, { method: 'DELETE' }),

  // ——— Gateway APIs (لیست APIهای عبوری از گیت‌وی، فعال/غیرفعال) ———
  getGatewayApis: (params?: { path?: string; method?: string; is_enabled?: boolean; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.path) sp.set('path', params.path);
    if (params?.method) sp.set('method', params.method);
    if (params?.is_enabled !== undefined) sp.set('is_enabled', String(params.is_enabled));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    const q = sp.toString();
    return fetchJson<GatewayApisListResponse>(`${BASE}/gateway-apis${q ? `?${q}` : ''}`);
  },

  getGatewayApi: (id: number) =>
    fetchJson<GatewayApiItem>(`${BASE}/gateway-apis/${id}`),

  updateGatewayApi: (id: number, body: Partial<{ path: string; method: string; is_enabled: boolean }>) =>
    fetchJson<GatewayApiItem>(`${BASE}/gateway-apis/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  deleteGatewayApi: (id: number) =>
    fetchJson<void>(`${BASE}/gateway-apis/${id}`, { method: 'DELETE' }),

  // ——— الگوهای مسیر (برای نرمال‌سازی مسیر در گیت‌وی) ———
  getPathPatterns: (params?: { prefix?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.prefix) sp.set('prefix', params.prefix);
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    const q = sp.toString();
    return fetchJson<PathPatternsListResponse>(`${BASE}/path-patterns${q ? `?${q}` : ''}`);
  },

  getPathPattern: (id: number) =>
    fetchJson<PathPatternItem>(`${BASE}/path-patterns/${id}`),

  createPathPattern: (body: { prefix: string; param_name: string; sort_order?: number | null }) =>
    fetchJson<PathPatternItem>(`${BASE}/path-patterns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updatePathPattern: (id: number, body: Partial<{ prefix: string; param_name: string; sort_order: number | null }>) =>
    fetchJson<PathPatternItem>(`${BASE}/path-patterns/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  deletePathPattern: (id: number) =>
    fetchJson<void>(`${BASE}/path-patterns/${id}`, { method: 'DELETE' }),

  // ——— Users (مدیریت کاربران و بازنشانی رمز عبور) ———
  createUser: (body: { persons_ucid: string; password: string; display_name?: string | null; status?: number }) =>
    fetchJson<IamUser>(`${BASE}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  getUsers: (params?: { q?: string; status?: number; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.status !== undefined) sp.set('status', String(params.status));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    const query = sp.toString();
    return fetchJson<UsersListResponse>(`${BASE}/users${query ? `?${query}` : ''}`);
  },

  getUser: (id: number) =>
    fetchJson<IamUser>(`${BASE}/users/${id}`),

  updateUser: (id: number, body: Partial<{ display_name: string | null; status: number; persons_ucid: string }>) =>
    fetchJson<IamUser>(`${BASE}/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  resetUserPassword: (id: number, new_password: string) =>
    fetchJson<{ success: boolean; message: string }>(`${BASE}/users/${id}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ new_password }),
    }),

  // ——— مرجع اپ‌ها ———
  getIamApps: (params?: { q?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    return fetchJson<IamRefListResponse<IamAppItem>>(`${BASE}/iam-apps${sp.toString() ? `?${sp}` : ''}`);
  },
  createIamApp: (body: { name: string; title?: string | null; description?: string | null; related_roles?: string[] }) =>
    fetchJson<IamAppItem>(`${BASE}/iam-apps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  updateIamApp: (id: number, body: Partial<{ name: string; title: string | null; description: string | null; related_roles: string[] }>) =>
    fetchJson<IamAppItem>(`${BASE}/iam-apps/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  deleteIamApp: (id: number) => fetchJson<void>(`${BASE}/iam-apps/${id}`, { method: 'DELETE' }),

  // ——— مرجع پک‌ها ———
  getIamPackages: (params?: { q?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    return fetchJson<IamRefListResponse<IamPackageItem>>(`${BASE}/iam-packages${sp.toString() ? `?${sp}` : ''}`);
  },
  createIamPackage: (body: { name: string; title?: string | null; description?: string | null }) =>
    fetchJson<IamPackageItem>(`${BASE}/iam-packages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  updateIamPackage: (id: number, body: Partial<{ name: string; title: string | null; description: string | null }>) =>
    fetchJson<IamPackageItem>(`${BASE}/iam-packages/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  deleteIamPackage: (id: number) => fetchJson<void>(`${BASE}/iam-packages/${id}`, { method: 'DELETE' }),

  // ——— مرجع نام نقش‌ها ———
  getIamRoleNames: (params?: { q?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    return fetchJson<IamRefListResponse<IamRoleNameItem>>(`${BASE}/iam-role-names${sp.toString() ? `?${sp}` : ''}`);
  },
  createIamRoleName: (body: { name: string; title?: string | null; description?: string | null }) =>
    fetchJson<IamRoleNameItem>(`${BASE}/iam-role-names`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  updateIamRoleName: (id: number, body: Partial<{ name: string; title: string | null; description: string | null }>) =>
    fetchJson<IamRoleNameItem>(`${BASE}/iam-role-names/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  deleteIamRoleName: (id: number) => fetchJson<void>(`${BASE}/iam-role-names/${id}`, { method: 'DELETE' }),

  // ——— مرجع مسیرهای سازمانی ———
  getIamOrganPaths: (params?: { q?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    return fetchJson<IamRefListResponse<IamOrganPathItem>>(`${BASE}/iam-organ-paths${sp.toString() ? `?${sp}` : ''}`);
  },
  createIamOrganPath: (body: { path: string; title?: string | null }) =>
    fetchJson<IamOrganPathItem>(`${BASE}/iam-organ-paths`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  updateIamOrganPath: (id: number, body: Partial<{ path: string; title: string | null }>) =>
    fetchJson<IamOrganPathItem>(`${BASE}/iam-organ-paths/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  deleteIamOrganPath: (id: number) => fetchJson<void>(`${BASE}/iam-organ-paths/${id}`, { method: 'DELETE' }),

  // ——— مرجع تگ‌ها ———
  getIamTags: (params?: { q?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    return fetchJson<IamRefListResponse<IamTagItem>>(`${BASE}/iam-tags${sp.toString() ? `?${sp}` : ''}`);
  },
  createIamTag: (body: { name: string; title?: string | null; description?: string | null }) =>
    fetchJson<IamTagItem>(`${BASE}/iam-tags`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  updateIamTag: (id: number, body: Partial<{ name: string; title: string | null; description: string | null }>) =>
    fetchJson<IamTagItem>(`${BASE}/iam-tags/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  deleteIamTag: (id: number) => fetchJson<void>(`${BASE}/iam-tags/${id}`, { method: 'DELETE' }),

  // ——— درخواست‌های اعطای پروفایل/نقش به شخص (ذخیره در SSO، پس از تایید در base-entity) ———
  listPersonProfileRequests: (params?: { my?: boolean; status?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.my) sp.set('my', 'true');
    if (params?.status) sp.set('status', params.status);
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    return fetchJson<{ data: PersonProfileRequestItem[]; total: number; limit: number; offset: number }>(
      `${BASE}/person-profile-requests${sp.toString() ? `?${sp}` : ''}`
    );
  },
  getPersonProfileRequest: (id: number) =>
    fetchJson<PersonProfileRequestItem>(`${BASE}/person-profile-requests/${id}`),
  createPersonProfileRequest: (body: { person_rand_id: string; or_rand_id: string; role_id?: number | null; branch?: string }) =>
    fetchJson<PersonProfileRequestItem>(`${BASE}/person-profile-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  reviewPersonProfileRequest: (id: number, body: { status: 'approved' | 'rejected'; comment?: string | null }) =>
    fetchJson<PersonProfileRequestItem>(`${BASE}/person-profile-requests/${id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  // ——— اعطای مستقیم پروفایل (مدیر): ایجاد در base-entity + ثبت لاگ در SSO ———
  directAssignProfile: (body: { pr_rand_id: string; or_rand_id: string; branch?: string; or_path?: string[] | null }) =>
    fetchJson<{ ok: boolean; data?: unknown; message?: string }>(`${BASE}/person-profile-assign/direct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pr_rand_id: body.pr_rand_id,
        or_rand_id: body.or_rand_id,
        branch: body.branch ?? 'default',
        or_path: body.or_path ?? null,
      }),
    }),

  // ——— لاگ اعطای پروفایل (مستقیم و تایید نهایی) ———
  listProfileAssignAudit: (params?: { my?: boolean; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.my) sp.set('my', 'true');
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.offset != null) sp.set('offset', String(params.offset));
    return fetchJson<{ data: ProfileAssignAuditItem[]; total: number; limit: number; offset: number }>(
      `${BASE}/person-profile-audit${sp.toString() ? `?${sp}` : ''}`
    );
  },
  /** ثبت لاگ اعطای مستقیم (بعد از ایجاد پروفایل در base-entity از سمت فرانت) */
  recordProfileAssignAudit: (body: { pr_rand_id: string; or_rand_id: string; branch?: string }) =>
    fetchJson<{ ok: boolean; message?: string }>(`${BASE}/person-profile-audit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pr_rand_id: body.pr_rand_id,
        or_rand_id: body.or_rand_id,
        branch: body.branch ?? 'default',
      }),
    }),

  // ——— بخش‌های فرانت (ایمپورت از entity-core و نگاشت نقش) ———
  /** خروجی spec از entity-core برای ایمپورت در IAM (فراخوانی از طریق Gateway) */
  frontendSpecExportFromEntityCore: () =>
    fetchJson<{ exportedAt: string; frontends: FrontendSpecExportFrontend[] }>(
      '/api/v1/entity-core/frontends/export-for-iam',
      { credentials: 'include' }
    ),
  /** ایمپورت spec به IAM؛ بدنه = خروجی frontendSpecExportFromEntityCore. overwrite_roles=true نقش‌های قبلی را پاک می‌کند. */
  frontendSpecImport: (body: { exportedAt?: string; frontends: FrontendSpecExportFrontend[] }, overwriteRoles?: boolean) => {
    const q = overwriteRoles ? '?overwrite_roles=true' : '';
    return fetchJson<{ ok: boolean; message: string; created: number; updated: number }>(`${BASE}/frontend-spec/import${q}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  },
  /** لیست بخش‌های فرانت (با فیلتر اختیاری frontend_slug) */
  frontendSpecGetSections: (frontendSlug?: string) => {
    const q = frontendSlug ? `?frontend_slug=${encodeURIComponent(frontendSlug)}` : '';
    return fetchJson<{ data: FrontendAccessSectionItem[]; total: number }>(`${BASE}/frontend-spec/sections${q}`);
  },
  /** به‌روزرسانی نقش‌های مجاز یک بخش */
  frontendSpecUpdateSection: (id: number, body: { allowed_roles: string[] }) =>
    fetchJson<FrontendAccessSectionItem>(`${BASE}/frontend-spec/sections/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
};

export interface ProfileAssignAuditItem {
  id: number;
  actor_user_id: number;
  action_type: 'direct_assign' | 'approve';
  person_rand_id: string;
  or_rand_id: string;
  branch: string;
  request_id: number | null;
  created_at: string;
}

/** یک بخش فرانت در خروجی export-for-iam از entity-core */
export interface FrontendSpecExportFrontend {
  slug: string;
  name: string;
  title?: string | null;
  description?: string | null;
  base_url?: string;
  pages: {
    path_pattern: string;
    name: string;
    title?: string | null;
    description?: string | null;
    sort_order: number;
    /** اگر باشد، روی بخش «صفحه بدون مسیر» یا به‌عنوان پیش‌فرض مسیرها اعمال می‌شود (ایمپورت از spec-runtime). */
    allowed_roles?: string[];
    routes?: {
      path: string;
      name: string;
      title?: string | null;
      function_type?: string;
      sort_order: number;
      meta?: Record<string, unknown> | null;
      allowed_roles?: string[];
    }[];
  }[];
}

/** رکورد بخش فرانت در IAM (بعد از ایمپورت) */
export interface FrontendAccessSectionItem {
  id: number;
  frontend_slug: string;
  section_key: string;
  path_full: string | null;
  label: string | null;
  sort_order: number;
  allowed_roles: string[];
  created_at: string;
  updated_at: string;
}

export interface PersonDisplayNameItem {
  randId: string;
  firstName: string | null;
  lastName: string | null;
  nationalCode: string;
  displayName: string;
}

/** دریافت نمایش‌نام اشخاص بر اساس لیست rand_idها (با یک درخواست تجمیعی) */
export async function getPersonDisplayNamesByRandIds(ids: string[]): Promise<Record<string, string>> {
  const unique = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim())));
  if (unique.length === 0) return {};

  const sp = new URLSearchParams();
  sp.set('ids', unique.join(','));

  const res = await fetch(`${BASE_ENTITY_PERSONS_DISPLAY_NAMES}?${sp.toString()}`, { credentials: 'include' });
  if (!res.ok) {
    // در صورت خطا، موقتاً مپ خالی برگردانده می‌شود تا UI نشکند
    return {};
  }
  const json = await res.json().catch(() => ({}));
  const data = (json as { data?: PersonDisplayNameItem[] }).data ?? [];
  const map: Record<string, string> = {};
  for (const item of data) {
    if (item && item.randId) {
      map[item.randId] = item.displayName || item.randId;
    }
  }
  return map;
}

export interface OrganDisplayInfo {
  randId: string;
  name: string | null;
  path: string[] | null;
}

/** دریافت نام/مسیر سازمان بر اساس لیست rand_idها؛ برای کارایی، نتایج در سمت فراخوان ذخیره و تکرار نمی‌شوند. */
export async function getOrganDisplayInfoByIds(ids: string[]): Promise<Record<string, OrganDisplayInfo>> {
  const unique = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim())));
  if (unique.length === 0) return {};

  const entries = await Promise.all(
    unique.map(async (id) => {
      try {
        const res = await fetch(`${BASE_ENTITY_ORGANS}/${encodeURIComponent(id)}`, { credentials: 'include' });
        if (!res.ok) return null;
        const json = await res.json().catch(() => ({}));
        const data = (json as { data?: { randId?: string; name?: string | null; path?: string[] | null } }).data;
        if (!data || !data.randId) return null;
        return [data.randId, { randId: data.randId, name: data.name ?? null, path: data.path ?? null }] as const;
      } catch {
        return null;
      }
    })
  );

  const map: Record<string, OrganDisplayInfo> = {};
  for (const entry of entries) {
    if (entry) {
      const [randId, info] = entry;
      map[randId] = info;
    }
  }
  return map;
}
