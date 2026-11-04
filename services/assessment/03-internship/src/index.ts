import './loadEnv.js';
import cors from 'cors';
import express from 'express';
import { asyncRoute, userFromGatewayHeaders } from './middleware/auth.js';
import { enforceVocationalSchoolRoles } from './middleware/vocationalSchoolRoles.js';
import timingPermissionsRouter from './routes/timingPermissions.js';
import locationRegistrationsRouter from './routes/locationRegistrations.js';
import schoolStudentsRouter from './routes/schoolStudents.js';
import guestStudentsRouter from './routes/guestStudents.js';
import studentProfileRouter from './routes/studentProfile.js';
import schoolCapacityRouter from './routes/schoolCapacity.js';
import sidaMajorsRouter from './routes/sidaMajors.js';
import internalMajorsRouter from './routes/internalMajors.js';
import flowCallbacksRouter from './routes/flowCallbacks.js';
import hqAdminRouter from './routes/hqAdmin.js';
import hqAnalyticsRouter from './routes/hqAnalytics.js';
import monitoringRouter from './routes/monitoring.js';
import classificationMonitoringRouter from './routes/classificationMonitoring.js';
import staffAssignmentMonitoringRouter from './routes/staffAssignmentMonitoring.js';
import permitVerificationRouter from './routes/permitVerification.js';
import locationVerificationRouter from './routes/locationVerification.js';
import configRouter from './routes/config.js';
import consentLocationTemplateRouter from './routes/consentLocationTemplate.js';
import operationalClassesRouter from './routes/operationalClasses.js';
import classificationCatalogRouter from './routes/classificationCatalog.js';
import personnelRouter from './routes/personnel.js';
import guestTeachersRouter from './routes/guestTeachers.js';
import managerGrantsRouter from './routes/managerGrants.js';
import courseStaffProfilesRouter from './routes/courseStaffProfiles.js';
import dailyReportsRouter from './routes/dailyReports.js';
import courseSurveysRouter from './routes/courseSurveys.js';
import {
  workplacesRouter,
  createWorkplaceExperiencesRouter,
} from './routes/workplaces.js';
import classGradesRouter from './routes/classGrades.js';
import studentCertificatesRouter from './routes/studentCertificates.js';
import studentPortraitsRouter from './routes/studentPortraits.js';
import certificateVerificationRouter from './routes/certificateVerification.js';
import openBadgesRouter from './routes/openBadges.js';
import gradeCertificateMonitoringRouter from './routes/gradeCertificateMonitoring.js';
import accessSessionRouter from './routes/accessSession.js';
import { getInternshipFlowCatalog } from './lib/flowSpecCatalog.js';
import { seedMajorInternshipCatalogFromCsv } from './lib/majorInternshipCatalogRepo.js';
import { assertFlowCallbackSecretConfiguredForDeploy } from './lib/flowCallbackAuth.js';
import { respondWithRouteError } from './lib/routeErrors.js';

const app = express();
const PORT = process.env.INTERNSHIP_SERVICE_PORT || 4012;
const API_PREFIX = '/api/v1/internship';

app.use(cors());
app.use(express.json({ limit: '8mb' }));

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'internship', timestamp: new Date().toISOString() });
});

// callbackهای task.send پیش از احراز هویت (فراخوانی server-to-server از flow-runtime)
app.use(API_PREFIX, flowCallbacksRouter);
// کاتالوگ رشته برای پیش‌ثبت‌نام — فقط x-internal-secret (بدون نقش کارورزی)
app.use(`${API_PREFIX}/internal`, internalMajorsRouter);
// نشان Open Badge و استعلام عمومی گواهی — بدون نقش و بدون نشست LSR
app.use(`${API_PREFIX}/open-badges`, openBadgesRouter);

