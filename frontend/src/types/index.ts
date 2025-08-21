// Central export for all types
export * from './user.types'
export * from './word.types'
export * from './deck.types'

// Common API types
export interface ApiError {
  error: string
  message?: string
  details?: any
}

export interface ApiResponse<T> {
  data?: T
  error?: string
  message?: string
}

export interface PaginationParams {
  page?: number
  limit?: number
  search?: string
  status?: string
  sort_by?: string
  sort_order?: string
  start_date?: string
  end_date?: string
}