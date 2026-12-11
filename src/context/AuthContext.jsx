import { createContext, useContext, useEffect, useState } from 'react'
import { api, tokenStore } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()))

  useEffect(() => {
    if (!tokenStore.get()) return
    api('/auth/me')
      .then(setUser)
      .catch(() => tokenStore.set(null))
      .finally(() => setLoading(false))
  }, [])

  const handleAuth = ({ token, user }) => {
    tokenStore.set(token)
    setUser(user)
    return user
  }

  const login = (email, password) => api('/auth/login', { method: 'POST', body: { email, password } }).then(handleAuth)

  const register = (name, email, password) =>
    api('/auth/register', { method: 'POST', body: { name, email, password } }).then(handleAuth)

  const resetPassword = (token, password) =>
    api('/auth/reset', { method: 'POST', body: { token, password } }).then(handleAuth)

  const logout = () => {
    tokenStore.set(null)
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, loading, login, register, resetPassword, logout }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
