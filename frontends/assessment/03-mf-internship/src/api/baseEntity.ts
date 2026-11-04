import { BASE_ENTITY_API_BASE } from './config';
import { orgPathTier, splitOrgPath } from '../roles';

export interface OrganLabels {
  school: string;
  region: string;
  province: string;
}

function normalizePathKey(path: string): string {
  return String(path || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

function lookupOrganName(names: Record<string, string>, path: string | null | undefined): string {
  if (!path) return '';
  const key = normalizePathKey(path);
  if (names[key]) return names[key]!;
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(names)) {
    if (normalizePathKey(k).toLowerCase() === lower) return v;
  }
  return '';
}

const ORGAN_NAME_TTL_MS = 120_000;
const organNameByPathCache = new Map<string, { at: number; name: string }>();
const organChunkInflight = new Map<string, Promise<Record<string, string>>>();
const organBatchWaiters: Array<{
  paths: string[];
  resolve: (value: Record<string, string>) => void;
}> = [];
let organBatchScheduled = false;

function readCachedOrganName(path: string): string | null {
  const row = organNameByPathCache.get(path);
  if (!row || Date.now() - row.at > ORGAN_NAME_TTL_MS) return null;
  return row.name;
}

function writeOrganNamesToCache(names: Record<string, string>): void {
  const at = Date.now();
  for (const [path, name] of Object.entries(names)) {
    const key = normalizePathKey(path);
    if (!key) continue;
    organNameByPathCache.set(key, { at, name: String(name || '') });
  }
}

async function fetchOrganNamesChunk(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};

  const chunkKey = uniq.slice().sort().join('|');
  const inflight = organChunkInflight.get(chunkKey);
  if (inflight) return inflight;

  const promise = (async () => {
    const out: Record<string, string> = {};
    const qs = uniq.map((p) => encodeURIComponent(p)).join(',');
    try {
      const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/by-paths?paths=${qs}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: Record<string, string> } | null;
      if (res.ok && json?.ok && json.data && typeof json.data === 'object') {
        Object.assign(out, json.data);
        writeOrganNamesToCache(out);
      }
    } catch {
      /* optional — UI falls back to empty labels */
    } finally {
      organChunkInflight.delete(chunkKey);
    }
    return out;
  })();

  organChunkInflight.set(chunkKey, promise);
  return promise;
}

function flushOrganBatchWaiters(): void {
  organBatchScheduled = false;
  const waiters = organBatchWaiters.splice(0);
  if (waiters.length === 0) return;

  const unionPaths = [
    ...new Set(waiters.flatMap((w) => w.paths.map((p) => normalizePathKey(p))).filter(Boolean)),
  ];

  void (async () => {
    const fetchedByPath: Record<string, string> = {};
    const chunkSize = 64;
    for (let i = 0; i < unionPaths.length; i += chunkSize) {
      const chunk = unionPaths.slice(i, i + chunkSize);
      const fetched = await fetchOrganNamesChunk(chunk);
      for (const path of chunk) {
        const name = lookupOrganName(fetched, path);
        if (name) fetchedByPath[path] = name;
      }
    }

    for (const waiter of waiters) {
      const subset: Record<string, string> = {};
      for (const path of waiter.paths) {
        const key = normalizePathKey(path);
        const cached = readCachedOrganName(key);
        if (cached != null) subset[key] = cached;
        else if (fetchedByPath[key]) subset[key] = fetchedByPath[key];
      }
      waiter.resolve(subset);
    }
  })();
}

function scheduleOrganNamesFetch(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return Promise.resolve({});

  return new Promise((resolve) => {
    organBatchWaiters.push({ paths: uniq, resolve });
    if (!organBatchScheduled) {
      organBatchScheduled = true;
      queueMicrotask(flushOrganBatchWaiters);
    }
  });
}

/** نام سازمان‌ها به ازای مسیر — همان الگوی pre-register / exam-centers */
export async function getOrganNamesByPaths(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};

  const out: Record<string, string> = {};
  const missing: string[] = [];

  for (const path of uniq) {
    const cached = readCachedOrganName(path);
    if (cached != null) out[path] = cached;
    else missing.push(path);
  }

  if (missing.length === 0) return out;

  const fetched = await scheduleOrganNamesFetch(missing);
  return { ...out, ...fetched };
}

