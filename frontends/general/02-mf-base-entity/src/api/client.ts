const BASE = '/api/v1/base-entity';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', ...options });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    const msg = (err as { message?: string }).message || res.statusText;
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface Person {
  rowId: number;
  randId: string;
  createdAt?: string;
  updatedAt?: string;
  revisionSequence?: number;
  nationalName?: string | null;
  nationalCode: string;
  firstName?: string | null;
  lastName?: string | null;
  fatherName?: string | null;
  source?: string | null;
  altRandId?: string | null;
  status: number;
}

export interface PersonContact {
  rowId: number;
  randId: string;
  revisionSequence?: number;
  updatedAt?: string;
  contactType: string;
  contactValue: string;
  isVerified?: boolean | null;
  status: number;
}

export interface PersonDemographics {
  rowId?: number;
  randId?: string;
  revisionSequence?: number;
  updatedAt?: string;
  gender?: string | null;
  birthDate?: string | null;
  birthMeta?: Record<string, unknown> | null;
  status: number;
}

export interface PersonFamily {
  rowId: number;
  randId?: string;
  revisionSequence?: number;
  createdAt?: string;
  updatedAt?: string;
  familyRandId: string;
  relationship?: string | null;
  meta?: Record<string, unknown> | null;
  status?: number;
  personRowId?: number;
  personFirstName?: string | null;
  personLastName?: string | null;
  personNationalCode?: string | null;
}

export interface PersonProfession {
  rowId?: number;
  randId?: string;
  revisionSequence?: number;
  updatedAt?: string;
  meta?: Record<string, unknown> | null;
  status?: number;
}

export interface PersonFull {
  randId?: string;
  nationalCode?: string;
  firstName?: string | null;
  lastName?: string | null;
  fatherName?: string | null;
  cellphone?: string | null;
  birthDate?: string | null;
  birthMeta?: Record<string, unknown> | null;
  profession?: string | null;
  gender?: string | null;
  [key: string]: unknown;
}

export interface Profile {
  rowId: number;
  prRandId: string;
  orRandId: string;
  organName?: string;
  orPath: string[] | null;
  branch: string;
  status: number;
  meta: Record<string, unknown> | null;
  createdAt: string | null;
}

interface ListResponse<T> {
  ok: boolean;
  data: T[];
  pagination?: { page: number; limit: number; total: number };
}

interface OneResponse<T> {
  ok: boolean;
  data: T;
}

