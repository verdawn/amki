import type { WordDifficultyAnalysis, WordLearningMetrics, Word } from '../types'

// 영어 일반적인 단어 목록 (상위 1000개 단어의 일부)
const COMMON_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i',
  'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at',
  'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she',
  'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their',
  'what', 'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go',
  'me', 'when', 'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know',
  'take', 'people', 'into', 'year', 'your', 'good', 'some', 'could', 'them',
  'see', 'other', 'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over',
  'think', 'also', 'back', 'after', 'use', 'two', 'how', 'our', 'work',
  'first', 'well', 'way', 'even', 'new', 'want', 'because', 'any', 'these',
  'give', 'day', 'most', 'us', 'is', 'water', 'long', 'find', 'here',
  'thing', 'great', 'world', 'own', 'say', 'man', 'where', 'much', 'too',
  'right', 'mean', 'old', 'tell', 'boy', 'follow', 'came', 'show', 'large',
  'begin', 'seem', 'country', 'help', 'talk', 'turn', 'start', 'might',
  'american', 'show', 'part', 'against', 'place', 'over', 'such', 'again',
  'few', 'case', 'most', 'week', 'company', 'where', 'system', 'each',
  'right', 'program', 'hear', 'question', 'during', 'work', 'play',
  'government', 'run', 'small', 'number', 'off', 'always', 'move', 'like',
  'night', 'live', 'point', 'believe', 'hold', 'today', 'bring', 'happen',
  'next', 'without', 'before', 'large', 'all', 'million', 'must', 'home',
  'under', 'while', 'should', 'never', 'school', 'important', 'until',
  'form', 'food', 'keep', 'children', 'feet', 'land', 'side', 'enough',
  'face', 'far', 'hand', 'high', 'head', 'week', 'heart', 'leave', 'family',
  'life', 'fact', 'month', 'eye', 'job', 'word', 'business', 'issue',
  'side', 'kind', 'four', 'head', 'far', 'black', 'long', 'both', 'little',
  'house', 'yes', 'after', 'since', 'long', 'provide', 'service', 'around',
  'friend', 'important', 'father', 'sit', 'away', 'until', 'power',
  'hour', 'game', 'often', 'yet', 'line', 'political', 'end', 'among',
  'ever', 'stand', 'bad', 'lose', 'however', 'member', 'pay', 'law',
  'meet', 'car', 'city', 'almost', 'include', 'continue', 'set', 'later',
  'community', 'much', 'name', 'five', 'once', 'white', 'least', 'president',
  'learn', 'real', 'change', 'team', 'minute', 'best', 'several', 'idea',
  'kid', 'body', 'information', 'back', 'parent', 'face', 'others', 'level',
  'office', 'door', 'health', 'person', 'art', 'war', 'history', 'party',
  'within', 'grow', 'result', 'open', 'morning', 'walk', 'reason', 'low',
  'win', 'research', 'girl', 'guy', 'early', 'food', 'before', 'moment',
  'himself', 'air', 'teacher', 'force', 'offer'
])

// 복잡한 발음을 가진 글자 조합
const COMPLEX_PRONUNCIATION_PATTERNS = [
  'ough', 'augh', 'eigh', 'tion', 'sion', 'cian', 'tious', 'cious',
  'eur', 'ough', 'que', 'gue', 'x', 'gh', 'kn', 'wr', 'ps', 'rh'
]

// 복잡한 문법적 특성을 가진 패턴
const COMPLEX_SYNTAX_PATTERNS = [
  'tion', 'sion', 'ment', 'ness', 'ful', 'less', 'able', 'ible',
  'ous', 'eous', 'ious', 'al', 'ial', 'ic', 'ive', 'atory', 'ory'
]

/**
 * 음절 수 계산 (간단한 휴리스틱)
 */
function countSyllables(word: string): number {
  word = word.toLowerCase()
  if (word.length <= 3) return 1
  
  // 모음을 찾고 연속된 모음은 하나로 센다
  let syllables = 0
  let previousWasVowel = false
  
  for (let i = 0; i < word.length; i++) {
    const char = word[i]
    const isVowel = 'aeiou'.includes(char)
    
    if (isVowel && !previousWasVowel) {
      syllables++
    }
    previousWasVowel = isVowel
  }
  
  // 단어 끝의 'e'는 보통 발음하지 않음
  if (word.endsWith('e') && syllables > 1) {
    syllables--
  }
  
  // 최소 1음절
  return Math.max(1, syllables)
}

/**
 * 발음 난이도 분석
 */
function analyzePronunciationDifficulty(word: string): 'easy' | 'medium' | 'hard' {
  const lowerWord = word.toLowerCase()
  
  // 복잡한 발음 패턴 확인
  const hasComplexPattern = COMPLEX_PRONUNCIATION_PATTERNS.some(pattern => 
    lowerWord.includes(pattern)
  )
  
  // 자음 클러스터 확인
  const consonantClusters = lowerWord.match(/[bcdfghjklmnpqrstvwxyz]{3,}/g) || []
  
  // 길이와 복잡성에 따른 난이도
  if (hasComplexPattern || consonantClusters.length > 0 || word.length > 10) {
    return 'hard'
  } else if (word.length > 6 || countSyllables(word) > 2) {
    return 'medium'
  } else {
    return 'easy'
  }
}

/**
 * 의미적 복잡성 분석
 */
