import { apiClient } from './api'
import type { Word, WordsResponse, WordProgress, PaginationParams } from '../types'

class WordService {
  // User word operations
  async getUserWords(token: string, params?: PaginationParams): Promise<Word[]> {
    return apiClient.get<Word[]>('/api/words', params, { token })
  }

  async getWord(token: string, id: number): Promise<Word> {
    return apiClient.get<Word>(`/api/words/${id}`, undefined, { token })
  }

  async createWord(token: string, word: string): Promise<Word> {
    return apiClient.post<Word>('/api/words', { word }, { token })
  }

  // Note: User API doesn't support updating/deleting words or progress tracking
  // These operations are only available in Admin API

  async getDueWords(token: string): Promise<Word[]> {
    return apiClient.get<Word[]>('/api/study/due', undefined, { token })
  }

}

export const wordService = new WordService()
export default WordService