export const baseEntityApi = {
  // ——— Persons ———
  getPersons: (params?: { search?: string; status?: string; natcode?: string; page?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.search) sp.set('search', params.search);
    if (params?.status != null && params.status !== '') sp.set('status', String(params.status));
    if (params?.natcode) sp.set('natcode', params.natcode);
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    const q = sp.toString();
    return fetchJson<ListResponse<Person>>(`${BASE}/persons${q ? `?${q}` : ''}`);
  },

  getPerson: (id: string) =>
    fetchJson<OneResponse<Person>>(`${BASE}/persons/${id}`),

  createPerson: (body: {
    natcode: string;
    fname?: string | null;
    lname?: string | null;
    father_name?: string | null;
    natname?: string | null;
    source?: string | null;
    status?: number;
  }) =>
    fetchJson<OneResponse<Person>>(`${BASE}/persons`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updatePerson: (id: string, body: Partial<Pick<Person, 'nationalName' | 'nationalCode' | 'firstName' | 'lastName' | 'fatherName' | 'source' | 'altRandId' | 'status'>>) => {
    const payload: Record<string, unknown> = {};
    if (body.nationalName !== undefined) payload.natname = body.nationalName;
    if (body.nationalCode !== undefined) payload.natcode = body.nationalCode;
    if (body.firstName !== undefined) payload.fname = body.firstName;
    if (body.lastName !== undefined) payload.lname = body.lastName;
    if (body.fatherName !== undefined) payload.father_name = body.fatherName;
    if (body.source !== undefined) payload.source = body.source;
    if (body.altRandId !== undefined) payload.alt_rand_id = body.altRandId;
    if (body.status !== undefined) payload.status = body.status;
    return fetchJson<OneResponse<Person>>(`${BASE}/persons/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  // ——— Contacts ———
  getContacts: (personId: string) =>
    fetchJson<ListResponse<PersonContact>>(`${BASE}/persons/${personId}/contacts`),

  addContact: (personId: string, body: { type: string; value: string; isverif?: boolean; status?: number }) =>
    fetchJson<OneResponse<PersonContact>>(`${BASE}/persons/${personId}/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateContact: (personId: string, contactId: string, body: Partial<{ type: string; value: string; isverif: boolean; status: number }>) =>
    fetchJson<OneResponse<PersonContact>>(`${BASE}/persons/${personId}/contacts/${contactId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  deleteContact: (personId: string, contactId: string) =>
    fetchJson<{ ok: boolean; message?: string }>(`${BASE}/persons/${personId}/contacts/${contactId}`, { method: 'DELETE' }),

  // ——— Demographics ———
  getDemographics: (personId: string, includeSensitive?: boolean) => {
    const q = includeSensitive ? '?include_sensitive=true' : '';
    return fetchJson<OneResponse<PersonDemographics | null>>(`${BASE}/persons/${personId}/demographics${q}`);
  },

  putDemographics: (personId: string, body: { gender?: string | null; birth_date?: string | null; birth_meta?: Record<string, unknown> | null; status?: number }) =>
    fetchJson<OneResponse<PersonDemographics>>(`${BASE}/persons/${personId}/demographics`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  // ——— Family ———
  getFamily: (personId: string) =>
    fetchJson<ListResponse<PersonFamily>>(`${BASE}/persons/${personId}/family`),

  addFamily: (personId: string, body: { family_rand_id: string; relationship?: string; meta?: Record<string, unknown> }) =>
    fetchJson<OneResponse<PersonFamily>>(`${BASE}/persons/${personId}/family`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateFamily: (personId: string, rowId: number, body: Partial<{ relationship: string; meta: Record<string, unknown>; status: number }>) =>
    fetchJson<OneResponse<PersonFamily>>(`${BASE}/persons/${personId}/family/${rowId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  deleteFamily: (personId: string, rowId: number) =>
    fetchJson<{ ok: boolean }>(`${BASE}/persons/${personId}/family/${rowId}`, { method: 'DELETE' }),

  // ——— Profession ———
  getProfession: (personId: string) =>
    fetchJson<OneResponse<PersonProfession | null>>(`${BASE}/persons/${personId}/profession`),

  putProfession: (personId: string, body: { meta?: Record<string, unknown> | null; status?: number }) =>
    fetchJson<OneResponse<PersonProfession>>(`${BASE}/persons/${personId}/profession`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  // ——— Full ———
  getPersonFull: (personId: string) =>
    fetchJson<OneResponse<PersonFull>>(`${BASE}/persons/${personId}/full`),

  /** نمایش‌نام (نام + نام خانوادگی) برای لیست rand_idها؛ query: ids (کاما جدا) */
  getPersonDisplayNames: (ids: string[]) =>
    fetchJson<{ ok: boolean; data: { randId: string; displayName: string }[] }>(
      `${BASE}/persons/display-names?ids=${ids.filter(Boolean).join(',')}`
    ),

  // ——— Organs ———
  getOrgans: (params?: { page?: number; limit?: number; status?: string; local_id?: string; path?: string; path_level?: string; search?: string }) => {
    const sp = new URLSearchParams();
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.status != null && params.status !== '') sp.set('status', params.status);
    if (params?.local_id) sp.set('local_id', params.local_id);
    if (params?.path) sp.set('path', params.path);
    if (params?.path_level != null && params.path_level !== '') sp.set('path_level', params.path_level);
    if (params?.search) sp.set('search', params.search);
    const q = sp.toString();
    return fetchJson<ListResponse<Organ>>(`${BASE}/organs${q ? `?${q}` : ''}`);
  },

  getOrgan: (id: string) =>
    fetchJson<OneResponse<Organ>>(`${BASE}/organs/${id}`),

  createOrgan: (body: { name?: string; path?: string[]; meta?: Record<string, unknown>; sida?: unknown; local_id?: string; hrm?: unknown; sida2?: unknown; status?: number }) =>
    fetchJson<OneResponse<Organ>>(`${BASE}/organs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateOrgan: (id: string, body: Partial<{ name: string; path: string[]; meta: Record<string, unknown>; sida: unknown; local_id: string; hrm: unknown; sida2: unknown; status: number }>) =>
    fetchJson<OneResponse<Organ>>(`${BASE}/organs/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  getOrganHierarchy: (params?: { parentPath?: string; userPath?: string; userLevel?: string }) => {
    const sp = new URLSearchParams();
    if (params?.parentPath) sp.set('parentPath', params.parentPath);
    if (params?.userPath) sp.set('userPath', params.userPath);
    if (params?.userLevel) sp.set('userLevel', params.userLevel);
    const q = sp.toString();
    return fetchJson<OneResponse<{ type: string; basePath: string; items: { randId: string; localId: string; name: string; path: string }[] }>>(`${BASE}/organs/hierarchy${q ? `?${q}` : ''}`);
  },

  getOrganFinancial: (organId: string) =>
    fetchJson<ListResponse<OrganFinancial>>(`${BASE}/organs/${organId}/financial`),

  addOrganFinancial: (organId: string, body: { key: string; value: unknown; status?: number }) =>
    fetchJson<OneResponse<OrganFinancial>>(`${BASE}/organs/${organId}/financial`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  // ——— Organ classes ———
  getOrganClasses: (params?: { page?: number; limit?: number; status?: string; or_rand_id?: string; path?: string }) => {
    const sp = new URLSearchParams();
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.status != null && params.status !== '') sp.set('status', params.status);
    if (params?.or_rand_id) sp.set('or_rand_id', params.or_rand_id);
    if (params?.path) sp.set('path', params.path);
    const q = sp.toString();
    return fetchJson<ListResponse<OrganClass>>(`${BASE}/organ-classes${q ? `?${q}` : ''}`);
  },

  getOrganClass: (id: string) =>
    fetchJson<OneResponse<OrganClass>>(`${BASE}/organ-classes/${id}`),

  createOrganClass: (body: { name?: string; path?: string[]; or_rand_id?: string; or_path?: string[]; meta?: Record<string, unknown>; status?: number }) =>
    fetchJson<OneResponse<OrganClass>>(`${BASE}/organ-classes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateOrganClass: (id: string, body: Partial<OrganClass>) => {
    const payload: Record<string, unknown> = {};
    if (body.name !== undefined) payload.name = body.name;
    if (body.path !== undefined) payload.path = body.path;
    if (body.orRandId !== undefined) payload.or_rand_id = body.orRandId;
    if (body.orPath !== undefined) payload.or_path = body.orPath;
    if (body.meta !== undefined) payload.meta = body.meta;
    if (body.status !== undefined) payload.status = body.status;
    return fetchJson<OneResponse<OrganClass>>(`${BASE}/organ-classes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  // ——— Roles ———
  getRoles: (params?: { page?: number; limit?: number; status?: string; branch?: string; scope?: string; path?: string }) => {
    const sp = new URLSearchParams();
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.status != null && params.status !== '') sp.set('status', params.status);
    if (params?.branch) sp.set('branch', params.branch);
    if (params?.scope) sp.set('scope', params.scope);
    if (params?.path) sp.set('path', params.path);
    const q = sp.toString();
    return fetchJson<ListResponse<Role>>(`${BASE}/roles${q ? `?${q}` : ''}`);
  },

  getRole: (id: string) =>
    fetchJson<OneResponse<Role>>(`${BASE}/roles/${id}`),

  createRole: (body: { name: string; title?: string; path?: string[]; branch?: string; scope: string; start_date?: string; end_date?: string; meta?: Record<string, unknown>; status?: number }) =>
    fetchJson<OneResponse<Role>>(`${BASE}/roles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateRole: (id: string, body: Partial<Role>) => {
    const payload: Record<string, unknown> = {};
    if (body.name !== undefined) payload.name = body.name;
    if (body.title !== undefined) payload.title = body.title;
    if (body.path !== undefined) payload.path = body.path;
    if (body.branch !== undefined) payload.branch = body.branch;
    if (body.scope !== undefined) payload.scope = body.scope;
    if (body.startDate !== undefined) payload.start_date = body.startDate;
    if (body.endDate !== undefined) payload.end_date = body.endDate;
    if (body.meta !== undefined) payload.meta = body.meta;
    if (body.status !== undefined) payload.status = body.status;
    return fetchJson<OneResponse<Role>>(`${BASE}/roles/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  deleteRole: (id: string) =>
    fetchJson<{ ok: boolean; message?: string }>(`${BASE}/roles/${id}`, { method: 'DELETE' }),

  // ——— Profiles (person–organ, upro) ———
  getProfiles: (params?: { page?: number; limit?: number; pr_rand_id?: string; or_rand_id?: string; branch?: string; status?: number }) => {
    const sp = new URLSearchParams();
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.pr_rand_id) sp.set('pr_rand_id', params.pr_rand_id);
    if (params?.or_rand_id) sp.set('or_rand_id', params.or_rand_id);
    if (params?.branch) sp.set('branch', params.branch);
    if (params?.status != null) sp.set('status', String(params.status));
    const q = sp.toString();
    return fetchJson<ListResponse<Profile>>(`${BASE}/profiles${q ? `?${q}` : ''}`);
  },

  getProfile: (id: string) =>
    fetchJson<OneResponse<Profile>>(`${BASE}/profiles/${id}`),

  createProfile: (body: { pr_rand_id: string; or_rand_id: string; branch: string; or_path?: string[]; status?: number; meta?: Record<string, unknown> }) =>
    fetchJson<OneResponse<Profile>>(`${BASE}/profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateProfile: (id: string, body: Partial<{ pr_rand_id: string; or_rand_id: string; branch: string; or_path: string[]; status: number; meta: Record<string, unknown> }>) => {
    const payload: Record<string, unknown> = {};
    if (body.pr_rand_id !== undefined) payload.pr_rand_id = body.pr_rand_id;
    if (body.or_rand_id !== undefined) payload.or_rand_id = body.or_rand_id;
    if (body.branch !== undefined) payload.branch = body.branch;
    if (body.or_path !== undefined) payload.or_path = body.or_path;
    if (body.status !== undefined) payload.status = body.status;
    if (body.meta !== undefined) payload.meta = body.meta;
    return fetchJson<OneResponse<Profile>>(`${BASE}/profiles/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  deleteProfile: (id: string) =>
    fetchJson<{ ok: boolean; message?: string }>(`${BASE}/profiles/${id}`, { method: 'DELETE' }),

  // ——— Packs ———
  getPacks: (params?: { page?: number; limit?: number; status?: string; pr_rand_id?: string; path?: string }) => {
    const sp = new URLSearchParams();
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.status != null && params.status !== '') sp.set('status', params.status);
    if (params?.pr_rand_id) sp.set('pr_rand_id', params.pr_rand_id);
    if (params?.path) sp.set('path', params.path);
    const q = sp.toString();
    return fetchJson<ListResponse<Pack>>(`${BASE}/packs${q ? `?${q}` : ''}`);
  },

  getPack: (id: string) =>
    fetchJson<OneResponse<Pack>>(`${BASE}/packs/${id}`),

  createPack: (body: { pr_rand_id?: string; pr_row_id?: number; path?: string[]; units?: unknown; settings?: unknown; ac?: unknown; meta?: unknown; status?: number }) =>
    fetchJson<OneResponse<Pack>>(`${BASE}/packs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updatePack: (id: string, body: Partial<Pack>) => {
    const payload: Record<string, unknown> = {};
    if (body.prRowId !== undefined) payload.pr_row_id = body.prRowId;
    if (body.prRandId !== undefined) payload.pr_rand_id = body.prRandId;
    if (body.path !== undefined) payload.path = body.path;
    if (body.units !== undefined) payload.units = body.units;
    if (body.settings !== undefined) payload.settings = body.settings;
    if (body.accessControl !== undefined) payload.ac = body.accessControl;
    if (body.meta !== undefined) payload.meta = body.meta;
    if (body.status !== undefined) payload.status = body.status;
    return fetchJson<OneResponse<Pack>>(`${BASE}/packs/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  // ——— General packs ———
  getGeneralPacks: (params?: { page?: number; limit?: number; status?: string; pr_rand_id?: string; path?: string }) => {
    const sp = new URLSearchParams();
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.status != null && params.status !== '') sp.set('status', params.status);
    if (params?.pr_rand_id) sp.set('pr_rand_id', params.pr_rand_id);
    if (params?.path) sp.set('path', params.path);
    const q = sp.toString();
    return fetchJson<ListResponse<GeneralPack>>(`${BASE}/general-packs${q ? `?${q}` : ''}`);
  },

  getGeneralPack: (id: string) =>
    fetchJson<OneResponse<GeneralPack>>(`${BASE}/general-packs/${id}`),

  createGeneralPack: (body: { pr_rand_id?: string; pr_row_id?: number; path?: string[]; units?: unknown; settings?: unknown; meta?: unknown; status?: number }) =>
    fetchJson<OneResponse<GeneralPack>>(`${BASE}/general-packs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateGeneralPack: (id: string, body: Partial<GeneralPack>) => {
    const payload: Record<string, unknown> = {};
    if (body.prRowId !== undefined) payload.pr_row_id = body.prRowId;
    if (body.prRandId !== undefined) payload.pr_rand_id = body.prRandId;
    if (body.path !== undefined) payload.path = body.path;
    if (body.units !== undefined) payload.units = body.units;
    if (body.settings !== undefined) payload.settings = body.settings;
    if (body.meta !== undefined) payload.meta = body.meta;
    if (body.status !== undefined) payload.status = body.status;
    return fetchJson<OneResponse<GeneralPack>>(`${BASE}/general-packs/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  // ——— Packs config ———
  getPacksConfig: (params?: { page?: number; limit?: number; status?: string; pack_rand_id?: string; start_date_from?: string; start_date_to?: string }) => {
    const sp = new URLSearchParams();
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.status != null && params.status !== '') sp.set('status', params.status);
    if (params?.pack_rand_id) sp.set('pack_rand_id', params.pack_rand_id);
    if (params?.start_date_from) sp.set('start_date_from', params.start_date_from);
    if (params?.start_date_to) sp.set('start_date_to', params.start_date_to);
    const q = sp.toString();
    return fetchJson<ListResponse<PacksConfig>>(`${BASE}/packs-config${q ? `?${q}` : ''}`);
  },

  getPacksConfigOne: (id: string) =>
    fetchJson<OneResponse<PacksConfig>>(`${BASE}/packs-config/${id}`),

  createPacksConfig: (body: { pack?: string[]; config?: unknown; status?: number; start_date?: string; end_date?: string; report?: unknown; cartable?: unknown }) =>
    fetchJson<OneResponse<PacksConfig>>(`${BASE}/packs-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updatePacksConfig: (id: string, body: Partial<PacksConfig>) => {
    const payload: Record<string, unknown> = {};
    if (body.pack !== undefined) payload.pack = body.pack;
    if (body.config !== undefined) payload.config = body.config;
    if (body.status !== undefined) payload.status = body.status;
    if (body.startDate !== undefined) payload.start_date = body.startDate;
    if (body.endDate !== undefined) payload.end_date = body.endDate;
    if (body.report !== undefined) payload.report = body.report;
    if (body.cartable !== undefined) payload.cartable = body.cartable;
    return fetchJson<OneResponse<PacksConfig>>(`${BASE}/packs-config/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  // ——— Units ———
  getUnits: (params?: { page?: number; limit?: number; status?: string; pr_rand_id?: string; path?: string }) => {
    const sp = new URLSearchParams();
    if (params?.page != null) sp.set('page', String(params.page));
    if (params?.limit != null) sp.set('limit', String(params.limit));
    if (params?.status != null && params.status !== '') sp.set('status', params.status);
    if (params?.pr_rand_id) sp.set('pr_rand_id', params.pr_rand_id);
    if (params?.path) sp.set('path', params.path);
    const q = sp.toString();
    return fetchJson<ListResponse<Unit>>(`${BASE}/units${q ? `?${q}` : ''}`);
  },

  getUnit: (id: string) =>
    fetchJson<OneResponse<Unit>>(`${BASE}/units/${id}`),

  createUnit: (body: { pr_rand_id?: string; pr_row_id?: number; path?: string[]; content?: unknown; meta?: unknown; version?: string; status?: number }) =>
    fetchJson<OneResponse<Unit>>(`${BASE}/units`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  updateUnit: (id: string, body: Partial<Unit>) => {
    const payload: Record<string, unknown> = {};
    if (body.prRowId !== undefined) payload.pr_row_id = body.prRowId;
    if (body.prRandId !== undefined) payload.pr_rand_id = body.prRandId;
    if (body.path !== undefined) payload.path = body.path;
    if (body.content !== undefined) payload.content = body.content;
    if (body.meta !== undefined) payload.meta = body.meta;
    if (body.version !== undefined) payload.version = body.version;
    if (body.status !== undefined) payload.status = body.status;
    return fetchJson<OneResponse<Unit>>(`${BASE}/units/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  getUnitBranches: (unitId: string) =>
    fetchJson<ListResponse<UnitBranch>>(`${BASE}/units/${unitId}/branches`),

  addUnitBranch: (unitId: string, body: { pr_rand_id?: string; content?: unknown; meta?: unknown; version?: string; status?: number }) =>
    fetchJson<OneResponse<UnitBranch>>(`${BASE}/units/${unitId}/branches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  getUnitBranch: (unitId: string, branchId: string) =>
    fetchJson<OneResponse<UnitBranch>>(`${BASE}/units/${unitId}/branches/${branchId}`),

  updateUnitBranch: (unitId: string, branchId: string, body: Partial<UnitBranch>) => {
    const payload: Record<string, unknown> = {};
    if (body.prRandId !== undefined) payload.pr_rand_id = body.prRandId;
    if (body.content !== undefined) payload.content = body.content;
    if (body.meta !== undefined) payload.meta = body.meta;
    if (body.version !== undefined) payload.version = body.version;
    if (body.status !== undefined) payload.status = body.status;
    return fetchJson<OneResponse<UnitBranch>>(`${BASE}/units/${unitId}/branches/${branchId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  deleteUnitBranch: (unitId: string, branchId: string) =>
    fetchJson<{ ok: boolean; message?: string }>(`${BASE}/units/${unitId}/branches/${branchId}`, { method: 'DELETE' }),
};

export interface Organ {
  rowId: number;
  randId: string;
  createdAt?: string;
  updatedAt?: string;
  revisionSequence?: number;
  status: number;
  name: string;
  path?: string[] | null;
  metadata?: Record<string, unknown> | null;
  sida?: unknown;
  localId?: string | null;
  hrm?: unknown;
  sida2?: unknown;
}

export interface OrganFinancial {
  rowId: number;
  randId: string;
  key: string;
  value: unknown;
  status?: number;
  updatedAt?: string;
}

export interface OrganClass {
  rowId: number;
  randId: string;
  createdAt?: string;
  updatedAt?: string;
  revisionSequence?: number;
  status: number;
  name: string;
  path?: string[] | null;
  orRandId?: string | null;
  orPath?: string[] | null;
  meta?: Record<string, unknown> | null;
}

export interface Role {
  rowId: number;
  randId: string;
  createdAt?: string;
  updatedAt?: string;
  revSeq?: number;
  status: number;
  startDate?: string | null;
  endDate?: string | null;
  name: string;
  title?: string | null;
  path?: string[] | null;
  branch?: string | null;
  meta?: Record<string, unknown> | null;
  scope: string;
}

export interface Pack {
  rowId: number;
  randId: string;
  createdAt?: string;
  updatedAt?: string;
  revisionSequence?: number;
  prRowId?: number | null;
  prRandId?: string | null;
  status: number;
  meta?: Record<string, unknown> | null;
  path?: string[] | null;
  units?: unknown;
  settings?: unknown;
  accessControl?: unknown;
  personFirstName?: string | null;
  personLastName?: string | null;
  personNationalCode?: string | null;
}

export interface GeneralPack {
  rowId: number;
  randId: string;
  createdAt?: string;
  updatedAt?: string;
  prRowId?: number | null;
  prRandId?: string | null;
  status: number;
  meta?: Record<string, unknown> | null;
  path?: string[] | null;
  units?: unknown;
  settings?: unknown;
}

export interface PacksConfig {
  rowId: number;
  randId: string;
  pack?: string[];
  config?: unknown;
  status: number;
  startDate?: string | null;
  endDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  revisionSequence?: number;
  report?: unknown;
  cartable?: unknown;
  packRandId?: string | null;
}

export interface Unit {
  rowId: number;
  randId: string;
  createdAt?: string;
  updatedAt?: string;
  prRowId?: number | null;
  prRandId?: string | null;
  status: number;
  content?: unknown;
  meta?: unknown;
  path?: string[] | null;
  version?: string | null;
  revisionSequence?: number;
  personFirstName?: string | null;
  personLastName?: string | null;
  personNationalCode?: string | null;
}

export interface UnitBranch {
  rowId: number;
  randId: string;
  nuRandId?: string;
  createdAt?: string;
  updatedAt?: string;
  prRandId?: string | null;
  status: number;
  content?: unknown;
  meta?: unknown;
  version?: string | null;
  revisionSequence?: number;
}
