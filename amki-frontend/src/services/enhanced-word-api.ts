// Enhanced Word API Service
import type { 
  EnhancedWord, 
  WordFilter, 
  LearningAnalytics,
  WordType
} from '../types/enhanced-word';

// API Request types (defined here to avoid import issues)
interface AddWordTypeRequest {
  type: WordType['type'];
  is_primary: boolean;
}

interface UpdateWordMetadataRequest {
  frequency_rank?: number;
  category?: 'academic' | 'business' | 'casual' | 'technical' | 'medical' | 'legal' | 'scientific' | 'literary' | 'colloquial';
  tags?: string[];
  phonetic_ipa?: string;
  audio_url?: string;
  example_sentences?: string[];
  notes?: string;
  word_length?: number;
  syllable_count?: number;
  is_compound?: boolean;
  root_word?: string;
  language_origin?: string;
}

import { bffAuthService } from './keycloakService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://192.168.0.202:8080'; // BFF endpoint

export class EnhancedWordAPI {
  private static getAuthHeaders(): HeadersInit {
    // BFF uses session cookies and CSRF tokens
    const headers: HeadersInit = {
      'Content-Type': 'application/json'
    };
    
    const csrfToken = bffAuthService.getCSRFToken();
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
    
    return headers;
  }

  // Get enhanced word with all metadata  
  static async getEnhancedWord(wordId: number): Promise<EnhancedWord> {
    const response = await fetch(`${API_BASE_URL}/api/words/${wordId}`, {
      credentials: 'include',
      headers: this.getAuthHeaders()
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch enhanced word');
    }
    
    return response.json();
  }

  // Add word type (part of speech)
  static async addWordType(wordId: number, request: AddWordTypeRequest): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/api/words/${wordId}/types`, {
      method: 'POST',
      credentials: 'include',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(request)
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to add word type');
    }
  }

  // Update word metadata
  static async updateWordMetadata(wordId: number, request: UpdateWordMetadataRequest): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/api/words/${wordId}/metadata`, {
      method: 'PUT',
      credentials: 'include',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(request)
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to update word metadata');
    }
  }

  // Get filtered words with advanced search
  static async getFilteredWords(filter: WordFilter): Promise<{words: any[], count: number}> {
    const params = new URLSearchParams();
    
    Object.entries(filter).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value.toString());
      }
    });
    
    const response = await fetch(`${API_BASE_URL}/api/words/filter?${params.toString()}`, {
      headers: this.getAuthHeaders()
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch filtered words');
    }
    
    return response.json();
  }

  // Get learning analytics
  static async getLearningAnalytics(): Promise<LearningAnalytics> {
    const response = await fetch(`${API_BASE_URL}/api/analytics/learning`, {
      headers: this.getAuthHeaders()
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch learning analytics');
    }
    
    return response.json();
  }


  // Get words by category
  static async getWordsByCategory(category: string, limit: number = 20): Promise<EnhancedWord[]> {
    return this.getFilteredWords({ category: category as any, limit }).then(result => result.words);
  }

  // Get words needing review
  static async getWordsNeedingReview(): Promise<EnhancedWord[]> {
    // This would be implemented in the backend to check next_review dates
    return this.getFilteredWords({ max_mastery: 80 }).then(result => result.words);
  }

  // Get mastered words
  static async getMasteredWords(): Promise<EnhancedWord[]> {
    return this.getFilteredWords({ min_mastery: 90 }).then(result => result.words);
  }

  // Search words with enhanced criteria
  static async searchEnhancedWords(query: {
    search?: string;
    type?: string;
    category?: string;
    mastery_range?: [number, number];
    has_audio?: boolean;
    limit?: number;
  }): Promise<EnhancedWord[]> {
    const filter: WordFilter = {
      type: query.type as any,
      category: query.category as any,
      limit: query.limit || 20
    };
    
    if (query.mastery_range) {
      filter.min_mastery = query.mastery_range[0];
      filter.max_mastery = query.mastery_range[1];
    }
    
    const result = await this.getFilteredWords(filter);
    
    // Client-side filtering for search term and audio
    let words = result.words;
    
    if (query.search) {
      const searchLower = query.search.toLowerCase();
      words = words.filter((word: any) => 
        word.word.toLowerCase().includes(searchLower) ||
        word.korean_def?.toLowerCase().includes(searchLower) ||
        word.english_def?.toLowerCase().includes(searchLower)
      );
    }
    
    if (query.has_audio) {
      words = words.filter((word: any) => 
        word.word_metadata?.audio_url
      );
    }
    
    return words;
  }

  // Batch operations
  static async batchUpdateWordTypes(updates: Array<{wordId: number, types: AddWordTypeRequest[]}>): Promise<void> {
    const promises = updates.map(update => 
      Promise.all(update.types.map(type => 
        this.addWordType(update.wordId, type)
      ))
    );
    
    await Promise.all(promises);
  }

  static async batchUpdateMetadata(updates: Array<{wordId: number, metadata: UpdateWordMetadataRequest}>): Promise<void> {
    const promises = updates.map(update => 
      this.updateWordMetadata(update.wordId, update.metadata)
    );
    
    await Promise.all(promises);
  }

  // Get word recommendations based on learning history
  static async getWordRecommendations(limit: number = 10): Promise<EnhancedWord[]> {
    // This would use ML algorithms in the backend, for now return words needing review
    return this.getFilteredWords({ 
      max_mastery: 70, 
      limit 
    }).then(result => result.words);
  }

  // Get word statistics for dashboard
  static async getWordStatistics(): Promise<{
    total: number;
    by_category: Record<string, number>;
    by_type: Record<string, number>;
    user_progress: {
      studied: number;
      mastered: number;
      needs_review: number;
    };
  }> {
    const analytics = await this.getLearningAnalytics();
    
    // Transform analytics data to match expected format
    const by_category: Record<string, number> = {};
    analytics.category_stats.forEach(stat => {
      by_category[stat.category] = stat.word_count;
    });
    
    return {
      total: analytics.overview.total_words,
      by_category,
      by_type: {}, // Would need additional API endpoint
      user_progress: {
        studied: analytics.overview.studied_words,
        mastered: analytics.overview.mastered_words,
        needs_review: analytics.overview.studied_words - analytics.overview.mastered_words
      }
    };
  }
}