const ORGAN_LOCAL_ID_TTL_MS = 120_000;
const organLocalIdByPathCache = new Map<string, { at: number; localId: string }>();
const organLocalIdChunkInflight = new Map<string, Promise<Record<string, string>>>();

function readCachedOrganLocalId(path: string): string | null {
  const row = organLocalIdByPathCache.get(path);
  if (!row || Date.now() - row.at > ORGAN_LOCAL_ID_TTL_MS) return null;
  return row.localId;
}

function writeOrganLocalIdsToCache(localIds: Record<string, string>): void {
  const at = Date.now();
  for (const [path, localId] of Object.entries(localIds)) {
    const key = normalizePathKey(path);
    if (!key) continue;
    organLocalIdByPathCache.set(key, { at, localId: String(localId || '').trim() });
  }
}

async function fetchOrganLocalIdsChunk(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};

  const chunkKey = uniq.slice().sort().join('|');
  const inflight = organLocalIdChunkInflight.get(chunkKey);
  if (inflight) return inflight;

  const promise = (async () => {
    const out: Record<string, string> = {};
    const qs = uniq.map((p) => encodeURIComponent(p)).join(',');
    try {
      const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/local-ids-by-paths?paths=${qs}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: Record<string, string>;
      } | null;
      if (res.ok && json?.ok && json.data && typeof json.data === 'object') {
        Object.assign(out, json.data);
        writeOrganLocalIdsToCache(out);
      }
    } catch {
      /* optional */
    } finally {
      organLocalIdChunkInflight.delete(chunkKey);
    }
    return out;
  })();

  organLocalIdChunkInflight.set(chunkKey, promise);
  return promise;
}

/** کد واحد (local_id) به ازای مسیر سازمان — برای برچسب مدرسه در UI */
export async function getOrganLocalIdsByPaths(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};

  const out: Record<string, string> = {};
  const missing: string[] = [];

  for (const path of uniq) {
    const cached = readCachedOrganLocalId(path);
    if (cached != null) out[path] = cached;
    else missing.push(path);
  }

  if (missing.length === 0) return out;

  const chunkSize = 64;
  for (let i = 0; i < missing.length; i += chunkSize) {
    const chunk = missing.slice(i, i + chunkSize);
    const fetched = await fetchOrganLocalIdsChunk(chunk);
    for (const path of chunk) {
      const localId = lookupOrganName(fetched, path);
      if (localId) out[path] = localId;
    }
  }

  return out;
}

/** برچسب مدرسه/منطقه/استان از مسیر IAM فعال */
export async function resolveOrganLabels(orgPath: string | null | undefined): Promise<OrganLabels> {
  const parts = splitOrgPath(orgPath);
  const anchor = parts.path || (orgPath ? normalizePathKey(orgPath) : null);
  const pathsToFetch = [parts.path, parts.provincePath, parts.regionPath, anchor]
    .filter(Boolean)
    .map((p) => normalizePathKey(p!));
  const names = await getOrganNamesByPaths(pathsToFetch);
  const tier = orgPathTier(anchor || orgPath || '');

  if (tier === 'school') {
    return {
      school: lookupOrganName(names, parts.path || anchor),
      region: lookupOrganName(names, parts.regionPath),
      province: lookupOrganName(names, parts.provincePath),
    };
  }
  if (tier === 'region') {
    return {
      school: '',
      region: lookupOrganName(names, parts.path || anchor),
      province: lookupOrganName(names, parts.provincePath),
    };
  }
  if (tier === 'province') {
    return {
      school: '',
      region: '',
      province: lookupOrganName(names, parts.path || anchor),
    };
  }
  return { school: '', region: '', province: '' };
}

