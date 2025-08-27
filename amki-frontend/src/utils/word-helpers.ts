// Word helper utilities for enhanced word features
import type { WordType } from '../types/enhanced-word';

// Local interface definition to avoid import issues
interface WordMetadata {
  id: number;
  word_id: number;
  frequency_rank?: number;
  category?: 'academic' | 'business' | 'casual' | 'technical' | 'medical' | 'legal' | 'scientific' | 'literary' | 'colloquial';
  tags?: string;
  phonetic_ipa?: string;
  audio_url?: string;
  example_sentences?: string;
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

export class WordHelpers {
  // Parse JSON strings from metadata
  static parseTagsFromJSON(tags?: string): string[] {
    if (!tags) return [];
    try {
      return JSON.parse(tags);
    } catch {
      return [];
    }
  }

  static parseExamplesFromJSON(examples?: string): string[] {
    if (!examples) return [];
    try {
      return JSON.parse(examples);
    } catch {
      return [];
    }
  }

  // Get primary word type
  static getPrimaryWordType(types: WordType[]): WordType | undefined {
    return types.find(type => type.is_primary);
  }


  // Format category for display
  static formatCategoryLabel(category?: string): string {
    if (!category) return '일반';
    
    const labels: Record<string, string> = {
      'academic': '학술',
      'business': '비즈니스',
      'casual': '일상',
      'technical': '기술',
      'medical': '의학',
      'legal': '법률',
      'scientific': '과학',
      'literary': '문학',
      'colloquial': '구어체'
    };
    
    return labels[category] || category;
  }

  // Format word type for display
  static formatWordTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      'noun': '명사',
      'verb': '동사',
      'adjective': '형용사',
      'adverb': '부사',
      'pronoun': '대명사',
      'preposition': '전치사',
      'conjunction': '접속사',
      'interjection': '감탄사',
      'determiner': '한정사'
    };
    
    return labels[type] || type;
  }


  // Get mastery level label
  static getMasteryLabel(score: number): string {
    if (score >= 90) return '완전히 습득';
    if (score >= 75) return '잘 알고 있음';
    if (score >= 60) return '어느 정도 알고 있음';
    if (score >= 40) return '부분적으로 알고 있음';
    if (score >= 20) return '조금 알고 있음';
    return '모르는 상태';
  }

  // Get mastery color
  static getMasteryColor(score: number): string {
    if (score >= 80) return 'green';
    if (score >= 60) return 'blue';
    if (score >= 40) return 'yellow';
    if (score >= 20) return 'orange';
    return 'red';
  }

  // Calculate word complexity score
  static calculateComplexityScore(metadata?: WordMetadata): number {
    if (!metadata) return 0;
    
    let score = 0;
    
    // Word length factor
    if (metadata.word_length) {
      score += Math.min(metadata.word_length * 2, 20);
    }
    
    // Syllable count factor
    if (metadata.syllable_count) {
      score += Math.min(metadata.syllable_count * 3, 15);
    }
    
    // Compound word bonus
    if (metadata.is_compound) {
      score += 10;
    }
    
    return Math.min(score, 100);
  }

  // Generate study recommendations
  static generateStudyRecommendations(masteryScore: number, reviewCount: number): string[] {
    const recommendations: string[] = [];
    
    if (masteryScore < 30) {
      recommendations.push('기본 정의부터 다시 학습해보세요');
      recommendations.push('예문과 함께 반복 학습하세요');
    } else if (masteryScore < 60) {
      recommendations.push('동의어와 반의어도 함께 학습해보세요');
      recommendations.push('실제 문장에서 사용해보세요');
    } else if (masteryScore < 80) {
      recommendations.push('다양한 문맥에서 활용해보세요');
      recommendations.push('파생어도 함께 학습해보세요');
    } else {
      recommendations.push('완벽하게 습득했습니다!');
      recommendations.push('비슷한 난이도의 다른 단어도 도전해보세요');
    }
    
    if (reviewCount < 3) {
      recommendations.push('더 많은 복습이 필요합니다');
    }
    
    return recommendations;
  }

  // Format frequency rank
  static formatFrequencyRank(rank?: number): string {
    if (!rank) return '순위 정보 없음';
    
    if (rank <= 1000) return `상위 1,000위 (${rank}위)`;
    if (rank <= 3000) return `상위 3,000위 (${rank}위)`;
    if (rank <= 5000) return `상위 5,000위 (${rank}위)`;
    return `${rank}위`;
  }

  // Check if word needs review
  static needsReview(nextReview?: string): boolean {
    if (!nextReview) return true;
    return new Date(nextReview) <= new Date();
  }

  // Calculate retention rate
  static calculateRetentionRate(correctReviews: number, totalReviews: number): number {
    if (totalReviews === 0) return 0;
    return Math.round((correctReviews / totalReviews) * 100);
  }

  // Get next review time in readable format
  static getNextReviewLabel(nextReview?: string): string {
    if (!nextReview) return '바로 복습 가능';
    
    const now = new Date();
    const review = new Date(nextReview);
    const diff = review.getTime() - now.getTime();
    
    if (diff <= 0) return '바로 복습 가능';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days}일 후`;
    if (hours > 0) return `${hours}시간 후`;
    
    const minutes = Math.floor(diff / (1000 * 60));
    return `${minutes}분 후`;
  }
}