app.use(API_PREFIX, userFromGatewayHeaders);
app.use(`${API_PREFIX}/access`, accessSessionRouter);
app.use(API_PREFIX, asyncRoute(enforceVocationalSchoolRoles));
app.get(
  `${API_PREFIX}/flow-catalog`,
  asyncRoute(async (req, res) => {
    const catalog = await getInternshipFlowCatalog(req);
    res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=300');
    return res.json({ ok: true, data: catalog });
  }),
);
app.use(`${API_PREFIX}/hq`, hqAdminRouter);
app.use(`${API_PREFIX}/hq`, hqAnalyticsRouter);
app.use(`${API_PREFIX}/hq/monitoring`, monitoringRouter);
app.use(`${API_PREFIX}/hq/monitoring`, classificationMonitoringRouter);
app.use(`${API_PREFIX}/hq/monitoring`, staffAssignmentMonitoringRouter);
app.use(`${API_PREFIX}/hq/monitoring`, gradeCertificateMonitoringRouter);
app.use(`${API_PREFIX}/permits`, permitVerificationRouter);
app.use(`${API_PREFIX}/certificates`, studentCertificatesRouter);
app.use(`${API_PREFIX}/student-portraits`, studentPortraitsRouter);
app.use(`${API_PREFIX}/certificate-receipts`, certificateVerificationRouter);
app.use(`${API_PREFIX}/location-receipts`, locationVerificationRouter);
app.use(`${API_PREFIX}/config`, configRouter);
app.use(`${API_PREFIX}/consent-location-template`, consentLocationTemplateRouter);
app.use(`${API_PREFIX}/timing-permissions`, timingPermissionsRouter);
app.use(`${API_PREFIX}/location-registrations`, locationRegistrationsRouter);
app.use(`${API_PREFIX}/school-students`, schoolStudentsRouter);
app.use(`${API_PREFIX}/guest-students`, guestStudentsRouter);
app.use(`${API_PREFIX}/student-profile`, studentProfileRouter);
app.use(`${API_PREFIX}/school-capacity`, schoolCapacityRouter);
app.use(`${API_PREFIX}/majors`, sidaMajorsRouter);
app.use(`${API_PREFIX}/operational-classes`, operationalClassesRouter);
app.use(`${API_PREFIX}/courses`, classificationCatalogRouter);
app.use(`${API_PREFIX}/classes`, classificationCatalogRouter);
app.use(`${API_PREFIX}/personnel`, personnelRouter);
app.use(`${API_PREFIX}/guest-teachers`, guestTeachersRouter);
app.use(`${API_PREFIX}/manager-grants`, managerGrantsRouter);
app.use(`${API_PREFIX}/course-staff-profiles`, courseStaffProfilesRouter);
app.use(`${API_PREFIX}/daily-reports`, dailyReportsRouter);
app.use(`${API_PREFIX}/course-surveys`, courseSurveysRouter);
app.use(`${API_PREFIX}/workplaces`, workplacesRouter);
app.use(`${API_PREFIX}/workplace-experiences`, createWorkplaceExperiencesRouter());
app.use(`${API_PREFIX}/class-grades`, classGradesRouter);

app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  respondWithRouteError(req, res, err);
});

assertFlowCallbackSecretConfiguredForDeploy();

seedMajorInternshipCatalogFromCsv({ skipEnsureTable: true })
  .then((seed) => {
    if (!seed.skipped) {
      console.log(`[internship] seeded ${seed.inserted} major_internship_catalog rows from CSV`);
    }
  })
  .then(() => {
    const port = Number(PORT);
    const server = app.listen(port, () => {
      console.log(`Internship service running on http://localhost:${port}`);
    });
    server.on('error', (err: NodeJS.ErrnoException) => {
      console.error(`Failed to start Internship service on port ${port}:`, err.message);
      if (err.code === 'EADDRINUSE') {
        console.error('Port already in use. Run: npm run dev:kill-ports');
      }
      process.exit(1);
    });
  })
  .catch((error) => {
    console.error('Failed to init Internship service:', error);
    process.exit(1);
  });
