import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { authApi } from '../utils/api'
import type { User } from '../types/user'  // 假设您有User类型定义

interface AuthContextType {
  user: User | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signUp: (email: string, password: string, name?: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 检查本地存储的token
    const token = localStorage.getItem('auth-token')
    if (token) {
      // 验证token并获取用户信息
      authApi.getProfile()
        .then((response) => {
          if (response.success) {
            setUser(response.data)
          }
        })
        .catch(() => {
          localStorage.removeItem('auth-token')
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const signIn = async (email: string, password: string) => {
    try {
      const response = await authApi.login(email, password)
      if (response.success && response.token) {
        localStorage.setItem('auth-token', response.token)
        setUser(response.user)
        return { error: undefined }
      }
      return { error: response.message || '登录失败' }
    } catch (err) {
      return { error: err instanceof Error ? err.message : '登录失败' }
    }
  }

  const signUp = async (email: string, password: string, name?: string) => {
    try {
      const response = await authApi.register(email, password, name)
      if (response.success && response.token) {
        localStorage.setItem('auth-token', response.token)
        setUser(response.user)
        return { error: undefined }
      }
      return { error: response.message || '注册失败' }
    } catch (err) {
      return { error: err instanceof Error ? err.message : '注册失败' }
    }
  }

  const signOut = async () => {
    await authApi.logout()
    localStorage.removeItem('auth-token')
    setUser(null)
  }

  const value = {
    user,
    loading,
    signIn,
    signUp,
    signOut,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}