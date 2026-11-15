import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

/** مقادیر .env فقط وقتی در محیط نیستند. داکر و آزمون می‌توانند روی آن بنویسند. */
function loadLocalEnv(): void {
  const candidates = [resolve(__dirname, "../.env"), resolve(process.cwd(), ".env"), resolve(process.cwd(), "backend/.env")];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const eq = trimmed.indexOf("=");
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      if (process.env[key] == null || process.env[key] === "") process.env[key] = value;
    }
    return;
  }
}

loadLocalEnv();

const DEV_JWT = "dev-only-change-me-lims-jwt-secret-32b";
const DEV_DATA = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const DEV_BLIND = "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";
const DEV_PARGAR = "dev-pargar-key";

export function mockLoginAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.AUTH_MODE === "mock" && env.NODE_ENV !== "production";
}

export function assertProductionConfig(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== "production") return;
  const problems: string[] = [];
  if (env.AUTH_MODE === "mock") problems.push("AUTH_MODE");
  if (!env.JWT_SECRET || env.JWT_SECRET === DEV_JWT) problems.push("JWT_SECRET");
  if (!env.DATA_KEY_HEX || env.DATA_KEY_HEX === DEV_DATA) problems.push("DATA_KEY_HEX");
  if (!env.BLIND_KEY_HEX || env.BLIND_KEY_HEX === DEV_BLIND) problems.push("BLIND_KEY_HEX");
  if (!env.PARGAR_API_KEY || env.PARGAR_API_KEY === DEV_PARGAR) problems.push("PARGAR_API_KEY");
  if (problems.length) {
    throw new Error(`پیکربندی تولید نامعتبر است: ${problems.join(", ")}`);
  }
}
