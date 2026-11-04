import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';
import { normalizeOrgPath, orgPathWithinScope } from './orgPath.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fdStr(row: LocationRegistrationRow, key: string): string {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  return str((fd as Record<string, unknown>)[key]);
}

function pickMajors(row: LocationRegistrationRow): string[] {
  const major = fdStr(row, 'major');
  if (!major) return [];
  return [major];
}

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((x) => str(x)).filter(Boolean);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((x) => str(x)).filter(Boolean);
    } catch {
      /* ignore */
    }
  }
  return [];
}

export type InternshipWorkplaceRow = {
  id: string;
  school_org_path: string;
  name: string;
  org_type: string;
  activity_field: string;
  province: string;
  region: string;
  address: string;
  phone: string;
  org_identifier: string;
  map_link: string;
  map_lat: string;
  map_lng: string;
  supervisor_first_name: string;
  supervisor_last_name: string;
  supervisor_national_id: string;
  supervisor_phone: string;
  supervisor_role: string;
  majors: string[];
  capacity_total: number | null;
  capacity_remaining: number | null;
  visibility_scope_type: string;
  visibility_scope_ids: string[];
  status: string;
  source_registration_id: string | null;
  created_by: string;
  meta: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

function mapWorkplaceRow(row: InternshipWorkplaceRow): InternshipWorkplaceRow {
  return {
    ...row,
    majors: parseJsonArray(row.majors),
    visibility_scope_ids: parseJsonArray(row.visibility_scope_ids),
    meta:
      row.meta && typeof row.meta === 'object' && !Array.isArray(row.meta)
        ? (row.meta as Record<string, unknown>)
        : {},
  };
}

export async function getWorkplaceById(id: string): Promise<InternshipWorkplaceRow | null> {
  const wid = str(id);
  if (!wid) return null;
  const r = await query<InternshipWorkplaceRow>(
    `SELECT * FROM internship.internship_workplaces WHERE id = $1::uuid LIMIT 1`,
    [wid],
  );
  const row = r.rows[0];
  return row ? mapWorkplaceRow(row) : null;
}

/** مرکز ساخته‌شده از ثبت محل (هر وضعیتی) — ایندکس یکتا روی source_registration_id */
export async function findWorkplaceBySourceRegistrationId(
  registrationId: string,
): Promise<InternshipWorkplaceRow | null> {
  const regId = str(registrationId);
  if (!regId) return null;
  const r = await query<InternshipWorkplaceRow>(
    `SELECT * FROM internship.internship_workplaces WHERE source_registration_id = $1::uuid LIMIT 1`,
    [regId],
  );
  const row = r.rows[0];
  return row ? mapWorkplaceRow(row) : null;
}

export type ListWorkplacesScope =
  | { kind: 'school'; schoolOrgPath: string }
  | { kind: 'territory'; orgPathPrefix: string }
  | { kind: 'all' };

function workplacesScopeClauses(
  scope: ListWorkplacesScope,
  status: string,
  search: string,
): { clauses: string[]; params: unknown[] } {
  const clauses: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (status !== 'any') {
    clauses.push(`LOWER(BTRIM(status)) = LOWER($${i++})`);
    params.push(status);
  }

  if (scope.kind === 'school') {
    const path = normalizeOrgPath(scope.schoolOrgPath);
    clauses.push(`BTRIM(school_org_path) = $${i++}`);
    params.push(path);
  } else if (scope.kind === 'territory') {
    const prefix = normalizeOrgPath(scope.orgPathPrefix);
    clauses.push(
      `(BTRIM(school_org_path) = $${i} OR BTRIM(school_org_path) LIKE $${i} || 'O%')`,
    );
    params.push(prefix);
    i += 1;
  }

  if (search) {
    clauses.push(
      `(name ILIKE $${i} OR activity_field ILIKE $${i} OR province ILIKE $${i} OR region ILIKE $${i} OR address ILIKE $${i})`,
    );
    params.push(`%${search}%`);
    i += 1;
  }

  return { clauses, params };
}

/** شمارش مراکز (بدون لیست کامل — برای KPI گزارش جامع). */
export async function countWorkplaces(opts: {
  scope: ListWorkplacesScope;
  status?: string;
  search?: string;
}): Promise<number> {
  const status = str(opts.status) || 'active';
  const search = str(opts.search);
  const { clauses, params } = workplacesScopeClauses(opts.scope, status, search);
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const r = await query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM internship.internship_workplaces ${where}`,
    params,
  );
  return Number(r.rows[0]?.n) || 0;
}

export async function listWorkplaces(opts: {
  scope: ListWorkplacesScope;
  status?: string;
  search?: string;
  /** null/undefined/≤0 = بدون سقف (کل قلمرو). */
  limit?: number | null;
}): Promise<InternshipWorkplaceRow[]> {
  const rawLimit = opts.limit == null ? null : Number(opts.limit);
  const unlimited = rawLimit == null || !Number.isFinite(rawLimit) || rawLimit <= 0;
  const limit = unlimited ? null : Math.min(Math.max(Math.trunc(rawLimit), 1), 100_000);
  const status = str(opts.status) || 'active';
  const search = str(opts.search);
  const { clauses, params } = workplacesScopeClauses(opts.scope, status, search);

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  let sql = `SELECT * FROM internship.internship_workplaces
     ${where}
     ORDER BY updated_at DESC`;
  if (limit != null) {
    params.push(limit);
    sql += ` LIMIT $${params.length}`;
  }
  const r = await query<InternshipWorkplaceRow>(sql, params);
  return r.rows.map(mapWorkplaceRow);
}

/** آیا کاربر با قلمرو داده‌شده می‌تواند این مرکز را ببیند؟ */
export function workplaceVisibleInScope(
  row: InternshipWorkplaceRow,
  scope: ListWorkplacesScope,
): boolean {
  if (scope.kind === 'all') return true;
  const schoolPath = normalizeOrgPath(row.school_org_path);
  if (scope.kind === 'school') {
    return schoolPath === normalizeOrgPath(scope.schoolOrgPath);
  }
  const prefix = normalizeOrgPath(scope.orgPathPrefix);
  return orgPathWithinScope(schoolPath, prefix) || schoolPath === prefix;
}

export async function upsertWorkplaceFromApprovedRegistration(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
  opts: { createdBy: string; schoolOrgPath: string },
): Promise<InternshipWorkplaceRow | null> {
  const registrationId = str(row.id);
  if (!registrationId) return null;

  const schoolOrgPath = str(opts.schoolOrgPath) || str(row.school_org_path);
  const schoolLocalId = fdStr(row, 'schoolLocalId') || schoolOrgPath;
  const visibilityScopeIds = schoolLocalId ? [schoolLocalId] : schoolOrgPath ? [schoolOrgPath] : [];
  const majors = pickMajors(row);
  const decisionMode = fdStr(row, 'decisionMode');
  const workplaceLocationScope =
    fdStr(row, 'workplaceLocationScope') ||
    fdStr(row, 'locationScope') ||
    (decisionMode === 'inside_school_classify' ? 'inside_school' : '') ||
    (decisionMode === 'standard' ? 'outside_school' : '');
  const schoolTypeGender =
    fdStr(row, 'schoolTypeGender') || fdStr(row, 'studentGender') || fdStr(row, 'gender');
  const meta: Record<string, unknown> = {
    schemaVersion: 1,
    sourceChannel: 'manager_approve_external',
    registrationId,
    studentUserId: row.student_user_id,
    studentName: row.student_name,
    approvalCode: fdStr(row, 'approvalCode') || str(row.tracking_code),
    visibilityHistory: [],
    workplaceLocationScope: workplaceLocationScope || undefined,
    locationScope: workplaceLocationScope || undefined,
    schoolTypeGender: schoolTypeGender || undefined,
    studentGender: fdStr(row, 'studentGender') || undefined,
  };

  const r = await query<InternshipWorkplaceRow>(
    `INSERT INTO internship.internship_workplaces (
       school_org_path, name, org_type, activity_field,
       province, region, address, phone, org_identifier,
       map_link, map_lat, map_lng,
       supervisor_first_name, supervisor_last_name, supervisor_national_id,
       supervisor_phone, supervisor_role,
       majors, capacity_total, capacity_remaining,
       visibility_scope_type, visibility_scope_ids,
       status, source_registration_id, created_by, meta
     ) VALUES (
       $1, $2, $3, $4,
       $5, $6, $7, $8, $9,
       $10, $11, $12,
       $13, $14, $15,
       $16, $17,
       $18::jsonb, $19, $20,
       $21, $22::jsonb,
       'active', $23::uuid, $24, $25::jsonb
     )
     ON CONFLICT (source_registration_id) WHERE source_registration_id IS NOT NULL
     DO UPDATE SET
       name = EXCLUDED.name,
       org_type = EXCLUDED.org_type,
       activity_field = EXCLUDED.activity_field,
       province = EXCLUDED.province,
       region = EXCLUDED.region,
       address = EXCLUDED.address,
       phone = EXCLUDED.phone,
       org_identifier = EXCLUDED.org_identifier,
       map_link = EXCLUDED.map_link,
       map_lat = EXCLUDED.map_lat,
       map_lng = EXCLUDED.map_lng,
       supervisor_first_name = EXCLUDED.supervisor_first_name,
       supervisor_last_name = EXCLUDED.supervisor_last_name,
       supervisor_national_id = EXCLUDED.supervisor_national_id,
       supervisor_phone = EXCLUDED.supervisor_phone,
       supervisor_role = EXCLUDED.supervisor_role,
       majors = EXCLUDED.majors,
       meta = internship.internship_workplaces.meta || EXCLUDED.meta,
       updated_at = NOW()
     RETURNING *`,
    [
      schoolOrgPath,
      str(row.org_name) || fdStr(row, 'orgName'),
      str(row.org_type) || fdStr(row, 'orgType') || 'private',
      fdStr(row, 'activityField'),
      str(row.province) || fdStr(row, 'province'),
      str(row.region) || fdStr(row, 'region'),
      fdStr(row, 'orgAddress'),
      fdStr(row, 'orgPhone'),
      fdStr(row, 'orgIdentifier'),
      fdStr(row, 'mapLink'),
      fdStr(row, 'mapLat'),
      fdStr(row, 'mapLng'),
      fdStr(row, 'supervisorFirstName'),
      fdStr(row, 'supervisorLastName'),
      fdStr(row, 'supervisorNationalId'),
      fdStr(row, 'supervisorPhone'),
      fdStr(row, 'supervisorRole'),
      JSON.stringify(majors),
      1,
      1,
      'school_only',
      JSON.stringify(visibilityScopeIds),
      registrationId,
      str(opts.createdBy),
      JSON.stringify(meta),
    ],
  );

  const saved = r.rows[0] ?? null;
  if (saved) {
    void req;
  }
  return saved ? mapWorkplaceRow(saved) : null;
}

export async function markRegistrationAddedToWorkplaceBank(
  registrationId: string,
  workplaceId: string,
): Promise<void> {
  const id = str(registrationId);
  if (!id) return;
  const row = await query<{ form_data: Record<string, unknown> | null }>(
    `SELECT form_data FROM internship.location_registrations WHERE id = $1`,
    [id],
  );
  const prev =
    row.rows[0]?.form_data && typeof row.rows[0].form_data === 'object'
      ? { ...(row.rows[0].form_data as Record<string, unknown>) }
      : {};
  prev.addedToLocationBankAt = new Date().toISOString();
  prev.workplaceBankId = workplaceId;
  await query(
    `UPDATE internship.location_registrations SET form_data = $2::jsonb, updated_at = NOW() WHERE id = $1`,
    [id, JSON.stringify(prev)],
  );
}

export type ManualWorkplaceInsertInput = {
  schoolOrgPath: string;
  name: string;
  orgType: string;
  activityField: string;
  province: string;
  region: string;
  address: string;
  phone: string;
  orgIdentifier: string;
  mapLink: string;
  mapLat: string;
  mapLng: string;
  supervisorFirstName: string;
  supervisorLastName: string;
  supervisorNationalId: string;
  supervisorPhone: string;
  supervisorRole: string;
  majors: string[];
  capacityTotal: number;
  visibilityScopeType: string;
  visibilityScopeIds: string[];
  createdBy: string;
  meta?: Record<string, unknown>;
};

export async function insertManualWorkplace(
  input: ManualWorkplaceInsertInput,
): Promise<InternshipWorkplaceRow> {
  const capacity = Math.max(1, Math.trunc(Number(input.capacityTotal) || 1));
  const meta = {
    schemaVersion: 1,
    sourceChannel: 'catalog_manual',
    ...(input.meta && typeof input.meta === 'object' ? input.meta : {}),
  };
  const r = await query<InternshipWorkplaceRow>(
    `INSERT INTO internship.internship_workplaces (
       school_org_path, name, org_type, activity_field,
       province, region, address, phone, org_identifier,
       map_link, map_lat, map_lng,
       supervisor_first_name, supervisor_last_name, supervisor_national_id,
       supervisor_phone, supervisor_role,
       majors, capacity_total, capacity_remaining,
       visibility_scope_type, visibility_scope_ids,
       status, source_registration_id, created_by, meta
     ) VALUES (
       $1, $2, $3, $4,
       $5, $6, $7, $8, $9,
       $10, $11, $12,
       $13, $14, $15,
       $16, $17,
       $18::jsonb, $19, $20,
       $21, $22::jsonb,
       'active', NULL, $23, $24::jsonb
     )
     RETURNING *`,
    [
      str(input.schoolOrgPath),
      str(input.name),
      str(input.orgType) || 'private',
      str(input.activityField),
      str(input.province),
      str(input.region),
      str(input.address),
      str(input.phone),
      str(input.orgIdentifier),
      str(input.mapLink),
      str(input.mapLat),
      str(input.mapLng),
      str(input.supervisorFirstName),
      str(input.supervisorLastName),
      str(input.supervisorNationalId),
      str(input.supervisorPhone),
      str(input.supervisorRole),
      JSON.stringify(Array.isArray(input.majors) ? input.majors : []),
      capacity,
      capacity,
      str(input.visibilityScopeType) || 'territory',
      JSON.stringify(Array.isArray(input.visibilityScopeIds) ? input.visibilityScopeIds : []),
      str(input.createdBy),
      JSON.stringify(meta),
    ],
  );
  return mapWorkplaceRow(r.rows[0]!);
}

export type ManualWorkplaceUpdateInput = {
  name: string;
  orgType: string;
  activityField: string;
  province: string;
  region: string;
  address: string;
  phone: string;
  orgIdentifier: string;
  mapLink: string;
  mapLat: string;
  mapLng: string;
  supervisorFirstName: string;
  supervisorLastName: string;
  supervisorNationalId: string;
  supervisorPhone: string;
  supervisorRole: string;
  majors: string[];
  capacityTotal: number;
};

export async function updateManualWorkplace(
  id: string,
  input: ManualWorkplaceUpdateInput,
): Promise<InternshipWorkplaceRow | null> {
  const wid = str(id);
  if (!wid) return null;
  const existing = await getWorkplaceById(wid);
  if (!existing) return null;

  const capacity = Math.max(1, Math.trunc(Number(input.capacityTotal) || 1));
  const used = Math.max(
    0,
    Number(existing.capacity_total || 0) - Number(existing.capacity_remaining || 0),
  );
  const remaining = Math.max(0, capacity - used);

  const r = await query<InternshipWorkplaceRow>(
    `UPDATE internship.internship_workplaces SET
       name = $2,
       org_type = $3,
       activity_field = $4,
       province = $5,
       region = $6,
       address = $7,
       phone = $8,
       org_identifier = $9,
       map_link = $10,
       map_lat = $11,
       map_lng = $12,
       supervisor_first_name = $13,
       supervisor_last_name = $14,
       supervisor_national_id = $15,
       supervisor_phone = $16,
       supervisor_role = $17,
       majors = $18::jsonb,
       capacity_total = $19,
       capacity_remaining = $20,
       updated_at = NOW()
     WHERE id = $1::uuid
     RETURNING *`,
    [
      wid,
      str(input.name),
      str(input.orgType) || existing.org_type || 'private',
      str(input.activityField),
      str(input.province),
      str(input.region),
      str(input.address),
      str(input.phone),
      str(input.orgIdentifier),
      str(input.mapLink),
      str(input.mapLat),
      str(input.mapLng),
      str(input.supervisorFirstName),
      str(input.supervisorLastName),
      str(input.supervisorNationalId),
      str(input.supervisorPhone),
      str(input.supervisorRole),
      JSON.stringify(Array.isArray(input.majors) ? input.majors : []),
      capacity,
      remaining,
    ],
  );
  const row = r.rows[0];
  return row ? mapWorkplaceRow(row) : null;
}

export async function updateWorkplaceStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<InternshipWorkplaceRow | null> {
  const wid = str(id);
  if (!wid) return null;
  const r = await query<InternshipWorkplaceRow>(
    `UPDATE internship.internship_workplaces
     SET status = $2, updated_at = NOW()
     WHERE id = $1::uuid
     RETURNING *`,
    [wid, status],
  );
  const row = r.rows[0];
  return row ? mapWorkplaceRow(row) : null;
}
