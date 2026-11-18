import { Pool } from "pg";

/** shortcut: read persons/upro via BASE_ENTITY_DATABASE_URL; switch to internal lookup when Platform adds it. */

let pool: Pool | null = null;

function resolveDatabaseUrl(): string {
  const explicit = String(process.env.BASE_ENTITY_DATABASE_URL || "").trim();
  if (explicit) return explicit;
  const host = process.env.BASE_ENTITY_DB_HOST || "127.0.0.1";
  const port = process.env.BASE_ENTITY_DB_PORT || "5434";
  const name = process.env.BASE_ENTITY_DB_NAME || "campaign_base_entity";
  const user = process.env.BASE_ENTITY_DB_USER || "campaign_app";
  const password = process.env.BASE_ENTITY_DB_PASSWORD || "";
  if (!password) throw new Error("BASE_ENTITY_DATABASE_URL (or BASE_ENTITY_DB_*) is required");
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${name}`;
}

function getPool(): Pool {
  if (!pool) pool = new Pool({ connectionString: resolveDatabaseUrl() });
  return pool;
}

export interface EntityPerson {
  randId: string;
  natcode: string;
  fullName: string;
}

export interface EntityProfile {
  rowId: number;
  prRandId: string;
  orRandId: string;
  branch: string;
  orPath: string[];
  status: number | null;
}

const LIMS_BRANCH_SQL = `(branch LIKE 'apps.legal-inquiry.roles.legal-inquiry:%' OR branch = 'roles.student')`;

export async function findPersonByNatcode(natcode: string): Promise<EntityPerson | null> {
  const code = String(natcode || "").replace(/\D/g, "");
  if (code.length < 8 || code.length > 12) return null;
  const { rows } = await getPool().query<{ rand_id: string; natcode: string; fname: string | null; lname: string | null }>(
    `SELECT rand_id, natcode, fname, lname FROM entity.persons WHERE regexp_replace(natcode, '\\D', '', 'g') = $1 LIMIT 1`,
    [code],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    randId: row.rand_id,
    natcode: row.natcode,
    fullName: [row.fname, row.lname].filter(Boolean).join(" ").trim() || row.natcode,
  };
}

export async function listLimsProfilesForPerson(prRandId: string): Promise<EntityProfile[]> {
  const { rows } = await getPool().query<{
    row_id: number;
    pr_rand_id: string;
    or_rand_id: string;
    branch: string;
    or_path: string[] | null;
    status: number | null;
  }>(
    `SELECT row_id, pr_rand_id, or_rand_id, branch, or_path, status
     FROM upro.person_organ_profiles
     WHERE pr_rand_id = $1 AND ${LIMS_BRANCH_SQL}
     ORDER BY row_id ASC`,
    [prRandId],
  );
  return rows.map((row) => ({
    rowId: row.row_id,
    prRandId: row.pr_rand_id,
    orRandId: row.or_rand_id,
    branch: row.branch,
    orPath: Array.isArray(row.or_path) ? row.or_path.map(String) : [],
    status: row.status,
  }));
}

export async function listLimsAssignments(limit = 200): Promise<
  Array<EntityProfile & { natcode: string; fullName: string }>
> {
  const { rows } = await getPool().query<{
    row_id: number;
    pr_rand_id: string;
    or_rand_id: string;
    branch: string;
    or_path: string[] | null;
    status: number | null;
    natcode: string;
    fname: string | null;
    lname: string | null;
  }>(
    `SELECT pr.row_id, pr.pr_rand_id, pr.or_rand_id, pr.branch, pr.or_path, pr.status,
            p.natcode, p.fname, p.lname
     FROM upro.person_organ_profiles pr
     JOIN entity.persons p ON p.rand_id = pr.pr_rand_id
     WHERE ${LIMS_BRANCH_SQL}
     ORDER BY p.lname NULLS LAST, p.fname NULLS LAST, pr.row_id
     LIMIT $1`,
    [limit],
  );
  return rows.map((row) => ({
    rowId: row.row_id,
    prRandId: row.pr_rand_id,
    orRandId: row.or_rand_id,
    branch: row.branch,
    orPath: Array.isArray(row.or_path) ? row.or_path.map(String) : [],
    status: row.status,
    natcode: row.natcode,
    fullName: [row.fname, row.lname].filter(Boolean).join(" ").trim() || row.natcode,
  }));
}

/** استان‌های زیر ستاد — مسیر یک‌سطحی IR2O2O… */
export async function listProvinceOrgans(): Promise<Array<{ orRandId: string; name: string; orPath: string }>> {
  const { rows } = await getPool().query<{ rand_id: string; name: string | null; path: string | null }>(
    `SELECT rand_id, name, path
     FROM entity.ir_organs
     WHERE path ~ '^IR2O2O[^O]+$'
       AND coalesce(name, '') <> ''
     ORDER BY name ASC`,
  );
  return rows
    .filter((row) => row.path)
    .map((row) => ({
      orRandId: row.rand_id,
      name: String(row.name).trim(),
      orPath: String(row.path),
    }));
}

export async function resolveOrgan(orRandId: string, orPath: string): Promise<{ orRandId: string; orPath: string } | null> {
  const { rows } = await getPool().query<{ rand_id: string; path: string | null }>(
    `SELECT rand_id, path FROM entity.ir_organs
     WHERE rand_id = $1 OR path = $2
     LIMIT 1`,
    [orRandId, orPath],
  );
  const row = rows[0];
  if (!row) return null;
  return { orRandId: row.rand_id, orPath: row.path || orPath };
}

export async function createInternalProfile(input: {
  pr_rand_id: string;
  or_rand_id: string;
  branch: string;
  or_path: string[];
}): Promise<Record<string, unknown>> {
  const base = String(process.env.BASE_ENTITY_URL || "http://127.0.0.1:4001").replace(/\/+$/, "");
  const secret =
    String(process.env.BASE_ENTITY_INTERNAL_SECRET || "").trim() ||
    String(process.env.INTERNAL_API_SECRET || "").trim();
  if (!secret) throw new Error("BASE_ENTITY_INTERNAL_SECRET is required");
  const res = await fetch(`${base}/api/v1/base-entity/internal/profiles`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Internal-Secret": secret,
    },
    body: JSON.stringify({
      pr_rand_id: input.pr_rand_id,
      or_rand_id: input.or_rand_id,
      branch: input.branch,
      or_path: input.or_path,
      status: 1,
    }),
  });
  const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: Record<string, unknown>; message?: string } | null;
  if (!res.ok || !json?.ok) {
    throw Object.assign(new Error(json?.message || `HTTP ${res.status}`), { status: res.status === 409 ? 409 : 502 });
  }
  return json.data ?? {};
}
