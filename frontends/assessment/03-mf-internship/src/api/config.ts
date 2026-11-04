export const APP_API_BASE = '/api/v1/internship';
export const FLOW_RUNTIME_API_BASE = '/api/v1/flow-runtime';
export const SSO_API_BASE = '/api/v1/sso';
export const BASE_ENTITY_API_BASE = '/api/v1/base-entity';

/** باید با نام اپ در IAM (role-build-settings / iam_apps.name) یکی باشد */
export const APP_NAME = 'internship';
export const AUTH_ME_URL = `${SSO_API_BASE}/me/${APP_NAME}`;
export const VISIBLE_SECTIONS_URL = `${SSO_API_BASE}/me/${APP_NAME}/visible-sections`;
export const ACTIVE_ROLE_URL = `${SSO_API_BASE}/active-role`;
export const AUTH_LOGOUT_URL = `${SSO_API_BASE}/logout`;

/** مسیر بازگشت پس از SSO بیرونی (my.medu) — هم‌تراز با RETURN_TO_PREFIXES در SSO */
export const INTERNSHIP_DASHBOARD_PATH = '/internship/';

/** در dev مستقیم روی :3022، /login به Vite نمی‌خورد — همان mf-sso (:3032) */
export const LOGIN_PATH =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { VITE_LOGIN_PATH?: string } }).env?.VITE_LOGIN_PATH) ||
  (import.meta.env.DEV ? 'http://localhost:3032/login/' : '/login');

export const MY_MEDU_SSO_START_PATH = `${SSO_API_BASE}/external/my-medu/start`;

/** فلو منتشرشده در flow_orchestrator — هم‌نام با Workflow Studio / seed */
export const FLOW_KEY =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { VITE_FLOW_KEY?: string } }).env?.VITE_FLOW_KEY) ||
  'internship.request.approval.v1';
