// Public Deck API service for accessing shared decks
const API_BASE_URL = '';

export interface PublicDeck {
  id: number;
  name: string;
  description: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  creator: string;
  word_count: number;
  usage_count: number;
  deck_words?: Array<{
    id: number;
    word_id: number;
    order: number;
    word: {
      id: number;
      word: string;
      korean_def?: string;
      english_def?: string;
    };
  }>;
}

export interface PublicDecksResponse {
  decks: PublicDeck[];
  total: number;
  page: number;
  limit: number;
}

export interface AddDeckResponse {
  message: string;
  deck: {
    id: number;
    name: string;
    description: string;
    word_count: number;
    original_creator: string;
    added_at: string;
  };
}

export const publicDeckAPI = {
  // Get all public decks
  getPublicDecks: async (
    token: string,
    page: number = 1,
    limit: number = 20,
    search?: string,
    category?: string
  ): Promise<PublicDecksResponse> => {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });
    
    if (search) params.append('search', search);
    if (category) params.append('category', category);

    const response = await fetch(`${API_BASE_URL}/api/public-decks?${params}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch public decks');
    }

    return response.json();
  },

  // Add a public deck to user's collection
  addPublicDeck: async (
    token: string,
    deckId: number
  ): Promise<AddDeckResponse> => {
    const response = await fetch(`${API_BASE_URL}/api/public-decks/${deckId}/add`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to add deck');
    }

    return response.json();
  },

  // Remove a public deck from user's collection
  removePublicDeck: async (
    token: string,
    deckId: number
  ): Promise<{ message: string }> => {
    const response = await fetch(`${API_BASE_URL}/api/public-decks/${deckId}/remove`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to remove deck');
    }

    return response.json();
  },
};