const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * ورک‌اسپیس انتخاب‌شده را در سشن Gateway ذخیره می‌کند تا برای درخواست‌های `/api/v1/flow-runtime/*`
 * بدون هدر X-Workspace-Id، پروکسی همان مقدار را به flow-runtime بفرستد (کوکی سشن مشترک روی localhost).
 */
export async function syncGatewayFlowWorkspaceSession(workspaceId: string | null): Promise<void> {
  try {
    const body =
      workspaceId && UUID_RE.test(workspaceId.trim())
        ? { workspaceId: workspaceId.trim().toLowerCase() }
        : { workspaceId: null }
    await fetch('/api/v1/session/flow-workspace', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    /* dev بدون Gateway یا آفلاین */
  }
}
