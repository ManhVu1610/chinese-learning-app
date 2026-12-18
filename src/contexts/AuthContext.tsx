import type { User } from 'firebase/auth'
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { useAuth as useFirebaseAuth } from '../hooks/useAuth'
import { getAuthInstance, SIGNED_IN_FLAG } from '../lib/firebase'
import { clearLocalCards } from '../lib/srsStore'

interface AuthContextValue {
  user: User | null
  loading: boolean
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useFirebaseAuth()

  const logout = useCallback(async () => {
    const auth = await getAuthInstance()
    if (auth) await (await import('firebase/auth')).signOut(auth)
    localStorage.removeItem(SIGNED_IN_FLAG)
    clearLocalCards()
  }, [])

  const value = useMemo(() => ({ user, loading, logout }), [user, loading, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth() phải được dùng bên trong <AuthProvider>')
  return ctx
}
