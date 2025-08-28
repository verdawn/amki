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

  async login(username: string, password: string): Promise<{ redirect_url: string }> {
    // BFF PKCE flow - initiate login
    console.log('Getting redirect URL from BFF...')
    const response = await apiClient.post<{ redirect_url: string }>('/api/session/login', {})
    console.log('BFF response:', response)
    console.log('Redirect URL:', response.redirect_url)
    
    if (response.redirect_url) {
      console.log('Redirecting to:', response.redirect_url)
      window.location.href = response.redirect_url
    } else {
      console.error('No redirect URL received from BFF')
    }
    
    return response
  }

  async getProfile(): Promise<User> {
    // Check session status first
    const sessionStatus = await apiClient.get('/api/session/status')
    if (!sessionStatus.authenticated) {
      throw new Error('Not authenticated')
    }
    return sessionStatus.user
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

  // Session management (cookie-based)
  async logout(): Promise<void> {
    try {
      await apiClient.post('/api/session/logout', {})
    } catch (error) {
      console.warn('Logout request failed, clearing local state anyway')
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      const sessionStatus = await apiClient.get('/api/session/status')
      return sessionStatus.authenticated
    } catch (error) {
      return false
    }
  }

  async checkSession(): Promise<{ authenticated: boolean; user?: User }> {
    try {
      console.log('Making request to /api/session/status')
      const sessionStatus = await apiClient.get('/api/session/status')
      console.log('API response:', sessionStatus)
      return sessionStatus
    } catch (error) {
      console.error('checkSession API error:', error)
      return { authenticated: false }
    }
  }
}

export const authService = new AuthService()
export default AuthService