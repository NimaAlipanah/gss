import type { Request, Response, NextFunction, RequestHandler } from "express";

export function asyncHandler(fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    fn(req, res).catch((err) => {
      const status = Number(err?.status || 500);
      res.status(status).json({ code: status === 403 ? "FORBIDDEN" : status === 409 ? "CONFLICT" : status === 404 ? "NOT_FOUND" : "ERROR", message: err?.message || "خطای داخلی" });
    });
  };
}

export function ok(res: Response, data: unknown, code = 200) {
  res.status(code).json(data);
}
