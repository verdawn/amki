// BFF Configuration - Updated to port 8080
const BFF_BASE_URL = 'http://192.168.0.202:8080'

export interface AMKIUser {
  id: string
  username: string
  email: string
  firstName?: string
  lastName?: string
  roles: string[]
}

export interface SessionStatus {
  authenticated: boolean
  user?: AMKIUser
}

// BFF-based Authentication Service (Secure, no crypto.subtle issues)
class BFFAuthService {
  private baseUrl = BFF_BASE_URL
  private csrfToken: string | null = null

  // CSRF Token 관리
  private extractAndStoreCsrfToken(response: Response): void {
    const csrfToken = response.headers.get('X-CSRF-Token')
    if (csrfToken) {
      this.csrfToken = csrfToken
      console.log('CSRF token updated:', csrfToken.substring(0, 10) + '...')
    }
  }

  private getCSRFHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    }
    
    if (this.csrfToken) {
      headers['X-CSRF-Token'] = this.csrfToken
    }
    
    return headers
  }

  // 외부에서 CSRF 토큰이 필요할 때 사용
  public getCSRFToken(): string | null {
    return this.csrfToken
  }

  // Start login process via BFF
  async startLogin(): Promise<{ redirect_url: string }> {
    const response = await fetch(`${this.baseUrl}/api/session/login`, {
      method: 'POST',
      credentials: 'include', // Important for session cookies
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      throw new Error(`Login initiation failed: ${response.status}`)
    }

    return await response.json()
  }

  // Check session status
  async getSessionStatus(): Promise<SessionStatus> {
    try {
      const response = await fetch(`${this.baseUrl}/api/session/status`, {
        method: 'GET',
        credentials: 'include', // Include session cookies
      })

      if (!response.ok) {
        throw new Error(`Session status check failed: ${response.status}`)
      }

      // CSRF 토큰 추출 및 저장
      this.extractAndStoreCsrfToken(response)

      const data = await response.json()
      return data
    } catch (error) {
      console.error('Session status check error:', error)
      return { authenticated: false }
    }
  }

  // Logout via BFF
  async logout(): Promise<void> {
    try {
      console.log('🚪 Starting BFF logout...')
      
      const response = await fetch(`${this.baseUrl}/api/session/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: this.getCSRFHeaders(),
      })

      if (response.ok) {
        const result = await response.json()
        console.log('✅ BFF logout response:', result)
        
        // If BFF returns a logout URL, redirect to it for complete Keycloak logout
        if (result.logout_url) {
          console.log('🔄 Redirecting to Keycloak logout...')
          window.location.href = result.logout_url
          return
        }
      } else {
        console.warn('⚠️ BFF logout failed, status:', response.status)
      }
    } catch (error) {
      console.error('❌ Logout error:', error)
    }
    
    // Force page reload to clear any remaining session data
    console.log('🔄 Forcing page reload to ensure clean logout...')
    window.location.reload()
  }

  // Refresh session
  async refreshSession(): Promise<SessionStatus> {
    try {
      const response = await fetch(`${this.baseUrl}/api/session/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: this.getCSRFHeaders(),
      })

      if (!response.ok) {
        throw new Error(`Session refresh failed: ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error('Session refresh error:', error)
      return { authenticated: false }
    }
  }

  // Get session token for API calls (optional, since BFF handles this)
  async getSessionToken(): Promise<string | null> {
    const status = await this.getSessionStatus()
    return status.authenticated ? 'session_valid' : null
  }
}

export const bffAuthService = new BFFAuthService()

export const hasRole = (user: AMKIUser | null, role: string): boolean => {
  return user?.roles.includes(role) || false
}

export const isAdmin = (user: AMKIUser | null): boolean => {
  return hasRole(user, 'admin') || hasRole(user, 'realm-admin')
}