/** سلسله‌مراتب سازمان — با vocational_only=1 فقط هنرستان (stagetype ۱۲/۱۵/۳۷) */
export async function getOrganHierarchy(
  parentPath: string,
  options?: { vocationalOnly?: boolean },
): Promise<{ type?: string; items?: Array<{ path?: string; name?: string }> } | null> {
  const path = normalizePathKey(parentPath);
  if (!path) return null;
  const qs = new URLSearchParams({ parentPath: path });
  if (options?.vocationalOnly) qs.set('vocational_only', '1');
  try {
    const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/hierarchy?${qs}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: { type?: string; items?: Array<{ path?: string; name?: string }> };
    } | null;
    if (!res.ok || !json?.ok || !json.data) return null;
    return json.data;
  } catch {
    return null;
  }
}

/** آیا مسیر، هنرستان مجاز کارورزی است (sida2.stagetype_id ∈ {12,15,37}) */
export async function checkVocationalSchoolPaths(
  paths: string[],
): Promise<Record<string, boolean>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};
  const qs = uniq.map((p) => encodeURIComponent(p)).join(',');
  try {
    const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/vocational-check?paths=${qs}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: Record<string, boolean>;
    } | null;
    if (!res.ok || !json?.ok || !json.data) return {};
    return json.data;
  } catch {
    return {};
  }
}

export type StudentFamilyGuardian = {
  firstName: string;
  lastName: string;
  fullName: string;
  nationalCode: string;
  phone: string;
  relation: 'father' | 'mother' | '';
};

export type StudentFamilyProfile = {
  firstName: string;
  lastName: string;
  fullName: string;
  nationalCode: string;
  grade: number | null;
};

export type StudentFamilyFromBaseEntity = {
  student: StudentFamilyProfile | null;
  guardian: StudentFamilyGuardian | null;
};

function readPersonField(person: Record<string, unknown> | null | undefined, ...keys: string[]): string {
  if (!person) return '';
  for (const key of keys) {
    const s = String(person[key] ?? '').trim();
    if (s) return s;
  }
  return '';
}

function pickMobileFromContacts(contacts: Array<Record<string, unknown>> | undefined): string {
  const rows = Array.isArray(contacts) ? contacts : [];
  const preferred = ['mobile', 'cellphone', 'cell', 'phone', 'tel', 'mobile_phone'];
  const hit =
    rows.find((c) => preferred.includes(String(c.contactType ?? c.type ?? '').trim().toLowerCase())) ??
    rows[0];
  const raw = String(hit?.contactValue ?? hit?.value ?? '').replace(/\D/g, '');
  if (raw.length === 11 && raw.startsWith('0')) return raw;
  if (raw.length === 10 && raw.startsWith('9')) return `0${raw}`;
  return raw.slice(0, 11);
}

function normalizeStudentFamilyPayload(data: Record<string, unknown>): StudentFamilyFromBaseEntity {
  const studentPerson = (data.student as { person?: Record<string, unknown> } | undefined)?.person;
  const studentFirst = readPersonField(studentPerson, 'firstName', 'fname');
  const studentLast = readPersonField(studentPerson, 'lastName', 'lname');
  const studentNat = readPersonField(studentPerson, 'natcode', 'nationalCode', 'national_code').replace(/\D/g, '');
  const gradeRaw = data.studentCurrentSchoolGrade;
  const grade =
    typeof gradeRaw === 'number' && Number.isFinite(gradeRaw) ? Math.trunc(gradeRaw) : null;

  const father = data.father as { person?: Record<string, unknown>; contacts?: Array<Record<string, unknown>> } | null | undefined;
  const mother = data.mother as { person?: Record<string, unknown>; contacts?: Array<Record<string, unknown>> } | null | undefined;

  let guardianBundle = father?.person ? father : null;
  let relation: StudentFamilyGuardian['relation'] = 'father';
  if (guardianBundle?.person) {
    const fp = `${readPersonField(guardianBundle.person, 'firstName', 'fname')} ${readPersonField(guardianBundle.person, 'lastName', 'lname')}`.trim();
    if (!fp) guardianBundle = null;
  }
  if (!guardianBundle && mother?.person) {
    guardianBundle = mother;
    relation = 'mother';
  }

  let guardian: StudentFamilyGuardian | null = null;
  if (guardianBundle?.person) {
    const gFirst = readPersonField(guardianBundle.person, 'firstName', 'fname');
    const gLast = readPersonField(guardianBundle.person, 'lastName', 'lname');
    guardian = {
      firstName: gFirst,
      lastName: gLast,
      fullName: [gFirst, gLast].filter(Boolean).join(' ').trim(),
      nationalCode: readPersonField(guardianBundle.person, 'natcode', 'nationalCode', 'national_code').replace(/\D/g, ''),
      phone: pickMobileFromContacts(guardianBundle.contacts),
      relation,
    };
  }

  return {
    student: studentPerson
      ? {
          firstName: studentFirst,
          lastName: studentLast,
          fullName: [studentFirst, studentLast].filter(Boolean).join(' ').trim(),
          nationalCode: studentNat,
          grade,
        }
      : null,
    guardian,
  };
}

