// Enhanced Study API service for improved spaced repetition
const API_BASE_URL = 'http://192.168.0.202:8080'; // BFF endpoint

export interface StudyStatistics {
  total_words: number;
  retention_rate: number;
  average_interval: number;
  study_efficiency: number;
  algorithm_name: string;
  algorithm_version: string;
  average_mastery: number;
  due_count: number;
  mastery_distribution: {
    beginner: number;
    intermediate: number;
    advanced: number;
  };
}

export interface StudyRecommendations {
  daily_words: number;
  session_minutes: number;
  study_frequency: string;
  priority: string;
  immediate_action: string;
  study_mode: string;
}

export interface AlgorithmInfo {
  name: string;
  version: string;
  available_algorithms: string[];
}

export interface StudySessionRequest {
  word_id: number;
  is_correct: boolean;
  confidence: number; // 1-5 scale
  study_mode: string; // "korean", "english", etc.
  response_time: number; // milliseconds
}

export interface StudySessionResponse {
  next_review_date: string;
  interval_days: number;
  mastery_level: number;
  message: string;
}

export interface DueWord {
  id: number;
  word: string;
  korean_def?: string;
  english_def?: string;
  pronunciation?: string;
  etymology?: string;
  word_types?: Array<{
    type: string;
    is_primary: boolean;
  }>;
  word_metadata?: {
    category?: string;
    difficulty_level?: number;
    tags?: string[];
    phonetic_ipa?: string;
  };
}

class EnhancedStudyAPI {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private async fetchWithAuth(url: string, options: RequestInit = {}) {
    const response = await fetch(`${API_BASE_URL}${url}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.token}`,
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  async getAlgorithmInfo(): Promise<AlgorithmInfo> {
    return this.fetchWithAuth('/api/v2/study/algorithm');
  }

  async getStatistics(): Promise<StudyStatistics> {
    return this.fetchWithAuth('/api/v2/study/statistics');
  }

  async getRecommendations(): Promise<{ 
    recommendations: StudyRecommendations, 
    based_on_stats: StudyStatistics 
  }> {
    return this.fetchWithAuth('/api/v2/study/recommendations');
  }

  async getDueWords(limit: number = 20): Promise<{
    words: DueWord[];
    count: number;
    limit: number;
  }> {
    return this.fetchWithAuth(`/api/v2/study/due?limit=${limit}`);
  }

  async submitStudyResult(request: StudySessionRequest): Promise<StudySessionResponse> {
    return this.fetchWithAuth('/api/v2/study/submit', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async configureAlgorithm(params: Record<string, any>): Promise<{ message: string }> {
    return this.fetchWithAuth('/api/v2/study/algorithm/configure', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }
}

export default EnhancedStudyAPI;