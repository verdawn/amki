import { apiClient } from './api'
import type { Deck, CreateDeckRequest } from '../types'

class DeckService {
  // User deck operations
  async getUserDecks(): Promise<Deck[]> {
    return apiClient.get<Deck[]>('/api/decks')
  }

  async getDeck(id: number): Promise<Deck> {
    return apiClient.get<Deck>(`/api/decks/${id}`)
  }

  async createDeck(deck: CreateDeckRequest): Promise<{ message: string; deck: Deck }> {
    return apiClient.post('/api/decks', deck)
  }

  async deleteDeck(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/api/decks/${id}`)
  }

  // Note: User API doesn't support adding/removing words to/from decks
  // These operations are only available in Admin API

  // Public deck operations (read-only for users)
  async getPublicDecks(params?: { search?: string; page?: number; limit?: number }): Promise<{ decks: Deck[]; total: number }> {
    return apiClient.get('/api/public-decks', params)
  }

  async copyPublicDeck(deckId: number, name?: string, description?: string): Promise<{ message: string; deck: Deck }> {
    return apiClient.post(`/api/public-decks/${deckId}/copy`, { name, description })
  }
}

export const deckService = new DeckService()
export default DeckService