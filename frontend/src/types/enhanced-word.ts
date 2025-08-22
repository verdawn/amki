// Enhanced Word Types for AMKI Frontend
// Matches the new backend schema

export interface WordType {
  id: number;
  word_id: number;
  type: 'noun' | 'verb' | 'adjective' | 'adverb' | 'pronoun' | 'preposition' | 'conjunction' | 'interjection' | 'determiner';
  is_primary: boolean;
  created_at: string;
}

export interface WordMetadata {
  id: number;
  word_id: number;
  frequency_rank?: number;
  category?: 'academic' | 'business' | 'casual' | 'technical' | 'medical' | 'legal' | 'scientific' | 'literary' | 'colloquial';
  tags?: string; // JSON array as string
  phonetic_ipa?: string;
  audio_url?: string;
  example_sentences?: string; // JSON array as string
  notes?: string;
  source: string;
  word_length?: number;
  syllable_count?: number;
  is_compound: boolean;
  root_word?: string;
  language_origin?: string;
  created_at: string;
  updated_at: string;
}

export interface LearningStat {
  id: number;
  user_id: number;
  word_id: number;
  total_reviews: number;
  correct_reviews: number;
  incorrect_reviews: number;
  avg_response_time: number;
  longest_streak: number;
  current_streak: number;
  mastery_score: number; // 0-100
  confidence_score: number; // 0-100
  learning_method: string;
  first_seen?: string;
  last_reviewed?: string;
  last_mastered?: string;
  created_at: string;
  updated_at: string;
}

// Enhanced UserWord interface
export interface EnhancedUserWord {
  id: number;
  user_id: number;
  word_id: number;
  familiarity: number;
  last_reviewed?: string;
  next_review?: string;
  review_count: number;
  correct_count: number;
  interval_days: number;
  ease_factor: number;
  mastery_level: number; // 0-10 scale
  confidence_score: number; // 0-100 scale
  learning_method: string;
  created_at: string;
  updated_at: string;
}

// Enhanced Word interface
export interface EnhancedWord {
  id: number;
  word: string;
  korean_def?: string;
  english_def?: string;
  pronunciation?: string;
  etymology?: string;
  status: 'pending' | 'complete' | 'error';
  error_message?: string;
  created_at: string;
  updated_at: string;
  
  // Relations
  synonyms: Array<{ synonym: string }>;
  antonyms: Array<{ antonym: string }>;
  derivatives: Array<{ derivative: string; type: string }>;
  word_types: WordType[];
  word_metadata?: WordMetadata;
  learning_stats?: LearningStat;
  user_progress?: EnhancedUserWord;
}

// API Request types (moved to enhanced-word-api.ts to avoid circular imports)

// Filter types
export interface WordFilter {
  type?: WordType['type'];
  category?: WordMetadata['category'];
  min_mastery?: number;
  max_mastery?: number;
  limit?: number;
  offset?: number;
}

// Analytics types
export interface LearningAnalytics {
  overview: {
    total_words: number;
    studied_words: number;
    mastered_words: number;
    progress_rate: number;
  };
  category_stats: Array<{
    category: string;
    word_count: number;
    avg_mastery: number;
  }>;
  recent_progress: Array<{
    word: string;
    mastery_score: number;
    last_reviewed: string;
  }>;
}

// Utility types
export type WordCategory = WordMetadata['category'];
export type WordTypeEnum = WordType['type'];

// Helper functions for working with metadata
export interface WordMetadataHelpers {
  parseTagsFromJSON: (tags?: string) => string[];
  parseExamplesFromJSON: (examples?: string) => string[];
  formatCategoryLabel: (category?: string) => string;
  getPrimaryWordType: (types: WordType[]) => WordType | undefined;
}