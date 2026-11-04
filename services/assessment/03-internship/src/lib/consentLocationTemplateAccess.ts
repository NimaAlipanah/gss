import type { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { isInternshipAppManager, isInternshipHqExpert } from './hqAccess.js';
import { assertModuleWriteAccess } from './internshipModuleAccess.js';

/** فرم مرجع رضایت‌نامه: مدیر اپ، کارشناس ستاد، یا write در ماتریس hq_runtime */
export function requireConsentLocationTemplateWrite(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user?.id) {
    res.status(401).json({ ok: false, message: 'عدم احراز هویت' });
    return;
  }
  if (isInternshipAppManager(req) || isInternshipHqExpert(req)) {
    next();
    return;
  }
  void assertModuleWriteAccess(req, 'hq_runtime')
    .then((gate) => {
      if (!gate.ok) {
        res.status(gate.status).json({ ok: false, message: gate.message });
        return;
      }
      next();
    })
    .catch(next);
}
