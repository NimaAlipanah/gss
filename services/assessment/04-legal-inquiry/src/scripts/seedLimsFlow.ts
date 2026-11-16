import { Pool } from "pg";

/** اجرای seed فلو روی flow_orchestrator — مثل psql -f ولی از node. */
async function main() {
  const { readFileSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  const sqlPath = resolve(__dirname, "../../../../../databases/assessment/04-legal-inquiry/flow-data/seed-workflow-lims.sql");
  const sql = readFileSync(sqlPath, "utf8");
  const pool = new Pool({ connectionString: "postgresql://postgres:postgres@127.0.0.1:5434/campaign_flow_orchestrator" });
  try {
    await pool.query(sql);
    const flows = await pool.query("SELECT key, version, status FROM flow_specs WHERE key LIKE 'lims.%'");
    console.log("flow_specs:", JSON.stringify(flows.rows));
    const forms = await pool.query("SELECT key, version, status FROM form_specs WHERE key LIKE 'lims.%'");
    console.log("form_specs:", JSON.stringify(forms.rows));
    const domains = await pool.query("SELECT id, name FROM domains WHERE id = 'lims'");
    console.log("domains:", JSON.stringify(domains.rows));
  } finally {
    await pool.end();
  }
}
void main();
