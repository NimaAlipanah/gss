export const env = {
  APP_BASENAME: '/internship',
  /** باید با نام اپ در IAM (iam_apps.name) یکی باشد — نقش‌ها را خودتان در IAM تعریف می‌کنید */
  APP_NAME: 'internship',
  API_SSO: '/api/v1/sso',
  API_BASE_ENTITY: '/api/v1/base-entity',
  API_FLOW_RUNTIME: '/api/v1/flow-runtime',
  API_APP: '/api/v1/internship',
  SECTIONS_FILTER_DISABLED:
    import.meta?.env?.VITE_SECTIONS_FILTER_DISABLED === 'true' ||
    import.meta?.env?.VITE_SECTIONS_FILTER_DISABLED === '1',
  /** ورود نمایشی پروتوتایپ — در production پیش‌فرض false */
  ALLOW_DEMO_LOGIN:
    import.meta?.env?.VITE_ALLOW_DEMO_LOGIN === 'true' ||
    (import.meta?.env?.VITE_ALLOW_DEMO_LOGIN !== 'false' && import.meta.env.DEV),
  SHELL_ORIGIN: typeof window !== 'undefined' ? window.location.origin : '',
};
