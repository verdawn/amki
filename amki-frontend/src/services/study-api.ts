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

export interface IntegratedStudyResponse {
  words: StudyCard[]
  is_extra_study: boolean
  message: string
  total_due: number
  due_words: StudyCard[]
  stats: {
    due_words: number
    mastered_words: number
    retention_rate: number
    total_words: number
    weekly_stats: {
      sessions: number
      words_studied: number
      correct_answers: number
    }
    familiarity_distribution: Record<string, number>
  }
  session_type: string
  created_at: string
}

export class StudyAPI {
  // Get integrated study session (new unified endpoint)
  static async startIntegratedStudySession(params: {
    limit?: number
    decks?: string
    new_cards?: number
  }): Promise<IntegratedStudyResponse> {
    try {
      console.log('📚 StudyAPI.startIntegratedStudySession called with params:', params)
      const queryParams: Record<string, string> = {}
      
      if (params.limit) queryParams.limit = params.limit.toString()
      if (params.decks) queryParams.decks = params.decks
      if (params.new_cards) queryParams.new_cards = params.new_cards.toString()
      
      console.log('📚 Calling integrated API endpoint: /api/study/start')
      
      const response = await apiClient.get<IntegratedStudyResponse>('/api/study/start', queryParams)
      console.log('📦 Integrated study session response:', response)
      
      return response
    } catch (error) {
      console.error('❌ StudyAPI.startIntegratedStudySession error:', error)
      throw error
    }
  }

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
      
      console.log('📚 Final query params:', queryParams)
      console.log('📚 Calling API endpoint: /api/study/session')
      console.log('📚 Document cookies:', document.cookie)
      console.log('📚 API Client credentials setting: include (hardcoded)')
      
      const response = await apiClient.get('/api/study/session', queryParams)
      console.log('📦 Study session API raw response:', response)
      console.log('📦 Response type:', typeof response)
      console.log('📦 Response is array:', Array.isArray(response))
      console.log('📦 Response keys if object:', response && typeof response === 'object' ? Object.keys(response) : 'N/A')
      
      // OAS 스펙에 따르면 응답은 { words: [...], is_extra_study: boolean, message: string } 형태
      let words = []
      if (response && typeof response === 'object' && 'words' in response) {
        words = response.words || []
        console.log('📦 Extracted words from response.words:', words)
        console.log('📦 Extra study mode:', response.is_extra_study)
        console.log('📦 Message:', response.message)
      } else if (Array.isArray(response)) {
        words = response
        console.log('📦 Using response as words array directly:', words)
      }
      
      console.log('📦 Final words to return:', {
        length: words.length,
        firstWord: words[0],
        firstWordKeys: words[0] ? Object.keys(words[0]) : []
      })
      
      return words
    } catch (error) {
      console.error('❌ StudyAPI.getStudySession error:', error)
      console.error('❌ Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : 'No stack trace',
      })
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