export type BaseEntityPersonRow = {
  randId?: string;
  nationalCode?: string;
  natcode?: string;
  firstName?: string;
  lastName?: string;
  fatherName?: string;
};

/** خواندن natcode از entity.persons با rand_id یا row_id */
export async function fetchPersonByPersonId(personId: string): Promise<BaseEntityPersonRow> {
  const id = String(personId || '').trim();
  if (!id) throw new Error('شناسه شخص الزامی است.');
  const res = await fetch(`${BASE_ENTITY_API_BASE}/persons/${encodeURIComponent(id)}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    data?: Record<string, unknown>;
    message?: string;
  } | null;
  if (!res.ok || !json?.ok || !json.data) {
    throw new Error(json?.message || 'خطا در دریافت شخص از base-entity');
  }
  const row = json.data;
  return {
    randId: readPersonField(row, 'randId', 'rand_id'),
    nationalCode: readPersonField(row, 'natcode', 'nationalCode', 'national_code'),
    natcode: readPersonField(row, 'natcode', 'nationalCode', 'national_code'),
    firstName: readPersonField(row, 'firstName', 'fname'),
    lastName: readPersonField(row, 'lastName', 'lname'),
    fatherName: readPersonField(row, 'fatherName', 'father_name'),
  };
}

export async function fetchPersonNatcodeByPersonId(personId: string): Promise<string | null> {
  const person = await fetchPersonByPersonId(personId);
  const nat = String(person.natcode || person.nationalCode || '').replace(/\D/g, '').slice(0, 10);
  return nat.length === 10 ? nat : null;
}

/** خانواده هنرجو (خود هنرجو + پدر/مادر) — همان API پیش‌ثبت‌نام */
export async function fetchStudentFamilyByNationalCode(
  nationalCode: string,
): Promise<StudentFamilyFromBaseEntity> {
  const nat = String(nationalCode ?? '').replace(/\D/g, '').slice(0, 10);
  if (nat.length !== 10) {
    throw new Error('کد ملی هنرجو برای بارگذاری از پایگاه اشخاص معتبر نیست.');
  }
  const res = await fetch(
    `${BASE_ENTITY_API_BASE}/persons/prereg-student-family?natcode=${encodeURIComponent(nat)}`,
    { credentials: 'include', cache: 'no-store' },
  );
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    data?: Record<string, unknown>;
    message?: string;
  } | null;
  if (!res.ok || !json?.ok || !json.data) {
    throw new Error(json?.message || 'خطا در دریافت اطلاعات از پایگاه اشخاص');
  }
  return normalizeStudentFamilyPayload(json.data);
}

/** نام نمایشی شخص از persons_ucid — وقتی displayName در SSO خالی است */
export async function getPersonDisplayName(personRandId: string): Promise<string | null> {
  const id = String(personRandId || '').trim();
  if (!id) return null;
  try {
    const res = await fetch(
      `${BASE_ENTITY_API_BASE}/persons/display-names?ids=${encodeURIComponent(id)}`,
      { credentials: 'include', cache: 'no-store' },
    );
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: Array<{ displayName?: string }>;
    } | null;
    if (!res.ok || !json?.ok || !Array.isArray(json.data)) return null;
    const name = String(json.data[0]?.displayName || '').trim();
    return name || null;
  } catch {
    return null;
  }
}

function lookupOrganDetail(
  details: Record<string, Record<string, unknown>>,
  path: string,
): Record<string, unknown> | null {
  const key = normalizePathKey(path);
  if (!key) return null;
  const direct = details[key];
  if (direct && typeof direct === 'object') return direct;
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(details)) {
    if (normalizePathKey(k).toLowerCase() === lower && v && typeof v === 'object') return v;
  }
  return null;
}

/** جزئیات organ (شامل sida2) — برای شناسنامهٔ مدرسه در داشبورد مدیر */
export async function getOrganDetailsByPaths(
  paths: string[],
): Promise<Record<string, Record<string, unknown>>> {
  const uniq = [...new Set(paths.map((p) => normalizePathKey(p)).filter(Boolean))];
  if (uniq.length === 0) return {};
  const qs = uniq.map((p) => encodeURIComponent(p)).join(',');
  const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/details-by-paths?paths=${qs}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    data?: Record<string, Record<string, unknown>>;
  } | null;
  if (!res.ok || !json?.ok || !json.data || typeof json.data !== 'object') {
    throw new Error(`getOrganDetailsByPaths failed (${res.status || 0})`);
  }
  return json.data;
}

/**
 * پروفایل هویتی یک مدرسه از بیس‌انتیتی (details + نام استان/منطقه + کد).
 * همان fan-out که سرویس کارورزی برای آدرس/تلفن/جنسیت/نوع سازمان می‌خواند.
 * خطاهای شبکه/HTTP پرتاب می‌شوند تا UI retry نشان دهد (fail-closed).
 */
export async function lookupSchoolOrganizationByPath(schoolPath: string): Promise<{
  success: boolean;
  organization: Record<string, unknown> | null;
} | null> {
  const normalizedPath = normalizePathKey(schoolPath);
  if (!normalizedPath) return null;
  if (orgPathTier(normalizedPath) !== 'school') {
    return { success: true, organization: null };
  }

  const pathParts = splitOrgPath(normalizedPath);
  const lookupPaths = [normalizedPath, pathParts.provincePath, pathParts.regionPath].filter(
    (path): path is string => Boolean(path),
  );

  const [names, localIds, details] = await Promise.all([
    getOrganNamesByPaths(lookupPaths),
    getOrganLocalIdsByPaths([normalizedPath]),
    getOrganDetailsByPaths([normalizedPath]),
  ]);

  // فقط رکورد همان path — نه اولین value تصادفی از map
  const detail = lookupOrganDetail(details, normalizedPath);

  const pathArray = Array.isArray(detail?.path)
    ? (detail.path as unknown[]).map((item) => String(item || '').trim()).filter(Boolean)
    : [normalizedPath];

  const organization: Record<string, unknown> = {
    ...(detail && typeof detail === 'object' ? detail : {}),
    path: pathArray,
    organizationPath: pathArray.join(''),
    schoolPath: normalizedPath,
    name:
      lookupOrganName(names, normalizedPath) ||
      String(detail?.name || detail?.title || detail?.organTitle || '').trim(),
    title:
      lookupOrganName(names, normalizedPath) ||
      String(detail?.title || detail?.name || detail?.organTitle || '').trim(),
    local_id: lookupOrganName(localIds, normalizedPath) || detail?.local_id || detail?.localId || '',
    localId: lookupOrganName(localIds, normalizedPath) || detail?.localId || detail?.local_id || '',
    schoolCode: lookupOrganName(localIds, normalizedPath) || detail?.local_id || detail?.localId || '',
    provinceName: String(
      detail?.provinceName ||
        detail?.province_name ||
        (pathParts.provincePath ? lookupOrganName(names, pathParts.provincePath) : '') ||
        '',
    ).trim(),
    regionName: String(
      detail?.regionName ||
        detail?.region_name ||
        detail?.districtName ||
        detail?.district_name ||
        (pathParts.regionPath ? lookupOrganName(names, pathParts.regionPath) : '') ||
        '',
    ).trim(),
    provincePath: String(
      detail?.provincePath || detail?.province_path || pathParts.provincePath || '',
    ).trim(),
    regionPath: String(
      detail?.regionPath ||
        detail?.region_path ||
        detail?.districtPath ||
        pathParts.regionPath ||
        '',
    ).trim(),
  };

  return { success: true, organization };
}
