import { apiClient } from './api'
import type { Deck, CreateDeckRequest } from '../types'

class DeckService {
  // User deck operations
  async getUserDecks(token: string): Promise<Deck[]> {
    return apiClient.get<Deck[]>('/api/decks', undefined, { token })
  }

  async getDeck(token: string, id: number): Promise<Deck> {
    return apiClient.get<Deck>(`/api/decks/${id}`, undefined, { token })
  }

  async createDeck(token: string, deck: CreateDeckRequest): Promise<{ message: string; deck: Deck }> {
    return apiClient.post('/api/decks', deck, { token })
  }

  async deleteDeck(token: string, id: number): Promise<{ message: string }> {
    return apiClient.delete(`/api/decks/${id}`, { token })
  }

  async addWordToDeck(token: string, deckId: number, wordId: number): Promise<{ message: string }> {
    return apiClient.post(`/api/decks/${deckId}/words`, { word_id: wordId }, { token })
  }

  async removeWordFromDeck(token: string, deckId: number, wordId: number): Promise<{ message: string }> {
    return apiClient.delete(`/api/decks/${deckId}/words/${wordId}`, { token })
  }

  // Admin deck operations
  async getAllDecks(token: string, params?: { search?: string; public?: boolean }): Promise<{ decks: Deck[]; total: number }> {
    return apiClient.get('/admin/api/decks', params, { token })
  }

  async getDeckById(token: string, id: number): Promise<Deck> {
    return apiClient.get<Deck>(`/admin/api/decks/${id}`, undefined, { token })
  }

  async createPublicDeck(token: string, deck: CreateDeckRequest): Promise<{ message: string; deck: Deck }> {
    return apiClient.post('/admin/api/decks', deck, { token })
  }

  async createDeckFromFile(
    token: string,
    file: File,
    name: string,
    description: string,
    wordCount: number
  ): Promise<{ 
    message: string
    deck: Deck
    words_created: number
    total_words_in_file: number
    words_selected: number
    hash: string
  }> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('name', name)
    formData.append('description', description)
    formData.append('word_count', wordCount.toString())
    
    return apiClient.upload('/admin/api/decks/from-file', formData, { token })
  }

  async updateDeck(
    token: string,
    id: number,
    updates: { name?: string; description?: string; is_public?: boolean }
  ): Promise<{ message: string }> {
    return apiClient.put(`/admin/api/decks/${id}`, updates, { token })
  }

  async adminDeleteDeck(token: string, id: number): Promise<{ message: string }> {
    return apiClient.delete(`/admin/api/decks/${id}`, { token })
  }

  async addWordsToDeck(token: string, deckId: number, wordIds: number[]): Promise<{ message: string }> {
    return apiClient.post(`/admin/api/decks/${deckId}/words`, { word_ids: wordIds }, { token })
  }

  async adminRemoveWordFromDeck(token: string, deckId: number, wordId: number): Promise<{ message: string }> {
    return apiClient.delete(`/admin/api/decks/${deckId}/words/${wordId}`, { token })
  }

  async cloneDeck(
    token: string,
    deckId: number,
    newName: string,
    newDescription?: string
  ): Promise<{ message: string; deck: Deck }> {
    return apiClient.post(`/admin/api/decks/${deckId}/clone`, {
      name: newName,
      description: newDescription
    }, { token })
  }
}

export const deckService = new DeckService()
export default DeckService