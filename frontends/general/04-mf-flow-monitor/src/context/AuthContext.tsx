import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'

export interface UserRole {
  branch: string
  orgRandId: string
  orgPath: string[]
  orgName: string
  orgLocalId: string
  level: 'school' | 'district' | 'province' | 'hq'
}

export interface User {
  randId: string
  natcode: string
  fname: string
  lname: string
  role: UserRole
}

interface AuthContextType {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

const TOKEN_KEY = 'medu_auth_token'
const USER_KEY = 'medu_auth_user'

/**
 * صفحهٔ ورود SSO با بازگشت به آدرس فعلی. پیش‌فرض `/login` روی همان دامنه (پشت Gateway)؛
 * در اجرای محلی چندپورتی `VITE_LOGIN_URL` را به آدرس MF-SSO بدهید.
 */
export function loginHref(): string {
  const loginUrl = (import.meta.env.VITE_LOGIN_URL as string | undefined)?.trim() || '/login'
  const separator = loginUrl.includes('?') ? '&' : '?'
  return `${loginUrl}${separator}returnUrl=${encodeURIComponent(window.location.href)}`
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY)
    const savedUser = localStorage.getItem(USER_KEY)
    if (savedToken && savedUser) {
      try {
        setToken(savedToken)
        setUser(JSON.parse(savedUser))
      } catch {
        // ignore
      }
    }
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    window.location.href = loginHref()
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

export function getLevelLabel(level: UserRole['level']): string {
  switch (level) {
    case 'school':
      return 'مدیر مدرسه'
    case 'district':
      return 'کارشناس منطقه'
    case 'province':
      return 'کارشناس استان'
    case 'hq':
      return 'ستاد'
    default:
      return level
  }
}
