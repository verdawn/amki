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