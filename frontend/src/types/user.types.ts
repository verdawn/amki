export interface User {
  id: number
  username: string
  email: string
  created_at: string
}

export interface Admin {
  id: number
  username: string
  email: string
  role: string
}

export interface AuthResponse {
  token: string
  user?: User
  admin?: Admin
}