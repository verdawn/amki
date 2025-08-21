import React, { createContext, useContext, useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import type { Admin } from '../types'
import { authService } from '../services'

interface AdminContextState {
  admin: Admin | null
  token: string | null
  loading: boolean
  isAuthenticated: boolean
  login: (token: string, admin: Admin) => void
  logout: () => void
  updateAdmin: (admin: Admin) => void
}

const AdminContext = createContext<AdminContextState | null>(null)

interface AdminProviderProps {
  children: ReactNode
}

export const AdminProvider: React.FC<AdminProviderProps> = ({ children }) => {
  const [admin, setAdmin] = useState<Admin | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const initializeAuth = async () => {
      const savedToken = authService.getToken(true)
      if (savedToken) {
        try {
          const adminData = await authService.getAdminProfile(savedToken)
          setToken(savedToken)
          setAdmin(adminData)
        } catch (error) {
          authService.removeToken(true)
        }
      }
      setLoading(false)
    }

    initializeAuth()
  }, [])

  const login = (newToken: string, adminData: Admin) => {
    setToken(newToken)
    setAdmin(adminData)
  }

  const logout = () => {
    authService.removeToken(true)
    setToken(null)
    setAdmin(null)
  }

  const updateAdmin = (updatedAdmin: Admin) => {
    setAdmin(updatedAdmin)
  }

  const value: AdminContextState = {
    admin,
    token,
    loading,
    isAuthenticated: !!token && !!admin,
    login,
    logout,
    updateAdmin,
  }

  return (
    <AdminContext.Provider value={value}>
      {children}
    </AdminContext.Provider>
  )
}

export const useAdmin = (): AdminContextState => {
  const context = useContext(AdminContext)
  if (!context) {
    throw new Error('useAdmin must be used within AdminProvider')
  }
  return context
}