import type { Request, Response, NextFunction } from "express";

/**
 * Flow Runtime task.send — require x-internal-secret before any side-effect.
 * Fail-closed: missing/invalid → 403 (no side-effect).
 */
export function requireInternalSecret(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.FLOW_RUNTIME_INTERNAL_SECRET || "";
  const got = String(
    req.header("x-internal-secret") || req.header("x-flow-internal-secret") || ""
  );
  const strict =
    process.env.KMS_REQUIRE_FLOW_CALLBACK_SECRET === "1" ||
    process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET === "1" ||
    process.env.NODE_ENV === "production";
  if (!expected) {
    if (strict) {
      res.status(403).json({
        code: "FORBIDDEN",
        message: "FLOW_RUNTIME_INTERNAL_SECRET not configured — fail-closed",
      });
      return;
    }
  }
  if (!expected || got !== expected) {
    res.status(403).json({ code: "FORBIDDEN", message: "internal secret missing or invalid" });
    return;
  }
  next();
}
