// User Study API Service - Study functionality for regular users
import { apiClient } from './api'

export interface StudyCard {
  id: string
  word: string
  definition: string
  created_at: string
  due_at?: string
  interval?: number
  ease_factor?: number
  repetitions?: number
}

export interface StudySession {
  id: string
  cards: StudyCard[]
  mode: 'korean' | 'english'
  started_at: string
  deck_id?: number
}

export interface StudySessionRequest {
  deck_id?: number
  mode: 'korean' | 'english'
  limit?: number
  new_cards_limit?: number
  review_cards_limit?: number
  extra_percentage?: number
  extra_days?: number
}

export interface StudyAnswerRequest {
  word_id: number
  is_correct: boolean
  study_mode: 'korean' | 'english'
  confidence?: number // 1-5 scale
  response_time?: number // milliseconds
}

export interface StudyAnswerResponse {
  message: string
  next_review_at?: string
  interval_days?: number
}

export interface StudyStats {
  total_studied: number
  correct_answers: number
  accuracy_rate: number
  study_streak: number
  words_due: number
  daily_target: number
}

export class StudyAPI {
  // Get cards due for study
  static async getDueCards(): Promise<StudyCard[]> {
    try {
      console.log('📚 StudyAPI.getDueCards called')
      const response = await apiClient.get<StudyCard[]>('/api/study/due')
      console.log('📦 Due cards response:', response)
      return Array.isArray(response) ? response : []
    } catch (error) {
      console.error('❌ StudyAPI.getDueCards error:', error)
      return []
    }
  }

  // Get study session with cards
  static async getStudySession(params: StudySessionRequest): Promise<StudyCard[]> {
    try {
      console.log('📚 StudyAPI.getStudySession called with params:', params)
      const queryParams: Record<string, string> = {}
      
      if (params.deck_id) queryParams.decks = params.deck_id.toString()
      if (params.limit) queryParams.limit = params.limit.toString()
      if (params.new_cards_limit) queryParams.new_cards_limit = params.new_cards_limit.toString()
      if (params.review_cards_limit) queryParams.review_cards_limit = params.review_cards_limit.toString()
      if (params.mode) queryParams.mode = params.mode
      if (params.extra_percentage) queryParams.extra_percentage = params.extra_percentage.toString()
      if (params.extra_days) queryParams.extra_days = params.extra_days.toString()
      
      const response = await apiClient.get<StudyCard[]>('/api/study/session', queryParams)
      console.log('📦 Study session response:', response)
      return Array.isArray(response) ? response : []
    } catch (error) {
      console.error('❌ StudyAPI.getStudySession error:', error)
      return []
    }
  }

  // Start a new study session
  static async createStudySession(params: StudySessionRequest): Promise<StudySession> {
    try {
      console.log('📚 StudyAPI.createStudySession called with params:', params)
      const response = await apiClient.post<StudySession>('/api/study/sessions', {
        deck_id: params.deck_id,
        mode: params.mode
      })
      console.log('📦 Study session created:', response)
      return response
    } catch (error) {
      console.error('❌ StudyAPI.createStudySession error:', error)
      throw error
    }
  }

  // Complete a study session
  static async completeStudySession(sessionId: string, wordsStudied: number, correctAnswers: number): Promise<{ message: string }> {
    try {
      console.log('📚 StudyAPI.completeStudySession called:', { sessionId, wordsStudied, correctAnswers })
      const response = await apiClient.put<{ message: string }>(`/api/study/sessions/${sessionId}/complete`, {
        words_studied: wordsStudied,
        correct_answers: correctAnswers
      })
      console.log('📦 Study session completed:', response)
      return response
    } catch (error) {
      console.error('❌ StudyAPI.completeStudySession error:', error)
      throw error
    }
  }

  // Submit study answer
  static async submitAnswer(answer: StudyAnswerRequest): Promise<StudyAnswerResponse> {
    try {
      console.log('📚 StudyAPI.submitAnswer called with:', answer)
      const response = await apiClient.post<StudyAnswerResponse>('/api/study/answer', answer)
      console.log('📦 Study answer response:', response)
      return response
    } catch (error) {
      console.error('❌ StudyAPI.submitAnswer error:', error)
      throw error
    }
  }

  // Get study statistics
  static async getStudyStats(): Promise<StudyStats> {
    try {
      console.log('📚 StudyAPI.getStudyStats called')
      const response = await apiClient.get<StudyStats>('/api/study/stats')
      console.log('📦 Study stats response:', response)
      return response
    } catch (error) {
      console.error('❌ StudyAPI.getStudyStats error:', error)
      return {
        total_studied: 0,
        correct_answers: 0,
        accuracy_rate: 0,
        study_streak: 0,
        words_due: 0,
        daily_target: 20
      }
    }
  }
}