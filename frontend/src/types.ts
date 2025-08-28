// User types
export interface User {
  id: string
  username: string
  email: string
  org_id?: string
  roles?: string[]
}

// Admin types  
export interface Admin {
  id: string
  username: string
  email: string
  role: string
}

// Authentication response types
export interface AuthResponse {
  token: string
  user: User | Admin
}

// Session status response
export interface SessionStatus {
  authenticated: boolean
  user?: User
  expires_at?: number
  last_activity?: number
}