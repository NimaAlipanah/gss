import type { Request, Response, NextFunction } from 'express';

/**
 * لاگ ساده درخواست: متد، مسیر، کد وضعیت و زمان پاسخ.
 */
export function requestLog(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const log = `${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`;
    console.log(log);
  });
  next();
}
