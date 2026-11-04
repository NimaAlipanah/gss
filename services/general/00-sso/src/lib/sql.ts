import { Model, Sequelize } from "sequelize";

type Dialect = "postgres" | "mysql" | "sqlite" | "mariadb" | "mssql";

/** Model class (constructor) with rawAttributes and getTableName */
type ModelClass = typeof Model & {
  rawAttributes: Record<string, SequelizeAttribute>;
  getTableName(): string | { tableName: string; schema: string };
  options: { schema?: string; tableName?: string; timestamps?: boolean };
};

interface SequelizeAttribute {
  type: unknown;
  allowNull?: boolean;
  primaryKey?: boolean;
  autoIncrement?: boolean;
  unique?: boolean | string;
  defaultValue?: unknown;
  comment?: string;
  references?: { model: string; key: string };
  onUpdate?: string;
  onDelete?: string;
}

/**
 * Quote identifier for SQL (schema.table → "schema"."table" in PostgreSQL).
 */
function quoteIdentifier(dialect: Dialect, name: string): string {
  if (dialect === "postgres" || dialect === "sqlite") {
    return name
      .split(".")
      .map((part) => `"${part.replace(/"/g, '""')}"`)
      .join(".");
  }
  if (dialect === "mysql" || dialect === "mariadb") {
    return name.split(".").map((part) => "`" + part.replace(/`/g, "``") + "`").join(".");
  }
  return name;
}

/**
 * Map Sequelize type to dialect-specific SQL type string.
 */
function getDialectType(attr: SequelizeAttribute, dialect: Dialect): string {
  const t = attr.type as { key?: string; type?: string; options?: { length?: number }; toString?: () => string };
  const key = (t && (t.key ?? (t as { _binary?: string })._binary)) as string | undefined;
  const len = t?.options?.length;
  const fallback = typeof t?.toString === "function" ? t.toString() : String(t);

  const pg = (k: string, suffix = ""): string => {
    switch (k) {
      case "INTEGER":
        return attr.autoIncrement ? "SERIAL" : "INTEGER";
      case "BIGINT":
        return attr.autoIncrement ? "BIGSERIAL" : "BIGINT";
      case "SMALLINT":
        return "SMALLINT";
      case "STRING":
        return len != null ? `VARCHAR(${len})` : "VARCHAR(255)";
      case "TEXT":
        return "TEXT";
      case "DATE":
      case "DATEONLY":
        return "TIMESTAMP WITH TIME ZONE";
      case "BOOLEAN":
        return "BOOLEAN";
      case "JSON":
      case "JSONB":
        return "JSONB";
      case "UUID":
        return "UUID";
      case "ARRAY":
        return "TEXT[]"; // or use options for element type
      case "DECIMAL":
      case "FLOAT":
      case "REAL":
        return (t as { _decimals?: number })._decimals != null ? "DECIMAL" : "DOUBLE PRECISION";
      default:
        return len != null ? `${fallback}(${len})` : fallback;
    }
  };

  const mysql = (k: string): string => {
    switch (k) {
      case "INTEGER":
      case "BIGINT":
      case "SMALLINT":
        return (attr.autoIncrement ? `${k} AUTO_INCREMENT` : k) as string;
      case "STRING":
        return len != null ? `VARCHAR(${len})` : "VARCHAR(255)";
      case "TEXT":
        return "TEXT";
      case "DATE":
      case "DATEONLY":
        return "DATETIME";
      case "BOOLEAN":
        return "TINYINT(1)";
      case "JSON":
      case "JSONB":
        return "JSON";
      case "UUID":
        return "CHAR(36)";
      case "ARRAY":
        return "JSON";
      default:
        return len != null ? `${fallback}(${len})` : fallback;
    }
  };

  const sqlite = (k: string): string => {
    switch (k) {
      case "INTEGER":
      case "BIGINT":
      case "SMALLINT":
        return attr.autoIncrement ? "INTEGER" : "INTEGER";
      case "STRING":
        return "TEXT";
      case "TEXT":
      case "DATE":
      case "DATEONLY":
      case "JSON":
      case "JSONB":
      case "UUID":
      case "BOOLEAN":
        return "TEXT";
      case "ARRAY":
        return "TEXT";
      default:
        return "TEXT";
    }
  };

  const k = key ?? fallback.split("(")[0];
  if (dialect === "postgres") return pg(k);
  if (dialect === "mysql" || dialect === "mariadb") return mysql(k);
  if (dialect === "sqlite") return sqlite(k);
  return len != null ? `${fallback}(${len})` : fallback;
}

/**
 * Resolve default value to SQL expression (DEFAULT ...).
 */
function getDefaultValueSQL(
  defaultValue: unknown,
  dialect: Dialect
): string | null {
  if (defaultValue === undefined || defaultValue === null) return null;

  // Sequelize literal: { val: 'NOW()' } or similar
  const literalVal =
    typeof defaultValue === "object" &&
    defaultValue !== null &&
    "val" in defaultValue &&
    typeof (defaultValue as { val: string }).val === "string"
      ? (defaultValue as { val: string }).val
      : null;
  if (literalVal != null) return literalVal;

  // DataTypes.NOW / fn that gets replaced at runtime
  if (typeof defaultValue === "function") {
    const name = (defaultValue as () => void).name || "";
    if (/now|current_timestamp/i.test(name))
      return dialect === "postgres" ? "NOW()" : "CURRENT_TIMESTAMP";
  }

  // Symbol or special (e.g. DataTypes.NOW / UUIDV4 in some versions)
  if (typeof defaultValue === "symbol") {
    const desc = defaultValue.toString();
    if (/now|current_timestamp/i.test(desc))
      return dialect === "postgres" ? "NOW()" : "CURRENT_TIMESTAMP";
    if (/uuid|uuidv4/i.test(desc))
      return dialect === "postgres" ? "gen_random_uuid()" : "UUID()";
  }

  // String that looks like a function name
  if (typeof defaultValue === "string") {
    const u = defaultValue.toUpperCase();
    if (u === "NOW" || u.includes("NOW()") || u.includes("CURRENT_TIMESTAMP"))
      return dialect === "postgres" ? "NOW()" : "CURRENT_TIMESTAMP";
    if (u.includes("UUID"))
      return dialect === "postgres" ? "gen_random_uuid()" : "UUID()";
    return `'${String(defaultValue).replace(/'/g, "''")}'`;
  }

  if (defaultValue instanceof Date)
    return `'${defaultValue.toISOString()}'`;

  if (typeof defaultValue === "number") return String(defaultValue);
  if (typeof defaultValue === "boolean")
    return dialect === "postgres" ? (defaultValue ? "TRUE" : "FALSE") : defaultValue ? "1" : "0";

  return null;
}

/**
 * Build full table name (schema.table) and quote it for the dialect.
 */
function getQuotedTableName(model: ModelClass, dialect: Dialect): string {
  const name = model.getTableName();
  const tableName =
    typeof name === "string"
      ? name
      : `${(name as { schema?: string }).schema ?? "public"}.${(name as { tableName: string }).tableName}`;
  return quoteIdentifier(dialect, tableName);
}

/**
 * Generate CREATE TABLE SQL from a Sequelize model.
 * Supports PostgreSQL, MySQL/MariaDB, and SQLite with proper types and defaults.
 */
export async function generateCreateTableSQL(
  sequelize: Sequelize,
  model: ModelClass
): Promise<string> {
  const dialect = sequelize.getDialect() as Dialect;
  const quotedTable = getQuotedTableName(model, dialect);
  const attributes = model.rawAttributes;
  const columnDefs: string[] = [];

  for (const key of Object.keys(attributes)) {
    const attr = attributes[key];
    const quotedKey = quoteIdentifier(dialect, key);
    let colDef = `${quotedKey} ${getDialectType(attr, dialect)}`;

    // PostgreSQL SERIAL/BIGSERIAL already imply NOT NULL and default
    const isPgSerial =
      dialect === "postgres" &&
      (attr.autoIncrement === true &&
        (String((attr.type as { key?: string })?.key ?? "").match(/integer|bigint/i)));

    if (!isPgSerial) {
      if (attr.allowNull === false) colDef += " NOT NULL";
    }

    if (attr.autoIncrement && dialect !== "postgres") colDef += " AUTO_INCREMENT";

    const defaultSql = getDefaultValueSQL(attr.defaultValue, dialect);
    if (defaultSql != null) colDef += ` DEFAULT ${defaultSql}`;

    if (attr.primaryKey) colDef += " PRIMARY KEY";
    if (attr.unique === true) colDef += " UNIQUE";

    columnDefs.push(colDef);
  }

  const sql = `CREATE TABLE IF NOT EXISTS ${quotedTable} (\n  ${columnDefs.join(",\n  ")}\n);`;
  return sql;
}
