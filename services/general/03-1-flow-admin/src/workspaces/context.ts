let defaultWorkspaceId = '';

export function setDefaultWorkspaceId(workspaceId: string) {
  defaultWorkspaceId = workspaceId;
}

export function getDefaultWorkspaceId() {
  return defaultWorkspaceId;
}
