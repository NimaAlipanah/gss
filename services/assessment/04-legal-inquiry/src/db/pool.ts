import { Pool } from "pg";

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is required");
    pool = new Pool({
      connectionString,
      // جداول محصول زیر اسکیمای lims هستند (الگوی product-database).
      options: "-c search_path=lims,public",
    });
  }
  return pool;
}
