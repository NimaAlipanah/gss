import type { Request, Response, NextFunction } from "express";
import { isUuid } from "../lib/uuid";

export type GatewayUser = {
  userId: string;
  username: string;
  activeRole: string;
  roles: string[];
  workspaceId: string;
  organPath: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: GatewayUser;
    }
  }
}

/** Identity ONLY from Gateway-injected headers. */
export function requireGatewayUser(req: Request, res: Response, next: NextFunction): void {
  const userId = String(req.header("X-User-Id") || "").trim();
  if (!userId) {
    res.status(403).json({ code: "FORBIDDEN", message: "هویت از Gateway دریافت نشد" });
    return;
  }
  // Fail-closed: identity columns are uuid; non-UUID header (SSO persons mapping gap) must be 400, not 500 on INSERT.
  if (!isUuid(userId)) {
    res.status(400).json({
      code: "INVALID_USER_ID",
      message: "X-User-Id must be a UUID (SSO persons mapping missing)",
    });
    return;
  }
  const rolesRaw = String(req.header("X-User-Roles") || "");
  const roles = rolesRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const activeRole = String(req.header("X-Active-Role") || roles[0] || "");
  const organPath =
    activeRole.includes("@") ? activeRole.split("@")[1]?.split("#")[0] || "IR2O2" : "IR2O2";
  req.user = {
    userId,
    username: String(req.header("X-Username") || ""),
    activeRole,
    roles,
    workspaceId: String(req.header("X-Workspace-Id") || ""),
    organPath,
  };
  next();
}
