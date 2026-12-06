/**
 * آدرس هر میکروفرانت در حالت توسعه (یا production).
 * اگر مقداری برگردد، Shell به‌جای روت داخلی به این آدرس لینک می‌دهد.
 */
const IAM_URL =
  (import.meta.env.VITE_IAM_URL as string | undefined) ?? 'http://localhost:5177/iam/';
const LOGIN_URL =
  (import.meta.env.VITE_SSO_LOGIN_URL as string | undefined) ?? 'http://localhost:5176/login/';
const BASE_ENTITY_URL =
  (import.meta.env.VITE_BASE_ENTITY_URL as string | undefined) ?? 'http://localhost:5182/base-entity/';
const WORKFLOW_URL =
  (import.meta.env.VITE_WORKFLOW_URL as string | undefined) ?? 'http://localhost:3020/workflow/';
const FLOW_MONITOR_URL =
  (import.meta.env.VITE_FLOW_MONITOR_URL as string | undefined) ?? 'http://localhost:3023/flow-monitor/';
const INTERNSHIP_URL =
  (import.meta.env.VITE_INTERNSHIP_URL as string | undefined) ?? 'http://localhost:3022/internship/';
const LEGAL_INQUIRY_URL =
  (import.meta.env.VITE_LEGAL_INQUIRY_URL as string | undefined) ?? 'http://localhost:3024/legal-inquiry/';
const KMS_URL =
  (import.meta.env.VITE_KMS_URL as string | undefined) ?? 'http://localhost:5183/kms/';

const urlByPath: Record<string, string> = {
  '/login': LOGIN_URL,
  '/iam': IAM_URL,
  '/base-entity': BASE_ENTITY_URL,
  '/workflow': WORKFLOW_URL,
  '/flow-monitor': FLOW_MONITOR_URL,
  '/internship': INTERNSHIP_URL,
  '/legal-inquiry': LEGAL_INQUIRY_URL,
  '/kms': KMS_URL,
};

export function getFrontendUrl(path: string): string | undefined {
  return urlByPath[path];
}
