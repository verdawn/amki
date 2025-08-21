import type { Word } from './word.types'

export interface DeckWord {
  id: number
  word: Word
  order: number
}

export interface Deck {
  id: number
  name: string
  description: string
  is_public: boolean
  created_at: string
  user?: {
    username: string
  }
  deck_words?: DeckWord[]
  hash?: string
}

export interface CreateDeckRequest {
  name: string
  description: string
  word_ids?: number[]
}

export interface DeckResponse {
  deck: Deck
  message?: string
}

export interface DeckStats {
  word_count: number
  studied_words: number
  completion_rate: number
  average_familiarity: number
  last_studied?: string
  created_words: number
  pending_words: number
}

export interface DeckWithStats extends Deck {
  stats: DeckStats
}