import React, { useState, useEffect } from 'react'
import { analyzeWordDifficulty, getDifficultyColor, getDifficultyLabel } from '../../utils/wordDifficultyAnalyzer'
import type { Word } from '../../types'

interface WordSuggestion {
  word: string
  reason: string
  type: 'similar' | 'frequency' | 'difficulty' | 'pattern' | 'user_history'
  confidence: number
  existing?: boolean
}

interface WordSuggestionsProps {
  currentWord?: string
  onAddWord: (word: string) => void
  token: string
  visible?: boolean
}

const WordSuggestions: React.FC<WordSuggestionsProps> = ({
  currentWord,
  onAddWord,
  token,
  visible = true
}) => {
  const [suggestions, setSuggestions] = useState<WordSuggestion[]>([])
  const [loading, setLoading] = useState(false)
  const [expandedTypes, setExpandedTypes] = useState<Set<string>>(new Set(['frequency', 'difficulty']))

  useEffect(() => {
    if (visible) {
      generateSuggestions()
    }
  }, [currentWord, visible])

  const generateSuggestions = async () => {
    setLoading(true)
    try {
      // Generate different types of suggestions
      const allSuggestions: WordSuggestion[] = [
        ...getFrequencyBasedSuggestions(),
        ...getDifficultyBasedSuggestions(),
        ...getPatternBasedSuggestions(currentWord),
        ...getSimilarWordSuggestions(currentWord)
      ]

      // Check which words already exist
      const wordsToCheck = allSuggestions.map(s => s.word)
      const existingWords = await checkExistingWords(wordsToCheck)
      
      // Mark existing words and sort by confidence
      const finalSuggestions = allSuggestions
        .map(suggestion => ({
          ...suggestion,
          existing: existingWords.has(suggestion.word.toLowerCase())
        }))
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 50) // Limit to 50 suggestions

      setSuggestions(finalSuggestions)
    } catch (error) {
      console.error('Failed to generate suggestions:', error)
    } finally {
      setLoading(false)
    }
  }

  const checkExistingWords = async (words: string[]): Promise<Set<string>> => {
    try {
      const response = await fetch('http://192.168.0.202:8081/admin/api/words/check-existence', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ words })
      })

      if (response.ok) {
        const data = await response.json()
        return new Set(data.existing_words || [])
      }
    } catch (error) {
      console.error('Failed to check existing words:', error)
    }
    return new Set()
  }

  const getFrequencyBasedSuggestions = (): WordSuggestion[] => {
    // Most common English words that are educationally valuable
    const highFrequencyWords = [
      'important', 'different', 'following', 'system', 'government', 'company',
      'number', 'group', 'problem', 'service', 'develop', 'process', 'provide',
      'include', 'however', 'particular', 'example', 'because', 'during',
      'experience', 'education', 'information', 'community', 'available',
      'research', 'business', 'management', 'technology', 'environment',
      'opportunity', 'organization', 'relationship', 'understand', 'individual'
    ]

    return highFrequencyWords.map(word => ({
      word,
      reason: '자주 사용되는 중요한 단어',
      type: 'frequency' as const,
      confidence: 0 // No real confidence data available
    }))
  }

  const getDifficultyBasedSuggestions = (): WordSuggestion[] => {
    // Words grouped by difficulty level
    const difficultyGroups = {
      beginner: [
        'happy', 'family', 'friend', 'school', 'house', 'water', 'money',
        'time', 'year', 'day', 'life', 'work', 'way', 'man', 'woman'
      ],
      intermediate: [
        'analysis', 'relationship', 'development', 'management', 'technology',
        'environment', 'opportunity', 'communication', 'responsibility',
        'understanding', 'performance', 'achievement', 'improvement'
      ],
      advanced: [
        'consciousness', 'philosophical', 'extraordinary', 'sophisticated',
        'unprecedented', 'comprehensive', 'fundamental', 'substantial',
        'revolutionary', 'magnificent', 'tremendous', 'overwhelming'
      ]
    }

    const allWords = Object.entries(difficultyGroups).flatMap(([level, words]) =>
      words.map(word => ({
        word,
        reason: `${level === 'beginner' ? '초급' : level === 'intermediate' ? '중급' : '고급'} 난이도 학습 단어`,
        type: 'difficulty' as const,
        confidence: 0 // No real confidence data available
      }))
    )

    return allWords
  }

  const getPatternBasedSuggestions = (currentWord?: string): WordSuggestion[] => {
    if (!currentWord) return []

    const suggestions: WordSuggestion[] = []
    
    // Common prefixes and suffixes
    const patterns = {
      prefixes: [
        { prefix: 'un', example: 'unhappy' },
        { prefix: 're', example: 'rebuild' },
        { prefix: 'pre', example: 'preview' },
        { prefix: 'dis', example: 'disagree' },
        { prefix: 'over', example: 'overcome' }
      ],
      suffixes: [
        { suffix: 'tion', example: 'creation' },
        { suffix: 'ness', example: 'happiness' },
        { suffix: 'able', example: 'readable' },
        { suffix: 'ment', example: 'development' },
        { suffix: 'ful', example: 'helpful' }
      ]
    }

    // Generate pattern-based suggestions
    patterns.prefixes.forEach(({ prefix, example }) => {
      if (!currentWord.startsWith(prefix)) {
        const suggested = prefix + currentWord
        if (suggested.length <= 20) {
          suggestions.push({
            word: suggested,
            reason: `'${prefix}' 접두사 패턴 (예: ${example})`,
            type: 'pattern',
            confidence: 0 // No real confidence data available
          })
        }
      }
    })

    patterns.suffixes.forEach(({ suffix, example }) => {
      if (!currentWord.endsWith(suffix)) {
        const suggested = currentWord + suffix
        if (suggested.length <= 20) {
          suggestions.push({
            word: suggested,
            reason: `'${suffix}' 접미사 패턴 (예: ${example})`,
            type: 'pattern',
            confidence: 0 // No real confidence data available
          })
        }
      }
    })

    return suggestions
  }

  const getSimilarWordSuggestions = (currentWord?: string): WordSuggestion[] => {
    if (!currentWord) return []

    // Word families and related terms
    const wordFamilies: Record<string, string[]> = {
      'happy': ['joy', 'cheerful', 'delighted', 'pleased', 'content'],
      'big': ['large', 'huge', 'enormous', 'massive', 'gigantic'],
      'good': ['excellent', 'wonderful', 'outstanding', 'superb', 'magnificent'],
      'bad': ['awful', 'terrible', 'horrible', 'dreadful', 'atrocious'],
      'small': ['tiny', 'little', 'miniature', 'petite', 'microscopic'],
      'fast': ['quick', 'rapid', 'swift', 'speedy', 'hasty'],
      'slow': ['gradual', 'leisurely', 'sluggish', 'dawdle', 'crawl']
    }

    const currentLower = currentWord.toLowerCase()
    const related = wordFamilies[currentLower] || []

    return related.map(word => ({
      word,
      reason: `'${currentWord}'와 관련된 단어`,
      type: 'similar' as const,
      confidence: 0 // No real confidence data available
    }))
  }

  const groupSuggestionsByType = () => {
    const grouped = suggestions.reduce((acc, suggestion) => {
      if (!acc[suggestion.type]) {
        acc[suggestion.type] = []
      }
      acc[suggestion.type].push(suggestion)
      return acc
    }, {} as Record<string, WordSuggestion[]>)

    return grouped
  }

  const getTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      'frequency': '🔥 자주 사용되는 단어',
      'difficulty': '📚 난이도별 학습 단어',
      'pattern': '🔄 단어 패턴 기반',
      'similar': '🤝 유사한 단어',
      'user_history': '📊 사용자 기록 기반'
    }
    return labels[type] || type
  }

  const getTypeColor = (type: string): string => {
    const colors: Record<string, string> = {
      'frequency': 'bg-red-50 border-red-200',
      'difficulty': 'bg-blue-50 border-blue-200',
      'pattern': 'bg-green-50 border-green-200',
      'similar': 'bg-purple-50 border-purple-200',
      'user_history': 'bg-orange-50 border-orange-200'
    }
    return colors[type] || 'bg-gray-50 border-gray-200'
  }

  const toggleTypeExpansion = (type: string) => {
    setExpandedTypes(prev => {
      const newSet = new Set(prev)
      if (newSet.has(type)) {
        newSet.delete(type)
      } else {
        newSet.add(type)
      }
      return newSet
    })
  }

  if (!visible) return null

  const groupedSuggestions = groupSuggestionsByType()

  return (
    <div className="bg-white shadow rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <svg className="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900">스마트 단어 제안</h3>
          {currentWord && (
            <span className="text-sm text-gray-500">for "{currentWord}"</span>
          )}
        </div>
        <button
          onClick={generateSuggestions}
          disabled={loading}
          className="text-sm bg-indigo-100 text-indigo-700 px-3 py-1 rounded hover:bg-indigo-200 disabled:opacity-50"
        >
          {loading ? '생성 중...' : '새로고침'}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <svg className="animate-spin h-6 w-6 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span className="ml-2 text-gray-600">제안을 생성하는 중...</span>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(groupedSuggestions).map(([type, typeSuggestions]) => {
            const isExpanded = expandedTypes.has(type)
            const displaySuggestions = isExpanded ? typeSuggestions : typeSuggestions.slice(0, 5)

            return (
              <div key={type} className={`border rounded-lg ${getTypeColor(type)}`}>
                <button
                  onClick={() => toggleTypeExpansion(type)}
                  className="w-full p-3 flex items-center justify-between text-left hover:bg-white hover:bg-opacity-50 rounded-lg"
                >
                  <div className="flex items-center space-x-2">
                    <span className="font-medium">{getTypeLabel(type)}</span>
                    <span className="text-xs bg-white bg-opacity-70 px-2 py-1 rounded-full">
                      {typeSuggestions.length}개
                    </span>
                  </div>
                  <svg
                    className={`w-5 h-5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isExpanded && (
                  <div className="px-3 pb-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {displaySuggestions.map((suggestion, index) => (
                        <div
                          key={index}
                          className={`p-2 rounded border ${
                            suggestion.existing
                              ? 'bg-gray-100 border-gray-300 opacity-60'
                              : 'bg-white border-gray-200 hover:border-indigo-300 hover:shadow-sm'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center space-x-2">
                                <span className={`font-medium ${suggestion.existing ? 'text-gray-500' : 'text-gray-900'}`}>
                                  {suggestion.word}
                                </span>
                                {suggestion.existing && (
                                  <span className="text-xs text-gray-500">✓</span>
                                )}
                              </div>
                              <p className="text-xs text-gray-600 mt-1">{suggestion.reason}</p>
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-xs text-gray-500">
                                  신뢰도: {suggestion.confidence > 0 ? `${Math.round(suggestion.confidence * 100)}%` : '정보 없음'}
                                </span>
                              </div>
                            </div>
                            {!suggestion.existing && (
                              <button
                                onClick={() => onAddWord(suggestion.word)}
                                className="ml-2 bg-indigo-600 text-white px-2 py-1 rounded text-xs hover:bg-indigo-700 flex-shrink-0"
                              >
                                추가
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {!isExpanded && typeSuggestions.length > 5 && (
                      <button
                        onClick={() => toggleTypeExpansion(type)}
                        className="mt-2 text-sm text-indigo-600 hover:text-indigo-800"
                      >
                        {typeSuggestions.length - 5}개 더 보기...
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}

          {suggestions.length === 0 && !loading && (
            <div className="text-center py-8 text-gray-500">
              <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              <p>사용 가능한 제안이 없습니다.</p>
              <button
                onClick={generateSuggestions}
                className="mt-2 text-indigo-600 hover:text-indigo-800 text-sm"
              >
                제안 다시 생성
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default WordSuggestions