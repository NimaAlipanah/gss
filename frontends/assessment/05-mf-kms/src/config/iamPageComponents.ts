export const iamPageComponents = {
  dashboard: { routePath: "/kms#/dashboard", components: ["kpi-cards", "refresh"] },
  authorKartabl: { routePath: "/kms#/author", components: ["add-form", "knowledge-list", "submit"] },
  expertInbox: { routePath: "/kms#/expert", components: ["review-list", "decide-form"] },
  branches: { routePath: "/kms#/branches", components: ["branch-list", "approve", "reject"] },
  search: { routePath: "/kms#/search", components: ["search-box", "rate-form", "comment-form"] },
  settings: { routePath: "/kms#/settings", components: ["edit-form", "lock", "rollback"] },
  training: { routePath: "/kms#/training", components: ["add-form", "status-actions"] },
  lifecycle: { routePath: "/kms#/lifecycle", components: ["extend", "archive", "replace"] },
  users: { routePath: "/kms#/users", components: ["user-list", "add-form", "activate", "deactivate", "soft-delete"] },
  reports: { routePath: "/kms#/reports", components: ["export-json", "report-view", "refresh"] },
  profile: { routePath: "/kms#/profile", components: ["theme", "font", "density", "calendar"] },
} as const;

export function access(page: keyof typeof iamPageComponents, componentName: string) {
  return { routePath: iamPageComponents[page].routePath, componentName };
}
