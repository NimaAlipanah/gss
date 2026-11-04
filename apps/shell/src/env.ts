// type ShellEnv = {
//   VITE_ENTITY_CORE_URL?: string;
//   VITE_SSO_LOGIN_URL?: string;
//   VITE_WORKFLOW_URL?: string;
//   VITE_IDP_PORTAL_URL?: string;
// };

// declare global {
//   interface Window {
//     __SHELL_ENV__?: ShellEnv;
//   }
// }

// function readEnv(): ShellEnv {
//   const winEnv: ShellEnv | undefined =
//     typeof window !== 'undefined' ? window.__SHELL_ENV__ : undefined;

//   const viteEnv = (import.meta as any).env as ShellEnv | undefined;

//   return {
//     VITE_ENTITY_CORE_URL:
//       viteEnv?.VITE_ENTITY_CORE_URL ?? winEnv?.VITE_ENTITY_CORE_URL,
//     VITE_SSO_LOGIN_URL:
//       viteEnv?.VITE_SSO_LOGIN_URL ?? winEnv?.VITE_SSO_LOGIN_URL,
//     VITE_WORKFLOW_URL:
//       viteEnv?.VITE_WORKFLOW_URL ?? winEnv?.VITE_WORKFLOW_URL,
//     VITE_IDP_PORTAL_URL:
//       viteEnv?.VITE_IDP_PORTAL_URL ?? winEnv?.VITE_IDP_PORTAL_URL,
//   };
// }

// export const env: ShellEnv = readEnv();

