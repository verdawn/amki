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

export interface WordType {
  id: number
  word_id: number
  type: string
  is_primary: boolean
  created_at: string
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
  word_types?: WordType[]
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

// 단어 난이도 분석 관련 타입
export interface WordDifficultyAnalysis {
  syllableCount: number
  letterCount: number
  isCommonWord: boolean
  hasComplexSyntax: boolean
  pronunciationDifficulty: 'easy' | 'medium' | 'hard'
  semanticComplexity: 'low' | 'medium' | 'high'
  overallDifficulty: number // 1-10 스케일
  difficultyFactors: string[]
}

export interface WordLearningMetrics {
  averageSuccessRate: number
  averageStudyTime: number
  commonMistakes: string[]
  suggestedStudyMethods: string[]
  similarWords: string[]
}