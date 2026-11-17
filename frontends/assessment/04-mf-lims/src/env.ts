export const env = {
  APP_NAME: "legal-inquiry",
  APP_BASENAME: "/legal-inquiry",
  API_SSO: "/api/v1/sso",
  SHELL_ORIGIN:
    import.meta.env.VITE_SHELL_ORIGIN ||
    (import.meta.env.DEV ? "http://localhost:5173" : window.location.origin),
  MOCK_LOGIN_ENABLED: false,
};
