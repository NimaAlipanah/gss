export const env = {
  APP_BASENAME: '/lims',
  /** باید با iam_apps.name هم‌نام باشد */
  APP_NAME: 'lims',
  API_SSO: '/api/v1/sso',
  API_FLOW_RUNTIME: '/api/v1/flow-runtime',
  ALLOW_DEMO_PERSONA:
    import.meta.env?.VITE_ALLOW_DEMO_PERSONA === 'true' ||
    (import.meta.env?.VITE_ALLOW_DEMO_PERSONA !== 'false' && import.meta.env.DEV),
};
