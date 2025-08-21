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

  async updateWord(token: string, id: number, updates: Partial<Word>): Promise<Word> {
    return apiClient.put<Word>(`/api/words/${id}`, updates, { token })
  }

  async deleteWord(token: string, id: number): Promise<void> {
    return apiClient.delete<void>(`/api/words/${id}`, { token })
  }

  async updateProgress(
    token: string,
    id: number,
    progress: WordProgress
  ): Promise<{ message: string; next_review: string }> {
    return apiClient.put(`/api/words/${id}/progress`, progress, { token })
  }

  async getDueWords(token: string): Promise<Word[]> {
    return apiClient.get<Word[]>('/api/study/due', undefined, { token })
  }

  // Admin word operations
  async getAllWords(token: string, params?: PaginationParams): Promise<WordsResponse> {
    return apiClient.get<WordsResponse>('/admin/api/words', params, { token })
  }

  async getAllWordIds(token: string, params?: PaginationParams): Promise<{ word_ids: number[]; total: number }> {
    return apiClient.get('/admin/api/words/ids', params, { token })
  }

  async adminCreateWord(token: string, word: string): Promise<{ message: string; word: Word }> {
    return apiClient.post('/admin/api/words', { word }, { token })
  }

  async adminUpdateWord(token: string, id: number, updates: Partial<Word>): Promise<{ message: string }> {
    const updateData = {
      korean_def: updates.korean_def,
      english_def: updates.english_def,
      etymology: updates.etymology,
      pronunciation: updates.pronunciation,
      synonyms: updates.synonyms?.map(s => s.synonym).join(', '),
      antonyms: updates.antonyms?.map(a => a.antonym).join(', '),
      derivatives: updates.derivatives?.map(d => `${d.derivative} (${d.type})`).join(', ')
    }
    return apiClient.put(`/admin/api/words/${id}`, updateData, { token })
  }

  async adminDeleteWord(token: string, id: number): Promise<{ message: string }> {
    return apiClient.delete(`/admin/api/words/${id}`, { token })
  }

  async updateWordStatus(
    token: string,
    id: number,
    status: string,
    errorMessage?: string
  ): Promise<{ message: string }> {
    return apiClient.put(
      `/admin/api/words/${id}/status`,
      { status, error_message: errorMessage },
      { token }
    )
  }

  // Bulk operations
  async bulkDeleteWords(token: string, wordIds: number[]): Promise<{ success: number; failed: number }> {
    const results = await Promise.allSettled(
      wordIds.map(id => this.adminDeleteWord(token, id))
    )
    
    const success = results.filter(r => r.status === 'fulfilled').length
    const failed = results.filter(r => r.status === 'rejected').length
    
    return { success, failed }
  }
}

export const wordService = new WordService()
export default WordService