export const env = {
  VITE_SHELL_ORIGIN: import.meta?.env?.VITE_SHELL_ORIGIN ?? '',
  APP_BASENAME: "/base-entity",
  APP_NAME: 'base-entity',
  API_SSO: '/api/v1/sso',
  SECTIONS_FILTER_DISABLED: true,
  SHELL_ORIGIN: import.meta?.env?.VITE_SHELL_ORIGIN ?? (typeof window !== 'undefined' ? window.location.origin : ''),
};
