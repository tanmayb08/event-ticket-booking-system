import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthUser } from '../types'

type AuthContextValue = {
  user: AuthUser | null
  token: string | null
  login: (user: AuthUser, token: string) => void
  logout: () => void
  isAdmin: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('ticketbook-user')
    return saved ? JSON.parse(saved) : null
  })
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('ticketbook-token'))

  useEffect(() => {
    const logout = () => {
      setUser(null)
      setToken(null)
      localStorage.removeItem('ticketbook-user')
      localStorage.removeItem('ticketbook-token')
    }
    window.addEventListener('auth:expired', logout)
    return () => window.removeEventListener('auth:expired', logout)
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    login: (nextUser, nextToken) => {
      setUser(nextUser)
      setToken(nextToken)
      localStorage.setItem('ticketbook-user', JSON.stringify(nextUser))
      localStorage.setItem('ticketbook-token', nextToken)
    },
    logout: () => {
      setUser(null)
      setToken(null)
      localStorage.removeItem('ticketbook-user')
      localStorage.removeItem('ticketbook-token')
    },
    isAdmin: user?.role === 'ADMIN',
  }), [user, token])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
