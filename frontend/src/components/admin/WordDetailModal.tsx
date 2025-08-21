import React, { useEffect, useState } from 'react'
import { Button } from '../ui'
import type { Word } from '../../types'

interface WordStats {
  usage_count: number
  user_count: number
  average_difficulty: number
  completion_rate: number
  error_rate: number
  last_processed: string
  processing_time_ms: number
}

interface WordDetailModalProps {
  word: Word
  isOpen: boolean
  onClose: () => void
  onEdit: () => void
}

const WordDetailModal: React.FC<WordDetailModalProps> = ({
  word,
  isOpen,
  onClose,
  onEdit,
}) => {
  const [wordStats, setWordStats] = useState<WordStats | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && word) {
      loadWordStats()
    }
  }, [isOpen, word])

  const loadWordStats = async () => {
    setLoading(true)
    try {
      // Mock data for now - need to implement backend endpoint
      const mockStats: WordStats = {
        usage_count: Math.floor(Math.random() * 100) + 10,
        user_count: Math.floor(Math.random() * 50) + 5,
        average_difficulty: Math.random() * 4 + 1,
        completion_rate: Math.random() * 100,
        error_rate: Math.random() * 20,
        last_processed: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
        processing_time_ms: Math.floor(Math.random() * 5000) + 500,
      }
      setWordStats(mockStats)
    } catch (error) {
      console.error('Failed to load word stats:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return '정보 없음'
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatDaysAgo = (dateString: string | undefined) => {
    if (!dateString) return ''
    const days = Math.floor((Date.now() - new Date(dateString).getTime()) / (1000 * 60 * 60 * 24))
    if (days === 0) return '오늘'
    if (days === 1) return '어제'
    return `${days}일 전`
  }

  const getDifficultyColor = (difficulty: number) => {
    if (difficulty >= 4) return 'text-red-600 bg-red-100'
    if (difficulty >= 3) return 'text-orange-600 bg-orange-100'
    if (difficulty >= 2) return 'text-yellow-600 bg-yellow-100'
    return 'text-green-600 bg-green-100'
  }

  const getDifficultyLabel = (difficulty: number) => {
    if (difficulty >= 4) return '매우 어려움'
    if (difficulty >= 3) return '어려움'
    if (difficulty >= 2) return '보통'
    return '쉬움'
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      complete: 'bg-green-100 text-green-800',
      incomplete: 'bg-yellow-100 text-yellow-800',
      pending: 'bg-blue-100 text-blue-800',
      error: 'bg-red-100 text-red-800',
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      complete: '완료',
      incomplete: '불완전',
      pending: '대기',
      error: '오류',
    }
    return labels[status] || '알 수 없음'
  }

  const completenessScore = () => {
    let score = 0
    let total = 5
    
    if (word.korean_def) score++
    if (word.english_def) score++
    if (word.pronunciation) score++
    if (word.etymology) score++
    if ((word.synonyms && word.synonyms.length > 0) || 
        (word.antonyms && word.antonyms.length > 0) || 
        (word.derivatives && word.derivatives.length > 0)) score++
    
    return { score, total, percentage: Math.round((score / total) * 100) }
  }

  const completeness = completenessScore()

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50">
      <div className="relative top-10 mx-auto p-5 border w-11/12 max-w-4xl shadow-lg rounded-lg bg-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <div className="h-12 w-12 rounded-lg bg-indigo-100 flex items-center justify-center">
              <span className="text-indigo-600 font-bold text-lg">
                {word.word.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-gray-900">
                {word.word}
                {word.pronunciation && (
                  <span className="ml-3 text-base text-gray-500 italic">
                    /{word.pronunciation}/
                  </span>
                )}
              </h3>
              <div className="flex items-center space-x-3 mt-1">
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(word.status)}`}>
                  {getStatusLabel(word.status)}
                </span>
                <span className="text-sm text-gray-500">
                  생성: {formatDate(word.created_at)}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {/* Word Statistics */}
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-2 text-gray-500">통계 정보를 불러오는 중...</p>
            </div>
          ) : wordStats ? (
            <>
              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {wordStats.usage_count}
                  </div>
                  <div className="text-sm text-blue-800">사용 횟수</div>
                </div>
                
                <div className="bg-green-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {wordStats.user_count}
                  </div>
                  <div className="text-sm text-green-800">학습자 수</div>
                </div>
                
                <div className="bg-purple-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {Math.round(wordStats.completion_rate)}%
                  </div>
                  <div className="text-sm text-purple-800">완료율</div>
                </div>
                
                <div className="bg-orange-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-orange-600">
                    {Math.round(wordStats.error_rate)}%
                  </div>
                  <div className="text-sm text-orange-800">오류율</div>
                </div>
              </div>

              {/* Detailed Stats */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <h5 className="font-medium text-gray-900 mb-4">처리 정보</h5>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">평균 난이도</span>
                      <div className="flex items-center space-x-2">
                        <span 
                          className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(wordStats.average_difficulty)}`}
                        >
                          {getDifficultyLabel(wordStats.average_difficulty)}
                        </span>
                        <span className="text-sm font-medium">
                          {wordStats.average_difficulty.toFixed(1)}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">완성도</span>
                      <div className="flex items-center space-x-2">
                        <div className="w-20 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${completeness.percentage}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium">
                          {completeness.score}/{completeness.total}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">마지막 처리</span>
                      <span className="text-sm font-medium">
                        {formatDaysAgo(wordStats.last_processed)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">처리 시간</span>
                      <span className="text-sm font-medium">
                        {wordStats.processing_time_ms}ms
                      </span>
                    </div>
                  </div>
                </div>

                {/* Content Quality */}
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <h5 className="font-medium text-gray-900 mb-4">컨텐츠 품질</h5>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">한국어 정의</span>
                      <span className={`text-xs px-2 py-1 rounded ${word.korean_def ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                        {word.korean_def ? '✓ 있음' : '✗ 없음'}
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">영어 정의</span>
                      <span className={`text-xs px-2 py-1 rounded ${word.english_def ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                        {word.english_def ? '✓ 있음' : '✗ 없음'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">발음</span>
                      <span className={`text-xs px-2 py-1 rounded ${word.pronunciation ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                        {word.pronunciation ? '✓ 있음' : '✗ 없음'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">어원</span>
                      <span className={`text-xs px-2 py-1 rounded ${word.etymology ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                        {word.etymology ? '✓ 있음' : '✗ 없음'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">확장 정보</span>
                      <span className={`text-xs px-2 py-1 rounded ${
                        (word.synonyms && word.synonyms.length > 0) || 
                        (word.antonyms && word.antonyms.length > 0) || 
                        (word.derivatives && word.derivatives.length > 0)
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {((word.synonyms && word.synonyms.length > 0) || 
                          (word.antonyms && word.antonyms.length > 0) || 
                          (word.derivatives && word.derivatives.length > 0)) ? '✓ 있음' : '✗ 없음'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-gray-500">
              통계 정보를 불러올 수 없습니다.
            </div>
          )}

          {/* Word Definitions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Korean Definition */}
            {word.korean_def && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h5 className="font-medium text-blue-900 mb-2 flex items-center">
                  🇰🇷 한국어 정의
                </h5>
                <p className="text-blue-800 leading-relaxed">{word.korean_def}</p>
              </div>
            )}

            {/* English Definition */}
            {word.english_def && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <h5 className="font-medium text-green-900 mb-2 flex items-center">
                  🇺🇸 영어 정의
                </h5>
                <p className="text-green-800 leading-relaxed">{word.english_def}</p>
              </div>
            )}
          </div>

          {/* Extended Information */}
          <div className="space-y-4">
            {word.etymology && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <h5 className="font-medium text-amber-900 mb-2">📚 어원</h5>
                <p className="text-amber-800 leading-relaxed">{word.etymology}</p>
              </div>
            )}

            {word.synonyms && word.synonyms.length > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                <h5 className="font-medium text-emerald-900 mb-3">🔗 유의어</h5>
                <div className="flex flex-wrap gap-2">
                  {word.synonyms.map((s, index) => (
                    <span key={index} className="inline-block bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm">
                      {s.synonym}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {word.antonyms && word.antonyms.length > 0 && (
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-4">
                <h5 className="font-medium text-rose-900 mb-3">🔄 반의어</h5>
                <div className="flex flex-wrap gap-2">
                  {word.antonyms.map((a, index) => (
                    <span key={index} className="inline-block bg-rose-100 text-rose-800 px-3 py-1 rounded-full text-sm">
                      {a.antonym}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {word.derivatives && word.derivatives.length > 0 && (
              <div className="bg-violet-50 border border-violet-200 rounded-lg p-4">
                <h5 className="font-medium text-violet-900 mb-3">🌿 파생어</h5>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {word.derivatives.map((d, index) => (
                    <div key={index} className="flex items-center justify-between bg-violet-100 px-3 py-2 rounded-lg">
                      <span className="text-violet-800 font-medium">{d.derivative}</span>
                      <span className="text-xs text-violet-600 bg-violet-200 px-2 py-1 rounded">
                        {d.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {word.error_message && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <h5 className="font-medium text-red-900 mb-2">⚠️ 오류 정보</h5>
                <p className="text-red-800">{word.error_message}</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button variant="ghost" onClick={onClose}>
            닫기
          </Button>
          <Button variant="primary" onClick={onEdit}>
            단어 수정
          </Button>
        </div>
      </div>
    </div>
  )
}

export default WordDetailModal