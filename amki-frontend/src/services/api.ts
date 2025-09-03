// Base API configuration and utilities
import { bffAuthService } from './keycloakService'

// Use empty string for relative URLs when using Vite proxy
const API_BASE_URL = import.meta.env.VITE_USE_PROXY === 'true' ? '' : (import.meta.env.VITE_API_URL || '')

export interface RequestOptions extends RequestInit {
  token?: string
}

/**
 * Centralized API client for making HTTP requests
 * Handles authentication, error handling, and type safety
 */
class ApiClient {
  private baseURL: string
  private defaultHeaders: HeadersInit

  /**
   * Creates a new API client instance for BFF communication
   * @param baseURL - BFF URL, defaults to environment variable
   */
  constructor(baseURL: string = API_BASE_URL) {
    this.baseURL = baseURL
    this.defaultHeaders = {
      'Content-Type': 'application/json',
    }
  }

  // BFF uses session cookies and CSRF tokens
  private getAuthHeaders(token?: string): HeadersInit {
    const headers: HeadersInit = {}
    
    // Add CSRF token for BFF protection
    const csrfToken = bffAuthService.getCSRFToken()
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken
    }
    
    return headers
  }

  private buildURL(endpoint: string, params?: Record<string, any>): string {
    // For proxy mode (empty baseURL), use relative URLs only
    if (!this.baseURL || this.baseURL === '') {
      let url = endpoint
      if (params) {
        const searchParams = new URLSearchParams()
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            searchParams.append(key, value.toString())
          }
        })
        const queryString = searchParams.toString()
        if (queryString) {
          url += '?' + queryString
        }
      }
      return url
    }
    
    // For absolute URLs
    const url = new URL(`${this.baseURL}${endpoint}`)
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.append(key, value.toString())
        }
      })
    }
    return url.toString()
  }

  async request<T>(
    endpoint: string,
    options: RequestOptions = {},
    params?: Record<string, any>
  ): Promise<T> {
    const { token, headers, ...restOptions } = options
    
    const url = this.buildURL(endpoint, params)
    
    const response = await fetch(url, {
      ...restOptions,
      credentials: 'include', // Include session cookies for BFF authentication
      headers: {
        ...this.defaultHeaders,
        ...this.getAuthHeaders(token),
        ...headers,
      },
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }))
      throw new Error(error.error || `HTTP ${response.status}`)
    }

    return response.json()
  }

  async get<T>(
    endpoint: string,
    params?: Record<string, any>,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' }, params)
  }

  async post<T>(
    endpoint: string,
    data?: any,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async put<T>(
    endpoint: string,
    data?: any,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async delete<T>(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'DELETE',
    })
  }

  async upload<T>(
    endpoint: string,
    formData: FormData,
    options: RequestOptions = {}
  ): Promise<T> {
    const { token, headers, ...restOptions } = options
    
    const response = await fetch(`${this.baseURL}${endpoint}`, {
      ...restOptions,
      method: 'POST',
      credentials: 'include', // Include session cookies for BFF authentication
      headers: {
        ...this.getAuthHeaders(token),
        ...headers,
        // Don't set Content-Type for FormData (browser will set it)
      },
      body: formData,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Upload failed' }))
      throw new Error(error.error || `HTTP ${response.status}`)
    }

    return response.json()
  }
}

// Export singleton instance
export const apiClient = new ApiClient()

// Export class for custom instances
export default ApiClient