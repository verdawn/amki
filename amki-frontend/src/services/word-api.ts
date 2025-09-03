// User Word API Service - Basic word operations for regular users
import { apiClient } from './api'

export interface UserWord {
  id: string
  word: string
  definition: string
  created_at: string
}

export interface WordsResponse {
  words: UserWord[]
  page: number
  pageSize: number
  total: number
  totalPages?: number
  total_pages?: number  // Add this for compatibility
  // Also support nested pagination format if API changes
  pagination?: {
    page: number
    limit: number
    total: number
    total_pages: number
  }
}

export interface CreateWordRequest {
  word: string
  definition?: string
}

export class WordAPI {
  // Get user's words with pagination and filtering
  static async getWords(params?: {
    page?: number
    limit?: number
    search?: string
    category?: string
  }): Promise<WordsResponse> {
    try {
      console.log('🔍 WordAPI.getWords called with params:', params)
      const response = await apiClient.get<WordsResponse>('/api/words', params)
      console.log('📦 Raw API response:', response)
      return response
    } catch (error) {
      console.error('❌ WordAPI.getWords error:', error)
      // Return empty response for now to prevent crashes
      return {
        words: [],
        page: params?.page || 1,
        pageSize: params?.limit || 20,
        total: 0,
        totalPages: 1
      }
    }
  }

  // Add new word to user's collection
  static async createWord(word: CreateWordRequest): Promise<UserWord> {
    return apiClient.post<UserWord>('/api/words', word)
  }

  // Delete word from user's collection
  static async deleteWord(wordId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/words/${wordId}`)
  }
}