import { Router } from 'express';
import authRouter from './auth';
import impersonateRouter from './impersonate';
import externalSsoRouter from './externalSso';

const router = Router();
router.use('/', authRouter);
router.use('/impersonate', impersonateRouter);
router.use('/external', externalSsoRouter);
export default router;
