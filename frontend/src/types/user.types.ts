export interface User {
  id: number
  username: string
  email: string
  created_at: string
  last_login?: string
  is_active?: boolean
}

export interface UserStats {
  total_words: number
  words_due: number
  words_learned: number
  average_maturity: number
  study_streak: number
  last_study_date?: string
}

export interface UserWithStats extends User {
  stats?: UserStats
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