export interface Synonym {
  synonym: string
}

export interface Antonym {
  antonym: string
}

export interface Derivative {
  derivative: string
  type: string
}

export interface Word {
  id: number
  word: string
  status: 'complete' | 'incomplete' | 'error' | 'pending'
  error_message?: string
  korean_def?: string
  english_def?: string
  pronunciation?: string
  etymology?: string
  synonyms?: Synonym[]
  antonyms?: Antonym[]
  derivatives?: Derivative[]
  created_at: string
  
  // User-specific fields
  user_id?: number
  maturity?: number
  last_reviewed?: string
  next_review?: string
  difficulty?: 'easy' | 'medium' | 'hard'
  notes?: string
}

export interface WordProgress {
  maturity: number
  difficulty: 'easy' | 'medium' | 'hard'
}

export interface StatusCounts {
  complete: number
  incomplete: number
  error: number
  pending: number
}

export interface WordsResponse {
  words: Word[]
  total: number
  page?: number
  limit?: number
  status_counts?: StatusCounts
}