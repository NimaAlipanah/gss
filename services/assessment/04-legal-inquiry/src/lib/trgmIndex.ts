/** Ensure pg_trgm + GIN on inquiries.searchText. Soft-fail; never throw to caller. */

export type TrgmEnsureResult =
  | { ok: true }
  | { ok: false; stage: "extension" | "index"; message: string; code?: string };

export function pgErrorCode(error: unknown): string | undefined {
  const e = error as { code?: string; meta?: { code?: string }; cause?: { code?: string } };
  return e?.code ?? e?.meta?.code ?? e?.cause?.code;
}

export async function ensurePgTrgmIndex(exec: (sql: string) => Promise<unknown>): Promise<TrgmEnsureResult> {
  try {
    await exec(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
  } catch (error) {
    return {
      ok: false,
      stage: "extension",
      message: (error as Error).message,
      code: pgErrorCode(error),
    };
  }
  try {
    await exec(`
      CREATE INDEX IF NOT EXISTS inquiries_search_trgm
      ON inquiries USING gin ("searchText" gin_trgm_ops)
    `);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      stage: "index",
      message: (error as Error).message,
      code: pgErrorCode(error),
    };
  }
}

export type SimilarSearchMeta = {
  engine: "jaccard";
  trgmIndex: "ready" | "missing";
  degraded: boolean;
  note?: string;
};

export function similarSearchMeta(trgmReady: boolean): SimilarSearchMeta {
  if (trgmReady) {
    return { engine: "jaccard", trgmIndex: "ready", degraded: false };
  }
  return {
    engine: "jaccard",
    trgmIndex: "missing",
    degraded: true,
    note: "GIN pg_trgm index missing; FAQ similar uses in-memory Jaccard only (empty items ≠ index failure). Run databases/assessment/04-legal-inquiry/08-pg-trgm.sql as a role that can CREATE EXTENSION.",
  };
}
