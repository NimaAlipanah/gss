import { readWritePools } from "./readWritePools";

/**
 * Gate H — read-only schema readiness. Never runs DDL/GRANT/seed.
 */
export async function checkSchemaReadiness(): Promise<{ ok: boolean; reason?: string }> {
  if (process.env.KMS_FORCE_SCHEMA_FAIL === "1") {
    return { ok: false, reason: "forced fail" };
  }
  try {
    const r = await readWritePools.read.query(
      `SELECT 1 AS ok FROM information_schema.tables
       WHERE table_schema = 'kms' AND table_name = 'knowledge' LIMIT 1`
    );
    if (!r.rowCount) return { ok: false, reason: "kms.knowledge missing — apply provisioning SQL" };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : "schema check failed" };
  }
}
