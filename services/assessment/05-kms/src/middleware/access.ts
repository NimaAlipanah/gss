import type { Request, Response, NextFunction } from "express";

export function requireAnyRole(...rolePrefixes: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const roles = req.user?.roles ?? [];
    const active = req.user?.activeRole ?? "";
    const ok = rolePrefixes.some(
      (p) => active.startsWith(p) || roles.some((r) => r.startsWith(p) || r.includes(p))
    );
    if (!ok) {
      res.status(403).json({ code: "FORBIDDEN", message: "دسترسی به این عملیات مجاز نیست" });
      return;
    }
    next();
  };
}

export function stripClientBypass<T extends Record<string, unknown>>(body: T): Partial<T> {
  const ban = new Set([
    "status", "final_score", "organ_path", "organization_level", "created_by",
    "is_locked", "*_bypass", "total_cost", "eligibility",
  ]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body || {})) {
    if (ban.has(k) || k.endsWith("_bypass") || k.startsWith("_")) continue;
    out[k] = v;
  }
  return out as Partial<T>;
}
