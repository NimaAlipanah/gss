// import { Router, Request, Response } from 'express';
// import { ProfileAssignAudit } from '../models';
// import { createProfileInBaseEntity } from '../services/baseEntityProfile';

// const router = Router();

// function getCurrentUserId(req: Request): number | null {
//   const h = req.headers['x-user-id'];
//   if (h == null) return null;
//   const n = parseInt(String(h), 10);
//   return Number.isNaN(n) ? null : n;
// }

/**
 * POST / — اعطای مستقیم پروفایل توسط مدیر: ایجاد در base-entity + ثبت لاگ در SSO
 * Body: { pr_rand_id, or_rand_id, branch?, or_path? }
 */
// router.post('/', async (req: Request, res: Response) => {
//   try {
//     const actorId = getCurrentUserId(req);
//     if (!actorId) {
//       res.status(401).json({ error: 'Unauthorized', message: 'کاربر احراز نشده است.' });
//       return;
//     }
//     const pr_rand_id = typeof req.body.pr_rand_id === 'string' ? req.body.pr_rand_id.trim() : '';
//     const or_rand_id = typeof req.body.or_rand_id === 'string' ? req.body.or_rand_id.trim() : '';
//     if (!pr_rand_id || !or_rand_id) {
//       res.status(400).json({ error: 'Bad Request', message: 'pr_rand_id و or_rand_id الزامی هستند.' });
//       return;
//     }
//     const branch = typeof req.body.branch === 'string' ? req.body.branch.trim() || 'default' : 'default';

//     const rawOrPath = req.body.or_path;
//     const or_path =
//       Array.isArray(rawOrPath) && rawOrPath.every((x) => typeof x === 'string' && x.trim())
//         ? (rawOrPath as string[])
//         : null;

//     const created = await createProfileInBaseEntity({
//       pr_rand_id,
//       or_rand_id,
//       branch,
//       or_path,
//     });
//     if (!created.ok) {
//       res.status(502).json({
//         error: 'Bad Gateway',
//         message: created.message || 'خطا در ایجاد پروفایل در سرویس سازمان‌ها.',
//       });
//       return;
//     }

//     await ProfileAssignAudit.create({
//       actor_user_id: actorId,
//       action_type: 'direct_assign',
//       person_rand_id: pr_rand_id,
//       or_rand_id,
//       branch,
//       request_id: null,
//     });

//     res.status(201).json({
//       ok: true,
//       data: created.data,
//       message: 'پروفایل ثبت و اقدام در لاگ ذخیره شد.',
//     });
//   } catch (err) {
//     console.error('Direct profile assign error:', err);
//     res.status(500).json({ error: 'Internal Server Error', message: 'خطا در ثبت.' });
//   }
// });

// export default router;
