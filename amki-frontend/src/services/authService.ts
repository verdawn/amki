// ADMIN ONLY SERVICE - NOT USED IN USER FRONTEND
// This service is for admin authentication only
// User frontend uses BFF session-based authentication via keycloakService.ts

/*
import { apiClient } from './api'
import type { AuthResponse, User, Admin } from '../types'

class AuthService {
  // User authentication
  async register(username: string, email: string, password: string): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>('/auth/register', {
      username,
      email,
      password,
    })
  }

  async login(username: string, password: string): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>('/auth/login', {
      username,
      password,
    })
  }

  async getProfile(token: string): Promise<User> {
    return apiClient.get<User>('/api/profile', undefined, { token })
  }

  // Admin authentication
  async adminRegister(username: string, email: string, password: string): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>('/admin/auth/register', {
      username,
      email,
      password,
      role: 'admin',
    })
  }

  async adminLogin(username: string, password: string): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>('/admin/auth/login', {
      username,
      password,
    })
  }

  async getAdminProfile(token: string): Promise<Admin> {
    return apiClient.get<Admin>('/admin/api/profile', undefined, { token })
  }

  // Token management
  saveToken(token: string, isAdmin: boolean = false): void {
    const key = isAdmin ? 'adminToken' : 'token'
    localStorage.setItem(key, token)
  }

  getToken(isAdmin: boolean = false): string | null {
    const key = isAdmin ? 'adminToken' : 'token'
    return localStorage.getItem(key)
  }

  removeToken(isAdmin: boolean = false): void {
    const key = isAdmin ? 'adminToken' : 'token'
    localStorage.removeItem(key)
  }

  isAuthenticated(isAdmin: boolean = false): boolean {
    return !!this.getToken(isAdmin)
  }
}

export const authService = new AuthService()
export default AuthService
*/

// Placeholder exports to prevent import errors
export const authService = null
export default null