import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Workspace, workspacesApi } from '../api'
import { syncGatewayFlowWorkspaceSession } from '../api/syncGatewayFlowWorkspace'

/** باید با کلید axios در `api/index.ts` یکی باشد */
const STORAGE_KEY = 'workflow.studioWorkspaceId'

interface WorkspaceContextValue {
  workspaces: Workspace[]
  activeWorkspaceId: string | null
  loading: boolean
  /** آخرین خطای بارگذاری لیست ورک‌اسپیس (مثلاً Gateway پایین یا timeout) */
  loadError: string | null
  reload: () => Promise<void>
  selectWorkspace: (workspaceId: string) => void
  createWorkspace: (payload: { key: string; name: string; description?: string }) => Promise<Workspace>
  /** پاک کردن انتخاب ذخیره‌شده و رفرش؛ صفحهٔ انتخاب/ساخت ورک‌اسپیس دوباره نمایش داده می‌شود */
  resetToWorkspacePicker: () => void
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(
    localStorage.getItem(STORAGE_KEY)
  )
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const reload = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await workspacesApi.list()
      const items = res.data.items || []
      setWorkspaces(items)
      // هرگز ورک‌اسپیس را خودکار انتخاب نکن؛ فقط اگر ذخیره‌شده نامعتبر است پاک کن
      const stored = localStorage.getItem(STORAGE_KEY)
      const inList = stored ? items.some((w) => w.id === stored) : false
      if (stored && !inList) {
        localStorage.removeItem(STORAGE_KEY)
        setActiveWorkspaceId(null)
      } else if (stored && inList) {
        setActiveWorkspaceId(stored)
        void syncGatewayFlowWorkspaceSession(stored)
      }
    } catch (e) {
      console.error('[workflow-studio] workspaces list failed:', e)
      const msg =
        e && typeof e === 'object' && 'code' in e && (e as { code?: string }).code === 'ECONNABORTED'
          ? 'زمان اتصال به سرور تمام شد؛ مطمئن شوید Gateway روی پورت ۴۰۰۰ در حال اجراست و پروکسی Vite درست است.'
          : e instanceof Error
            ? e.message
            : 'بارگذاری ورک‌اسپیس‌ها ناموفق بود'
      setLoadError(msg)
      setWorkspaces([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selectWorkspace = (workspaceId: string) => {
    localStorage.setItem(STORAGE_KEY, workspaceId)
    setActiveWorkspaceId(workspaceId)
    void syncGatewayFlowWorkspaceSession(workspaceId)
  }

  const createWorkspace = async (payload: { key: string; name: string; description?: string }) => {
    const res = await workspacesApi.create(payload)
    const created = res.data
    await reload()
    selectWorkspace(created.id)
    return created
  }

  const resetToWorkspacePicker = () => {
    localStorage.removeItem(STORAGE_KEY)
    void syncGatewayFlowWorkspaceSession(null).finally(() => {
      window.location.reload()
    })
  }

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      workspaces,
      activeWorkspaceId,
      loading,
      loadError,
      reload,
      selectWorkspace,
      createWorkspace,
      resetToWorkspacePicker,
    }),
    [workspaces, activeWorkspaceId, loading, loadError]
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider')
  }
  return ctx
}
