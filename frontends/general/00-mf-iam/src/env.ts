import { APP_SPEC } from "./app.spec";

export const env = {
  VITE_SHELL_ORIGIN: import.meta?.env?.VITE_SHELL_ORIGIN ?? '',
  APP_BASENAME: APP_SPEC.frontend.base_url,
  APP_NAME: APP_SPEC.frontend.name,
  API_SSO: '/api/v1/sso',
  SECTIONS_FILTER_DISABLED: true,
  SHELL_ORIGIN: import.meta?.env?.VITE_SHELL_ORIGIN ?? (typeof window !== 'undefined' ? window.location.origin : ''),
};