function analyzeSemanticComplexity(word: Word): 'low' | 'medium' | 'high' {
  let complexityScore = 0
  
  // 추상적 개념인지 확인 (정의의 길이와 복잡성으로 판단)
  if (word.korean_def && word.korean_def.length > 50) complexityScore += 1
  if (word.english_def && word.english_def.length > 100) complexityScore += 1
  
  // 유의어/반의어가 많으면 복잡한 의미
  if (word.synonyms && word.synonyms.length > 3) complexityScore += 1
  if (word.antonyms && word.antonyms.length > 2) complexityScore += 1
  
  // 파생어가 많으면 복잡한 어근
  if (word.derivatives && word.derivatives.length > 3) complexityScore += 1
  
  // 어원 정보가 있으면 복잡성 추가
  if (word.etymology && word.etymology.length > 30) complexityScore += 1
  
  if (complexityScore >= 3) return 'high'
  if (complexityScore >= 1) return 'medium'
  return 'low'
}

/**
 * 단어 난이도 종합 분석
 */
export function analyzeWordDifficulty(word: Word): WordDifficultyAnalysis {
  const syllableCount = countSyllables(word.word)
  const letterCount = word.word.length
  const isCommonWord = COMMON_WORDS.has(word.word.toLowerCase())
  
  const hasComplexSyntax = COMPLEX_SYNTAX_PATTERNS.some(pattern => 
    word.word.toLowerCase().includes(pattern)
  )
  
  const pronunciationDifficulty = analyzePronunciationDifficulty(word.word)
  const semanticComplexity = analyzeSemanticComplexity(word)
  
  // 난이도 팩터 수집
  const difficultyFactors: string[] = []
  
  if (syllableCount > 3) difficultyFactors.push('다음절 단어')
  if (letterCount > 8) difficultyFactors.push('긴 단어')
  if (!isCommonWord) difficultyFactors.push('비일반적 단어')
  if (hasComplexSyntax) difficultyFactors.push('복잡한 어미')
  if (pronunciationDifficulty === 'hard') difficultyFactors.push('어려운 발음')
  if (semanticComplexity === 'high') difficultyFactors.push('복잡한 의미')
  
  // 전체 난이도 계산 (1-10 스케일)
  let overallDifficulty = 1
  
  // 기본 난이도 (단어 길이와 음절)
  overallDifficulty += Math.min(3, Math.floor(letterCount / 3))
  overallDifficulty += Math.min(2, syllableCount - 1)
  
  // 일반성 조정
  if (!isCommonWord) overallDifficulty += 2
  
  // 발음 난이도
  if (pronunciationDifficulty === 'medium') overallDifficulty += 1
  if (pronunciationDifficulty === 'hard') overallDifficulty += 2
  
  // 의미 복잡성
  if (semanticComplexity === 'medium') overallDifficulty += 1
  if (semanticComplexity === 'high') overallDifficulty += 2
  
  // 문법적 복잡성
  if (hasComplexSyntax) overallDifficulty += 1
  
  // 최대 10으로 제한
  overallDifficulty = Math.min(10, overallDifficulty)
  
  return {
    syllableCount,
    letterCount,
    isCommonWord,
    hasComplexSyntax,
    pronunciationDifficulty,
    semanticComplexity,
    overallDifficulty,
    difficultyFactors
  }
}

/**
 * 학습 메트릭 생성 (모의 데이터)
 */
export function generateLearningMetrics(word: Word, difficulty: WordDifficultyAnalysis): WordLearningMetrics {
  // 난이도에 따른 성공률 계산
  const baseSuccessRate = 90 - (difficulty.overallDifficulty * 5)
  const averageSuccessRate = Math.max(20, Math.min(95, baseSuccessRate + (Math.random() * 20 - 10)))
  
  // 난이도에 따른 학습 시간 계산 (초)
  const baseStudyTime = 30 + (difficulty.overallDifficulty * 10)
  const averageStudyTime = baseStudyTime + (Math.random() * 20 - 10)
  
  // 일반적인 실수 패턴 생성
  const commonMistakes: string[] = []
  if (difficulty.pronunciationDifficulty === 'hard') {
    commonMistakes.push('발음 오류')
  }
  if (difficulty.semanticComplexity === 'high') {
    commonMistakes.push('의미 혼동')
  }
  if (difficulty.hasComplexSyntax) {
    commonMistakes.push('철자 오류')
  }
  if (!difficulty.isCommonWord) {
    commonMistakes.push('기억 어려움')
  }
  
  // 추천 학습 방법
  const suggestedStudyMethods: string[] = ['플래시카드']
  
  if (difficulty.pronunciationDifficulty !== 'easy') {
    suggestedStudyMethods.push('발음 연습')
  }
  if (difficulty.semanticComplexity !== 'low') {
    suggestedStudyMethods.push('예문 학습')
  }
  if (word.derivatives && word.derivatives.length > 0) {
    suggestedStudyMethods.push('어근 학습')
  }
  if (word.synonyms && word.synonyms.length > 0) {
    suggestedStudyMethods.push('유의어 비교')
  }
  
  // 유사한 단어들 (실제로는 데이터베이스에서 가져와야 함)
  const similarWords = word.synonyms?.slice(0, 3).map(s => s.synonym) || []
  
  return {
    averageSuccessRate: Math.round(averageSuccessRate),
    averageStudyTime: Math.round(averageStudyTime),
    commonMistakes,
    suggestedStudyMethods,
    similarWords
  }
}

/**
 * 난이도 레벨을 색상으로 변환
 */
export function getDifficultyColor(difficulty: number): string {
  if (difficulty <= 3) return 'text-green-600 bg-green-100'
  if (difficulty <= 6) return 'text-yellow-600 bg-yellow-100'
  if (difficulty <= 8) return 'text-orange-600 bg-orange-100'
  return 'text-red-600 bg-red-100'
}

/**
 * 난이도 레벨을 텍스트로 변환
 */
export function getDifficultyLabel(difficulty: number): string {
  if (difficulty <= 3) return '쉬움'
  if (difficulty <= 6) return '보통'
  if (difficulty <= 8) return '어려움'
  return '매우 어려움'
}