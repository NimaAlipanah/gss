/**
 * پیکربندی پروکسی به سرویس‌های پشت Gateway.
 * همه درخواست‌های /api/v1/* به یک آدرس پایه (مثلاً BFF یا اولین سرویس) هدایت می‌شوند.
 * بعداً می‌توان به ازای هر پیشوند، آدرس سرویس جدا تعریف کرد.
 */
const API_PREFIX = '/api/v1';

/**
 * روی macOS، `localhost` اغلب به `::1` resolve می‌شود؛ بعضی سرویس‌ها فقط IPv4 گوش می‌دهند
 * → ECONNREFUSED/502. همیشه host لوکال را به 127.0.0.1 می‌بریم.
 */
function normalizeServiceUrl(url: string): string {
  return String(url ?? '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/^(https?:\/\/)localhost(?=[:/]|$)/i, '$1127.0.0.1')
    .replace(/^(https?:\/\/)\[::1\](?=[:/]|$)/i, '$1127.0.0.1');
}

/** پیشوندهای مجاز API (برای لاگ و در صورت نیاز اعتبارسنجی). */
export const apiPathPrefixes: string[] = [
  'sso', 'iam', 'entity-core', 'base-entity', 'workflow', 'matrix', 'idp', 'idp-tasks',
  'education', 'registration', 'classes', 'in-class', 'exams', 'exam-centers', 'beyond-curriculum',
  'health', 'sports', 'safety', 'maintenance', 'accounting', 'reporting', 'equity',
  'school-hr', 'teacher-development', 'early-childhood', 'school-governance', 'namad',
  'flow-admin', 'flow-runtime', 'flow-monitor', 'student-pre-registration', 'internship', 'legal-inquiry', 'kms', 'outsourcing', 'myprofile', 'savabegh', 'improvement', 'planning', 'final', 'report-card', 'azmoon', 'exam-batch', 'taraz', 'parent-teacher-association',
].map((p) => `${API_PREFIX}/${p}`);

/** آدرس پایه سرویس‌های پشت Gateway (پیش‌فرض برای سرویس‌هایی که آدرس جدا ندارند). */
export function getServicesBaseUrl(): string {
  const url = process.env.SERVICES_BASE_URL || 'http://127.0.0.1:3000';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس SSO. در صورت تنظیم، مسیر /api/v1/sso به این آدرس پروکسی می‌شود. */
export function getSsoUrl(): string {
  const url = process.env.SSO_URL || 'http://127.0.0.1:3002';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس IAM. مسیر /api/v1/iam به این آدرس پروکسی می‌شود. */
export function getIamUrl(): string {
  const url = process.env.IAM_URL || 'http://127.0.0.1:3003';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس Entity Core (EAV). در صورت تنظیم، مسیر /api/v1/entity-core به این آدرس پروکسی می‌شود. */
export function getEntityCoreUrl(): string {
  const url = process.env.ENTITY_CORE_URL || 'http://127.0.0.1:3001';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس Base Entity. مسیر /api/v1/base-entity به این آدرس پروکسی می‌شود. */
export function getBaseEntityUrl(): string {
  const url = process.env.BASE_ENTITY_URL || 'http://127.0.0.1:4001';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس IDP Core. مسیر /api/v1/idp (به‌جز /idp-docs) به این آدرس پروکسی می‌شود. */
export function getIdpCoreUrl(): string {
  const url = process.env.IDP_CORE_URL || 'http://127.0.0.1:3010';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس Docs and Specs. مسیر /api/v1/idp-docs به این آدرس پروکسی می‌شود. */
export function getDocsAndSpecsUrl(): string {
  const url = process.env.IDP_DOCS_URL || 'http://127.0.0.1:3012';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس Developer Portal. مسیر /api/v1/idp-portal به این آدرس پروکسی می‌شود. */
export function getDeveloperPortalUrl(): string {
  const url = process.env.IDP_DEVELOPER_PORTAL_URL || 'http://127.0.0.1:3011';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس مدیریت پروژه و تسک‌های IDP. مسیر /api/v1/idp-tasks به این آدرس پروکسی می‌شود. */
export function getIdpTasksUrl(): string {
  const url = process.env.IDP_TASKS_URL || 'http://127.0.0.1:3014';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس Spec Runtime Demo. مسیر /api/v1/idp-spec-runtime به این آدرس پروکسی می‌شود. */
export function getIdpSpecRuntimeUrl(): string {
  const url = process.env.IDP_SPEC_RUNTIME_URL || 'http://127.0.0.1:3015';
  return normalizeServiceUrl(url);
}

/** آدرس سرویس Spec Kernel Exec. مسیر /api/v1/idp-spec-kernel-exec به این آدرس پروکسی می‌شود. */
export function getIdpSpecKernelExecUrl(): string {
  const url = process.env.IDP_SPEC_KERNEL_EXEC_URL || 'http://127.0.0.1:3016';
  return normalizeServiceUrl(url);
}

export function getExamCentersUrl(): string {
  const url = process.env.EXAM_CENTERS_URL || 'http://127.0.0.1:4010';
  return normalizeServiceUrl(url);
}

export function getFlowAdminUrl(): string {
  const url = process.env.FLOW_ADMIN_URL || 'http://127.0.0.1:4022';
  return normalizeServiceUrl(url);
}

export function getFlowRuntimeUrl(): string {
  const url = process.env.FLOW_RUNTIME_URL || 'http://127.0.0.1:4021';
  return normalizeServiceUrl(url);
}

export function getFlowMonitorUrl(): string {
  const url = process.env.FLOW_MONITOR_URL || 'http://127.0.0.1:4023';
  return normalizeServiceUrl(url);
}

export function getFlowOrchestratorUrl(): string {
  const url = process.env.FLOW_ORCHESTRATOR_URL || 'http://127.0.0.1:4020';
  return normalizeServiceUrl(url);
}

export function getStudentPreRegistrationUrl(): string {
  const url = process.env.STUDENT_PRE_REGISTRATION_URL || 'http://127.0.0.1:4011';
  return normalizeServiceUrl(url);
}

export function getInternshipUrl(): string {
  const url = process.env.INTERNSHIP_URL || 'http://127.0.0.1:4012';
  return normalizeServiceUrl(url);
}

export function getLegalInquiryUrl(): string {
  const url = process.env.LEGAL_INQUIRY_URL || 'http://127.0.0.1:4031';
  return normalizeServiceUrl(url);
}

export function getKmsUrl(): string {
  const url = process.env.KMS_URL || 'http://127.0.0.1:4032';
  return normalizeServiceUrl(url);
}

export function getOutsourcingUrl(): string {
  const url = process.env.OUTSOURCING_URL || 'http://127.0.0.1:4014';
  return normalizeServiceUrl(url);
}

export function getMyprofileUrl(): string {
  const url = process.env.MYPROFILE_URL || 'http://127.0.0.1:4013';
  return normalizeServiceUrl(url);
}

export function getSavabeghUrl(): string {
  const url = process.env.SAVABEGH_URL || 'http://127.0.0.1:4015';
  return normalizeServiceUrl(url);
}

export function getImprovementUrl(): string {
  const url = process.env.IMPROVEMENT_URL || 'http://127.0.0.1:4016';
  return normalizeServiceUrl(url);
}

export function getPlanningUrl(): string {
  const url = process.env.PLANNING_URL || 'http://127.0.0.1:4018';
  return normalizeServiceUrl(url);
}

export function getFinalUrl(): string {
  const url = process.env.FINAL_URL || 'http://127.0.0.1:4019';
  return normalizeServiceUrl(url);
}

export function getReportCardUrl(): string {
  const url = process.env.REPORT_CARD_URL || 'http://127.0.0.1:4020';
  return normalizeServiceUrl(url);
}

export function getAzmoonUrl(): string {
  const url = process.env.AZMOON_URL || 'http://127.0.0.1:4024';
  return normalizeServiceUrl(url);
}

export function getExamBatchUrl(): string {
  const url = process.env.EXAM_BATCH_URL || 'http://127.0.0.1:4025';
  return normalizeServiceUrl(url);
}

export function getTarazUrl(): string {
  const url = process.env.TARAZ_URL || 'http://127.0.0.1:4026';
  return normalizeServiceUrl(url);
}

export function getParentTeacherAssociationUrl(): string {
  const url = process.env.PARENT_TEACHER_ASSOCIATION_URL || 'http://127.0.0.1:4017';
  return normalizeServiceUrl(url);
}

/** بر اساس مسیر درخواست، آدرس سرویس مقصد را برمی‌گرداند. path می‌تواند با یا بدون /api/v1 و با یا بدون اسلش اول باشد. */
export function getTargetForPath(path: string): string {
  const p = path.replace(/^\/api\/v1\/?/, '').replace(/^\//, '') || path; // حذف /api/v1 و اسلش اول
  if (p.startsWith('sso')) return getSsoUrl();
  if (p.startsWith('iam')) return getIamUrl();
  if (p.startsWith('entity-core')) return getEntityCoreUrl();
  if (p.startsWith('base-entity')) return getBaseEntityUrl();
  if (p.startsWith('idp-docs')) return getDocsAndSpecsUrl();
  // portal/info و portal/api-links روی IDP Core هستند؛ بقیهٔ idp-portal روی Developer Portal
  if (p === 'idp-portal/info' || p.startsWith('idp-portal/info/')) return getIdpCoreUrl();
  if (p === 'idp-portal/api-links' || p.startsWith('idp-portal/api-links/')) return getIdpCoreUrl();
  if (p.startsWith('idp-portal')) return getDeveloperPortalUrl();
  if (p.startsWith('idp-spec-kernel-exec')) return getIdpSpecKernelExecUrl();
  if (p.startsWith('idp-spec-runtime')) return getIdpSpecRuntimeUrl();
  if (p.startsWith('idp-tasks')) return getIdpTasksUrl();
  if (p.startsWith('idp')) return getIdpCoreUrl();

  if (p.startsWith('exam-centers')) return getExamCentersUrl();
  if (p.startsWith('flow-admin')) return getFlowAdminUrl();
  if (p.startsWith('flow-runtime')) return getFlowRuntimeUrl();
  if (p.startsWith('flow-monitor')) return getFlowMonitorUrl();
  if (p.startsWith('flow-orchestrator')) return getFlowOrchestratorUrl();
  if (p.startsWith('student-pre-registration')) return getStudentPreRegistrationUrl();
  if (p.startsWith('internship')) return getInternshipUrl();
  if (p.startsWith('legal-inquiry')) return getLegalInquiryUrl();
  if (p.startsWith('kms')) return getKmsUrl();
  if (p.startsWith('outsourcing')) return getOutsourcingUrl();
  if (p.startsWith('myprofile')) return getMyprofileUrl();
  if (p.startsWith('savabegh')) return getSavabeghUrl();
  if (p.startsWith('improvement')) return getImprovementUrl();
  if (p.startsWith('planning')) return getPlanningUrl();
  if (p.startsWith('final')) return getFinalUrl();
  if (p.startsWith('report-card')) return getReportCardUrl();
  if (p.startsWith('azmoon')) return getAzmoonUrl();
  if (p.startsWith('exam-batch')) return getExamBatchUrl();
  if (p.startsWith('taraz')) return getTarazUrl();
  if (p.startsWith('parent-teacher-association')) return getParentTeacherAssociationUrl();

  return getServicesBaseUrl();
}

export function getApiPrefix(): string {
  return API_PREFIX;
}
