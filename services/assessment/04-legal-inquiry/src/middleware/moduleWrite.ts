import { NextFunction, Request, Response } from "express";
import { moduleWriteAllowed } from "../lib/moduleAccess";

const OPEN_POST = new Set([
  "/api/auth/login",
  "/api/auth/captcha",
  "/api/integrations/pargar/inbound",
]);

export function moduleWriteGate(req: Request, res: Response, next: NextFunction): void {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    next();
    return;
  }
  const path = (req.url || "").split("?")[0] || "";
  if (OPEN_POST.has(path)) {
    next();
    return;
  }
  const userId = String(req.headers["x-user-id"] ?? "").trim();
  if (!userId) {
    next();
    return;
  }
  const activeRole = String(req.headers["x-active-role"] ?? "");
  const rolesHeader = String(req.headers["x-user-roles"] ?? "");
  moduleWriteAllowed(activeRole, rolesHeader)
    .then((allowed) => {
      if (allowed) {
        next();
        return;
      }
      res.status(403).json({
        statusCode: 403,
        message: "دسترسی شما به این بخش فقط مشاهده است و امکان ثبت یا تغییر وجود ندارد.",
        code: "MODULE_READ_ONLY",
      });
    })
    .catch(next);
}
