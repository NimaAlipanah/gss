import { Router, IRouter } from 'express';
import { flowInstanceController, taskInstanceController, formSpecController } from '../controllers/index.js';

const router: IRouter = Router();

// Form APIs
router.get('/forms/:key', (req, res) => formSpecController.getByKey(req, res));

// Flow Instance APIs
router.get('/flows/:flowKey/spec', (req, res) => flowInstanceController.getPublishedSpec(req, res));
router.get('/flows/:flowKey/initial-form', (req, res) => flowInstanceController.getInitialForm(req, res));
router.post('/flows/:flowKey/start', (req, res) => flowInstanceController.start(req, res));
router.get('/instances/for-guardian/:guardianId', (req, res) =>
  flowInstanceController.getForGuardian(req, res),
);
router.get('/instances/capacity-inbox', (req, res) => flowInstanceController.getCapacityInbox(req, res));
router.get('/instances/capacity-scope-report', (req, res) =>
  flowInstanceController.getCapacityScopeReport(req, res),
);
router.get('/instances/:instanceId', (req, res) => flowInstanceController.getById(req, res));
router.get('/instances/by-subject/:subjectType/:subjectId', (req, res) => flowInstanceController.getBySubject(req, res));
router.patch('/instances/:instanceId/context', (req, res) => flowInstanceController.patchContext(req, res));
router.post('/instances/:instanceId/advance', (req, res) => flowInstanceController.advance(req, res));
router.post('/instances/:instanceId/ensure-human-task', (req, res) =>
  flowInstanceController.ensureHumanTask(req, res),
);
router.post('/instances/:instanceId/cancel', (req, res) => flowInstanceController.cancel(req, res));
router.post('/instances/:instanceId/submit-form', (req, res) => flowInstanceController.submitForm(req, res));
router.put('/instances/:instanceId/save-draft', (req, res) => flowInstanceController.saveDraft(req, res));
router.post('/instances/:instanceId/revert-parent-wizard-step', (req, res) =>
  flowInstanceController.revertParentWizardStep(req, res),
);
router.post('/instances/:instanceId/parent-retry-after-school-reject', (req, res) =>
  flowInstanceController.parentRetryAfterSchoolReject(req, res),
);
router.post('/instances/:instanceId/parent-recall-to-preview-before-school-review', (req, res) =>
  flowInstanceController.parentRecallToPreviewBeforeSchoolReview(req, res),
);
router.post('/instances/:instanceId/parent-return-to-school-review-after-stale-edit', (req, res) =>
  flowInstanceController.parentReturnToSchoolReviewAfterStaleEdit(req, res),
);

// Task APIs
router.get('/tasks/my-tasks', (req, res) => taskInstanceController.getMyTasks(req, res));
router.post('/tasks/:taskId/claim', (req, res) => taskInstanceController.claim(req, res));
router.post('/tasks/:taskId/decide', (req, res) => taskInstanceController.decide(req, res));

export default router;
